// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectivityMonitor } from '../connectivity/ConnectivityMonitor';
import { probeHealth } from '../connectivity/healthProbe';
import { reportNetworkObservation } from '../connectivity/networkSignal';

const platform = vi.hoisted(() => ({ tauri: false }));
vi.mock('@/shared/lib/runtime', () => ({ isTauri: () => platform.tauri }));
vi.mock('@/features/sync-status/api/syncStatusApi', () => ({
  syncNow: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../connectivity/healthProbe', () => ({ probeHealth: vi.fn() }));

const UP = { reachable: true, latencyMs: 20, serverTime: null };
const DOWN = { reachable: false, latencyMs: null, serverTime: null };
const probe = vi.mocked(probeHealth);
let monitor: ConnectivityMonitor;
const state = () => monitor.getSnapshot().state;
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const setLink = (up: boolean) => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(up);
  window.dispatchEvent(new Event(up ? 'online' : 'offline'));
};

beforeEach(async () => {
  vi.useFakeTimers();
  platform.tauri = false;
  probe.mockReset().mockResolvedValue(UP);
  monitor = new ConnectivityMonitor();
  monitor.start();
  await pass(3_000);
  expect(state()).toBe('online');
});
afterEach(() => {
  monitor.stop();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('ConnectivityMonitor', () => {
  it('is offline as soon as the browser loses its network', () => {
    setLink(false);
    expect(state()).toBe('offline');
  });

  it('ignores the network in the desktop app, whose server is on the same computer', async () => {
    platform.tauri = true;
    setLink(false);
    await pass(35_000);
    expect(state()).toBe('online');
  });

  it('checks at once when a request gets no answer, and is offline when that fails too', async () => {
    probe.mockResolvedValue(DOWN);
    reportNetworkObservation('unreachable', null);
    await pass(0);
    expect(state()).toBe('offline');
  });

  it('stays online when requests time out but the server is there', async () => {
    probe.mockClear();
    for (let i = 0; i < 5; i += 1) reportNetworkObservation('unreachable', null);
    await pass(0);
    expect(state()).toBe('online');
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it('is online again within seconds of the server coming back', async () => {
    probe.mockResolvedValue(DOWN);
    reportNetworkObservation('unreachable', null);
    await pass(0);
    probe.mockResolvedValue(UP);
    await pass(1_000 + 3_000);
    expect(state()).toBe('online');
  });

  it('does not count a check it gave up itself as a failure', async () => {
    probe.mockImplementation(
      (signal) => new Promise((resolve) => signal.addEventListener('abort', () => resolve(DOWN)))
    );
    void monitor.checkNow();
    void monitor.checkNow();
    void monitor.checkNow();
    await pass(0);
    expect(state()).toBe('online');
  });
});
