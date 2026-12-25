import { ChatInputCommandInteraction, EmbedBuilder, MessageFlags, SlashCommandSubcommandBuilder, bold } from 'discord.js';
import { getUserCringePoints } from '../../../sql/tables/cringe_points';
import { getDailyCoins } from '../../../sql/tables/daily_coins';
import { buyDailyCoins } from '../../../sql/daily-coin-purchase';
import { logError } from '../../../logger';
const CoinCost = 1_000_000;

async function execute(interaction: ChatInputCommandInteraction) {
    const user = interaction.user;
    const amount = interaction.options.getInteger('amount') ?? 1;

    const userCringePoints = await getUserCringePoints(user.id) ?? 0;
    const userCoinsTotal = await getDailyCoins(user.id) ?? 0;
    const cringePointsCost = CoinCost * amount;
    if (userCringePoints < cringePointsCost) {
        await interaction.reply({
            content: `You do not have enough points (Balance: ${bold(userCringePoints.toLocaleString())}).`,
            flags: MessageFlags.Ephemeral
        });
        return;
    }

    await interaction.deferReply();
    try {
        await buyDailyCoins(user.id, amount, cringePointsCost);
    } catch (err) {
        logError(err);
        const content = err instanceof Error && err.message.includes('Insufficient points')
            ? `You do not have enough points (Balance: ${bold(userCringePoints.toLocaleString())}).`
            : 'There was an error buying coins. Please try again later.';
        await interaction.editReply({ content });
        return;
    }

    const embed = new EmbedBuilder()
        .setTitle(`${user.username} bought ${amount} coin(s)`)
        .addFields(
            { name: 'Points', value: `${userCringePoints.toLocaleString()} (-${cringePointsCost.toLocaleString()})`, inline: true },
            { name: 'Coins', value: `${userCoinsTotal.toLocaleString()} (+${amount.toLocaleString()})`, inline: true });
    void interaction.editReply({ embeds: [embed] });
}

const name = 'buy-coins';

const subcommandBuilder = new SlashCommandSubcommandBuilder()
    .setName(name)
    .setDescription(`Buy a coin with ${CoinCost.toLocaleString()} points each.`)
    .addIntegerOption(option => option
        .setName('amount')
        .setDescription('Enter the amount of coins you want to redeem.')
        .setMinValue(1)
    );

export default { execute, name, subcommandBuilder };