import {
    Client,
    Guild,
    GuildChannel,
    TextChannel,
    User,
    GuildMember,
    Message,
    VoiceChannel,
    ChannelType,
    GuildEmoji,
    PermissionFlagsBits,
} from 'discord.js';
import { EventEmitter } from 'node:events';

interface MockVoicePlayer extends EventEmitter {
    state: { status: 'idle' | 'playing'; };
    play: jest.Mock;
    stop: jest.Mock;
    off: jest.Mock;
    once: jest.Mock;
}

interface MockVoiceConnection extends EventEmitter {
    receiver: {
        speaking: EventEmitter;
    };
    subscribe: jest.Mock;
    destroy: jest.Mock;
}

interface MockVoiceChannelShape {
    id: string;
    type: ChannelType;
    guild: { afkChannelId: string | null; };
    members: {
        size: number;
        has: (id: string) => boolean;
        values: () => IterableIterator<string>;
    };
}

interface MockVoiceStateOptions {
    guildId?: string;
    afkChannelId?: string | null;
    oldChannelId?: string | null;
    newChannelId?: string | null;
    oldChannel?: MockVoiceChannelShape;
    newChannel?: MockVoiceChannelShape;
    userId?: string;
    isBot?: boolean;
    fatRoleId?: string;
}

interface MockMemberShape {
    id: string;
    voice: { channel: { id: string; joinable: boolean; } | null; };
}

interface MockUserShape {
    id: string;
    bot: boolean;
    username: string;
    displayAvatarURL: () => string;
}

function createMockGuildMember<T extends MockMemberShape>(
    MemberConstructor: new () => T,
    userId = 'user-1',
    channelId: string | null = 'channel-1',
): T {
    const member = new MemberConstructor();
    Object.assign(member, {
        id: userId,
        voice: { channel: channelId ? { id: channelId, joinable: true } : null },
    });
    return member;
}

function createMockDiscordUser(
    userId = 'user-1',
    username = 'TestUser',
    bot = false,
    avatarUrl = 'https://example.com/avatar.png',
): MockUserShape {
    return {
        id: userId,
        username,
        bot,
        displayAvatarURL: () => avatarUrl,
    };
}

function createMockTextChannel(channelId = 'channel-1') {
    return {
        id: channelId,
        type: ChannelType.GuildText,
        isTextBased: () => true,
        send: jest.fn().mockResolvedValue(undefined),
    };
}

function createMockMessage(
    content: string,
    options: {
        author?: MockUserShape;
        channel?: ReturnType<typeof createMockTextChannel>;
        guildId?: string | null;
        member?: { id: string; } | null;
    } = {},
) {
    return {
        author: options.author ?? createMockDiscordUser(),
        channel: options.channel ?? createMockTextChannel(),
        content,
        guildId: options.guildId === undefined ? 'guild-1' : options.guildId,
        member: options.member ?? null,
        react: jest.fn().mockResolvedValue(undefined),
    };
}

function createMockDiscordClient(users: MockUserShape[] = [createMockDiscordUser()]) {
    return {
        users: {
            cache: new Map(users.map(user => [user.id, user])),
        },
    };
}

interface MockChatInputInteractionOptions {
    audio?: string | null;
    commandName?: string;
    deferred?: boolean;
    inGuild?: boolean;
    isThread?: boolean;
    member?: unknown;
    permissions?: bigint[];
    replied?: boolean;
    subcommand?: string;
}

function createMockChatInputInteraction(
    options: MockChatInputInteractionOptions = {},
) {
    const permissions = new Set(options.permissions ?? [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
    ]);

    return {
        commandName: options.commandName ?? '',
        deferred: options.deferred ?? false,
        replied: options.replied ?? false,
        member: options.member ?? {},
        inGuild: () => options.inGuild ?? true,
        appPermissions: {
            has: jest.fn((permission: bigint) => permissions.has(permission)),
        },
        channel: {
            isThread: () => options.isThread ?? false,
        },
        isChatInputCommand: () => true,
        isAutocomplete: () => false,
        options: {
            getString: jest.fn().mockReturnValue(options.audio ?? null),
            getSubcommand: jest.fn().mockReturnValue(options.subcommand ?? ''),
        },
        reply: jest.fn().mockResolvedValue(undefined),
        editReply: jest.fn().mockResolvedValue(undefined),
        followUp: jest.fn().mockResolvedValue(undefined),
    };
}

