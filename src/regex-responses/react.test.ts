import getReactResponse from './react';
import { Emotes, emotes } from '../util/emotes';

describe('getReactResponse', () => {
    afterEach(() => {
        jest.useRealTimers();
        emotes[Emotes.smoshShutUp] = '';
        emotes[Emotes.DansGame] = '';
    });

    test('returns no reaction when nothing matches', () => {
        expect(getReactResponse('hello there')).toBe('');
        expect(getReactResponse('')).toBe('');
    });

    test('returns the fish reaction for cooler', () => {
        expect(getReactResponse('cooler')).toBe('🐟');
        expect(getReactResponse('that is cooler than that')).toBe('🐟');
    });

    test('returns the smosh shut up emote', () => {
        emotes[Emotes.smoshShutUp] = 'smosh-emote';

        expect(getReactResponse('please shut up')).toBe('smosh-emote');
        expect(getReactResponse('shut right up')).toBe('smosh-emote');
    });

    test('returns an empty string when the smosh shut up emote is unavailable', () => {
        emotes[Emotes.smoshShutUp] = '';

        expect(getReactResponse('shut up')).toBe('');
    });

    test('returns a taxi reaction for an exact a command in February', () => {
        jest.useFakeTimers().setSystemTime(new Date(2023, 1, 15));

        expect(getReactResponse('a')).toBe('🚕');
    });

    test('does not return a taxi reaction outside February', () => {
        jest.useFakeTimers().setSystemTime(new Date(2023, 0, 15));

        expect(getReactResponse('a')).toBe('');
    });

    test('requires a to be the entire command', () => {
        jest.useFakeTimers().setSystemTime(new Date(2023, 1, 15));

        expect(getReactResponse('a lot')).toBe('');
        expect(getReactResponse('A')).toBe('');
    });

    test('returns the DansGame emote for anime or vtuber', () => {
        emotes[Emotes.DansGame] = 'dansgame-emote';

        expect(getReactResponse('anime')).toBe('dansgame-emote');
        expect(getReactResponse('vtuber')).toBe('dansgame-emote');
        expect(getReactResponse('watch anime and vtuber')).toBe('dansgame-emote');
    });

    test('returns an empty string when the DansGame emote is unavailable', () => {
        emotes[Emotes.DansGame] = '';

        expect(getReactResponse('anime')).toBe('');
    });

    test('uses the first matching trigger', () => {
        emotes[Emotes.smoshShutUp] = 'smosh-emote';

        expect(getReactResponse('cooler shut up')).toBe('🐟');
    });
});
