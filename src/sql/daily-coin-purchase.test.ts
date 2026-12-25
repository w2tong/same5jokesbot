import oracledb from 'oracledb';
import { buyDailyCoins } from './daily-coin-purchase';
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

describe('buyDailyCoins', () => {
    test('deducts points and adds coins in one committed transaction', async () => {
        await buyDailyCoins('user-id', 3, 3_000_000);

        expect(connection.execute).toHaveBeenNthCalledWith(
            1,
            expect.stringContaining('points >= :cost'),
            { userId: 'user-id', cost: 3_000_000 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            2,
            expect.stringContaining('MERGE INTO daily_coins'),
            { userId: 'user-id', coins: 3 },
            { autoCommit: false },
        );
        expect(connection.commit).toHaveBeenCalledTimes(1);
        expect(connection.rollback).not.toHaveBeenCalled();
        expect(connection.close).toHaveBeenCalledTimes(1);
    });

    test('rolls back the points deduction if the coin update fails', async () => {
        connection.execute
            .mockResolvedValueOnce({ rowsAffected: 1 })
            .mockRejectedValueOnce(new Error('coin update failed'));

        await expect(buyDailyCoins('user-id', 3, 3_000_000))
            .rejects.toThrow('buyDailyCoins: Error: coin update failed');

        expect(connection.commit).not.toHaveBeenCalled();
        expect(connection.rollback).toHaveBeenCalledTimes(1);
        expect(connection.close).toHaveBeenCalledTimes(1);
    });

    test('rolls back when the user balance is insufficient', async () => {
        connection.execute.mockResolvedValue({ rowsAffected: 0 });

        await expect(buyDailyCoins('user-id', 3, 3_000_000))
            .rejects.toThrow('Insufficient points to buy daily coins');

        expect(connection.execute).toHaveBeenCalledTimes(1);
        expect(connection.commit).not.toHaveBeenCalled();
        expect(connection.rollback).toHaveBeenCalledTimes(1);
    });
});
