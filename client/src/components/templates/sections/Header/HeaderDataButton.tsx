import { IconLink } from './HeaderSearchButton';

function HeaderDataButton() {
  return (
    <IconLink to="/data" aria-label="Philippine data" title="Philippine data">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 20h16" />
        <path d="M7 16v-5" />
        <path d="M12 16V6" />
        <path d="M17 16v-8" />
      </svg>
    </IconLink>
  );
}

export default HeaderDataButton;
