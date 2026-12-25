import { ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, ChatInputCommandInteraction, ComponentType, MessageFlags, SlashCommandBuilder, userMention } from 'discord.js';
import { DeathRoll } from './DeathRoll';
import { getUserCringePoints } from '../../sql/tables/cringe_points';

const houseMaxWager = 25_000;

async function execute(interaction: ChatInputCommandInteraction) {
    await interaction.deferReply();
    const reply = await interaction.fetchReply();
    const user = interaction.user;
    const opponent = interaction.options.getUser('user');
    const wager = interaction.options.getInteger('wager');
    const startingRoll = interaction.options.getInteger('roll') ?? 100;

    if (!opponent || !wager) {
        await interaction.editReply('Error creating bet (invalid opponent or wager).');
        return;
    }

    if (user.id === opponent.id) {
        await interaction.editReply('You cannot duel yourself.');
        return;
    }

    const isHouseBot = opponent.bot && opponent.id === interaction.client.user?.id;
    if (opponent.bot && !isHouseBot) {
        await interaction.editReply('You cannot challenge bots to a death roll.');
        return;
    }

    if (isHouseBot) {
        if (wager > houseMaxWager) {
            await interaction.editReply(`Bot max wager is ${houseMaxWager.toLocaleString()}`);
            return;
        }

        const deathRoll = new DeathRoll(user, opponent, wager, startingRoll, interaction.client, interaction.channelId);
        while (!deathRoll.isEnded()) {
            await deathRoll.roll(deathRoll.turnUser.id);
        }
        await interaction.editReply({ embeds: [deathRoll.createEmbed()], components: [] });
        return;
    }

    const userPoints = await getUserCringePoints(user.id) ?? 0;
    const opponentPoints = await getUserCringePoints(opponent.id) ?? 0;
    if (userPoints < wager || opponentPoints < wager) {
        await interaction.editReply('You and/or your opponent do not have enough points.');
        return;
    }

    const deathRoll = new DeathRoll(user, opponent, wager, startingRoll, interaction.client, interaction.channelId);

    const buttonsRow = new ActionRowBuilder<ButtonBuilder>();
    buttonsRow.addComponents(
        new ButtonBuilder()
            .setCustomId('roll')
            .setLabel('Roll')
            .setStyle(ButtonStyle.Success)
    );

    if (reply.channel && reply.channel.isTextBased() && 'send' in reply.channel) {
        await reply.channel.send(`${userMention(user.id)} challenged ${userMention(opponent.id)} to a death roll.`).catch(console.error);
    }
    await interaction.editReply({ embeds: [deathRoll.createEmbed()], components: !deathRoll.isEnded() && !deathRoll.isExpired() ? [buttonsRow] : [] });

    const rollButtonFilter = async (i: ButtonInteraction) => {
        if (user.id !== i.user.id && opponent.id !== i.user.id) {
            await i.reply({
                content: 'You are not in this death roll.',
                flags: MessageFlags.Ephemeral
            });
            return false;
        }
        return true;
    };

    const buttonCollector = reply.createMessageComponentCollector({ componentType: ComponentType.Button, time: DeathRoll.idleTimeout, filter: rollButtonFilter });
    const handleRollButton = async (buttonInteraction: ButtonInteraction) => {
        const { correctUser, ended } = await deathRoll.roll(buttonInteraction.user.id);
        if (ended) buttonCollector.stop();
        else {
            if (correctUser) {
                buttonCollector.resetTimer();
                await buttonInteraction.update({ embeds: [deathRoll.createEmbed()] });
            }
            else {
                await buttonInteraction.reply({ content: 'It is not your turn.', flags: MessageFlags.Ephemeral });
            }
        }
    };
    buttonCollector.on('collect', buttonInteraction => {
        void handleRollButton(buttonInteraction).catch((error: unknown) => {
            console.error('Failed to process death roll button:', error);
            buttonCollector.stop();
        });
    });

    buttonCollector.on('end', () => {
        if (!deathRoll.isEnded()) {
            deathRoll.expire();
        }
        void reply.edit({ embeds: [deathRoll.createEmbed()], components: [] }).catch((error: unknown) => {
            console.error('Failed to finalize death roll:', error);
        });
    });
}

const name = 'death-roll';

const commandBuilder = new SlashCommandBuilder()
    .setName(name)
    .setDescription('Challenge another user to a Death Roll.')
    .addUserOption(option => option
        .setName('user')
        .setDescription('Select a user to duel.')
        .setRequired(true)
    )
    .addIntegerOption(option => option
        .setName('wager')
        .setDescription('Enter the wager to duel with.')
        .setRequired(true)
        .setMinValue(1)
    )
    .addIntegerOption(option => option
        .setName('roll')
        .setDescription('Enter the starting roll.')
        .setMinValue(10)
    );

export default { execute, name, commandBuilder };