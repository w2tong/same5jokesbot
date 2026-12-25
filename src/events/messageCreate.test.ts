import { ChannelType, Message } from 'discord.js';
import getTextResponse from '../regex-responses/text';
import {
    isDatabaseAvailable,
    markDatabaseAvailable,
    markDatabaseUnavailable,
} from '../sql/database-availability';
import messageCreate from './messageCreate';

jest.mock('../regex-responses/text', () => ({
    __esModule: true,
    default: jest.fn(),
}));

const getTextResponseMock = getTextResponse as jest.MockedFunction<typeof getTextResponse>;

function createMessage(content: string) {
    const channel = {
        type: ChannelType.GuildText,
        send: jest.fn().mockResolvedValue(undefined),
    };
    return {
        author: { bot: false, id: 'user-id', username: 'username' },
        channel,
        content,
        guildId: 'guild-id',
        member: null,
        react: jest.fn().mockResolvedValue(undefined),
    } as unknown as Message & { channel: typeof channel };
}

beforeEach(() => {
    jest.clearAllMocks();
    markDatabaseAvailable();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
});

test('replies that database-backed text responses are unavailable when offline', async () => {
    markDatabaseUnavailable();
    const message = createMessage('gamers');

    await messageCreate(message);

    expect(getTextResponseMock).not.toHaveBeenCalled();
    expect(message.channel.send).toHaveBeenCalledWith({
        content: 'The database is currently unavailable, so this response cannot be used.',
        files: [],
    });
});

test('handles a database outage during a database-backed text response', async () => {
    getTextResponseMock.mockRejectedValue(new Error('NJS-047: pool does not exist'));
    const message = createMessage('gamers');

    await messageCreate(message);

    expect(isDatabaseAvailable()).toBe(false);
    expect(message.channel.send).toHaveBeenCalledWith({
        content: 'The database is currently unavailable, so this response cannot be used.',
        files: [],
    });
});
