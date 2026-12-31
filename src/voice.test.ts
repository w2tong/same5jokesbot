import { GuildMember } from 'discord.js';
import {
    MockMemberShape,
    MockVoiceConnection,
    createMockVoiceConnection,
    createMockDiscordUser,
    createMockVoiceInput,
    createMockVoicePlayer,
} from './tests/mockDiscord';

interface TranscriberData {
    transcript: { text: string; };
}

const mockListen = jest.fn<
    Promise<TranscriberData>,
    [unknown, string, unknown]
>();
const mockTranscriberInstance = {
    enabled: true,
    disabledMessage: undefined as string | undefined,
    listen: mockListen,
};
const mockTranscriber = jest.fn().mockImplementation(() => ({
    get enabled() {
        return mockTranscriberInstance.enabled;
    },
    get disabledMessage() {
        return mockTranscriberInstance.disabledMessage;
    },
    listen: mockListen,
}));

const mockWitRateLimitError = class extends Error {};
jest.mock('./util/transcriber', () => ({
    __esModule: true,
    default: mockTranscriber,
    WitRateLimitError: mockWitRateLimitError,
}));

const mockExistsSync = jest.fn<boolean, [string]>(() => true);
jest.mock('node:fs', () => ({
    existsSync: (path: string) => mockExistsSync(path),
}));

const mockCreateAudioPlayer = jest.fn<ReturnType<typeof createMockVoicePlayer>, []>();
const mockCreateAudioResource = jest.fn<{ path: string; }, [string]>(
    (path: string) => ({ path }),
);
const mockJoinVoiceChannel = jest.fn<MockVoiceConnection, [unknown]>();
jest.mock('discord.js', () => ({
    ChannelType: { GuildText: 0 },
    GuildMember: class GuildMember {
        id = '';
        voice: { channel: { id: string; joinable: boolean; } | null; } = { channel: null };
    },
    bold: (text: string) => `**${text}**`,
    time: () => '<time>',
}));

jest.mock('@discordjs/voice', () => ({
    AudioPlayerStatus: { Idle: 'idle', Playing: 'playing' },
    VoiceConnectionStatus: {
        Disconnected: 'disconnected',
        Signalling: 'signalling',
        Connecting: 'connecting',
    },
    createAudioPlayer: () => mockCreateAudioPlayer(),
    createAudioResource: (path: string) => mockCreateAudioResource(path),
    joinVoiceChannel: (options: unknown) => mockJoinVoiceChannel(options),
    getVoiceConnection: () => undefined,
    entersState: () => Promise.resolve(),
}));

const mockGetAudioResponse = jest.fn<string, [string]>(() => '');
jest.mock('./regex-responses/audio', () => ({
    __esModule: true,
    default: (text: string) => mockGetAudioResponse(text),
}));

const mockFetchChannel = jest.fn<Promise<unknown>, [unknown, string]>();
const mockFetchGuildMember = jest.fn<
    Promise<{ voice: { setChannel: jest.Mock; }; }>,
    [unknown, string, string]
>();
jest.mock('./util/discordUtil', () => ({
    fetchChannel: (client: unknown, channelId: string) =>
        mockFetchChannel(client, channelId),
    fetchGuildMember: (client: unknown, guildId: string, userId: string) =>
        mockFetchGuildMember(client, guildId, userId),
}));

const mockUpdateAudioCount = jest.fn<Promise<void>, [string, string]>(
    () => Promise.resolve(),
);
jest.mock('./sql/tables/audio-count', () => ({
    updateAudioCount: (userId: string, audioFile: string) =>
        mockUpdateAudioCount(userId, audioFile),
}));

const mockIsDatabaseAvailable = jest.fn(() => true);
jest.mock('./sql/database-availability', () => ({
    isDatabaseAvailable: () => mockIsDatabaseAvailable(),
}));

