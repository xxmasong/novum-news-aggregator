import styled from 'styled-components';
import { Link } from 'react-router-dom';
import ForecastCard from './ForecastCard';
import Disclaimer from './Disclaimer';
import useForecasts from '@/hooks/useForecasts';
import { ease, fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';

function WhatsComing() {
  const { data, failed, loading } = useForecasts();
  const forecasts = data?.forecasts.filter((forecast) => forecast.status === 'open').slice(0, 4) ?? [];

  if (loading || failed || forecasts.length === 0) return null;

  return (
    <Section aria-labelledby="whats-coming-title">
      <Heading>
        <div>
          <h2 id="whats-coming-title">What&rsquo;s coming</h2>
          <p>Checkable forecasts from today&rsquo;s news. We score every one in public.</p>
        </div>
        <RecordLink to="/record">Track record</RecordLink>
      </Heading>
      <Cards>
        {forecasts.map((forecast) => <ForecastCard key={forecast.id} forecast={forecast} />)}
      </Cards>
      <Disclaimer>{data?.disclaimer ?? ''}</Disclaimer>
    </Section>
  );
}

const Section = styled.section`
  margin: clamp(24px, 5vw, 48px) 0;
  color: ${themedPalette.ink};
`;

const Heading = styled.div`
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
  h2 {
    margin: 0 0 4px;
    font-family: ${fonts.serif};
    font-size: clamp(1.75rem, 4vw, 2.4rem);
    font-weight: 600;
    letter-spacing: -0.015em;
  }
  p {
    margin: 0;
    color: ${themedPalette.mute};
    font-size: 14px;
    line-height: 1.45;
  }
  ${media.phone} {
    align-items: start;
    flex-direction: column;
    gap: 8px;
  }
`;

const RecordLink = styled(Link)`
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  flex: 0 0 auto;
  color: ${themedPalette.cite};
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
  transition: color 0.2s ${ease};
  &:link, &:visited, &:hover, &:active {
    text-decoration: none;
  }
  &:focus-visible {
    outline: 2px solid ${themedPalette.cite};
    outline-offset: 3px;
  }
  ${media.hover} {
    &:hover { color: ${themedPalette.ink}; }
  }
`;

const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  ${media.custom(819)} {
    display: flex;
    gap: 12px;
    margin-inline: -12px;
    padding-inline: 12px;
    overflow-x: auto;
    overscroll-behavior-inline: contain;
    scroll-snap-type: inline mandatory;
    scrollbar-width: none;
    &::-webkit-scrollbar { display: none; }
    > * {
      flex: 0 0 min(82vw, 360px);
      scroll-snap-align: start;
    }
  }
`;

export default WhatsComing;
