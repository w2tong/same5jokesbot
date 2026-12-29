import { Client, User } from 'discord.js';
import * as logger from '../../logger';
import * as lotteryPurchase from '../../sql/lottery-purchase';
import * as lotterySql from '../../sql/tables/lottery';
import * as lotteryTicketSql from '../../sql/tables/lottery_ticket';
import * as cringePointsSql from '../../sql/tables/cringe_points';
import { createMockDiscordUser } from '../../tests/mockDiscord';
import lotteryManager from './lotteryManager';

const user = createMockDiscordUser('user-id') as unknown as User;
const client = {} as unknown as Client;

const getActiveLottery = jest.spyOn(lotterySql, 'getActiveLottery');
const getUserLotteryTickets = jest.spyOn(lotteryTicketSql, 'getUserLotteryTickets');
const getUserCringePoints = jest.spyOn(cringePointsSql, 'getUserCringePoints');
const buyLotteryTicket = jest.spyOn(lotteryPurchase, 'buyLotteryTicket');
const logError = jest.spyOn(logger, 'logError');

beforeEach(() => {
    jest.clearAllMocks();
    getActiveLottery.mockResolvedValue({
        ID: 'lottery-id',
        START_DATE: '',
        END_DATE: '',
        NUMBERS: '',
        JACKPOT: 0,
    });
    getUserLotteryTickets.mockResolvedValue([]);
    getUserCringePoints.mockResolvedValue(20_000);
    buyLotteryTicket.mockResolvedValue(undefined);
    logError.mockImplementation(() => undefined);
});

describe('lotteryManager.buyTicket', () => {
    test('returns an error when no lottery is active', async () => {
        getActiveLottery.mockResolvedValue(null);

        await expect(lotteryManager.buyTicket(user, [1, 2, 3, 4], client, 'channel-id'))
            .resolves.toEqual({ success: false, res: 'There isn\'t an active lottery.' });
        expect(buyLotteryTicket).not.toHaveBeenCalled();
    });

    test('returns an error when the user reached the ticket limit', async () => {
        getUserLotteryTickets.mockResolvedValue(
            Array.from({ length: lotteryManager.ticketLimit }, () => ({
                LOTTERY_ID: 'lottery-id',
                USER_ID: user.id,
                NUMBERS: '1,2,3,4',
                CLAIMED: 0,
            })),
        );

        const result = await lotteryManager.buyTicket(user, [1, 2, 3, 4], client, 'channel-id');

        expect(result.success).toBe(false);
        expect(result.res).toContain('reached the limit');
        expect(buyLotteryTicket).not.toHaveBeenCalled();
    });

    test('returns an error when the user has insufficient points', async () => {
        getUserCringePoints.mockResolvedValue(0);

        await expect(lotteryManager.buyTicket(user, [1, 2, 3, 4], client, 'channel-id'))
            .resolves.toEqual({ success: false, res: `You do not have enough points (${lotteryManager.price}).` });
        expect(buyLotteryTicket).not.toHaveBeenCalled();
    });

    test('rejects duplicate numbers', async () => {
        const result = await lotteryManager.buyTicket(user, [1, 2, 2, 4], client, 'channel-id');

        expect(result).toEqual({ success: false, res: 'You cannot have duplicate numbers.' });
        expect(buyLotteryTicket).not.toHaveBeenCalled();
    });

    test('records the purchase and returns success', async () => {
        const result = await lotteryManager.buyTicket(user, [1, 2, 3, 4], client, 'channel-id');

        expect(buyLotteryTicket).toHaveBeenCalledWith('lottery-id', user.id, '1,2,3,4', lotteryManager.price);
        expect(result).toEqual({
            success: true,
            res: 'You bought a lottery ticket with the numbers: **1, 2, 3, 4**.',
        });
        expect(logError).not.toHaveBeenCalled();
    });

    test('returns the insufficient-points message if the balance changes before purchase', async () => {
        buyLotteryTicket.mockRejectedValue(new Error('buyLotteryTicket: Insufficient points to buy lottery ticket'));

        const result = await lotteryManager.buyTicket(user, [1, 2, 3, 4], client, 'channel-id');

        expect(result).toEqual({
            success: false,
            res: `You do not have enough points (${lotteryManager.price}).`,
        });
        expect(logError).toHaveBeenCalledTimes(1);
    });

    test('logs purchase failures and returns a retry message', async () => {
        buyLotteryTicket.mockRejectedValue(new Error('database unavailable'));

        const result = await lotteryManager.buyTicket(user, [1, 2, 3, 4], client, 'channel-id');

        expect(result).toEqual({
            success: false,
            res: 'There was an error buying your lottery ticket. Please try again later.',
        });
        expect(logError).toHaveBeenCalledWith(expect.objectContaining({ message: 'database unavailable' }));
    });
});
