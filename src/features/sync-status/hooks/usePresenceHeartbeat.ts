import { useEffect } from 'react';
import { env } from '@/config/env';
import { isTauri } from '@/shared/lib/runtime';
import { useAppSelector } from '@/store/hooks';
import { startPresenceHeartbeat } from '../lib/presenceHeartbeat';

/**
 * Keeps the cloud told that this tab has the POS open while someone is signed in. Website only:
 * the desktop app is known to the cloud by its sync.
 */
export const usePresenceHeartbeat = () => {
  const token = useAppSelector((state) => state.auth.token);
  const cloudWeb = !isTauri() && env.multiTenant;

  useEffect(() => {
    if (!cloudWeb || token === null) return undefined;
    return startPresenceHeartbeat(token);
  }, [cloudWeb, token]);
};

/** Mount point for `usePresenceHeartbeat` (renders nothing). */
export const PresenceHeartbeat = () => {
  usePresenceHeartbeat();
  return null;
};
