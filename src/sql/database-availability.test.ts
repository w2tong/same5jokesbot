import oracledb from 'oracledb';
import {
    getDatabaseConnection,
    isDatabaseAvailable,
    isDatabaseUnavailableError,
    markDatabaseAvailable,
    markDatabaseUnavailable,
} from './database-availability';

const execute = jest.fn();
const connection = { execute } as unknown as oracledb.Connection;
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
    execute.mockResolvedValue({ rows: [] });
    getConnection.mockImplementation(() => connection);

    const trackedConnection = await getDatabaseConnection();
    await expect(trackedConnection.execute('SELECT 1')).resolves.toEqual({ rows: [] });
    expect(execute).toHaveBeenCalledWith('SELECT 1');
    expect(isDatabaseAvailable()).toBe(true);
});

test('marks the database unavailable when a query loses its connection', async () => {
    markDatabaseAvailable();
    execute.mockRejectedValue(new Error('ORA-03113: end-of-file on communication channel'));
    getConnection.mockImplementation(() => connection);

    const trackedConnection = await getDatabaseConnection();
    await expect(trackedConnection.execute('SELECT 1')).rejects.toThrow('ORA-03113');
    expect(isDatabaseAvailable()).toBe(false);
});
