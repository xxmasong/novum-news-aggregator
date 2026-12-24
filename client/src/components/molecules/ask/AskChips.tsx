import React from 'react';
import styled from 'styled-components';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';

export type AskChipsProps = {
  label: string;
  items: { label: string; q: string }[];
  onPick: (q: string) => void;
};

/** A row of question chips; scrolls sideways on a phone. */
function AskChips({ label, items, onPick }: AskChipsProps) {
  if (!items.length) return null;
  return (
    <Block aria-label={label}>
      <h2>{label}</h2>
      <ul>
        {items.map((item) => (
          <li key={item.q}>
            <button type="button" onClick={() => onPick(item.q)} title={item.q}>
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </Block>
  );
}

const Block = styled.section`
  margin-top: 20px;
  h2 {
    margin: 0 0 8px;
    font: 600 12px/1.3 ${fonts.sans};
    color: ${themedPalette.mute};
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  button {
    min-height: 44px;
    max-width: 100%;
    padding: 10px 16px;
    border: 1px solid ${themedPalette.line};
    border-radius: 22px;
    background: ${themedPalette.paper};
    color: ${themedPalette.ink};
    font: 500 15px/1.3 ${fonts.sans};
    text-align: left;
    cursor: pointer;
    transition: background-color 0.2s var(--ease), border-color 0.2s var(--ease);
    &:hover {
      background: ${themedPalette.soft};
      border-color: ${themedPalette.ink2};
    }
  }
  ${media.phone} {
    ul {
      flex-wrap: nowrap;
      overflow-x: auto;
      scroll-snap-type: x proximity;
      scrollbar-width: none;
      margin: 0 -16px;
      padding: 0 16px 4px;
      &::-webkit-scrollbar {
        display: none;
      }
    }
    li {
      flex: none;
      scroll-snap-align: start;
      max-width: 80vw;
    }
    button {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      width: 100%;
    }
  }
`;

export default React.memo(AskChips);
