import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, MouseEvent } from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import qs from 'qs';
import Skeleton from '@/components/atoms/Skeleton';
import { selectStyle } from './selectStyle';
import { levelLabel, levelTone } from '@/lib/affected';
import type { AffectedTone } from '@/lib/affected';
import { eventLabel, STAGES, stageLabel, whenLabel } from '@/lib/board';
import { inTen } from '@/lib/forecast';
import {
  addFact,
  addNote,
  boardError,
  deleteFact,
  deleteItem,
  deleteNote,
  editNote,
  fetchItem,
  moveItem,
} from '@/services/BoardService';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import type { BoardCard, BoardItemDetail, BoardItemResponse, BoardStage } from '@/types/board';

type Props = {
  id: number;
  /** Called once the drawer closes, with the item's latest card (or null if unchanged) and whether it was removed. */
  onClose: (changed: BoardCard | null, removed: boolean) => void;
};

const toCard = (item: BoardItemDetail): BoardCard => ({
  id: item.id,
  subject: item.subject,
  stage: item.stage,
  position: item.position,
  notes_count: item.notes.length,
  facts_count: item.facts.length,
  forecasts: item.forecasts,
  affected_level: item.affected.level,
  updated_at: item.updated_at,
});

function BoardDrawer({ id, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<BoardItemResponse | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState<{ id: number; body: string } | null>(null);
  const [factText, setFactText] = useState('');
  const [factSource, setFactSource] = useState('');
  const removed = useRef(false);

  const item = data?.item ?? null;
  const canEdit = !!data?.can_edit;

  const load = useCallback(() => {
    let live = true;
    setError('');
    fetchItem(id)
      .then((next) => {
        if (!live) return;
        setData(next);
        setFactSource((current) => current || next.item.affected.sources[0]?.id || '');
      })
      .catch((reason) => {
        if (live) setError(boardError(reason));
      });

    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal?.();
  }, []);

  const close = () => dialog.current?.close();

  const onDialogClose = () => {
    onClose(item ? toCard(item) : null, removed.current);
  };

  const run = (action: () => Promise<unknown>, after?: () => void) => {
    setBusy(true);
    setNotice('');
    action()
      .then(() => {
        after?.();
        if (!removed.current) load();
      })
      .catch((reason) => setNotice(boardError(reason)))
      .finally(() => setBusy(false));
  };

  const onMove = (stage: BoardStage) => item && run(() => moveItem(item.id, stage));

  const onDelete = () => {
    if (!item || !window.confirm(`Remove ${item.subject} from the board? Its history is kept.`)) return;
    run(() => deleteItem(item.id), () => {
      removed.current = true;
      close();
    });
  };

  const onAddNote = (event: FormEvent) => {
    event.preventDefault();
    if (!item || !note.trim()) return;
    run(() => addNote(item.id, note.trim()), () => setNote(''));
  };

  const onSaveNote = (event: FormEvent) => {
    event.preventDefault();
    if (!editing || !editing.body.trim()) return;
    run(() => editNote(editing.id, editing.body.trim()), () => setEditing(null));
  };

  const onAddFact = (event: FormEvent) => {
    event.preventDefault();
    if (!item || factText.trim().length < 3 || !factSource) return;
    run(() => addFact(item.id, factText.trim(), Number(factSource)), () => setFactText(''));
  };

  return (
    <Dialog
      ref={dialog}
      aria-labelledby="board-drawer-title"
      onClose={onDialogClose}
      onClick={(event: MouseEvent) => {
        if (event.target === dialog.current) close();
      }}
    >
      <Panel>
        <Top>
          <div>
            <small>{item ? stageLabel(item.stage) : 'Research board'}</small>
            <h2 id="board-drawer-title">{item?.subject ?? 'Loading…'}</h2>
          </div>
          <button type="button" className="close" onClick={close} aria-label="Close">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </Top>

        {error && <Notice role="alert">{error}</Notice>}
        {!item && !error && (
          <Loading aria-busy="true">
            <span>Reading the item and recent news…</span>
            <Skeleton width="90%" />
            <Skeleton width="70%" />
          </Loading>
        )}

        {item && (
          <>
            {canEdit && (
              <Actions>
                <label>
                  <span>Move to</span>
                  <select value={item.stage} disabled={busy} onChange={(event) => onMove(event.target.value as BoardStage)}>
                    {STAGES.map((stage) => (
                      <option key={stage} value={stage}>{stageLabel(stage)}</option>
                    ))}
                  </select>
                </label>
                <button type="button" className="danger" disabled={busy} onClick={onDelete}>Remove</button>
              </Actions>
            )}
            {notice && <Notice role="alert">{notice}</Notice>}

            <Section aria-labelledby="drawer-affected-h">
              <h3 id="drawer-affected-h">Is it affected?</h3>
              <Summary>
                <LevelBadge $tone={levelTone(item.affected.level)}>{levelLabel(item.affected.level)}</LevelBadge>
                <p>{item.affected.summary}</p>
                {!!item.affected.watch && <p className="watch"><b>Watch next:</b> {item.affected.watch}</p>}
                <Link to={`/affected?${qs.stringify({ q: item.subject })}`}>See the full check with sources</Link>
              </Summary>
            </Section>

            <Section aria-labelledby="drawer-forecasts-h">
              <h3 id="drawer-forecasts-h">Related forecasts</h3>
              {item.forecasts.length > 0 ? (
                <LinkList>
                  {item.forecasts.map((forecast) => (
                    <li key={forecast.id}>
                      <Link to={`/forecast/${forecast.id}`}>
                        <span>{forecast.question}</span>
                        <b>{inTen(forecast.probability)}</b>
                      </Link>
                    </li>
                  ))}
                </LinkList>
              ) : (
                <p className="empty">No open forecast mentions {item.subject}.</p>
              )}
            </Section>

            <Section aria-labelledby="drawer-facts-h">
              <h3 id="drawer-facts-h">Facts</h3>
              {item.facts.length > 0 ? (
                <Facts>
                  {item.facts.map((fact) => (
                    <li key={fact.id}>
                      <p>{fact.text}</p>
                      <a href={fact.source.link} target="_blank" rel="noopener">
                        <small>{fact.source.outlet ?? 'Source'}</small>
                        <span>{fact.source.title}</span>
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                      {canEdit && (
                        <button type="button" className="ghost" disabled={busy} onClick={() => run(() => deleteFact(fact.id))}>
                          Remove fact
                        </button>
                      )}
                    </li>
                  ))}
                </Facts>
              ) : (
                <p className="empty">No facts yet. Every fact needs a source article.</p>
              )}
              {canEdit && (
                item.affected.sources.length > 0 ? (
                  <Stack onSubmit={onAddFact}>
                    <label htmlFor="fact-text">New fact</label>
                    <textarea id="fact-text" rows={2} maxLength={500} value={factText} onChange={(event) => setFactText(event.target.value)} />
                    <label htmlFor="fact-source">Source article</label>
                    <select id="fact-source" value={factSource} onChange={(event) => setFactSource(event.target.value)}>
                      {item.affected.sources.map((source) => (
                        <option key={source.id} value={source.id}>{source.outlet}: {source.title}</option>
                      ))}
                    </select>
                    <button type="submit" disabled={busy || factText.trim().length < 3 || !factSource}>Add fact</button>
                  </Stack>
                ) : (
                  <p className="empty">No recent articles mention {item.subject}, so there is nothing to cite yet.</p>
                )
              )}
            </Section>

            <Section aria-labelledby="drawer-notes-h">
              <h3 id="drawer-notes-h">Notes</h3>
              {item.notes.length > 0 ? (
                <Notes>
                  {item.notes.map((entry) => (
                    <li key={entry.id}>
                      {editing?.id === entry.id ? (
                        <Stack onSubmit={onSaveNote}>
                          <label htmlFor={`note-${entry.id}`} className="sr-only">Edit note</label>
                          <textarea
                            id={`note-${entry.id}`}
                            rows={3}
                            maxLength={2000}
                            value={editing.body}
                            onChange={(event) => setEditing({ id: entry.id, body: event.target.value })}
                          />
                          <div className="row">
                            <button type="submit" disabled={busy || !editing.body.trim()}>Save</button>
                            <button type="button" className="ghost" onClick={() => setEditing(null)}>Cancel</button>
                          </div>
                        </Stack>
                      ) : (
                        <>
                          <p>{entry.body}</p>
                          <small>{[entry.author, whenLabel(entry.created_at)].filter(Boolean).join(' · ')}</small>
                          {canEdit && (
                            <div className="row">
                              <button type="button" className="ghost" onClick={() => setEditing({ id: entry.id, body: entry.body })}>Edit</button>
                              <button type="button" className="ghost" disabled={busy} onClick={() => run(() => deleteNote(entry.id))}>Delete</button>
                            </div>
                          )}
                        </>
                      )}
                    </li>
                  ))}
                </Notes>
              ) : (
                <p className="empty">No notes yet.</p>
              )}
              {canEdit && (
                <Stack onSubmit={onAddNote}>
                  <label htmlFor="note-new" className="sr-only">New note</label>
                  <textarea id="note-new" rows={2} maxLength={2000} placeholder="Add a note for the team" value={note} onChange={(event) => setNote(event.target.value)} />
                  <button type="submit" disabled={busy || !note.trim()}>Add note</button>
                </Stack>
              )}
            </Section>

            <Section aria-labelledby="drawer-history-h">
              <h3 id="drawer-history-h">History</h3>
              <History>
                {item.history.map((event) => (
                  <li key={event.id}>
                    <span>{eventLabel(event)}</span>
                    <time dateTime={event.created_at ?? undefined}>{whenLabel(event.created_at)}</time>
                  </li>
                ))}
              </History>
            </Section>

            <Disclaimer>{data?.disclaimer} {item.affected.disclaimer}</Disclaimer>
          </>
        )}
      </Panel>
    </Dialog>
  );
}

const Dialog = styled.dialog`
  width: min(560px, 100vw);
  max-width: 100vw;
  height: 100dvh;
  max-height: 100dvh;
  margin: 0 0 0 auto;
  padding: 0;
  border: 0;
  border-left: 1px solid ${themedPalette.line};
  background: ${themedPalette.paper};
  color: ${themedPalette.ink};
  &::backdrop {
    background: rgba(0, 0, 0, 0.4);
  }
  &[open] {
    animation: board-drawer-in 0.28s var(--ease);
  }
  @keyframes board-drawer-in {
    from {
      transform: translateX(24px);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    &[open] {
      animation: none;
    }
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .empty {
    margin: 0;
    color: ${themedPalette.mute};
    font: 500 14px/1.5 ${fonts.sans};
  }
  a {
    text-decoration: none;
  }
  button {
    min-height: 44px;
    padding: 0 16px;
    border: 0;
    border-radius: 12px;
    background: ${themedPalette.ink};
    color: ${themedPalette.paper};
    font: 700 14px/1 ${fonts.sans};
    cursor: pointer;
    &:disabled {
      opacity: 0.35;
      cursor: default;
    }
    &:focus-visible {
      outline: 2px solid ${themedPalette.ink};
      outline-offset: 2px;
    }
  }
  button.ghost {
    border: 1px solid ${themedPalette.line};
    background: transparent;
    color: ${themedPalette.ink};
    font-weight: 600;
  }
  button.danger {
    border: 1px solid ${themedPalette.clash};
    background: transparent;
    color: ${themedPalette.clash};
  }
  ${media.phone} {
    width: 100vw;
    border-left: 0;
  }
`;

const Panel = styled.div`
  display: grid;
  gap: 4px;
  padding: 20px 22px 32px;
  ${media.phone} {
    padding: 14px 16px 28px;
  }
`;

const Top = styled.div`
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin: -20px -22px 0;
  padding: 20px 22px 12px;
  background: ${themedPalette.paper};
  small {
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  h2 {
    margin: 4px 0 0;
    font: 600 28px/1.1 ${fonts.serif};
    letter-spacing: -0.02em;
    overflow-wrap: anywhere;
  }
  button.close {
    flex: none;
    width: 44px;
    padding: 0;
    display: grid;
    place-items: center;
    border: 1px solid ${themedPalette.line};
    background: transparent;
    color: ${themedPalette.ink};
  }
  svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
  }
  ${media.phone} {
    margin: -14px -16px 0;
    padding: 14px 16px 10px;
  }
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
  margin-top: 8px;
  label {
    flex: 1;
    display: grid;
    gap: 6px;
    min-width: 180px;
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
  }
  select {
    ${selectStyle}
    width: 100%;
  }
`;

const Loading = styled.div`
  display: grid;
  gap: 10px;
  margin-top: 16px;
  padding: 18px;
  border-radius: 16px;
  background: ${themedPalette.soft};
  span {
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
  }
`;

const Notice = styled.p`
  margin: 12px 0 0;
  padding: 12px 16px;
  border-radius: 12px;
  background: ${themedPalette.soft};
  font: 500 15px/1.5 ${fonts.sans};
`;

const Section = styled.section`
  margin-top: 24px;
  h3 {
    margin: 0 0 10px;
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
`;

const Summary = styled.div`
  padding: 18px;
  border-radius: 16px;
  background: ${themedPalette.soft};
  p {
    margin: 10px 0 0;
    font: 500 19px/1.4 ${fonts.serif};
  }
  p.watch {
    font: 500 14px/1.5 ${fonts.sans};
    color: ${themedPalette.ink2};
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-top: 6px;
    color: ${themedPalette.cite};
    font: 600 14px/1.3 ${fonts.sans};
    &:hover {
      color: ${themedPalette.ink};
    }
  }
`;

const toneColor = (tone: AffectedTone) => ({
  strong: themedPalette.ink,
  medium: themedPalette.partial,
  weak: themedPalette.cite,
  neutral: themedPalette.mute,
}[tone]);

const toneBackground = (tone: AffectedTone) => ({
  strong: themedPalette.bg_element4,
  medium: themedPalette.partial_bg,
  weak: themedPalette.cite_bg,
  neutral: themedPalette.paper,
}[tone]);

const LevelBadge = styled.span<{ $tone: AffectedTone }>`
  display: inline-flex;
  align-items: center;
  min-height: 32px;
  padding: 6px 10px;
  border: 1px solid ${({ $tone }) => toneColor($tone)};
  border-radius: 8px;
  background: ${({ $tone }) => toneBackground($tone)};
  color: ${({ $tone }) => toneColor($tone)};
  font: 700 13px/1.2 ${fonts.sans};
`;

const LinkList = styled.ul`
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
  a {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    min-height: 44px;
    padding: 12px 14px;
    border: 1px solid ${themedPalette.line};
    border-radius: 12px;
    color: ${themedPalette.ink};
    font: 600 15px/1.4 ${fonts.sans};
    &:hover {
      border-color: ${themedPalette.ink2};
      background: ${themedPalette.soft};
    }
  }
  a b {
    flex: none;
    color: ${themedPalette.cite};
    font-size: 13px;
  }
`;

const Facts = styled.ul`
  display: grid;
  gap: 10px;
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
  li {
    display: grid;
    gap: 8px;
    padding: 14px;
    border: 1px solid ${themedPalette.line};
    border-radius: 14px;
  }
  p {
    margin: 0;
    font: 500 16px/1.5 ${fonts.serif};
  }
  a {
    display: grid;
    gap: 2px;
    min-height: 44px;
    align-content: center;
    color: ${themedPalette.ink};
    &:hover span {
      color: ${themedPalette.cite};
    }
  }
  small {
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
  }
  a span {
    font: 600 15px/1.35 ${fonts.sans};
  }
  button {
    justify-self: start;
  }
`;

const Notes = styled.ul`
  display: grid;
  gap: 10px;
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
  li {
    display: grid;
    gap: 6px;
    padding: 14px;
    border-radius: 14px;
    background: ${themedPalette.soft};
  }
  p {
    margin: 0;
    font: 500 15px/1.5 ${fonts.sans};
    white-space: pre-wrap;
  }
  small {
    color: ${themedPalette.mute};
    font: 500 13px/1.3 ${fonts.sans};
  }
  .row {
    display: flex;
    gap: 8px;
  }
`;

const Stack = styled.form`
  display: grid;
  gap: 8px;
  label {
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
  }
  textarea {
    min-height: 66px;
    padding: 11px 14px;
    border: 1px solid ${themedPalette.line};
    border-radius: 12px;
    background: ${themedPalette.paper};
    color: ${themedPalette.ink};
    font: 500 15px/1.45 ${fonts.sans};
    resize: vertical;
    &:focus {
      outline: 0;
      border-color: ${themedPalette.ink};
      box-shadow: 0 0 0 3px ${themedPalette.cite_bg};
    }
  }
  select {
    ${selectStyle}
    width: 100%;
    text-overflow: ellipsis;
  }
  > button {
    justify-self: start;
  }
  .row {
    display: flex;
    gap: 8px;
  }
`;

const History = styled.ol`
  display: grid;
  gap: 0;
  margin: 0;
  padding: 0;
  list-style: none;
  li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 0;
    border-bottom: 1px solid ${themedPalette.line};
    font: 500 14px/1.45 ${fonts.sans};
  }
  time {
    flex: none;
    color: ${themedPalette.mute};
    font-size: 13px;
  }
`;

const Disclaimer = styled.p`
  margin: 24px 0 0;
  color: ${themedPalette.mute};
  font: 500 13px/1.5 ${fonts.sans};
`;

export default BoardDrawer;
