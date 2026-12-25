import oracledb from 'oracledb';
import { purchaseUpgrade } from './upgrade-purchase';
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

describe('purchaseUpgrade', () => {
    test('deducts coins and increments the upgrade in one transaction', async () => {
        connection.execute
            .mockResolvedValueOnce({ rowsAffected: 1 })
            .mockResolvedValueOnce({})
            .mockResolvedValueOnce({ rows: [{ COINS: 5 }] });

        await expect(purchaseUpgrade('user-id', 'attackBonus', 10))
            .resolves.toEqual({ purchased: true, balance: 5 });

        expect(connection.execute).toHaveBeenNthCalledWith(
            1,
            expect.stringContaining('coins >= :price'),
            { userId: 'user-id', price: 10 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            2,
            expect.stringContaining('MERGE INTO upgrades'),
            { userId: 'user-id', upgradeId: 'attackBonus' },
            { autoCommit: false },
        );
        expect(connection.commit).toHaveBeenCalledTimes(1);
        expect(connection.rollback).not.toHaveBeenCalled();
        expect(connection.close).toHaveBeenCalledTimes(1);
    });

    test('returns the current balance without changing the upgrade if funds are insufficient', async () => {
        connection.execute
            .mockResolvedValueOnce({ rowsAffected: 0 })
            .mockResolvedValueOnce({ rows: [{ COINS: 4 }] });

        await expect(purchaseUpgrade('user-id', 'attackBonus', 10))
            .resolves.toEqual({ purchased: false, balance: 4 });

        expect(connection.execute).toHaveBeenCalledTimes(2);
        expect(connection.commit).not.toHaveBeenCalled();
        expect(connection.rollback).toHaveBeenCalledTimes(1);
    });

    test('rolls back the coin debit if updating the upgrade fails', async () => {
        connection.execute
            .mockResolvedValueOnce({ rowsAffected: 1 })
            .mockRejectedValueOnce(new Error('upgrade update failed'));

        await expect(purchaseUpgrade('user-id', 'attackBonus', 10))
            .rejects.toThrow('purchaseUpgrade: Error: upgrade update failed');

        expect(connection.commit).not.toHaveBeenCalled();
        expect(connection.rollback).toHaveBeenCalledTimes(1);
        expect(connection.close).toHaveBeenCalledTimes(1);
    });
});
