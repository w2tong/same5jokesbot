import { Client, TextChannel } from 'discord.js';
import * as discordUtil from '../../util/discordUtil';
import { ProfitType } from '../../sql/tables/profits';
import * as pointsAndProfits from '../../sql/points-and-profits';
import { BetResult, createBet, getBet, deleteBet, endBet, resolveBet } from './betManager';

jest.mock('../../util/discordUtil', () => ({
    emptyEmbedFieldInline: { name: '\u200b', value: '\u200b', inline: true },
    fetchChannel: jest.fn(),
    fetchMessage: jest.fn(),
}));

jest.mock('../../sql/points-and-profits', () => ({
    updatePointsAndProfits: jest.fn(),
}));

const fetchChannelMock = discordUtil.fetchChannel as jest.MockedFunction<typeof discordUtil.fetchChannel>;
const fetchMessageMock = discordUtil.fetchMessage as jest.MockedFunction<typeof discordUtil.fetchMessage>;
const updatePointsAndProfitsMock = pointsAndProfits.updatePointsAndProfits as jest.MockedFunction<typeof pointsAndProfits.updatePointsAndProfits>;

const client = {} as Client;
type MessageEditOptions = {
    embeds?: unknown[];
    components?: unknown[];
};
const messageEditMock = jest.fn<Promise<void>, [MessageEditOptions]>().mockResolvedValue(undefined);
const message = {
    edit: messageEditMock,
};
const channel = {
    messages: {},
} as unknown as TextChannel;

beforeEach(() => {
    jest.clearAllMocks();
    fetchChannelMock.mockResolvedValue(channel);
    fetchMessageMock.mockResolvedValue(message as never);
    updatePointsAndProfitsMock.mockResolvedValue(undefined);
});

afterEach(async () => {
    const betIds = ['creator', 'invalid', 'yes-result', 'no-result', 'delete', 'end', 'state', 'getters', 'embed'];
    await Promise.all(betIds.map(async userId => {
        await deleteBet(userId, client);
    }));
});

test('createBet rejects duplicate bets and getBet returns the active bet', () => {
    const bet = createBet('Will it happen?', 'creator', Date.now() + 60_000, 'channel-id', 'message-id');

    expect(bet).not.toBeNull();
    expect(createBet('Another bet', 'creator', Date.now() + 60_000, 'channel-id', 'message-id')).toBeNull();
    expect(getBet('creator')).toBe(bet);
});

test('tracks Yes and No bets independently and accumulates repeated votes', () => {
    const bet = createBet('Vote test', 'creator', Date.now() + 60_000, 'channel-id', 'message-id');

    bet?.addYesBetter('yes-user', 100);
    bet?.addNoBetter('no-user', 50);
    bet?.addNoBetter('no-user', 25);

    expect(bet?.isYesBetter('yes-user')).toBe(true);
    expect(bet?.isNoBetter('no-user')).toBe(true);
    expect(bet?.getYesBetters()).toEqual({ 'yes-user': 100 });
    expect(bet?.getNoBetters()).toEqual({ 'no-user': 75 });
    expect(bet?.getYesTotal()).toBe(100);
    expect(bet?.getNoTotal()).toBe(75);
    expect(bet?.getUserPointsBet('no-user')).toBe(75);
});

test('deleteBet marks the bet deleted, edits the message, and removes it', async () => {
    const bet = createBet('Delete test', 'delete', Date.now() + 60_000, 'channel-id', 'message-id');
    bet?.addYesBetter('yes-user', 100);

    await expect(deleteBet('delete', client)).resolves.toBe(true);

    expect(fetchChannelMock).toHaveBeenCalledWith(client, 'channel-id');
    expect(fetchMessageMock).toHaveBeenCalledWith(channel.messages, 'message-id');
    expect(messageEditMock).toHaveBeenCalledWith({
        embeds: [bet?.createBetEmbed()],
        components: [],
    });
    expect(getBet('delete')).toBeNull();
});

test('endBet edits the message and ends betting', async () => {
    const bet = createBet('End test', 'end', Date.now() + 60_000, 'channel-id', 'message-id');

    await expect(endBet('end', client)).resolves.toBe(true);

    expect(bet?.isEnded()).toBe(true);
    const editOptions = messageEditMock.mock.calls[0][0];
    expect(editOptions.components).toEqual([]);
    expect(editOptions.embeds).toHaveLength(1);
});

test('deleteBet and endBet return false when there is no active bet', async () => {
    await expect(deleteBet('missing-delete', client)).resolves.toBe(false);
    await expect(endBet('missing-end', client)).resolves.toBe(false);

    expect(fetchChannelMock).not.toHaveBeenCalled();
    expect(fetchMessageMock).not.toHaveBeenCalled();
});

