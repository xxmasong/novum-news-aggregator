import styled from 'styled-components';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';

export type SelectMenuOption<T extends string> = { value: T; label: string };

export type SelectMenuProps<T extends string> = {
  label: string;
  value: T;
  options: SelectMenuOption<T>[];
  onChange: (value: T) => void;
  className?: string;
};

/** A native dropdown in the app's look; one control instead of a button row. */
function SelectMenu<T extends string>({ label, value, options, onChange, className }: SelectMenuProps<T>) {
  return (
    <Label className={className}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Label>
  );
}

const Label = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: ${themedPalette.mute};
  select {
    min-height: 40px;
    padding: 0 34px 0 14px;
    border: 1px solid ${themedPalette.border2};
    border-radius: 12px;
    background: ${themedPalette.paper}
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23888' stroke-width='1.6'/%3E%3C/svg%3E")
      no-repeat right 12px center;
    appearance: none;
    font: inherit;
    font-size: 15px;
    color: ${themedPalette.ink};
    cursor: pointer;
  }
  ${media.coarse} {
    select {
      min-height: 44px;
    }
  }
`;

export default SelectMenu;
