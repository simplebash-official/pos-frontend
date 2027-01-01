/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DESKTOP_CHECK_INTERVAL_MS, DESKTOP_FIRST_CHECK_MS } from '@/app/pwa/updatePolicy';
import { useDesktopUpdater } from '../desktopUpdater';

type DownloadEvent =
  | { event: 'Started'; data: { contentLength?: number } }
  | { event: 'Progress'; data: { chunkLength: number } }
  | { event: 'Finished' };

const check = vi.fn();
const notifyError = vi.fn();
const invoke = vi.fn();
const relaunch = vi.fn();

vi.mock('@tauri-apps/plugin-updater', () => ({ check: (...a: unknown[]) => check(...a) }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...a: unknown[]) => invoke(...a) }));
vi.mock('@tauri-apps/plugin-process', () => ({ relaunch: () => relaunch() }));
vi.mock('../restartFade', () => ({
  fadeOutForRestart: vi.fn(async () => {}),
  cancelRestartFade: vi.fn(),
}));
vi.mock('@/features/account', () => ({ cloudPing: vi.fn(async () => {}) }));
vi.mock('@/shared/notify', () => ({ notify: { error: (...a: unknown[]) => notifyError(...a) } }));
vi.mock('@/shared/logging', () => ({
  logger: { info: vi.fn(), error: vi.fn(), flush: vi.fn(async () => {}) },
}));
vi.mock('@/store', () => ({
  store: { getState: () => ({ settings: { appLanguage: 'en' } }) },
}));

const fakeUpdate = (
  download: (onEvent: (e: DownloadEvent) => void) => Promise<void>,
  version = '1.39.0'
) => ({
  version,
  currentVersion: '1.38.0',
  body: 'Faster search',
  download,
  install: vi.fn(async () => {}),
  close: vi.fn(async () => {}),
});

