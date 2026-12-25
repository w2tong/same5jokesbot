import { getDatabaseConnection } from './database-availability';
import type { CringePointsUpdate } from './tables/cringe_points';
import type { ProfitsUpdate } from './tables/profits';

const updatePointsQuery = `
MERGE INTO cringe_points dest
    USING( SELECT :userId AS user_id, :points AS points FROM dual) src
        ON( dest.user_id = src.user_id )
    WHEN MATCHED THEN
        UPDATE SET points = dest.points + src.points
    WHEN NOT MATCHED THEN
        INSERT( user_id, points )
        VALUES( src.user_id, src.points )
`;

const updateProfitsQuery = `
MERGE INTO profits dest
    USING( SELECT :userId AS user_id, :type AS type, :winnings AS winnings, :losses AS losses FROM dual) src
        ON( dest.user_id = src.user_id AND dest.type = src.type )
    WHEN MATCHED THEN
        UPDATE SET winnings = dest.winnings + src.winnings, losses = dest.losses + src.losses
    WHEN NOT MATCHED THEN
        INSERT( user_id, type, winnings, losses )
        VALUES( src.user_id, src.type, src.winnings, src.losses )
`;

function getHouseTransferPointUpdates(
    updates: CringePointsUpdate[],
    houseUserId = process.env.CLIENT_ID,
): CringePointsUpdate[] {
    if (!houseUserId) return [];
    return updates.flatMap(({ userId, points }) => [
        { userId, points },
        { userId: houseUserId, points: -points },
    ]);
}

async function updatePointsAndProfits(
    pointUpdates: CringePointsUpdate[],
    profitUpdates: ProfitsUpdate[],
): Promise<void> {
    const applicableProfitUpdates = profitUpdates.filter(({ profit }) => profit !== 0);
    if (pointUpdates.length === 0 && applicableProfitUpdates.length === 0) return;

    const connection = await getDatabaseConnection();

    try {
        for (const { userId, points } of pointUpdates) {
            await connection.execute(updatePointsQuery, { userId, points }, { autoCommit: false });
        }
        for (const { userId, type, profit } of applicableProfitUpdates) {
            await connection.execute(updateProfitsQuery, {
                userId,
                type,
                winnings: Math.max(profit, 0),
                losses: Math.max(-profit, 0),
            }, { autoCommit: false });
        }
        await connection.commit();
    } catch (error) {
        try {
            await connection.rollback();
        } catch (rollbackError) {
            throw new Error(`updatePointsAndProfits failed: ${error}; rollback failed: ${rollbackError}`);
        }
        throw new Error(`updatePointsAndProfits: ${error}`);
    } finally {
        await connection.close();
    }
}

export { getHouseTransferPointUpdates, updatePointsAndProfits };
