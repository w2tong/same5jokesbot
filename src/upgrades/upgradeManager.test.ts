import { EmbedBuilder, User } from 'discord.js';
import * as dailyCoinsSql from '../sql/tables/daily_coins';
import * as upgradesSql from '../sql/tables/upgrades';
import * as upgradePurchase from '../sql/upgrade-purchase';
import { emptyUserUpgrades, loadUpgrades, upgrade, userUpgrades } from './upgradeManager';
import { upgrades } from './upgrades';

const user = {
    id: 'user-id',
    username: 'username',
    displayAvatarURL: () => 'https://example.com/avatar.png',
} as unknown as User;

const getDailyCoins = jest.spyOn(dailyCoinsSql, 'getDailyCoins');
const getAllUpgrades = jest.spyOn(upgradesSql, 'getAllUpgrades');
const purchaseUpgrade = jest.spyOn(upgradePurchase, 'purchaseUpgrade');

beforeEach(() => {
    jest.clearAllMocks();
    userUpgrades[user.id] = { ...emptyUserUpgrades };
    getDailyCoins.mockResolvedValue(25);
    getAllUpgrades.mockResolvedValue([]);
    purchaseUpgrade.mockResolvedValue({ purchased: true, balance: 15 });
});

describe('upgradeManager.upgrade', () => {
    test('returns the insufficient-coins message without attempting a purchase', async () => {
        getDailyCoins.mockResolvedValue(9);

        await expect(upgrade(user, 'attackBonus')).resolves.toEqual({
            content: 'You do not have enough coins (price: 10, balance: 9).',
        });
        expect(purchaseUpgrade).not.toHaveBeenCalled();
    });

    test('treats a missing coin row as a zero balance', async () => {
        getDailyCoins.mockResolvedValue(null);

        await expect(upgrade(user, 'attackBonus')).resolves.toEqual({
            content: 'You do not have enough coins (price: 10, balance: 0).',
        });
        expect(purchaseUpgrade).not.toHaveBeenCalled();
    });

    test('does not purchase an upgrade that is already at its maximum level', async () => {
        userUpgrades[user.id].attackBonus = upgrades.attackBonus.levels.length - 1;

        await expect(upgrade(user, 'attackBonus')).resolves.toEqual({
            content: 'You are at the max level for Auto Battler - Attack Bonus.',
        });
        expect(purchaseUpgrade).not.toHaveBeenCalled();
    });

    test('purchases an upgrade and preserves the response details and balance display', async () => {
        const result = await upgrade(user, 'attackBonus');

        expect(purchaseUpgrade).toHaveBeenCalledWith(user.id, 'attackBonus', 10);
        expect(userUpgrades[user.id].attackBonus).toBe(1);
        expect(result.embeds?.[0]).toBeInstanceOf(EmbedBuilder);
        const fields = result.embeds?.[0] instanceof EmbedBuilder
            ? result.embeds[0].toJSON().fields
            : [];
        expect(fields).toEqual(expect.arrayContaining([
            expect.objectContaining({ name: 'Old Value', value: '0' }),
            expect.objectContaining({ name: 'New Value', value: '1' }),
            expect.objectContaining({ name: 'Coin Balance', value: '25 (-10)' }),
            expect.objectContaining({ name: 'New Coin Balance', value: '15' }),
        ]));
    });

    test('formats percentage upgrade values as percentages', async () => {
        userUpgrades[user.id].rewardIncrease = 1;

        const result = await upgrade(user, 'rewardIncrease');
        const fields = result.embeds?.[0] instanceof EmbedBuilder
            ? result.embeds[0].toJSON().fields
            : [];

        expect(userUpgrades[user.id].rewardIncrease).toBe(2);
        expect(fields).toEqual(expect.arrayContaining([
            expect.objectContaining({ name: 'Old Value', value: '10%' }),
            expect.objectContaining({ name: 'New Value', value: '20%' }),
        ]));
    });

    test('does not advance the cached level if the atomic purchase finds insufficient funds', async () => {
        purchaseUpgrade.mockResolvedValue({ purchased: false, balance: 4 });

        await expect(upgrade(user, 'attackBonus')).resolves.toEqual({
            content: 'You do not have enough coins (price: 10, balance: 4).',
        });
        expect(userUpgrades[user.id].attackBonus).toBe(0);
    });

    test('restores the cached level if the atomic purchase fails', async () => {
        purchaseUpgrade.mockRejectedValue(new Error('database unavailable'));

        await expect(upgrade(user, 'attackBonus')).rejects.toThrow('database unavailable');
        expect(userUpgrades[user.id].attackBonus).toBe(0);
    });
});

describe('upgradeManager.loadUpgrades', () => {
    test('hydrates persisted upgrade levels', async () => {
        getAllUpgrades.mockResolvedValue([
            { USER_ID: user.id, UPGRADE_ID: 'attackBonus', UPGRADE_LEVEL: 2 },
        ]);

        await loadUpgrades();

        expect(userUpgrades[user.id].attackBonus).toBe(2);
        expect(userUpgrades[user.id].health).toBe(0);
    });
});
