import oracledb from 'oracledb';
import { initOracleDB } from './oracledb';

const execute = jest.fn();
const close = jest.fn();
const connection = { execute, close } as unknown as oracledb.Connection;
const createPool = jest.spyOn(oracledb, 'createPool') as jest.MockedFunction<typeof oracledb.createPool>;
const getConnection = jest.spyOn(oracledb, 'getConnection') as jest.MockedFunction<typeof oracledb.getConnection>;

beforeEach(() => {
    jest.clearAllMocks();
    createPool.mockImplementation(() => {});
    getConnection.mockImplementation(() => connection);
    close.mockResolvedValue(undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
});

test('rejects startup when a table schema query fails', async () => {
    const schemaError = new Error('ORA-00942: table or view does not exist');
    execute.mockRejectedValue(schemaError);

    await expect(initOracleDB()).rejects.toBe(schemaError);
    expect(close).toHaveBeenCalledTimes(1);
});
