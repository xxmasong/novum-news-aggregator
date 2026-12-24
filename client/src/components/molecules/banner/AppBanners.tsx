import React, { useState } from 'react';
import styled from 'styled-components';
import { themedPalette } from '@/styles/themes';
import media from '@/styles/media';
import useInstallPrompt from '@/hooks/useInstallPrompt';
import useOnlineStatus from '@/hooks/useOnlineStatus';

export type AppBannersProps = {
  /** Shown in the offline banner, e.g. "Showing 5 stories saved earlier." */
  savedNote?: string;
  onRetry?: () => void;
  /** Offer the install banner here; the offline banner always shows. */
  offerInstall?: boolean;
};

const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Install and offline banners; they replace the old snackbar notices. */
function AppBanners({ savedNote, onRetry, offerInstall = true }: AppBannersProps) {
  const online = useOnlineStatus();
  const { canInstall, install, dismiss } = useInstallPrompt();
  const [checking, setChecking] = useState(false);

  const retry = () => {
    setChecking(true);
    onRetry?.();
    window.setTimeout(() => setChecking(false), 1200);
  };

  return (
    <>
      {!online && (
        <Banner className="offline" role="status">
          <p>
            <b>You&rsquo;re offline</b>
            {savedNote || 'Showing what was saved on this device.'} The rest loads when you&rsquo;re back online.
          </p>
          <BannerButton type="button" className="ghost" onClick={retry} disabled={checking}>
            {checking ? 'Checking…' : 'Try again'}
          </BannerButton>
        </Banner>
      )}
      {online && offerInstall && canInstall && (
        <Banner className="install">
          <p>
            <b>Install Novum</b>
            Open it from your home screen and keep today&rsquo;s stories for offline reading.
          </p>
          <BannerButton type="button" onClick={install}>
            <DownloadIcon />
            Install
          </BannerButton>
          <BannerButton type="button" className="ghost" onClick={dismiss}>
            Not now
          </BannerButton>
        </Banner>
      )}
    </>
  );
}

const Banner = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  margin-bottom: 20px;
  padding: 14px 16px;
  border-radius: 14px;
  p {
    flex: 1 1 220px;
    margin: 0;
    font-size: 15px;
    color: ${themedPalette.ink};
  }
  b {
    display: block;
  }
  &.install {
    background: ${themedPalette.cite_bg};
  }
  &.offline {
    background: ${themedPalette.partial_bg};
    b {
      color: ${themedPalette.partial};
    }
  }
  ${media.phone} {
    margin-bottom: 16px;
  }
`;

export const BannerButton = styled.button`
  min-height: 44px;
  padding: 0 18px;
  border-radius: 12px;
  border: 1px solid ${themedPalette.ink};
  background: ${themedPalette.ink};
  color: ${themedPalette.paper};
  font: inherit;
  font-weight: 600;
  font-size: 15px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  &.ghost {
    background: none;
    color: ${themedPalette.ink};
    border-color: ${themedPalette.border2};
  }
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

export default React.memo(AppBanners);
