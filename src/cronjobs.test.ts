import { Client } from 'discord.js';
import {
    scheduleUpdateTimeInVoiceCronJob,
    scheduleUpdateTimeInVoiceTogetherCronJob,
    scheduleUpdateCringePointsCronJob,
} from './timeInVoice';
import {
    scheduleEndLotteryCronJob,
    scheduleLotteryAutoBuyCronJob,
    scheduleNewLotteryCronJob,
} from './commands/lottery/lotteryManager';
import { scheduleDailyTaxWelfareCronJob } from './taxes-welfare';
import { scheduleDailiesCronJob } from './daily/dailyManager';
import { loadCronMessages } from './commands/cron-message/cronMessageManager';
import { createCronJobs } from './cronjobs';
import { isDatabaseAvailable, markDatabaseAvailable } from './sql/database-availability';

jest.mock('./timeInVoice', () => ({
    scheduleUpdateTimeInVoiceCronJob: jest.fn(),
    scheduleUpdateTimeInVoiceTogetherCronJob: jest.fn(),
    scheduleUpdateCringePointsCronJob: jest.fn(),
}));
jest.mock('./commands/lottery/lotteryManager', () => ({
    scheduleEndLotteryCronJob: jest.fn(),
    scheduleLotteryAutoBuyCronJob: jest.fn(),
    scheduleNewLotteryCronJob: jest.fn(),
}));
jest.mock('./taxes-welfare', () => ({
    scheduleDailyTaxWelfareCronJob: jest.fn(),
}));
jest.mock('./daily/dailyManager', () => ({
    scheduleDailiesCronJob: jest.fn(),
}));
jest.mock('./commands/cron-message/cronMessageManager', () => ({
    loadCronMessages: jest.fn().mockResolvedValue(undefined),
}));

const client = {} as Client;
const databaseJobs = [
    scheduleUpdateTimeInVoiceCronJob,
    scheduleUpdateTimeInVoiceTogetherCronJob,
    scheduleUpdateCringePointsCronJob,
    scheduleNewLotteryCronJob,
    scheduleEndLotteryCronJob,
    scheduleLotteryAutoBuyCronJob,
    scheduleDailyTaxWelfareCronJob,
    scheduleDailiesCronJob,
    loadCronMessages,
];

beforeEach(() => {
    jest.clearAllMocks();
    markDatabaseAvailable();
    process.env.NYT_CHANNEL_ID = '';
    (loadCronMessages as jest.MockedFunction<typeof loadCronMessages>).mockResolvedValue(undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
});

test('does not start database-backed cron jobs when the database is unavailable', async () => {
    await createCronJobs(client, false);

    for (const job of databaseJobs) {
        expect(job).not.toHaveBeenCalled();
    }
});

test('starts database-backed cron jobs when the database is available', async () => {
    await createCronJobs(client, true);

    for (const job of databaseJobs) {
        expect(job).toHaveBeenCalled();
    }
});

test('continues startup in degraded mode if loading database cron messages fails', async () => {
    (loadCronMessages as jest.MockedFunction<typeof loadCronMessages>)
        .mockRejectedValue(new Error('NJS-047: pool does not exist'));

    await createCronJobs(client, true);

    expect(isDatabaseAvailable()).toBe(false);
});
