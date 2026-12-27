import { AttachmentBuilder, ChatInputCommandInteraction, SlashCommandSubcommandBuilder } from 'discord.js';
import { createBarChartConfiguration, createMediumChartBuffer } from '../../../util/chart';
import { getTimeInVoiceTogether } from '../../../sql/tables/time_in_voice-together';
import { fetchUser } from '../../../util/discordUtil';
import { timeInMS } from '../../../util/util';

async function execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();
    const user = interaction.options.getUser('user') ?? interaction.user;
    const timeInVoiceTogether = await getTimeInVoiceTogether(user.id);
    if (timeInVoiceTogether.length > 0) {
        let users = [];
        const times = [];
        for (const {USER_ID, MILLISECONDS} of timeInVoiceTogether) {
            users.push(fetchUser(interaction.client, USER_ID));
            times.push(MILLISECONDS / timeInMS.hour);
        }
        users = (await Promise.all(users)).map(user => user.username);
        const config = createBarChartConfiguration({
            title: `${user.username}'s Time In Voice Together`,
            xAxisTitle: 'Hours',
            yAxisTitle: 'Users',
            labels: users,
            values: times,
            dataLabelDisplay: true,
            dataLabelFormatter: value => value.toFixed(1),
        });
        const chartHeight = Math.max(900, users.length * 30 + 160);
        const buffer = await createMediumChartBuffer(config, chartHeight);
        const file = new AttachmentBuilder(buffer).setName(`${name}-${user.username}-${new Date().toISOString()}.png`);
        void interaction.editReply({files: [file]});
    }
    else {
        void interaction.editReply('No data.');
    }
}

const name = 'together';
const subcommandBuilder = new SlashCommandSubcommandBuilder()
    .setName(name)
    .setDescription('Creates a bar chart of your time in voice with other users.')
    .addUserOption((option) => option.setName('user').setDescription('Select a user'));

export default { execute, name, subcommandBuilder };

