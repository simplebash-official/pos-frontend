// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import type { ConnectivitySnapshot } from '@/offline/connectivity/types';
import { ConnectionWatcher } from '../ConnectionWatcher';

const monitor = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    state: 'checking' as ConnectivitySnapshot['state'],
    listeners,
    start: vi.fn(),
    stop: vi.fn(),
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => ({ state: monitor.state }),
  };
});
vi.mock('@/offline/connectivity/ConnectivityMonitor', () => ({ connectivityMonitor: monitor }));
const notified = vi.hoisted(() => ({ warning: vi.fn(), success: vi.fn(), hide: vi.fn() }));
vi.mock('@/shared/notify', () => ({ notify: notified }));
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const become = (state: ConnectivitySnapshot['state']) =>
  act(async () => {
    monitor.state = state;
    monitor.listeners.forEach((listener) => listener());
  });

describe('ConnectionWatcher', () => {
  it('watches the connection, says when it is lost and when it is back', async () => {
    const root = createRoot(document.createElement('div'));
    await act(async () => root.render(<ConnectionWatcher />));
    expect(monitor.start).toHaveBeenCalledTimes(1);
    await become('online');
    expect(notified.success).not.toHaveBeenCalled();

    await become('offline');
    expect(notified.warning).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'No connection to the server', autoClose: false })
    );

    await become('online');
    expect(notified.hide).toHaveBeenCalledTimes(1);
    expect(notified.success).toHaveBeenCalledTimes(1);

    await act(async () => root.unmount());
    expect(monitor.stop).toHaveBeenCalledTimes(1);
  });
});
