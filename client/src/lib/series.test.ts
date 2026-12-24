import { describe, expect, it } from 'vitest';
import {
  areaPath,
  changeLabel,
  chartModel,
  dateLabel,
  errorLabel,
  formatValue,
  linearScale,
  linePath,
  nearestIndex,
  niceTicks,
  paddedExtent,
  sparklinePath,
  tickLabel,
} from './series';

describe('linear scale', () => {
  it('maps the domain ends onto the range ends', () => {
    const y = linearScale(10, 20, 100, 0);
    expect(y(10)).toBe(100);
    expect(y(20)).toBe(0);
    expect(y(15)).toBe(50);
  });
  it('puts a flat domain in the middle of the range', () => expect(linearScale(5, 5, 0, 80)(5)).toBe(40));
});

describe('padded extent', () => {
  it('pads both sides by a share of the span', () => expect(paddedExtent([10, 20], 0.1)).toEqual([9, 21]));
  it('widens a flat series around its value', () => expect(paddedExtent([50, 50], 0)).toEqual([49.5, 50.5]));
  it('ignores non-finite values', () => expect(paddedExtent([1, NaN, 3], 0)).toEqual([1, 3]));
});

describe('nice ticks', () => {
  it('picks round steps inside the range', () => expect(niceTicks(63.9, 64.6, 4)).toEqual([64, 64.2, 64.4, 64.6]));
  it('uses steps of 2.5 when they fit best', () => expect(niceTicks(0, 10, 4)).toEqual([0, 2.5, 5, 7.5, 10]));
  it('returns nothing for an empty range', () => expect(niceTicks(3, 3)).toEqual([]));
});

describe('paths', () => {
  it('draws a line through the points', () => expect(linePath([{ x: 0, y: 10 }, { x: 5.555, y: 2 }])).toBe('M0 10 L5.56 2'));
  it('closes an area along the upper edge and back along the lower one', () =>
    expect(areaPath([{ x: 0, y: 1 }, { x: 2, y: 1 }], [{ x: 0, y: 5 }, { x: 2, y: 6 }])).toBe('M0 1 L2 1 L2 6 L0 5 Z'));
  it('draws a sparkline edge to edge inside the padding', () =>
    expect(sparklinePath([1, 2, 3], 100, 20, 2)).toBe('M2 18 L50 10 L98 2'));
  it('draws no sparkline for one value', () => expect(sparklinePath([1], 100, 20)).toBe(''));
});

describe('chart model', () => {
  const box = { width: 400, height: 200, top: 10, right: 10, bottom: 30, left: 50 };
  const actual = [
    { date: '2026-12-21', value: 64.0 },
    { date: '2026-12-22', value: 64.2 },
    { date: '2026-12-23', value: 64.4 },
  ];
  const forecast = [
    { date: '2026-12-24', value: 64.5 },
    { date: '2026-12-25', value: 64.6 },
  ];
  const band = [
    { date: '2026-12-24', low: 64.3, high: 64.7 },
    { date: '2026-12-25', low: 64.2, high: 65.0 },
  ];
  const model = chartModel(actual, forecast, band, box, 'daily');

  it('spaces every point one step apart from the left to the right edge', () => {
    expect(model.points.map((p) => p.x)).toEqual([50, 135, 220, 305, 390]);
  });
  it('fits the band, not just the lines, inside the plot', () => {
    const ys = model.points.map((p) => p.y);
    expect(Math.max(...ys)).toBeLessThanOrEqual(170);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(10);
    // The band top (65.0) sits higher than the highest forecast value.
    const top = linearScale(...paddedExtent([64, 64.2, 64.4, 64.5, 64.6, 64.3, 64.7, 64.2, 65]), 170, 10)(65);
    expect(top).toBeLessThan(model.points[4].y);
  });
  it('starts the forecast line at the last actual so the lines join', () => {
    expect(model.forecast.startsWith(`M220 `)).toBe(true);
    expect(model.actual.split('L')).toHaveLength(3);
    expect(model.divider).toBe(220);
  });
  it('shades the band from the last actual through each forecast point', () => {
    expect(model.band.startsWith('M220 ')).toBe(true);
    expect(model.band.endsWith('Z')).toBe(true);
  });
  it('labels the first day, the last actual and the last forecast day when there is room', () => {
    expect(model.xLabels.map((l) => l.label)).toEqual(['21 Dec 2026', '23 Dec 2026', '25 Dec 2026']);
    expect(model.xLabels.map((l) => l.anchor)).toEqual(['start', 'middle', 'end']);
  });
  it('right-aligns the last actual date when the forecast is too short for its own label', () => {
    const long = Array.from({ length: 10 }, (_, i) => ({ date: `2026-12-${String(i + 10)}`, value: 64 + i / 10 }));
    const narrow = chartModel(long, forecast, band, box, 'daily');
    expect(narrow.xLabels.map((l) => l.label)).toEqual(['10 Dec 2026', '19 Dec 2026']);
    expect(narrow.xLabels.map((l) => l.anchor)).toEqual(['start', 'end']);
  });
  it('draws no forecast or band when there is none', () => {
    const plain = chartModel(actual, [], [], box, 'daily');
    expect(plain.forecast).toBe('');
    expect(plain.band).toBe('');
    expect(plain.divider).toBeNull();
  });
  it('finds the nearest point to a pointer position', () => {
    expect(nearestIndex(model.points, 140)).toBe(1);
    expect(nearestIndex(model.points, 1000)).toBe(4);
  });
});

describe('labels', () => {
  it('formats peso rates with three decimals', () => expect(formatValue(64.236, 'PHP')).toBe('₱64.236'));
  it('formats weather with its unit', () => expect(formatValue(32.25, '°C')).toBe('32.3 °C'));
  it('keeps axis labels short', () => {
    expect(tickLabel(64.2, 'PHP')).toBe('₱64.2');
    expect(tickLabel(2.5, '%')).toBe('2.5%');
    expect(tickLabel(30, '°C')).toBe('30');
  });
  it('labels a yearly date by its year', () => expect(dateLabel('2025-01-01', 'annual')).toBe('2025'));
  it('shows a rate change with its percent', () =>
    expect(changeLabel({ unit: 'PHP', change: { value: 0.011, percent: 0.02, from_date: '2026-12-22' } })).toBe('+0.011 (+0.02%)'));
  it('shows a fall with a minus sign', () =>
    expect(changeLabel({ unit: 'mm', change: { value: -0.4, percent: -44.4, from_date: '2026-12-22' } })).toBe('−0.4 mm'));
  it('shows a change in a percentage as points', () =>
    expect(changeLabel({ unit: '%', change: { value: -1.5539, percent: -48, from_date: '2024-01-01' } })).toBe('−1.55 points'));
  it('states the typical error as a percent', () =>
    expect(errorLabel({ metric: 'mape', value: 0.15, unit: '%', points: 30 })).toBe('Typical error: 0.15%'));
  it('states the typical error in the unit when values sit near zero', () =>
    expect(errorLabel({ metric: 'mae', value: 2.487, unit: 'mm', points: 30 })).toBe('Typical error: ±2.5 mm'));
  it('says when the error is not measured yet', () => expect(errorLabel(null)).toBe('Typical error: not measured yet'));
});
