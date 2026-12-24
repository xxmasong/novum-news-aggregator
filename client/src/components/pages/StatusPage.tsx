import { useCallback, useEffect, useState } from 'react';
import styled from 'styled-components';
import format from 'date-fns/format';
import MainTemplate from '@/components/molecules/main/MainTemplate';
import MainResponsive from '@/components/atoms/MainResponsive';
import EmptyState from '@/components/molecules/main/EmptyState';
import { BannerButton } from '@/components/molecules/banner/AppBanners';
import { IngestStatus, status as fetchStatus } from '@/services/ReaderService';
import { cardDate } from '@/utils/date';
import { categoryLabel, plural } from '@/lib/labels';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';

const HEADLINES: Record<IngestStatus['state'], { title: string; tone: string }> = {
  ok: { title: 'All feeds are being read', tone: 'agree' },
  degraded: { title: 'Some feeds are failing', tone: 'partial' },
  down: { title: 'No feed could be read', tone: 'clash' },
  stale: { title: 'The news hasn’t been refreshed lately', tone: 'partial' },
  unknown: { title: 'No ingest has run yet', tone: 'partial' },
};

const when = (iso: string | null) => (iso ? `${cardDate(iso).replace(/^Just Now$/, 'just now')}` : 'never');
const exact = (iso: string | null) => (iso ? format(new Date(iso), 'MMM d, HH:mm') : '');

