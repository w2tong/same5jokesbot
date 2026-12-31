import { ChannelType, ChatInputCommandInteraction, Client, GuildMember, Message, TextChannel, VoiceState, bold, time } from 'discord.js';
import { AudioPlayer, AudioPlayerStatus, createAudioPlayer, createAudioResource, DiscordGatewayAdapterCreator, entersState, getVoiceConnection, joinVoiceChannel, VoiceConnection, VoiceConnectionStatus } from '@discordjs/voice';
import { join } from 'node:path';
import getAudioResponse from './regex-responses/audio';
import { fetchChannel, fetchGuildMember } from './util/discordUtil';
import Transcriber, { WitRateLimitError } from './util/transcriber';
import { updateAudioCount } from './sql/tables/audio-count';
import { isDatabaseAvailable } from './sql/database-availability';
import { RewardCooldown } from './cooldown';
import { timeInMS } from './util/util';
import audioFileMap from './util/audioFileMap';
import { existsSync } from 'node:fs';

interface GuildConnection {
    connection: VoiceConnection;
    player: AudioPlayer;
    timeoutId: NodeJS.Timeout | undefined;
}
interface voiceConnection {
    channelId: string;
    guildId: string;
    adapterCreator: DiscordGatewayAdapterCreator;
}
interface transcriberData {
    transcript: {
        text?: string;
    };
}

const transcriber = new Transcriber(process.env.WITAI_KEY);
let transcriptionDisabledWarningLogged = false;
function warnIfTranscriptionDisabled() {
    if (transcriber.enabled || transcriptionDisabledWarningLogged) return;
    transcriptionDisabledWarningLogged = true;
    console.warn(`Voice transcription disabled: ${transcriber.disabledMessage ?? 'Wit.ai is unavailable.'}`);
}
warnIfTranscriptionDisabled();
const timeout = 900_000; // Timeout in milliseconds 
const guildConnections: { [key: string]: GuildConnection; } = {};
const speakingTimeout = 100;
const userSpeakingTimeout = new Set();
const audioRewardCooldown = new RewardCooldown(60 * timeInMS.second, 100);

// Get voice log channel
let voiceLogChannel: TextChannel;
async function initVoiceLogChannel(client: Client) {
    if (process.env.VOICE_LOG_CHANNEL_ID) {
        const channel = await fetchChannel(client, process.env.VOICE_LOG_CHANNEL_ID);
        if (channel?.type === ChannelType.GuildText) {
            voiceLogChannel = channel;
        }
    }
}

function disconnectVoice(guildId: string) {
    if (!guildConnections[guildId]) return;
    guildConnections[guildId].connection.destroy();
    guildConnections[guildId].player.stop();
    clearTimeout(guildConnections[guildId].timeoutId);
    delete guildConnections[guildId];
}

async function disconnectUser(client: Client, guildId: string, userId: string) {
    try {
        const user = await fetchGuildMember(client, guildId, userId);
        await user.voice.setChannel(null);
    }
    catch (error) {
        console.error(error);
    }
}

function isInGuildVoice(guildId: string) {
    if (guildConnections[guildId]) return true;
    return false;
}

// Creates AudioPlayer and add event listeners
function createPlayer(guildId: string): AudioPlayer {
    const player = createAudioPlayer();
    // Reset timeout when audio playing
    player.on(AudioPlayerStatus.Playing, (): void => {
        if (guildConnections[guildId] && guildConnections[guildId].timeoutId) {
            clearTimeout(guildConnections[guildId].timeoutId);
            guildConnections[guildId].timeoutId = undefined;
        }
    });
    // Start timeout timer when idle
    player.on(AudioPlayerStatus.Idle, (): void => {
        guildConnections[guildId].timeoutId = setTimeout(() => {
            disconnectVoice(guildId);
        }, timeout);
    });

    return player;
}

function joinVoicePlayAudio(input: ChatInputCommandInteraction | Message | VoiceState, audio: string): boolean {
    const audioPath = join(__dirname, `../audio/${audio}.mp3`);
    if (!existsSync(audioPath)) return false;

    const details = getVoiceJoinDetails(input);
    if (!details) return false;
    joinVoice(details.connection, details.client);
    playAudioFile(audio, details.userId, details.connection.guildId);
    return true;
}

type JoinVoiceCallResult = 'joined' | 'no-channel' | 'not-joinable';

function joinVoiceCall(input: ChatInputCommandInteraction): JoinVoiceCallResult {
    const details = getVoiceJoinDetails(input);
    if (!details) return 'no-channel';
    if (!details.joinable) return 'not-joinable';
    joinVoice(details.connection, details.client);
    return 'joined';
}

