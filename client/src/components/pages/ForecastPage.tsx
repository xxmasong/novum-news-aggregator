import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { Link, RouteComponentProps } from 'react-router-dom';
import MainResponsive from '@/components/atoms/MainResponsive';
import ForecastCard from '@/components/molecules/forecast/ForecastCard';
import Disclaimer from '@/components/molecules/forecast/Disclaimer';
import PageTemplate from '@/components/templates/PageTemplate';
import { get } from '@/services/ApiService';
import { ease, fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import type { ForecastDetail } from '@/types/forecast';

function useForecast(id: string) {
  const [data, setData] = useState<ForecastDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    setData(null);
    setFailed(false);
    setLoading(true);
    get(`/api/forecasts/${encodeURIComponent(id)}`)
      .then((res) => {
        if (!live) return;
        if (res?.status === 200 && res.data?.data?.forecast) setData(res.data.data);
        else setFailed(true);
      })
      .catch(() => live && setFailed(true))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [id]);

  return { data, failed, loading };
}

function ForecastPage({ match }: RouteComponentProps<{ id: string }>) {
  const { data, failed, loading } = useForecast(match.params.id);
  const forecast = data?.forecast;

  return (
    <PageTemplate>
      <Wrap>
        <Head>
          <Eyebrow>Forecast</Eyebrow>
          <h1>What happens next</h1>
        </Head>

        {loading && <Note role="status">Loading this forecast…</Note>}
        {failed && <Note role="status">This forecast could not be found or loaded. Try again in a moment.</Note>}

        {forecast && (
          <>
            <ForecastCard forecast={forecast} />

            <Section aria-labelledby="settlement-rule">
              <h2 id="settlement-rule">How it is checked</h2>
              <Rule><b>How it&rsquo;s settled:</b> {forecast.rule}</Rule>
              {forecast.resolution_note && <Resolution><b>Result:</b> {forecast.resolution_note}</Resolution>}
            </Section>

            <Section aria-labelledby="forecast-sources">
              <h2 id="forecast-sources">Sources</h2>
              {forecast.sources.length > 0 ? (
                <Sources>
                  {forecast.sources.map((source) => (
                    <li key={source.id}>
                      <ExternalLink href={source.link} target="_blank" rel="noopener">
                        <span>{source.source_id}</span>
                        <strong>{source.title}</strong>
                      </ExternalLink>
                    </li>
                  ))}
                </Sources>
              ) : <Muted>No source links are available for this forecast.</Muted>}
            </Section>

            <Links aria-label="Related pages">
              {forecast.story_id !== null && <RelatedLink to={`/story/${forecast.story_id}`}>Read the news story</RelatedLink>}
              {forecast.supersedes_id && <RelatedLink to={`/forecast/${forecast.supersedes_id}`}>Replaces forecast {forecast.supersedes_id}</RelatedLink>}
              {forecast.superseded_by && <RelatedLink to={`/forecast/${forecast.superseded_by}`}>Superseded by forecast {forecast.superseded_by}</RelatedLink>}
            </Links>

            <Disclaimer>{data.disclaimer}</Disclaimer>
          </>
        )}
      </Wrap>
    </PageTemplate>
  );
}

const Wrap = styled(MainResponsive)`
  max-width: 820px;
  padding-top: clamp(24px, 6vw, 64px);
  padding-bottom: 48px;
  color: ${themedPalette.ink};
`;

const Head = styled.header`
  margin-bottom: 24px;
  h1 {
    margin: 6px 0 0;
    font-family: ${fonts.serif};
    font-size: clamp(2rem, 5vw, 3.2rem);
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.02em;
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

const Section = styled.section`
  margin-top: clamp(32px, 6vw, 52px);
  h2 {
    margin: 0 0 12px;
    font-family: ${fonts.serif};
    font-size: clamp(1.5rem, 3vw, 2rem);
    font-weight: 600;
  }
`;

const Rule = styled.p`
  margin: 0;
  padding: 18px;
  border-left: 3px solid ${themedPalette.cite};
  background: ${themedPalette.soft};
  color: ${themedPalette.ink2};
  font-size: 16px;
  line-height: 1.55;
  b { color: ${themedPalette.ink}; }
`;

const Resolution = styled.p`
  margin: 12px 0 0;
  color: ${themedPalette.ink2};
  font-size: 15px;
  line-height: 1.5;
`;

const Sources = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid ${themedPalette.line};
  li { border-bottom: 1px solid ${themedPalette.line}; }
`;

const ExternalLink = styled.a`
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 64px;
  padding: 10px 0;
  color: ${themedPalette.ink};
  text-decoration: none;
  transition: color 0.2s ${ease};
  &:link, &:visited, &:hover, &:active { text-decoration: none; }
  span {
    color: ${themedPalette.mute};
    font-size: 13px;
    font-weight: 700;
  }
  strong {
    margin-top: 2px;
    font-family: ${fonts.serif};
    font-size: 18px;
    line-height: 1.35;
  }
  &:focus-visible {
    outline: 2px solid ${themedPalette.cite};
    outline-offset: 3px;
  }
  ${media.hover} {
    &:hover { color: ${themedPalette.cite}; }
  }
`;

const Muted = styled.p`
  color: ${themedPalette.mute};
  font-size: 14px;
`;

const Links = styled.nav`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  margin-top: 28px;
`;

const RelatedLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: ${themedPalette.cite};
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
  transition: color 0.2s ${ease};
  &:link, &:visited, &:hover, &:active { text-decoration: none; }
  &:focus-visible {
    outline: 2px solid ${themedPalette.cite};
    outline-offset: 3px;
  }
  ${media.hover} {
    &:hover { color: ${themedPalette.ink}; }
  }
`;

export default ForecastPage;
