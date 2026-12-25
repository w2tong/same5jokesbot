import { ChannelType, Client, DiscordAPIError, TextChannel } from 'discord.js';
import schedule from 'node-schedule';
import { getReminders, insertReminder, deleteReminder } from '../../sql/tables/reminders';
import { fetchChannel } from '../../util/discordUtil';
import { dateToDbString } from '../../util/util';
import { isDatabaseAvailable } from '../../sql/database-availability';

function scheduleReminder(channel: TextChannel, date: Date, message: string, id?: string) {
    let job: schedule.Job;
    if (id) {
        job = schedule.scheduleJob(id, date, function () {
            channel.send(message).catch(console.error);
        });
    }
    else {
        job = schedule.scheduleJob(date, function () {
            channel.send(message).catch(console.error);
        });
    }

    job.on('success', () => {
        if (isDatabaseAvailable()) {
            void deleteReminder(job.name).catch((error: unknown) => console.error(error));
        }
    });

    return job.name;
}

async function loadReminders(client: Client) {
    const reminders = await getReminders();
    for (const reminder of reminders) {
        try {
            const channel = await fetchChannel(client, reminder.CHANNEL_ID);
            const date = new Date(`${reminder.TIME} UTC`);

            if (date < new Date() || !channel) {
                void deleteReminder(reminder.ID).catch((error: unknown) => console.error(error));
            }
            else if (channel.type === ChannelType.GuildText) {
                scheduleReminder(channel, date, reminder.MESSAGE, reminder.ID);
            }
        }
        catch (error) {
            if (error instanceof DiscordAPIError && error.code === 50001) {
                console.warn(`No access to channel ${reminder.CHANNEL_ID}, skipping reminder ${reminder.ID}.`);
                continue;
            }
            throw error;
        }
    }
}

async function newReminder(userId: string, channel: TextChannel, date: Date, message: string) {
    const id = scheduleReminder(channel, date, message);
    const inserted = await insertReminder(id, userId, channel.id, dateToDbString(date), message);
    return inserted;
}

async function cancelReminder(id: string): Promise<boolean> {
    return await deleteReminder(id) && schedule.cancelJob(id);
}

export { loadReminders, newReminder, cancelReminder };