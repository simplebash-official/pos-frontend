import { getDeviceId } from '@/api/deviceId';
import { useCurrentSession } from '@/features/billing/hooks/useRegisterSession';
import type { AdvanceMethod } from '../types';

/**
 * Whether the register shift allows an advance to be taken: cash and card money is counted into
 * an open shift. `enabled` is false while no advance is being taken.
 */
export const useAdvanceShift = (enabled: boolean) => {
  const { session } = useCurrentSession(getDeviceId(), { enabled });
  const open = session !== null && session.status !== 'closing';

  return {
    /** There is a shift, but its cash is being counted. */
    counting: session !== null && !open,
    blocks: (method: AdvanceMethod | null): boolean =>
      (method === 'cash' || method === 'card') && !open,
  };
};
