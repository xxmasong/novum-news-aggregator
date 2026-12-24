import styled from 'styled-components';
import { sparklinePath } from '@/lib/series';
import { themedPalette } from '@/styles/themes';

const WIDTH = 240;
const HEIGHT = 44;

function Sparkline({ values }: { values: number[] }) {
  const path = sparklinePath(values, WIDTH, HEIGHT, 3);
  if (!path) return <Empty aria-hidden="true" />;

  return (
    <Svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path d={path} vectorEffect="non-scaling-stroke" />
    </Svg>
  );
}

const Svg = styled.svg`
  display: block;
  width: 100%;
  height: ${HEIGHT}px;
  overflow: visible;
  path {
    fill: none;
    stroke: ${themedPalette.ink};
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

const Empty = styled.div`
  height: ${HEIGHT}px;
  border-bottom: 1px dashed ${themedPalette.line};
`;

export default Sparkline;
