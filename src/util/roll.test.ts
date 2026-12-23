import roll from './roll';

afterEach(() => {
    jest.restoreAllMocks();
});

describe('roll()', () => {
    test('returns the minimum when Math.random() is zero', () => {
        jest.spyOn(global.Math, 'random').mockReturnValue(0);

        expect(roll(5, 10)).toBe(5);
    });

    test('returns an integer within the inclusive range', () => {
        jest.spyOn(global.Math, 'random').mockReturnValue(0.5);

        expect(roll(5, 10)).toBe(8);
    });

    test('returns the maximum when Math.random() is just below one', () => {
        jest.spyOn(global.Math, 'random').mockReturnValue(0.999999);

        expect(roll(5, 10)).toBe(10);
    });
});
