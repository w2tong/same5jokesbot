import { gamble } from './gamble';

beforeEach(() => {
    jest.spyOn(global.Math, 'random').mockReturnValue(0.5);
});

describe('gamble()', () => {
    describe('50%', () => {
        test('100 points lose when random result equals the win threshold', () => {
            expect(gamble(100, 50)).toBe(-100);
        });
        test('100 points win below the win threshold', () => {
            jest.spyOn(global.Math, 'random').mockReturnValue(0.25);
            expect(gamble(100, 50)).toBe(100);
        });
    });

    describe('30%', () => {
        test('100 points lose when random result equals the win threshold', () => {
            jest.spyOn(global.Math, 'random').mockReturnValue(0.3);
            expect(gamble(100, 30)).toBe(-100);
        });
        test('100 points win below the win threshold', () => {
            jest.spyOn(global.Math, 'random').mockReturnValue(0.15);
            expect(gamble(100, 30)).toBe(234);
        });
        test('101 points round the winning payout up', () => {
            jest.spyOn(global.Math, 'random').mockReturnValue(0);
            expect(gamble(101, 30)).toBe(236);
        });
    });

    describe('10%', () => {
        test('100 points lose when random result equals the win threshold', () => {
            jest.spyOn(global.Math, 'random').mockReturnValue(0.1);
            expect(gamble(100, 10)).toBe(-100);
        });
        test('100 points win below the win threshold', () => {
            jest.spyOn(global.Math, 'random').mockReturnValue(0.05);
            expect(gamble(100, 10)).toBe(900);
        });
    });

    describe('1%', () => {
        test('100 points lose when random result equals the win threshold', () => {
            jest.spyOn(global.Math, 'random').mockReturnValue(0.01);
            expect(gamble(100, 1)).toBe(-100);
        });
        test('100 points win below the win threshold', () => {
            jest.spyOn(global.Math, 'random').mockReturnValue(0.005);
            expect(gamble(100, 1)).toBe(9900);
        });
    });

    test('random result 0 wins', () => {
        jest.spyOn(global.Math, 'random').mockReturnValue(0);
        expect(gamble(100, 50)).toBe(100);
    });

    test('random result 1 loses', () => {
        jest.spyOn(global.Math, 'random').mockReturnValue(1);
        expect(gamble(100, 50)).toBe(-100);
    });
});