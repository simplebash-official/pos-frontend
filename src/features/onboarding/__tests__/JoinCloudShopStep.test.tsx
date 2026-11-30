/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { DISABLED_SYNC_STATUS, type SyncStatus } from '@/features/sync-status/types';
import { JoinCloudShopStep } from '../components/JoinCloudShopStep';
import { JOIN_TIMEOUT_MS } from '../lib/joinCloudShop';

installDrawerTestEnv();

let mockSync: SyncStatus = DISABLED_SYNC_STATUS;
const syncNow = vi.fn(() => Promise.resolve());
const check = vi.fn(() => Promise.resolve());

vi.mock('@/features/sync-status/hooks/useSyncStatus', () => ({ useSyncStatus: () => mockSync }));
vi.mock('@/features/sync-status/api/syncStatusApi', () => ({ syncNow: () => syncNow() }));
vi.mock('../hooks/useSetupStatus', () => ({
  useSetupStatus: () => ({ data: undefined, refetch }),
}));
const refetch = () => Promise.resolve();
vi.mock('@/app/update/AppUpdateContext', () => ({
  useDesktopUpdateCheck: () => ({ check, checking: false, lastResult: null }),
}));
vi.mock('@/shared/lib/runtime', () => ({ isTauri: () => true }));
vi.mock('@/store', () => ({
  store: { getState: () => ({ settings: { appLanguage: 'en' } }) },
}));

const TOO_OLD: SyncStatus = {
  ...DISABLED_SYNC_STATUS,
  linked: true,
  state: 'error',
  lastError: 'APP_UPDATE_REQUIRED: This SimpleBash app is too old to sync.',
};

describe('JoinCloudShopStep', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onUseForm = vi.fn();

  const render = () =>
    act(async () =>
      root.render(
        <TestHarness role="admin">
          <JoinCloudShopStep onUseForm={onUseForm} onCloudAdmin={vi.fn()} onPrev={vi.fn()} />
        </TestHarness>
      )
    );
  const text = () => document.body.textContent ?? '';
  const click = (name: string) =>
    act(async () =>
      [...document.querySelectorAll('button')].find((b) => b.textContent === name)?.click()
    );

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
  });

  it('says the app is too old, offers the update, and never opens the setup form by itself', async () => {
    mockSync = TOO_OLD;
    await render();
    expect(text()).toContain('This app is too old to get your shop.');
    await click('Check for updates');
    expect(check).toHaveBeenCalledTimes(1);
    await click('Try again');
    expect(syncNow).toHaveBeenCalledTimes(2);

    // The retry runs past the timeout: the failure stays on screen.
    mockSync = { ...TOO_OLD, state: 'syncing', lastError: null };
    await render();
    await act(async () => vi.advanceTimersByTime(JOIN_TIMEOUT_MS));
    expect(text()).toContain('This app is too old to get your shop.');
    expect(onUseForm).not.toHaveBeenCalled();
  });

  it('shows progress again once a retry starts downloading, and lets the person set up here', async () => {
    mockSync = TOO_OLD;
    await render();
    mockSync = { ...TOO_OLD, state: 'syncing', step: 'downloading', lastError: null };
    await render();
    expect(text()).toContain('Getting your shop from the cloud');
    expect(text()).not.toContain('We cannot get your shop yet');
    await click('Set up a new shop here instead');
    expect(onUseForm).toHaveBeenCalledTimes(1);
  });
});
