import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import MainResponsive from '@/components/atoms/MainResponsive';
import Disclaimer from '@/components/molecules/forecast/Disclaimer';
import { OutcomeChip } from '@/components/molecules/forecast/ForecastCard';
import PageTemplate from '@/components/templates/PageTemplate';
import { inTen, recordSentence } from '@/lib/forecast';
import { get } from '@/services/ApiService';
import { ease, fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import type { ForecastRecord } from '@/types/forecast';

function useRecord() {
  const [data, setData] = useState<ForecastRecord | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    get('/api/forecasts/record')
      .then((res) => {
        if (!live) return;
        if (res?.status === 200 && res.data?.data?.summary) setData(res.data.data);
        else setFailed(true);
      })
      .catch(() => live && setFailed(true))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  return { data, failed, loading };
}

const score = (value: number | null, baseline: number) => value === null
  ? 'Not available yet'
  : `${value.toFixed(2)} (lower is better; a coin flip scores ${baseline.toFixed(2)})`;
const rollingScore = (value: number | null) => value === null ? '90-day score not available yet' : `90-day score ${value.toFixed(2)}`;
const skill = (value: number | null) => value === null ? 'Not available yet' : `${Math.round(value * 100)}%`;

function RecordPage() {
  const { data, failed, loading } = useRecord();

  return (
    <PageTemplate>
      <Wrap>
        <Head>
          <Eyebrow>Forecasts</Eyebrow>
          <h1>Track record</h1>
        </Head>

        {loading && <Note role="status">Loading the track record…</Note>}
        {failed && <Note role="status">The track record could not be loaded. Try again in a moment.</Note>}

        {data && (
          <>
            <RecordLine>{recordSentence(data.summary)}</RecordLine>

            <Stats aria-label="Forecast results">
              <Stat><b>{data.summary.resolved}</b><span>Settled</span></Stat>
              <Stat><b>{data.summary.unresolvable}</b><span>Couldn&rsquo;t be checked</span></Stat>
              <Stat>
                <b>{score(data.summary.mean_brier, data.summary.baseline_brier)}</b>
                <span>Accuracy score</span>
                <small>{rollingScore(data.summary.rolling_brier)}</small>
              </Stat>
              <Stat><b>{skill(data.summary.skill)}</b><span>Skill vs coin flip</span></Stat>
            </Stats>

            <Section aria-labelledby="recent-results">
              <h2 id="recent-results">Recent results</h2>
              {data.forecasts.length > 0 ? (
                <Results>
                  {data.forecasts.map((forecast) => (
                    <li key={forecast.id}>
                      <ForecastLink to={`/forecast/${forecast.id}`}>
                        <strong>{forecast.question}</strong>
                        <span>Our chance: {inTen(forecast.probability)}</span>
                      </ForecastLink>
                      {(forecast.status === 'yes' || forecast.status === 'no') && <OutcomeChip status={forecast.status} />}
                    </li>
                  ))}
                </Results>
              ) : <Muted>No settled forecasts yet.</Muted>}
            </Section>

            <Section aria-labelledby="fingerprints">
              <h2 id="fingerprints">Daily fingerprints</h2>
              <Sub>Each day&rsquo;s new forecasts are fingerprinted so they can&rsquo;t be changed later.</Sub>
              {data.ledger_days.length > 0 ? (
                <Fingerprints>
                  {data.ledger_days.map((day) => (
                    <li key={day.day}>
                      <time dateTime={day.day}>{day.day}</time>
                      <code>{day.sha256.slice(0, 12)}</code>
                      <span>{day.row_count} {day.row_count === 1 ? 'row' : 'rows'}</span>
                    </li>
                  ))}
                </Fingerprints>
              ) : <Muted>No daily fingerprints yet.</Muted>}
            </Section>

            <Disclaimer>{data.disclaimer}</Disclaimer>
          </>
        )}
      </Wrap>
    </PageTemplate>
  );
}

const Wrap = styled(MainResponsive)`
  max-width: 920px;
  padding-top: clamp(24px, 6vw, 64px);
  padding-bottom: 48px;
  color: ${themedPalette.ink};
`;

const Head = styled.header`
  margin-bottom: 22px;
  h1 {
    margin: 6px 0 0;
    font-family: ${fonts.serif};
    font-size: clamp(2.4rem, 6vw, 4.2rem);
    font-weight: 600;
    line-height: 0.98;
    letter-spacing: -0.025em;
  }
`;

const Eyebrow = styled.div`
  color: ${themedPalette.cite};
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
`;

const Note = styled.p`
  padding: 14px 16px;
  border-radius: 12px;
  background: ${themedPalette.soft};
  color: ${themedPalette.ink2};
  font-size: 14px;
`;

const RecordLine = styled.p`
  max-width: 25ch;
  margin: 0 0 clamp(28px, 6vw, 52px);
  font-family: ${fonts.serif};
  font-size: clamp(1.7rem, 4vw, 2.8rem);
  font-weight: 600;
  line-height: 1.15;
  text-wrap: balance;
`;

const Stats = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  margin-bottom: clamp(40px, 7vw, 72px);
  overflow: hidden;
  border: 1px solid ${themedPalette.line};
  border-radius: 16px;
  background: ${themedPalette.line};
  ${media.phone} { grid-template-columns: minmax(0, 1fr); }
`;

const Stat = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 126px;
  padding: 18px;
  background: ${themedPalette.paper};
  b {
    font-family: ${fonts.serif};
    font-size: clamp(1.45rem, 3vw, 2.1rem);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 1.15;
  }
  span {
    margin-top: 12px;
    color: ${themedPalette.mute};
    font-size: 13px;
    font-weight: 700;
  }
  small {
    margin-top: 4px;
    color: ${themedPalette.mute};
    font-size: 13px;
  }
`;

const Section = styled.section`
  margin-bottom: clamp(40px, 7vw, 72px);
  h2 {
    margin: 0 0 12px;
    font-family: ${fonts.serif};
    font-size: clamp(1.5rem, 3vw, 2rem);
    font-weight: 600;
  }
`;

const Results = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid ${themedPalette.line};
  li {
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 72px;
    border-bottom: 1px solid ${themedPalette.line};
  }
`;

const ForecastLink = styled(Link)`
  display: flex;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  min-height: 72px;
  padding: 10px 0;
  color: ${themedPalette.ink};
  text-decoration: none;
  transition: color 0.2s ${ease};
  &:link, &:visited, &:hover, &:active { text-decoration: none; }
  strong {
    font-family: ${fonts.serif};
    font-size: 18px;
    line-height: 1.3;
  }
  span {
    margin-top: 3px;
    color: ${themedPalette.mute};
    font-size: 13px;
  }
  &:focus-visible {
    outline: 2px solid ${themedPalette.cite};
    outline-offset: 3px;
  }
  ${media.hover} {
    &:hover { color: ${themedPalette.cite}; }
  }
`;

const Sub = styled.p`
  max-width: 60ch;
  margin: -4px 0 16px;
  color: ${themedPalette.mute};
  font-size: 14px;
  line-height: 1.5;
`;

const Fingerprints = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid ${themedPalette.line};
  li {
    display: grid;
    grid-template-columns: minmax(120px, 1fr) minmax(120px, 1fr) auto;
    gap: 12px;
    align-items: center;
    min-height: 48px;
    border-bottom: 1px solid ${themedPalette.line};
    color: ${themedPalette.ink2};
    font-size: 13px;
  }
  code {
    color: ${themedPalette.ink};
    font-size: 13px;
  }
  ${media.phone} {
    li { grid-template-columns: minmax(0, 1fr) auto; }
    code { grid-column: 1 / -1; grid-row: 2; padding-bottom: 10px; }
  }
`;

const Muted = styled.p`
  color: ${themedPalette.mute};
  font-size: 14px;
`;

export default RecordPage;
