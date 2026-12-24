import React, { useEffect, useState } from 'react';
import styled from 'styled-components';
import { fonts, themedPalette } from '@/styles/themes';
import { ASK_MAX, ASK_MIN } from '@/services/AskService';

export type AskFormProps = {
  initial?: string;
  busy?: boolean;
  onAsk: (q: string) => void;
};

/** The question box: one line that grows, and a send button. */
function AskForm({ initial = '', busy, onAsk }: AskFormProps) {
  const [value, setValue] = useState(initial);
  useEffect(() => setValue(initial), [initial]);
  const q = value.trim();
  const ready = q.length >= ASK_MIN && !busy;

  return (
    <Form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onAsk(q);
      }}
    >
      <label htmlFor="ask-q" className="sr-only">Your question</label>
      <textarea
        id="ask-q"
        rows={1}
        value={value}
        maxLength={ASK_MAX}
        placeholder="Ask about today's news"
        autoComplete="off"
        enterKeyHint="send"
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (ready) onAsk(q);
          }
        }}
      />
      <button type="submit" disabled={!ready} aria-label="Ask">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>
    </Form>
  );
}

const Form = styled.form`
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
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  textarea {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    max-height: 160px;
    padding: 11px 0;
    border: 0;
    outline: 0;
    resize: none;
    field-sizing: content;
    background: transparent;
    color: ${themedPalette.ink};
    font: 500 17px/1.4 ${fonts.sans};
    &::placeholder {
      color: ${themedPalette.mute};
    }
  }
  button {
    flex: none;
    width: 44px;
    height: 44px;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 12px;
    background: ${themedPalette.ink};
    color: ${themedPalette.paper};
    cursor: pointer;
    transition: opacity 0.2s var(--ease);
    &:disabled {
      opacity: 0.35;
      cursor: default;
    }
    svg {
      width: 22px;
      height: 22px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  }
`;

export default React.memo(AskForm);
