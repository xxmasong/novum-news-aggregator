import { describe, expect, it } from 'vitest';
import { countLabel, eventLabel, isStage, moveCard, removeCard, stageLabel, STAGES, whenLabel } from './board';
import type { BoardCard, BoardColumn, BoardStage } from '@/types/board';

const card = (id: number, subject: string, stage: BoardStage, position: number): BoardCard => ({
  id,
  subject,
  stage,
  position,
  notes_count: 0,
  facts_count: 0,
  forecasts: [],
  affected_level: null,
  updated_at: null,
});

const board = (): BoardColumn[] => [
  { key: 'watching', label: 'Watching', items: [card(1, 'Iran', 'watching', 0), card(2, 'Oman', 'watching', 1), card(3, 'Chile', 'watching', 2)] },
  { key: 'researching', label: 'Researching', items: [card(4, 'Shell', 'researching', 0)] },
  { key: 'affected', label: 'Affected', items: [] },
  { key: 'prediction', label: 'Prediction', items: [] },
];

const subjects = (columns: BoardColumn[], key: BoardStage) => columns.find((c) => c.key === key)!.items.map((i) => i.subject);

describe('board stages', () => {
  it('has the four stages in order with labels', () => {
    expect(STAGES.map(stageLabel)).toEqual(['Watching', 'Researching', 'Affected', 'Prediction']);
    expect(isStage('affected')).toBe(true);
    expect(isStage('sold')).toBe(false);
  });
});

describe('moveCard', () => {
  it('moves a card to the end of another stage and renumbers both columns', () => {
    const next = moveCard(board(), 1, 'researching');
    expect(subjects(next, 'watching')).toEqual(['Oman', 'Chile']);
    expect(subjects(next, 'researching')).toEqual(['Shell', 'Iran']);
    expect(next[0].items.map((i) => i.position)).toEqual([0, 1]);
    expect(next[1].items[1]).toMatchObject({ stage: 'researching', position: 1 });
  });

  it('reorders inside a stage and clamps the position', () => {
    expect(subjects(moveCard(board(), 3, 'watching', 0), 'watching')).toEqual(['Chile', 'Iran', 'Oman']);
    expect(subjects(moveCard(board(), 1, 'watching', 99), 'watching')).toEqual(['Oman', 'Chile', 'Iran']);
  });

  it('leaves the board alone for an unknown card', () => {
    const columns = board();
    expect(moveCard(columns, 99, 'affected')).toBe(columns);
  });

  it('removes a card and renumbers its column', () => {
    const next = removeCard(board(), 2);
    expect(subjects(next, 'watching')).toEqual(['Iran', 'Chile']);
    expect(next[0].items.map((i) => i.position)).toEqual([0, 1]);
  });
});

describe('labels', () => {
  it('describes history rows in plain words', () => {
    const event = (action: string, payload: Record<string, unknown>) => ({ id: 1, item_id: 1, action, actor: 'Ana', payload, created_at: null });
    expect(eventLabel(event('moved', { subject: 'Iran', from: 'watching', to: 'affected' }))).toBe('Ana moved Iran from Watching to Affected');
    expect(eventLabel(event('moved', { subject: 'Iran', from: 'watching', to: 'watching' }))).toBe('Ana reordered Iran in Watching');
    expect(eventLabel(event('created', { subject: 'Oman', stage: 'watching' }))).toBe('Ana added Oman to Watching');
    expect(eventLabel({ ...event('deleted', { subject: 'Oman' }), actor: null })).toBe('Someone removed Oman from the board');
    expect(eventLabel(event('fact_added', {}))).toBe('Ana added a fact with a source');
  });

  it('counts with the right noun', () => {
    expect(countLabel(1, 'note', 'notes')).toBe('1 note');
    expect(countLabel(3, 'note', 'notes')).toBe('3 notes');
  });

  it('formats a missing or bad date as empty', () => {
    expect(whenLabel(null)).toBe('');
    expect(whenLabel('nope')).toBe('');
    expect(whenLabel('2026-12-22T12:00:00Z', 'en-US')).toMatch(/Dec 22/);
  });
});
