import { Client, User } from 'discord.js';
import Card, { Value } from '../../cards/Card';
import Deck from '../../cards/Deck';
import { ProfitType } from '../../sql/tables/profits';
import { getHouseTransferPointUpdates, updatePointsAndProfits } from '../../sql/points-and-profits';
import BlackjackGame, { blackjackEmitter } from './BlackjackGame';

jest.mock('../../sql/points-and-profits', () => ({
    getHouseTransferPointUpdates: jest.fn((updates: {userId: string, points: number}[]) => updates),
    updatePointsAndProfits: jest.fn(),
}));

const getHouseTransferPointUpdatesMock = getHouseTransferPointUpdates as jest.MockedFunction<typeof getHouseTransferPointUpdates>;
const updatePointsAndProfitsMock = updatePointsAndProfits as jest.MockedFunction<typeof updatePointsAndProfits>;
const user = {
    id: 'player-id',
    username: 'Player',
    displayAvatarURL: jest.fn().mockReturnValue('https://example.com/avatar.png'),
} as unknown as User;
const client = {} as Client;

function setDrawOrder(...values: Value[]) {
    const cards = values.map(value => new Card('S', value));
    jest.spyOn(Deck.prototype, 'shuffle').mockImplementation(() => undefined);
    jest.spyOn(Deck.prototype, 'draw').mockImplementation(() => cards.shift());
}

function createGame(wager = 200, balance = 1_000) {
    return new BlackjackGame(user, 1, wager, balance, client, 'channel-id');
}

beforeEach(() => {
    jest.clearAllMocks();
    getHouseTransferPointUpdatesMock.mockImplementation(updates => updates);
    updatePointsAndProfitsMock.mockResolvedValue(undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
});

test('pays a natural blackjack at the blackjack payout rate', async () => {
    setDrawOrder('A', '9', 'K', '7');
    const game = createGame();

    await game.startGame();

    expect(game.isEnded()).toBe(true);
    expect(getHouseTransferPointUpdatesMock).toHaveBeenCalledWith([
        {userId: user.id, points: 300},
    ]);
    expect(updatePointsAndProfitsMock).toHaveBeenCalledWith(
        [{userId: user.id, points: 300}],
        [{userId: user.id, type: ProfitType.Blackjack, profit: 300}],
    );
    const fields = game.createEmbed().toJSON().fields;
    expect(fields?.find(field => field.name === 'New Balance')?.value).toBe('1,300');
});

test('does not make a points or profit update when both player and dealer have blackjack', async () => {
    setDrawOrder('A', 'A', 'K', 'K');
    const game = createGame();

    await game.startGame();

    expect(game.isEnded()).toBe(true);
    expect(updatePointsAndProfitsMock).not.toHaveBeenCalled();
    const embed = game.createEmbed().toJSON();
    expect(embed.author?.name).toContain('(Tie)');
    expect(embed.fields?.find(field => field.name === 'Balance')?.value).toBe('1,000 (0)');
});

test('ends the game as a loss when a hit takes the player over 21', async () => {
    setDrawOrder('10', '6', '9', '9', '5');
    const game = createGame(100);

    await game.startGame();
    await expect(game.input('Hit')).resolves.toEqual({valid: true});

    expect(game.isEnded()).toBe(true);
    expect(updatePointsAndProfitsMock).toHaveBeenCalledWith(
        [{userId: user.id, points: -100}],
        [{userId: user.id, type: ProfitType.Blackjack, profit: -100}],
    );
});

test('rejects split and double when those actions are unavailable', async () => {
    setDrawOrder('8', '6', '7', '9');
    const game = createGame(100, 199);
    await game.startGame();

    await expect(game.input('Split')).resolves.toEqual({
        valid: false,
        msg: 'This doesn\'t do anything right now.',
    });
    await expect(game.input('Double')).resolves.toEqual({
        valid: false,
        msg: 'You do not have enough points to Double Down (Balance: 199).',
    });
    expect(updatePointsAndProfitsMock).not.toHaveBeenCalled();
});

test('doubles the wager before resolving a successful double down', async () => {
    setDrawOrder('5', '5', '6', '6', '10', '5', '3');
    const game = createGame(100, 1_000);
    await game.startGame();

    await expect(game.input('Double')).resolves.toEqual({valid: true});

    expect(game.isEnded()).toBe(true);
    expect(updatePointsAndProfitsMock).toHaveBeenCalledWith(
        [{userId: user.id, points: 200}],
        [{userId: user.id, type: ProfitType.Blackjack, profit: 200}],
    );
});

test('allows double down when the balance exactly covers the doubled wager', async () => {
    setDrawOrder('8', '6', '7', '9', '2', '2');
    const game = createGame(100, 200);
    await game.startGame();

    await expect(game.input('Double')).resolves.toEqual({valid: true});

    expect(game.isEnded()).toBe(true);
    expect(updatePointsAndProfitsMock).not.toHaveBeenCalled();
});

test('does not process another action while the game is being settled', async () => {
    setDrawOrder('10', '6', '9', '9', '5');
    let finishTransaction: (() => void) | undefined;
    updatePointsAndProfitsMock.mockImplementation(() => new Promise<void>(resolve => {
        finishTransaction = resolve;
    }));
    const game = createGame(100);
    await game.startGame();

    const endingInput = game.input('Stand');
    await expect(game.input('Hit')).resolves.toEqual({
        valid: false,
        msg: 'This blackjack game is already ending or has ended.',
    });
    expect(updatePointsAndProfitsMock).toHaveBeenCalledTimes(1);

    finishTransaction?.();
    await endingInput;
    expect(game.isEnded()).toBe(true);
});

test('logs rejected async end-event listeners', async () => {
    const listenerError = new Error('listener failed');
    const listener = jest.fn().mockRejectedValue(listenerError);
    const logError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    blackjackEmitter.on('end', listener);
    setDrawOrder('A', '9', 'K', '7');

    try {
        await createGame().startGame();
        await new Promise<void>(resolve => setImmediate(resolve));

        expect(logError).toHaveBeenCalledWith('Blackjack event listener failed:', listenerError);
    } finally {
        blackjackEmitter.off('end', listener);
    }
});
