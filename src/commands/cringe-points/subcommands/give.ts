import { ChatInputCommandInteraction, EmbedBuilder, SlashCommandSubcommandBuilder, bold } from 'discord.js';
import { getUserCringePoints, updateCringePoints } from '../../../sql/tables/cringe_points';
import { emptyEmbedFieldInline, replyEphemeral } from '../../../util/discordUtil';

async function execute(interaction: ChatInputCommandInteraction) {
    const giver = interaction.user;
    const recipient = interaction.options.getUser('user');
    const amount = interaction.options.getInteger('amount');
    if (!recipient || !amount) {
        await replyEphemeral(interaction, 'Error getting input.');
        return;
    }

    if (giver.id === recipient.id) {
        await replyEphemeral(interaction, 'You cannot give Cringe points to yourself.');
        return;
    }

    if (recipient.bot && recipient.id !== process.env.CLIENT_ID) {
        await replyEphemeral(interaction, 'You cannot give Cringe points to a bot (except this bot).');
        return;
    }

    const giverCringePoints = await getUserCringePoints(giver.id) ?? 0;
    if (amount > giverCringePoints) {
        await replyEphemeral(interaction, `You do not have enough points (Balance: ${bold(giverCringePoints.toLocaleString())}).`);
        return;
    }

    await interaction.deferReply();
    const recipientCringePoints = await getUserCringePoints(recipient.id) ?? 0;
    await updateCringePoints([
        { userId: giver.id, points: -amount },
        { userId: recipient.id, points: amount }
    ]);

    const embed = new EmbedBuilder()
        .setTitle(`${giver.username} gifted points to ${recipient.username}`)
        .addFields(
            { name: 'Giver', value: `${giver}`, inline: true },
            { name: 'Recipient', value: `${recipient}`, inline: true },
            emptyEmbedFieldInline,
            { name: 'Balance', value: `${giverCringePoints.toLocaleString()} (-${amount.toLocaleString()})`, inline: true },
            { name: 'Balance', value: `${recipientCringePoints.toLocaleString()} (+${amount.toLocaleString()})`, inline: true },
            emptyEmbedFieldInline,
            { name: 'New Balance', value: `${(giverCringePoints - amount).toLocaleString()}`, inline: true },
            { name: 'New Balance', value: `${(recipientCringePoints + amount).toLocaleString()}`, inline: true },
            emptyEmbedFieldInline
        );
    void interaction.editReply({ embeds: [embed] });
}

const name = 'give';

const subcommandBuilder = new SlashCommandSubcommandBuilder()
    .setName(name)
    .setDescription('Give your Cringe points to another user.')
    .addUserOption(option => option
        .setName('user')
        .setDescription('Select a user.')
        .setRequired(true)
    )
    .addIntegerOption(option => option
        .setName('amount')
        .setDescription('Enter the amount of points.')
        .setRequired(true)
        .setMinValue(1)
    );

export default { execute, name, subcommandBuilder };