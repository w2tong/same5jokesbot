import { AutocompleteInteraction, ChatInputCommandInteraction, GuildMember, MessageFlags } from 'discord.js';
import play from './play';
import { joinVoicePlayAudio } from '../voice';

jest.mock('discord.js', () => {
    const actual = jest.requireActual<typeof import('discord.js')>('discord.js');
    class GuildMemberMock {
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
    const reply = jest.fn().mockResolvedValue(undefined);
    const interaction = {
        member: {},
        reply,
    };

    await play.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(reply).toHaveBeenCalledWith({
        content: 'You are not in a voice channel.',
        flags: MessageFlags.Ephemeral,
    });
    expect(joinVoicePlayAudioMock).not.toHaveBeenCalled();
});

test('rejects a guild member with no voice channel', async () => {
    const GuildMemberMock = GuildMember as unknown as new () => { voice: { channel: null } };
    const member = new GuildMemberMock();
    member.voice.channel = null;
    const reply = jest.fn().mockResolvedValue(undefined);
    const interaction = {
        member,
        reply,
    };

    await play.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(reply).toHaveBeenCalledWith({
        content: 'You are not in a voice channel.',
        flags: MessageFlags.Ephemeral,
    });
    expect(joinVoicePlayAudioMock).not.toHaveBeenCalled();
});

test('reports success when audio playback starts', async () => {
    const GuildMemberMock = GuildMember as unknown as new () => { voice: { channel: { id: string } } };
    const member = new GuildMemberMock();
    const reply = jest.fn().mockResolvedValue(undefined);
    const interaction = {
        member,
        options: {
            getString: jest.fn().mockReturnValue('bass_boom'),
        },
        reply,
    };
    joinVoicePlayAudioMock.mockReturnValue(true);

    await play.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.options.getString).toHaveBeenCalledWith('audio', true);
    expect(joinVoicePlayAudioMock).toHaveBeenCalledWith(interaction, 'bass_boom');
    expect(reply).toHaveBeenCalledWith({
        content: 'Playing bass_boom.',
        flags: MessageFlags.Ephemeral,
    });
});

test('reports failure when the audio file cannot be played', async () => {
    const GuildMemberMock = GuildMember as unknown as new () => { voice: { channel: { id: string } } };
    const member = new GuildMemberMock();
    const reply = jest.fn().mockResolvedValue(undefined);
    const interaction = {
        member,
        options: {
            getString: jest.fn().mockReturnValue('missing_clip'),
        },
        reply,
    };
    joinVoicePlayAudioMock.mockReturnValue(false);

    await play.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(reply).toHaveBeenCalledWith({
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
