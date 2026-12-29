import { ChatInputCommandInteraction } from 'discord.js';
import { getUserCringePoints } from '../../sql/tables/cringe_points';
import { createMockDiscordUser } from '../../tests/mockDiscord';
import deathRoll from './death-roll';

jest.mock('../../sql/tables/cringe_points', () => ({
    getUserCringePoints: jest.fn(),
}));
jest.mock('./DeathRoll', () => ({
    DeathRoll: jest.fn().mockImplementation(() => ({
        isEnded: jest.fn().mockReturnValue(true),
        createEmbed: jest.fn().mockReturnValue('death-roll-result'),
    })),
}));

const getUserCringePointsMock = getUserCringePoints as jest.MockedFunction<typeof getUserCringePoints>;

beforeEach(() => {
    jest.clearAllMocks();
});

test('rejects death rolls against bots other than this bot', async () => {
    const interaction = {
        deferReply: jest.fn().mockResolvedValue(undefined),
        fetchReply: jest.fn().mockResolvedValue({}),
        user: createMockDiscordUser('human-player'),
        options: {
            getUser: () => createMockDiscordUser('other-bot', 'Other Bot', true),
            getInteger: (name: string) => name === 'wager' ? 100 : null,
        },
        editReply: jest.fn().mockResolvedValue(undefined),
        client: { user: createMockDiscordUser('house-bot', 'House Bot', true) },
    };

    await deathRoll.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.editReply).toHaveBeenCalledWith('You cannot challenge bots to a death roll.');
    expect(getUserCringePointsMock).not.toHaveBeenCalled();
});

test('allows death rolling this bot within the house wager limit', async () => {
    const interaction = {
        deferReply: jest.fn().mockResolvedValue(undefined),
        fetchReply: jest.fn().mockResolvedValue({}),
        user: createMockDiscordUser('human-player'),
        options: {
            getUser: () => createMockDiscordUser('house-bot', 'House Bot', true),
            getInteger: (name: string) => name === 'wager' ? 100 : null,
        },
        editReply: jest.fn().mockResolvedValue(undefined),
        client: { user: createMockDiscordUser('house-bot', 'House Bot', true) },
    };

    await deathRoll.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.editReply).toHaveBeenCalledWith({
        embeds: ['death-roll-result'],
        components: [],
    });
    expect(getUserCringePointsMock).not.toHaveBeenCalled();
});

test('keeps the house bot wager limit', async () => {
    const interaction = {
        deferReply: jest.fn().mockResolvedValue(undefined),
        fetchReply: jest.fn().mockResolvedValue({}),
        user: createMockDiscordUser('human-player'),
        options: {
            getUser: () => createMockDiscordUser('house-bot', 'House Bot', true),
            getInteger: (name: string) => name === 'wager' ? 25_001 : null,
        },
        editReply: jest.fn().mockResolvedValue(undefined),
        client: { user: createMockDiscordUser('house-bot', 'House Bot', true) },
    };

    await deathRoll.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.editReply).toHaveBeenCalledWith(`Bot max wager is ${(25_000).toLocaleString()}`);
});
