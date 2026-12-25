import oracledb from 'oracledb';
import { completeDailyReward } from './daily-completion';
import { markDatabaseAvailable } from './database-availability';

const connection = {
    execute: jest.fn(),
    commit: jest.fn(),
    rollback: jest.fn(),
    close: jest.fn(),
};
const getConnection = jest.spyOn(oracledb, 'getConnection') as jest.MockedFunction<typeof oracledb.getConnection>;

beforeEach(() => {
    jest.clearAllMocks();
    markDatabaseAvailable();
    connection.execute.mockResolvedValue({ rowsAffected: 1 });
    connection.commit.mockResolvedValue(undefined);
    connection.rollback.mockResolvedValue(undefined);
    connection.close.mockResolvedValue(undefined);
    getConnection.mockImplementation(() => connection as unknown as oracledb.Connection);
});

describe('completeDailyReward', () => {
    test('marks the quest complete and awards points and a coin in one transaction', async () => {
        connection.execute
            .mockResolvedValueOnce({ rowsAffected: 1 })
            .mockResolvedValueOnce({})
            .mockResolvedValueOnce({})
            .mockResolvedValueOnce({ rows: [{ POINTS: 10_500 }] })
            .mockResolvedValueOnce({ rows: [{ COINS: 5 }] });
        await expect(completeDailyReward('user-id', 'lotteryBuy', 1, 10_000))
            .resolves.toEqual({ points: 10_500, coins: 5 });

        expect(connection.execute).toHaveBeenNthCalledWith(
            1,
            expect.stringContaining('AND completed = 0'),
            { userId: 'user-id', dailyId: 'lotteryBuy', maxProgress: 1 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            2,
            expect.stringContaining('MERGE INTO cringe_points'),
            { userId: 'user-id', points: 10_000 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            3,
            expect.stringContaining('MERGE INTO daily_coins'),
            { userId: 'user-id', coins: 1 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            4,
            expect.stringContaining('FROM cringe_points'),
            { userId: 'user-id' },
            { outFormat: oracledb.OUT_FORMAT_OBJECT },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            5,
            expect.stringContaining('FROM daily_coins'),
            { userId: 'user-id' },
            { outFormat: oracledb.OUT_FORMAT_OBJECT },
        );
        expect(connection.commit).toHaveBeenCalledTimes(1);
        expect(connection.rollback).not.toHaveBeenCalled();
        expect(connection.close).toHaveBeenCalledTimes(1);
    });

    test('does not award rewards if another completion already claimed the quest', async () => {
        connection.execute.mockResolvedValue({ rowsAffected: 0 });

        await expect(completeDailyReward('user-id', 'lotteryBuy', 1, 10_000)).resolves.toBeNull();

        expect(connection.execute).toHaveBeenCalledTimes(1);
        expect(connection.commit).toHaveBeenCalledTimes(1);
        expect(connection.rollback).not.toHaveBeenCalled();
    });

    test('rolls back all changes if awarding the coin fails', async () => {
        connection.execute
            .mockResolvedValueOnce({ rowsAffected: 1 })
            .mockResolvedValueOnce({})
            .mockRejectedValueOnce(new Error('coin update failed'));

        await expect(completeDailyReward('user-id', 'lotteryBuy', 1, 10_000))
            .rejects.toThrow('completeDailyReward: Error: coin update failed');

        expect(connection.commit).not.toHaveBeenCalled();
        expect(connection.rollback).toHaveBeenCalledTimes(1);
        expect(connection.close).toHaveBeenCalledTimes(1);
    });
});
