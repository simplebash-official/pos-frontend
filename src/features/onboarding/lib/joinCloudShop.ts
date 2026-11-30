// Deciding what the first-run wizard does for a computer that is already linked
// to a cloud shop. The sync agent downloads the shop by itself; the wizard only
// watches, then asks the local backend whether that download left it set up.

import type { SyncStatus } from '@/features/sync-status/types';

/** How long to wait for the shop to arrive before offering the manual setup. */
export const JOIN_TIMEOUT_MS = 60_000;

/** The first full sync cycle after linking has finished cleanly. */
export const isFirstSyncDone = (sync: SyncStatus): boolean =>
  sync.linked && sync.state === 'idle' && sync.lastSyncAt !== null && !sync.bootstrapRequired;

/**
 * A computer already linked to a cloud shop has no first-install tour to do: it goes straight to
 * the step that downloads the shop. Only while still on the first screen and untouched, so
 * "Back" from the join step keeps working.
 */
export const shouldJoinFromStart = (cloudLinked: boolean, activeStep: number, touched: boolean) =>
  cloudLinked && activeStep === 0 && !touched;

export type JoinOutcome =
  /** Still downloading (or not sure yet): keep the spinner. */
  | 'waiting'
  /** The shop came from the cloud and setup is complete: go to sign-in. */
  | 'joined'
  /**
   * The shop and its admin came from the cloud, but the cloud shop has not chosen
   * demo vs clean data yet (a brand-new web account): ask for that choice and the
   * existing admin's password.
   */
  | 'cloud-admin'
  /**
   * The cloud refused or cannot be reached: stay and say why. Setting up here instead would make
   * a second, different shop, so only the person may choose that.
   */
  | 'blocked'
  /** Nothing to download (new or empty cloud shop) or no answer in time: ask for an admin. */
  | 'form';

export interface JoinInput {
  /** The local backend says setup is complete. */
  setupCompleted: boolean;
  /** The local backend has no users at all (a blank install). False once the cloud admin arrived. */
  isFirstRun: boolean;
  sync: SyncStatus;
  /** Setup status was re-read after the first sync finished (so `setupCompleted` is current). */
  setupCheckedAfterSync: boolean;
  timedOut: boolean;
  /** A sync attempt has failed while waiting: a retry may be running, so no timeout applies. */
  wasBlocked: boolean;
}

export const isBlocked = (sync: SyncStatus): boolean =>
  sync.state === 'offline' ||
  sync.state === 'error' ||
  sync.state === 'paused' ||
  sync.state === 'suspended';

export type BlockedReason =
  | { kind: 'offline' }
  | { kind: 'update' }
  /** `detail` is the server's or the shell's own sentence, without its error code. */
  | { kind: 'error'; detail: string | null };

export const blockedReason = (sync: Pick<SyncStatus, 'state' | 'lastError'>): BlockedReason => {
  if (sync.state === 'offline') return { kind: 'offline' };
  if (sync.lastError?.startsWith('APP_UPDATE_REQUIRED')) return { kind: 'update' };
  return { kind: 'error', detail: sync.lastError?.replace(/^[A-Z][A-Z0-9_]+: /, '') ?? null };
};

export const joinOutcome = ({
  setupCompleted,
  isFirstRun,
  sync,
  setupCheckedAfterSync,
  timedOut,
  wasBlocked,
}: JoinInput): JoinOutcome => {
  if (setupCompleted) return 'joined';
  // A big shop on a slow link can take longer than the timeout; while pages are still
  // arriving, offering a second admin form would be wrong.
  const downloading = sync.state === 'syncing' && sync.step === 'downloading';
  if (sync.bootstrapRequired) return 'form';
  if (isBlocked(sync)) return 'blocked';
  if (timedOut && !downloading && !wasBlocked) return 'form';
  if (isFirstSyncDone(sync) && setupCheckedAfterSync) {
    // Users exist but setup is open: the cloud admin arrived. No users: nothing came down.
    return isFirstRun ? 'form' : 'cloud-admin';
  }
  return 'waiting';
};
