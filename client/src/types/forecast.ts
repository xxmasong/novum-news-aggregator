export type ForecastArea = 'prices' | 'money' | 'markets' | 'weather' | 'jobs' | 'events';
export type ForecastStatus = 'open' | 'yes' | 'no' | 'unresolvable';

export type ForecastSource = {
  id: number;
  title: string;
  source_id: string;
  link: string;
};

export type Forecast = {
  id: number;
  area: ForecastArea;
  question: string;
  rule: string;
  deadline_at: string;
  probability: number;
  range_low: number | null;
  range_high: number | null;
  unit: string | null;
  action: string | null;
  story_id: number | null;
  status: ForecastStatus;
  resolved_at: string | null;
  resolution_note: string | null;
  resolution_article_id: number | null;
  sources: ForecastSource[];
  supersedes_id?: number | null;
  superseded_by?: number | null;
};

export type ForecastSummary = {
  resolved: number;
  unresolvable: number;
  mean_brier: number | null;
  rolling_brier: number | null;
  baseline_brier: number;
  skill: number | null;
  likely_total: number;
  likely_hit: number;
};

export type ForecastLedgerDay = {
  day: string;
  row_count: number;
  sha256: string;
  created_at: string;
  updated_at: string;
};

export type ForecastRecord = {
  summary: ForecastSummary;
  ledger_days: ForecastLedgerDay[];
  forecasts: Forecast[];
  disclaimer: string;
};

export type ForecastIndex = {
  forecasts: Forecast[];
  disclaimer: string;
};

export type ForecastDetail = {
  forecast: Forecast;
  disclaimer: string;
};
