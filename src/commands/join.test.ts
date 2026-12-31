import { ChatInputCommandInteraction, MessageFlags } from 'discord.js';
import { createMockChatInputInteraction } from '../tests/mockDiscord';
import { joinVoiceCall } from '../voice';
import join from './join';

jest.mock('../voice', () => ({
    joinVoiceCall: jest.fn(),
}));

const joinVoiceCallMock = joinVoiceCall as jest.MockedFunction<typeof joinVoiceCall>;

beforeEach(() => {
    jest.clearAllMocks();
});

test('registers the join slash command', () => {
    expect(join.commandBuilder.toJSON()).toEqual(expect.objectContaining({
        name: 'join',
        description: 'Joins your current voice channel.',
    }));
});

test('confirms that the bot joined the user voice channel', async () => {
    const interaction = createMockChatInputInteraction();
    joinVoiceCallMock.mockReturnValue('joined');

    await join.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(joinVoiceCallMock).toHaveBeenCalledWith(interaction);
    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'Joined your voice channel.',
        flags: MessageFlags.Ephemeral,
    });
});

test('asks the user to join a voice channel when no channel is available', async () => {
    const interaction = createMockChatInputInteraction();
    joinVoiceCallMock.mockReturnValue('no-channel');

    await join.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'You must join a voice channel before using this command.',
        flags: MessageFlags.Ephemeral,
    });
});

test('returns an error when the bot cannot join the user voice channel', async () => {
    const interaction = createMockChatInputInteraction();
    joinVoiceCallMock.mockReturnValue('not-joinable');

    await join.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'I can\'t join your current voice channel. Make sure it isn\'t full and that I have permission to connect.',
        flags: MessageFlags.Ephemeral,
    });
});
