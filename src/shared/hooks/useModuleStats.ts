import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { db } from '@/offline/db/schema';
import { useLiveQuery } from '@/offline/react/useLiveQuery';

export interface ModuleStatsResult<T> {
  data: T | undefined;
  isLoading: boolean;
  /** True when `data` came from the offline cache, not this request. */
  isStale: boolean;
  /** ISO timestamp of the cached row's last successful fetch, when stale. */
  staleAsOf: string | null;
}

/**
 * Fetches a module's dashboard-KPI numbers from the network and mirrors the
 * result into Dexie's `statsCache` table so `MetricCardRow` still has
 * something to show if a fetch fails — a plain TanStack Query fetch with its
 * own narrow local fallback.
 */
export function useModuleStats<T>(
  module:
    | 'billing'
    | 'jobs'
    | 'jobsRepair'
    | 'jobsPrint'
    | 'inventory'
    | 'suppliers'
    | 'customers'
    | 'expenses'
    | 'income'
    | 'warranties',
  queryKey: readonly unknown[],
  fetchFn: () => Promise<T>,
  options?: { staleTime: number }
): ModuleStatsResult<T> {
  const query = useQuery({
    queryKey,
    queryFn: fetchFn,
    retry: 1,
    // Left out entirely when unset: an explicit `undefined` would replace the client default.
    ...(options === undefined ? {} : { staleTime: options.staleTime }),
  });

  useEffect(() => {
    if (query.data === undefined) {
      return;
    }
    void db.statsCache.put({ module, data: query.data, fetchedAt: new Date().toISOString() });
  }, [query.data, module]);

  const cached = useLiveQuery(() => db.statsCache.get(module), undefined, [module]);

  if (query.data !== undefined) {
    return { data: query.data, isLoading: false, isStale: false, staleAsOf: null };
  }
  if (query.isLoading && cached.data === undefined) {
    return { data: undefined, isLoading: true, isStale: false, staleAsOf: null };
  }
  return {
    data: cached.data?.data as T | undefined,
    isLoading: cached.isLoading,
    isStale: cached.data !== undefined,
    staleAsOf: cached.data?.fetchedAt ?? null,
  };
}
