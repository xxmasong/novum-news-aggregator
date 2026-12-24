import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import styled from 'styled-components';
import { Link, useHistory, useLocation } from 'react-router-dom';
import qs from 'qs';
import Skeleton from '@/components/atoms/Skeleton';
import { cleanSubject, levelLabel, levelTone } from '@/lib/affected';
import type { AffectedTone } from '@/lib/affected';
import { inTen } from '@/lib/forecast';
import { post } from '@/services/ApiService';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import type { AffectedApiResponse, AffectedResponse } from '@/types/affected';

type AffectedError = 'rate' | 'invalid' | 'network';

const ERRORS: Record<AffectedError, string> = {
  rate: 'That was a lot of checks in a minute. Wait a moment, then try again.',
  invalid: 'Enter a subject between 2 and 60 characters.',
  network: 'Novum could not be reached. Check the connection and try again.',
};

const EXAMPLES = ['Netflix', 'rice', 'airlines', 'Cebu'];

const reducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function AffectedPage() {
  const history = useHistory();
  const location = useLocation();
  const subject = useMemo(() => {
    const parsed = qs.parse(location.search, { ignoreQueryPrefix: true }) as { q?: string };
    return typeof parsed.q === 'string' ? cleanSubject(parsed.q) : '';
  }, [location.search]);
  const [value, setValue] = useState(subject);
  const [data, setData] = useState<AffectedResponse | null>(null);
  const [error, setError] = useState<AffectedError | null>(null);
  const [loading, setLoading] = useState(false);
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => setValue(subject), [subject]);

  useEffect(() => {
    if (!subject) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    let live = true;
    setLoading(true);
    setError(null);

    post('/api/news/affected', { q: subject })
      .then((response) => {
        if (!live) return;
        const payload = response.data as AffectedApiResponse;
        setData(payload.data);
      })
      .catch((reason) => {
        if (!live) return;
        const status = reason?.response?.status;
        setData(null);
        setError(status === 429 ? 'rate' : status === 422 ? 'invalid' : 'network');
      })
      .finally(() => {
        if (live) setLoading(false);
      });

    return () => {
      live = false;
    };
  }, [subject, requestKey]);

  const check = useCallback(
    (nextValue: string) => {
      const next = cleanSubject(nextValue);
      if (next.length < 2) return;
      setValue(next);
      if (next === subject) setRequestKey((key) => key + 1);
      else history.replace(`/affected?${qs.stringify({ q: next })}`);
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    },
    [history, subject],
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    check(value);
  };

  return (
    <Block>
      <h1>Is it affected?</h1>
      <p className="lede">Type a company, product, place or industry. Novum checks recent news and shows the chain, with sources.</p>

      <Form role="search" onSubmit={onSubmit}>
        <label htmlFor="affected-q" className="sr-only">Company, product, place or industry</label>
        <input
          id="affected-q"
          value={value}
          maxLength={60}
          placeholder="e.g. Netflix, rice, airlines"
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => setValue(event.target.value)}
        />
        <button type="submit" disabled={cleanSubject(value).length < 2 || loading}>Check</button>
      </Form>

      <Examples aria-label="Examples">
        <h2>Try an example</h2>
        <ul>
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button type="button" onClick={() => check(example)}>{example}</button>
            </li>
          ))}
        </ul>
      </Examples>

      <div aria-live="polite" aria-busy={loading}>
        {loading && (
          <Loading>
            <span>Reading Novum's recent articles…</span>
            <Skeleton width="96%" />
            <Skeleton width="88%" />
            <Skeleton width="62%" />
          </Loading>
        )}

        {!loading && error && (
          <Notice role="alert">
            <p>{ERRORS[error]}</p>
            {error !== 'invalid' && <button type="button" onClick={() => setRequestKey((key) => key + 1)}>Try again</button>}
          </Notice>
        )}

        {!loading && data && <AffectedResult data={data} />}
      </div>
    </Block>
  );
}

