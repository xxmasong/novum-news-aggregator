import React, { useRef, useMemo, useEffect } from 'react';
import styled, { css } from 'styled-components';
import { themedPalette } from '@/styles/themes';
import useToggle from '@/hooks/useToggle';
import useInput from '@/hooks/useInput';
import { debounce } from 'throttle-debounce';
import media from '@/styles/media';

export interface SearchInputProps {
  large?: boolean;
  className?: string;
  onSearch: (keyword: string) => void;
  initial: string;
  autosearch?: boolean;
}

function SearchInput({
  className,
  onSearch,
  initial='',
  large,
  autosearch,
}: SearchInputProps) {
  const [focus, toggleFocus] = useToggle(false);
  const [value, onChange] = useInput(initial);
  const inputRef = useRef<HTMLInputElement>(null);
  const mounted = useRef(false);

  const debouncedSearch = useMemo(() => {
    return debounce(1000, (keyword: string) => {
      onSearch(keyword);
    });
  }, [onSearch]);

  const onClick = () => {
    if (!inputRef.current) return;
    inputRef.current.focus();
  };

  const onKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      onSearch(value);
    }
  };

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (autosearch) {
      debouncedSearch(value);
    }
  }, [debouncedSearch, autosearch, value]);

  return (
    <SearchInputBlock
      className={className}
      focus={focus}
      onClick={onClick}
      large={large}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        type="search"
        enterKeyHint="search"
        aria-label="Search stories"
        placeholder="Search stories, outlets or topics"
        onFocus={toggleFocus}
        onBlur={toggleFocus}
        onKeyPress={onKeyPress}
        ref={inputRef}
        onChange={onChange}
        value={value}
        autoFocus
      />
    </SearchInputBlock>
  );
}

type BlockProps = { focus: boolean; large?: boolean };

const SearchInputBlock = styled.div<BlockProps>`
  display: flex;
  min-height: 44px;
  border: 1px solid ${themedPalette.border2};
  border-radius: 12px;
  background: ${themedPalette.paper};
  padding-left: 14px;
  padding-right: 14px;
  align-items: center;
  transition: border-color 0.2s var(--ease), box-shadow 0.2s var(--ease);
  cursor: text;
  svg {
    margin-right: 10px;
    width: 20px;
    height: 20px;
    fill: none;
    stroke: ${themedPalette.mute};
    stroke-width: 1.8;
    stroke-linecap: round;
    flex-shrink: 0;
  }
  input {
    font: inherit;
    font-size: 16px;
    flex: 1;
    display: block;
    min-height: 40px;
    padding: 0;
    border: none;
    outline: 0;
    background: transparent;
    color: ${themedPalette.ink};
    min-width: 0;
    &::placeholder {
      color: ${themedPalette.mute};
    }
    &::-webkit-search-cancel-button {
      cursor: pointer;
    }
  }

  ${(props: BlockProps) =>
    props.focus &&
    css`
      border-color: ${themedPalette.ink};
      box-shadow: 0 0 0 3px ${themedPalette.cite_bg};
      svg {
        stroke: ${themedPalette.ink};
      }
    `}

  ${(props: BlockProps) =>
    props.large &&
    css`
      min-height: 60px;
      padding: 0 20px;
      border-radius: 16px;
      svg {
        width: 24px;
        height: 24px;
        margin-right: 14px;
      }
      input {
        font-size: 22px;
      }
      ${media.phone} {
        min-height: 48px;
        padding: 0 14px;
        border-radius: 12px;
        svg {
          width: 20px;
          height: 20px;
          margin-right: 10px;
        }
        input {
          font-size: 17px;
        }
      }
    `}
`;

export default SearchInput;
