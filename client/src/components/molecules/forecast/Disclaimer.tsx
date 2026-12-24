import styled from 'styled-components';
import { themedPalette } from '@/styles/themes';

function Disclaimer({ children }: { children: string }) {
  return <Note>{children}</Note>;
}

const Note = styled.p`
  margin: 18px 0 0;
  color: ${themedPalette.mute};
  font-size: 13px;
  line-height: 1.5;
`;

export default Disclaimer;
