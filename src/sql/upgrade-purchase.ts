import oracledb from 'oracledb';
import { getDatabaseConnection } from './database-availability';

const deductCoinsQuery = `
UPDATE daily_coins
SET coins = coins - :price
WHERE user_id = :userId
AND coins >= :price
`;

const updateUpgradeQuery = `
MERGE INTO upgrades dest
    USING( SELECT :userId AS user_id, :upgradeId AS upgrade_id FROM dual) src
        ON( dest.user_id = src.user_id AND dest.upgrade_id = src.upgrade_id )
    WHEN MATCHED THEN
        UPDATE SET upgrade_level = dest.upgrade_level + 1
    WHEN NOT MATCHED THEN
        INSERT( user_id, upgrade_id, upgrade_level )
        VALUES( src.user_id, src.upgrade_id, 1 )
`;

const getCoinsQuery = `
SELECT coins
FROM daily_coins
WHERE user_id = :userId
`;

type UpgradePurchaseResult = {
    purchased: boolean;
    balance: number;
};

async function purchaseUpgrade(
    userId: string,
    upgradeId: string,
    price: number,
): Promise<UpgradePurchaseResult> {
    const connection = await getDatabaseConnection();

    try {
        const debit = await connection.execute(
            deductCoinsQuery,
            { userId, price },
            { autoCommit: false },
        );
        if (debit.rowsAffected !== 1) {
            const result: oracledb.Result<{ COINS: number }> = await connection.execute(
                getCoinsQuery,
                { userId },
                { outFormat: oracledb.OUT_FORMAT_OBJECT },
            );
            await connection.rollback();
            return { purchased: false, balance: result.rows?.[0]?.COINS ?? 0 };
        }

        await connection.execute(
            updateUpgradeQuery,
            { userId, upgradeId },
            { autoCommit: false },
        );
        const result: oracledb.Result<{ COINS: number }> = await connection.execute(
            getCoinsQuery,
            { userId },
            { outFormat: oracledb.OUT_FORMAT_OBJECT },
        );
        const balance = result.rows?.[0]?.COINS;
        if (balance === undefined) {
            throw new Error('Could not read balance after upgrade purchase');
        }

        await connection.commit();
        return { purchased: true, balance };
    } catch (err) {
        try {
            await connection.rollback();
        } catch (rollbackError) {
            throw new Error(`purchaseUpgrade failed: ${err}; rollback failed: ${rollbackError}`);
        }
        throw new Error(`purchaseUpgrade: ${err}`);
    } finally {
        await connection.close();
    }
}

export { purchaseUpgrade };
export type { UpgradePurchaseResult };
