import { useCallback, useEffect, useState } from 'react';
import { errorText } from '../api/client';

/** Minimal data loader: { data, error, loading, reload }. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, set] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  const reload = useCallback(async (quiet = false) => {
    if (!quiet) set((s) => ({ ...s, loading: true, error: undefined }));
    try { const data = await run(); set({ data, loading: false }); }
    catch (e) { set((s) => ({ ...s, error: errorText(e), loading: false })); }
  }, [run]);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload, setData: (data: T) => set({ data, loading: false }) };
}
