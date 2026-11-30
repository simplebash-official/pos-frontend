import { describe, expect, it } from 'vitest';
import { DISABLED_SYNC_STATUS, type SyncStatus } from '@/features/sync-status/types';
import {
  blockedReason,
  isFirstSyncDone,
  joinOutcome,
  shouldJoinFromStart,
} from '../lib/joinCloudShop';

const linked = (over: Partial<SyncStatus> = {}): SyncStatus => ({
  ...DISABLED_SYNC_STATUS,
  linked: true,
  ...over,
});
const DONE = linked({ lastSyncAt: '2026-10-04T06:00:00Z' });

const input = (over: Partial<Parameters<typeof joinOutcome>[0]> = {}) => ({
  setupCompleted: false,
  isFirstRun: true,
  sync: linked({ state: 'syncing' }),
  setupCheckedAfterSync: false,
  timedOut: false,
  wasBlocked: false,
  ...over,
});

describe('isFirstSyncDone', () => {
  it('needs a linked, idle device that has finished a cycle', () => {
    expect(isFirstSyncDone(DONE)).toBe(true);
    expect(isFirstSyncDone(linked())).toBe(false);
    expect(isFirstSyncDone(linked({ state: 'syncing', lastSyncAt: 'x' }))).toBe(false);
    expect(isFirstSyncDone({ ...DONE, linked: false })).toBe(false);
    expect(isFirstSyncDone({ ...DONE, bootstrapRequired: true })).toBe(false);
  });
});

describe('joinOutcome', () => {
  it('goes to sign-in as soon as the local backend reports setup complete', () => {
    expect(joinOutcome(input({ setupCompleted: true }))).toBe('joined');
    // Even if the download finished a moment ago and sync is idle.
    expect(joinOutcome(input({ setupCompleted: true, sync: DONE }))).toBe('joined');
  });

  it('keeps waiting while the shop is still coming down', () => {
    expect(joinOutcome(input())).toBe('waiting');
    expect(joinOutcome(input({ sync: linked() }))).toBe('waiting');
  });

  it('does not decide "nothing to download" on a stale setup answer', () => {
    expect(joinOutcome(input({ sync: DONE, setupCheckedAfterSync: false }))).toBe('waiting');
  });

  it('falls back to the admin form when the first sync finished and setup is still not done', () => {
    expect(joinOutcome(input({ sync: DONE, setupCheckedAfterSync: true }))).toBe('form');
  });

  it('asks for the demo/clean choice when the cloud admin came down but setup is still open', () => {
    // Users exist locally (not a blank install), yet the shop has not been set up.
    expect(joinOutcome(input({ sync: DONE, setupCheckedAfterSync: true, isFirstRun: false }))).toBe(
      'cloud-admin'
    );
  });

  it('does not decide on the cloud admin before the first sync has finished and been re-read', () => {
    expect(joinOutcome(input({ isFirstRun: false }))).toBe('waiting');
    expect(
      joinOutcome(input({ sync: DONE, setupCheckedAfterSync: false, isFirstRun: false }))
    ).toBe('waiting');
  });

  it('a shop that is already set up goes to sign-in, never to the choice', () => {
    expect(
      joinOutcome(
        input({ setupCompleted: true, sync: DONE, setupCheckedAfterSync: true, isFirstRun: false })
      )
    ).toBe('joined');
  });

  it('stays and says why when the shop cannot be downloaded, even past the timeout', () => {
    for (const state of ['offline', 'error', 'paused', 'suspended'] as const) {
      expect(joinOutcome(input({ sync: linked({ state }) }))).toBe('blocked');
      expect(joinOutcome(input({ sync: linked({ state }), timedOut: true }))).toBe('blocked');
    }
  });

  it('does not time out into the setup form while retrying after a failure', () => {
    expect(joinOutcome(input({ timedOut: true, wasBlocked: true }))).toBe('waiting');
    // A retry that works is still followed through.
    expect(joinOutcome(input({ wasBlocked: true, setupCompleted: true }))).toBe('joined');
  });

  it('falls back when the shop needs a decision or never answers', () => {
    expect(joinOutcome(input({ sync: linked({ bootstrapRequired: true }) }))).toBe('form');
    expect(joinOutcome(input({ timedOut: true }))).toBe('form');
  });

  it('a finished download beats a timeout', () => {
    expect(joinOutcome(input({ setupCompleted: true, timedOut: true }))).toBe('joined');
  });

  it('does not give up on the shop while pages are still downloading', () => {
    const downloading = linked({ state: 'syncing', step: 'downloading' });
    expect(joinOutcome(input({ timedOut: true, sync: downloading }))).toBe('waiting');
    // ...but a stalled sync still falls back, and "needs confirmation" never waits.
    expect(joinOutcome(input({ timedOut: true, sync: linked({ state: 'syncing' }) }))).toBe('form');
    expect(
      joinOutcome(input({ timedOut: true, sync: { ...downloading, bootstrapRequired: true } }))
    ).toBe('form');
  });
});

describe('blockedReason', () => {
  it('names a refused old version, so the screen can ask for an update', () => {
    const lastError = 'APP_UPDATE_REQUIRED: This SimpleBash app is too old to sync.';
    expect(blockedReason({ state: 'error', lastError })).toEqual({ kind: 'update' });
  });

  it('shows other failures without their error code', () => {
    expect(blockedReason({ state: 'error', lastError: 'CLOUD_ERROR: The server failed.' })).toEqual(
      { kind: 'error', detail: 'The server failed.' }
    );
    expect(blockedReason({ state: 'error', lastError: 'Sync is paused.' })).toEqual({
      kind: 'error',
      detail: 'Sync is paused.',
    });
    expect(blockedReason({ state: 'error', lastError: null })).toEqual({
      kind: 'error',
      detail: null,
    });
  });

  it('tells being offline apart', () => {
    expect(blockedReason({ state: 'offline', lastError: null })).toEqual({ kind: 'offline' });
  });
});

describe('shouldJoinFromStart', () => {
  it('sends a linked computer straight to the shop download, once', () => {
    expect(shouldJoinFromStart(true, 0, false)).toBe(true);
    expect(shouldJoinFromStart(true, 0, true)).toBe(false);
  });

  it('leaves an unlinked computer, or one already past the first screen, alone', () => {
    expect(shouldJoinFromStart(false, 0, false)).toBe(false);
    expect(shouldJoinFromStart(true, 2, false)).toBe(false);
  });
});
