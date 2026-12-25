import { upgradeLevelsToString, upgrades } from './upgrades';

describe('upgradeLevelsToString', () => {
    test('lists non-percentage upgrade values without the base level', () => {
        expect(upgradeLevelsToString(upgrades.attackBonus)).toBe('1, 2, 3');
    });

    test('formats percentage upgrade levels with one decimal place when needed', () => {
        expect(upgradeLevelsToString(upgrades.stolenGoodChanceReduction))
            .toBe('0.5%, 1%, 1.5%, 2%, 2.5%');
    });

    test('marks the current non-base level in bold', () => {
        expect(upgradeLevelsToString(upgrades.rewardIncrease, 2))
            .toBe('10%, [**20%**], 30%, 40%, 50%');
    });

    test('does not mark the base level because it is not displayed', () => {
        expect(upgradeLevelsToString(upgrades.rewardIncrease, 0))
            .toBe('10%, 20%, 30%, 40%, 50%');
    });
});
