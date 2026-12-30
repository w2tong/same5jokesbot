import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import { PassThrough, Readable } from 'node:stream';
import { EndBehaviorType } from '@discordjs/voice';
import type { User } from 'discord.js';
import ffmpegPath from 'ffmpeg-static';
import prism from 'prism-media';

type Transcript = Record<string, unknown> & {
    text?: string;
};

type TranscriberData = {
    transcript: Transcript;
    user: User;
};

const maxAudioBytes = 20 * 1024 * 1024;
const silenceDuration = 500;
const maxRecordingSeconds = 19;
// Decoded audio: 48 kHz, stereo, 16-bit
const maxDecodedBytes = maxRecordingSeconds * 48_000 * 2 * 2;
const requestTimeout = 10_000;

function normalizeAccessToken(accessToken: string | undefined): string | undefined {
    const token = accessToken?.trim().replace(/^Bearer\s+/i, '');
    return token || undefined;
}

class WitApiError extends Error {
    constructor(readonly status: number, details?: string) {
        const message = details?.trim().slice(0, 500);
        super(`Wit.ai speech request failed with status ${status}${message ? `: ${message}` : '.'}`);
        this.name = 'WitApiError';
    }
}

class WitRateLimitError extends WitApiError {
    constructor(details?: string) {
        super(429, details);
        this.name = 'WitRateLimitError';
    }
}

