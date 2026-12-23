import Card from './Card';
import Hand from './Hand';

describe('Hand', () => {
    test('starts empty', () => {
        const hand = new Hand();

        expect(hand.cards).toEqual([]);
        expect(hand.length).toBe(0);
        expect(hand.toString()).toBe('');
    });

    test('adds a card and increases length', () => {
        const hand = new Hand();
        const card = new Card('H', 'A');

        hand.add(card);

        expect(hand.cards).toEqual([card]);
        expect(hand.length).toBe(1);
    });

    test('preserves the order in which cards are added', () => {
        const hand = new Hand();
        const first = new Card('D', '2');
        const second = new Card('S', 'K');

        hand.add(first);
        hand.add(second);

        expect(hand.cards).toEqual([first, second]);
        expect(hand.length).toBe(2);
    });

    test('formats multiple cards with tab separators', () => {
        const hand = new Hand();

        hand.add(new Card('D', 'A'));
        hand.add(new Card('C', '10'));
        hand.add(new Card('H', 'Q'));
        hand.add(new Card('S', 'K'));

        expect(hand.toString()).toBe('♦A\t♣10\t♥Q\t♠K');
    });

    test('updates length after every add', () => {
        const hand = new Hand();

        hand.add(new Card('D', '3'));
        expect(hand.length).toBe(1);

        hand.add(new Card('C', '7'));
        expect(hand.length).toBe(2);

        hand.add(new Card('S', 'J'));
        expect(hand.length).toBe(3);
    });
});
