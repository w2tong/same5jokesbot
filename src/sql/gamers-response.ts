import oracledb from 'oracledb';
import { getDatabaseConnection } from './database-availability';
import { selectExecuteOptions } from './query-options';

type GamersResponse = 'Rise up!' | 'Disperse!' | 'Discharge!';

type GamersStreakResult = {
    previousStreak: number;
    newStreak: number;
    previousUserIds: string;
    newUserIds: string;
    isHighScore: boolean;
    reward: number;
};

const currentStreakQuery = `
SELECT streak_date, user_ids, streak
FROM current_disperse_streak
WHERE guild_id = :guildId
`;

const updateCurrentStreakQuery = `
MERGE INTO current_disperse_streak dest
    USING( SELECT :guildId AS guild_id, TO_DATE(:streakDate, 'YYYY/MM/DD HH24:MI:SS') AS streak_date, :userIds AS user_ids, :streak AS streak FROM dual) src
        ON( dest.guild_id = src.guild_id )
    WHEN MATCHED THEN
            UPDATE SET user_ids = src.user_ids, streak = src.streak, streak_date = src.streak_date
    WHEN NOT MATCHED THEN
        INSERT( guild_id, streak_date, user_ids, streak )
        VALUES( src.guild_id, src.streak_date, src.user_ids, src.streak )
`;

const gamersStatsQueries: Record<GamersResponse, string> = {
    'Rise up!': `
        MERGE INTO gamers_stats dest
        USING( SELECT :userId AS user_id, TRUNC(SYSDATE, 'MONTH') AS month_year FROM dual) src
            ON( dest.user_id = src.user_id AND dest.month_year = src.month_year )
        WHEN MATCHED THEN UPDATE SET rise_up = dest.rise_up + 1
        WHEN NOT MATCHED THEN INSERT( user_id, month_year, rise_up )
        VALUES( src.user_id, src.month_year, 1 )
    `,
    'Disperse!': `
        MERGE INTO gamers_stats dest
        USING( SELECT :userId AS user_id, TRUNC(SYSDATE, 'MONTH') AS month_year FROM dual) src
            ON( dest.user_id = src.user_id AND dest.month_year = src.month_year )
        WHEN MATCHED THEN UPDATE SET disperse = dest.disperse + 1
        WHEN NOT MATCHED THEN INSERT( user_id, month_year, disperse )
        VALUES( src.user_id, src.month_year, 1 )
    `,
    'Discharge!': `
        MERGE INTO gamers_stats dest
        USING( SELECT :userId AS user_id, TRUNC(SYSDATE, 'MONTH') AS month_year FROM dual) src
            ON( dest.user_id = src.user_id AND dest.month_year = src.month_year )
        WHEN MATCHED THEN UPDATE SET discharge = dest.discharge + 1
        WHEN NOT MATCHED THEN INSERT( user_id, month_year, discharge )
        VALUES( src.user_id, src.month_year, 1 )
    `
};

const rewardQuery = `
MERGE INTO cringe_points dest
    USING( SELECT :userId AS user_id, :points AS points FROM dual) src
        ON( dest.user_id = src.user_id )
    WHEN MATCHED THEN UPDATE SET points = dest.points + src.points
    WHEN NOT MATCHED THEN INSERT( user_id, points ) VALUES( src.user_id, src.points )
`;

const streakBreakQuery = `
MERGE INTO disperse_streak_breaks dest
    USING( SELECT :userId AS user_id, :score AS score FROM dual) src
        ON( dest.user_id = src.user_id )
    WHEN MATCHED THEN UPDATE SET breaks = dest.breaks + 1, score = dest.score + src.score
    WHEN NOT MATCHED THEN INSERT( user_id, breaks, score ) VALUES( src.user_id, 1, src.score )
`;

const highScoreQuery = `
INSERT INTO disperse_streak_highscore ( guild_id, streak_date, user_ids, streak )
SELECT :guildId, TO_DATE(:streakDate, 'YYYY/MM/DD HH24:MI:SS'), :userIds, :streak FROM dual
WHERE :streak >= (SELECT MAX(streak) FROM disperse_streak_highscore WHERE :guildId = guild_id)
OR NOT EXISTS (SELECT * FROM disperse_streak_highscore WHERE :guildId = guild_id)
`;

const ensureStreakRowQuery = `
BEGIN
    INSERT INTO current_disperse_streak (guild_id, streak_date, user_ids, streak)
    VALUES (:guildId, TO_DATE(:streakDate, 'YYYY/MM/DD HH24:MI:SS'), :userId, 0);
EXCEPTION
    WHEN DUP_VAL_ON_INDEX THEN NULL;
END;
`;

async function processGamersResponse(
    guildId: string,
    userId: string,
    response: GamersResponse,
): Promise<GamersStreakResult> {
    const connection = await getDatabaseConnection();

    try {
        const streakDate = new Date().toISOString().slice(0, 19).replace('T', ' ');
        await connection.execute(
            ensureStreakRowQuery,
            { guildId, userId, streakDate },
            { autoCommit: false },
        );

        const streakResult: oracledb.Result<{
            STREAK_DATE: string;
            USER_IDS: string;
            STREAK: number;
        }> = await connection.execute(
            `${currentStreakQuery}\nFOR UPDATE`,
            { guildId },
            { ...selectExecuteOptions, autoCommit: false },
        );
        const current = streakResult.rows?.[0] ?? { STREAK_DATE: '', USER_IDS: '', STREAK: 0 };
        const previousStreak = current.STREAK;
        const previousUserIds = current.USER_IDS;

        await connection.execute(gamersStatsQueries[response], { userId }, { autoCommit: false });

        let newStreak = 0;
        let newUserIds = userId;
        let isHighScore = false;
        let reward = 0;

        if (response === 'Disperse!') {
            newStreak = previousStreak + 1;
            newUserIds = previousStreak === 0 ? userId : `${previousUserIds},${userId}`;

            if (newStreak > 1) {
                reward = 1000 * (4 ** (newStreak - 2));
                await connection.execute(rewardQuery, { userId, points: reward }, { autoCommit: false });
            }

            await connection.execute(updateCurrentStreakQuery, {
                guildId,
                streakDate,
                userIds: newUserIds,
                streak: newStreak,
            }, { autoCommit: false });

            const highScoreResult = await connection.execute(highScoreQuery, {
                guildId,
                streakDate,
                userIds: newUserIds,
                streak: newStreak,
            }, { autoCommit: false });
            isHighScore = (highScoreResult.rowsAffected ?? 0) > 0;
        } else {
            if (previousStreak > 1) {
                await connection.execute(streakBreakQuery, {
                    userId,
                    score: previousStreak,
                }, { autoCommit: false });
            }
            await connection.execute(updateCurrentStreakQuery, {
                guildId,
                streakDate,
                userIds: newUserIds,
                streak: 0,
            }, { autoCommit: false });
        }

        await connection.commit();
        return { previousStreak, newStreak, previousUserIds, newUserIds, isHighScore, reward };
    } catch (err) {
        try {
            await connection.rollback();
        } catch (rollbackError) {
            throw new Error(`processGamersResponse failed: ${err}; rollback failed: ${rollbackError}`);
        }
        throw new Error(`processGamersResponse: ${err}`);
    } finally {
        await connection.close();
    }
}

export { processGamersResponse, GamersResponse, GamersStreakResult };
