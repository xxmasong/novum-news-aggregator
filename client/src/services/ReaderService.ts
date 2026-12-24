import { destroy, get, post } from './ApiService';
import type { Follow, SavedStory } from '@/lib/reader';
import type { Story } from '@/types/story';

const mainRoute = '/api/account';

/** Sends this device's follows and saved stories; returns the account's merged lists. */
export const sync = async (follows: Follow[], saved: SavedStory[]): Promise<{ follows: Follow[]; saved: SavedStory[] } | null> => {
  try {
    const response = await post(`${mainRoute}/reader/sync`, {
      follows: follows.map(({ kind, value }) => ({ kind, value })),
      saved: saved.map(({ id, savedAt, story }) => ({ id, savedAt, story })),
    });
    if (response.status === 200 && Array.isArray(response.data?.follows) && Array.isArray(response.data?.saved)) {
      return { follows: response.data.follows, saved: response.data.saved };
    }
  } catch (e: any) {
    // Do Nothing
  }
  return null;
};

export const follow = async (f: Follow) => {
  try {
    await post(`${mainRoute}/follows`, { kind: f.kind, value: f.value });
    return true;
  } catch (e: any) {
    return false;
  }
};

export const unfollow = async (f: Pick<Follow, 'kind' | 'value'>) => {
  try {
    await destroy(`${mainRoute}/follows/${encodeURIComponent(f.kind)}/${encodeURIComponent(f.value)}`);
    return true;
  } catch (e: any) {
    return false;
  }
};

export const save = async (id: string, story: Story) => {
  try {
    await post(`${mainRoute}/saved`, { id, story });
    return true;
  } catch (e: any) {
    return false;
  }
};

export const unsave = async (id: string) => {
  try {
    await destroy(`${mainRoute}/saved/${encodeURIComponent(id)}`);
    return true;
  } catch (e: any) {
    return false;
  }
};

export type FeedState = 'ok' | 'failing' | 'unchecked';

export type IngestStatus = {
  state: 'ok' | 'degraded' | 'stale' | 'down' | 'unknown';
  checkedAt: string;
  lastIngestAt: string | null;
  staleAfterMinutes: number;
  feeds: {
    total: number;
    ok: number;
    failing: number;
    unchecked: number;
    list: {
      outlet: string;
      category: string;
      url: string;
      state: FeedState;
      lastSuccessAt: string | null;
      lastErrorAt: string | null;
      error: string | null;
    }[];
  };
  last24h: { articles: number; stories: number };
  totals: { articles: number; stories: number };
};

export const status = async (): Promise<IngestStatus | null> => {
  try {
    const response = await get('/api/news/status');
    if (response.status === 200 && response.data?.feeds) return response.data;
  } catch (e: any) {
    // Do Nothing
  }
  return null;
};
