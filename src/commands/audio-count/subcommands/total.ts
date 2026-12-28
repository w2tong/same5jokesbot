import { AttachmentBuilder, ChatInputCommandInteraction, SlashCommandSubcommandBuilder } from 'discord.js';
import { getAudioCountTotal } from '../../../sql/tables/audio-count';
import { createBarChartConfiguration, createLargeChartBuffer } from '../../../util/chart';

async function execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();
    const audioCount = await getAudioCountTotal();
    if (audioCount.length > 0) {
        const audio = [];
        const count = [];
        for (const {AUDIO, COUNT} of audioCount) {
            audio.push(AUDIO);
            count.push(COUNT);
        }
        const config = createBarChartConfiguration({
            title: 'Total Audio Usage (top 50)',
            xAxisTitle: 'Uses',
            yAxisTitle: 'Audio',
            labels: audio,
            values: count,
            xAxisType: 'logarithmic',
        });
        const buffer = await createLargeChartBuffer(config);
        const file = new AttachmentBuilder(buffer).setName(`${name}-${new Date().toISOString()}.png`);
        void interaction.editReply({files: [file]}).catch(console.error);
    }
    else {
        void interaction.editReply('No data.').catch(console.error);
    }
}

const name = 'total';

const subcommandBuilder = new SlashCommandSubcommandBuilder()
    .setName(name)
    .setDescription('Creates bar chart of total audio use.');

export default { execute, name, subcommandBuilder };