function createMockButtonInteraction(userId: string, customId = 'button') {
    return {
        customId,
        user: createMockDiscordUser(userId),
        reply: jest.fn().mockResolvedValue(undefined),
        update: jest.fn().mockResolvedValue(undefined),
    };
}

function createMockVoicePlayer(): MockVoicePlayer {
    const player = new EventEmitter() as MockVoicePlayer;
    player.state = { status: 'idle' };
    player.play = jest.fn(() => {
        player.state.status = 'playing';
    });
    player.stop = jest.fn(() => {
        player.state.status = 'idle';
    });
    return player;
}

function createMockVoiceConnection(): MockVoiceConnection {
    const connection = new EventEmitter() as MockVoiceConnection;
    connection.receiver = { speaking: new EventEmitter() };
    connection.subscribe = jest.fn();
    connection.destroy = jest.fn();
    return connection;
}

function createMockVoiceChannel(
    id: string,
    memberIds: string[] = [],
    afkChannelId: string | null = 'afk',
): MockVoiceChannelShape {
    return {
        id,
        type: ChannelType.GuildVoice,
        guild: { afkChannelId },
        members: {
            size: memberIds.length,
            has: (memberId: string) => memberIds.includes(memberId),
            values: () => memberIds.values(),
        },
    };
}

function createMockVoiceState(options: MockVoiceStateOptions = {}) {
    const guildId = options.guildId ?? 'guild-1';
    const afkChannelId = options.afkChannelId === undefined ? 'afk' : options.afkChannelId;
    const guild = {
        id: guildId,
        afkChannelId,
        channels: {
            cache: {
                forEach: (callback: (channel: unknown) => void) => {
                    if (options.oldChannel) callback(options.oldChannel);
                    if (options.newChannel && options.newChannel !== options.oldChannel) {
                        callback(options.newChannel);
                    }
                },
            },
        },
    };
    const member = {
        id: options.userId ?? 'user-1',
        user: { bot: options.isBot ?? false },
        roles: {
            cache: {
                some: (callback: (role: { id: string; }) => boolean) =>
                    callback({ id: options.fatRoleId ?? 'normal-role' }),
            },
        },
    };

    const oldState = {
        channelId: options.oldChannelId ?? null,
        channel: options.oldChannel,
        guild,
        member,
    };
    const newState = {
        channelId: options.newChannelId ?? null,
        channel: options.newChannel,
        guild,
        member,
    };
    return { oldState, newState };
}

function createMockVoiceInput(
    MemberConstructor: new () => MockMemberShape,
    guildId = 'guild-1',
    userId = 'user-1',
) {
    return {
        member: createMockGuildMember(MemberConstructor, userId),
        guild: {
            id: guildId,
            voiceAdapterCreator: 'adapter',
        },
        client: createMockDiscordClient([createMockDiscordUser(userId)]),
    };
}

export default class MockDiscord {
    private client!: Client;
    private guild!: Guild;
    private guildChannel!: GuildChannel;
    private textChannel!: TextChannel;
    private voiceChannel!: VoiceChannel;
    private user!: User;
    private guildMember!: GuildMember;
    public message!: Message;
    private guildEmoji!: GuildEmoji;

    constructor() {
        this.mockClient();
        this.mockGuild();
        this.mockGuildChannel();
        this.mockTextChannel();
        this.mockVoiceChannel();
        this.mockUser();
        this.mockGuildMember();
        this.mockMessage();
        this.mockGuildEmoji();

        this.client.guilds.cache.set(this.guild.id, this.guild);
        this.client.emojis.cache.set(this.guildEmoji.id, this.guildEmoji); // doesn't work
        this.guild.channels.cache.set(this.voiceChannel.id, this.voiceChannel);
        this.guildChannel.members.set(this.guildMember.id, this.guildMember); // doesn't work
    }

    public getClient(): Client {
        return this.client;
    }

    public getGuild(): Guild {
        return this.guild;
    }

    public getGuildChannel(): GuildChannel {
        return this.guildChannel;
    }

    public getTextChannel(): TextChannel {
        return this.textChannel;
    }

    public getVoiceChannel(): VoiceChannel {
        return this.voiceChannel;
    }

    public getUser(): User {
        return this.user;
    }

