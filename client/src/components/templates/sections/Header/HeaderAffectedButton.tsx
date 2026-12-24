import { IconLink } from './HeaderSearchButton';

function HeaderAffectedButton() {
  return (
    <IconLink to="/affected" aria-label="Is it affected?" title="Is it affected?">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 17.5 9 12l4 3 7-8" />
        <path d="M16 7h4v4" />
        <circle cx="6" cy="6" r="2" />
      </svg>
    </IconLink>
  );
}

export default HeaderAffectedButton;

