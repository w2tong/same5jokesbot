import Deck from './Deck';

describe('Deck', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    test('creates a 52-card deck by default', () => {
        const deck = new Deck();

        expect(deck.length).toBe(52);
        expect(deck.cards).toHaveLength(52);
    });

    test('creates a deck containing 52 unique cards', () => {
        const deck = new Deck();
        const cards = deck.cards.map(card => card.toString());

        expect(new Set(cards).size).toBe(52);
    });

    test('creates multiple decks when num is greater than one', () => {
        const deck = new Deck(3);

        expect(deck.length).toBe(156);
    });

    test('creates an empty deck when num is zero', () => {
        const deck = new Deck(0);

        expect(deck.cards).toEqual([]);
        expect(deck.length).toBe(0);
    });

    test('draw removes and returns the top card', () => {
        const deck = new Deck();
        const topCard = deck.cards[deck.cards.length - 1];

        expect(deck.draw()).toBe(topCard);
        expect(deck.length).toBe(51);
    });

    test('draw returns undefined when the deck is empty', () => {
        const deck = new Deck(0);

        expect(deck.draw()).toBeUndefined();
        expect(deck.length).toBe(0);
    });

    test('reset restores a default 52-card deck', () => {
        const deck = new Deck();
        deck.draw();
        deck.draw();

        deck.reset();

        expect(deck.length).toBe(52);
        expect(deck.cards[0].toString()).toBe('♦A');
        expect(deck.cards[51].toString()).toBe('♠K');
    });

    test('shuffle changes card positions with deterministic random values', () => {
        const deck = new Deck();
        jest.spyOn(global.Math, 'random').mockReturnValue(0);

        const originalFirst = deck.cards[0];
        deck.shuffle();

        expect(deck.cards[0]).not.toBe(originalFirst);
        expect(deck.cards[0].toString()).toBe('♦2');
        expect(deck.cards[51].toString()).toBe('♦A');
        expect(deck.length).toBe(52);
        expect(new Set(deck.cards.map(card => card.toString())).size).toBe(52);
    });
});
