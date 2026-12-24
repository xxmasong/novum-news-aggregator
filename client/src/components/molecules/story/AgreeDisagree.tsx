import React from 'react';
import styled from 'styled-components';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { Cited, Story } from '@/types/story';
import { Cites, outletsFor, Panel } from './StoryParts';

export type AgreeDisagreeProps = {
  story: Story;
  active?: string | null;
  onCite?: (id: string) => void;
};

/** What most outlets report, what only some do, and where they clash. */
function AgreeDisagree({ story, active, onCite }: AgreeDisagreeProps) {
  const agreement = story.agreement;
  if (!agreement) return null;
  const { shared, partial, disputed } = agreement;
  if (!shared.length && !partial.length && !disputed.length) return null;

  const item = (c: Cited, i: number) => (
    <li key={i}>
      {c.text}
      <Cites story={story} cites={c.cites} active={active} onCite={onCite} />
      <small>{outletsFor(story, c.cites)}</small>
    </li>
  );

  return (
    <Panel aria-labelledby="agree-h">
      <h2 id="agree-h">Agree vs. disagree</h2>
      <small>What most outlets report, what only some do, and where they clash.</small>
      <Columns>
        <div className="col">
          <h3><i style={{ background: themedPalette.agree }} />Most outlets report</h3>
          {shared.length ? <ul>{shared.map(item)}</ul> : <p className="none">Nothing all of them share yet.</p>}
        </div>
        <div className="col">
          <h3><i style={{ background: themedPalette.partial }} />Only some report</h3>
          {partial.length ? <ul>{partial.map(item)}</ul> : <p className="none">Every fact is widely reported.</p>}
        </div>
        <div className="col">
          <h3><i style={{ background: themedPalette.clash }} />Contradict</h3>
          {disputed.length ? (
            disputed.map((d, i) => (
              <div className="vs" key={i}>
                <b>{d.text}</b>
                {d.sides.map((side, j) => (
                  <React.Fragment key={j}>
                    <span>
                      {j > 0 && <b className="versus">vs. </b>}
                      {side.text}
                      <Cites story={story} cites={side.cites} active={active} onCite={onCite} />
                    </span>
                    <small>{outletsFor(story, side.cites)}</small>
                  </React.Fragment>
                ))}
              </div>
            ))
          ) : (
            <p className="none">No contradictions found.</p>
          )}
        </div>
      </Columns>
    </Panel>
  );
}

const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  .col {
    border-radius: 12px;
    padding: 16px;
    background: ${themedPalette.paper};
    display: grid;
    gap: 10px;
    align-content: start;
  }
  h3 {
    margin: 0;
    font: 700 15px/1.3 ${fonts.sans};
    letter-spacing: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    i {
      flex: none;
      width: 10px;
      height: 10px;
      border-radius: 3px;
      display: block;
    }
  }
  ul {
    margin: 0;
    padding-left: 18px;
    display: grid;
    gap: 10px;
  }
  li {
    font-size: 15px;
    line-height: 1.45;
  }
  small {
    display: block;
    color: ${themedPalette.mute};
    font-size: 13px;
  }
  .none {
    margin: 0;
    color: ${themedPalette.mute};
    font-size: 14px;
  }
  .vs {
    display: grid;
    gap: 6px;
    padding: 10px;
    border-radius: 10px;
    background: ${themedPalette.clash_bg};
    font-size: 14px;
    > b,
    .versus {
      color: ${themedPalette.clash};
    }
  }
  .vs + .vs {
    margin-top: 2px;
  }
  ${media.phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

export default React.memo(AgreeDisagree);
