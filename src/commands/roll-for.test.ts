import { MessageFlags } from 'discord.js';
import roll from '../util/roll';
import rollFor from './roll-for';

jest.mock('../util/roll', () => ({
    __esModule: true,
    default: jest.fn()
}));

const mockedRoll = jest.mocked(roll);

type CollectorHandlers = {
    collect?: (interaction: { customId: string; user: { id: string; }; reply: jest.Mock; update: jest.Mock; }) => void;
    end?: () => void;
};

function createExecuteHarness(options: { purpose?: string; minutes?: number | null; } = {}) {
    const handlers: CollectorHandlers = {};
    const replyEdit = jest.fn().mockResolvedValue(undefined);
    let collectorConfig: { filter: (interaction: { customId: string }) => boolean } | undefined;
    const collector: { on: jest.Mock; } = {
        on: jest.fn()
    };
    collector.on.mockImplementation((
        event: 'collect' | 'end',
        handler: CollectorHandlers['collect'] | CollectorHandlers['end']
    ) => {
        handlers[event] = handler as never;
        return collector;
    });
    const reply = {
        createMessageComponentCollector: jest.fn().mockImplementation((config: NonNullable<typeof collectorConfig>) => {
            collectorConfig = config;
            return collector;
        }),
        edit: replyEdit
    };

    const interaction = {
        options: {
            getString: jest.fn().mockImplementation((name: string) => name === 'purpose' ? options.purpose ?? 'Lunch' : null),
            getInteger: jest.fn().mockImplementation((name: string) => name === 'minutes' ? options.minutes ?? null : null)
        },
        deferReply: jest.fn().mockResolvedValue(undefined),
        editReply: jest.fn().mockResolvedValue(reply)
    };

    return {
        handlers,
        reply,
        collector,
        replyEdit,
        interaction,
        getCollectorConfig: () => collectorConfig
    };
}

async function flushPromises() {
    await new Promise(resolve => setImmediate(resolve));
}