test('tracks deleted state and unknown users have no points bet', () => {
    const bet = createBet('State test', 'state', Date.now() + 60_000, 'channel-id', 'message-id');

    expect(bet?.isDeleted()).toBe(false);
    expect(bet?.getUserPointsBet('unknown-user')).toBe(0);

    bet?.delete();

    expect(bet?.isDeleted()).toBe(true);
    expect(bet?.isEnded()).toBe(true);
});

test('covers Bet state getters and repeated Yes bets', () => {
    const bet = createBet('State getters', 'getters', Date.now() + 60_000, 'channel-id', 'message-id');

    bet?.addYesBetter('yes-user', 100);
    bet?.addYesBetter('yes-user', 25);
    bet?.addNoBetter('no-user', 75);

    expect(bet?.isYesBetter('yes-user')).toBe(true);
    expect(bet?.isYesBetter('unknown-user')).toBe(false);
    expect(bet?.isNoBetter('no-user')).toBe(true);
    expect(bet?.isNoBetter('unknown-user')).toBe(false);
    expect(bet?.getYesBetters()).toEqual({ 'yes-user': 125 });
    expect(bet?.getNoBetters()).toEqual({ 'no-user': 75 });
    expect(bet?.getYesTotal()).toBe(125);
    expect(bet?.getNoTotal()).toBe(75);
    expect(bet?.getUserPointsBet('yes-user')).toBe(125);
    expect(bet?.getName()).toBe('State getters');
    expect(bet?.isValid()).toBe(true);
});

test('creates active and deleted bet embeds', () => {
    const bet = createBet('Embed test', 'embed', Date.now() + 60_000, 'channel-id', 'message-id');
    bet?.addYesBetter('yes-user', 100);
    bet?.addNoBetter('no-user', 50);

    expect(bet?.createBetEmbed()).toBeDefined();

    bet?.delete();
    expect(bet?.createBetEmbed()).toBeDefined();
});

test('returns an invalid-bet result without updating points', async () => {
    const bet = createBet('Invalid test', 'invalid', Date.now() + 60_000, 'channel-id', 'message-id');
    bet?.addYesBetter('yes-user', 100);

    await expect(resolveBet('invalid', BetResult.Yes, client)).resolves.toEqual({
        content: 'Bet Invalid test is invalid. You cannot resolve it.',
    });

    expect(updatePointsAndProfitsMock).not.toHaveBeenCalled();
});

test('resolves a Yes result and settles all winners and losers', async () => {
    const bet = createBet('Yes result', 'yes-result', Date.now() + 60_000, 'channel-id', 'message-id');
    bet?.addYesBetter('yes-large', 100);
    bet?.addYesBetter('yes-small', 50);
    bet?.addNoBetter('no-large', 50);
    bet?.addNoBetter('no-small', 50);

    await expect(resolveBet('yes-result', BetResult.Yes, client)).resolves.toEqual(
        expect.objectContaining({
            content: 'Bet Yes result ended with YES',
            embeds: [expect.anything()],
        }),
    );

    expect(updatePointsAndProfitsMock).toHaveBeenCalledWith(
        [
            { userId: 'yes-large', points: 67 },
            { userId: 'yes-small', points: 34 },
            { userId: 'no-large', points: -50 },
            { userId: 'no-small', points: -50 },
        ],
        [
            { userId: 'yes-large', type: ProfitType.Bet, profit: 67 },
            { userId: 'yes-small', type: ProfitType.Bet, profit: 34 },
            { userId: 'no-large', type: ProfitType.Bet, profit: -50 },
            { userId: 'no-small', type: ProfitType.Bet, profit: -50 },
        ],
    );
    expect(getBet('yes-result')).toBeNull();
});

test('resolves a No result and settles all winners and losers', async () => {
    const bet = createBet('No result', 'no-result', Date.now() + 60_000, 'channel-id', 'message-id');
    bet?.addYesBetter('yes-user', 50);
    bet?.addNoBetter('no-large', 100);
    bet?.addNoBetter('no-small', 50);

    await expect(resolveBet('no-result', BetResult.No, client)).resolves.toEqual(
        expect.objectContaining({
            content: 'Bet No result ended with NO',
            embeds: [expect.anything()],
        }),
    );

    expect(updatePointsAndProfitsMock).toHaveBeenCalledWith(
        [
            { userId: 'no-large', points: 34 },
            { userId: 'no-small', points: 17 },
            { userId: 'yes-user', points: -50 },
        ],
        [
            { userId: 'no-large', type: ProfitType.Bet, profit: 34 },
            { userId: 'no-small', type: ProfitType.Bet, profit: 17 },
            { userId: 'yes-user', type: ProfitType.Bet, profit: -50 },
        ],
    );
    expect(getBet('no-result')).toBeNull();
});

test('returns an active-bet error when no bet exists', async () => {
    await expect(resolveBet('missing', BetResult.Yes, client)).resolves.toEqual({
        content: 'You don\'t have an active bet.',
    });
});
