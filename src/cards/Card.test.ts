import Card, { suits, values } from './Card';

describe('Card constants', () => {
    test('exports all suits', () => {
        expect(suits).toEqual(['D', 'C', 'H', 'S']);
    });

    test('exports all values in rank order', () => {
        expect(values).toEqual([
            'A', '2', '3', '4', '5', '6', '7',
            '8', '9', '10', 'J', 'Q', 'K'
        ]);
    });
});

describe('Card', () => {
    test.each([
        ['D', '♦'],
        ['C', '♣'],
        ['H', '♥'],
        ['S', '♠']
    ] as const)('maps suit %s to symbol %s', (suit, symbol) => {
        const card = new Card(suit, 'A');

        expect(card.symbol).toBe(symbol);
    });

    test('exposes its suit and value through getters', () => {
        const card = new Card('H', '10');

        expect(card.suit).toBe('H');
        expect(card.value).toBe('10');
    });

    test.each([
        ['D', 'A', '♦A'],
        ['C', '2', '♣2'],
        ['H', '10', '♥10'],
        ['S', 'K', '♠K']
    ] as const)('formats %s%s as %s', (suit, value, expected) => {
        const card = new Card(suit, value);

        expect(card.toString()).toBe(expected);
    });

    test('provides 52 unique suit and value combinations', () => {
        const cards = suits.flatMap(suit =>
            values.map(value => new Card(suit, value).toString())
        );

        expect(cards).toHaveLength(52);
        expect(new Set(cards).size).toBe(52);
    });
});
