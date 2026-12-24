export type AffectedLevel = 'high' | 'moderate' | 'low' | 'none' | 'unclear';

export type AffectedStep = {
  text: string;
  cites: string[];
};

export type AffectedSource = {
  id: string;
  outlet: string;
  title: string;
  link: string;
  publishedAt: string;
};

export type AffectedForecast = {
  id: number;
  question: string;
  probability: number;
  deadline_at: string;
};

export type AffectedResponse = {
  subject: string;
  level: AffectedLevel;
  summary: string;
  steps: AffectedStep[];
  watch: string;
  sources: AffectedSource[];
  forecasts: AffectedForecast[];
  disclaimer: string;
};

export type AffectedApiResponse = {
  data: AffectedResponse;
};

