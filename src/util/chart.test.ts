import { createBarChartConfiguration, createLineChartConfiguration, createMediumChartBuffer } from './chart';
import { BarElement } from 'chart.js';

type DatalabelModel = {
    positioner: (element: BarElement, model: DatalabelModel) => {x: number; y: number};
};

type BarElementWithDatalabels = BarElement & {
    $datalabels?: Array<{model: () => DatalabelModel}>;
};

describe('createBarChartConfiguration', () => {
    test('builds horizontal bar charts with configurable titles and label formatting', () => {
        const formatValue = (value: number) => value.toFixed(1);
        const configuration = createBarChartConfiguration({
            title: 'Voice usage',
            xAxisTitle: 'Hours',
            yAxisTitle: 'Users',
            labels: ['User 1', 'User 2'],
            values: [1.5, 2],
            dataLabelFormatter: formatValue,
        });

        expect(configuration.type).toBe('bar');
        expect(configuration.data).toEqual({
            labels: ['User 1', 'User 2'],
            datasets: [{data: [1.5, 2]}],
        });
        expect(configuration.options?.indexAxis).toBe('y');
        expect(configuration.options?.scales?.x?.type).toBe('linear');
        expect(configuration.options?.scales?.x?.title?.text).toBe('Hours');
        expect(configuration.options?.scales?.y?.title?.text).toBe('Users');
        expect(configuration.options?.plugins?.title?.text).toBe('Voice usage');
        expect(configuration.options?.plugins?.datalabels).toEqual(expect.objectContaining({
            display: 'auto',
            align: 'right',
            anchor: 'end',
            padding: 2,
            formatter: formatValue,
        }));
        expect(configuration.options?.plugins?.datalabels?.font).toEqual(expect.objectContaining({
            size: 12,
        }));
    });

    test('supports logarithmic audio charts with labels at bar ends', () => {
        const configuration = createBarChartConfiguration({
            title: 'Audio usage',
            xAxisTitle: 'Uses',
            yAxisTitle: 'Audio',
            labels: ['Clip'],
            values: [5],
            xAxisType: 'logarithmic',
            dataLabelDisplay: true,
        });

        expect(configuration.options?.scales?.x?.type).toBe('logarithmic');
        expect(configuration.options?.plugins?.datalabels).toEqual(expect.objectContaining({
            anchor: 'end',
            display: true,
        }));
        expect(configuration.options?.plugins?.datalabels).not.toHaveProperty('formatter');
    });
});

describe('createLineChartConfiguration', () => {
    test('builds the configured time-series chart', () => {
        const configuration = createLineChartConfiguration({
            title: 'Voice over time',
            xAxisTitle: 'Date',
            yAxisTitle: 'Hours',
            labels: ['12/26', '12/27'],
            values: [0.5, 1],
        });

        expect(configuration.type).toBe('line');
        expect(configuration.data).toEqual({
            labels: ['12/26', '12/27'],
            datasets: [{
                data: [0.5, 1],
                borderColor: 'rgb(75, 144, 192)',
                backgroundColor: 'black',
                tension: 0.1,
            }],
        });
        expect(configuration.options?.scales?.x?.title?.text).toBe('Date');
        expect(configuration.options?.scales?.y?.title?.text).toBe('Hours');
        expect(configuration.options?.scales?.y?.min).toBe(0);
        expect(configuration.options?.plugins?.title?.text).toBe('Voice over time');
    });
});

test('keeps data labels aligned when rendering a chart at a custom height', async () => {
    const configuration = createBarChartConfiguration({
        title: 'Voice usage',
        xAxisTitle: 'Hours',
        yAxisTitle: 'Users',
        labels: ['User 1'],
        values: [1],
        dataLabelDisplay: true,
    });
    configuration.options!.plugins!.datalabels!.align = 'center';
    let labelPosition: {x: number; y: number} | undefined;
    let barPosition: {x: number; y: number} | undefined;
    configuration.plugins = [{
        id: 'verify-datalabel-position',
        afterDatasetsDraw: chart => {
            const element = chart.getDatasetMeta(0).data[0] as BarElementWithDatalabels;
            const label = element.$datalabels?.[0];
            barPosition = {x: element.x, y: element.y};
            if (label) {
                const model = label.model();
                labelPosition = model.positioner(element, model);
            }
        },
    }];

    const buffer = await createMediumChartBuffer(configuration, 1_000);

    expect(buffer.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(labelPosition).toBeDefined();
    expect(labelPosition?.x).toBeCloseTo(barPosition!.x);
    expect(labelPosition?.y).toBeCloseTo(barPosition!.y);
});
