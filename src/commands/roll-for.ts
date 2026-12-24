import { ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, ChatInputCommandInteraction, ComponentType, EmbedBuilder, MessageFlags, SlashCommandBuilder, time, userMention } from 'discord.js';
import roll from '../util/roll';
import { timeInMS } from '../util/util';

async function execute(interaction: ChatInputCommandInteraction) {
    const purpose = interaction.options.getString('purpose', true);
    const duration = interaction.options.getInteger('minutes') ?? 1;
    const endTime = Date.now() + duration * timeInMS.minute;
    const rolls = new Map<string, number>();
    let highestRoll: number | undefined;

    const createEmbed = (entries: Map<string, number>, highestRoll: number | undefined, ended = false) => {
        const rollEntries = [...entries.entries()];
        const winners = highestRoll === undefined
            ? []
            : rollEntries.filter(([, value]) => value === highestRoll);
        const rollLines = rollEntries.map(([userId, value]) => `${userMention(userId)}: **${value}**`);
        const fields: { name: string; value: string; }[] = [];
        const addChunkedFields = (name: string, lines: string[], emptyValue: string) => {
            if (!lines.length) {
                fields.push({ name, value: emptyValue });
                return;
            }

            let chunk = '';
            let chunkNumber = 1;
            const addChunk = () => {
                fields.push({
                    name: chunkNumber === 1 ? name : `${name} (${chunkNumber})`,
                    value: chunk
                });
                chunk = '';
                chunkNumber++;
            };

            for (const line of lines) {
                if (chunk && chunk.length + line.length + 1 > 1000) addChunk();
                chunk += `${chunk ? '\n' : ''}${line}`;
            }
            addChunk();
        };

        fields.push({
            name: 'Ending in',
            value: ended ? 'Closed' : time(new Date(endTime), 'R')
        });
        addChunkedFields('Rolls', rollLines, 'No rolls yet.');
        addChunkedFields(
            'Winner',
            winners.map(([userId]) => `${userMention(userId)} (${highestRoll})`),
            ended ? 'No rolls were submitted.' : 'Waiting for rolls.'
        );

        const title = `Roll for: ${purpose}`;
        const description = ended ? 'Rolls are closed.' : 'Click the button to roll once.';
        const embedLength = title.length + description.length + fields.reduce((length, field) => length + field.name.length + field.value.length, 0);
        if (fields.length > 25 || embedLength > 6000) return undefined;

        const embed = new EmbedBuilder()
            .setTitle(title)
            .setDescription(description)
            .addFields(fields);

        return embed;
    };

    const buttonRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
            .setCustomId('roll-for')
            .setLabel('Roll 1-100')
            .setStyle(ButtonStyle.Primary)
    );

    await interaction.deferReply();
    const initialEmbed = createEmbed(rolls, highestRoll);
    if (!initialEmbed) throw new Error('Could not create the initial roll-for embed.');
    const reply = await interaction.editReply({ embeds: [initialEmbed], components: [buttonRow] });
    const collector = reply.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: duration * timeInMS.minute,
        filter: buttonInteraction => buttonInteraction.customId === 'roll-for'
    });

    const handleRoll = async (buttonInteraction: ButtonInteraction) => {
        if (rolls.has(buttonInteraction.user.id)) {
            await buttonInteraction.reply({ content: 'You have already rolled.', flags: MessageFlags.Ephemeral });
            return;
        }

        const nextRolls = new Map(rolls);
        const newRoll = roll(1, 100);
        nextRolls.set(buttonInteraction.user.id, newRoll);
        const nextHighestRoll = highestRoll === undefined || newRoll > highestRoll ? newRoll : highestRoll;
        const updatedEmbed = createEmbed(nextRolls, nextHighestRoll);
        if (!updatedEmbed) {
            await buttonInteraction.reply({
                content: 'The results have reached the embed display limit, so no additional rolls can be recorded.',
                flags: MessageFlags.Ephemeral
            });
            return;
        }

        rolls.set(buttonInteraction.user.id, newRoll);
        highestRoll = nextHighestRoll;
        await buttonInteraction.update({ embeds: [updatedEmbed] });
    };

    collector.on('collect', buttonInteraction => {
        void handleRoll(buttonInteraction).catch(console.error);
    });

    collector.on('end', () => {
        const finalEmbed = createEmbed(rolls, highestRoll, true);
        if (finalEmbed) void reply.edit({ embeds: [finalEmbed], components: [] }).catch(console.error);
    });
}

const name = 'roll-for';

const commandBuilder = new SlashCommandBuilder()
    .setName(name)
    .setDescription('Create a timed roll to decide who wins.')
    .addStringOption(option => option
        .setName('purpose')
        .setDescription('What is this roll for?')
        .setRequired(true)
        .setMaxLength(200)
    )
    .addIntegerOption(option => option
        .setName('minutes')
        .setDescription('How many minutes users have to roll (1-5).')
        .setMinValue(1)
        .setMaxValue(5)
    );

export default { execute, name, commandBuilder };
