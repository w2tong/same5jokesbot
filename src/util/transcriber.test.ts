import { EventEmitter } from 'node:events';
import { PassThrough, Readable, Writable } from 'node:stream';
import { ChildProcessWithoutNullStreams } from 'node:child_process';
import { EndBehaviorType } from '@discordjs/voice';
import type { User } from 'discord.js';

const mockSpawn = jest.fn<ChildProcessWithoutNullStreams, [string, string[]]>();
jest.mock('node:child_process', () => ({
    spawn: (command: string, args: string[]) => mockSpawn(command, args),
}));

const mockDecoder = jest.fn<PassThrough, [unknown]>(() => new PassThrough());
jest.mock('prism-media', () => ({
    __esModule: true,
    default: {
        opus: {
            Decoder: function (options: unknown) {
                return mockDecoder(options);
            },
        },
    },
}));

jest.mock('ffmpeg-static', () => ({
    __esModule: true,
    default: 'ffmpeg-path',
}));

import Transcriber, { TranscriberReceiver, WitApiError, WitRateLimitError } from './transcriber';

function createMockChild(output: Buffer, exitCode = 0): ChildProcessWithoutNullStreams {
    const child = new EventEmitter() as EventEmitter & {
        stdin: Writable;
        stdout: PassThrough;
        stderr: PassThrough;
        kill: jest.Mock;
    };
    const stdout = new PassThrough();
    child.stdout = stdout;
    child.stderr = new PassThrough();
    child.kill = jest.fn();
    child.stdin = new Writable({
        write: (_chunk, _encoding, callback) => callback(),
        final: callback => {
            setImmediate(() => {
                stdout.end(output);
                child.emit('close', exitCode, null);
                callback();
            });
        },
    });
    return child as unknown as ChildProcessWithoutNullStreams;
}

const mockFetch = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
const testPcm = Buffer.alloc(320, 1);

function createReceiver(): TranscriberReceiver & { subscribe: jest.Mock; } {
    return {
        subscribe: jest.fn<Readable, [string, { end: { behavior: EndBehaviorType; duration: number; }; }]>(
            () => Readable.from([Buffer.from('opus-audio')]),
        ),
    };
}

beforeEach(() => {
    mockSpawn.mockReset();
    mockDecoder.mockClear();
    mockFetch.mockReset();
    jest.spyOn(globalThis, 'fetch').mockImplementation((input, init) => mockFetch(input, init));
    mockSpawn.mockImplementation(() => createMockChild(testPcm));
    mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        text: () => Promise.resolve('{"text":"hello","intents":[]}'),
    } as Response);
});

afterEach(() => {
    jest.restoreAllMocks();
});

test('captures, converts, and sends a user transcript to Wit.ai', async () => {
    const receiver = createReceiver();
    const user = { id: 'user-1' } as User;
    const transcriber = new Transcriber('  Bearer wit-token  ');

    await expect(transcriber.listen(receiver, 'user-1', user)).resolves.toEqual({
        transcript: { text: 'hello', intents: [] },
        user,
    });

    expect(receiver.subscribe).toHaveBeenCalledWith('user-1', {
        end: { behavior: EndBehaviorType.AfterSilence, duration: 500 },
    });
    expect(mockDecoder).toHaveBeenCalledWith({
        frameSize: 960,
        channels: 2,
        rate: 48_000,
    });
    expect(mockSpawn).toHaveBeenCalledWith('ffmpeg-path', expect.arrayContaining([
        '-f', 's16le', '-acodec', 'pcm_s16le', '-ar', '16000', '-ac', '1', 'pipe:1',
    ]));
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    if (!options) throw new Error('Wit.ai request options were not provided.');
    expect(url).toBe('https://api.wit.ai/speech?v=20230215');
    expect(options.method).toBe('POST');
    expect(new Headers(options.headers).get('authorization')).toBe('Bearer wit-token');
    expect(new Headers(options.headers).get('content-type')).toBe('audio/wav');
    expect(options.body).toBeInstanceOf(ArrayBuffer);
    if (!(options.body instanceof ArrayBuffer)) throw new Error('Wit.ai request body was not an ArrayBuffer.');
    const body = Buffer.from(options.body);
    expect(body.toString('ascii', 0, 4)).toBe('RIFF');
    expect(body.readUInt32LE(4)).toBe(body.length - 8);
    expect(body.readUInt32LE(24)).toBe(16_000);
    expect(body.readUInt32LE(40)).toBe(testPcm.length);
    expect(body.subarray(44)).toEqual(testPcm);
});

test('uses the final transcript when Wit.ai returns multiple JSON records', async () => {
    mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        text: () => Promise.resolve('{"text":"partial"}\n{"text":"hello","intents":[]}'),
    } as Response);

    await expect(new Transcriber('wit-token').listen(createReceiver(), 'user-1', {} as User))
        .resolves.toMatchObject({ transcript: { text: 'hello', intents: [] } });
});

test('parses a pretty-printed Wit.ai response', async () => {
    mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        text: () => Promise.resolve('{\n  "text": "hello",\n  "intents": []\n}'),
    } as Response);

    await expect(new Transcriber('wit-token').listen(createReceiver(), 'user-1', {} as User))
        .resolves.toMatchObject({ transcript: { text: 'hello', intents: [] } });
});

test('rejects if the Wit.ai key is missing without subscribing to voice', async () => {
    const receiver = createReceiver();
    const transcriber = new Transcriber(undefined);

    expect(transcriber.enabled).toBe(false);
    await expect(transcriber.listen(receiver, 'user-1', {} as User))
        .rejects.toThrow('WITAI_KEY is not configured');

    expect(receiver.subscribe).not.toHaveBeenCalled();
});

test('disables transcription when a Wit.ai key has embedded whitespace', async () => {
    const receiver = createReceiver();
    const transcriber = new Transcriber('invalid token');

    expect(transcriber.enabled).toBe(false);
    await expect(transcriber.listen(receiver, 'user-1', {} as User))
        .rejects.toThrow('WITAI_KEY must not contain embedded whitespace');

    expect(receiver.subscribe).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
});

test('disables transcription after Wit.ai rejects an invalid key', async () => {
    mockFetch.mockResolvedValue({
        ok: false,
        status: 400,
        text: () => Promise.resolve('{"code":"no-auth","error":"Bad auth"}'),
    } as Response);
    const transcriber = new Transcriber('invalid-key');

    await expect(transcriber.listen(createReceiver(), 'user-1', {} as User))
        .rejects.toEqual(new WitApiError(400, '{"code":"no-auth","error":"Bad auth"}'));

    expect(transcriber.enabled).toBe(false);
    expect(transcriber.disabledMessage).toBe('Wit.ai rejected WITAI_KEY.');
});

test('reports Wit.ai rate limiting with a typed error', async () => {
    mockFetch.mockResolvedValue({
        ok: false,
        status: 429,
        text: () => Promise.resolve('rate limited'),
    } as Response);

    await expect(new Transcriber('wit-token').listen(createReceiver(), 'user-1', {} as User))
        .rejects.toBeInstanceOf(WitRateLimitError);
});

test('reports other Wit.ai HTTP failures', async () => {
    mockFetch.mockResolvedValue({
        ok: false,
        status: 503,
        text: () => Promise.resolve('invalid audio format'),
    } as Response);

    await expect(new Transcriber('wit-token').listen(createReceiver(), 'user-1', {} as User))
        .rejects.toEqual(new WitApiError(503, 'invalid audio format'));
});