/** Public status: when the feeds were last read and which ones work. */
function StatusPage() {
  const [data, setData] = useState<IngestStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setData(await fetchStatus());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const headline = data ? HEADLINES[data.state] : null;
  const failing = data?.feeds.list.filter((f) => f.state === 'failing') || [];

  return (
    <MainTemplate>
      <MainResponsive>
        <Block>
          <Head>
            <div className="kick">Status</div>
            <h1>Novum status</h1>
            <p>How the news gets here: Novum reads public outlet feeds on a schedule and groups the articles into stories.</p>
          </Head>

          {!data && !loading && (
            <EmptyState title="Status isn’t available">
              The status check didn&rsquo;t answer. That can mean the server is down or you&rsquo;re offline.{' '}
              <BannerButton type="button" className="ghost" onClick={load}>Try again</BannerButton>
            </EmptyState>
          )}
          {!data && loading && <p className="loading" aria-live="polite">Checking…</p>}

          {data && headline && (
            <>
              <Summary className={headline.tone} role="status">
                <span className="dot" aria-hidden="true" />
                <div>
                  <h2>{headline.title}</h2>
                  <p>
                    Last read {when(data.lastIngestAt)}
                    {data.lastIngestAt && ` (${exact(data.lastIngestAt)})`}.{' '}
                    {data.state === 'stale' && `Feeds are normally read at least every ${plural(data.staleAfterMinutes, 'minute')}.`}
                  </p>
                </div>
                <BannerButton type="button" className="ghost" onClick={load} disabled={loading}>
                  {loading ? 'Checking…' : 'Refresh'}
                </BannerButton>
              </Summary>

              <Stats>
                <div>
                  <b>{data.feeds.ok}<small>/{data.feeds.total}</small></b>
                  <span>feeds OK</span>
                </div>
                <div className={data.feeds.failing ? 'bad' : ''}>
                  <b>{data.feeds.failing}</b>
                  <span>failing</span>
                </div>
                <div>
                  <b>{data.last24h.articles}</b>
                  <span>articles, last 24h</span>
                </div>
                <div>
                  <b>{data.last24h.stories}</b>
                  <span>stories, last 24h</span>
                </div>
              </Stats>

              {failing.length > 0 && (
                <Section>
                  <h3>Failing feeds</h3>
                  <ul>
                    {failing.map((f) => (
                      <li key={f.url}>
                        <div>
                          <b>{f.outlet}</b> <span className="mute">· {categoryLabel(f.category)}</span>
                        </div>
                        <div className="mute">
                          {f.error ? `${f.error}. ` : ''}Last worked {when(f.lastSuccessAt)}.
                        </div>
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              <Section>
                <details>
                  <summary>All {plural(data.feeds.total, 'feed')}</summary>
                  <ul>
                    {data.feeds.list.map((f) => (
                      <li key={f.url} className="row">
                        <span className={`pill ${f.state}`}>{f.state === 'ok' ? 'OK' : f.state === 'failing' ? 'Failing' : 'Not read yet'}</span>
                        <span>
                          <b>{f.outlet}</b> <span className="mute">· {categoryLabel(f.category)}</span>
                        </span>
                        <span className="mute when">{f.lastSuccessAt ? `OK ${when(f.lastSuccessAt)}` : ''}</span>
                      </li>
                    ))}
                  </ul>
                </details>
                <p className="mute small">
                  Holding {plural(data.totals.articles, 'article')} in {plural(data.totals.stories, 'story', 'stories')}. Articles are kept for three days. Checked {exact(data.checkedAt)}.
                </p>
              </Section>
            </>
          )}
        </Block>
      </MainResponsive>
    </MainTemplate>
  );
}

const Block = styled.main`
  padding-top: 24px;
  padding-bottom: 48px;
  max-width: 860px;
  .loading {
    color: ${themedPalette.mute};
  }
  .mute {
    color: ${themedPalette.mute};
  }
  .small {
    font-size: 13px;
  }
  ${media.phone} {
    padding-top: 16px;
  }
`;

const Head = styled.div`
  padding-bottom: 16px;
  margin-bottom: 20px;
  border-bottom: 2px solid ${themedPalette.ink};
  .kick {
    font-size: 13px;
    font-weight: 600;
    color: ${themedPalette.mute};
  }
  h1 {
    margin: 4px 0 6px;
    font-size: 56px;
    letter-spacing: -0.03em;
  }
  p {
    margin: 0;
    max-width: 60ch;
    color: ${themedPalette.mute};
    font-size: 15px;
  }
  ${media.phone} {
    h1 {
      font-size: 40px;
    }
  }
`;

const Summary = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 12px 14px;
  align-items: center;
  padding: 16px;
  border-radius: 14px;
  border: 1px solid ${themedPalette.line};
  h2 {
    margin: 0 0 2px;
    font-size: 24px;
  }
  p {
    margin: 0;
    font-size: 15px;
    color: ${themedPalette.ink2};
  }
  .dot {
    width: 14px;
    height: 14px;
    border-radius: 50%;
  }
  &.agree .dot { background: ${themedPalette.agree}; }
  &.partial .dot { background: ${themedPalette.partial}; }
  &.clash .dot { background: ${themedPalette.clash}; }
  ${media.phone} {
    grid-template-columns: auto minmax(0, 1fr);
    button {
      grid-column: 1 / -1;
      justify-self: start;
    }
  }
`;

const Stats = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin: 16px 0 28px;
  > div {
    padding: 14px 16px;
    border-radius: 14px;
    background: ${themedPalette.soft};
    display: grid;
    gap: 2px;
  }
  b {
    font-size: 30px;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }
  small {
    font-size: 16px;
    color: ${themedPalette.mute};
  }
  span {
    font-size: 13px;
    color: ${themedPalette.mute};
  }
  .bad b {
    color: ${themedPalette.clash};
  }
  ${media.tablet} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const Section = styled.section`
  margin-bottom: 24px;
  h3 {
    margin: 0 0 8px;
    font-size: 20px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    padding: 12px 0;
    border-bottom: 1px solid ${themedPalette.line};
    font-size: 15px;
    display: grid;
    gap: 2px;
  }
  li.row {
    grid-template-columns: 104px minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
  }
  .when {
    font-size: 13px;
  }
  .pill {
    justify-self: start;
    font-size: 12px;
    font-weight: 700;
    padding: 3px 8px;
    border-radius: 99px;
    background: ${themedPalette.soft};
  }
  .pill.ok { color: ${themedPalette.agree}; }
  .pill.failing { color: ${themedPalette.clash}; }
  summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    font-weight: 600;
    cursor: pointer;
  }
  ${media.phone} {
    li.row {
      grid-template-columns: 92px minmax(0, 1fr);
    }
    li.row .when {
      grid-column: 2;
    }
  }
`;

export default StatusPage;
