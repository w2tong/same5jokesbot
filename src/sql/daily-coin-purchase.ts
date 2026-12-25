import { getDatabaseConnection } from './database-availability';

const deductPointsQuery = `
UPDATE cringe_points
SET points = points - :cost
WHERE user_id = :userId
AND points >= :cost
`;

const addCoinsQuery = `
MERGE INTO daily_coins dest
    USING( SELECT :userId AS user_id, :coins AS coins FROM dual) src
        ON( dest.user_id = src.user_id )
    WHEN MATCHED THEN
        UPDATE SET coins = dest.coins + src.coins
    WHEN NOT MATCHED THEN
        INSERT( user_id, coins )
        VALUES( src.user_id, src.coins )
`;

async function buyDailyCoins(userId: string, amount: number, cost: number): Promise<void> {
    const connection = await getDatabaseConnection();

    try {
        const result = await connection.execute(
            deductPointsQuery,
            { userId, cost },
            { autoCommit: false },
        );
        if (result.rowsAffected !== 1) {
            throw new Error('Insufficient points to buy daily coins');
        }

        await connection.execute(
            addCoinsQuery,
            { userId, coins: amount },
            { autoCommit: false },
        );
        await connection.commit();
    } catch (err) {
        try {
            await connection.rollback();
        } catch (rollbackError) {
            throw new Error(`buyDailyCoins failed: ${err}; rollback failed: ${rollbackError}`);
        }
        throw new Error(`buyDailyCoins: ${err}`);
    } finally {
        await connection.close();
    }
}

export { buyDailyCoins };
