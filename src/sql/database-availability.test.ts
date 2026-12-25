import oracledb from 'oracledb';
import {
    getDatabaseConnection,
    isDatabaseAvailable,
    isDatabaseUnavailableError,
    markDatabaseAvailable,
    markDatabaseUnavailable,
} from './database-availability';

const connection = {} as oracledb.Connection;
const getConnection = jest.spyOn(oracledb, 'getConnection') as jest.MockedFunction<typeof oracledb.getConnection>;

beforeEach(() => {
    jest.clearAllMocks();
    markDatabaseUnavailable();
});

test('does not request a connection when the database is disabled', async () => {
    await expect(getDatabaseConnection()).rejects.toThrow('database is currently unavailable');
    expect(getConnection).not.toHaveBeenCalled();
});

test('marks the database unavailable when acquiring a connection fails', async () => {
    markDatabaseAvailable();
    getConnection.mockImplementation(() => {
        throw new Error('NJS-047: pool does not exist');
    });

    await expect(getDatabaseConnection()).rejects.toThrow('NJS-047');
    expect(isDatabaseAvailable()).toBe(false);
    expect(isDatabaseUnavailableError(new Error('NJS-047: pool does not exist'))).toBe(true);
});

test('returns connections while the database is marked available', async () => {
    markDatabaseAvailable();
    getConnection.mockImplementation(() => connection);

    await expect(getDatabaseConnection()).resolves.toBe(connection);
    expect(isDatabaseAvailable()).toBe(true);
});
