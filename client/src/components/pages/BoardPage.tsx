import { useCallback, useEffect, useState } from 'react';
import type { DragEvent, FormEvent } from 'react';
import styled from 'styled-components';
import Skeleton from '@/components/atoms/Skeleton';
import BoardDrawer from '@/components/organisms/board/BoardDrawer';
import { selectStyle } from '@/components/organisms/board/selectStyle';
import { cleanSubject, levelLabel } from '@/lib/affected';
import { countLabel, moveCard, removeCard, replaceCard, STAGES, stageLabel } from '@/lib/board';
import { boardError, createItem, fetchBoard, moveItem } from '@/services/BoardService';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import type { BoardCard, BoardColumn, BoardResponse, BoardStage } from '@/types/board';

const canHover = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

function BoardPage() {
  const [board, setBoard] = useState<BoardResponse | null>(null);
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState('');
  const [subject, setSubject] = useState('');
  const [adding, setAdding] = useState(false);
  const [phoneStage, setPhoneStage] = useState<BoardStage>('watching');
  const [openId, setOpenId] = useState<number | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const [requestKey, setRequestKey] = useState(0);
  const [draggable] = useState(canHover);

  const canEdit = !!board?.can_edit;

  const load = useCallback(() => {
    let live = true;
    setLoading(true);
    setLoadError(false);
    fetchBoard()
      .then((data) => {
        if (!live) return;
        setBoard(data);
        setColumns(data.stages);
      })
      .catch(() => {
        if (live) setLoadError(true);
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, []);

  useEffect(() => load(), [load, requestKey]);

  const move = useCallback(
    (card: BoardCard, to: BoardStage, position?: number) => {
      const before = columns;
      setColumns((current) => moveCard(current, card.id, to, position));
      setNotice('');
      moveItem(card.id, to, position)
        .then((saved) => setColumns((current) => replaceCard(current, saved)))
        .catch((reason) => {
          setColumns(before);
          setNotice(boardError(reason));
        });
    },
    [columns],
  );

  const onAdd = (event: FormEvent) => {
    event.preventDefault();
    const next = cleanSubject(subject);
    if (next.length < 2) return;
    setAdding(true);
    setNotice('');
    createItem(next, phoneStage)
      .then((card) => {
        setColumns((current) => current.map((column) => (column.key === card.stage ? { ...column, items: [...column.items, card] } : column)));
        setSubject('');
      })
      .catch((reason) => setNotice(boardError(reason)))
      .finally(() => setAdding(false));
  };

  const onDrop = (event: DragEvent, to: BoardStage, position?: number) => {
    event.preventDefault();
    event.stopPropagation();
    const card = columns.flatMap((column) => column.items).find((item) => item.id === dragId);
    setDragId(null);
    if (card) move(card, to, position);
  };

  const onClosed = useCallback((changed: BoardCard | null, removed: boolean) => {
    setOpenId(null);
    if (removed && changed) setColumns((current) => removeCard(current, changed.id));
    else if (changed) setColumns((current) => (current.some((c) => c.items.some((i) => i.id === changed.id && i.stage !== changed.stage))
      ? moveCard(current, changed.id, changed.stage, changed.position)
      : replaceCard(current, changed)));
  }, []);

  return (
    <Block>
      <h1>Research board</h1>
      <p className="lede">
        The team's companies and subjects, from Watching to Prediction. Open one to see its notes, facts with sources,
        related forecasts and whether recent news says it is affected.
      </p>

      {board && !canEdit && (
        <ReadOnly role="status">You can read this board. Only owners and members can change it.</ReadOnly>
      )}

      {canEdit && (
        <AddForm onSubmit={onAdd}>
          <label htmlFor="board-subject" className="sr-only">Company or subject to add</label>
          <input
            id="board-subject"
            value={subject}
            maxLength={60}
            placeholder="Add a company or subject"
            autoComplete="off"
            onChange={(event) => setSubject(event.target.value)}
          />
          <button type="submit" disabled={cleanSubject(subject).length < 2 || adding}>Add</button>
        </AddForm>
      )}

      {notice && (
        <Notice role="alert">
          <p>{notice}</p>
        </Notice>
      )}

      <PhonePicker>
        <label htmlFor="board-stage">Stage</label>
        <select id="board-stage" value={phoneStage} onChange={(event) => setPhoneStage(event.target.value as BoardStage)}>
          {(columns.length ? columns : STAGES.map((key) => ({ key, label: stageLabel(key), items: [] }))).map((column) => (
            <option key={column.key} value={column.key}>
              {column.label} ({column.items.length})
            </option>
          ))}
        </select>
      </PhonePicker>

      <div aria-live="polite" aria-busy={loading}>
        {loading && !board && (
          <Columns>
            {STAGES.map((stage) => (
              <Column key={stage} data-active={stage === phoneStage ? '' : undefined}>
                <h2>{stageLabel(stage)}</h2>
                <Skeleton width="92%" />
                <Skeleton width="70%" />
              </Column>
            ))}
          </Columns>
        )}

        {!loading && loadError && (
          <Notice role="alert">
            <p>Novum could not load the board. Check the connection and try again.</p>
            <button type="button" onClick={() => setRequestKey((key) => key + 1)}>Try again</button>
          </Notice>
        )}

        {board && (
          <Columns>
            {columns.map((column) => (
              <Column
                key={column.key}
                aria-labelledby={`stage-${column.key}`}
                data-active={column.key === phoneStage ? '' : undefined}
                data-drop={dragId !== null ? '' : undefined}
                onDragOver={draggable && canEdit ? (event: DragEvent) => event.preventDefault() : undefined}
                onDrop={draggable && canEdit ? (event: DragEvent) => onDrop(event, column.key) : undefined}
              >
                <h2 id={`stage-${column.key}`}>
                  {column.label} <span>{column.items.length}</span>
                </h2>
                {column.items.length === 0 && <p className="empty">Nothing here yet.</p>}
                <ol>
                  {column.items.map((card, index) => (
                    <Card
                      key={card.id}
                      draggable={draggable && canEdit}
                      data-dragging={dragId === card.id ? '' : undefined}
                      onDragStart={(event: DragEvent) => {
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', String(card.id));
                        setDragId(card.id);
                      }}
                      onDragEnd={() => setDragId(null)}
                      onDragOver={draggable && canEdit ? (event: DragEvent) => event.preventDefault() : undefined}
                      onDrop={draggable && canEdit ? (event: DragEvent) => onDrop(event, column.key, index) : undefined}
                    >
                      <button type="button" className="open" onClick={() => setOpenId(card.id)}>
                        <b>{card.subject}</b>
                        <span className="meta">
                          {countLabel(card.facts_count, 'fact', 'facts')} · {countLabel(card.notes_count, 'note', 'notes')}
                          {card.forecasts.length > 0 && <> · {countLabel(card.forecasts.length, 'forecast', 'forecasts')}</>}
                        </span>
                        {card.affected_level && <span className="level">{levelLabel(card.affected_level)}</span>}
                      </button>
                      {canEdit && (
                        <label className="move">
                          <span className="sr-only">Move {card.subject} to</span>
                          <select
                            value={card.stage}
                            onChange={(event) => move(card, event.target.value as BoardStage)}
                          >
                            {STAGES.map((stage) => (
                              <option key={stage} value={stage} disabled={stage === card.stage}>
                                {stage === card.stage ? `Move to… (now ${stageLabel(stage)})` : stageLabel(stage)}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </Card>
                  ))}
                </ol>
              </Column>
            ))}
          </Columns>
        )}
      </div>

      {board && <Disclaimer>{board.disclaimer}</Disclaimer>}

      {openId !== null && <BoardDrawer id={openId} onClose={onClosed} />}
    </Block>
  );
}

const Block = styled.main`
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 32px 28px 48px;
  > h1,
  > .lede,
  > form {
    max-width: 760px;
  }
  h1 {
    margin: 0 0 6px;
    font-size: clamp(2.125rem, 1.4rem + 3vw, 3.25rem);
    line-height: 0.98;
    letter-spacing: -0.03em;
  }
  .lede {
    margin: 0 0 20px;
    color: ${themedPalette.mute};
    font-size: 15px;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  a {
    text-decoration: none;
  }
  @media (max-width: 520px) {
    padding: 16px 16px 40px;
  }
`;

const ReadOnly = styled.p`
  max-width: 760px;
  margin: 0 0 16px;
  padding: 12px 16px;
  border-radius: 12px;
  background: ${themedPalette.soft};
  color: ${themedPalette.ink2};
  font: 500 14px/1.5 ${fonts.sans};
`;

const AddForm = styled.form`
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 6px 6px 6px 16px;
  border: 1px solid ${themedPalette.line};
  border-radius: 16px;
  background: ${themedPalette.paper};
  transition: border-color 0.2s var(--ease), box-shadow 0.2s var(--ease);
  &:focus-within {
    border-color: ${themedPalette.ink};
    box-shadow: 0 0 0 3px ${themedPalette.cite_bg};
  }
  input {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    padding: 11px 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: ${themedPalette.ink};
    font: 500 17px/1.4 ${fonts.sans};
    &::placeholder {
      color: ${themedPalette.mute};
    }
  }
  button {
    flex: none;
    min-width: 76px;
    height: 44px;
    padding: 0 16px;
    border: 0;
    border-radius: 12px;
    background: ${themedPalette.ink};
    color: ${themedPalette.paper};
    font: 700 14px/1 ${fonts.sans};
    cursor: pointer;
    transition: opacity 0.2s var(--ease);
    &:disabled {
      opacity: 0.35;
      cursor: default;
    }
  }
`;

const Notice = styled.div`
  max-width: 760px;
  margin-top: 16px;
  padding: 16px 20px;
  border-radius: 16px;
  background: ${themedPalette.soft};
  p {
    margin: 0;
    font: 500 16px/1.5 ${fonts.sans};
  }
  button {
    min-height: 44px;
    margin-top: 12px;
    padding: 0 18px;
    border: 1px solid ${themedPalette.ink};
    border-radius: 12px;
    background: transparent;
    color: ${themedPalette.ink};
    font: 600 15px/1 ${fonts.sans};
    cursor: pointer;
  }
`;

const PhonePicker = styled.div`
  display: none;
  ${media.phone} {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 20px;
    label {
      color: ${themedPalette.mute};
      font: 600 13px/1.3 ${fonts.sans};
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    select {
      ${selectStyle}
      flex: 1;
      font-size: 15px;
    }
  }
`;

const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-top: 24px;
  ${media.tablet} {
    grid-template-columns: repeat(4, minmax(240px, 1fr));
    overflow-x: auto;
    padding-bottom: 8px;
    scroll-snap-type: x proximity;
  }
  ${media.phone} {
    grid-template-columns: minmax(0, 1fr);
    overflow: visible;
    margin-top: 14px;
  }
`;

const Column = styled.section`
  min-width: 0;
  padding: 14px;
  border-radius: 16px;
  background: ${themedPalette.soft};
  scroll-snap-align: start;
  transition: box-shadow 0.2s var(--ease);
  &[data-drop]:hover {
    box-shadow: inset 0 0 0 2px ${themedPalette.line};
  }
  h2 {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 0 0 12px;
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  h2 span {
    min-width: 24px;
    padding: 2px 8px;
    border-radius: 8px;
    background: ${themedPalette.paper};
    color: ${themedPalette.ink2};
    text-align: center;
    letter-spacing: 0;
  }
  ol {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .empty {
    margin: 0 0 4px;
    color: ${themedPalette.mute};
    font: 500 14px/1.5 ${fonts.sans};
  }
  ${media.phone} {
    &:not([data-active]) {
      display: none;
    }
    h2 {
      display: none;
    }
  }
`;

const Card = styled.li`
  display: grid;
  gap: 8px;
  padding: 6px;
  border: 1px solid ${themedPalette.line};
  border-radius: 14px;
  background: ${themedPalette.paper};
  transition: border-color 0.2s var(--ease), opacity 0.2s var(--ease);
  &:hover {
    border-color: ${themedPalette.ink2};
  }
  &[draggable='true'] {
    cursor: grab;
  }
  &[data-dragging] {
    opacity: 0.45;
  }
  .open {
    display: grid;
    gap: 6px;
    min-height: 44px;
    padding: 8px 10px;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: ${themedPalette.ink};
    text-align: left;
    cursor: pointer;
    &:hover {
      background: ${themedPalette.soft};
    }
    &:focus-visible {
      outline: 2px solid ${themedPalette.ink};
      outline-offset: 2px;
    }
  }
  .open b {
    font: 600 17px/1.3 ${fonts.serif};
    overflow-wrap: anywhere;
  }
  .meta {
    color: ${themedPalette.mute};
    font: 500 13px/1.4 ${fonts.sans};
  }
  .level {
    justify-self: start;
    padding: 4px 8px;
    border-radius: 8px;
    background: ${themedPalette.cite_bg};
    color: ${themedPalette.cite};
    font: 700 13px/1.2 ${fonts.sans};
  }
  .move select {
    ${selectStyle}
    width: 100%;
    font-size: 13px;
  }
`;

const Disclaimer = styled.p`
  max-width: 760px;
  margin: 24px 0 0;
  color: ${themedPalette.mute};
  font: 500 13px/1.5 ${fonts.sans};
`;

export default BoardPage;