function AffectedResult({ data }: { data: AffectedResponse }) {
  return (
    <Result>
      <Summary>
        <LevelBadge $tone={levelTone(data.level)}>{levelLabel(data.level)}</LevelBadge>
        <p>{data.summary}</p>
      </Summary>

      {data.steps.length > 0 && (
        <Connections aria-labelledby="affected-connections-h">
          <h2 id="affected-connections-h">How it connects</h2>
          <ol>
            {data.steps.map((step, index) => (
              <li key={`${index}-${step.text}`}>
                <span className="step-number" aria-hidden="true">{index + 1}</span>
                <div>
                  <p>{step.text}</p>
                  <div className="citations" aria-label={`Sources for step ${index + 1}`}>
                    {step.cites.map((id) => {
                      const sourceIndex = data.sources.findIndex((source) => source.id === id);
                      if (sourceIndex < 0) return null;
                      const source = data.sources[sourceIndex];
                      return (
                        <a key={id} href={`#src-${id}`} aria-label={`Source ${sourceIndex + 1}: ${source.outlet}`} title={`${source.outlet}: ${source.title}`}>
                          {sourceIndex + 1}
                        </a>
                      );
                    })}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </Connections>
      )}

      {!!data.watch && <Watch><b>Watch next:</b> {data.watch}</Watch>}

      {data.forecasts.length > 0 && (
        <Forecasts aria-labelledby="affected-forecasts-h">
          <h2 id="affected-forecasts-h">Related forecasts</h2>
          <ul>
            {data.forecasts.map((forecast) => (
              <li key={forecast.id}>
                <Link to={`/forecast/${forecast.id}`}>
                  <span>{forecast.question}</span>
                  <b>{inTen(forecast.probability)}</b>
                </Link>
              </li>
            ))}
          </ul>
        </Forecasts>
      )}

      <Sources aria-labelledby="affected-sources-h">
        <h2 id="affected-sources-h">Sources</h2>
        {data.sources.length > 0 ? (
          <ol>
            {data.sources.map((source, index) => (
              <li key={source.id} id={`src-${source.id}`}>
                <b aria-hidden="true">{index + 1}</b>
                <div>
                  <small>{source.outlet}</small>
                  <a href={source.link} target="_blank" rel="noopener">
                    {source.title}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty">No matching recent sources.</p>
        )}
      </Sources>

      <Disclaimer>{data.disclaimer}</Disclaimer>
    </Result>
  );
}

const Block = styled.main`
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  padding: 32px 28px 48px;
  > h1,
  > .lede,
  > form,
  > section:first-of-type {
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
  @media (max-width: 520px) {
    padding: 16px 16px 40px;
  }
`;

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

const Examples = styled.section`
  margin-top: 20px;
  h2 {
    margin: 0 0 8px;
    font: 600 13px/1.3 ${fonts.sans};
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
    padding: 10px 16px;
    border: 1px solid ${themedPalette.line};
    border-radius: 22px;
    background: ${themedPalette.paper};
    color: ${themedPalette.ink};
    font: 500 15px/1.3 ${fonts.sans};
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
      scrollbar-width: none;
      margin: 0 -16px;
      padding: 0 16px 4px;
      &::-webkit-scrollbar {
        display: none;
      }
    }
    li {
      flex: none;
    }
  }
`;

const Loading = styled.div`
  display: grid;
  gap: 10px;
  max-width: 760px;
  margin-top: 24px;
  padding: 22px;
  border-radius: 16px;
  background: ${themedPalette.soft};
  span {
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
  }
`;

const Notice = styled.div`
  max-width: 760px;
  margin-top: 24px;
  padding: 18px 22px;
  border-radius: 16px;
  background: ${themedPalette.soft};
  p {
    margin: 0;
    font: 500 17px/1.5 ${fonts.serif};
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

const Result = styled.article`
  margin-top: 24px;
`;

const Summary = styled.section`
  max-width: 760px;
  padding: 22px;
  border-radius: 16px;
  background: ${themedPalette.soft};
  p {
    margin: 12px 0 0;
    font: 500 24px/1.35 ${fonts.serif};
    letter-spacing: -0.01em;
  }
  ${media.phone} {
    padding: 18px;
    p {
      font-size: 21px;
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

const Section = styled.section`
  margin-top: 28px;
  h2 {
    margin: 0 0 12px;
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
`;

const Connections = styled(Section)`
  max-width: 760px;
  > ol {
    display: grid;
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  > ol > li {
    display: flex;
    gap: 12px;
    padding: 16px;
    border: 1px solid ${themedPalette.line};
    border-radius: 14px;
  }
  .step-number {
    flex: none;
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    background: ${themedPalette.ink};
    color: ${themedPalette.paper};
    font: 700 13px/1 ${fonts.sans};
  }
  li > div {
    min-width: 0;
  }
  p {
    margin: 2px 0 10px;
    font: 500 18px/1.5 ${fonts.serif};
  }
  .citations {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
  .citations a {
    position: relative;
    display: inline-grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 7px;
    background: ${themedPalette.cite_bg};
    color: ${themedPalette.cite};
    font: 700 13px/1 ${fonts.sans};
    text-decoration: none;
    &::after {
      content: '';
      position: absolute;
      inset: -8px;
    }
    &:hover {
      background: ${themedPalette.cite};
      color: ${themedPalette.paper};
    }
  }
  ${media.phone} {
    > ol > li {
      padding: 14px;
    }
    p {
      font-size: 17px;
    }
  }
`;

const Watch = styled.p`
  max-width: 760px;
  margin: 20px 0 0;
  padding: 16px 18px;
  border-left: 3px solid ${themedPalette.ink};
  background: ${themedPalette.soft};
  color: ${themedPalette.ink2};
  font: 500 15px/1.5 ${fonts.sans};
  b {
    color: ${themedPalette.ink};
  }
`;

const Forecasts = styled(Section)`
  max-width: 760px;
  ul {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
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
    text-decoration: none;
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

const Sources = styled(Section)`
  ol {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 12px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    gap: 12px;
    padding: 16px;
    border: 1px solid ${themedPalette.line};
    border-radius: 14px;
    scroll-margin: 90px 0 24px;
  }
  li > b {
    flex: none;
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 7px;
    background: ${themedPalette.cite_bg};
    color: ${themedPalette.cite};
    font: 700 13px/1 ${fonts.sans};
  }
  li > div {
    min-width: 0;
    display: grid;
    gap: 4px;
    align-content: start;
  }
  small {
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
  }
  a {
    display: flex;
    align-items: center;
    min-height: 44px;
    color: ${themedPalette.ink};
    font: 600 17px/1.35 ${fonts.serif};
    text-decoration: none;
    &:hover {
      color: ${themedPalette.cite};
    }
  }
  .empty {
    margin: 0;
    color: ${themedPalette.mute};
    font: 500 14px/1.5 ${fonts.sans};
  }
  ${media.phone} {
    ol {
      grid-template-columns: minmax(0, 1fr);
    }
    li {
      padding: 14px;
    }
  }
`;

const Disclaimer = styled.p`
  max-width: 760px;
  margin: 24px 0 0;
  color: ${themedPalette.mute};
  font: 500 13px/1.5 ${fonts.sans};
`;

export default AffectedPage;

