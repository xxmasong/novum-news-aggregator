import styled from 'styled-components';
import { Link } from 'react-router-dom';
import Skeleton from '@/components/atoms/Skeleton';
import Sparkline from '@/components/molecules/series/Sparkline';
import { useSeriesIndex } from '@/hooks/useSeries';
import { changeDirection, changeLabel, dateLabel, formatValue } from '@/lib/series';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import type { SeriesSummary } from '@/types/series';

const GROUPS: { title: string; test: (s: SeriesSummary) => boolean }[] = [
  { title: 'Peso exchange rates', test: (s) => s.unit === 'PHP' },
  { title: 'Weather', test: (s) => s.unit === '°C' || s.unit === 'mm' },
  { title: 'Prices', test: (s) => s.unit === '%' },
];

const ARROWS = { up: '▲', down: '▼', flat: '■' };

function DataPage() {
  const { data, failed, loading, retry } = useSeriesIndex();

  return (
    <Block>
      <h1>Philippine data</h1>
      <p className="lede">Real numbers from free public sources, with simple forecasts and how wrong they usually are.</p>

      <div aria-live="polite" aria-busy={loading}>
        {loading && !data && (
          <Grid>
            {[0, 1, 2].map((i) => (
              <li key={i}><Card as="div"><Skeleton width="70%" /><Skeleton width="40%" /><Skeleton width="100%" /></Card></li>
            ))}
          </Grid>
        )}

        {failed && !data && (
          <Notice role="alert">
            <p>Novum could not be reached. Check the connection and try again.</p>
            <button type="button" onClick={retry}>Try again</button>
          </Notice>
        )}

        {data && GROUPS.map((group) => {
          const items = data.series.filter(group.test);
          if (!items.length) return null;
          const id = `data-${group.title.replace(/\W+/g, '-').toLowerCase()}`;
          return (
            <Group key={group.title} aria-labelledby={id}>
              <h2 id={id}>{group.title}</h2>
              <Grid>
                {items.map((series) => (
                  <li key={series.key}><SeriesCard series={series} /></li>
                ))}
              </Grid>
            </Group>
          );
        })}

        {data && (
          <Footer>
            <p>{data.limits}</p>
            <p>{data.disclaimer}</p>
          </Footer>
        )}
      </div>
    </Block>
  );
}

function SeriesCard({ series }: { series: SeriesSummary }) {
  const direction = changeDirection(series);
  const change = changeLabel(series);

  return (
    <Card to={`/data/${series.key}`}>
      <span className="name">{series.name}</span>
      {series.latest ? (
        <>
          <span className="value">{formatValue(series.latest.value, series.unit)}</span>
          <span className="meta">
            {direction && change && (
              <span className={`change ${direction}`}>
                <span aria-hidden="true">{ARROWS[direction]}</span> {change}
              </span>
            )}
            <span>{dateLabel(series.latest.date, series.frequency)}</span>
          </span>
          <Sparkline values={series.spark} />
        </>
      ) : (
        <span className="empty">No data yet</span>
      )}
      <span className="source">{series.source_name}</span>
    </Card>
  );
}

const Block = styled.main`
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  padding: 32px 28px 48px;
  h1 {
    margin: 0 0 6px;
    font-size: clamp(2.125rem, 1.4rem + 3vw, 3.25rem);
    line-height: 0.98;
    letter-spacing: -0.03em;
  }
  .lede {
    max-width: 760px;
    margin: 0 0 8px;
    color: ${themedPalette.mute};
    font-size: 15px;
  }
  @media (max-width: 520px) {
    padding: 16px 16px 40px;
  }
`;

const Group = styled.section`
  margin-top: 28px;
  h2 {
    margin: 0 0 12px;
    color: ${themedPalette.mute};
    font: 600 13px/1.3 ${fonts.sans};
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
`;

const Grid = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
  ${media.phone} {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const Card = styled(Link)`
  display: grid;
  gap: 8px;
  min-height: 44px;
  height: 100%;
  padding: 16px;
  border: 1px solid ${themedPalette.line};
  border-radius: 14px;
  background: ${themedPalette.paper};
  color: ${themedPalette.ink};
  text-decoration: none;
  transition: border-color 0.2s var(--ease), background-color 0.2s var(--ease);
  &:hover {
    border-color: ${themedPalette.ink2};
    background: ${themedPalette.soft};
  }
  &:focus-visible {
    outline: 2px solid ${themedPalette.cite};
    outline-offset: 2px;
  }
  .name {
    font: 600 15px/1.35 ${fonts.sans};
  }
  .value {
    font: 600 28px/1.1 ${fonts.serif};
    letter-spacing: -0.01em;
    font-variant-numeric: tabular-nums;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    color: ${themedPalette.mute};
    font: 500 13px/1.4 ${fonts.sans};
    font-variant-numeric: tabular-nums;
  }
  .change {
    color: ${themedPalette.ink2};
    font-weight: 600;
  }
  .empty {
    padding: 14px 0;
    color: ${themedPalette.mute};
    font: 500 15px/1.4 ${fonts.sans};
  }
  .source {
    color: ${themedPalette.mute};
    font: 500 13px/1.3 ${fonts.sans};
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

const Footer = styled.div`
  max-width: 760px;
  margin-top: 28px;
  p {
    margin: 0 0 6px;
    color: ${themedPalette.mute};
    font: 500 13px/1.5 ${fonts.sans};
  }
`;

export default DataPage;
