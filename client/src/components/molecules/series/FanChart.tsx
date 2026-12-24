import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import styled from 'styled-components';
import { chartModel, dateLabel, formatValue, nearestIndex, tickLabel } from '@/lib/series';
import { fonts, themedPalette } from '@/styles/themes';
import type { SeriesBandPoint, SeriesFrequency, SeriesPoint } from '@/types/series';

type Props = {
  actual: SeriesPoint[];
  forecast: SeriesPoint[];
  band: SeriesBandPoint[];
  unit: string;
  frequency: SeriesFrequency;
  forecastLabel: string | null;
  title: string;
};

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    setWidth(node.clientWidth || 640);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width) || 640));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function FanChart({ actual, forecast, band, unit, frequency, forecastLabel, title }: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const height = width < 520 ? 240 : 300;
  const box = useMemo(() => ({ width, height, top: 14, right: 12, bottom: 30, left: width < 520 ? 52 : 64 }), [width, height]);
  const model = useMemo(() => chartModel(actual, forecast, band, box, frequency), [actual, forecast, band, box, frequency]);
  const [active, setActive] = useState<number | null>(null);
  const point = active === null ? null : model.points[active];

  const onPointer = (event: PointerEvent<SVGRectElement>) => {
    const rect = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (!rect) return;
    setActive(nearestIndex(model.points, event.clientX - rect.left));
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = model.points.length - 1;
    if (last < 0) return;
    const keys: Record<string, number> = {
      ArrowLeft: Math.max(0, (active ?? last + 1) - 1),
      ArrowRight: Math.min(last, (active ?? -1) + 1),
      Home: 0,
      End: last,
    };
    if (event.key in keys) {
      event.preventDefault();
      setActive(keys[event.key]);
    } else if (event.key === 'Escape') {
      setActive(null);
    }
  };

  // The tip sits beside the point, on whichever side has more room.
  const tipStyle = point
    ? point.x > width / 2
      ? { right: width - point.x + 12 }
      : { left: point.x + 12 }
    : {};

  return (
    <Wrap
      ref={ref}
      tabIndex={0}
      role="group"
      aria-label={`${title}. Chart of actual values${forecastLabel ? ` and ${forecastLabel}` : ''}. Use the arrow keys to read values; the table below lists them.`}
      onKeyDown={onKey}
      onBlur={() => setActive(null)}
    >
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false">
        <g className="grid">
          {model.ticks.map((tick) => (
            <g key={tick.value}>
              <line x1={box.left} x2={width - box.right} y1={tick.y} y2={tick.y} />
              <text x={box.left - 8} y={tick.y} dy="0.32em" textAnchor="end">
                {tickLabel(tick.value, unit)}
              </text>
            </g>
          ))}
        </g>
        {model.band && <path className="band" d={model.band} />}
        {model.divider !== null && (
          <line className="divider" x1={model.divider} x2={model.divider} y1={box.top} y2={height - box.bottom} />
        )}
        <path className="actual" d={model.actual} />
        {model.forecast && <path className="forecast" d={model.forecast} />}
        <g className="xlabels">
          {model.xLabels.map((label) => (
            <text key={`${label.x}-${label.label}`} x={label.x} y={height - 8} textAnchor={label.anchor}>
              {label.label}
            </text>
          ))}
        </g>
        {point && (
          <g className="cursor">
            <line x1={point.x} x2={point.x} y1={box.top} y2={height - box.bottom} />
            <circle cx={point.x} cy={point.y} r={5} className={point.kind} />
          </g>
        )}
        <rect
          className="hit"
          x={box.left}
          y={0}
          width={Math.max(0, width - box.left - box.right)}
          height={height}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setActive(null)}
        />
      </svg>
      {point && (
        <Tip style={tipStyle} role="status">
          <span>{dateLabel(point.date, frequency)} · {point.kind === 'actual' ? 'Actual' : forecastLabel}</span>
          <b>{formatValue(point.value, unit)}</b>
          {point.low !== undefined && point.high !== undefined && (
            <small>80% band {formatValue(point.low, unit)} to {formatValue(point.high, unit)}</small>
          )}
        </Tip>
      )}
    </Wrap>
  );
}

const Wrap = styled.div`
  position: relative;
  width: 100%;
  border-radius: 14px;
  outline: none;
  touch-action: pan-y;
  &:focus-visible {
    box-shadow: 0 0 0 3px ${themedPalette.cite_bg}, 0 0 0 4px ${themedPalette.cite};
  }
  svg {
    display: block;
    overflow: visible;
  }
  text {
    fill: ${themedPalette.mute};
    font: 500 13px/1 ${fonts.sans};
    font-variant-numeric: tabular-nums;
  }
  .grid line {
    stroke: ${themedPalette.line};
    stroke-width: 1;
  }
  .band {
    fill: ${themedPalette.cite};
    fill-opacity: 0.16;
    stroke: none;
  }
  .divider {
    stroke: ${themedPalette.mute};
    stroke-width: 1;
    stroke-dasharray: 2 4;
  }
  .actual,
  .forecast {
    fill: none;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .actual {
    stroke: ${themedPalette.ink};
  }
  .forecast {
    stroke: ${themedPalette.cite};
    stroke-dasharray: 6 5;
  }
  .cursor line {
    stroke: ${themedPalette.ink2};
    stroke-width: 1;
  }
  .cursor circle {
    stroke: ${themedPalette.paper};
    stroke-width: 2;
    fill: ${themedPalette.ink};
    &.forecast {
      fill: ${themedPalette.cite};
      stroke-dasharray: none;
    }
  }
  .hit {
    fill: transparent;
    cursor: crosshair;
  }
`;

const Tip = styled.div`
  position: absolute;
  top: 4px;
  display: grid;
  gap: 2px;
  min-width: 160px;
  padding: 8px 12px;
  border: 1px solid ${themedPalette.line};
  border-radius: 10px;
  background: ${themedPalette.paper};
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
  pointer-events: none;
  span,
  small {
    color: ${themedPalette.mute};
    font: 500 13px/1.3 ${fonts.sans};
  }
  b {
    color: ${themedPalette.ink};
    font: 700 16px/1.3 ${fonts.sans};
    font-variant-numeric: tabular-nums;
  }
`;

export default FanChart;
