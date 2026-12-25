import oracledb from 'oracledb';
import { getDatabaseConnection } from '../database-availability';
import { selectExecuteOptions } from '../query-options';

const createTableCurrentDisperseStreak = {
    name: 'CURRENT_DISPERSE_STREAK',
    query: `
        CREATE TABLE current_disperse_streak (
            guild_id VARCHAR2(64) PRIMARY KEY,
            streak_date DATE,
            user_ids VARCHAR2(1000) NOT NULL,
            streak NUMBER DEFAULT 0
        )
    `
};

const getQuery = `
SELECT streak_date, user_ids, streak
FROM current_disperse_streak
WHERE guild_id = :guildId
`;

interface CurrentDisperseStreak {
    STREAK_DATE: string;
    USER_IDS: string;
    STREAK: number;
}
async function getCurrentDisperseStreak(guildId: string): Promise<CurrentDisperseStreak> {
    let connection: oracledb.Connection | undefined;
    try {
        connection = await getDatabaseConnection();
        const result: oracledb.Result<CurrentDisperseStreak> = await connection.execute(getQuery, { guildId }, selectExecuteOptions);
        if (result && result.rows && result.rows[0]) {
            return result.rows[0];
        }
        return { STREAK_DATE: '', USER_IDS: '', STREAK: 0 };
    }
    catch (err) {
        throw new Error(`getCurrentDisperseStreak: ${err}`);
    } finally {
        if (connection) {
            await connection.close();
        }
    }
}

export {
    createTableCurrentDisperseStreak,
    getCurrentDisperseStreak,
    CurrentDisperseStreak
};