import { Routes } from 'discord.js';

const mockPut = jest.fn<Promise<unknown>, [string, {body: unknown[]}]>();
jest.mock('discord.js', () => {
    const actual = jest.requireActual<typeof import('discord.js')>('discord.js');
    return {
        ...actual,
        REST: jest.fn().mockImplementation(() => ({
            setToken: jest.fn().mockReturnThis(),
            put: mockPut,
        })),
    };
});

import registerCommands from './registerCommands';

const originalToken = process.env.BOT_TOKEN;
const originalClientId = process.env.CLIENT_ID;

beforeEach(() => {
    jest.clearAllMocks();
    mockPut.mockResolvedValue([]);
    process.env.BOT_TOKEN = 'test-token';
    process.env.CLIENT_ID = 'test-client-id';
});

afterEach(() => {
    if (originalToken === undefined) Reflect.deleteProperty(process.env, 'BOT_TOKEN');
    else process.env.BOT_TOKEN = originalToken;
    if (originalClientId === undefined) Reflect.deleteProperty(process.env, 'CLIENT_ID');
    else process.env.CLIENT_ID = originalClientId;
});

test('registers commands globally exactly once', async () => {
    await registerCommands();

    expect(mockPut).toHaveBeenCalledTimes(1);
    const [route, options] = mockPut.mock.calls[0];
    expect(route).toBe(Routes.applicationCommands('test-client-id'));
    expect(options.body).toEqual(expect.arrayContaining([
        expect.objectContaining({name: 'join'}),
    ]));
});

test('reports missing registration credentials instead of silently skipping', async () => {
    Reflect.deleteProperty(process.env, 'BOT_TOKEN');

    await expect(registerCommands()).rejects.toThrow(
        'BOT_TOKEN and CLIENT_ID must be set to register application commands.',
    );
    expect(mockPut).not.toHaveBeenCalled();
});
