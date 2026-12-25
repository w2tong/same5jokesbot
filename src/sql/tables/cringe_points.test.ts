import oracledb from 'oracledb';
import { markDatabaseAvailable } from '../database-availability';
import {
    getAllUserCringePoints,
    getTopCringePoints,
    getUserAvgCringePoints,
    getUserCringePoints,
    houseUserTransfer,
    updateCringePoints,
} from './cringe_points';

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
    connection.execute.mockResolvedValue({});
    connection.commit.mockResolvedValue(undefined);
    connection.rollback.mockResolvedValue(undefined);
    connection.close.mockResolvedValue(undefined);
    getConnection.mockImplementation(() => connection as unknown as oracledb.Connection);
});

afterEach(() => {
    if (originalClientId === undefined) {
        process.env.CLIENT_ID = '';
    } else {
        process.env.CLIENT_ID = originalClientId;
    }
});

describe('updateCringePoints', () => {
    test('commits the whole batch after executing every update without autocommit', async () => {
        await updateCringePoints([
            { userId: 'user-1', points: 100 },
            { userId: 'user-2', points: -100 },
        ]);

        expect(connection.execute).toHaveBeenCalledTimes(2);
        expect(connection.execute).toHaveBeenNthCalledWith(
            1,
            expect.any(String),
            { userId: 'user-1', points: 100 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            2,
            expect.any(String),
            { userId: 'user-2', points: -100 },
            { autoCommit: false },
        );
        expect(connection.commit).toHaveBeenCalledTimes(1);
        expect(connection.rollback).not.toHaveBeenCalled();
        expect(connection.close).toHaveBeenCalledTimes(1);
    });

    test('rolls back the whole batch when an update fails', async () => {
        connection.execute
            .mockResolvedValueOnce({})
            .mockRejectedValueOnce(new Error('update failed'));

        await expect(updateCringePoints([
            { userId: 'user-1', points: 100 },
            { userId: 'user-2', points: -100 },
        ])).rejects.toThrow('updateCringePoints: Error: update failed');

        expect(connection.commit).not.toHaveBeenCalled();
        expect(connection.rollback).toHaveBeenCalledTimes(1);
        expect(connection.close).toHaveBeenCalledTimes(1);
    });

    test('does not acquire a connection for an empty batch', async () => {
        await updateCringePoints([]);

        expect(getConnection).not.toHaveBeenCalled();
        expect(connection.commit).not.toHaveBeenCalled();
    });
});

describe('cringe point queries', () => {
    test('getUserCringePoints returns the user balance', async () => {
        connection.execute.mockResolvedValue({ rows: [{ POINTS: 123 }] });

        await expect(getUserCringePoints('user-1')).resolves.toBe(123);
        expect(connection.execute).toHaveBeenCalledWith(
            expect.stringContaining('WHERE user_id = :userId'),
            { userId: 'user-1' },
            { outFormat: oracledb.OUT_FORMAT_OBJECT },
        );
        expect(connection.close).toHaveBeenCalledTimes(1);
    });

    test('getUserCringePoints returns null when the user has no balance row', async () => {
        connection.execute.mockResolvedValue({ rows: [] });

        await expect(getUserCringePoints('user-1')).resolves.toBeNull();
    });

    test('getTopCringePoints returns qualifying users', async () => {
        const rows = [{ USER_ID: 'user-1', POINTS: 123 }];
        connection.execute.mockResolvedValue({ rows });

        await expect(getTopCringePoints()).resolves.toEqual(rows);
        expect(connection.execute).toHaveBeenCalledWith(
            expect.stringContaining('ORDER BY points DESC'),
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT },
        );
    });

    test('getTopCringePoints returns an empty list when there are no users', async () => {
        connection.execute.mockResolvedValue({ rows: [] });

        await expect(getTopCringePoints()).resolves.toEqual([]);
    });

    test('getAllUserCringePoints returns user balances', async () => {
        const rows = [{ USER_ID: 'user-1', POINTS: 123 }];
        connection.execute.mockResolvedValue({ rows });

        await expect(getAllUserCringePoints()).resolves.toEqual(rows);
        expect(connection.execute).toHaveBeenCalledWith(
            expect.stringContaining('FROM cringe_points'),
            {},
            { outFormat: oracledb.OUT_FORMAT_OBJECT },
        );
    });

    test('getAllUserCringePoints returns an empty list when there are no users', async () => {
        connection.execute.mockResolvedValue({ rows: [] });

        await expect(getAllUserCringePoints()).resolves.toEqual([]);
    });

    test('getUserAvgCringePoints returns the average and user count', async () => {
        const row = { POINTS: 500, COUNT: 2 };
        connection.execute.mockResolvedValue({ rows: [row] });

        await expect(getUserAvgCringePoints()).resolves.toEqual(row);
    });

    test('getUserAvgCringePoints returns null when there is no result row', async () => {
        connection.execute.mockResolvedValue({ rows: [] });

        await expect(getUserAvgCringePoints()).resolves.toBeNull();
    });
});

describe('houseUserTransfer', () => {
    test('applies equal and opposite point updates to the user and house', async () => {
        process.env.CLIENT_ID = 'house-id';

        await houseUserTransfer([{ userId: 'user-1', points: 250 }]);

        expect(connection.execute).toHaveBeenNthCalledWith(
            1,
            expect.any(String),
            { userId: 'user-1', points: 250 },
            { autoCommit: false },
        );
        expect(connection.execute).toHaveBeenNthCalledWith(
            2,
            expect.any(String),
            { userId: 'house-id', points: -250 },
            { autoCommit: false },
        );
        expect(connection.commit).toHaveBeenCalledTimes(1);
    });

    test('does nothing when the house user is not configured', async () => {
        process.env.CLIENT_ID = '';

        await houseUserTransfer([{ userId: 'user-1', points: 250 }]);

        expect(getConnection).not.toHaveBeenCalled();
    });
});
