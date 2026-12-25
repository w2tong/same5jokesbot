import oracledb from 'oracledb';
import { markDatabaseAvailable } from './database-availability';
import { getHouseTransferPointUpdates, updatePointsAndProfits } from './points-and-profits';
import { ProfitType } from './tables/profits';

const connection = {
    execute: jest.fn(),
    commit: jest.fn(),
    rollback: jest.fn(),
    close: jest.fn(),
};
const getConnection = jest.spyOn(oracledb, 'getConnection') as jest.MockedFunction<typeof oracledb.getConnection>;

test('creates balanced point updates for house transfers', () => {
    expect(getHouseTransferPointUpdates(
        [{userId: 'player-id', points: 400}],
        'house-id',
    )).toEqual([
        {userId: 'player-id', points: 400},
        {userId: 'house-id', points: -400},
    ]);

    expect(getHouseTransferPointUpdates(
        [{userId: 'player-id', points: 400}],
        undefined,
    )).toEqual([]);
});

beforeEach(() => {
    jest.clearAllMocks();
    markDatabaseAvailable();
    connection.execute.mockResolvedValue({ rowsAffected: 1 });
    connection.commit.mockResolvedValue(undefined);
    connection.rollback.mockResolvedValue(undefined);
    connection.close.mockResolvedValue(undefined);
    getConnection.mockImplementation(() => connection as unknown as oracledb.Connection);
});

test('commits point and profit updates in one transaction', async () => {
    await updatePointsAndProfits(
        [
            {userId: 'winner-id', points: 250},
            {userId: 'loser-id', points: -250},
        ],
        [
            {userId: 'winner-id', type: ProfitType.DeathRoll, profit: 250},
            {userId: 'loser-id', type: ProfitType.Bet, profit: -250},
        ],
    );

    expect(connection.execute).toHaveBeenCalledTimes(4);
    expect(connection.execute).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining('MERGE INTO cringe_points'),
        { userId: 'winner-id', points: 250 },
        { autoCommit: false },
    );
    expect(connection.execute).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining('MERGE INTO cringe_points'),
        { userId: 'loser-id', points: -250 },
        { autoCommit: false },
    );
    expect(connection.execute).toHaveBeenNthCalledWith(
        3,
        expect.stringContaining('MERGE INTO profits'),
        { userId: 'winner-id', type: 'deathroll', winnings: 250, losses: 0 },
        { autoCommit: false },
    );
    expect(connection.execute).toHaveBeenNthCalledWith(
        4,
        expect.stringContaining('MERGE INTO profits'),
        { userId: 'loser-id', type: 'bet', winnings: 0, losses: 250 },
        { autoCommit: false },
    );
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.close).toHaveBeenCalledTimes(1);
});

test('rolls back all updates if any part of completion fails', async () => {
    connection.execute
        .mockResolvedValueOnce({ rowsAffected: 1 })
        .mockResolvedValueOnce({ rowsAffected: 1 })
        .mockRejectedValueOnce(new Error('profit update failed'));

    await expect(updatePointsAndProfits(
        [
            {userId: 'winner-id', points: 250},
            {userId: 'loser-id', points: -250},
        ],
        [
            {userId: 'winner-id', type: ProfitType.DeathRoll, profit: 250},
            {userId: 'loser-id', type: ProfitType.DeathRoll, profit: -250},
        ],
    )).rejects.toThrow('updatePointsAndProfits: Error: profit update failed');

    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.close).toHaveBeenCalledTimes(1);
});
