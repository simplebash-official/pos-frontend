import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { getAdvanceReceipt } from '../api/advancesApi';
import type { AdvanceReceiptPaper } from '../types';

/**
 * The printed receipt of one advance. Never kept: paying money back or keeping it changes what the
 * receipt shows, and the server answers from its own cache when nothing changed. Pass no key to wait.
 */
export const useAdvanceReceipt = (
  advanceKey: string | null,
  paper: AdvanceReceiptPaper,
  templateName: string | undefined
) => {
  const enabled = advanceKey !== null;
  const query = useQuery({
    queryKey: queryKeys.advances.receipt(advanceKey ?? '', paper, templateName),
    queryFn: () => getAdvanceReceipt(advanceKey as string, paper, templateName),
    enabled,
    staleTime: 0,
    gcTime: 0,
  });
  return {
    blob: query.data ?? null,
    loading: enabled && query.isLoading,
    error: enabled && query.isError,
    isPaused: enabled && query.fetchStatus === 'paused',
  };
};