const mockReward = jest.fn<Promise<void> | void, [string]>();
jest.mock('./cooldown', () => ({
    RewardCooldown: jest.fn().mockImplementation(() => ({
        reward: (userId: string) => mockReward(userId),
    })),
}));

jest.mock('./util/audioFileMap', () => ({
    __esModule: true,
    default: { bajBaj: 'baj_baj' },
}));

import {
    disconnectVoice,
    isInGuildVoice,
    joinVoiceCall,
    joinVoicePlayAudio,
} from './voice';

function setupGuild(guildId = 'guild-1', userId = 'user-1') {
    const player = createMockVoicePlayer();
    const connection = createMockVoiceConnection();
    mockCreateAudioPlayer.mockReturnValue(player);
    mockJoinVoiceChannel.mockReturnValue(connection);

    const MemberConstructor = GuildMember as unknown as new () => MockMemberShape;
    const input = createMockVoiceInput(MemberConstructor, guildId, userId);

    const joined = joinVoicePlayAudio(input as never, 'test_audio');
    return { player, connection, input, joined };
}

async function resolveTranscription(
    connection: MockVoiceConnection,
    userId: string,
    text: string,
): Promise<void> {
    mockListen.mockResolvedValueOnce({ transcript: { text } });
    connection.receiver.speaking.emit('start', userId);
    await Promise.resolve();
    await Promise.resolve();
}

beforeEach(() => {
    jest.useFakeTimers();
    jest.runOnlyPendingTimers();
    jest.clearAllMocks();
    mockListen.mockReset();
    mockTranscriberInstance.enabled = true;
    mockTranscriberInstance.disabledMessage = undefined;
    mockGetAudioResponse.mockReset();
    mockGetAudioResponse.mockReturnValue('');
    mockIsDatabaseAvailable.mockReturnValue(true);
    process.env.WITAI_KEY = 'test-key';
});

afterEach(() => {
    disconnectVoice('guild-1');
    disconnectVoice('guild-2');
    jest.advanceTimersByTime(100);
    jest.clearAllTimers();
    jest.useRealTimers();
});

test('constructs the transcriber with the configured Wit.ai key', () => {
    jest.isolateModules(() => {
        require('./voice');
    });
    expect(mockTranscriber).toHaveBeenCalledWith('test-key');
});

test('joinVoicePlayAudio rejects missing files and non-voice members', () => {
    mockExistsSync.mockReturnValueOnce(false);

    expect(joinVoicePlayAudio({} as never, 'missing')).toBe(false);

    mockExistsSync.mockReturnValueOnce(true);
    expect(joinVoicePlayAudio({ member: {} } as never, 'test_audio')).toBe(false);
});

test('joins a guild voice channel and tracks the connection', () => {
    const { joined } = setupGuild();

    expect(joined).toBe(true);
    expect(isInGuildVoice('guild-1')).toBe(true);
    expect(mockJoinVoiceChannel).toHaveBeenCalledWith({
        channelId: 'channel-1',
        guildId: 'guild-1',
        adapterCreator: 'adapter',
        selfDeaf: false,
    });
});

test('joins a voice channel without playing an audio clip', () => {
    const { input } = setupGuild();
    mockJoinVoiceChannel.mockClear();
    mockCreateAudioResource.mockClear();

    expect(joinVoiceCall(input as never)).toBe('joined');

    expect(mockJoinVoiceChannel).toHaveBeenCalledWith({
        channelId: 'channel-1',
        guildId: 'guild-1',
        adapterCreator: 'adapter',
        selfDeaf: false,
    });
    expect(mockCreateAudioResource).not.toHaveBeenCalled();
});

test('joins voice without enabling transcription when Wit.ai is disabled', () => {
    mockTranscriberInstance.enabled = false;
    const { connection, joined } = setupGuild();

    expect(joined).toBe(true);
    expect(isInGuildVoice('guild-1')).toBe(true);
    expect(connection.receiver.speaking.listenerCount('start')).toBe(0);
    expect(mockListen).not.toHaveBeenCalled();
});

