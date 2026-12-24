import React from 'react';
import styled from 'styled-components';
import { themedPalette } from '@/styles/themes';

export type AgreementBarProps = {
  shared: number;
  partial: number;
  disputed: number;
};

/** "4 facts agreed · 1 in dispute", leaving out the zero counts. */
export function agreementLabel({ shared, partial, disputed }: AgreementBarProps) {
  const parts: string[] = [];
  // Only the first count names the noun: "3 facts partly agreed · 1 in dispute".
  const count = (n: number) => (parts.length ? `${n}` : `${n} ${n === 1 ? 'fact' : 'facts'}`);
  if (shared) parts.push(`${count(shared)} agreed`);
  if (partial) parts.push(`${count(partial)} partly agreed`);
  if (disputed) parts.push(`${count(disputed)} in dispute`);
  return parts.join(' · ');
}

/** Shared, partial and disputed facts as one bar and a line of text. */
function AgreementBar({ shared, partial, disputed }: AgreementBarProps) {
  if (shared + partial + disputed === 0) return null;
  return (
    <Block>
      <div className="bar" aria-hidden="true">
        {shared > 0 && <span style={{ flex: shared, background: themedPalette.agree }} />}
        {partial > 0 && <span style={{ flex: partial, background: themedPalette.partial }} />}
        {disputed > 0 && <span style={{ flex: disputed, background: themedPalette.clash }} />}
      </div>
      <small>{agreementLabel({ shared, partial, disputed })}</small>
    </Block>
  );
}

const Block = styled.div`
  display: grid;
  gap: 6px;
  .bar {
    display: flex;
    gap: 3px;
    height: 6px;
    border-radius: 9px;
    overflow: hidden;
  }
  .bar span {
    display: block;
  }
  small {
    font-size: 13px;
    color: ${themedPalette.mute};
  }
`;

export default React.memo(AgreementBar);
