import { Interaction, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { commandAutocomplete, commandExecute } from '../commands/commands';
import {
    isDatabaseAvailable,
    markDatabaseAvailable,
    markDatabaseUnavailable,
} from '../sql/database-availability';
import interactionCreate from './interactionCreate';

jest.mock('../commands/commands', () => ({
    commandExecute: {
        disperse: jest.fn(),
        'death-roll': jest.fn(),
        roll: jest.fn(),
        tax: jest.fn(),
    },
    commandAutocomplete: {
        'set-user-intro': jest.fn(),
    },
}));

const dbCommand = commandExecute.disperse as jest.MockedFunction<typeof commandExecute.disperse>;
const localCommand = commandExecute.roll as jest.MockedFunction<typeof commandExecute.roll>;
const taxCommand = commandExecute.tax as jest.MockedFunction<typeof commandExecute.tax>;
const deathRollCommand = commandExecute['death-roll'] as jest.MockedFunction<typeof commandExecute['death-roll']>;
const introAutocomplete = commandAutocomplete['set-user-intro'] as jest.MockedFunction<typeof commandAutocomplete['set-user-intro']>;

beforeEach(() => {
    jest.clearAllMocks();
    markDatabaseAvailable();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
});

function chatInputInteraction(
    commandName: string,
    options: {
        deferred?: boolean;
        replied?: boolean;
        inGuild?: boolean;
        isThread?: boolean;
        permissions?: bigint[];
    } = {},
) {
    const permissions = new Set(options.permissions ?? [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
    ]);
    return {
        commandName,
        deferred: options.deferred ?? false,
        replied: options.replied ?? false,
        inGuild: () => options.inGuild ?? true,
        appPermissions: {
            has: jest.fn((permission: bigint) => permissions.has(permission)),
        },
        channel: {
            isThread: () => options.isThread ?? false,
        },
        isChatInputCommand: () => true,
        isAutocomplete: () => false,
        reply: jest.fn().mockResolvedValue(undefined),
        editReply: jest.fn().mockResolvedValue(undefined),
        followUp: jest.fn().mockResolvedValue(undefined),
    };
}

test('replies clearly and skips database commands when database is unavailable', async () => {
    markDatabaseUnavailable();
    const interaction = chatInputInteraction('disperse');

    await interactionCreate(interaction as unknown as Interaction);

    expect(dbCommand).not.toHaveBeenCalled();
    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'The database is currently unavailable.',
        flags: MessageFlags.Ephemeral,
    });
});

test('allows database-independent commands while database is unavailable', async () => {
    markDatabaseUnavailable();
    const interaction = chatInputInteraction('roll');

    await interactionCreate(interaction as unknown as Interaction);

    expect(localCommand).toHaveBeenCalledWith(interaction);
    expect(interaction.reply).not.toHaveBeenCalled();
});

test('allows static tax information while the database is unavailable', async () => {
    markDatabaseUnavailable();
    const interaction = {
        ...chatInputInteraction('tax'),
        options: { getSubcommand: () => 'info' },
    };

    await interactionCreate(interaction as unknown as Interaction);

    expect(taxCommand).toHaveBeenCalledWith(interaction);
    expect(interaction.reply).not.toHaveBeenCalled();
});

test('rejects death rolls when the bot cannot send messages in the channel', async () => {
    const interaction = chatInputInteraction('death-roll', {
        permissions: [PermissionFlagsBits.ViewChannel],
    });

    await interactionCreate(interaction as unknown as Interaction);

    expect(deathRollCommand).not.toHaveBeenCalled();
    expect(interaction.reply).toHaveBeenCalledWith({
        content: 'I cannot run commands in this channel because I need View Channel and Send Messages permissions. In threads, I also need Send Messages in Threads.',
        flags: MessageFlags.Ephemeral,
    });
});

test('allows commands that do not require bot channel access', async () => {
    const interaction = chatInputInteraction('roll', {
        permissions: [],
    });

    await interactionCreate(interaction as unknown as Interaction);

    expect(localCommand).toHaveBeenCalledWith(interaction);
});

test('requires thread send permission for death rolls invoked in threads', async () => {
    const interaction = chatInputInteraction('death-roll', {
        isThread: true,
        permissions: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessagesInThreads,
        ],
    });

    await interactionCreate(interaction as unknown as Interaction);

    expect(deathRollCommand).toHaveBeenCalledWith(interaction);
});

test('marks the database unavailable and edits a deferred reply after a connection failure', async () => {
    dbCommand.mockRejectedValue(new Error('NJS-047: pool does not exist'));
    const interaction = chatInputInteraction('disperse', { deferred: true });

    await interactionCreate(interaction as unknown as Interaction);

    expect(isDatabaseAvailable()).toBe(false);
    expect(interaction.editReply).toHaveBeenCalledWith(
        'The database is currently unavailable.',
    );
});

test('keeps local autocomplete available when the database is offline', async () => {
    markDatabaseUnavailable();
    const interaction = {
        commandName: 'set-user-intro',
        isChatInputCommand: () => false,
        isAutocomplete: () => true,
        respond: jest.fn().mockResolvedValue(undefined),
    };
    introAutocomplete.mockResolvedValue(undefined);

    await interactionCreate(interaction as unknown as Interaction);

    expect(introAutocomplete).toHaveBeenCalledWith(interaction);
    expect(interaction.respond).not.toHaveBeenCalled();
});
