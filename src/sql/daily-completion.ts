import oracledb from 'oracledb';
import { getDatabaseConnection } from './database-availability';

interface DailyRewardBalances {
    points: number;
    coins: number;
}

const completeDailyProgressQuery = `
UPDATE daily_progress
SET progress = :maxProgress, completed = 1
WHERE user_id = :userId
AND daily_id = :dailyId
AND completed = 0
AND progress >= :maxProgress
`;

const addPointsQuery = `
MERGE INTO cringe_points dest
    USING( SELECT :userId AS user_id, :points AS points FROM dual) src
        ON( dest.user_id = src.user_id )
    WHEN MATCHED THEN
        UPDATE SET points = dest.points + src.points
    WHEN NOT MATCHED THEN
        INSERT( user_id, points )
        VALUES( src.user_id, src.points )
`;

const addCoinQuery = `
MERGE INTO daily_coins dest
    USING( SELECT :userId AS user_id, :coins AS coins FROM dual) src
        ON( dest.user_id = src.user_id )
    WHEN MATCHED THEN
        UPDATE SET coins = dest.coins + src.coins
    WHEN NOT MATCHED THEN
        INSERT( user_id, coins )
        VALUES( src.user_id, src.coins )
`;

const getPointsQuery = `
SELECT points
FROM cringe_points
WHERE user_id = :userId
`;

const getCoinsQuery = `
SELECT coins
FROM daily_coins
WHERE user_id = :userId
`;

async function completeDailyReward(
    userId: string,
    dailyId: string,
    maxProgress: number,
    reward: number,
): Promise<DailyRewardBalances | null> {
    const connection = await getDatabaseConnection();

    try {
        const result = await connection.execute(
            completeDailyProgressQuery,
            { userId, dailyId, maxProgress },
            { autoCommit: false },
        );
        if (result.rowsAffected !== 1) {
            await connection.commit();
            return null;
        }

        await connection.execute(
            addPointsQuery,
            { userId, points: reward },
            { autoCommit: false },
        );
        await connection.execute(
            addCoinQuery,
            { userId, coins: 1 },
            { autoCommit: false },
        );
        const pointsResult: oracledb.Result<{ POINTS: number }> = await connection.execute(
            getPointsQuery,
            { userId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT },
        );
        const coinsResult: oracledb.Result<{ COINS: number }> = await connection.execute(
            getCoinsQuery,
            { userId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT },
        );
        const points = pointsResult.rows?.[0]?.POINTS;
        const coins = coinsResult.rows?.[0]?.COINS;
        if (points === undefined || coins === undefined) {
            throw new Error('Could not read awarded daily balances');
        }

        await connection.commit();
        return { points, coins };
    } catch (err) {
        try {
            await connection.rollback();
        } catch (rollbackError) {
            throw new Error(`completeDailyReward failed: ${err}; rollback failed: ${rollbackError}`);
        }
        throw new Error(`completeDailyReward: ${err}`);
    } finally {
        await connection.close();
    }
}

export { completeDailyReward };
export type { DailyRewardBalances };
