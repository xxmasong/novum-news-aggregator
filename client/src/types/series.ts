export type SeriesFrequency = 'daily' | 'annual';

export type SeriesPoint = { date: string; value: number };

export type SeriesBandPoint = { date: string; low: number; high: number };

export type SeriesHeader = {
  key: string;
  name: string;
  unit: string;
  frequency: SeriesFrequency;
  source_name: string;
  source_url: string;
  status: 'ok' | 'no_data';
  latest: SeriesPoint | null;
  change: { value: number; percent: number | null; from_date: string } | null;
  fetched_at: string | null;
};

export type SeriesSummary = SeriesHeader & { spark: number[] };

export type SeriesIndex = {
  series: SeriesSummary[];
  disclaimer: string;
  limits: string;
};

export type SeriesForecast = {
  method: 'damped_trend' | 'seasonal_naive' | 'provider';
  label: string;
  band_level: number;
  points: SeriesPoint[];
};

export type SeriesBacktest = {
  metric: 'mape' | 'mae';
  value: number;
  unit: string;
  points: number;
};

export type SeriesDetail = {
  series: SeriesHeader;
  points: SeriesPoint[];
  forecast: SeriesForecast | null;
  band: SeriesBandPoint[];
  backtest: SeriesBacktest | null;
  disclaimer: string;
};
