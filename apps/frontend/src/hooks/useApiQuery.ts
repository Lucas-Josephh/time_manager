'use client';

import { useEffect, useEffectEvent, useState } from 'react';

type Result<T> = { key: string; data?: T; error?: unknown };

/**
 * Run `load` whenever `key` changes or `reload` is called; a null key waits.
 * The last data stays available while the next one loads.
 */
export function useApiQuery<T>(key: string | null, load: () => Promise<T>) {
  const [result, setResult] = useState<Result<T>>();
  const [version, setVersion] = useState(0);
  const requestKey = key && `${key}#${version}`;
  const run = useEffectEvent(load);

  useEffect(() => {
    if (!requestKey) return;
    let isCancelled = false;
    const settle = (outcome: Omit<Result<T>, 'key'>) => {
      if (!isCancelled) setResult({ key: requestKey, ...outcome });
    };
    run().then(
      (data) => settle({ data }),
      (error: unknown) => settle({ error }),
    );

    return () => {
      isCancelled = true;
    };
  }, [requestKey]);

  return {
    data: result?.data,
    error: result?.error,
    isLoading: result?.key !== requestKey,
    reload: () => setVersion((current) => current + 1),
  };
}
