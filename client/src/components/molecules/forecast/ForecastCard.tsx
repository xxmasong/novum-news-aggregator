import styled from 'styled-components';
import { Link } from 'react-router-dom';
import { areaLabel, deadlineLabel, inTen, likelihoodWord, notChance } from '@/lib/forecast';
import { ease, fonts, themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import type { Forecast, ForecastStatus } from '@/types/forecast';

const statusText: Record<Exclude<ForecastStatus, 'open'>, string> = {
  yes: 'Happened',
  no: "Didn't happen",
  unresolvable: "Couldn't be checked",
};

export function OutcomeChip({ status }: { status: Exclude<ForecastStatus, 'open'> }) {
  return <StatusChip $status={status}>{statusText[status]}</StatusChip>;
}

function rangeText(forecast: Forecast): string | null {
  if (forecast.range_low === null && forecast.range_high === null) return null;
  const unit = forecast.unit ? ` ${forecast.unit}` : '';
  if (forecast.range_low === null) return `Up to ${forecast.range_high}${unit}`;
  if (forecast.range_high === null) return `${forecast.range_low} or more${unit}`;
  return `${forecast.range_low}–${forecast.range_high}${unit}`;
}

function ForecastCard({ forecast }: { forecast: Forecast }) {
  const range = rangeText(forecast);
  const width = `${Math.max(0, Math.min(1, forecast.probability)) * 100}%`;

  return (
    <Card>
      <Topline>
        <Area>{areaLabel(forecast.area)}</Area>
        {forecast.status !== 'open' && <OutcomeChip status={forecast.status} />}
      </Topline>
      <Question>{forecast.question}</Question>
      <Chance>
        <strong>{inTen(forecast.probability)}</strong>
        <span>{likelihoodWord(forecast.probability)}</span>
      </Chance>
      <ChanceBar aria-hidden="true"><span style={{ width }} /></ChanceBar>
      <Opposite>{notChance(forecast.probability)}</Opposite>
      {range && <Range><b>Range:</b> {range}</Range>}
      <Meta>Settles {deadlineLabel(forecast.deadline_at)}</Meta>
      {forecast.action?.trim() && <Action><b>What you can do:</b> {forecast.action}</Action>}
      <FooterLink to={`/forecast/${forecast.id}`} aria-label={`View forecast and its ${forecast.sources.length} sources`}>
        {forecast.sources.length} {forecast.sources.length === 1 ? 'source' : 'sources'}
        <span aria-hidden="true">→</span>
      </FooterLink>
    </Card>
  );
}

const Card = styled.article`
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100%;
  padding: clamp(18px, 3vw, 24px);
  border: 1px solid ${themedPalette.line};
  border-radius: 16px;
  background: ${themedPalette.paper};
  color: ${themedPalette.ink};
`;

const Topline = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 28px;
`;

const Area = styled.span`
  color: ${themedPalette.cite};
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.09em;
  text-transform: uppercase;
`;

const StatusChip = styled.span<{ $status: Exclude<ForecastStatus, 'open'> }>`
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 3px 9px;
  border-radius: 8px;
  background: ${({ $status }) => ($status === 'yes' ? themedPalette.agree_bg : $status === 'no' ? themedPalette.clash_bg : themedPalette.soft)};
  color: ${({ $status }) => ($status === 'yes' ? themedPalette.agree : $status === 'no' ? themedPalette.clash : themedPalette.mute)};
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
`;

const Question = styled.h3`
  margin: 14px 0 20px;
  font-family: ${fonts.serif};
  font-size: clamp(1.35rem, 3vw, 1.75rem);
  font-weight: 600;
  line-height: 1.12;
  letter-spacing: -0.015em;
  text-wrap: balance;
`;

const Chance = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 12px;
  strong {
    font-family: ${fonts.serif};
    font-size: clamp(2.25rem, 7vw, 3.5rem);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    line-height: 0.95;
  }
  span {
    color: ${themedPalette.ink2};
    font-size: 15px;
    font-weight: 700;
  }
`;

const ChanceBar = styled.div`
  height: 5px;
  margin-top: 16px;
  border-radius: 3px;
  overflow: hidden;
  background: ${themedPalette.soft};
  span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: ${themedPalette.cite};
  }
`;

const Opposite = styled.p`
  margin: 7px 0 18px;
  color: ${themedPalette.mute};
  font-size: 13px;
  line-height: 1.4;
`;

const Range = styled.p`
  margin: 0 0 8px;
  color: ${themedPalette.ink2};
  font-size: 13px;
  line-height: 1.5;
`;

const Meta = styled.p`
  margin: 0 0 14px;
  color: ${themedPalette.ink2};
  font-size: 14px;
  font-weight: 600;
`;

const Action = styled.p`
  margin: 0 0 16px;
  padding: 12px 14px;
  border-radius: 12px;
  background: ${themedPalette.soft};
  color: ${themedPalette.ink2};
  font-size: 14px;
  line-height: 1.45;
  b {
    color: ${themedPalette.ink};
  }
`;

const FooterLink = styled(Link)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid ${themedPalette.line};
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
    &:hover {
      color: ${themedPalette.ink};
    }
  }
`;

export default ForecastCard;
