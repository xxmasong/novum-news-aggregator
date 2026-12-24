import { useContext } from 'react';
import { ReaderContext, ReaderValue } from '@/providers/ReaderContextProvider';

const noop = () => undefined;

const fallback: ReaderValue = {
  ready: false,
  syncing: false,
  follows: [],
  saved: [],
  isFollowing: () => false,
  toggleFollow: noop,
  isSaved: () => false,
  toggleSave: noop,
  savedStory: async () => null,
};

/** Follows and saved stories; works without an account. */
export default function useReader() {
  return useContext(ReaderContext) || fallback;
}
