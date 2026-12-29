'use client';

import { organization } from 'better-auth/client';
import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useState,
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

export function PersistentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [data, setData] = useState<PersistentData>(empty);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem('persistent');
    if (saved) setData({ ...empty, ...JSON.parse(saved) });
    setLoaded(true);
  }, []);

  const update = (patch: Partial<PersistentData>) =>
    setData((prev) => {
      const next = { ...prev, ...patch };
      sessionStorage.setItem('persistent', JSON.stringify(next));
      return next;
    });

  return (
    <DataContext.Provider value={{ data, update }}>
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
