import oracledb from 'oracledb';
import { getDatabaseConnection } from '../database-availability';
import { selectExecuteOptions } from '../query-options';

const createTableGamersStats = {
    name: 'GAMERS_STATS',
    query: `
        CREATE TABLE gamers_stats (
            user_id VARCHAR2(64) NOT NULL,
            month_year DATE NOT NULL,
            discharge NUMBER DEFAULT 0,
            disperse NUMBER DEFAULT 0,
            rise_up NUMBER DEFAULT 0,
            CONSTRAINT pk_gamers_stats PRIMARY KEY (user_id, month_year)
        )
    `
};

interface GamersCounter {
    DISCHARGE: number;
    DISPERSE: number;
    RISE_UP: number;
}

const monthYearQuery = `
SELECT discharge, disperse, rise_up
FROM gamers_stats
WHERE user_id = :userId
AND month_year = TO_DATE(:monthYear, 'yyyy/mm')
`;

async function getGamersStatsMonthYear(userId: string, month: string, year: string): Promise<GamersCounter|null> {
    try {
        const monthYear = `${year}/${month}`;
        const connection = await getDatabaseConnection();
        const result: oracledb.Result<GamersCounter> = await connection.execute(monthYearQuery, {userId, monthYear}, selectExecuteOptions);
        await connection.close();
        if (result && result.rows) {
            return result.rows[0];
        }
        return null;
    }
    catch (err) {
        throw new Error(`getGamersStatsMonthYear: ${err}`);
    }
}

const yearQuery = `
SELECT SUM(discharge) AS discharge, SUM(disperse) AS disperse, SUM(rise_up) AS rise_up
FROM gamers_stats
WHERE user_id = :userId
AND EXTRACT(YEAR FROM month_year) = :year
`;

async function getGamersStatsYear(userId: string, year: string): Promise<GamersCounter|null> {
    try {
        const connection = await getDatabaseConnection();
        const result: oracledb.Result<GamersCounter> = await connection.execute(yearQuery, {userId, year}, selectExecuteOptions);
        await connection.close();
        if (result && result.rows) {
            return result.rows[0];
        }
        return null;
    }
    catch (err) {
        throw new Error(`getGamersStatsYear: ${err}`);
    }
}

const totalMonthYearQuery = `
SELECT SUM(discharge) AS discharge, SUM(disperse) AS disperse, SUM(rise_up) AS rise_up
FROM gamers_stats
WHERE month_year = TO_DATE(:monthYear, 'yyyy/mm')
`;

async function getTotalGamersStatsMonthYear(month: string, year: string): Promise<GamersCounter|null> {
    try {
        const monthYear = `${year}/${month}`;
        const connection = await getDatabaseConnection();
        const result: oracledb.Result<GamersCounter> = await connection.execute(totalMonthYearQuery, {monthYear}, selectExecuteOptions);
        await connection.close();
        if (result && result.rows) {
            return result.rows[0];
        }
        return null;
    }
    catch (err) {
        throw new Error(`getTotalGamersStatsMonthYear: ${err}`);
    }
}

const totalYearQuery = `
SELECT SUM(discharge) AS discharge, SUM(disperse) AS disperse, SUM(rise_up) AS rise_up
FROM gamers_stats
WHERE EXTRACT(YEAR FROM month_year) = :year
`;

async function getTotalGamersStatsYear(year: string): Promise<GamersCounter|null> {
    try {
        const connection = await getDatabaseConnection();
        const result: oracledb.Result<GamersCounter> = await connection.execute(totalYearQuery, {year}, selectExecuteOptions);
        await connection.close();
        if (result && result.rows) {
            return result.rows[0];
        }
        return null;
    }
    catch (err) {
        throw new Error(`getTotalGamersStatsYear: ${err}`);
    }
}

interface TopDisperseRate {
    USER_ID: string;
    SUM: number;
    DISPERSE_PC: number;
}

const getTopDisperseRateMonthYearQuery = `
SELECT user_id, disperse/(discharge + disperse + rise_up)*100 AS disperse_pc, discharge + disperse + rise_up AS sum
FROM gamers_stats
WHERE month_year = TO_DATE(:monthYear, 'yyyy/mm')
ORDER BY disperse_pc DESC
`;

async function getTopDisperseRateMonthYear(month: string, year: string): Promise<TopDisperseRate[]> {
    try {
        const monthYear = `${year}/${month}`;
        const connection = await getDatabaseConnection();
        const result: oracledb.Result<TopDisperseRate> = await connection.execute(getTopDisperseRateMonthYearQuery, {monthYear}, selectExecuteOptions);
        await connection.close();
        if (result && result.rows) {
            return result.rows;
        }
        return [];
    }
    catch (err) {
        throw new Error(`getTopDisperseRateMonthYear: ${err}`);
    }
}

const getTopDisperseRateYearQuery = `
SELECT user_id, SUM(disperse)/(SUM(discharge) + SUM(disperse) + SUM(rise_up))*100 AS disperse_pc, SUM(discharge) + SUM(disperse) + SUM(rise_up) AS sum
FROM gamers_stats
WHERE EXTRACT(YEAR FROM month_year) = :year
GROUP BY user_id
ORDER BY disperse_pc DESC
`;

async function getTopDisperseRateYear(year: string): Promise<TopDisperseRate[]> {
    try {
        const connection = await getDatabaseConnection();
        const result: oracledb.Result<TopDisperseRate> = await connection.execute(getTopDisperseRateYearQuery, {year}, selectExecuteOptions);
        await connection.close();
        if (result && result.rows) {
            return result.rows;
        }
        return [];
    }
    catch (err) {
        throw new Error(`getTopDisperseRateYearQuery: ${err}`);
    }
}

export { createTableGamersStats, getGamersStatsMonthYear, getGamersStatsYear, getTotalGamersStatsMonthYear, getTotalGamersStatsYear, getTopDisperseRateMonthYear, getTopDisperseRateYear };