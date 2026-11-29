/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DESKTOP_FIRST_CHECK_MS } from '@/app/pwa/updatePolicy';
import { useDesktopUpdater } from '../desktopUpdater';

type DownloadEvent =
  | { event: 'Started'; data: { contentLength?: number } }
  | { event: 'Progress'; data: { chunkLength: number } }
  | { event: 'Finished' };

const check = vi.fn();
const notifyError = vi.fn();

vi.mock('@tauri-apps/plugin-updater', () => ({ check: () => check() }));
vi.mock('@/features/account', () => ({ cloudPing: vi.fn(async () => {}) }));
vi.mock('@/shared/notify', () => ({ notify: { error: (...a: unknown[]) => notifyError(...a) } }));
vi.mock('@/shared/logging', () => ({
  logger: { info: vi.fn(), error: vi.fn(), flush: vi.fn(async () => {}) },
}));
vi.mock('@/store', () => ({
  store: { getState: () => ({ settings: { appLanguage: 'en' } }) },
}));

const fakeUpdate = (download: (onEvent: (e: DownloadEvent) => void) => Promise<void>) => ({
  version: '1.39.0',
  currentVersion: '1.38.0',
  body: 'Faster search',
  download,
  install: vi.fn(async () => {}),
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
});
