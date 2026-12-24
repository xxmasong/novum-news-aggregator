import { IconLink } from './HeaderSearchButton';

function HeaderBoardButton() {
  return (
    <IconLink to="/board" aria-label="Research board" title="Research board">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3.5" y="4" width="4.5" height="16" rx="1.5" />
        <rect x="9.75" y="4" width="4.5" height="11" rx="1.5" />
        <rect x="16" y="4" width="4.5" height="7" rx="1.5" />
      </svg>
    </IconLink>
  );
}

export default HeaderBoardButton;
