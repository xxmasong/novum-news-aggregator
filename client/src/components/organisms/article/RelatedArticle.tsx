import { useEffect, useMemo, useState } from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import Skeleton from '@/components/atoms/Skeleton';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import { Story, StoryView } from '@/types/story';
import { cardDate } from '@/utils/date';
import { plural } from '@/lib/labels';
import { storyPath } from '@/lib/stories';
import useNews from '@/hooks/useNews';

export type SourceHighlight = { id: string; seq: number } | null;

export type RelatedArticleProps = {
  story: Story;
  /** The source a citation asked for; it scrolls into view and flashes. */
  highlight?: SourceHighlight;
  related?: StoryView[];
  relatedLoading?: boolean;
};

/** Side panel: the story's sources, who covered it most, related stories. */
function RelatedArticle({ story, highlight, related = [], relatedLoading }: RelatedArticleProps) {
  const { openStory } = useNews();
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!highlight) return;
    const n = story.articles.findIndex((a) => a.id === highlight.id) + 1;
    const row = document.getElementById(`src-${n}`);
    if (!row) return;
    setFlash(highlight.id);
    row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const timer = window.setTimeout(() => setFlash(null), 1400);
    return () => window.clearTimeout(timer);
  }, [highlight, story.articles]);

  const coverage = useMemo(() => {
    const counts = new Map<string, number>();
    story.articles.forEach((a) => counts.set(a.outlet, (counts.get(a.outlet) || 0) + 1));
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [story.articles]);
  const top = coverage[0]?.[1] || 1;
  const others = related.filter((s) => s.id !== story.id).slice(0, 3);

  return (
    <Aside aria-label="Sources and related stories">
      <Box id="sources">
        <h4>{story.brief ? 'Sources in the brief' : 'Sources'}</h4>
        <ol className="srclist">
          {story.articles.map((a, i) => (
            <li key={a.id} id={`src-${i + 1}`} className={flash === a.id ? 'flash' : ''}>
              <b>{i + 1}</b>
              <div>
                {a.link ? (
                  <a href={a.link} target="_blank" rel="noopener noreferrer">
                    {a.title}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                ) : (
                  <span className="title">{a.title}</span>
                )}
                <small>
                  {a.outlet}
                  {a.publishedAt && ` · ${cardDate(a.publishedAt)}`}
                </small>
              </div>
            </li>
          ))}
        </ol>
      </Box>

      {coverage.length > 1 && coverage[0][1] > 1 && (
        <Box>
          <h4>Coverage by outlet</h4>
          <div className="cov">
            {coverage.map(([outlet, count]) => (
              <div key={outlet}>
                <span className="name">{outlet}</span>
                <span className="track" aria-hidden="true">
                  <i style={{ width: `${(count / top) * 100}%` }} />
                </span>
                <b aria-label={plural(count, 'article')}>{count}</b>
              </div>
            ))}
          </div>
        </Box>
      )}

      {(others.length > 0 || relatedLoading) && (
        <Box>
          <h4>Related stories</h4>
          {others.map((s, i) => (
            <div className="brief-li" key={s.id}>
              <b aria-hidden="true">{i + 1}</b>
              <div>
                <Link to={storyPath(s)} onClick={() => openStory(s)}>
                  {s.title}
                </Link>
                <small>{plural(s.articles.length, 'source')}</small>
              </div>
            </div>
          ))}
          {!others.length && relatedLoading && (
            <div aria-hidden="true">
              <Skeleton width="90%" />
              <Skeleton width="60%" />
            </div>
          )}
        </Box>
      )}
    </Aside>
  );
}

const Aside = styled.aside`
  display: grid;
  gap: 18px;
  align-content: start;
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  ${media.tablet} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    > :first-child {
      grid-column: 1 / -1;
    }
  }
  ${media.phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const Box = styled.div`
  border: 1px solid ${themedPalette.line};
  border-radius: 14px;
  padding: 16px;
  scroll-margin-top: 80px;
  h4 {
    margin: 0 0 10px;
    font: 700 15px/1.3 ${fonts.sans};
    letter-spacing: 0;
  }
  .srclist {
    list-style: none;
    margin: 0 -10px;
    padding: 0;
    display: grid;
    gap: 4px;
  }
  .srclist li {
    display: grid;
    grid-template-columns: 28px minmax(0, 1fr);
    gap: 10px;
    padding: 10px;
    border-radius: 10px;
    transition: background-color 0.3s var(--ease);
    scroll-margin: 80px 0;
    position: relative;
  }
  .srclist a::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 10px;
  }
  .srclist li.flash {
    background: ${themedPalette.cite_bg};
  }
  .srclist b {
    font-size: 13px;
    color: ${themedPalette.cite};
  }
  .srclist a,
  .srclist .title {
    display: block;
    font-weight: 600;
    font-size: 14px;
    overflow-wrap: anywhere;
  }
  ${media.hover} {
    .srclist a:hover {
      color: ${themedPalette.cite};
    }
  }
  .srclist small {
    color: ${themedPalette.mute};
    font-size: 13px;
  }
  .cov {
    display: grid;
    gap: 6px;
  }
  .cov > div {
    display: grid;
    grid-template-columns: 110px minmax(0, 1fr) 28px;
    gap: 8px;
    align-items: center;
    font-size: 13px;
  }
  .cov .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cov .track {
    height: 8px;
    border-radius: 6px;
    background: ${themedPalette.line};
    overflow: hidden;
  }
  .cov .track i {
    display: block;
    height: 100%;
    background: ${themedPalette.ink};
  }
  .brief-li {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 12px;
    padding: 6px 0 14px;
    border-bottom: 1px solid ${themedPalette.line};
  }
  .brief-li:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .brief-li b {
    font: 600 26px/1 ${fonts.serif};
    color: ${themedPalette.mute};
  }
  .brief-li a {
    display: block;
    font: 600 17px/1.2 ${fonts.serif};
  }
  .brief-li small {
    display: block;
    color: ${themedPalette.mute};
    font-size: 13px;
    margin-top: 4px;
  }
`;

export default RelatedArticle;
