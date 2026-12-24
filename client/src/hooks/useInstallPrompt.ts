import { useCallback, useEffect, useState } from 'react';
import storage from '@/utils/storage';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const DISMISSED = 'install-dismissed';
const QUIET_DAYS = 14;

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

// Chrome fires the event once, early; keep it even before any banner mounts.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((fn) => fn());
  });
}

const isStandalone = () =>
  typeof window !== 'undefined'
  && (window.matchMedia?.('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true);

const recentlyDismissed = () => {
  const at = Number(storage.getItem(DISMISSED) || 0);
  return at > 0 && Date.now() - at < QUIET_DAYS * 24 * 60 * 60 * 1000;
};

/** The browser's install prompt, offered at most once per two weeks. */
export default function useInstallPrompt() {
  const [, rerender] = useState(0);
  const [dismissed, setDismissed] = useState(recentlyDismissed);

  useEffect(() => {
    const fn = () => rerender((n) => n + 1);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferred) return false;
    const event = deferred;
    deferred = null;
    await event.prompt();
    const choice = await event.userChoice;
    listeners.forEach((fn) => fn());
    return choice.outcome === 'accepted';
  }, []);

  const dismiss = useCallback(() => {
    storage.setItem(DISMISSED, Date.now());
    setDismissed(true);
  }, []);

  return {
    canInstall: !!deferred && !dismissed && !isStandalone(),
    install,
    dismiss,
  };
}
