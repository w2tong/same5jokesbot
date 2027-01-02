import { VoiceState } from 'discord.js';
import voiceStateUpdate from './voiceStateUpdate';
import {
    createMockVoiceChannel,
    createMockVoiceState,
} from '../tests/mockDiscord';

const mockUserJoin = jest.fn<void, [string, string, string]>();
const mockUserLeave = jest.fn<void, [string]>();
const mockUserChangeChannel = jest.fn<Promise<void>, [string, string]>(
    () => Promise.resolve(),
);
jest.mock('../timeInVoice', () => ({
    __esModule: true,
    default: {
        userJoin: (userId: string, channelId: string, guildId: string): void => {
            mockUserJoin(userId, channelId, guildId);
        },
        userLeave: (userId: string): void => {
            mockUserLeave(userId);
        },
        userChangeChannel: (userId: string, channelId: string) =>
            mockUserChangeChannel(userId, channelId),
    },
}));

let mockHour = 14;
jest.mock('../util/util', () => ({
    getMomentTorontoCurrentTime: () => ({ hour: () => mockHour }),
}));

const mockDisconnectVoice = jest.fn<void, [string]>();
const mockIsInGuildVoice = jest.fn<boolean, [string]>(() => false);
const mockJoinVoicePlayAudio = jest.fn<void, [unknown, string]>();
jest.mock('../voice', () => ({
    disconnectVoice: (guildId: string): void => {
        mockDisconnectVoice(guildId);
    },
    isInGuildVoice: (guildId: string) => mockIsInGuildVoice(guildId),
    joinVoicePlayAudio: (state: unknown, audio: string): void => {
        mockJoinVoicePlayAudio(state, audio);
    },
}));

jest.mock('dotenv', () => ({
    config: jest.fn(),
}));

jest.mock('../util/audioFileMap', () => ({
    __esModule: true,
    default: {
        goodMorningDonda: 'good_morning',
        teleportingFatGuyShort: 'teleport',
    },
}));

const mockGetUserIntro = jest.fn<Promise<string | null>, [string]>(
    () => Promise.resolve(null),
);
jest.mock('../sql/tables/user_intro', () => ({
    getUserIntro: (userId: string) => mockGetUserIntro(userId),
}));

const mockDatabaseAvailable = jest.fn<boolean, []>(() => true);
const mockIsDatabaseUnavailableError = jest.fn<boolean, [unknown]>(() => false);
const mockMarkDatabaseUnavailable = jest.fn<void, []>();
jest.mock('../sql/database-availability', () => ({
    isDatabaseAvailable: () => mockDatabaseAvailable(),
    isDatabaseUnavailableError: (error: unknown) => mockIsDatabaseUnavailableError(error),
    markDatabaseUnavailable: (): void => {
        mockMarkDatabaseUnavailable();
    },
}));

beforeEach(() => {
    jest.clearAllMocks();
    mockHour = 14;
    process.env.CLIENT_ID = 'bot-1';
    process.env.FAT_ROLE_ID = 'fat-role';
    mockDatabaseAvailable.mockReturnValue(true);
    mockIsDatabaseUnavailableError.mockReturnValue(false);
    mockGetUserIntro.mockResolvedValue(null);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
});

test('ignores bot voice state updates', async () => {
    const { oldState, newState } = createMockVoiceState({ isBot: true });

    await voiceStateUpdate(
        oldState as unknown as VoiceState,
        newState as unknown as VoiceState,
    );

    expect(mockUserJoin).not.toHaveBeenCalled();
    expect(mockUserLeave).not.toHaveBeenCalled();
    expect(mockDisconnectVoice).not.toHaveBeenCalled();
});

test('records a user leaving a voice channel', async () => {
    const oldChannel = createMockVoiceChannel('voice-1', ['user-1', 'user-2']);
    const { oldState, newState } = createMockVoiceState({
        oldChannelId: 'voice-1',
        newChannelId: null,
        oldChannel,
    });

    await voiceStateUpdate(
        oldState as unknown as VoiceState,
        newState as unknown as VoiceState,
    );

    expect(mockUserLeave).toHaveBeenCalledWith('user-1');
});

