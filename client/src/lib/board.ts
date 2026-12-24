import type { BoardCard, BoardColumn, BoardEvent, BoardStage } from '@/types/board';

export const STAGES: BoardStage[] = ['watching', 'researching', 'affected', 'prediction'];

export function stageLabel(stage: BoardStage): string {
  const labels: Record<BoardStage, string> = {
    watching: 'Watching',
    researching: 'Researching',
    affected: 'Affected',
    prediction: 'Prediction',
  };

  return labels[stage];
}

export function isStage(value: unknown): value is BoardStage {
  return typeof value === 'string' && (STAGES as string[]).includes(value);
}

/**
 * Moves a card to a stage and position the way the server does: out of its column,
 * into the target at `position` (clamped; end of the column when left out), then renumbered.
 */
export function moveCard(columns: BoardColumn[], id: number, to: BoardStage, position?: number): BoardColumn[] {
  const card = columns.flatMap((column) => column.items).find((item) => item.id === id);
  if (!card) return columns;

  return columns.map((column) => {
    let items = column.items.filter((item) => item.id !== id);
    if (column.key === to) {
      const at = Math.max(0, Math.min(position ?? items.length, items.length));
      items = [...items.slice(0, at), { ...card, stage: to }, ...items.slice(at)];
    }
    if (column.key !== to && column.key !== card.stage) return column;

    return { ...column, items: items.map((item, index) => ({ ...item, position: index })) };
  });
}

export function removeCard(columns: BoardColumn[], id: number): BoardColumn[] {
  return columns.map((column) =>
    column.items.some((item) => item.id === id)
      ? { ...column, items: column.items.filter((item) => item.id !== id).map((item, index) => ({ ...item, position: index })) }
      : column,
  );
}

export function replaceCard(columns: BoardColumn[], card: BoardCard): BoardColumn[] {
  return columns.map((column) => ({
    ...column,
    items: column.items.map((item) => (item.id === card.id ? { ...item, ...card } : item)),
  }));
}

export function countLabel(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** One plain sentence for a history row. */
export function eventLabel(event: BoardEvent): string {
  const who = event.actor ?? 'Someone';
  const payload = event.payload ?? {};
  const subject = typeof payload.subject === 'string' ? payload.subject : 'an item';
  const stage = (value: unknown) => (isStage(value) ? stageLabel(value) : 'another stage');

  switch (event.action) {
    case 'created':
      return `${who} added ${subject} to ${stage(payload.stage)}`;
    case 'moved':
      return payload.from === payload.to
        ? `${who} reordered ${subject} in ${stage(payload.to)}`
        : `${who} moved ${subject} from ${stage(payload.from)} to ${stage(payload.to)}`;
    case 'deleted':
      return `${who} removed ${subject} from the board`;
    case 'note_added':
      return `${who} added a note`;
    case 'note_edited':
      return `${who} edited a note`;
    case 'note_removed':
      return `${who} removed a note`;
    case 'fact_added':
      return `${who} added a fact with a source`;
    case 'fact_removed':
      return `${who} removed a fact`;
    default:
      return `${who} changed ${subject}`;
  }
}

/** Short date and time in the reader's locale, or '' for a missing date. */
export function whenLabel(iso: string | null, locale?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleString(locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}
