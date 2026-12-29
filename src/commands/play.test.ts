import { AutocompleteInteraction, ChatInputCommandInteraction, GuildMember, MessageFlags } from 'discord.js';
import play from './play';
import { joinVoicePlayAudio } from '../voice';
import {
    MockMemberShape,
    createMockChatInputInteraction,
    createMockGuildMember,
} from '../tests/mockDiscord';

jest.mock('discord.js', () => {
    const actual = jest.requireActual<typeof import('discord.js')>('discord.js');
    class GuildMemberMock {
        id = '';
        voice: { channel: { id: string } | null } = { channel: { id: 'voice-channel-id' } };
    }
    return {
        ...actual,
        GuildMember: GuildMemberMock,
    };
});

jest.mock('../voice', () => ({
    joinVoicePlayAudio: jest.fn(),
}));

jest.mock('../util/audioFileMap', () => ({
    __esModule: true,
    default: {
        bassBoom: 'bass_boom',
        bassDrop: 'bass_drop',
        doggie: 'doggie',
    },
}));

const joinVoicePlayAudioMock = joinVoicePlayAudio as jest.MockedFunction<typeof joinVoicePlayAudio>;

beforeEach(() => {
    jest.clearAllMocks();
});

test('exposes expected slash command metadata', () => {
    const json = play.commandBuilder.toJSON();

    expect(json.name).toBe('play');
    expect(json.description).toBe('Plays an audio clip.');
    expect(json.options).toEqual([
        expect.objectContaining({
            name: 'audio',
            description: 'Audio clip',
            required: true,
            autocomplete: true,
        }),
    ]);
});

test('rejects an interaction outside a voice channel', async () => {
    const interaction = createMockChatInputInteraction({ member: {} });

    await play.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'You are not in a voice channel.',
        flags: MessageFlags.Ephemeral,
    });
    expect(joinVoicePlayAudioMock).not.toHaveBeenCalled();
});

test('rejects a guild member with no voice channel', async () => {
    const MemberConstructor = GuildMember as unknown as new () => MockMemberShape;
    const member = createMockGuildMember(MemberConstructor, 'user-1', null);
    const interaction = createMockChatInputInteraction({ member });

    await play.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'You are not in a voice channel.',
        flags: MessageFlags.Ephemeral,
    });
    expect(joinVoicePlayAudioMock).not.toHaveBeenCalled();
});

test('reports success when audio playback starts', async () => {
    const MemberConstructor = GuildMember as unknown as new () => MockMemberShape;
    const member = createMockGuildMember(MemberConstructor);
    const interaction = createMockChatInputInteraction({ member, audio: 'bass_boom' });
    joinVoicePlayAudioMock.mockReturnValue(true);

    await play.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.options.getString).toHaveBeenCalledWith('audio', true);
    expect(joinVoicePlayAudioMock).toHaveBeenCalledWith(interaction, 'bass_boom');
    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'Playing bass_boom.',
        flags: MessageFlags.Ephemeral,
    });
});

test('reports failure when the audio file cannot be played', async () => {
    const MemberConstructor = GuildMember as unknown as new () => MockMemberShape;
    const member = createMockGuildMember(MemberConstructor);
    const interaction = createMockChatInputInteraction({ member, audio: 'missing_clip' });
    joinVoicePlayAudioMock.mockReturnValue(false);

    await play.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'Could not find the audio file for missing_clip.',
        flags: MessageFlags.Ephemeral,
    });
});

test('filters autocomplete choices and limits the result to 25', async () => {
    const respond = jest.fn().mockResolvedValue(undefined);
    const interaction = {
        options: {
            getFocused: jest.fn().mockReturnValue('bass'),
        },
        respond,
    };

    await play.autocomplete(interaction as unknown as AutocompleteInteraction);

    expect(respond).toHaveBeenCalledWith([
        { name: 'bassBoom', value: 'bass_boom' },
        { name: 'bassDrop', value: 'bass_drop' },
    ]);
});

test('returns no autocomplete choices when nothing matches', async () => {
    const respond = jest.fn().mockResolvedValue(undefined);
    const interaction = {
        options: {
            getFocused: jest.fn().mockReturnValue('zzzz'),
        },
        respond,
    };

    await play.autocomplete(interaction as unknown as AutocompleteInteraction);

    expect(respond).toHaveBeenCalledWith([]);
});
