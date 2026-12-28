import { AttachmentBuilder, ChatInputCommandInteraction, SlashCommandSubcommandBuilder } from 'discord.js';
import { getGuildLast30DaysTimeInVoice } from '../../../sql/tables/time_in_voice';
import { createBarChartConfiguration, createMediumChartBuffer } from '../../../util/chart';
import { fetchUser } from '../../../util/discordUtil';
import { timeInMS } from '../../../util/util';

async function execute(interaction: ChatInputCommandInteraction) {
    const guildId = interaction.guildId;
    if (!guildId) return;
    await interaction.deferReply();
    const audioCount = await getGuildLast30DaysTimeInVoice(guildId);
    if (audioCount.length > 0) {
        const users = [];
        const times = [];
        for (const {USER_ID, MILLISECONDS} of audioCount) {
            users.push(fetchUser(interaction.client, USER_ID));
            times.push(MILLISECONDS/timeInMS.hour);
        }
        const usernames = (await Promise.all(users)).map(user => user.username);
        const config = createBarChartConfiguration({
            title: 'Time In Voice In Last 30 Days',
            xAxisTitle: 'Hours',
            yAxisTitle: 'User',
            labels: usernames,
            values: times,
            dataLabelFormatter: value => value.toFixed(1),
        });
        const buffer = await createMediumChartBuffer(config);
        const file = new AttachmentBuilder(buffer).setName(`${name}-${guildId}-${new Date().toISOString()}.png`);
        void interaction.editReply({files: [file]});
    }
    else {
        void interaction.editReply('No data.');
    }
}

const name = 'top';

const subcommandBuilder = new SlashCommandSubcommandBuilder()
    .setName(name)
    .setDescription('Creates a bar chart of the server\'s users\' time in voice.');

export default { execute, name, subcommandBuilder };

