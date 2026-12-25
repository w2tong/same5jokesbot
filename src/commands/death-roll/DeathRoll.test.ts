import { Client, User } from 'discord.js';
import { updatePointsAndProfits } from '../../sql/points-and-profits';
import { DeathRoll } from './DeathRoll';

jest.mock('../../sql/points-and-profits', () => ({
    updatePointsAndProfits: jest.fn(),
}));

const updatePointsAndProfitsMock = updatePointsAndProfits as jest.MockedFunction<typeof updatePointsAndProfits>;
const creator = { id: 'creator', username: 'Creator' } as User;
const opponent = { id: 'opponent', username: 'Opponent' } as User;
const client = {} as Client;

beforeEach(() => {
    jest.clearAllMocks();
    updatePointsAndProfitsMock.mockResolvedValue(undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
});

test('a zero random value produces roll one and awards the other player', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const game = new DeathRoll(creator, opponent, 100, 100, client, 'channel-id');

    await expect(game.roll(creator.id)).resolves.toEqual({ correctUser: true, ended: true });

    expect(game.getResults()).toEqual({ winner: opponent, loser: creator });
    expect(updatePointsAndProfitsMock).toHaveBeenCalledWith(
        [
            {userId: opponent.id, points: 100},
            {userId: creator.id, points: -100},
        ],
        [
            {userId: opponent.id, type: 'deathroll', profit: 100},
            {userId: creator.id, type: 'deathroll', profit: -100},
        ],
    );
    await expect(game.roll(opponent.id)).resolves.toEqual({ correctUser: false, ended: true });
    expect(updatePointsAndProfitsMock).toHaveBeenCalledTimes(1);
});

test('does not change game state for a player whose turn it is not', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const game = new DeathRoll(creator, opponent, 100, 100, client, 'channel-id');

    await expect(game.roll(opponent.id)).resolves.toEqual({ correctUser: false, ended: false });

    expect(game.turnUser).toBe(creator);
    expect(game.isEnded()).toBe(false);
    expect(updatePointsAndProfitsMock).not.toHaveBeenCalled();
});

test('does not allow rolls after the game expires', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    const game = new DeathRoll(creator, opponent, 100, 100, client, 'channel-id');
    game.expire();

    await expect(game.roll(creator.id)).resolves.toEqual({ correctUser: false, ended: false });

    expect(game.turnUser).toBe(creator);
    expect(game.isExpired()).toBe(true);
    expect(updatePointsAndProfitsMock).not.toHaveBeenCalled();
});
