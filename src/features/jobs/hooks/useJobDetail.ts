import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';

/**
 * The job a side panel is about, read by its key so the panel shows the new figures after a
 * change and can open a job that is not on the page being listed. The row from the list, when
 * there is one, is shown until the read arrives. `null` while no job is chosen.
 */
export const useJobDetail = <T extends object>(
  key: string | null,
  read: (key: string) => Promise<T>,
  listed: T | undefined
): T | null => {
  const { data } = useQuery({
    queryKey: queryKeys.jobs.detail(key ?? ''),
    queryFn: () => read(key as string),
    enabled: key !== null,
  });
  const job = data ?? listed;
  return key === null || job === undefined ? null : job;
};
