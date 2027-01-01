/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PwaUpdateProvider, usePwaUpdate } from '../PwaUpdateContext';
import { ACTIVE_POLL_INTERVAL_MS } from '../updatePolicy';
import type { BuildIdentity } from '../updatePolicy';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type OnRegistered = (url: string, registration: ServiceWorkerRegistration) => void;
let onRegisteredSW: OnRegistered;

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: (options: { onRegisteredSW: OnRegistered }) => {
    onRegisteredSW = options.onRegisteredSW;
    return { needRefresh: [false, vi.fn()], offlineReady: [false, vi.fn()] };
  },
}));

const fetchServerVersion = vi.fn<() => Promise<BuildIdentity | null>>();
vi.mock('../versionProbe', () => ({ fetchServerVersion: () => fetchServerVersion() }));
vi.mock('@/app/update/restartFade', () => ({ fadeOutForRestart: vi.fn(async () => {}) }));

class FakeWorker extends EventTarget {
  state = 'installing';
  postMessage = vi.fn();
  become(state: string) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

/** Behaves as the browser does: one worker installs, then takes the one waiting place. */
class FakeRegistration extends EventTarget {
  installing: FakeWorker | null = null;
  waiting: FakeWorker | null = null;
  /** What the server has now; `update()` starts it. */
  published: FakeWorker | null = null;
  update = vi.fn(async () => {
    if (this.published === null) return;
    this.installing = this.published;
    this.published = null;
    this.dispatchEvent(new Event('updatefound'));
  });
  finishInstall() {
    const worker = this.installing;
    this.installing = null;
    this.waiting?.become('redundant');
    this.waiting = worker;
    worker?.become('installed');
  }
  failInstall() {
    const worker = this.installing;
    this.installing = null;
    worker?.become('redundant');
  }
}

const build = (version: string): BuildIdentity => ({ version, buildTime: version, commit: '' });

describe('PwaUpdateProvider', () => {
  let container: HTMLDivElement;
  let root: Root;
  let registration: FakeRegistration;
  let serviceWorker: EventTarget & { controller: object };
  let value: NonNullable<ReturnType<typeof usePwaUpdate>>;
  const reload = vi.fn();

  const Probe = () => {
    const current = usePwaUpdate();
    if (current === null) throw new Error('no provider');
    value = current;
    return null;
  };
  const publish = (version: string) => {
    fetchServerVersion.mockResolvedValue(build(version));
    registration.published = new FakeWorker();
    return registration.published;
  };
  const poll = () => act(async () => vi.advanceTimersByTimeAsync(ACTIVE_POLL_INTERVAL_MS));
  const makeReady = async (version: string) => {
    const worker = publish(version);
    await poll();
    await act(async () => registration.finishInstall());
    expect(value.update.phase).toBe('ready');
    return worker;
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    reload.mockReset();
    fetchServerVersion.mockReset();
    registration = new FakeRegistration();
    serviceWorker = Object.assign(new EventTarget(), { controller: {} });
    vi.stubGlobal('navigator', { onLine: true, serviceWorker });
    vi.stubGlobal('location', { reload });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () =>
      root.render(
        <PwaUpdateProvider>
          <Probe />
        </PwaUpdateProvider>
      )
    );
    act(() => onRegisteredSW('/sw.js', registration as unknown as ServiceWorkerRegistration));
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('replaces a ready update with a newer one while the page stays open', async () => {
    await makeReady('2');
    const newer = publish('3');
    await poll();
    expect(value.update.phase).toBe('downloading');
    expect(value.nextVersion).toBe('3');
    await act(async () => registration.finishInstall());
    expect(value.update.phase).toBe('ready');
    expect(registration.waiting).toBe(newer);
  });

  it('goes back to the ready update when the newer download fails', async () => {
    const held = await makeReady('2');
    publish('3');
    await poll();
    await act(async () => registration.failInstall());
    expect(value.update.phase).toBe('ready');
    expect(registration.waiting).toBe(held);
  });

  it('does not restart into an older update when a newer one is published', async () => {
    const held = await makeReady('2');
    publish('3');
    await act(async () => value.applyUpdate());
    expect(value.update.phase).toBe('downloading');
    expect(held.postMessage).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTimeAsync(5_000));
    expect(reload).not.toHaveBeenCalled();
  });

  it('restarts once the newest update has taken over the page', async () => {
    const held = await makeReady('2');
    let applied: Promise<void> = Promise.resolve();
    await act(async () => {
      applied = value.applyUpdate();
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(held.postMessage).toHaveBeenCalledTimes(1);
    expect(held.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    expect(reload).not.toHaveBeenCalled();
    await act(async () => {
      serviceWorker.dispatchEvent(new Event('controllerchange'));
      await applied;
    });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('restarts into the downloaded update when the server cannot be reached', async () => {
    const held = await makeReady('2');
    registration.update.mockClear();
    fetchServerVersion.mockResolvedValue(null);
    held.postMessage.mockImplementation(() =>
      serviceWorker.dispatchEvent(new Event('controllerchange'))
    );
    await act(async () => value.applyUpdate());
    expect(registration.update).not.toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('only reloads when another tab has already started the update', async () => {
    await makeReady('2');
    registration.waiting = null;
    await act(async () => value.applyUpdate());
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
