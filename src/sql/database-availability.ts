import oracledb from 'oracledb';

let available = false;

class DatabaseUnavailableError extends Error {
    constructor() {
        super('The database is currently unavailable.');
        this.name = 'DatabaseUnavailableError';
    }
}

function isDatabaseAvailable(): boolean {
    return available;
}

function markDatabaseAvailable(): void {
    available = true;
}

function markDatabaseUnavailable(): void {
    available = false;
}

function isDatabaseUnavailableError(error: unknown): boolean {
    if (error instanceof DatabaseUnavailableError) return true;
    const message = error instanceof Error ? error.message : String(error);
    return /(?:database is currently unavailable|NJS-(?:040|047|503|504|505|506|507|508|509|510)|DPI-10\d{2}|ORA-(?:01034|01033|03113|03114|12170|12514|12537|12541|12543|12545)|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EHOSTUNREACH|ENETUNREACH|ENOTFOUND)/i.test(message);
}

function trackConnectionErrors(connection: oracledb.Connection): oracledb.Connection {
    return new Proxy(connection, {
        get(target, property) {
            const value: unknown = Reflect.get(target, property, target);
            if (typeof value !== 'function') return value;

            return (...args: unknown[]) => {
                try {
                    const method = value as (this: oracledb.Connection, ...args: unknown[]) => unknown;
                    const result = method.apply(target, args);
                    if (result && typeof (result as { then?: unknown }).then === 'function') {
                        return Promise.resolve(result).catch((error: unknown) => {
                            if (isDatabaseUnavailableError(error)) markDatabaseUnavailable();
                            throw error;
                        });
                    }
                    return result;
                } catch (error) {
                    if (isDatabaseUnavailableError(error)) markDatabaseUnavailable();
                    throw error;
                }
            };
        },
    });
}

async function getDatabaseConnection(): Promise<oracledb.Connection> {
    if (!available) throw new DatabaseUnavailableError();

    try {
        return trackConnectionErrors(await oracledb.getConnection());
    } catch (error) {
        if (isDatabaseUnavailableError(error)) markDatabaseUnavailable();
        throw error;
    }
}

export {
    DatabaseUnavailableError,
    getDatabaseConnection,
    isDatabaseAvailable,
    isDatabaseUnavailableError,
    markDatabaseAvailable,
    markDatabaseUnavailable,
};
