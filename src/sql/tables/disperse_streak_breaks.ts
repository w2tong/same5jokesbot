import oracledb from 'oracledb';
import { getDatabaseConnection } from '../database-availability';
import { selectExecuteOptions } from '../query-options';

const createTableDisperseStreakBreaks = {
    name: 'DISPERSE_STREAK_BREAKS',
    query: `
        CREATE TABLE disperse_streak_breaks (
            user_id VARCHAR2(64) PRIMARY KEY,
            breaks NUMBER DEFAULT 0,
            score NUMBER DEFAULT 0
        )
    `
};

const getQuery = `
SELECT breaks, score
FROM disperse_streak_breaks
WHERE user_id = :userId
`;

interface DisperseStreakBreaks{
    BREAKS: number;
    SCORE: number;
}
async function getDisperseStreakBreaks(userId: string): Promise<DisperseStreakBreaks|null> {
    try {
        const connection = await getDatabaseConnection();
        const result: oracledb.Result<DisperseStreakBreaks> = await connection.execute(getQuery, {userId}, selectExecuteOptions);
        await connection.close();
        if (result && result.rows && result.rows[0]) {
            return result.rows[0];
        }
        return null;
    }
    catch (err) {
        throw new Error(`getDisperseStreakBreaks: ${err}`);
    }
}

const getTopDisperseStreakBreaksQuery =`
SELECT *
FROM disperse_streak_breaks
ORDER BY score DESC
`;

interface TopDisperseStreakBreaks {
    USER_ID: string;
    BREAKS: number;
    SCORE: number;
}
async function getTopDisperseStreakBreaks(): Promise<TopDisperseStreakBreaks[]> {
    try {
        const connection = await getDatabaseConnection();
        const result: oracledb.Result<TopDisperseStreakBreaks> = await connection.execute(getTopDisperseStreakBreaksQuery, {}, selectExecuteOptions);
        await connection.close();
        if (result && result.rows) {
            return result.rows;
        }
        return [];
    }
    catch (err) {
        throw new Error(`getTopDisperseStreakBreaks: ${err}`);
    }
}

export { createTableDisperseStreakBreaks, getDisperseStreakBreaks, getTopDisperseStreakBreaks };