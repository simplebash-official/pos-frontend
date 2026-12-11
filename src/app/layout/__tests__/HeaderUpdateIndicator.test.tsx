/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import type { AppUpdate } from '@/app/update/AppUpdateContext';
import { HeaderUpdateIndicator } from '../HeaderUpdateIndicator';

let mockUpdate: AppUpdate = { phase: 'idle' };
let mockIsMobile = false;
let mockCartCount = 0;
const open = vi.fn();

vi.mock('@/app/update/AppUpdateContext', () => ({
  useAppUpdate: () => ({
    update: mockUpdate,
    spotlight: { opened: false, open, close: vi.fn() },
  }),
}));

vi.mock('@/shared/hooks/useResponsive', () => ({
  useIsMobile: () => mockIsMobile,
}));

vi.mock('@/store/hooks', () => ({
  useAppSelector: () => mockCartCount,
}));

vi.mock('@/store', () => ({
  store: { getState: () => ({ settings: { appLanguage: 'en' } }) },
}));

describe('HeaderUpdateIndicator', () => {
  let container: HTMLDivElement;
  let root: Root;

  const render = () =>
    act(() =>
      root.render(
        <MantineProvider>
          <HeaderUpdateIndicator />
        </MantineProvider>
      )
    );
  // MantineProvider adds its own <style> tags; only the indicator's markup matters here.
  const html = () => container.innerHTML.replace(/<style[\s\S]*?<\/style>/g, '');
  const button = (name: string) =>
    [...container.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent === name || b.getAttribute('aria-label') === name
    );

  beforeEach(() => {
    mockUpdate = { phase: 'idle' };
    mockIsMobile = false;
    mockCartCount = 0;
    open.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('renders nothing when no update is on its way', () => {
    render();
    expect(html()).toBe('');
  });

  it('shows a found desktop version, and a click opens the update window', () => {
    mockUpdate = { phase: 'available', version: '1.39.0', notes: '', download: vi.fn() };
    render();
    expect(html()).toContain('New version');
    act(() => button("See what's new")?.click());
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('shows the download percentage and a determinate bar, and opens the window on a click', () => {
    mockUpdate = { phase: 'downloading', version: null, percent: 42 };
    render();
    expect(html()).toContain('Downloading the update…');
    expect(html()).toContain('42%');
    expect(html()).toContain('scaleX(0.42)');
    expect(html()).not.toContain('update-progress-indeterminate');
    act(() => button('Downloading the update…')?.click());
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('shows an indeterminate bar until the size is known', () => {
    mockUpdate = { phase: 'downloading', version: null, percent: null };
    render();
    expect(html()).toContain('update-progress-indeterminate');
    expect(html()).toContain('visibility: hidden');
    expect(html()).not.toContain('%');
  });

  it('offers Update now once the update is ready, which opens the window', () => {
    mockUpdate = { phase: 'ready', version: '1.16.0', restart: vi.fn() };
    render();
    expect(html()).toContain('Update ready');
    act(() => button('Update now')?.click());
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('keeps Update now visible but disabled while the bill has items', () => {
    mockCartCount = 2;
    mockUpdate = { phase: 'ready', version: '1.16.0', restart: vi.fn() };
    render();
    expect(html()).toContain('Update ready');
    const update = button('Update now');
    expect(update?.disabled).toBe(true);
    act(() => update?.click());
    expect(open).not.toHaveBeenCalled();
  });

  it('uses an icon-only control on a phone', () => {
    mockIsMobile = true;
    mockUpdate = { phase: 'ready', version: null, restart: vi.fn() };
    render();
    expect(html()).toContain('aria-label="Update now"');
    expect(html()).not.toContain('Update ready');
  });
});
