import { ChatInputCommandInteraction, Client, MessageFlags, MessageManager, User } from 'discord.js';
import {
    DayChoices,
    FieldValueCharLimit,
    MessageEmbedLimit,
    SelectMenuOptionLimit,
    UsersPerEmbed,
    createDispersersList,
    createUserNumberedList,
    emptyEmbedField,
    emptyEmbedFieldInline,
    fetchChannel,
    fetchGuild,
    fetchGuildMember,
    fetchMessage,
    fetchUser,
    getBalanceStrings,
    header,
    monthChoices,
    replyEphemeral
} from './discordUtil';

describe('Discord utility constants', () => {
    test('exports embed and select menu limits', () => {
        expect(MessageEmbedLimit).toBe(10);
        expect(UsersPerEmbed).toBe(25);
        expect(FieldValueCharLimit).toBe(1024);
        expect(SelectMenuOptionLimit).toBe(25);
    });

    test('exports empty embed fields', () => {
        expect(emptyEmbedField).toEqual({ name: '\u200b', value: '\u200b' });
        expect(emptyEmbedFieldInline).toEqual({ name: '\u200b', value: '\u200b', inline: true });
    });

    test('exports all month choices', () => {
        expect(monthChoices).toHaveLength(12);
        expect(monthChoices[0]).toEqual({ name: '1. January', value: '1' });
        expect(monthChoices[11]).toEqual({ name: '12. December', value: '12' });
    });

    test('exports all day choices', () => {
        expect(DayChoices).toEqual([
            { name: 'Monday', value: 1 },
            { name: 'Tuesday', value: 2 },
            { name: 'Wednesday', value: 3 },
            { name: 'Thursday', value: 4 },
            { name: 'Friday', value: 5 },
            { name: 'Saturday', value: 6 },
            { name: 'Sunday', value: 7 }
        ]);
    });
});

describe('Discord reply helpers', () => {
    test('replyEphemeral replies with the ephemeral flag', async () => {
        const reply = jest.fn().mockResolvedValue(undefined);
        const interaction = { reply } as unknown as ChatInputCommandInteraction;

        await replyEphemeral(interaction, 'Only you can see this.');

        expect(reply).toHaveBeenCalledWith({
            content: 'Only you can see this.',
            flags: MessageFlags.Ephemeral,
        });
    });
});

