import { Client, DiscordAPIError, TextChannel } from 'discord.js';
import schedule from 'node-schedule';
import * as remindersTable from '../../sql/tables/reminders';
import * as discordUtil from '../../util/discordUtil';
import * as databaseAvailability from '../../sql/database-availability';
import { createMockTextChannel } from '../../tests/mockDiscord';
import { cancelReminder, loadReminders, newReminder } from './reminderManager';

jest.mock('node-schedule', () => ({
    __esModule: true,
    default: {
        scheduleJob: jest.fn(),
        cancelJob: jest.fn(),
    },
}));

jest.mock('../../sql/tables/reminders', () => ({
    getReminders: jest.fn(),
    insertReminder: jest.fn(),
    deleteReminder: jest.fn(),
}));

jest.mock('../../util/discordUtil', () => ({
    fetchChannel: jest.fn(),
}));

jest.mock('../../sql/database-availability', () => ({
    isDatabaseAvailable: jest.fn(),
}));

const getRemindersMock = remindersTable.getReminders as jest.MockedFunction<typeof remindersTable.getReminders>;
const insertReminderMock = remindersTable.insertReminder as jest.MockedFunction<typeof remindersTable.insertReminder>;
const deleteReminderMock = remindersTable.deleteReminder as jest.MockedFunction<typeof remindersTable.deleteReminder>;
const fetchChannelMock = discordUtil.fetchChannel as jest.MockedFunction<typeof discordUtil.fetchChannel>;
const isDatabaseAvailableMock = databaseAvailability.isDatabaseAvailable as jest.MockedFunction<typeof databaseAvailability.isDatabaseAvailable>;
const scheduleJobMock = schedule.scheduleJob as jest.MockedFunction<typeof schedule.scheduleJob>;
const cancelJobMock = schedule.cancelJob as jest.MockedFunction<typeof schedule.cancelJob>;

const client = {} as Client;
const mockChannel = createMockTextChannel('channel-id');
const channel = mockChannel as unknown as TextChannel;
const sendMock = mockChannel.send;

type MockScheduledJob = {
    name: string;
    on: jest.Mock;
};

function mockScheduledJob(name = 'scheduled-id'): {
    job: MockScheduledJob;
    getSuccessListener: () => (() => void);
} {
    let successListener: (() => void) | undefined;
    const job: MockScheduledJob = {
        name,
        on: jest.fn((event: string, listener: () => void) => {
            if (event === 'success') successListener = listener;
        }),
    };
    scheduleJobMock.mockReturnValue(job as unknown as schedule.Job);
    return {
        job,
        getSuccessListener: () => successListener as () => void,
    };
}

beforeEach(() => {
    jest.clearAllMocks();
    isDatabaseAvailableMock.mockReturnValue(true);
    insertReminderMock.mockResolvedValue(true);
    deleteReminderMock.mockResolvedValue(true);
});

describe('newReminder', () => {
    test('schedules the reminder and persists it', async () => {
        const date = new Date('2099-01-02T12:30:45.000Z');
        mockScheduledJob('generated-id');

        await expect(newReminder('user-id', channel, date, 'Remember this')).resolves.toBe(true);

        expect(scheduleJobMock).toHaveBeenCalledWith(date, expect.any(Function));
        expect(insertReminderMock).toHaveBeenCalledWith(
            'generated-id',
            'user-id',
            'channel-id',
            '2099-01-02 12:30:45',
            'Remember this',
        );
    });

    test('sends the message when the scheduled job executes', async () => {
        let scheduledCallback: (() => void) | undefined;
        scheduleJobMock.mockImplementation((_date, callback) => {
            scheduledCallback = callback as () => void;
            return { name: 'scheduled-id', on: jest.fn() } as unknown as schedule.Job;
        });

        await newReminder('user-id', channel, new Date('2099-01-02T12:30:45.000Z'), 'Remember this');
        scheduledCallback?.();

        expect(sendMock).toHaveBeenCalledWith('Remember this');
    });

    test('deletes a completed reminder when the database is available', async () => {
        const { getSuccessListener } = mockScheduledJob('generated-id');

        await newReminder('user-id', channel, new Date('2099-01-02T12:30:45.000Z'), 'Remember this');
        getSuccessListener()();
        await new Promise<void>(resolve => setImmediate(resolve));

        expect(deleteReminderMock).toHaveBeenCalledWith('generated-id');
    });
});

