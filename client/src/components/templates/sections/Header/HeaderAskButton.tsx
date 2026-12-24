import { IconLink } from './HeaderSearchButton';

function HeaderAskButton() {
  return (
    <IconLink to="/ask" aria-label="Ask the news" title="Ask the news">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
        <path d="M9.8 9.6a2.3 2.3 0 0 1 4.4.9c0 1.5-2.2 2-2.2 3.2" />
        <path d="M12 16.6h.01" />
      </svg>
    </IconLink>
  );
}

export default HeaderAskButton;