    public getGuildMember(): GuildMember {
        return this.guildMember;
    }

    public getMessage(): Message {
        return this.message;
    }

    private mockGuildEmoji(): void {
        this.guildEmoji = Reflect.construct(GuildEmoji, [
            this.guild,
            {
                id: 'emoji-id',
                name: 'emoji-name',
            }
        ]) as GuildEmoji;
    }

    private mockClient(): void {
        this.client = new Client({intents: []});
    }

    private mockGuild(): void {
        this.guild = Reflect.construct(Guild, [
            this.client,
            {
                unavailable: false,
                id: 'guild-id',
                name: 'mocked js guild',
                icon: 'mocked guild icon url',
                splash: 'mocked guild splash url',
                region: 'eu-west',
                member_count: 42,
                large: false,
                features: [],
                application_id: 'application-id',
                afkTimeout: 1000,
                afk_channel_id: 'afk-channel-id',
                system_channel_id: 'system-channel-id',
                embed_enabled: true,
                verification_level: 2,
                explicit_content_filter: 3,
                mfa_level: 8,
                joined_at: new Date('2018-01-01').getTime(),
                owner_id: 'owner-id',
                channels: [],
                roles: [],
                presences: [],
                voice_states: [],
                emojis: [],
            }
        ]) as Guild;
    }

    private mockGuildChannel(): void {
        this.guildChannel = Reflect.construct(GuildChannel, [
            this.guild,
            {
                id: 'channel-id',
                name: 'guild-channel',
                position: 1,
                parent_id: '123456789',
                permission_overwrites: [],
                users: []
            }
        ]) as GuildChannel;
    }

    private mockTextChannel(): void {
        this.textChannel = Reflect.construct(TextChannel, [
            this.guild, 
            {
                ...this.guildChannel,
                topic: 'topic',
                nsfw: false,
                last_message_id: '123456789',
                lastPinTimestamp: new Date('2019-01-01').getTime(),
                rate_limit_per_user: 0,
                type: ChannelType.GuildText
            }
        ]) as TextChannel;
    }

    private mockVoiceChannel(): void {
        this.voiceChannel = Reflect.construct(VoiceChannel, [
            this.guild, 
            {
                ...this.guildChannel,
                topic: 'topic',
                nsfw: false,
                last_message_id: '123456789',
                lastPinTimestamp: new Date('2019-01-01').getTime(),
                rate_limit_per_user: 0,
                type: ChannelType.GuildVoice
            }
        ]) as VoiceChannel;
    }

    private mockUser(): void {
        this.user = Reflect.construct(User, [
            this.client,
            {
                id: 'user-id',
                username: 'user username',
                discriminator: 'user#0000',
                avatar: 'user avatar url',
                bot: false,
            }
        ]) as User;
    }

    private mockGuildMember(): void {
        this.guildMember = Reflect.construct(GuildMember, [
            this.client,
            {
                deaf: false,
                mute: false,
                self_mute: false,
                self_deaf: false,
                session_id: 'session-id',
                channel_id: 'channel-id',
                nick: 'nick',
                joined_at: new Date('2020-01-01').getTime(),
                user: this.user,
                roles: [],
            },
            this.guild
        ]) as GuildMember;
    }

    private mockMessage(): void {
        this.message = Reflect.construct(Message, [
            this.client,
            {
                id: '123456789',
                type: 'DEFAULT',
                content: 'this is the message content',
                author: this.user,
                webhook_id: null,
                member: this.guildMember,
                pinned: false,
                tts: false,
                nonce: 'nonce',
                embeds: [],
                attachments: [],
                edited_timestamp: null,
                reactions: [],
                mentions: [],
                mention_roles: [],
                mention_everyone: [],
                hit: false,
            },
            this.textChannel
        ]) as Message;
    }
}

export {
    MockMemberShape,
    MockUserShape,
    MockVoiceConnection,
    MockVoicePlayer,
    MockVoiceChannelShape,
    MockVoiceStateOptions,
    createMockDiscordClient,
    createMockDiscordUser,
    createMockGuildMember,
    createMockChatInputInteraction,
    createMockButtonInteraction,
    createMockMessage,
    createMockTextChannel,
    createMockVoiceConnection,
    createMockVoiceInput,
    createMockVoiceChannel,
    createMockVoiceState,
    createMockVoicePlayer,
};