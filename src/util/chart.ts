import { ChartConfiguration } from 'chart.js';
import type {} from 'chartjs-plugin-autocolors';
import type {} from 'chartjs-plugin-datalabels';
import { ChartCallback, ChartJSNodeCanvas } from 'chartjs-node-canvas';

type BarChartConfigurationOptions = {
    title: string;
    xAxisTitle: string;
    yAxisTitle: string;
    labels: string[];
    values: number[];
    xAxisType?: 'linear' | 'logarithmic';
    dataLabelDisplay?: boolean | 'auto';
    dataLabelAnchor?: 'start' | 'end';
    dataLabelFormatter?: (value: number) => string;
};

type LineChartConfigurationOptions = {
    title: string;
    xAxisTitle: string;
    yAxisTitle: string;
    labels: string[];
    values: number[];
};

function createBarChartConfiguration({
    title,
    xAxisTitle,
    yAxisTitle,
    labels,
    values,
    xAxisType = 'linear',
    dataLabelDisplay = 'auto',
    dataLabelAnchor = 'end',
    dataLabelFormatter,
}: BarChartConfigurationOptions): ChartConfiguration<'bar'> {
    return {
        type: 'bar',
        data: {
            labels,
            datasets: [{data: values}]
        },
        options: {
            indexAxis: 'y',
            scales: {
                x: {
                    type: xAxisType,
                    title: {
                        display: true,
                        text: xAxisTitle,
                        font: {size: 18}
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: yAxisTitle,
                        font: {size: 18}
                    }
                }
            },
            plugins: {
                title: {
                    display: true,
                    text: title,
                    font: {size: 24}
                },
                legend: {display: false},
                autocolors: {mode: 'data'},
                datalabels: {
                    display: dataLabelDisplay,
                    align: 'right',
                    anchor: dataLabelAnchor,
                    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
                    // @ts-ignore
                    backgroundColor: context => context.dataset.borderColor,
                    borderRadius: 4,
                    color: 'white',
                    font: {
                        size: 12,
                        weight: 'bold'
                    },
                    ...(dataLabelFormatter ? {formatter: dataLabelFormatter} : {}),
                    padding: 2
                }
            }
        }
    };
}

function createLineChartConfiguration({
    title,
    xAxisTitle,
    yAxisTitle,
    labels,
    values,
}: LineChartConfigurationOptions): ChartConfiguration<'line'> {
    const lineColor = 'rgb(75, 144, 192)';
    return {
        type: 'line',
        data: {
            labels,
            datasets: [{
                data: values,
                borderColor: lineColor,
                backgroundColor: 'black',
                tension: 0.1
            }]
        },
        options: {
            scales: {
                x: {
                    title: {
                        display: true,
                        text: xAxisTitle,
                        font: {size: 18}
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: yAxisTitle,
                        font: {size: 18}
                    },
                    min: 0
                }
            },
            plugins: {
                title: {
                    display: true,
                    text: title,
                    font: {size: 24}
                },
                legend: {display: false},
                autocolors: {enabled: false},
                datalabels: {
                    align: 'end',
                    anchor: 'end',
                    backgroundColor: lineColor,
                    borderRadius: 4,
                    color: 'white',
                    font: {weight: 'bold'},
                    formatter: (value: number) => value.toFixed(1),
                    padding: 4
                }
            }
        }
    };
}

const chartCallback: ChartCallback = (ChartJS) => {
    ChartJS.defaults.responsive = false;
    ChartJS.defaults.maintainAspectRatio = false;
    ChartJS.defaults.layout.padding = 50;
};
function createChartRenderer(width: number, height: number): ChartJSNodeCanvas {
    return new ChartJSNodeCanvas({
        width,
        height,
        backgroundColour: 'white',
        chartCallback,
        plugins: {
            modern: ['chartjs-plugin-autocolors', 'chartjs-plugin-datalabels']
        }
    });
}

const mediumChartJSNodeCanvas = createChartRenderer(1600, 900);

async function createMediumChartBuffer(config: ChartConfiguration, height = 900) {
    const renderer = height === 900 ? mediumChartJSNodeCanvas : createChartRenderer(1600, height);
    return await renderer.renderToBuffer(config);
}

const largeChartJSNodeCanvas = createChartRenderer(1920, 1920);

async function createLargeChartBuffer(config: ChartConfiguration) {
    return await largeChartJSNodeCanvas.renderToBuffer(config);
}

export { createBarChartConfiguration, createLineChartConfiguration, createMediumChartBuffer, createLargeChartBuffer };