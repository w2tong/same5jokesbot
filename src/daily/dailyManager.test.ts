import { Client, EmbedBuilder, User } from 'discord.js';
import * as dailyProgress from '../sql/tables/daily_progress';
import * as discordUtil from '../util/discordUtil';
import * as dailyCompletion from '../sql/daily-completion';
import { markDatabaseAvailable } from '../sql/database-availability';
import { lotteryEmitter } from '../commands/lottery/lotteryManager';
import * as dailyManager from './dailyManager';

const user = {
    id: '123456789012345678',
    username: 'username',
    displayAvatarURL: () => 'https://example.com/avatar.png',
} as unknown as User;
const inactiveUser = {
    id: '223456789012345678',
    username: 'inactive-user',
    displayAvatarURL: () => 'https://example.com/avatar.png',
} as unknown as User;
const client = {} as Client;
const channel = {
    isTextBased: () => true,
    send: jest.fn<Promise<void>, [{ embeds: EmbedBuilder[] }]>().mockResolvedValue(undefined),
};

const getDailyProgress = jest.spyOn(dailyProgress, 'getDailyProgress');
const updateDailyProgress = jest.spyOn(dailyProgress, 'updateDailyProgress');
const fetchChannel = jest.spyOn(discordUtil, 'fetchChannel');
const completeDailyReward = jest.spyOn(dailyCompletion, 'completeDailyReward');

beforeEach(() => {
    jest.clearAllMocks();
    markDatabaseAvailable();
    getDailyProgress.mockResolvedValue([]);
    updateDailyProgress.mockResolvedValue(undefined);
    fetchChannel.mockResolvedValue(channel as never);
    completeDailyReward.mockResolvedValue({ points: 10_500, coins: 5 });
});

describe('dailyManager.loadDailyProgress', () => {
    test('loads persisted progress and adds its daily IDs to the active set', async () => {
        getDailyProgress.mockResolvedValue([
            { USER_ID: user.id, DAILY_ID: 'lotteryBuy', PROGRESS: 1, COMPLETED: 1 },
        ]);

        await dailyManager.loadDailyProgress();

        expect(dailyManager.currDailies.has('lotteryBuy')).toBe(true);
        expect(dailyManager.userDailies[user.id].lotteryBuy).toEqual({
            progress: 1,
            completed: true,
        });
    });
});

describe('lottery daily progress', () => {
    test('completes and rewards the ticket-buy daily once its target is reached', async () => {
        getDailyProgress.mockResolvedValue([
            { USER_ID: user.id, DAILY_ID: 'lotteryBuy', PROGRESS: 0, COMPLETED: 0 },
        ]);
        await dailyManager.loadDailyProgress();

        lotteryEmitter.emit('buy', user, 1, client, 'channel-id');
        await new Promise<void>(resolve => setImmediate(resolve));

        expect(updateDailyProgress).toHaveBeenCalledWith(user.id, 'lotteryBuy', 1, false);
        expect(completeDailyReward).toHaveBeenCalledWith(user.id, 'lotteryBuy', 1, 10_000);
        expect(fetchChannel).toHaveBeenCalledWith(client, 'channel-id');
        expect(channel.send).toHaveBeenCalledTimes(1);
        const fields = channel.send.mock.calls[0][0].embeds[0].toJSON().fields;
        expect(fields).toEqual(expect.arrayContaining([
            expect.objectContaining({ name: 'Point Balance', value: '500 (+10,000)' }),
            expect.objectContaining({ name: 'New Point Balance', value: '10,500' }),
            expect.objectContaining({ name: 'Coin Balance', value: '4 (+1)' }),
            expect.objectContaining({ name: 'New Coin Balance', value: '5' }),
        ]));

        lotteryEmitter.emit('buy', user, 1, client, 'channel-id');
        await new Promise<void>(resolve => setImmediate(resolve));

        expect(completeDailyReward).toHaveBeenCalledTimes(1);
    });

    test('does not update or reward a daily that is not active', async () => {
        await dailyManager.loadDailyProgress();

        lotteryEmitter.emit('buy', inactiveUser, 1, client, 'channel-id');
        await new Promise<void>(resolve => setImmediate(resolve));

        expect(updateDailyProgress).not.toHaveBeenCalled();
        expect(completeDailyReward).not.toHaveBeenCalled();
    });
});