test('does not join when the user is not in a voice channel', () => {
    const { input } = setupGuild();
    input.member.voice.channel = null;
    mockJoinVoiceChannel.mockClear();

    expect(joinVoiceCall(input as never)).toBe('no-channel');
    expect(mockJoinVoiceChannel).not.toHaveBeenCalled();
});

test('does not join when the user voice channel is not joinable', () => {
    const { input } = setupGuild();
    input.member.voice.channel = { id: 'channel-1', joinable: false };
    mockJoinVoiceChannel.mockClear();

    expect(joinVoiceCall(input as never)).toBe('not-joinable');
    expect(mockJoinVoiceChannel).not.toHaveBeenCalled();
});

test('passes the voice receiver, user id, and Discord user to the transcriber', async () => {
    const { connection, input } = setupGuild('guild-1', 'user-1');

    await resolveTranscription(connection, 'user-1', 'hello');

    expect(mockListen).toHaveBeenCalledWith(
        connection.receiver,
        'user-1',
        input.client.users.cache.get('user-1'),
    );
});

test('handles Wit.ai rate limits without reporting them as unexpected errors', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { connection } = setupGuild();
    mockListen.mockRejectedValueOnce(new mockWitRateLimitError());

    connection.receiver.speaking.emit('start', 'user-1');
    await Promise.resolve();
    await Promise.resolve();

    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
});

test('ignores bot users and unknown users', () => {
    const { connection } = setupGuild();
    connection.receiver.speaking.emit('start', 'unknown');

    const botInput = setupGuild('guild-2', 'bot-user');
    botInput.input.client.users.cache.set('bot-user', createMockDiscordUser('bot-user', 'Bot', true));
    botInput.connection.receiver.speaking.emit('start', 'bot-user');

    expect(mockListen).not.toHaveBeenCalled();
});

test('deduplicates speech starts from the same user for 100 ms', async () => {
    const { connection } = setupGuild();
    mockListen.mockResolvedValue({ transcript: { text: 'hello' } });

    connection.receiver.speaking.emit('start', 'user-1');
    connection.receiver.speaking.emit('start', 'user-1');

    await Promise.resolve();
    await Promise.resolve();
    expect(mockListen).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(100);
    connection.receiver.speaking.emit('start', 'user-1');
    await Promise.resolve();
    await Promise.resolve();
    expect(mockListen).toHaveBeenCalledTimes(2);
});

test('ignores transcripts with no text', async () => {
    const { connection } = setupGuild();
    mockGetAudioResponse.mockReturnValue('should_not_play');

    await resolveTranscription(connection, 'user-1', '');

    expect(mockGetAudioResponse).not.toHaveBeenCalled();
});

test('stops audio for stop and shut up commands', async () => {
    const { connection, player } = setupGuild();

    await resolveTranscription(connection, 'user-1', 'Bot, stop');

    expect(player.stop).toHaveBeenCalledTimes(1);
    expect(mockGetAudioResponse).not.toHaveBeenCalled();
});

test('disconnects the speaking user for kick me commands', async () => {
    const setChannel = jest.fn().mockResolvedValue(undefined);
    mockFetchGuildMember.mockResolvedValue({
        voice: { setChannel },
    });
    const { connection } = setupGuild();

    await resolveTranscription(connection, 'user-1', 'bot kick me');

    expect(mockFetchGuildMember).toHaveBeenCalledWith(
        expect.anything(),
        'guild-1',
        'user-1',
    );
    expect(setChannel).toHaveBeenCalledWith(null);
});

test('plays the farewell and disconnects for leave commands', async () => {
    const { connection, player } = setupGuild();

    await resolveTranscription(connection, 'user-1', 'bot, disconnect');

    expect(player.stop).toHaveBeenCalledTimes(1);
    expect(mockCreateAudioResource).toHaveBeenCalled();
    expect(player.play).toHaveBeenCalled();

    player.emit('idle');
    expect(isInGuildVoice('guild-1')).toBe(false);
});

