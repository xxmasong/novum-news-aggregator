import { createGlobalStyle } from 'styled-components';
import { themedPalette } from '@/styles/themes';

/** Every page sits on paper; panels use the soft tone on top of it. */
const PaperBackground = createGlobalStyle`
  body {
    background: ${themedPalette.paper};
  }
`;

function Background() {
  return <PaperBackground />;
}

export default Background;
