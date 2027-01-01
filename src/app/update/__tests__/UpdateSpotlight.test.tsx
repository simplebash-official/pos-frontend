/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import type { AppUpdate } from '../AppUpdateContext';
import { UpdateSpotlight } from '../UpdateSpotlight';

installDrawerTestEnv();

let mockUpdate: AppUpdate = { phase: 'idle' };
let mockOpened = true;
let mockCartCount = 0;
let mockDesktop = true;
const close = vi.fn();

vi.mock('../AppUpdateContext', () => ({
  useAppUpdate: () => ({
    update: mockUpdate,
    spotlight: { opened: mockOpened, open: vi.fn(), close },
  }),
}));
vi.mock('@/store/slices/cartSlice', () => ({ selectCartItemsCount: () => mockCartCount }));
vi.mock('@/store', () => ({
  store: { getState: () => ({ settings: { appLanguage: 'en' } }) },
}));
vi.mock('@/shared/lib/runtime', () => ({ isTauri: () => mockDesktop }));

describe('UpdateSpotlight', () => {
  let container: HTMLDivElement;
  let root: Root;

  const render = () =>
    act(async () =>
      root.render(
        <TestHarness role="admin">
          <UpdateSpotlight />
        </TestHarness>
      )
    );
  const text = () => document.body.textContent ?? '';
  const button = (name: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === name);
  const dots = () => [...document.querySelectorAll('[data-testid="spotlight-steps"] > *')];

  beforeEach(() => {
    mockUpdate = { phase: 'idle' };
    mockOpened = true;
    mockCartCount = 0;
    mockDesktop = true;
    close.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('shows nothing while there is no update', async () => {
    await render();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('shows a found version with its notes, and Download starts it', async () => {
    const download = vi.fn();
    mockUpdate = { phase: 'available', version: '1.39.0', notes: '- Faster search', download };
    await render();
    await vi.waitFor(() => expect(text()).toContain('A new version is here'));
    expect(text()).toContain('Version 1.39.0');
    expect(text()).toContain('- Faster search');
    expect(dots()).toHaveLength(3);
    await act(async () => button('Download')?.click());
    expect(download).toHaveBeenCalledTimes(1);
  });

  it('follows the update while open: downloading, then ready', async () => {
    mockUpdate = { phase: 'downloading', version: '1.39.0', percent: 30 };
    await render();
    await vi.waitFor(() => expect(text()).toContain('Downloading the update…'));
    expect(text()).toContain('30%');
    mockUpdate = { phase: 'ready', version: '1.39.0', restart: vi.fn() };
    await render();
    await vi.waitFor(() => expect(text()).toContain('Ready to update'));
    expect(dots().map((dot) => dot.hasAttribute('data-active'))).toEqual([false, false, true]);
  });

  it('Keep working closes the window and leaves the download running', async () => {
    mockUpdate = { phase: 'downloading', version: null, percent: null };
    await render();
    await vi.waitFor(() => expect(button('Keep working')).toBeDefined());
    await act(async () => button('Keep working')?.click());
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('starts at the download on the web, which has two steps', async () => {
    mockDesktop = false;
    mockUpdate = { phase: 'downloading', version: null, percent: 10 };
    await render();
    await vi.waitFor(() => expect(dots()).toHaveLength(2));
    expect(dots().map((dot) => dot.hasAttribute('data-active'))).toEqual([true, false]);
  });

  it('keeps Restart now off while a sale is in the cart', async () => {
    const restart = vi.fn(async () => {});
    mockCartCount = 2;
    mockUpdate = { phase: 'ready', version: null, restart };
    await render();
    await vi.waitFor(() => expect(text()).toContain('Finish the current sale first.'));
    expect(button('Restart now')?.disabled).toBe(true);
  });

  it('restarts when the cart is empty', async () => {
    const restart = vi.fn(async () => {});
    mockUpdate = { phase: 'ready', version: null, restart };
    await render();
    await vi.waitFor(() => expect(button('Restart now')?.disabled).toBe(false));
    await act(async () => button('Restart now')?.click());
    expect(text()).toContain('Restarting…');
    expect(document.querySelector('[data-testid="restart-spinner"]')).not.toBeNull();
    expect(document.querySelector('[aria-label="Close"]')).toBeNull();
    await vi.waitFor(() => expect(restart).toHaveBeenCalledTimes(1), { timeout: 3000 });
    // A restart that resolves keeps the animation until the page is gone.
    await act(async () => {});
    expect(text()).toContain('Restarting…');
  });

  it('goes back when the restart fails', async () => {
    mockUpdate = { phase: 'ready', version: null, restart: vi.fn(async () => {}) };
    await render();
    await vi.waitFor(() => expect(button('Restart now')?.disabled).toBe(false));
    await act(async () => button('Restart now')?.click());
    mockUpdate = { phase: 'available', version: '1.39.0', notes: '', download: vi.fn() };
    await render();
    await vi.waitFor(() => expect(text()).toContain('A new version is here'));
    expect(document.querySelector('[aria-label="Close"]')).not.toBeNull();
  });

  it('unlocks and shows the download when the restart finds a newer version', async () => {
    mockUpdate = { phase: 'ready', version: '1.39.0', restart: vi.fn(async () => {}) };
    await render();
    await vi.waitFor(() => expect(button('Restart now')?.disabled).toBe(false));
    await act(async () => button('Restart now')?.click());
    mockUpdate = { phase: 'downloading', version: '1.40.0', percent: null };
    await render();
    await vi.waitFor(() => expect(button('Keep working')).toBeDefined());
    expect(document.querySelector('[aria-label="Close"]')).not.toBeNull();
    // The newer one arrives: the window is ready again, not still "Restarting".
    mockUpdate = { phase: 'ready', version: '1.40.0', restart: vi.fn(async () => {}) };
    await render();
    await vi.waitFor(() => expect(text()).toContain('Ready to update'));
    expect(text()).not.toContain('Restarting…');
  });

  it('closes itself when the update drops back to nothing', async () => {
    mockUpdate = { phase: 'available', version: '1.39.0', notes: '', download: vi.fn() };
    await render();
    await vi.waitFor(() => expect(text()).toContain('A new version is here'));
    mockUpdate = { phase: 'idle' };
    await render();
    expect(close).toHaveBeenCalledTimes(1);
  });
});
