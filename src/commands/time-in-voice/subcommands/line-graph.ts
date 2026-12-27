import { AttachmentBuilder, ChatInputCommandInteraction, SlashCommandSubcommandBuilder } from 'discord.js';
import { getUserLast30DaysTimeInVoice } from '../../../sql/tables/time_in_voice';
import { createLineChartConfiguration, createMediumChartBuffer } from '../../../util/chart';
import { timeInMS } from '../../../util/util';

async function execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guildId) return;
    await interaction.deferReply();
    const user = interaction.options.getUser('user') ?? interaction.user;
    const rows = await getUserLast30DaysTimeInVoice(user.id, interaction.guildId);
    if (rows.length > 0) {
        // Create map of day to milliseconds
        const rowsMap: { [key: string]: number } = {};
        for (const row of rows) {
            rowsMap[row.START_DATE] = row.MILLISECONDS;
        }

        // Create arrays for last 30 days and time in voice
        const days: string[] = [];
        const times = new Array<number>(30).fill(0);
        const currDay = new Date(new Date().toDateString());
        currDay.setDate(currDay.getDate() - 30);
        for (let i = 0; i < 30; i++) {
            currDay.setDate(currDay.getDate() + 1);
            if (rowsMap[currDay.toString()]) {
                times[i] = rowsMap[currDay.toString()] / timeInMS.hour;
            }
            days.push(`${currDay.getMonth()+1}/${currDay.getDate()}`);
        }
        const config = createLineChartConfiguration({
            title: `${user.username}'s Time Spent in Voice in Last 30 Days`,
            xAxisTitle: 'Date',
            yAxisTitle: 'Hours',
            labels: days,
            values: times,
        });
        const file = new AttachmentBuilder(await createMediumChartBuffer(config)).setName(`${name}-${user.username}-${new Date().toISOString()}.png`);
        void interaction.editReply({files: [file]});
    }
    else {
        void interaction.editReply('No data.');
    }
}

const name = 'line-graph';

const subcommandBuilder = new SlashCommandSubcommandBuilder()
    .setName(name)
    .setDescription('Creates a line graph of your time in a voice channel in this guild for the last 30 days.')
    .addUserOption((option) => option.setName('user').setDescription('Select a user'));

export default { execute, name, subcommandBuilder };

