import { Client, User } from 'discord.js';
import { updateCringePoints } from '../../sql/tables/cringe_points';
import { ProfitType, updateProfits } from '../../sql/tables/profits';
import { DeathRoll } from './DeathRoll';

jest.mock('../../sql/tables/cringe_points', () => ({
    updateCringePoints: jest.fn(),
}));
jest.mock('../../sql/tables/profits', () => ({
    ProfitType: { DeathRoll: 'deathroll' },
    updateProfits: jest.fn(),
}));

const updateCringePointsMock = updateCringePoints as jest.MockedFunction<typeof updateCringePoints>;
const updateProfitsMock = updateProfits as jest.MockedFunction<typeof updateProfits>;
const creator = { id: 'creator', username: 'Creator' } as User;
const opponent = { id: 'opponent', username: 'Opponent' } as User;
const client = {} as Client;

beforeEach(() => {
    jest.clearAllMocks();
    updateCringePointsMock.mockResolvedValue(undefined);
    updateProfitsMock.mockResolvedValue(undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
});

test('a zero random value produces roll one and awards the other player', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const game = new DeathRoll(creator, opponent, 100, 100, client, 'channel-id');

    await expect(game.roll(creator.id)).resolves.toEqual({ correctUser: true, ended: true });

    expect(game.getResults()).toEqual({ winner: opponent, loser: creator });
    expect(updateCringePointsMock).toHaveBeenCalledWith([
        { userId: opponent.id, points: 100 },
        { userId: creator.id, points: -100 },
    ]);
    expect(updateProfitsMock).toHaveBeenCalledWith([
        { userId: opponent.id, type: ProfitType.DeathRoll, profit: 100 },
        { userId: creator.id, type: ProfitType.DeathRoll, profit: -100 },
    ]);
    await expect(game.roll(opponent.id)).resolves.toEqual({ correctUser: false, ended: true });
    expect(updateCringePointsMock).toHaveBeenCalledTimes(1);
});

test('does not change game state for a player whose turn it is not', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const game = new DeathRoll(creator, opponent, 100, 100, client, 'channel-id');

    await expect(game.roll(opponent.id)).resolves.toEqual({ correctUser: false, ended: false });

    expect(game.turnUser).toBe(creator);
    expect(game.isEnded()).toBe(false);
    expect(updateCringePointsMock).not.toHaveBeenCalled();
});

test('does not allow rolls after the game expires', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const game = new DeathRoll(creator, opponent, 100, 100, client, 'channel-id');
    game.expire();

    await expect(game.roll(creator.id)).resolves.toEqual({ correctUser: false, ended: false });

    expect(game.turnUser).toBe(creator);
    expect(game.isExpired()).toBe(true);
    expect(updateCringePointsMock).not.toHaveBeenCalled();
});
