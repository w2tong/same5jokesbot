import oracledb from 'oracledb';
import { buyLotteryTicket } from './lottery-purchase';
import { markDatabaseAvailable } from './database-availability';

const connection = {
    execute: jest.fn(),
    commit: jest.fn(),
    rollback: jest.fn(),
    close: jest.fn(),
};
const getConnection = jest.spyOn(oracledb, 'getConnection') as jest.MockedFunction<typeof oracledb.getConnection>;
const originalClientId = process.env.CLIENT_ID;

beforeEach(() => {
    jest.clearAllMocks();
    markDatabaseAvailable();
    process.env.CLIENT_ID = 'house-id';
    connection.execute.mockResolvedValue({ rowsAffected: 1 });
    connection.commit.mockResolvedValue(undefined);
    connection.rollback.mockResolvedValue(undefined);
    connection.close.mockResolvedValue(undefined);
    getConnection.mockImplementation(() => connection as unknown as oracledb.Connection);
});

afterEach(() => {
    process.env.CLIENT_ID = originalClientId ?? '';
});

describe('buyLotteryTicket', () => {
    test('commits the points, profit, jackpot, and ticket updates together', async () => {
        await buyLotteryTicket('lottery-id', 'user-id', '1,2,3,4', 10_000);

        expect(connection.execute).toHaveBeenCalledTimes(5);
        expect(connection.execute).toHaveBeenNthCalledWith(
            1,
            expect.stringContaining('points >= :price'),
            { userId: 'user-id', price: 10_000 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            2,
            expect.any(String),
            { userId: 'house-id', points: 10_000 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            3,
            expect.any(String),
            { userId: 'user-id', type: 'lottery', winnings: 0, losses: 10_000 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            4,
            expect.any(String),
            { lotteryId: 'lottery-id', amount: 5_000 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            5,
            expect.stringContaining('INSERT INTO lottery_ticket'),
            { lotteryId: 'lottery-id', userId: 'user-id', numbers: '1,2,3,4' },
            { autoCommit: false },
        );
        expect(connection.commit).toHaveBeenCalledTimes(1);
        expect(connection.rollback).not.toHaveBeenCalled();
        expect(connection.close).toHaveBeenCalledTimes(1);
    });

    test('rolls back the transaction when the ticket insert fails', async () => {
        connection.execute
            .mockResolvedValueOnce({ rowsAffected: 1 })
            .mockResolvedValueOnce({ rowsAffected: 1 })
            .mockResolvedValueOnce({ rowsAffected: 1 })
            .mockResolvedValueOnce({ rowsAffected: 1 })
            .mockRejectedValueOnce(new Error('ticket insert failed'));

        await expect(buyLotteryTicket('lottery-id', 'user-id', '1,2,3,4', 10_000))
            .rejects.toThrow('buyLotteryTicket: Error: ticket insert failed');

        expect(connection.commit).not.toHaveBeenCalled();
        expect(connection.rollback).toHaveBeenCalledTimes(1);
        expect(connection.close).toHaveBeenCalledTimes(1);
    });

    test('rolls back when the user no longer has enough points', async () => {
        connection.execute.mockResolvedValue({ rowsAffected: 0 });

        await expect(buyLotteryTicket('lottery-id', 'user-id', '1,2,3,4', 10_000))
            .rejects.toThrow('Insufficient points to buy lottery ticket');

        expect(connection.execute).toHaveBeenCalledTimes(1);
        expect(connection.commit).not.toHaveBeenCalled();
        expect(connection.rollback).toHaveBeenCalledTimes(1);
    });

    test('requires a configured house account', async () => {
        process.env.CLIENT_ID = '';

        await expect(buyLotteryTicket('lottery-id', 'user-id', '1,2,3,4', 10_000))
            .rejects.toThrow('CLIENT_ID is not configured');

        expect(getConnection).not.toHaveBeenCalled();
    });
});
