import type { AffectedForecast, AffectedLevel, AffectedResponse } from '@/types/affected';

export type BoardStage = 'watching' | 'researching' | 'affected' | 'prediction';
export type BoardRole = 'owner' | 'member' | 'viewer';

export type BoardCard = {
  id: number;
  subject: string;
  stage: BoardStage;
  position: number;
  notes_count: number;
  facts_count: number;
  forecasts: AffectedForecast[];
  affected_level: AffectedLevel | null;
  updated_at: string | null;
};

export type BoardColumn = {
  key: BoardStage;
  label: string;
  items: BoardCard[];
};

export type BoardMeta = {
  board: { id: number; name: string };
  role: BoardRole;
  can_edit: boolean;
};

export type BoardResponse = BoardMeta & {
  stages: BoardColumn[];
  disclaimer: string;
};

export type BoardNote = {
  id: number;
  body: string;
  author: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type BoardFact = {
  id: number;
  text: string;
  source: {
    article_id: string;
    title: string;
    outlet: string | null;
    link: string;
  };
  created_at: string | null;
};

export type BoardEventAction =
  | 'created'
  | 'moved'
  | 'deleted'
  | 'note_added'
  | 'note_edited'
  | 'note_removed'
  | 'fact_added'
  | 'fact_removed';

export type BoardEvent = {
  id: number;
  item_id: number | null;
  action: BoardEventAction | string;
  actor: string | null;
  payload: Record<string, unknown>;
  created_at: string | null;
};

export type BoardItemDetail = BoardCard & {
  created_by: string | null;
  notes: BoardNote[];
  facts: BoardFact[];
  affected: AffectedResponse;
  history: BoardEvent[];
};

export type BoardItemResponse = BoardMeta & {
  item: BoardItemDetail;
  disclaimer: string;
};
