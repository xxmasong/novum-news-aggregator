// Follows and saved stories on this device, in IndexedDB so saved stories
// open offline and survive the localStorage wipe on sign-out. Falls back to
// memory when IndexedDB is unavailable (private mode in some browsers).

import type { Follow, SavedStory } from '@/lib/reader';

const DB = 'novum-reader';
const VERSION = 1;
const FOLLOWS = 'follows';
const SAVED = 'saved';
const META = 'meta';

type Store = typeof FOLLOWS | typeof SAVED | typeof META;

const memory: Record<Store, Map<string, any>> = {
  [FOLLOWS]: new Map(),
  [SAVED]: new Map(),
  [META]: new Map(),
};

let opening: Promise<IDBDatabase | null> | null = null;

function open(): Promise<IDBDatabase | null> {
  if (opening) return opening;
  opening = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(FOLLOWS)) db.createObjectStore(FOLLOWS);
        if (!db.objectStoreNames.contains(SAVED)) db.createObjectStore(SAVED);
        if (!db.objectStoreNames.contains(META)) db.createObjectStore(META);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
  return opening;
}

function run<T>(store: Store, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) return resolve(undefined);
        try {
          const tx = db.transaction(store, mode);
          const req = fn(tx.objectStore(store));
          tx.oncomplete = () => resolve(req ? (req.result as T) : undefined);
          tx.onerror = () => resolve(undefined);
          tx.onabort = () => resolve(undefined);
        } catch (e) {
          resolve(undefined);
        }
      }),
  );
}

async function all<T>(store: Store): Promise<T[]> {
  const db = await open();
  if (!db) return Array.from(memory[store].values());
  return (await run<T[]>(store, 'readonly', (s) => s.getAll())) || [];
}

async function put(store: Store, key: string, value: any) {
  memory[store].set(key, value);
  await run(store, 'readwrite', (s) => s.put(value, key));
}

async function remove(store: Store, key: string) {
  memory[store].delete(key);
  await run(store, 'readwrite', (s) => s.delete(key));
}

async function replace(store: Store, entries: [string, any][]) {
  memory[store] = new Map(entries);
  await run(store, 'readwrite', (s) => {
    s.clear();
    entries.forEach(([k, v]) => s.put(v, k));
  });
}

const fKey = (f: Pick<Follow, 'kind' | 'value'>) => `${f.kind}:${f.value}`;

const ReaderStore = {
  follows: () => all<Follow>(FOLLOWS),
  saved: () => all<SavedStory>(SAVED),
  savedStory: async (id: string): Promise<SavedStory | null> => {
    const db = await open();
    if (!db) return memory[SAVED].get(id) || null;
    return (await run<SavedStory>(SAVED, 'readonly', (s) => s.get(id))) || null;
  },
  putFollow: (f: Follow) => put(FOLLOWS, fKey(f), f),
  removeFollow: (f: Pick<Follow, 'kind' | 'value'>) => remove(FOLLOWS, fKey(f)),
  putSaved: (s: SavedStory) => put(SAVED, s.id, s),
  removeSaved: (id: string) => remove(SAVED, id),
  replaceAll: async (follows: Follow[], saved: SavedStory[]) => {
    await replace(FOLLOWS, follows.map((f) => [fKey(f), f]));
    await replace(SAVED, saved.map((s) => [s.id, s]));
  },
  /** "account" once the device data was merged into an account. */
  owner: async (): Promise<string | null> => {
    const db = await open();
    if (!db) return memory[META].get('owner') || null;
    return (await run<string>(META, 'readonly', (s) => s.get('owner'))) || null;
  },
  setOwner: (owner: string | null) => (owner ? put(META, 'owner', owner) : remove(META, 'owner')),
};

export default ReaderStore;