describe('Discord fetch helpers', () => {
    test('fetchGuild returns a cached guild without fetching', async () => {
        const guild = { id: 'guild-1' };
        const getGuild = jest.fn().mockReturnValue(guild);
        const fetch = jest.fn();
        const client = {
            guilds: { cache: { get: getGuild }, fetch }
        } as unknown as Client;

        await expect(fetchGuild(client, 'guild-1')).resolves.toBe(guild);
        expect(getGuild).toHaveBeenCalledWith('guild-1');
        expect(fetch).not.toHaveBeenCalled();
    });

    test('fetchGuild fetches a missing guild', async () => {
        const guild = { id: 'guild-1' };
        const fetch = jest.fn().mockResolvedValue(guild);
        const client = {
            guilds: { cache: { get: jest.fn().mockReturnValue(undefined) }, fetch }
        } as unknown as Client;

        await expect(fetchGuild(client, 'guild-1')).resolves.toBe(guild);
        expect(fetch).toHaveBeenCalledWith('guild-1');
    });

    test('fetchChannel returns cache or fetches a missing channel', async () => {
        const cached = { id: 'channel-cache' };
        const fetched = { id: 'channel-fetch' };
        const fetch = jest.fn().mockResolvedValue(fetched);
        const get = jest.fn()
            .mockReturnValueOnce(cached)
            .mockReturnValueOnce(undefined);
        const client = {
            channels: { cache: { get }, fetch }
        } as unknown as Client;

        await expect(fetchChannel(client, 'cached-id')).resolves.toBe(cached);
        await expect(fetchChannel(client, 'missing-id')).resolves.toBe(fetched);
        expect(fetch).toHaveBeenCalledWith('missing-id');
    });

    test('fetchMessage returns cache or fetches a missing message', async () => {
        const cached = { id: 'message-cache' };
        const fetched = { id: 'message-fetch' };
        const fetch = jest.fn().mockResolvedValue(fetched);
        const get = jest.fn()
            .mockReturnValueOnce(cached)
            .mockReturnValueOnce(undefined);
        const messages = { cache: { get }, fetch } as unknown as MessageManager;

        await expect(fetchMessage(messages, 'cached-id')).resolves.toBe(cached);
        await expect(fetchMessage(messages, 'missing-id')).resolves.toBe(fetched);
        expect(fetch).toHaveBeenCalledWith('missing-id');
    });

    test('fetchUser returns cache or fetches a missing user', async () => {
        const cached = { id: 'cached-user' };
        const fetched = { id: 'fetched-user' };
        const fetch = jest.fn().mockResolvedValue(fetched);
        const get = jest.fn()
            .mockReturnValueOnce(cached)
            .mockReturnValueOnce(undefined);
        const client = {
            users: { cache: { get }, fetch }
        } as unknown as Client;

        await expect(fetchUser(client, 'cached-id')).resolves.toBe(cached);
        await expect(fetchUser(client, 'missing-id')).resolves.toBe(fetched);
        expect(fetch).toHaveBeenCalledWith('missing-id');
    });

    test('fetchGuildMember returns cache or fetches a missing member', async () => {
        const cached = { id: 'cached-member' };
        const fetched = { id: 'fetched-member' };
        const guildFetch = jest.fn().mockResolvedValue({
            members: {
                cache: {
                    get: jest.fn()
                        .mockReturnValueOnce(cached)
                        .mockReturnValueOnce(undefined)
                },
                fetch: jest.fn().mockResolvedValue(fetched)
            }
        });
        const client = {
            guilds: {
                cache: {
                    get: jest.fn().mockReturnValue({
                        members: {
                            cache: {
                                get: jest.fn()
                                    .mockReturnValueOnce(cached)
                                    .mockReturnValueOnce(undefined)
                            },
                            fetch: jest.fn().mockResolvedValue(fetched)
                        }
                    })
                },
                fetch: guildFetch
            }
        } as unknown as Client;

        await expect(fetchGuildMember(client, 'guild-1', 'cached-id')).resolves.toBe(cached);
        await expect(fetchGuildMember(client, 'guild-1', 'missing-id')).resolves.toBe(fetched);
    });
});

describe('Discord list formatting', () => {
    test('createUserNumberedList numbers resolved users', async () => {
        const first = { id: '1', toString: () => '<@1>' } as unknown as User;
        const second = { id: '2', toString: () => '<@2>' } as unknown as User;

        await expect(createUserNumberedList([
            Promise.resolve(first),
            Promise.resolve(second)
        ])).resolves.toBe('1 . <@1>\n2 . <@2>');
    });

    test('createDispersersList groups duplicate ids and mentions unique ids', () => {
        expect(createDispersersList('100,200,100,100,200')).toBe(
            '<@100> (3)\n<@200> (2)'
        );
        expect(createDispersersList('100')).toBe('<@100>');
    });
});

describe('balance and header formatting', () => {
    test('getBalanceStrings includes signed profit and new balance', () => {
        expect(getBalanceStrings(1_000, 250)).toEqual({
            balance: '1,000 (+250)',
            newBalance: '1,250'
        });
        expect(getBalanceStrings(1_000, -250)).toEqual({
            balance: '1,000 (-250)',
            newBalance: '750'
        });
        expect(getBalanceStrings(1_000, 0)).toEqual({
            balance: '1,000 (0)',
            newBalance: '1,000'
        });
    });

    test('header creates Markdown headings at sizes 1 through 3', () => {
        expect(header('Title', 1)).toBe('# Title');
        expect(header('Title', 2)).toBe('## Title');
        expect(header('Title', 3)).toBe('### Title');
    });
});
