import { Client, GatewayIntentBits, Events, User } from 'discord.js';
import { createCronJobs } from './cronjobs';
import { getEmotes } from './util/emotes';
import { initOracleDB } from './sql/oracledb';
import { loadReminders } from './commands/reminder/reminderManager';
import timeInVoice from './timeInVoice';
import messageCreateHandler from './events/messageCreate';
import interactionCreateHandler from './events/interactionCreate';
import voiceStateUpdateHandler from './events/voiceStateUpdate';
import { initVoiceLogChannel } from './voice';
import { fetchUser } from './util/discordUtil';
import { loadStolenGoods } from './commands/steal/stealManager';
import { loadDailyProgress } from './daily/dailyManager';
import { loadUpgrades } from './upgrades/upgradeManager';
import { exitCode } from 'process';
import registerCommands from './registerCommands';
import { isDatabaseAvailable, isDatabaseUnavailableError, markDatabaseAvailable, markDatabaseUnavailable } from './sql/database-availability';

const client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent, GatewayIntentBits.GuildVoiceStates] });
let owner: User | undefined;
let isHandlingUncaughtException = false;

const safe = <Args extends unknown[]>(handler: (...args: Args) => Promise<void> | void) =>
    (...args: Args): void => {
        Promise.resolve(handler(...args)).catch((error: unknown) => {
            console.error(error);
            if (isDatabaseUnavailableError(error)) markDatabaseUnavailable();
        });
    };

async function onReady() {
    if (process.env.OWNER_USER_ID) {
        owner = await fetchUser(client, process.env.OWNER_USER_ID);
    }

    // Fetch all guilds and members
    console.log('Fetching discord guilds.');
    await client.guilds.fetch();
    console.log('Done fetching discord guilds.\n');

    console.log('Fetching discord members.');
    const guildIds = [];
    for (const guild of client.guilds.cache.values()) {
        guildIds.push(guild.id);
        await guild.members.fetch();
    }
    console.log('Done fetching discord members.\n');

    // Register slash commands
    await registerCommands();

    console.log('Initializing voice channel.');
    await initVoiceLogChannel(client);
    console.log('Done initializing voice channel.\n');

    // Add emotes from server to emotes object
    console.log('Getting emotes.');
    getEmotes(client);
    console.log('Done getting emotes.\n');

    if (process.env.DATABASE_ENABLED !== 'false') {
        console.log('Initializing Oracle DB.');
        try {
            await initOracleDB();
            markDatabaseAvailable();
            console.log('Done initializing Oracle DB.\n');
        } catch (error) {
            if (!isDatabaseUnavailableError(error)) throw error;
            markDatabaseUnavailable();
            console.error('Oracle DB unavailable; starting in degraded mode.', error);
        }
    } else {
        markDatabaseUnavailable();
        console.warn('Oracle DB disabled; starting in degraded mode.');
    }

    // Cronjobs
    console.log('Creating Cronjobs.');
    await createCronJobs(client, isDatabaseAvailable());
    console.log('Done creating Cronjobs.\n');

    if (isDatabaseAvailable()) {
        try {
            console.log('Loading reminders.');
            await loadReminders(client);
            console.log('Done loading reminders.\n');

            console.log('Loading stolen goods.');
            await loadStolenGoods();
            console.log('Done loading stolen goods.\n');

            console.log('Loading daily progress.');
            await loadDailyProgress();
            console.log('Done loading daily progress.\n');

            console.log('Loading upgrades.');
            await loadUpgrades();
            console.log('Done loading upgrades.\n');
        } catch (error) {
            if (!isDatabaseUnavailableError(error)) throw error;
            markDatabaseUnavailable();
            console.error('Oracle DB became unavailable during startup; continuing in degraded mode.', error);
        }
    }

    // Init users in voice channels
    console.log('Initializing users in voice.');
    timeInVoice.initUsers(client);
    console.log('Done initializing users in voice.\n');

    console.log('Same5JokesBot online.');

    // if (process.env.STATUS_CHANNEL_ID) {
    //     const statusChannel = await fetchChannel(client, process.env.STATUS_CHANNEL_ID);
    //     if (statusChannel?.type === ChannelType.GuildText) {
    //         void statusChannel.send('Same5JokesBot online.');
    //     }
    // }

    // if (process.env.CASINO_CHANNEL_ID) {
    //     const casinoChannel = await fetchChannel(client.channels, process.env.CASINO_CHANNEL_ID);
    //     if (casinoChannel?.type === ChannelType.GuildText) {
    //         void casinoChannel.send('The casino is open!');
    //     }
    // }

    owner?.send('Same5JokesBot online.').catch(console.error);
}

// On messages
client.on(Events.MessageCreate, safe(messageCreateHandler));

// Slash commands
client.on(Events.InteractionCreate, safe(interactionCreateHandler));

// On channel move/mute/deafen
client.on(Events.VoiceStateUpdate, safe(voiceStateUpdateHandler));

// Login with bot token
client.login(process.env.BOT_TOKEN).catch(console.error);
client.once(Events.ClientReady, () => {
    onReady().catch((error) => {
        console.error('Startup failed:', error);
        process.exit(1);
    });
});

client.on(Events.GuildCreate, safe(async (guild) => {
    await registerCommands(guild.id);
}));

process.on('exit', () => {
    console.log(`Exit code: ${exitCode}`);
});

process.on('uncaughtException', (err) => {
    console.error(err);
    if (isHandlingUncaughtException) {
        process.exit(1);
        return;
    }
    isHandlingUncaughtException = true;

    const shutdownTimeout = setTimeout(() => {
        console.error('Shutdown timed out.');
        process.exit(1);
    }, 10_000);

    const currentOwner = owner;
    const notifyOwner = currentOwner
        ? Promise.resolve()
            .then(() => currentOwner.send(`${err.name}\n${err.message}`))
            .catch((sendError: unknown) => console.error('Failed to notify owner:', sendError))
        : Promise.resolve();
    let notificationTimeout: ReturnType<typeof setTimeout> | undefined;
    const notificationTimedOut = new Promise<void>((resolve) => {
        notificationTimeout = setTimeout(() => {
            console.error('Timed out notifying owner.');
            resolve();
        }, 5_000);
    });

    if (!currentOwner) {
        console.error('Owner is unavailable; skipping error notification.');
    }

    void Promise.race([notifyOwner, notificationTimedOut])
        .then(() => {
            if (notificationTimeout) clearTimeout(notificationTimeout);
            console.log('Destroying Discord client.');
            return client.destroy();
        })
        .then(() => console.log('Discord client destroyed.'))
        .catch((destroyError: unknown) => console.error('Failed to destroy Discord client:', destroyError))
        .finally(() => {
            if (notificationTimeout) clearTimeout(notificationTimeout);
            clearTimeout(shutdownTimeout);
            process.exit(1);
        });
});

export default client;