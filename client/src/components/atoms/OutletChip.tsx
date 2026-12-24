import React from 'react';
import styled from 'styled-components';
import { Link } from 'react-router-dom';
import { themedPalette } from '@/styles/themes';
import { outletColor, outletInitials } from '@/styles/palette';
import media from '@/styles/media';
import { StoryArticle } from '@/types/story';

export type OutletChipProps = {
  outlet: string;
  href?: string | null;
  className?: string;
};

/** An outlet as a chip; links to the original article when it has one. */
function OutletChip({ outlet, href, className }: OutletChipProps) {
  const content = (
    <>
      <i aria-hidden="true" style={{ background: outletColor(outlet) }}>
        {outletInitials(outlet)}
      </i>
      {outlet}
    </>
  );
  if (href) {
    return (
      <Chip
        as="a"
        className={className}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        title={`Read it at ${outlet} (opens in a new tab)`}
      >
        {content}
      </Chip>
    );
  }
  return <Chip className={className}>{content}</Chip>;
}

export type OutletSourcesProps = {
  articles: StoryArticle[];
  /** How many chips to show before the "+N sources" button. */
  show?: number;
  /** Where "+N sources" leads. */
  to?: string;
  onOpen?: () => void;
  /** Runs instead of following a link, e.g. to scroll to the source list. */
  onMore?: () => void;
  linkChips?: boolean;
};

export function OutletSources({ articles, show = 2, to, onOpen, onMore, linkChips }: OutletSourcesProps) {
  const seen = new Set<string>();
  const unique = articles.filter((a) => {
    if (!a.outlet || seen.has(a.outlet)) return false;
    seen.add(a.outlet);
    return true;
  });
  const rest = unique.length - show;
  return (
    <Sources>
      {unique.slice(0, show).map((a) => (
        <OutletChip key={a.outlet} outlet={a.outlet} href={linkChips ? a.link : null} />
      ))}
      {rest > 0 && (onMore || !to ? (
        <More as="button" type="button" onClick={onMore} aria-label={`See all ${unique.length} sources`}>
          +{rest} {rest === 1 ? 'source' : 'sources'}
        </More>
      ) : (
        <More to={to} onClick={onOpen} aria-label={`See all ${unique.length} sources`}>
          +{rest} {rest === 1 ? 'source' : 'sources'}
        </More>
      ))}
    </Sources>
  );
}

const Chip = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 10px 0 4px;
  border-radius: 99px;
  border: 1px solid ${themedPalette.line};
  background: ${themedPalette.paper};
  color: ${themedPalette.ink};
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  max-width: 100%;
  i {
    flex: none;
    font-style: normal;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 12px;
    font-weight: 700;
    color: #fff;
  }
  &[href] {
    ${media.coarse} {
      min-height: 44px;
    }
    ${media.hover} {
      &:hover {
        border-color: ${themedPalette.cite};
      }
    }
  }
`;

const Sources = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
`;

const More = styled(Link)`
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 99px;
  cursor: pointer;
  font-family: inherit;
  background: ${themedPalette.cite_bg};
  color: ${themedPalette.cite};
  font-weight: 700;
  font-size: 13px;
  &:hover,
  &:focus,
  &:active,
  &:visited {
    color: ${themedPalette.cite};
  }
`;

export default React.memo(OutletChip);
