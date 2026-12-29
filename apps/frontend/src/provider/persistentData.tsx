'use client';

import {
  createContext,
  Fragment,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from 'react';

export type PersistentData = {
  firstName: string;
  lastName: string;
  job: string;
  organization: string;
};

const empty: PersistentData = {
  firstName: '',
  lastName: '',
  job: '',
  organization: '',
};

const DataContext = createContext<{
  data: PersistentData;
  update: (patch: Partial<PersistentData>) => void;
} | null>(null);

const STORAGE_KEY = 'persistent';
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// sessionStorage is only readable in the browser; the server renders `null`.
const readSaved = () => sessionStorage.getItem(STORAGE_KEY);
const readServer = () => null;

// Flips from false (server) to true (browser) so children remount once hydrated.
const subscribeNever = () => () => {};

export function PersistentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const saved = useSyncExternalStore(subscribe, readSaved, readServer);
  const loaded = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );

  const data = useMemo<PersistentData>(
    () => ({ ...empty, ...(saved ? JSON.parse(saved) : {}) }),
    [saved],
  );

  const update = useCallback((patch: Partial<PersistentData>) => {
    const current = sessionStorage.getItem(STORAGE_KEY);
    const next = {
      ...empty,
      ...(current ? JSON.parse(current) : {}),
      ...patch,
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    listeners.forEach((listener) => listener());
  }, []);

  const value = useMemo(() => ({ data, update }), [data, update]);

  return (
    <DataContext.Provider value={value}>
      <Fragment key={loaded ? 'loaded' : 'loading'}>{children}</Fragment>
    </DataContext.Provider>
  );
}

export function usePersistentData() {
  const ctx = useContext(DataContext);
  if (!ctx)
    throw new Error(
      'usePersistentData doit être utilisé dans <UsePersistentDataProvider>',
    );
  return ctx;
}
