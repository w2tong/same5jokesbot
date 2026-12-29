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
    joinVoiceCallMock.mockReturnValue(true);

    await join.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(joinVoiceCallMock).toHaveBeenCalledWith(interaction);
    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'Joined your voice channel.',
        flags: MessageFlags.Ephemeral,
    });
});

test('asks the user to join a voice channel when no channel is available', async () => {
    const interaction = createMockChatInputInteraction();
    joinVoiceCallMock.mockReturnValue(false);

    await join.execute(interaction as unknown as ChatInputCommandInteraction);

    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'You must join a voice channel before using this command.',
        flags: MessageFlags.Ephemeral,
    });
});
