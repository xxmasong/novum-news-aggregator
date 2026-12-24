import { destroy, get, patch, post } from '@/services/ApiService';
import type { BoardCard, BoardFact, BoardItemResponse, BoardNote, BoardResponse, BoardStage } from '@/types/board';

const BASE = '/api/news/board';

export const fetchBoard = async () => ((await get(BASE)).data as { data: BoardResponse }).data;

export const fetchItem = async (id: number) => ((await get(`${BASE}/items/${id}`)).data as { data: BoardItemResponse }).data;

export const createItem = async (subject: string, stage?: BoardStage) =>
  ((await post(`${BASE}/items`, stage ? { subject, stage } : { subject })).data as { data: BoardCard }).data;

export const moveItem = async (id: number, stage: BoardStage, position?: number) =>
  ((await patch(`${BASE}/items/${id}`, position === undefined ? { stage } : { stage, position })).data as { data: BoardCard }).data;

export const deleteItem = async (id: number) => {
  await destroy(`${BASE}/items/${id}`);
};

export const addNote = async (itemId: number, body: string) =>
  ((await post(`${BASE}/items/${itemId}/notes`, { body })).data as { data: BoardNote }).data;

export const editNote = async (id: number, body: string) =>
  ((await patch(`${BASE}/notes/${id}`, { body })).data as { data: BoardNote }).data;

export const deleteNote = async (id: number) => {
  await destroy(`${BASE}/notes/${id}`);
};

export const addFact = async (itemId: number, text: string, articleId: number) =>
  ((await post(`${BASE}/items/${itemId}/facts`, { text, article_id: articleId })).data as { data: BoardFact }).data;

export const deleteFact = async (id: number) => {
  await destroy(`${BASE}/facts/${id}`);
};

/** A short, plain message for a failed board request. */
export function boardError(reason: any): string {
  const status = reason?.response?.status;
  if (status === 401) return 'Sign in as a board member to change the board.';
  if (status === 403) return 'You can read this board. Only owners and members can change it.';
  if (status === 404) return 'That item is no longer on the board.';
  if (status === 429) return 'That was a lot of changes in a minute. Wait a moment, then try again.';
  if (status === 422) {
    const errors = reason?.response?.data?.errors as Record<string, string[]> | undefined;
    const first = errors ? Object.values(errors)[0]?.[0] : undefined;
    return first || 'Check the details and try again.';
  }

  return 'Novum could not be reached. Check the connection and try again.';
}
