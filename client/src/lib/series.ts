import type {
  SeriesBacktest,
  SeriesBandPoint,
  SeriesFrequency,
  SeriesHeader,
  SeriesPoint,
} from '@/types/series';

export type Scale = (value: number) => number;

/** Maps [d0, d1] onto [r0, r1]. A flat domain maps to the middle of the range. */
export function linearScale(d0: number, d1: number, r0: number, r1: number): Scale {
  if (d1 === d0) return () => (r0 + r1) / 2;
  const k = (r1 - r0) / (d1 - d0);
  return (value: number) => r0 + (value - d0) * k;
}

/** Smallest and largest of the given numbers, padded by a share of the span. */
export function paddedExtent(values: number[], pad = 0.08): [number, number] {
  const finite = values.filter((v) => Number.isFinite(v));
  if (!finite.length) return [0, 1];
  let min = Math.min(...finite);
  let max = Math.max(...finite);
  if (min === max) {
    const spread = Math.abs(min) * 0.01 || 1;
    min -= spread;
    max += spread;
  }
  const extra = (max - min) * pad;
  return [min - extra, max + extra];
}

/** About `count` round tick values (1, 2, 2.5 or 5 times a power of ten) inside [min, max]. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!(max > min) || count < 1) return [];
  const raw = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power;
  const ticks: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max + step * 1e-9; t += step) {
    ticks.push(Number(t.toFixed(10)));
  }
  return ticks;
}

export type XY = { x: number; y: number };

export function linePath(points: XY[]): string {
  return points.map((p, i) => `${i ? 'L' : 'M'}${round(p.x)} ${round(p.y)}`).join(' ');
}

/** A closed shape along the upper edge and back along the lower edge. */
export function areaPath(upper: XY[], lower: XY[]): string {
  if (!upper.length || upper.length !== lower.length) return '';
  return `${linePath(upper)} ${[...lower].reverse().map((p) => `L${round(p.x)} ${round(p.y)}`).join(' ')} Z`;
}

export function sparklinePath(values: number[], width: number, height: number, pad = 2): string {
  if (values.length < 2) return '';
  const [min, max] = paddedExtent(values, 0);
  const x = linearScale(0, values.length - 1, pad, width - pad);
  const y = linearScale(min, max, height - pad, pad);
  return linePath(values.map((v, i) => ({ x: x(i), y: y(v) })));
}

export type ChartPoint = XY & { date: string; value: number; kind: 'actual' | 'forecast'; low?: number; high?: number };

export type ChartModel = {
  actual: string;
  forecast: string;
  band: string;
  ticks: { value: number; y: number }[];
  points: ChartPoint[];
  divider: number | null;
  xLabels: { x: number; label: string; anchor: 'start' | 'middle' | 'end' }[];
};

const LABEL_GAP = 140;

export type ChartBox = { width: number; height: number; top: number; right: number; bottom: number; left: number };

/**
 * Lays out actuals, the forecast and its band on one index-based x axis
 * (one step per observation, so weekends without FX rates leave no gaps).
 * The forecast line starts at the last actual so the two join up.
 */