describe('cancelReminder', () => {
    test('requires both database deletion and job cancellation to succeed', async () => {
        cancelJobMock.mockReturnValue(true);

        await expect(cancelReminder('reminder-id')).resolves.toBe(true);
        expect(deleteReminderMock).toHaveBeenCalledWith('reminder-id');
        expect(cancelJobMock).toHaveBeenCalledWith('reminder-id');
    });

    test('returns false when deletion fails', async () => {
        deleteReminderMock.mockResolvedValue(false);
        cancelJobMock.mockReturnValue(true);

        await expect(cancelReminder('reminder-id')).resolves.toBe(false);
        expect(cancelJobMock).not.toHaveBeenCalled();
    });
});

describe('loadReminders', () => {
    test('restores future text-channel reminders', async () => {
        getRemindersMock.mockResolvedValue([
            {
                ID: 'reminder-id',
                CHANNEL_ID: 'channel-id',
                TIME: '2099-01-02 12:30:45',
                MESSAGE: 'Remember this',
            },
        ]);
        fetchChannelMock.mockResolvedValue(channel);
        mockScheduledJob('reminder-id');

        await loadReminders(client);

        expect(scheduleJobMock).toHaveBeenCalledWith(
            'reminder-id',
            new Date('2099-01-02 12:30:45 UTC'),
            expect.any(Function),
        );
    });

    test('deletes expired reminders', async () => {
        getRemindersMock.mockResolvedValue([
            {
                ID: 'expired-id',
                CHANNEL_ID: 'channel-id',
                TIME: '2000-01-02 12:30:45',
                MESSAGE: 'Too late',
            },
        ]);
        fetchChannelMock.mockResolvedValue(channel);

        await loadReminders(client);

        expect(deleteReminderMock).toHaveBeenCalledWith('expired-id');
        expect(fetchChannelMock).toHaveBeenCalledWith(client, 'channel-id');
    });

    test('deletes reminders for channels that cannot be found', async () => {
        getRemindersMock.mockResolvedValue([
            {
                ID: 'missing-channel-id',
                CHANNEL_ID: 'missing-channel',
                TIME: '2099-01-02 12:30:45',
                MESSAGE: 'Remember this',
            },
        ]);
        fetchChannelMock.mockResolvedValue(null);

        await loadReminders(client);

        expect(deleteReminderMock).toHaveBeenCalledWith('missing-channel-id');
        expect(scheduleJobMock).not.toHaveBeenCalled();
    });

    test('skips reminders when Discord reports no channel access', async () => {
        getRemindersMock.mockResolvedValue([
            {
                ID: 'restricted-id',
                CHANNEL_ID: 'restricted-channel',
                TIME: '2099-01-02 12:30:45',
                MESSAGE: 'Remember this',
            },
        ]);
        const error = Object.assign(new Error('Missing Access'), {
            code: 50001,
        });
        Object.setPrototypeOf(error, DiscordAPIError.prototype);
        fetchChannelMock.mockRejectedValue(error);

        await expect(loadReminders(client)).resolves.toBeUndefined();
        expect(deleteReminderMock).not.toHaveBeenCalled();
        expect(scheduleJobMock).not.toHaveBeenCalled();
    });

    test('rethrows unexpected reminder loading errors', async () => {
        getRemindersMock.mockRejectedValue(new Error('database failed'));

        await expect(loadReminders(client)).rejects.toThrow('database failed');
    });
});
