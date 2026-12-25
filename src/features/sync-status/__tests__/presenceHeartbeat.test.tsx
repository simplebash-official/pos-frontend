/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '@/config/env';
import type { AuthUser } from '@/features/auth/types';
import authReducer, { loginSuccess, logout } from '@/store/slices/authSlice';
import { PresenceHeartbeat } from '../hooks/usePresenceHeartbeat';
import { BEAT_MS, startPresenceHeartbeat } from '../lib/presenceHeartbeat';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const runtime = vi.hoisted(() => ({ desktop: false }));
vi.mock('@/shared/lib/runtime', async (original) => ({
  ...(await original<typeof import('@/shared/lib/runtime')>()),
  isTauri: () => runtime.desktop,
}));

interface Sent {
  method: string;
  tabId: string;
  visible: boolean | null;
  token: string;
  keepalive: boolean;
}

let sent: Sent[];
let answer: () => Promise<Response>;
let visibility: DocumentVisibilityState;
let stop: (() => void) | null;

const settle = () => vi.advanceTimersByTimeAsync(0);
const show = (state: DocumentVisibilityState) => {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  vi.useFakeTimers();
  sent = [];
  stop = null;
  visibility = 'visible';
  runtime.desktop = false;
  answer = () => Promise.resolve(new Response(null, { status: 204 }));
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    const body =
      typeof init.body === 'string'
        ? (JSON.parse(init.body) as { tabId: string; visible: boolean })
        : null;
    sent.push({
      method: init.method!,
      tabId: body ? body.tabId : url.split('/').pop()!,
      visible: body ? body.visible : null,
      token: (init.headers as Record<string, string>).Authorization!,
      keepalive: init.keepalive === true,
    });
    return answer();
  });
});

afterEach(() => {
  stop?.();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('startPresenceHeartbeat', () => {
  it('beats at once, then regularly, under a minute apart', async () => {
    stop = startPresenceHeartbeat('t1');
    await settle();
    expect(sent).toMatchObject([{ method: 'PUT', visible: true, token: 'Bearer t1' }]);
    await vi.advanceTimersByTimeAsync(BEAT_MS * 2);
    expect(sent).toHaveLength(3);
    expect(new Set(sent.map((s) => s.tabId)).size).toBe(1);
    expect(BEAT_MS).toBeLessThan(60_000);
  });

  it('reports hiding and showing the tab immediately', async () => {
    stop = startPresenceHeartbeat('t1');
    await settle();
    show('hidden');
    await settle();
    show('visible');
    await settle();
    expect(sent.map((s) => s.visible)).toEqual([true, false, true]);
  });

  it('sends one at a time and finishes with the newest state', async () => {
    let finish!: () => void;
    answer = () =>
      new Promise((resolve) => {
        finish = () => resolve(new Response(null, { status: 204 }));
      });
    stop = startPresenceHeartbeat('t1');
    show('hidden');
    show('visible');
    show('hidden');
    expect(sent).toHaveLength(1);
    finish();
    await settle();
    expect(sent.map((s) => s.visible)).toEqual([true, false]);
    finish();
    await settle();
    expect(sent).toHaveLength(2);
  });

  it('keeps beating after a failure', async () => {
    answer = () => Promise.reject(new TypeError('Failed to fetch'));
    stop = startPresenceHeartbeat('t1');
    await vi.advanceTimersByTimeAsync(BEAT_MS);
    expect(sent).toHaveLength(2);
  });

  it('says goodbye when the page closes and returns when Back restores it', async () => {
    stop = startPresenceHeartbeat('t1');
    await settle();
    window.dispatchEvent(new Event('pagehide'));
    expect(sent[1]).toEqual({ ...sent[0], method: 'DELETE', visible: null, keepalive: true });
    window.dispatchEvent(new Event('pageshow'));
    await settle();
    expect(sent[2]!.method).toBe('PUT');
  });

  it('says goodbye only after a beat still on its way, then stays quiet', async () => {
    let finish!: () => void;
    answer = () =>
      new Promise((resolve) => {
        finish = () => resolve(new Response(null, { status: 204 }));
      });
    const end = startPresenceHeartbeat('t1');
    show('hidden');
    end();
    expect(sent.map((s) => s.method)).toEqual(['PUT']);
    finish();
    await settle();
    expect(sent.map((s) => s.method)).toEqual(['PUT', 'DELETE']);
    show('visible');
    await vi.advanceTimersByTimeAsync(BEAT_MS * 2);
    expect(sent).toHaveLength(2);
  });
});

describe('PresenceHeartbeat', () => {
  const user = { id: '1', name: 'Ann' } as AuthUser;
  let root: Root;
  const mount = () => {
    const store = configureStore({ reducer: { auth: authReducer } });
    root = createRoot(document.createElement('div'));
    act(() =>
      root.render(
        <Provider store={store}>
          <PresenceHeartbeat />
        </Provider>
      )
    );
    return store;
  };
  afterEach(() => act(() => root.unmount()));

  it('follows sign-in and sign-out, with a new id for each person', async () => {
    vi.spyOn(env, 'multiTenant', 'get').mockReturnValue(true);
    const store = mount();
    await settle();
    expect(sent).toEqual([]);
    act(() => void store.dispatch(loginSuccess({ user, token: 'ann' })));
    await settle();
    act(() => void store.dispatch(logout()));
    await settle();
    act(() => void store.dispatch(loginSuccess({ user, token: 'bob' })));
    await settle();
    expect(sent.map((s) => [s.method, s.token])).toEqual([
      ['PUT', 'Bearer ann'],
      ['DELETE', 'Bearer ann'],
      ['PUT', 'Bearer bob'],
    ]);
    expect(sent[1]!.tabId).toBe(sent[0]!.tabId);
    expect(sent[2]!.tabId).not.toBe(sent[0]!.tabId);
  });

  it.each([
    ['the desktop app', true, true],
    ['a single-shop server', false, false],
  ])('sends nothing on %s', async (_name, desktop, multiTenant) => {
    runtime.desktop = desktop;
    vi.spyOn(env, 'multiTenant', 'get').mockReturnValue(multiTenant);
    const store = mount();
    act(() => void store.dispatch(loginSuccess({ user, token: 'ann' })));
    await settle();
    expect(sent).toEqual([]);
  });
});
