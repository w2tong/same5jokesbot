import { AttachmentBuilder, ChatInputCommandInteraction, SlashCommandSubcommandBuilder } from 'discord.js';
import { getAudioCountUserTotal } from '../../../sql/tables/audio-count';
import { createBarChartConfiguration, createLargeChartBuffer } from '../../../util/chart';

async function execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();
    const user = interaction.options.getUser('user') ?? interaction.user;
    const audioCount = await getAudioCountUserTotal(user.id);
    if (audioCount.length > 0) {
        const audio = [];
        const count = [];
        for (const {AUDIO, COUNT} of audioCount) {
            audio.push(AUDIO);
            count.push(COUNT);
        }
        const config = createBarChartConfiguration({
            title: `${user.username}'s Audio Usage (top 50)`,
            xAxisTitle: 'Uses',
            yAxisTitle: 'Audio',
            labels: audio,
            values: count,
            xAxisType: 'logarithmic',
        });
        const buffer = await createLargeChartBuffer(config);
        const file = new AttachmentBuilder(buffer).setName(`${name}-${user.username}-${new Date().toISOString()}.png`);
        void interaction.editReply({files: [file]}).catch(console.error);
    }
    else {
        void interaction.editReply('No data.').catch(console.error);
    }
}

const name = 'get';

const subcommandBuilder = new SlashCommandSubcommandBuilder()
    .setName(name)
    .setDescription('Creates a bar chart of a user\'s audio use.')
    .addUserOption((option) => option.setName('user').setDescription('Select a user.'));

export default { execute, name, subcommandBuilder };