export function chartModel(
  actual: SeriesPoint[],
  forecast: SeriesPoint[],
  band: SeriesBandPoint[],
  box: ChartBox,
  frequency: SeriesFrequency,
): ChartModel {
  const total = actual.length + forecast.length;
  const bandByDate = new Map(band.map((b) => [b.date, b]));
  const values = [
    ...actual.map((p) => p.value),
    ...forecast.map((p) => p.value),
    ...band.flatMap((b) => [b.low, b.high]),
  ];
  const [min, max] = paddedExtent(values);
  const x = linearScale(0, Math.max(1, total - 1), box.left, box.width - box.right);
  const y = linearScale(min, max, box.height - box.bottom, box.top);

  const points: ChartPoint[] = [
    ...actual.map((p, i) => ({ date: p.date, value: p.value, kind: 'actual' as const, x: x(i), y: y(p.value) })),
    ...forecast.map((p, i) => {
      const b = bandByDate.get(p.date);
      return {
        date: p.date,
        value: p.value,
        kind: 'forecast' as const,
        x: x(actual.length + i),
        y: y(p.value),
        low: b?.low,
        high: b?.high,
      };
    }),
  ];
  const actualXY = points.filter((p) => p.kind === 'actual');
  const forecastXY = points.filter((p) => p.kind === 'forecast');
  const last = actualXY[actualXY.length - 1];
  const banded = forecastXY.filter((p) => p.low !== undefined && p.high !== undefined);
  const upper = banded.map((p) => ({ x: p.x, y: y(p.high as number) }));
  const lower = banded.map((p) => ({ x: p.x, y: y(p.low as number) }));
  if (last && banded.length && banded[0] === forecastXY[0]) {
    upper.unshift({ x: last.x, y: last.y });
    lower.unshift({ x: last.x, y: last.y });
  }

  const first = points[0];
  const end = points[points.length - 1];
  const xLabels: ChartModel['xLabels'] = [];
  if (first) xLabels.push({ x: first.x, label: dateLabel(first.date, frequency), anchor: 'start' });
  // Labels need about LABEL_GAP px each; when the forecast is too short to fit
  // its own end date, the last actual date is right-aligned instead.
  const roomy = !!last && !!end && end.x - last.x >= LABEL_GAP;
  if (last && forecastXY.length && last.x - (first?.x ?? 0) >= LABEL_GAP) {
    xLabels.push({ x: last.x, label: dateLabel(last.date, frequency), anchor: roomy ? 'middle' : 'end' });
  }
  if (end && end !== first && (roomy || !forecastXY.length)) {
    xLabels.push({ x: end.x, label: dateLabel(end.date, frequency), anchor: 'end' });
  }

  return {
    actual: linePath(actualXY),
    forecast: last && forecastXY.length ? linePath([last, ...forecastXY]) : '',
    band: upper.length > 1 ? areaPath(upper, lower) : '',
    ticks: niceTicks(min, max, 4).map((value) => ({ value, y: y(value) })),
    points,
    divider: last && forecastXY.length ? last.x : null,
    xLabels,
  };
}

/** Index of the chart point nearest to an x position. */
export function nearestIndex(points: XY[], px: number): number {
  let best = -1;
  let distance = Infinity;
  points.forEach((p, i) => {
    const d = Math.abs(p.x - px);
    if (d < distance) {
      distance = d;
      best = i;
    }
  });
  return best;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function dateLabel(date: string, frequency: SeriesFrequency): string {
  const [year, month, day] = date.split('-');
  if (frequency === 'annual') return year;
  return `${Number(day)} ${MONTHS[Number(month) - 1] ?? ''} ${year}`;
}

export function decimals(unit: string): number {
  return unit === 'PHP' ? 3 : unit === '%' ? 2 : 1;
}

export function formatValue(value: number, unit: string): string {
  const text = value.toFixed(decimals(unit));
  if (unit === 'PHP') return `₱${text}`;
  if (unit === '%') return `${text}%`;
  return `${text} ${unit}`;
}

/** Axis labels: as few decimals as the tick needs, with the unit only where it is a symbol. */
export function tickLabel(value: number, unit: string): string {
  const text = String(Number(value.toFixed(3)));
  if (unit === 'PHP') return `₱${text}`;
  if (unit === '%') return `${text}%`;
  return text;
}

const signed = (value: number, digits: number) => {
  const text = Math.abs(value).toFixed(digits);
  if (Number(text) === 0) return text;
  return `${value > 0 ? '+' : '−'}${text}`;
};

/** "+₱0.011 (+0.02%)" for rates; plain units elsewhere, "points" for a change in a percentage. */
export function changeLabel(header: Pick<SeriesHeader, 'change' | 'unit'>): string | null {
  const change = header.change;
  if (!change) return null;
  const digits = decimals(header.unit);
  if (header.unit === 'PHP') {
    const percent = change.percent === null ? '' : ` (${signed(change.percent, 2)}%)`;
    return `${signed(change.value, digits)}${percent}`;
  }
  if (header.unit === '%') return `${signed(change.value, digits)} points`;
  return `${signed(change.value, digits)} ${header.unit}`;
}

export function changeDirection(header: Pick<SeriesHeader, 'change' | 'unit'>): 'up' | 'down' | 'flat' | null {
  if (!header.change) return null;
  const rounded = Number(header.change.value.toFixed(decimals(header.unit)));
  return rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat';
}

export function errorLabel(backtest: SeriesBacktest | null): string {
  if (!backtest) return 'Typical error: not measured yet';
  if (backtest.metric === 'mape') return `Typical error: ${backtest.value.toFixed(2)}%`;
  return `Typical error: ±${backtest.value.toFixed(backtest.unit === 'percentage points' ? 2 : 1)} ${backtest.unit}`;
}

const round = (n: number) => Math.round(n * 100) / 100;