describe('useDesktopUpdater', () => {
  let container: HTMLDivElement;
  let root: Root;
  let result: ReturnType<typeof useDesktopUpdater>;

  const Probe = () => {
    result = useDesktopUpdater();
    return null;
  };
  // Lets the dynamic import and the awaited check settle.
  const settle = () => act(async () => vi.advanceTimersByTimeAsync(0));

  beforeEach(() => {
    vi.useFakeTimers();
    check.mockReset();
    notifyError.mockReset();
    invoke.mockReset().mockResolvedValue(undefined);
    relaunch.mockReset().mockResolvedValue(undefined);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<Probe />));
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('checks by itself after start and offers the version it found', async () => {
    check.mockResolvedValue(fakeUpdate(async () => {}));
    expect(check).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTimeAsync(DESKTOP_FIRST_CHECK_MS));
    await settle();
    expect(check).toHaveBeenCalledTimes(1);
    expect(result.state).toEqual({ kind: 'available', version: '1.39.0', notes: 'Faster search' });
  });

  it('skips the automatic check while offline', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    await act(async () => vi.advanceTimersByTimeAsync(DESKTOP_FIRST_CHECK_MS));
    expect(check).not.toHaveBeenCalled();
  });

  it('stays quiet when an automatic check fails, but tells a person who asked', async () => {
    check.mockRejectedValue(new Error('offline'));
    await act(async () => vi.advanceTimersByTimeAsync(DESKTOP_FIRST_CHECK_MS));
    await settle();
    expect(check).toHaveBeenCalledTimes(1);
    expect(notifyError).not.toHaveBeenCalled();

    await act(async () => result.check(true));
    expect(notifyError).toHaveBeenCalledTimes(1);
    expect(result.state).toEqual({ kind: 'idle' });
  });

  it('reports "up to date" after a manual check finds nothing', async () => {
    check.mockResolvedValue(null);
    await act(async () => result.check(true));
    expect(result.lastResult).toBe('uptodate');
  });

  it('turns download events into a percent, then ready', async () => {
    let emit: (e: DownloadEvent) => void = () => {};
    let finish: () => void = () => {};
    check.mockResolvedValue(
      fakeUpdate(
        (onEvent) =>
          new Promise<void>((resolve) => {
            emit = onEvent;
            finish = resolve;
          })
      )
    );
    await act(async () => result.check(true));
    act(() => void result.download());
    expect(result.state).toEqual({ kind: 'downloading', version: '1.39.0', percent: null });
    act(() => emit({ event: 'Started', data: { contentLength: 200 } }));
    act(() => emit({ event: 'Progress', data: { chunkLength: 50 } }));
    expect(result.state).toEqual({ kind: 'downloading', version: '1.39.0', percent: 25 });
    await act(async () => finish());
    expect(result.state).toEqual({ kind: 'ready', version: '1.39.0' });
  });

  it('goes back to "available" when the download fails, so it can be tried again', async () => {
    check.mockResolvedValue(fakeUpdate(async () => Promise.reject(new Error('cut'))));
    await act(async () => result.check(true));
    await act(async () => result.download());
    expect(notifyError).toHaveBeenCalledTimes(1);
    expect(result.state).toEqual({ kind: 'available', version: '1.39.0', notes: 'Faster search' });
  });

  describe('when a newer version is published before the restart', () => {
    const done = async () => {};
    const nextCheck = async () => {
      await act(async () =>
        vi.advanceTimersByTimeAsync(DESKTOP_CHECK_INTERVAL_MS - DESKTOP_FIRST_CHECK_MS)
      );
      await settle();
    };
    // The check after start is over, so `nextCheck` is exactly one check.
    beforeEach(async () => {
      check.mockResolvedValue(null);
      await act(async () => vi.advanceTimersByTimeAsync(DESKTOP_FIRST_CHECK_MS));
      await settle();
    });
    /** Finds `update`, and downloads it. */
    const makeReady = async (update: ReturnType<typeof fakeUpdate>) => {
      check.mockResolvedValue(update);
      await act(async () => result.check(true));
      await act(async () => result.download());
      expect(result.state).toEqual({ kind: 'ready', version: update.version });
    };

    it('offers the newer one in place of one not downloaded yet', async () => {
      const older = fakeUpdate(done);
      check.mockResolvedValue(older);
      await act(async () => result.check(true));
      check.mockResolvedValue(fakeUpdate(done, '1.40.0'));
      await nextCheck();
      expect(result.state).toMatchObject({ kind: 'available', version: '1.40.0' });
      expect(older.close).toHaveBeenCalledTimes(1);
    });

    it('offers the newer one in place of a downloaded one', async () => {
      const older = fakeUpdate(done);
      await makeReady(older);
      check.mockResolvedValue(fakeUpdate(done, '1.40.0'));
      await nextCheck();
      expect(result.state).toMatchObject({ kind: 'available', version: '1.40.0' });
      expect(older.close).toHaveBeenCalledTimes(1);
    });

    it('keeps the downloaded file when a check finds the same version', async () => {
      const held = fakeUpdate(done);
      await makeReady(held);
      const again = fakeUpdate(done);
      check.mockResolvedValue(again);
      await nextCheck();
      expect(result.state).toEqual({ kind: 'ready', version: '1.39.0' });
      expect(held.close).not.toHaveBeenCalled();
      expect(again.close).toHaveBeenCalledTimes(1);
    });

    it('drops an update that is no longer published', async () => {
      const held = fakeUpdate(done);
      await makeReady(held);
      check.mockResolvedValue(null);
      await nextCheck();
      expect(result.state).toEqual({ kind: 'idle' });
      expect(held.close).toHaveBeenCalledTimes(1);
    });

    it('ignores a check that answers during a download', async () => {
      let finish: () => void = () => {};
      const held = fakeUpdate(() => new Promise<void>((resolve) => (finish = resolve)));
      check.mockResolvedValue(held);
      await act(async () => result.check(true));

      let answer: (update: unknown) => void = () => {};
      check.mockReturnValue(new Promise((resolve) => (answer = resolve)));
      await nextCheck();
      act(() => void result.download());
      const late = fakeUpdate(done, '1.40.0');
      await act(async () => answer(late));
      expect(result.state).toMatchObject({ kind: 'downloading', version: '1.39.0' });
      expect(late.close).toHaveBeenCalledTimes(1);

      await act(async () => finish());
      expect(result.state).toEqual({ kind: 'ready', version: '1.39.0' });
    });

    it('does not check while downloading', async () => {
      check.mockResolvedValue(fakeUpdate(() => new Promise<void>(() => {})));
      await act(async () => result.check(true));
      act(() => void result.download());
      check.mockClear();
      await nextCheck();
      expect(check).not.toHaveBeenCalled();
    });

    it('does not restart into the older one', async () => {
      const older = fakeUpdate(done);
      // Even when the older one cannot be closed.
      older.close.mockRejectedValue(new Error('already closed'));
      await makeReady(older);
      check.mockResolvedValue(fakeUpdate(done, '1.40.0'));
      await act(async () => result.restart());
      expect(result.state).toMatchObject({ kind: 'available', version: '1.40.0' });
      expect(older.install).not.toHaveBeenCalled();
      expect(invoke).not.toHaveBeenCalled();
      expect(relaunch).not.toHaveBeenCalled();
    });

    it('never installs a version that was found but not downloaded', async () => {
      await makeReady(fakeUpdate(done));
      const newer = fakeUpdate(done, '1.40.0');
      check.mockResolvedValue(newer);
      await nextCheck();
      await act(async () => result.restart());
      expect(newer.install).not.toHaveBeenCalled();
      expect(notifyError).not.toHaveBeenCalled();
    });
  });

  it('restarts into the downloaded version when it is still the newest', async () => {
    const held = fakeUpdate(async () => {});
    check.mockResolvedValue(held);
    await act(async () => result.check(true));
    await act(async () => result.download());
    check.mockResolvedValue(fakeUpdate(async () => {}));
    await act(async () => result.restart());
    expect(invoke).toHaveBeenCalledWith('prepare_for_update');
    expect(held.install).toHaveBeenCalledTimes(1);
    expect(relaunch).toHaveBeenCalledTimes(1);
  });

  it('restarts into the downloaded version when GitHub cannot be reached', async () => {
    const held = fakeUpdate(async () => {});
    check.mockResolvedValue(held);
    await act(async () => result.check(true));
    await act(async () => result.download());
    check.mockRejectedValue(new Error('offline'));
    await act(async () => result.restart());
    expect(held.install).toHaveBeenCalledTimes(1);
    expect(relaunch).toHaveBeenCalledTimes(1);
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('offers the download again when the install fails', async () => {
    const held = fakeUpdate(async () => {});
    held.install.mockRejectedValue(new Error('disk full'));
    check.mockResolvedValue(held);
    await act(async () => result.check(true));
    await act(async () => result.download());
    await act(async () => result.restart());
    expect(notifyError).toHaveBeenCalledTimes(1);
    expect(result.state).toMatchObject({ kind: 'available', version: '1.39.0' });
  });
});
