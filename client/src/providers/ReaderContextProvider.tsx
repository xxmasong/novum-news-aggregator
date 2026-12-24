import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext } from './AuthContextProvider';
import { getBearerToken } from '@/services/ApiService';
import ReaderStore from '@/services/ReaderStore';
import * as ReaderService from '@/services/ReaderService';
import {
  Follow,
  FollowKind,
  SavedStory,
  followKey,
  mergeFollows,
  mergeSaved,
  normalizeFollow,
  toSnapshot,
} from '@/lib/reader';
import type { Story, StoryView } from '@/types/story';

export type ReaderValue = {
  ready: boolean;
  /** Signed in to a Novum account: changes sync to the server. */
  syncing: boolean;
  follows: Follow[];
  saved: SavedStory[];
  isFollowing: (kind: FollowKind, value: string) => boolean;
  toggleFollow: (kind: FollowKind, value: string) => void;
  isSaved: (id: string) => boolean;
  toggleSave: (story: StoryView | Story) => void;
  savedStory: (id: string) => Promise<SavedStory | null>;
};

export const ReaderContext = createContext<ReaderValue | null>(null);

const IMAGE_CACHE = 'novum-saved-images';

const storyImages = (story: Story) =>
  Array.from(new Set([story.image, ...story.articles.slice(0, 4).map((a) => a.image)].filter(Boolean) as string[]));

/** Keeps a saved story's pictures in a cache the service worker reads offline. */
function keepImages(story: Story) {
  if (typeof caches === 'undefined') return;
  caches.open(IMAGE_CACHE).then((cache) =>
    storyImages(story).forEach((url) => {
      cache.add(new Request(url, { mode: 'no-cors' })).catch(() => undefined);
    }),
  ).catch(() => undefined);
}

function dropImages(story: Story | undefined) {
  if (!story || typeof caches === 'undefined') return;
  caches.open(IMAGE_CACHE).then((cache) => storyImages(story).forEach((url) => cache.delete(url))).catch(() => undefined);
}

function ReaderContextProvider({ children }: { children: ReactNode }) {
  const [auth] = useContext(AuthContext);
  const signedIn = !!auth && !auth.validating && !!auth.isAuthorized && !!auth.user;
  const [ready, setReady] = useState(false);
  const [follows, setFollows] = useState<Follow[]>([]);
  const [saved, setSaved] = useState<SavedStory[]>([]);
  const synced = useRef(false);

  // Device data first. If it came from an account that has since signed
  // out, it belongs to that account, so this device starts empty.
  useEffect(() => {
    let live = true;
    (async () => {
      if (!getBearerToken() && (await ReaderStore.owner()) === 'account') {
        await ReaderStore.replaceAll([], []);
        await ReaderStore.setOwner(null);
      }
      const [f, s] = await Promise.all([ReaderStore.follows(), ReaderStore.saved()]);
      if (!live) return;
      setFollows(mergeFollows(f, []));
      setSaved(mergeSaved(s, []));
      setReady(true);
    })();
    return () => {
      live = false;
    };
  }, []);

  // On sign-in: merge this device into the account, then keep the union.
  useEffect(() => {
    if (!ready || !signedIn || synced.current) return;
    synced.current = true;
    (async () => {
      const [f, s] = await Promise.all([ReaderStore.follows(), ReaderStore.saved()]);
      const merged = await ReaderService.sync(f, s);
      if (!merged) return;
      const nextFollows = mergeFollows(merged.follows, []);
      const nextSaved = mergeSaved(merged.saved, []);
      await ReaderStore.replaceAll(nextFollows, nextSaved);
      await ReaderStore.setOwner('account');
      setFollows(nextFollows);
      setSaved(nextSaved);
      nextSaved.slice(0, 50).forEach((s) => keepImages(s.story));
    })();
  }, [ready, signedIn]);

  const followKeys = useMemo(() => new Set(follows.map(followKey)), [follows]);
  const savedIds = useMemo(() => new Set(saved.map((s) => s.id)), [saved]);

  const isFollowing = useCallback(
    (kind: FollowKind, value: string) => followKeys.has(followKey({ kind, value })),
    [followKeys],
  );

  const toggleFollow = useCallback(
    (kind: FollowKind, raw: string) => {
      const value = normalizeFollow(raw);
      if (!value) return;
      const f: Follow = { kind, value, followedAt: new Date().toISOString() };
      if (followKeys.has(followKey(f))) {
        setFollows((prev) => prev.filter((x) => followKey(x) !== followKey(f)));
        ReaderStore.removeFollow(f);
        if (signedIn) ReaderService.unfollow(f);
      } else {
        setFollows((prev) => mergeFollows(prev, [f]));
        ReaderStore.putFollow(f);
        if (signedIn) ReaderService.follow(f);
      }
    },
    [followKeys, signedIn],
  );

  const isSaved = useCallback((id: string) => savedIds.has(id), [savedIds]);

  const toggleSave = useCallback(
    (story: StoryView | Story) => {
      if (savedIds.has(story.id)) {
        dropImages(saved.find((s) => s.id === story.id)?.story);
        setSaved((prev) => prev.filter((s) => s.id !== story.id));
        ReaderStore.removeSaved(story.id);
        if (signedIn) ReaderService.unsave(story.id);
        return;
      }
      const entry: SavedStory = { id: story.id, savedAt: new Date().toISOString(), story: toSnapshot(story) };
      setSaved((prev) => mergeSaved([entry], prev));
      ReaderStore.putSaved(entry);
      keepImages(entry.story);
      if (signedIn) ReaderService.save(entry.id, entry.story);
    },
    [savedIds, saved, signedIn],
  );

  const value = useMemo<ReaderValue>(
    () => ({
      ready,
      syncing: signedIn,
      follows,
      saved,
      isFollowing,
      toggleFollow,
      isSaved,
      toggleSave,
      savedStory: ReaderStore.savedStory,
    }),
    [ready, signedIn, follows, saved, isFollowing, toggleFollow, isSaved, toggleSave],
  );

  return <ReaderContext.Provider value={value}>{children}</ReaderContext.Provider>;
}

export default ReaderContextProvider;