test('disconnects the bot after the last guild voice user leaves', async () => {
    mockIsInGuildVoice.mockReturnValue(true);
    const voiceChannel = createMockVoiceChannel('voice-1', ['bot-1']);
    const { oldState, newState } = createMockVoiceState({
        oldChannelId: 'voice-1',
        newChannelId: null,
        oldChannel: voiceChannel,
    });

    await voiceStateUpdate(
        oldState as unknown as VoiceState,
        newState as unknown as VoiceState,
    );

    expect(mockDisconnectVoice).toHaveBeenCalledWith('guild-1');
});

test('joins the voice time tracker and morning audio for a morning join', async () => {
    mockHour = 8;
    const newChannel = createMockVoiceChannel('voice-1');
    const { oldState, newState } = createMockVoiceState({
        oldChannelId: null,
        newChannelId: 'voice-1',
        newChannel,
    });

    await voiceStateUpdate(
        oldState as unknown as VoiceState,
        newState as unknown as VoiceState,
    );

    expect(mockUserJoin).toHaveBeenCalledWith('user-1', 'voice-1', 'guild-1');
    expect(mockJoinVoicePlayAudio).toHaveBeenCalledWith(
        newState,
        'good_morning',
    );
    expect(mockGetUserIntro).not.toHaveBeenCalled();
});

test('plays a configured user intro after a join', async () => {
    mockGetUserIntro.mockResolvedValue('custom_intro');
    const newChannel = createMockVoiceChannel('voice-1');
    const { oldState, newState } = createMockVoiceState({
        oldChannelId: null,
        newChannelId: 'voice-1',
        newChannel,
    });

    await voiceStateUpdate(
        oldState as unknown as VoiceState,
        newState as unknown as VoiceState,
    );

    expect(mockGetUserIntro).toHaveBeenCalledWith('user-1');
    expect(mockJoinVoicePlayAudio).toHaveBeenCalledWith(
        newState,
        'custom_intro',
    );
});

test('skips user intro lookup when the database is unavailable', async () => {
    mockDatabaseAvailable.mockReturnValue(false);
    const newChannel = createMockVoiceChannel('voice-1');
    const { oldState, newState } = createMockVoiceState({
        oldChannelId: null,
        newChannelId: 'voice-1',
        newChannel,
    });

    await voiceStateUpdate(
        oldState as unknown as VoiceState,
        newState as unknown as VoiceState,
    );

    expect(mockGetUserIntro).not.toHaveBeenCalled();
});

test('marks the database unavailable after a database outage while loading an intro', async () => {
    const outage = new Error('NJS-047: pool does not exist');
    mockGetUserIntro.mockRejectedValue(outage);
    mockIsDatabaseUnavailableError.mockReturnValue(true);
    const newChannel = createMockVoiceChannel('voice-1');
    const { oldState, newState } = createMockVoiceState({
        oldChannelId: null,
        newChannelId: 'voice-1',
        newChannel,
    });

    await voiceStateUpdate(
        oldState as unknown as VoiceState,
        newState as unknown as VoiceState,
    );

    expect(mockMarkDatabaseUnavailable).toHaveBeenCalled();
});

test('updates voice time when a user changes voice channels', async () => {
    const oldChannel = createMockVoiceChannel('voice-1');
    const newChannel = createMockVoiceChannel('voice-2');
    const { oldState, newState } = createMockVoiceState({
        oldChannelId: 'voice-1',
        newChannelId: 'voice-2',
        oldChannel,
        newChannel,
    });

    await voiceStateUpdate(
        oldState as unknown as VoiceState,
        newState as unknown as VoiceState,
    );

    await Promise.resolve();
    expect(mockUserChangeChannel).toHaveBeenCalledWith('user-1', 'voice-2');
});

test('plays the teleport audio when a fat-role member changes channels', async () => {
    const oldChannel = createMockVoiceChannel('voice-1');
    const newChannel = createMockVoiceChannel('voice-2');
    const { oldState, newState } = createMockVoiceState({
        oldChannelId: 'voice-1',
        newChannelId: 'voice-2',
        oldChannel,
        newChannel,
        fatRoleId: 'fat-role',
    });

    await voiceStateUpdate(
        oldState as unknown as VoiceState,
        newState as unknown as VoiceState,
    );

    expect(mockJoinVoicePlayAudio).toHaveBeenCalledWith(
        newState,
        'teleport',
    );
});

