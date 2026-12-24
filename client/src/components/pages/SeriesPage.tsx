import { useMemo } from 'react';
import styled from 'styled-components';
import { Link, RouteComponentProps } from 'react-router-dom';
import Skeleton from '@/components/atoms/Skeleton';
import FanChart from '@/components/molecules/series/FanChart';
import { useSeriesDetail } from '@/hooks/useSeries';
import { changeDirection, changeLabel, dateLabel, errorLabel, formatValue } from '@/lib/series';
import { fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import type { SeriesDetail } from '@/types/series';

const DAILY_WINDOW = 90;
const ARROWS = { up: '▲', down: '▼', flat: '■' };

function SeriesPage({ match }: RouteComponentProps<{ key: string }>) {
  const { data, failed, loading, retry } = useSeriesDetail(match.params.key);

  return (
    <Block>
      <Back to="/data">
        <span aria-hidden="true">←</span> All data
      </Back>

      <div aria-live="polite" aria-busy={loading}>
        {loading && !data && (
          <Loading>
            <Skeleton width="60%" />
            <Skeleton width="30%" />
            <Skeleton width="100%" />
          </Loading>
        )}
        {failed === 'missing' && (
          <Notice role="alert"><p>Novum does not track this series.</p></Notice>
        )}
        {failed === 'network' && !data && (
          <Notice role="alert">
            <p>Novum could not be reached. Check the connection and try again.</p>
            <button type="button" onClick={retry}>Try again</button>
          </Notice>
        )}
        {data && <SeriesView data={data} />}
      </div>
    </Block>
  );
}

function SeriesView({ data }: { data: SeriesDetail }) {
  const { series, forecast, band, backtest } = data;
  const actual = useMemo(
    () => (series.frequency === 'daily' ? data.points.slice(-DAILY_WINDOW) : data.points),
    [data.points, series.frequency],
  );
  const direction = changeDirection(series);
  const change = changeLabel(series);
  const bandByDate = new Map(band.map((b) => [b.date, b]));
  const method = forecast?.method;

  return (
    <article>
      <h1>{series.name}</h1>

      {series.latest ? (
        <Headline>
          <span className="value">{formatValue(series.latest.value, series.unit)}</span>
          <span className="meta">
            {direction && change && (
              <span className="change"><span aria-hidden="true">{ARROWS[direction]}</span> {change}</span>
            )}
            <span>{dateLabel(series.latest.date, series.frequency)}</span>
          </span>
        </Headline>
      ) : (
        <Notice><p>No data yet. The source has not answered so far; Novum shows nothing rather than guessing.</p></Notice>
      )}

      {actual.length > 1 && (
        <ChartCard aria-labelledby="series-chart-h">
          <h2 id="series-chart-h" className="sr-only">Chart</h2>
          <Legend>
            <li><i className="solid" aria-hidden="true" /> Actual</li>
            {forecast && <li><i className="dashed" aria-hidden="true" /> {forecast.label}</li>}
            {band.length > 0 && <li><i className="band" aria-hidden="true" /> 80% band</li>}
          </Legend>
          <FanChart
            actual={actual}
            forecast={forecast?.points ?? []}
            band={band}
            unit={series.unit}
            frequency={series.frequency}
            forecastLabel={forecast?.label ?? null}
            title={series.name}
          />
        </ChartCard>
      )}

      {series.latest && (
        <Facts>
          <p className="error"><b>{errorLabel(backtest)}</b></p>
          {method === 'provider' && (
            <p>
              The dashed line is Open-Meteo&rsquo;s own forecast. The typical error compares its past day-ahead
              forecasts with what was then observed{backtest ? `, over the last ${backtest.points} days` : ''}.
              The band shows where 8 in 10 of those past misses fell.
            </p>
          )}
          {(method === 'damped_trend' || method === 'seasonal_naive') && (
            <p>
              The dashed line is a simple statistical estimate by Novum
              ({method === 'damped_trend' ? 'a trend that flattens out over time' : 'the value one season earlier'}), picked because
              it missed least when replayed over the last {backtest?.points ?? 0} {series.frequency === 'annual' ? 'years' : 'points'}.
              The band shows where 8 in 10 of those misses fell. It knows nothing about the news.
            </p>
          )}
          {!forecast && <p>No forecast yet: there is not enough history to score one.</p>}
          <p>
            Source:{' '}
            <a href={series.source_url} target="_blank" rel="noopener">
              {series.source_name}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </Facts>
      )}

      {series.latest && (
        <Numbers>
          <summary>Show the numbers</summary>
          <table>
            <caption className="sr-only">{series.name}: recent values and forecast</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Value</th>
                <th scope="col">80% band</th>
              </tr>
            </thead>
            <tbody>
              {(forecast?.points ?? []).map((point) => {
                const b = bandByDate.get(point.date);
                return (
                  <tr key={`f-${point.date}`} className="forecast">
                    <td>{dateLabel(point.date, series.frequency)} <small>forecast</small></td>
                    <td>{formatValue(point.value, series.unit)}</td>
                    <td>{b ? `${formatValue(b.low, series.unit)} to ${formatValue(b.high, series.unit)}` : '–'}</td>
                  </tr>
                );
              })}
              {actual.slice(-14).reverse().map((point) => (
                <tr key={`a-${point.date}`}>
                  <td>{dateLabel(point.date, series.frequency)}</td>
                  <td>{formatValue(point.value, series.unit)}</td>
                  <td>–</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Numbers>
      )}

      <Disclaimer>{data.disclaimer}</Disclaimer>
    </article>
  );
}

const Block = styled.main`
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  padding: 24px 28px 48px;
  h1 {
    max-width: 760px;
    margin: 8px 0 10px;
    font-size: clamp(2rem, 1.4rem + 2.4vw, 3rem);
    line-height: 1;
    letter-spacing: -0.03em;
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
    padding: 12px 16px 40px;
  }
`;

const Back = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 12px 0 0;
  color: ${themedPalette.mute};
  font: 600 14px/1 ${fonts.sans};
  text-decoration: none;
  &:hover {
    color: ${themedPalette.ink};
  }
`;

const Headline = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 16px;
  .value {
    font: 600 40px/1.1 ${fonts.serif};
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }
  .meta {
    display: flex;
    gap: 12px;
    color: ${themedPalette.mute};
    font: 500 14px/1.4 ${fonts.sans};
    font-variant-numeric: tabular-nums;
  }
  .change {
    color: ${themedPalette.ink2};
    font-weight: 600;
  }
`;

const ChartCard = styled.section`
  margin-top: 24px;
  padding: 18px 18px 12px;
  border: 1px solid ${themedPalette.line};
  border-radius: 16px;
  background: ${themedPalette.paper};
  ${media.phone} {
    margin-left: -4px;
    margin-right: -4px;
    padding: 14px 10px 8px;
  }
`;

const Legend = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin: 0 0 12px;
  padding: 0;
  list-style: none;
  color: ${themedPalette.ink2};
  font: 500 13px/1.3 ${fonts.sans};
  li {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  i {
    display: inline-block;
    width: 22px;
    height: 0;
    border-top: 2px solid ${themedPalette.ink};
  }
  i.dashed {
    border-top: 2px dashed ${themedPalette.cite};
  }
  i.band {
    height: 12px;
    border: 0;
    border-radius: 3px;
    background: ${themedPalette.cite};
    opacity: 0.25;
  }
`;

const Facts = styled.section`
  max-width: 760px;
  margin-top: 20px;
  p {
    margin: 0 0 10px;
    color: ${themedPalette.ink2};
    font: 500 15px/1.55 ${fonts.sans};
  }
  .error b {
    color: ${themedPalette.ink};
    font: 700 17px/1.4 ${fonts.sans};
  }
  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    color: ${themedPalette.cite};
    font-weight: 600;
    text-decoration: none;
    &:hover {
      color: ${themedPalette.ink};
    }
  }
`;

const Numbers = styled.details`
  max-width: 760px;
  margin-top: 12px;
  summary {
    display: flex;
    align-items: center;
    min-height: 44px;
    color: ${themedPalette.ink};
    font: 600 15px/1 ${fonts.sans};
    cursor: pointer;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font: 500 14px/1.4 ${fonts.sans};
    font-variant-numeric: tabular-nums;
  }
  th,
  td {
    padding: 8px 6px;
    border-bottom: 1px solid ${themedPalette.line};
    text-align: left;
  }
  th {
    color: ${themedPalette.mute};
    font-size: 13px;
    font-weight: 600;
  }
  tr.forecast td {
    color: ${themedPalette.cite};
  }
  small {
    color: ${themedPalette.mute};
    font-size: 13px;
  }
`;

const Loading = styled.div`
  display: grid;
  gap: 10px;
  max-width: 760px;
  margin-top: 16px;
  padding: 22px;
  border-radius: 16px;
  background: ${themedPalette.soft};
`;

const Notice = styled.div`
  max-width: 760px;
  margin-top: 16px;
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

const Disclaimer = styled.p`
  max-width: 760px;
  margin: 24px 0 0;
  color: ${themedPalette.mute};
  font: 500 13px/1.5 ${fonts.sans};
`;

export default SeriesPage;
