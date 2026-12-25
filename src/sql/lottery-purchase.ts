import { getDatabaseConnection } from './database-availability';
import { ProfitType } from './tables/profits';

const debitPointsQuery = `
UPDATE cringe_points
SET points = points - :price
WHERE user_id = :userId
AND points >= :price
`;

const updateHousePointsQuery = `
MERGE INTO cringe_points dest
    USING( SELECT :userId AS user_id, :points AS points FROM dual) src
        ON( dest.user_id = src.user_id )
    WHEN MATCHED THEN UPDATE SET points = dest.points + src.points
    WHEN NOT MATCHED THEN INSERT( user_id, points ) VALUES( src.user_id, src.points )
`;

const updateLotteryProfitQuery = `
MERGE INTO profits dest
    USING( SELECT :userId AS user_id, :type AS type, :winnings AS winnings, :losses AS losses FROM dual) src
        ON( dest.user_id = src.user_id AND dest.type = src.type )
    WHEN MATCHED THEN
        UPDATE SET winnings = dest.winnings + src.winnings, losses = dest.losses + src.losses
    WHEN NOT MATCHED THEN
        INSERT( user_id, type, winnings, losses )
        VALUES( src.user_id, src.type, src.winnings, src.losses )
`;

const updateJackpotQuery = `
UPDATE lottery
SET jackpot = jackpot + :amount
WHERE id = :lotteryId
`;

const insertLotteryTicketQuery = `
INSERT INTO lottery_ticket (lottery_id, user_id, numbers)
VALUES (:lotteryId, :userId, :numbers)
`;

async function buyLotteryTicket(lotteryId: string, userId: string, numbers: string, price: number): Promise<void> {
    const houseUserId = process.env.CLIENT_ID;
    if (!houseUserId) {
        throw new Error('buyLotteryTicket: CLIENT_ID is not configured');
    }

    const connection = await getDatabaseConnection();
    try {
        const debitResult = await connection.execute(
            debitPointsQuery,
            { userId, price },
            { autoCommit: false },
        );
        if (debitResult.rowsAffected !== 1) {
            throw new Error('Insufficient points to buy lottery ticket');
        }

        await connection.execute(
            updateHousePointsQuery,
            { userId: houseUserId, points: price },
            { autoCommit: false },
        );
        await connection.execute(
            updateLotteryProfitQuery,
            { userId, type: ProfitType.Lottery, winnings: 0, losses: price },
            { autoCommit: false },
        );
        await connection.execute(
            updateJackpotQuery,
            { lotteryId, amount: price * 0.5 },
            { autoCommit: false },
        );
        await connection.execute(
            insertLotteryTicketQuery,
            { lotteryId, userId, numbers },
            { autoCommit: false },
        );

        await connection.commit();
    } catch (err) {
        try {
            await connection.rollback();
        } catch (rollbackError) {
            throw new Error(`buyLotteryTicket failed: ${err}; rollback failed: ${rollbackError}`);
        }
        throw new Error(`buyLotteryTicket: ${err}`);
    } finally {
        await connection.close();
    }
}

export { buyLotteryTicket };
