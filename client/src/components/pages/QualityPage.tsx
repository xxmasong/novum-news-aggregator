import { useEffect, useState } from 'react';
import styled, { keyframes } from 'styled-components';
import { Link } from 'react-router-dom';
import MainResponsive from '@/components/atoms/MainResponsive';
import PageTemplate from '@/components/templates/PageTemplate';
import { get } from '@/services/ApiService';
import { ease, fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';

/* Shape of GET /api/news/quality (docs/STORIES-API.md). Only the fields this page reads. */
type Rate = number | null;
type Support = { n: number; judged: number; supported: number; partial: number; unsupported: number; supportedRate: Rate };
type Summary = {
  stories: number;
  methods: { model: number; fallback: number; extractive: number };
  citations: { stored: { validRate: Rate }; raw: { validRate: Rate; seen: number } | null };
  support: { brief: { judge: Support; lexical: Support }; shared: { judge: Support } };
  agreement: { modelBriefs: number; withShared: number; withSharedRate: Rate; sharedPerBrief: number | null };
  disputes: { expected: number; captured: number; captureRate: Rate; notExpected: number; falseAlarms: number };
  latencyMs: { p50: number | null; p95: number | null };
  neurons: { perBrief: number | null };
  judgeControls: { n: number; judgeAccuracy: Rate; lexicalAccuracy: Rate } | null;
  modelOnly?: Summary;
};
type Run = { label: string; ranAt: string | null; config: { prompt: number; run: string } | null; summary: Summary | null };
type Example = { id: string; title: string; sources: number; disputed: string[] };
type Quality = {
  eval: { golden: string | null; updatedAt: string | null; runs: Run[] } | null;
  live: {
    stories: number;
    multiSourceStories: number;
    avgSourcesPerMultiSourceStory: number | null;
    briefsLast24h: { [method: string]: number };
    modelBriefs: number;
    modelBriefsWithShared: number;
    storiesWithDisputes: number;
    examples: Example[];
  };
};

const pct = (r: Rate | undefined) => (r === null || r === undefined ? '–' : `${Math.round(r * 100)}%`);
const secs = (ms: number | null | undefined) => (ms ? `${(ms / 1000).toFixed(1)} s` : '–');

function useQuality() {
  const [data, setData] = useState<Quality | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    get('/api/news/quality')
      .then((res) => {
        if (!live) return;
        if (res?.status === 200 && res.data?.data?.live) setData(res.data.data);
        else setFailed(true);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);
  return { data, failed };
}

type Row = { label: string; hint: string; before: Rate; after: Rate; better: 'up' | 'down' };

function rows(before: Summary, after: Summary): Row[] {
  return [
    {
      label: 'Briefs with shared facts',
      hint: 'Model briefs whose agreement panel lists at least one fact two or more outlets report.',
      before: before.agreement.withSharedRate,
      after: after.agreement.withSharedRate,
      better: 'up',
    },
    {
      label: 'Disputes caught',
      hint: 'Stories where outlets give different numbers that end up under “disputed”.',
      before: before.disputes.captureRate,
      after: after.disputes.captureRate,
      better: 'up',
    },
    {
      label: 'False disputes',
      hint: 'Stories with no real difference that still show a dispute. Lower is better, and this one got worse.',
      before: before.disputes.falseAlarmRate,
      after: after.disputes.falseAlarmRate,
      better: 'down',
    },
    {
      label: 'Brief sentences supported',
      hint: 'Judged against only the articles each sentence cites.',
      before: before.support.brief.judge.supportedRate,
      after: after.support.brief.judge.supportedRate,
      better: 'up',
    },
    {
      label: 'Citations that point at real articles',
      hint: 'In the stored brief, after the server’s checks.',
      before: before.citations.stored.validRate,
      after: after.citations.stored.validRate,
      better: 'up',
    },
  ];
}

const worse = (row: Row) =>
  row.before !== null && row.after !== null && (row.better === 'up' ? row.after < row.before : row.after > row.before);

function QualityPage() {
  const { data, failed } = useQuality();
  const runs = data?.eval?.runs ?? [];
  const beforeRun = runs.find((r) => r.label === 'baseline');
  const afterRun = runs.find((r) => r.label === 'prompt2');
  const before = beforeRun?.summary?.modelOnly ?? beforeRun?.summary ?? null;
  const after = afterRun?.summary ?? null;
  const live = data?.live;

  return (
    <PageTemplate>
      <Wrap>
        <Head>
          <Eyebrow>Quality report</Eyebrow>
          <h1>How Novum checks its briefs</h1>
          <Lede>
            Every story brief is written by an AI model from the articles in that story, and every sentence has to cite them.
            We test that on a fixed set of real stories and publish the numbers here, including the ones that are not good yet.
          </Lede>
        </Head>

        {failed && <Note role="status">The quality numbers could not be loaded. Try again in a moment.</Note>}

        {before && after && (
          <Section aria-labelledby="q-score">
            <h2 id="q-score">Before and after the last prompt change</h2>
            <p className="sub">
              {after.stories} real stories with two or more outlets, saved from Novum on {data?.eval?.updatedAt?.slice(0, 10)}.
              “Before” is what production showed for the {before.stories} stories that had a model brief; “after” is the new prompt on all {after.stories}.
            </p>
            <Score>
              {rows(before, after).map((row, i) => (
                <ScoreRow key={row.label} style={{ ['--i' as any]: i }}>
                  <div className="what">
                    <strong>{row.label}</strong>
                    <span>{row.hint}</span>
                  </div>
                  <Bars>
                    <Bar aria-hidden="true" $value={row.before ?? 0} $tone="before" />
                    <Bar aria-hidden="true" $value={row.after ?? 0} $tone={worse(row) ? 'worse' : 'after'} />
                  </Bars>
                  <div className="nums">
                    <span className="before"><small>before</small>{pct(row.before)}</span>
                    <span className="after"><small>after</small>{pct(row.after)}</span>
                    <span className="sr-only">{row.better === 'down' ? 'lower is better' : 'higher is better'}</span>
                  </div>
                </ScoreRow>
              ))}
            </Score>
          </Section>
        )}

        {after && (
          <Facts aria-label="Cost and speed">
            <Fact>
              <b>{secs(after.latencyMs.p50)}</b>
              <span>median time to write a brief (p95 {secs(after.latencyMs.p95)})</span>
            </Fact>
            <Fact>
              <b>{after.neurons.perBrief ?? '–'}</b>
              <span>Workers AI neurons per brief, about {Math.floor(10000 / (after.neurons.perBrief || 1))} briefs on the free daily allowance</span>
            </Fact>
            <Fact>
              <b>{after.methods.model}/{after.stories}</b>
              <span>written by Llama 3.3 70B; {after.methods.fallback} by the 8B fallback, {after.methods.extractive} fell back to copied sentences</span>
            </Fact>
            {after.judgeControls && (
              <Fact>
                <b>{pct(after.judgeControls.judgeAccuracy)}</b>
                <span>judge accuracy on {after.judgeControls.n} planted claims with known answers</span>
              </Fact>
            )}
          </Facts>
        )}

        {live && (
          <Section aria-labelledby="q-live">
            <h2 id="q-live">Right now</h2>
            <LiveGrid>
              <li><b>{live.briefsLast24h.model ?? 0}</b> model briefs and <b>{live.briefsLast24h.extractive ?? 0}</b> extractive briefs written in the last 24 hours</li>
              <li><b>{live.avgSourcesPerMultiSourceStory ?? '–'}</b> outlets on average in the {live.multiSourceStories} stories covered by more than one</li>
              <li><b>{live.modelBriefsWithShared}</b> of {live.modelBriefs} model briefs list shared facts</li>
              <li><b>{live.storiesWithDisputes}</b> stories where outlets disagree</li>
            </LiveGrid>
            {live.examples.length > 0 && (
              <Examples>
                <h3>See it on real stories</h3>
                <ul>
                  {live.examples.map((ex) => (
                    <li key={ex.id}>
                      <Link to={`/story/${encodeURIComponent(ex.id)}`}>{ex.title}</Link>
                      <span>{ex.sources} outlets · disputed: {ex.disputed.join('; ')}</span>
                    </li>
                  ))}
                </ul>
              </Examples>
            )}
          </Section>
        )}

        <Section aria-labelledby="q-method">
          <h2 id="q-method">How the check works</h2>
          <Steps>
            <li>
              <strong>A fixed test set.</strong> About 25 real stories, each covered by 2 to 8 outlets, saved with only the public RSS headline and
              summary of every article. Stories where outlets report different numbers are marked by hand.
            </li>
            <li>
              <strong>Citations.</strong> Every cite must name an article of the story. The server drops any that do not, and we count how many the model got wrong before that.
            </li>
            <li>
              <strong>Support.</strong> A second, smaller model (Llama 3.1 8B) reads each sentence with only the articles it cites and labels it supported, partly supported or unsupported.
              A word-overlap check runs beside it as a cross-check, and the judge is itself tested on planted true and false claims.
            </li>
            <li>
              <strong>Agreement and disputes.</strong> Shared facts must cite two or more outlets. Stories marked as having different numbers should show them under “disputed”.
            </li>
            <li>
              <strong>Speed and cost.</strong> Time per brief and estimated Workers AI neurons, from the token counts the model reports.
            </li>
          </Steps>
        </Section>

        <Section aria-labelledby="q-limits">
          <h2 id="q-limits">What this does not tell you</h2>
          <Limits>
            <li>The model only sees headlines and short summaries, not full articles. A brief can be faithful to them and still miss what the full reporting says.</li>
            <li>The judge is a small AI model, not a person. It is right most of the time on our planted claims, not always, and it can be too generous with paraphrase.</li>
            <li>The test set is small (about 25 stories, only a handful with real disputes), from one day of news. One story more or less moves a rate by several points.</li>
            <li>Supported means the cited outlets say it, not that it is true. If every outlet repeats the same mistake, Novum will too.</li>
            <li>Briefs with no AI available fall back to sentences copied from the articles; those are scored too but are not written text.</li>
          </Limits>
          <p className="sub">
            The full method, every number and the test set are in the project’s <code>docs/EVALS.md</code>.
          </p>
        </Section>
      </Wrap>
    </PageTemplate>
  );
}

const rise = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
`;

const grow = keyframes`
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
`;

const Wrap = styled(MainResponsive)`
  max-width: 880px;
  padding-top: clamp(24px, 6vw, 64px);
  color: ${themedPalette.ink};
  code {
    font-size: 0.9em;
  }
`;

const Head = styled.header`
  margin-bottom: clamp(32px, 6vw, 56px);
  h1 {
    font-family: ${fonts.serif};
    font-weight: 600;
    font-size: clamp(2.4rem, 6vw, 4.2rem);
    line-height: 0.98;
    letter-spacing: -0.025em;
    margin: 8px 0 20px;
    max-width: 14ch;
    text-wrap: balance;
  }
`;

const Eyebrow = styled.div`
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: ${themedPalette.cite};
`;

const Lede = styled.p`
  font-family: ${fonts.serif};
  font-size: clamp(1.15rem, 2.2vw, 1.4rem);
  line-height: 1.45;
  color: ${themedPalette.ink2};
  max-width: 58ch;
  margin: 0;
`;

const Note = styled.p`
  padding: 14px 16px;
  border-radius: 12px;
  background: ${themedPalette.soft};
  color: ${themedPalette.ink2};
`;

const Section = styled.section`
  margin: 0 0 clamp(40px, 7vw, 72px);
  h2 {
    font-family: ${fonts.serif};
    font-size: clamp(1.6rem, 3.4vw, 2.2rem);
    font-weight: 600;
    letter-spacing: -0.015em;
    margin: 0 0 8px;
  }
  .sub {
    color: ${themedPalette.mute};
    font-size: 15px;
    line-height: 1.5;
    max-width: 62ch;
    margin: 0 0 20px;
  }
`;

const Score = styled.ol`
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid ${themedPalette.line};
`;

const ScoreRow = styled.li`
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) auto;
  gap: 12px 24px;
  align-items: center;
  padding: 18px 0;
  border-bottom: 1px solid ${themedPalette.line};
  animation: ${rise} 0.6s ${ease} both;
  animation-delay: calc(var(--i) * 70ms);
  .what strong {
    display: block;
    font-size: 17px;
  }
  .what span {
    display: block;
    color: ${themedPalette.mute};
    font-size: 14px;
    line-height: 1.4;
    margin-top: 2px;
  }
  .nums {
    display: flex;
    gap: 16px;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .nums span {
    display: flex;
    flex-direction: column;
    min-width: 52px;
    font-size: 22px;
    font-weight: 700;
  }
  .nums small {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: ${themedPalette.mute};
  }
  .nums .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .nums .before {
    color: ${themedPalette.mute};
  }
  ${media.phone} {
    grid-template-columns: minmax(0, 1fr) auto;
    > div:nth-child(2) {
      grid-column: 1 / -1;
      grid-row: 2;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Bars = styled.div`
  display: grid;
  gap: 6px;
`;

const Bar = styled.span<{ $value: number; $tone: 'before' | 'after' | 'worse' }>`
  display: block;
  height: 8px;
  border-radius: 4px;
  background: ${themedPalette.soft};
  position: relative;
  overflow: hidden;
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    width: ${({ $value }) => Math.max(0, Math.min(1, $value)) * 100}%;
    border-radius: 4px;
    background: ${({ $tone }) => ($tone === 'after' ? themedPalette.agree : $tone === 'worse' ? themedPalette.clash : themedPalette.mute)};
    opacity: ${({ $tone }) => ($tone === 'before' ? 0.45 : 1)};
    transform-origin: left;
    animation: ${grow} 0.8s ${ease} both;
    animation-delay: 0.15s;
  }
  @media (prefers-reduced-motion: reduce) {
    &::after {
      animation: none;
    }
  }
`;

const Facts = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 1px;
  background: ${themedPalette.line};
  border: 1px solid ${themedPalette.line};
  border-radius: 16px;
  overflow: hidden;
  margin: 0 0 clamp(40px, 7vw, 72px);
`;

const Fact = styled.div`
  background: ${themedPalette.paper};
  padding: 20px;
  b {
    display: block;
    font-family: ${fonts.serif};
    font-size: clamp(1.8rem, 4vw, 2.4rem);
    font-variant-numeric: tabular-nums;
    line-height: 1;
    margin-bottom: 8px;
  }
  span {
    color: ${themedPalette.mute};
    font-size: 14px;
    line-height: 1.4;
  }
`;

const LiveGrid = styled.ul`
  list-style: none;
  padding: 0;
  margin: 16px 0 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 32px;
  li {
    font-size: 16px;
    line-height: 1.45;
    color: ${themedPalette.ink2};
    padding-left: 14px;
    border-left: 2px solid ${themedPalette.line};
  }
  b {
    color: ${themedPalette.ink};
    font-variant-numeric: tabular-nums;
  }
  ${media.phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const Examples = styled.div`
  margin-top: 28px;
  h3 {
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: ${themedPalette.mute};
    margin: 0 0 8px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    border-bottom: 1px solid ${themedPalette.line};
  }
  a {
    display: block;
    padding-top: 12px;
    min-height: 44px;
    font-family: ${fonts.serif};
    font-size: 19px;
    font-weight: 600;
    color: ${themedPalette.ink};
    transition: color 0.25s ${ease};
  }
  ${media.hover} {
    a:hover {
      color: ${themedPalette.cite};
    }
  }
  a:focus-visible {
    outline: 2px solid ${themedPalette.cite};
    outline-offset: 2px;
  }
  span {
    display: block;
    padding-bottom: 12px;
    color: ${themedPalette.mute};
    font-size: 14px;
  }
`;

const Steps = styled.ol`
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
  counter-reset: step;
  li {
    counter-increment: step;
    position: relative;
    padding: 0 0 18px 48px;
    font-size: 17px;
    line-height: 1.55;
    color: ${themedPalette.ink2};
    max-width: 66ch;
  }
  li::before {
    content: counter(step, decimal-leading-zero);
    position: absolute;
    left: 0;
    top: 2px;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: ${themedPalette.cite};
    font-variant-numeric: tabular-nums;
  }
  strong {
    color: ${themedPalette.ink};
  }
`;

const Limits = styled.ul`
  margin: 16px 0 20px;
  padding: 20px 22px 20px 40px;
  border-radius: 16px;
  background: ${themedPalette.soft};
  li {
    font-size: 16px;
    line-height: 1.5;
    color: ${themedPalette.ink2};
    margin-bottom: 10px;
  }
  li:last-child {
    margin-bottom: 0;
  }
`;

export default QualityPage;
