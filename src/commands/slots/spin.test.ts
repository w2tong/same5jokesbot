import { Emotes, emotes } from '../../util/emotes';
import spin from './spin';

function mockRandomSequence(values: number[]) {
    let index = 0;
    jest.spyOn(global.Math, 'random').mockImplementation(() => values[index++] ?? 0.5);
}

beforeEach(() => {
    emotes[Emotes.OMEGALAUGHING] = 'Omega';
    emotes[Emotes.NOOO] = 'Nooo';
    emotes[Emotes.DESKCHAN] = 'Desk';
    emotes[Emotes.THIS] = 'This';
    emotes[Emotes.Clueless] = 'Clueless';
    emotes[Emotes.pawgchamp] = 'Pawg';
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('spin()', () => {
    test('five matching symbols pay the five-of-a-kind multiplier', () => {
        mockRandomSequence([
            0.5, 0,
            0.5, 0,
            0.5, 0,
            0.5, 0,
            0.5, 0
        ]);

        expect(spin(100)).toEqual({
            winnings: 1760,
            freeSpins: 0,
            spinString: 'Omega,Omega,Omega,Omega,Omega'
        });
    });

    test('two and three matching symbols pay the full-house multiplier', () => {
        mockRandomSequence([
            0.5, 0,
            0.5, 0,
            0.5, 12 / 78,
            0.5, 12 / 78,
            0.5, 12 / 78
        ]);

        expect(spin(100)).toEqual({
            winnings: 372,
            freeSpins: 0,
            spinString: 'Omega,Omega,Nooo,Nooo,Nooo'
        });
    });

    test('five unmatched symbols pay no winnings', () => {
        mockRandomSequence([
            0.5, 0,
            0.5, 12 / 78,
            0.5, 23 / 78,
            0.5, 33 / 78,
            0.5, 42 / 78
        ]);

        expect(spin(100)).toEqual({
            winnings: 0,
            freeSpins: 0,
            spinString: 'Omega,Nooo,Desk,Clueless,Pawg'
        });
    });

    test('a rare special symbol applies its multiplier to normal-symbol winnings', () => {
        mockRandomSequence([
            0,
            0.005,
            0,
            0.5, 0,
            0.5, 0,
            0.5, 0,
            0.5, 0
        ]);

        expect(spin(100)).toEqual({
            winnings: 8800,
            freeSpins: 0,
            spinString: '🧧,Omega,Omega,Omega,Omega'
        });
    });

    test('a special symbol can award free spins and a smaller multiplier', () => {
        mockRandomSequence([
            0,
            0.005,
            0.9,
            0.5, 0,
            0.5, 0,
            0.5, 0,
            0.5, 0
        ]);

        expect(spin(100)).toEqual({
            winnings: 880,
            freeSpins: 10,
            spinString: '🔟,Omega,Omega,Omega,Omega'
        });
    });
});
