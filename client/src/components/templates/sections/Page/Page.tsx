import { Fragment } from 'react';
import PageRouter from '@/routes/PageRouter';
import { ToastContainer, Flip } from 'react-toastify';
import BodyTransition from '@/components/atoms/BodyTransition';
import 'react-toastify/dist/ReactToastify.css';
import { createGlobalStyle } from 'styled-components';
import { ease, fonts, themedPalette, themes } from '@/styles/themes';

function Page() {
  return (
    <Fragment>
      <GlobalStyles />
      <BodyTransition />
      <ToastContainer
        transition={Flip}
        position="top-right"
        autoClose={3000}
        closeOnClick
        pauseOnHover
      />
      <PageRouter />
    </Fragment>
  );
}

const GlobalStyles = createGlobalStyle`
body {
  margin: 0;
  padding: 0;
  font-family: ${fonts.sans};
  font-size: 16px;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: ${themedPalette.ink};
  box-sizing: border-box;
  overflow-x: clip;
}

* {
  box-sizing: inherit;
}

h1, h2, h3, h4 {
  font-family: ${fonts.serif};
  font-weight: 600;
  line-height: 1.08;
  letter-spacing: -0.01em;
}

a {
  color: inherit;
}

a, a:hover, a:focus, a:active, a:visited {
  text-decoration: none;
}

:focus-visible {
  outline: 2px solid ${themedPalette.cite};
  outline-offset: 2px;
  border-radius: 6px;
}

::selection {
  background: ${themedPalette.cite_bg};
  color: ${themedPalette.ink};
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    transition: none !important;
    animation: none !important;
    scroll-behavior: auto !important;
  }
}

:root {
  --ease: ${ease};
}

code {
  font-family: 'Fira Mono', source-code-pro, Menlo, Monaco, Consolas, 'Courier New',
    monospace;
}

input, button, textarea {
  font-family: inherit;
}

html, body, #root {
  height: 100%;
}

body {
  ${themes.light}
  color-scheme: light;
}

@media (prefers-color-scheme: dark) {
  body {
    ${themes.dark}
    color-scheme: dark;
  }
}

body[data-theme='light'] {
  ${themes.light};
  color-scheme: light;
}

body[data-theme='dark'] {
  ${themes.dark};
  color-scheme: dark;
}

`;


export default Page;
