/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider, useUiScale } from '..';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const setViewport = (width: number, height: number) => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
};

/** Mantine's `useMediaQuery` reads `matchMedia`; `matches` decides the tier and the pointer. */
const stubMatchMedia = (matches: (query: string) => boolean) => {
  window.matchMedia = ((query: string) => ({
    matches: matches(query),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
};

let seen: number;
const Probe = () => {
  const scale = useUiScale();
  useEffect(() => {
    seen = scale;
  });
  return null;
};

let container: HTMLDivElement;
let root: Root;

const mount = () => {
  act(() => {
    root.render(
      <MantineProvider>
        <LayoutTierProvider>
          <UiScaleProvider>
            <Probe />
          </UiScaleProvider>
        </LayoutTierProvider>
      </MantineProvider>
    );
  });
};

const rootScale = () => document.documentElement.style.getPropertyValue('--ui-scale');

describe('UiScaleProvider', () => {
  const originalMatchMedia = window.matchMedia;
  const originalWidth = window.innerWidth;
  const originalHeight = window.innerHeight;

  beforeEach(() => {
    vi.useFakeTimers();
    // No query matches: the desktop tier, with a mouse.
    stubMatchMedia(() => false);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.useRealTimers();
    window.matchMedia = originalMatchMedia;
    setViewport(originalWidth, originalHeight);
  });

  it('publishes the scale on <html> before anything paints, and hands it to children', () => {
    setViewport(1260, 975);
    mount();
    expect(seen).toBe(0.9);
    expect(rootScale()).toBe('0.9');
  });

  it('is 1 on a screen as large as the design', () => {
    setViewport(1920, 1080);
    mount();
    expect(seen).toBe(1);
    expect(rootScale()).toBe('1');
  });

  it('settles once after a window drag, not on every resize', () => {
    setViewport(1400, 975);
    mount();
    expect(seen).toBe(1);

    act(() => {
      for (const width of [1380, 1340, 1300, 1260]) {
        setViewport(width, 975);
        window.dispatchEvent(new Event('resize'));
        vi.advanceTimersByTime(40);
      }
    });
    expect(seen).toBe(1);
    expect(rootScale()).toBe('1');

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(seen).toBe(0.9);
    expect(rootScale()).toBe('0.9');
  });

  it('stays at 1 for a touch screen', () => {
    stubMatchMedia((query) => query === '(pointer: coarse)');
    setViewport(1180, 700);
    mount();
    expect(seen).toBe(1);
    expect(rootScale()).toBe('1');
  });

  it('stays at 1 on a phone-sized window', () => {
    // Every max-width query matches: the mobile tier.
    stubMatchMedia((query) => query.startsWith('(max-width'));
    setViewport(390, 700);
    mount();
    expect(seen).toBe(1);
    expect(rootScale()).toBe('1');
  });

  it('removes the variable when it unmounts', () => {
    setViewport(1260, 975);
    mount();
    expect(rootScale()).toBe('0.9');
    act(() => root.unmount());
    expect(rootScale()).toBe('');
    root = createRoot(container);
  });

  it('throws outside the provider', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => {
      act(() => {
        root.render(<Probe />);
      });
    }).toThrow(/UiScaleProvider/);
    quiet.mockRestore();
    root = createRoot(container);
  });
});