function getVoiceJoinDetails(input: ChatInputCommandInteraction | Message | VoiceState) {
    if (!(input.member instanceof GuildMember) || !input.guild || !input.member.voice.channel) {
        return undefined;
    }

    return {
        connection: {
            channelId: input.member.voice.channel.id,
            guildId: input.guild.id,
            adapterCreator: input.guild.voiceAdapterCreator,
        },
        client: input.client,
        userId: input.member.id,
        joinable: input.member.voice.channel.joinable,
    };
}

function playAudioFile(audioFile: string, userId: string, guildId: string) {
    if (!audioFile) return;
    if (!guildConnections[guildId]) return;
    const player = guildConnections[guildId].player;
    if (!player) return;
    const resource = createAudioResource(join(__dirname, `../audio/${audioFile}.mp3`));
    if (isDatabaseAvailable()) {
        void updateAudioCount(userId, audioFile).catch((error: unknown) => console.error(error));
    }
    player.play(resource);
}

// Creates VoiceConnection and add event listeners
let isRateLimited = false;
let rateLimitedMessage: Message | null = null;
function joinVoice(voiceConnection: voiceConnection, client: Client) {
    const guildId = voiceConnection.guildId;

    // Only update connection if connection to guild already exists
    if (getVoiceConnection(guildId) && guildConnections[guildId]) {
        const connection = joinVoiceChannel({ ...voiceConnection, selfDeaf: false });
        guildConnections[guildId].connection = connection;
        return;
    }

    // Add connection, player and event listeners if new connection
    const connection = joinVoiceChannel({ ...voiceConnection, selfDeaf: false });
    const player = createPlayer(guildId);
    connection.subscribe(player);

    guildConnections[guildId] = {
        connection,
        player,
        timeoutId: undefined
    };

    // Add event listener on receiving voice input
    if (transcriber.enabled) connection.receiver.speaking.on('start', (userId) => {
        if (!transcriber.enabled) return;

        // Add timeout to prevent multiple voice activations from same user
        if (userSpeakingTimeout.has(userId)) return;
        userSpeakingTimeout.add(userId);
        setTimeout(() => {
            userSpeakingTimeout.delete(userId);
        }, speakingTimeout);

        // Get user
        const user = client.users.cache.get(userId);
        // Return if user not found
        if (!user) return;
        // Return if speaker is a bot
        if (user.bot) return;

        transcriber.listen(connection.receiver, userId, user).then((data: transcriberData) => {
            isRateLimited = false;
            if (rateLimitedMessage) {
                rateLimitedMessage.delete().catch(console.error);
                rateLimitedMessage = null;
            }
            if (!data.transcript.text) return;
            const text = data.transcript.text.toLowerCase();
            const username = user.username;

            // Log voice messages to console and discord channel
            const voiceTextLog = `${time(new Date(), 'T')} ${bold(username)}: ${text}`;
            if (voiceLogChannel) voiceLogChannel.send(voiceTextLog).catch(console.error);

            // Stop audio voice command
            if (/bot,? (stop|shut up)/.test(text)) {
                player.stop();
                return;
            }

            if (/bot,? kick me/.test(text)) {
                void disconnectUser(client, guildId, userId);
                return;
            }

            if (/bot,? (leave|dc|disconnect|get out|disperse)/.test(text)) {
                player.stop();
                playAudioFile(audioFileMap.bajBaj, userId, guildId);

                const listener = () => {
                    disconnectVoice(guildId);
                    player.off(AudioPlayerStatus.Idle, listener);
                };
                player.once(AudioPlayerStatus.Idle, listener);
                return;
            }

            // Return if audio is already playing
            if (player.state.status === AudioPlayerStatus.Playing) return;

            // Play any audio where text matches regex
            const audio = getAudioResponse(text);
            if (audio) {
                playAudioFile(audio, userId, guildId);
                void audioRewardCooldown.reward(userId);
            }
        }).catch((error: unknown) => {
            if (!transcriber.enabled) {
                warnIfTranscriptionDisabled();
                return;
            }
            if (!(error instanceof WitRateLimitError)) {
                console.error(error);
                return;
            }
            if (isRateLimited === false) {
                isRateLimited = true;
                if (voiceLogChannel) {
                    voiceLogChannel.send(`${time(new Date(), 'T')} Rate limited. Try again in 1 minute.`)
                        .then((message) => { rateLimitedMessage = message; }).catch(console.error);
                }
            }
        });
    });

    // Remove listeners on disconnect
    connection.on(VoiceConnectionStatus.Disconnected, () => {
        void (async () => {
            try {
                await Promise.race([
                    entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
                    entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
                ]);
                // Seems to be reconnecting to a new channel - ignore disconnect
            } catch (e) {
                // Seems to be a real disconnect which SHOULDN'T be recovered from
                disconnectVoice(guildId);
            }
        })();
    });
}

export { initVoiceLogChannel, disconnectVoice, isInGuildVoice, joinVoiceCall, joinVoicePlayAudio, JoinVoiceCallResult };