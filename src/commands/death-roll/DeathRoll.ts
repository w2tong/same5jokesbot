import { Client, EmbedBuilder, User, bold, time } from 'discord.js';
import { emptyEmbedFieldInline } from '../../util/discordUtil';
import { timeInMS } from '../../util/util';
import EventEmitter from 'events';
import TypedEmitter from 'typed-emitter';
import { updatePointsAndProfits } from '../../sql/points-and-profits';
import { ProfitType } from '../../sql/tables/profits';

type DeathRollEvents = {
    end: (winner: User, loser: User, wager: number, client: Client, channelId: string) => Promise<void>
}
const deathRollEmitter = new EventEmitter() as TypedEmitter<DeathRollEvents>;

const deathRollers = new Set<string>();
const rollButtonId = 'roll';
type Roll = {userId: string, roll: number};

class DeathRoll {
    private readonly creator: User;
    private readonly opponent: User;
    private readonly wager: number;
    private readonly startingRoll: number;
    private currentRoll: number;
    private turnUserValue: User;
    private readonly rollHistory: Roll[] = [];
    private expired = false;
    private static readonly idleTimeoutMs = 60 * timeInMS.minute;
    private readonly client: Client;
    private readonly channelId: string;

    constructor(creator: User, opponent: User, wager: number, startingRoll: number, client: Client, channelId: string) {
        this.creator = creator;
        this.opponent = opponent;
        this.wager = wager;
        this.startingRoll = this.currentRoll = startingRoll;
        this.turnUserValue = (Math.random() < 0.5) ? creator : opponent;
        this.client = client;
        this.channelId = channelId;
    }

    createEmbed(): EmbedBuilder {
        const turnUser = this.turnUserValue;
        const embed = new EmbedBuilder()
            .setTitle(`Death Roll ${this.isEnded() ? `(Winner: ${turnUser.username})` : this.expired ? '(Expired)' : ''}`)
            .addFields(
                {name: 'Creator', value: `${this.creator}`, inline: true},
                {name: 'Opponent', value: `${this.opponent}`, inline: true},
                emptyEmbedFieldInline,
                {name: 'Points', value: `${this.wager.toLocaleString()}`, inline: true},
                {name: 'Starting Roll', value: `${this.startingRoll.toLocaleString()}`, inline: true},
                emptyEmbedFieldInline,
                this.currentRoll !== 1 ? {name: 'Turn', value: `${turnUser}`, inline: true} : {name: 'Winner', value: `${turnUser} wins ${this.wager.toLocaleString()} points`, inline: true},
                {name: 'Current Roll', value: `${this.currentRoll.toLocaleString()}`, inline: true},
                emptyEmbedFieldInline,
                {name: 'Roll History', value: this.rollHistory.length ? this.rollHistory.map(roll => `${roll.userId === this.creator.id ? this.creator : this.opponent} rolled ${bold(roll.roll.toLocaleString())}`).join('\n') : 'None'}
            );
        if (!this.isEnded() && !this.expired) {
            embed.addFields(
                {name: 'Expires', value: `${time(new Date(Date.now() + DeathRoll.idleTimeoutMs), 'R')}`}
            );
        }
        return embed;
    }

    async roll(userId: string): Promise<{ correctUser: boolean; ended: boolean; }> {
        if (this.isEnded() || this.expired || userId !== this.turnUserValue.id) {
            return {correctUser: false, ended: this.isEnded()};
        }

        const rollingUser = this.turnUserValue;
        this.turnUserValue = rollingUser === this.creator ? this.opponent : this.creator;
        this.currentRoll = Math.floor(Math.random() * this.currentRoll) + 1;
        this.rollHistory.push({userId, roll: this.currentRoll});

        if (!this.isEnded()) return {correctUser: true, ended: false};

        const {winner, loser} = this.getResults();
        await updatePointsAndProfits(
            [
                {userId: winner.id, points: this.wager},
                {userId: loser.id, points: -this.wager}
            ],
            [
                {userId: winner.id, type: ProfitType.DeathRoll, profit: this.wager},
                {userId: loser.id, type: ProfitType.DeathRoll, profit: -this.wager}
            ],
        );
        deathRollEmitter.emit('end', winner, loser, this.wager, this.client, this.channelId);
        return {correctUser: true, ended: true};
    }

    isEnded(): boolean {
        return this.currentRoll === 1;
    }

    expire(): void {
        if (!this.isEnded()) this.expired = true;
    }

    isExpired(): boolean {
        return this.expired;
    }

    getResults(): {winner: User, loser: User} {
        return this.turnUserValue === this.creator
            ? {winner: this.creator, loser: this.opponent}
            : {winner: this.opponent, loser: this.creator};
    }

    get turnUser() {
        return this.turnUserValue;
    }

    static get idleTimeout() {
        return DeathRoll.idleTimeoutMs;
    }
}

export { deathRollers, rollButtonId, DeathRoll, deathRollEmitter };