function encodeWav(pcm: Buffer): Buffer {
    if (pcm.length % 2 !== 0) {
        throw new Error('FFmpeg produced an incomplete PCM sample.');
    }

    const header = Buffer.alloc(44);
    header.write('RIFF', 0);
    header.writeUInt32LE(36 + pcm.length, 4);
    header.write('WAVE', 8);
    header.write('fmt ', 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(1, 22);
    header.writeUInt32LE(16_000, 24);
    header.writeUInt32LE(32_000, 28);
    header.writeUInt16LE(2, 32);
    header.writeUInt16LE(16, 34);
    header.write('data', 36);
    header.writeUInt32LE(pcm.length, 40);
    const wav = Buffer.allocUnsafe(header.length + pcm.length);
    for (let index = 0; index < header.length; index++) {
        wav[index] = header[index];
    }
    for (let index = 0; index < pcm.length; index++) {
        wav[header.length + index] = pcm[index];
    }
    return wav;
}

function readFfmpegOutput(child: ChildProcessWithoutNullStreams): Promise<Buffer> {
    return new Promise((resolve, reject) => {
        const chunks: Buffer[] = [];
        let length = 0;
        let exceededLimit = false;

        child.stdout.on('data', (chunk: Buffer | string) => {
            if (exceededLimit) return;
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            length += buffer.length;
            if (length > maxAudioBytes) {
                exceededLimit = true;
                child.kill();
                reject(new Error('Transcoded audio exceeds the maximum supported size.'));
                return;
            }
            chunks.push(buffer);
        });
        child.stdout.once('error', reject);
        child.once('error', reject);
        child.once('close', (code, signal) => {
            if (code !== 0) {
                reject(new Error(`FFmpeg exited unsuccessfully (code ${code}, signal ${signal}).`));
                return;
            }
            const output = Buffer.allocUnsafe(length);
            let offset = 0;
            for (const chunk of chunks) {
                for (let index = 0; index < chunk.length; index++) {
                    output[offset + index] = chunk[index];
                }
                offset += chunk.length;
            }
            resolve(output);
        });
    });
}

export type TranscriberReceiver = {
    subscribe: (
        userId: string,
        options: { end: { behavior: EndBehaviorType; duration: number; }; },
    ) => Readable;
};

async function convertToWav(receiver: TranscriberReceiver, userId: string): Promise<Buffer> {
    if (!ffmpegPath) {
        throw new Error('FFmpeg is unavailable on this platform.');
    }

    const opusStream = receiver.subscribe(userId, {
        end: {
            behavior: EndBehaviorType.AfterSilence,
            duration: silenceDuration,
        },
    });
    const decoder = new prism.opus.Decoder({
        frameSize: 960,
        channels: 2,
        rate: 48_000,
    });
    const ffmpeg = spawn(ffmpegPath, [
        '-f', 's16le',
        '-ar', '48000',
        '-ac', '2',
        '-i', 'pipe:0',
        '-f', 's16le',
        '-acodec', 'pcm_s16le',
        '-ar', '16000',
        '-ac', '1',
        'pipe:1',
    ]);
    ffmpeg.stderr.resume();
    const output = readFfmpegOutput(ffmpeg);

    const pcmInput = new PassThrough();
    let decodedBytes = 0;

    const stopRecording = () => {
        opusStream.unpipe(decoder);
        opusStream.destroy();
        decoder.destroy();
    };
    const finish = () => {
        if (pcmInput.writableEnded) return;
        pcmInput.end();
        stopRecording();
    };
    const fail = (error: Error) => {
        pcmInput.destroy(error);
        stopRecording();
    };

    decoder.on('data', (chunk: Buffer) => {
        if (pcmInput.writableEnded) return;
        const part = chunk.subarray(0, maxDecodedBytes - decodedBytes);
        decodedBytes += part.length;
        pcmInput.write(part);
        if (decodedBytes >= maxDecodedBytes) finish();
    });
    decoder.once('end', finish);
    decoder.once('error', fail);
    opusStream.once('error', fail);
    // covers a stream that is destroyed before it ends
    opusStream.once('close', () => {
        if (!decoder.destroyed && !decoder.writableEnded) decoder.end();
    });
    opusStream.pipe(decoder);

    let pcm: Buffer;
    try {
        [, pcm] = await Promise.all([
            pipeline(pcmInput, ffmpeg.stdin),
            output,
        ]);
    } finally {
        stopRecording();
    }

    if (pcm.length === 0) {
        throw new Error('FFmpeg produced no audio data.');
    }
    return encodeWav(pcm);
}

function isTranscript(value: unknown): value is Transcript {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseWitResponse(body: string): unknown {
    const records: unknown[] = [];
    let position = 0;

    while (position < body.length) {
        while (/\s/.test(body[position] ?? '') && position < body.length) position++;
        if (position === body.length) break;
        if (body[position] !== '{') {
            throw new Error('Wit.ai returned an invalid speech response.');
        }

        const start = position;
        let depth = 0;
        let inString = false;
        let escaped = false;
        let complete = false;

        for (; position < body.length; position++) {
            const character = body[position];
            if (inString) {
                if (escaped) {
                    escaped = false;
                } else if (character === '\\') {
                    escaped = true;
                } else if (character === '"') {
                    inString = false;
                }
                continue;
            }

            if (character === '"') {
                inString = true;
            } else if (character === '{' || character === '[') {
                depth++;
            } else if (character === '}' || character === ']') {
                depth--;
                if (depth === 0) {
                    try {
                        records.push(JSON.parse(body.slice(start, position + 1)) as unknown);
                    } catch {
                        throw new Error('Wit.ai returned an invalid speech response.');
                    }
                    position++;
                    complete = true;
                    break;
                }
            }
        }

        if (!complete) {
            throw new Error('Wit.ai returned an incomplete speech response.');
        }
    }

    if (records.length === 0) {
        throw new Error('Wit.ai returned an empty speech response.');
    }
    return records[records.length - 1];
}

class Transcriber {
    private readonly accessToken: string | undefined;
    private disabledReason: string | undefined;

    constructor(accessToken: string | undefined) {
        const normalizedToken = normalizeAccessToken(accessToken);
        if (!normalizedToken) {
            this.accessToken = undefined;
            this.disabledReason = 'WITAI_KEY is not configured.';
        } else if (/\s/.test(normalizedToken)) {
            this.accessToken = undefined;
            this.disabledReason = 'WITAI_KEY must not contain embedded whitespace.';
        } else {
            this.accessToken = normalizedToken;
        }
    }

    get enabled(): boolean {
        return this.accessToken !== undefined && this.disabledReason === undefined;
    }

    get disabledMessage(): string | undefined {
        return this.disabledReason;
    }

    async listen(receiver: TranscriberReceiver, userId: string, user: User): Promise<TranscriberData> {
        if (!this.enabled || !this.accessToken) {
            throw new Error(`${this.disabledReason ?? 'Wit.ai transcription is disabled.'} Voice transcription is unavailable.`);
        }

        const wav = await convertToWav(receiver, userId);
        const requestBody = new ArrayBuffer(wav.length);
        new Uint8Array(requestBody).set(wav);
        const response = await fetch('https://api.wit.ai/speech?v=20230215', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${this.accessToken}`,
                'Content-Type': 'audio/wav',
                Accept: 'application/vnd.wit.20230215+json',
            },
            body: requestBody,
            signal: AbortSignal.timeout(requestTimeout)
        });

        if (!response.ok) {
            const details = await response.text();
            if (
                response.status === 401 ||
                response.status === 403 ||
                (response.status === 400 && /"code"\s*:\s*"no-auth"|bad auth/i.test(details))
            ) {
                this.disabledReason = 'Wit.ai rejected WITAI_KEY.';
            }
            if (response.status === 429) {
                throw new WitRateLimitError(details);
            }
            throw new WitApiError(response.status, details);
        }

        const transcript = parseWitResponse(await response.text());
        if (!isTranscript(transcript)) {
            throw new Error('Wit.ai returned an invalid speech response.');
        }
        return { transcript, user };
    }
}

export { Transcriber as default, WitApiError, WitRateLimitError };