describe('roll-for command', () => {
    afterEach(() => {
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    test('exposes the expected slash command metadata', () => {
        const json = rollFor.commandBuilder.toJSON();

        expect(json.name).toBe('roll-for');
        expect(json.description).toBe('Create a timed roll to decide who wins.');
        expect(json.options).toEqual(expect.arrayContaining([
            expect.objectContaining({
                name: 'purpose',
                required: true,
                max_length: 200
            }),
            expect.objectContaining({
                name: 'minutes',
                min_value: 1,
                max_value: 5
            })
        ]));
    });

    test('starts a timed roll and defaults minutes to one', async () => {
        jest.spyOn(Date, 'now').mockReturnValue(1_000);
        const harness = createExecuteHarness();

        await rollFor.execute(harness.interaction as never);

        expect(harness.interaction.deferReply).toHaveBeenCalledTimes(1);
        expect(harness.reply.createMessageComponentCollector).toHaveBeenCalledWith(expect.objectContaining({
            componentType: 2,
            time: 60_000,
            filter: expect.any(Function) as unknown
        }));

        const editPayload = (harness.interaction.editReply.mock.calls as unknown as [unknown[]])[0][0] as {
            embeds: { toJSON: () => { title: string; description: string; fields: { name: string; value: string; }[]; }; }[];
            components: unknown[];
        };
        const initialEmbed = editPayload.embeds[0].toJSON();

        expect(initialEmbed.title).toBe('Roll for: Lunch');
        expect(initialEmbed.description).toBe('Click the button to roll once.');
        expect(initialEmbed.fields).toEqual(expect.arrayContaining([
            expect.objectContaining({ name: 'Rolls', value: 'No rolls yet.' }),
            expect.objectContaining({ name: 'Winner', value: 'Waiting for rolls.' })
        ]));
        expect(editPayload.components).toHaveLength(1);
    });

    test('collector only accepts roll-for button interactions', async () => {
        const harness = createExecuteHarness();

        await rollFor.execute(harness.interaction as never);

        const config = harness.getCollectorConfig();
        expect(config).toBeDefined();
        expect(config?.filter({ customId: 'roll-for' })).toBe(true);
        expect(config?.filter({ customId: 'another-button' })).toBe(false);
    });

    test('records one roll and rejects a second roll from the same user', async () => {
        mockedRoll.mockReturnValue(73);
        const harness = createExecuteHarness({ minutes: 2 });

        await rollFor.execute(harness.interaction as never);

        const firstInteraction = {
            customId: 'roll-for',
            user: { id: 'user-1' },
            reply: jest.fn().mockResolvedValue(undefined),
            update: jest.fn().mockResolvedValue(undefined)
        };
        harness.handlers.collect?.(firstInteraction);
        await flushPromises();

        expect(mockedRoll).toHaveBeenCalledWith(1, 100);
        expect(firstInteraction.update).toHaveBeenCalledTimes(1);

        const secondInteraction = {
            customId: 'roll-for',
            user: { id: 'user-1' },
            reply: jest.fn().mockResolvedValue(undefined),
            update: jest.fn().mockResolvedValue(undefined)
        };
        harness.handlers.collect?.(secondInteraction);
        await flushPromises();

        expect(secondInteraction.reply).toHaveBeenCalledWith({
            content: 'You have already rolled.',
            flags: MessageFlags.Ephemeral
        });
        expect(secondInteraction.update).not.toHaveBeenCalled();
        expect(mockedRoll).toHaveBeenCalledTimes(1);
    });

    test('keeps tied highest rollers and closes the roll with no components', async () => {
        mockedRoll
            .mockReturnValueOnce(80)
            .mockReturnValueOnce(80)
            .mockReturnValueOnce(40);
        const harness = createExecuteHarness({ purpose: 'Dinner', minutes: 1 });

        await rollFor.execute(harness.interaction as never);

        for (const userId of ['user-1', 'user-2', 'user-3']) {
            const buttonInteraction = {
                customId: 'roll-for',
                user: { id: userId },
                reply: jest.fn().mockResolvedValue(undefined),
                update: jest.fn().mockResolvedValue(undefined)
            };
            harness.handlers.collect?.(buttonInteraction);
            await flushPromises();
        }

        harness.handlers.end?.();
        await flushPromises();

        expect(harness.replyEdit).toHaveBeenCalledTimes(1);
        const finalPayload = (harness.replyEdit.mock.calls as unknown as [unknown[]])[0][0] as {
            embeds: { toJSON: () => { description: string; fields: { name: string; value: string; }[]; }; }[];
            components: unknown[];
        };
        const finalEmbed = finalPayload.embeds[0].toJSON();

        expect(finalEmbed.description).toBe('Rolls are closed.');
        expect(finalEmbed.fields.find(field => field.name === 'Winner')?.value).toContain('(80)');
        expect(finalEmbed.fields.find(field => field.name === 'Winner')?.value).toContain('<@user-1>');
        expect(finalEmbed.fields.find(field => field.name === 'Winner')?.value).toContain('<@user-2>');
        expect(finalPayload.components).toEqual([]);
    });

    test('shows an empty closed result when no rolls are submitted', async () => {
        const harness = createExecuteHarness();

        await rollFor.execute(harness.interaction as never);
        harness.handlers.end?.();
        await flushPromises();

        const finalPayload = (harness.replyEdit.mock.calls as unknown as [unknown[]])[0][0] as {
            embeds: { toJSON: () => { fields: { name: string; value: string; }[]; }; }[];
            components: unknown[];
        };
        const fields = finalPayload.embeds[0].toJSON().fields;

        expect(fields).toEqual(expect.arrayContaining([
            expect.objectContaining({ name: 'Rolls', value: 'No rolls yet.' }),
            expect.objectContaining({ name: 'Winner', value: 'No rolls were submitted.' }),
            expect.objectContaining({ name: 'Ending in', value: 'Closed' })
        ]));
    });

    test('rejects rolls after the embed display limit is reached', async () => {
        mockedRoll.mockReturnValue(50);
        const harness = createExecuteHarness({ minutes: 5 });

        await rollFor.execute(harness.interaction as never);

        for (let index = 0; index < 300; index++) {
            const buttonInteraction = {
                customId: 'roll-for',
                user: { id: `user-${index}` },
                reply: jest.fn().mockResolvedValue(undefined),
                update: jest.fn().mockResolvedValue(undefined)
            };
            harness.handlers.collect?.(buttonInteraction);
            await flushPromises();

            if (buttonInteraction.reply.mock.calls.length) {
                expect(buttonInteraction.reply).toHaveBeenCalledWith({
                    content: 'The results have reached the embed display limit, so no additional rolls can be recorded.',
                    flags: MessageFlags.Ephemeral
                });
                break;
            }
        }

        expect(mockedRoll.mock.calls.length).toBeLessThan(300);
    });
});
