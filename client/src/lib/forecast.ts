import type { ForecastArea, ForecastSummary } from '@/types/forecast';

export function likelihoodWord(probability: number): string {
  if (probability < 0.15) return 'Very unlikely';
  if (probability < 0.35) return 'Unlikely';
  if (probability < 0.5) return 'Less likely than not';
  if (probability < 0.65) return 'About as likely as not';
  if (probability < 0.85) return 'Likely';
  return 'Very likely';
}

export function inTen(probability: number): string {
  const rounded = Math.round(probability * 10);
  return `${Math.max(1, Math.min(9, rounded))} in 10`;
}

export function notChance(probability: number): string {
  return `${inTen(1 - probability)} it won't happen`;
}

export function areaLabel(area: ForecastArea): string {
  const labels: Record<ForecastArea, string> = {
    prices: 'Prices',
    money: 'Money',
    markets: 'Companies and markets',
    weather: 'Weather',
    jobs: 'Jobs and work',
    events: 'World events',
  };
  return labels[area];
}

export function deadlineLabel(iso: string, now: Date = new Date()): string {
  const deadline = new Date(iso);
  const deadlineDay = Date.UTC(deadline.getUTCFullYear(), deadline.getUTCMonth(), deadline.getUTCDate());
  const nowDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const daysAway = Math.round((deadlineDay - nowDay) / 86_400_000);

  if (daysAway === 0) return 'today';
  if (daysAway === 1) return 'tomorrow';

  return `by ${deadline.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })}`;
}

export function recordSentence(record: Pick<ForecastSummary, 'likely_total' | 'likely_hit'>): string {
  if (record.likely_total > 0) {
    return `Of our last ${record.likely_total} 'likely' calls, ${record.likely_hit} happened.`;
  }
  return 'No forecasts have been settled yet. The first results appear when their deadlines pass.';
}
