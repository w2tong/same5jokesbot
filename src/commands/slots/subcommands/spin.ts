import { ChatInputCommandInteraction, Client, EmbedBuilder, SlashCommandSubcommandBuilder, User, bold } from 'discord.js';
import { Emotes, emotes } from '../../../util/emotes';
import { getUserCringePoints } from '../../../sql/tables/cringe_points';
import { ProfitType } from '../../../sql/tables/profits';
import { getHouseTransferPointUpdates, updatePointsAndProfits } from '../../../sql/points-and-profits';
import EventEmitter from 'events';
import TypedEmitter from 'typed-emitter';
import spin from '../spin';

type SlotsEvents = {
    end: (user: User, wager: number, profit: number, client: Client, channelId: string) => Promise<void>;
};
const slotsEmitter = new EventEmitter() as TypedEmitter<SlotsEvents>;

const maxWager = 1_000_000;
const maxSpins = 1_000;

async function execute(interaction: ChatInputCommandInteraction) {
    try {
        await interaction.deferReply();
        const user = interaction.user;
        const wager = interaction.options.getInteger('wager');
        const numOfSpins = interaction.options.getInteger('spins') ?? 1;
        if (!wager) {
            void interaction.editReply('Error spinning slot machine.');
            return;
        }
        const totalWager = wager * numOfSpins;
        const balance = await getUserCringePoints(user.id) ?? 0;
        if (wager * numOfSpins > balance) {
            await interaction.editReply({ content: `You do not have enough points (Balance ${bold(balance.toLocaleString())}).`, files: ['https://i.kym-cdn.com/photos/images/original/002/508/125/847.jpg'] });
            return;
        }
        let bestSpin = '';
        let maxWinnings = -Infinity;
        let winnings = 0;
        let freeSpins = 0;

        for (let i = 0; i < numOfSpins + freeSpins; i++) {
            const result = spin(wager);
            winnings += result.winnings;
            freeSpins += result.freeSpins;
            if (result.winnings > maxWinnings) {
                maxWinnings = result.winnings;
                bestSpin = result.spinString;
            }
        }

        const profit = winnings - totalWager;
        const balanceFieldValue = `${balance.toLocaleString()} (${profit > 0 ? '+' : ''}${profit.toLocaleString()})`;
        const newBalanceFieldValue = (balance + profit).toLocaleString();

        if (profit !== 0) {
            await updatePointsAndProfits(
                getHouseTransferPointUpdates([{userId: user.id, points: profit}]),
                [{userId: user.id, type: ProfitType.Slots, profit}],
            );
        }
        slotsEmitter.emit('end', user, totalWager, profit, interaction.client, interaction.channelId);

        const embed = new EmbedBuilder()
            .setAuthor({ name: `${user.username}'s spin${numOfSpins > 1 ? 's' : ''}`, iconURL: user.displayAvatarURL() })
            .addFields(
                { name: 'Points Bet', value: `${wager.toLocaleString()} ${(numOfSpins + freeSpins) > 1 ? `(x${numOfSpins}${freeSpins > 0 ? ` + ${freeSpins}` : ''})` : ''}`, inline: true },
                { name: 'Winnings', value: `${winnings.toLocaleString()}`, inline: true },
                { name: `Best ${emotes[Emotes.borpaSpin] ?? 'Spin'}`, value: `${bestSpin}`, inline: true },
                { name: 'Balance ', value: balanceFieldValue, inline: true },
                { name: 'New Balance ', value: newBalanceFieldValue, inline: true },
            );
        void interaction.editReply({ embeds: [embed] });
    }
    catch (err) {
        console.log(err);
    }
}

const name = 'spin';

const subcommandBuilder = new SlashCommandSubcommandBuilder()
    .setName(name)
    .setDescription('slots spin wheel.')
    .addIntegerOption((option) => option
        .setName('wager')
        .setDescription('Enter your wager')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(maxWager)
    )
    .addIntegerOption((option) => option
        .setName('spins')
        .setDescription('Enter the number of spins.')
        .setMaxValue(1)
        .setMaxValue(maxSpins)
    );

export default { execute, name, subcommandBuilder };
export { spin, slotsEmitter };