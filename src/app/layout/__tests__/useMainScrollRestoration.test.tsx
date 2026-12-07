/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

import { useMainScrollRestoration } from '../useMainScrollRestoration';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** jsdom has no layout: a scroll box whose position is clamped to how far its page reaches. */
const scrollBox = { top: 0, max: 5000 };

const Shell = () => {
  const ref = useRef<HTMLDivElement>(null);
  useMainScrollRestoration(ref);
  return (
    <div
      ref={(element) => {
        ref.current = element;
        if (element === null || Object.hasOwn(element, 'scrollTop')) return;
        Object.defineProperty(element, 'scrollTop', {
          get: () => scrollBox.top,
          set: (value: number) => {
            scrollBox.top = Math.max(0, Math.min(value, scrollBox.max));
          },
        });
      }}
      data-testid="main"
    />
  );
};

describe('useMainScrollRestoration', () => {
  let container: HTMLDivElement;
  let root: Root;
  let router: ReturnType<typeof createMemoryRouter>;
  let frames: Map<number, FrameRequestCallback>;
  let nextFrame: number;

  beforeEach(() => {
    scrollBox.top = 0;
    scrollBox.max = 5000;
    frames = new Map();
    nextFrame = 0;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      nextFrame += 1;
      frames.set(nextFrame, callback);
      return nextFrame;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    router = createMemoryRouter([{ path: '*', element: <Shell /> }], {
      initialEntries: ['/inventory'],
    });
    act(() => root.render(<RouterProvider router={router} />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const main = () => container.querySelector<HTMLDivElement>('[data-testid="main"]')!;
  const scrollTo = (top: number) =>
    act(() => {
      main().scrollTop = top;
      main().dispatchEvent(new Event('scroll'));
    });
  const go = (to: string | number) =>
    act(() => (typeof to === 'number' ? router.navigate(to) : router.navigate(to)));
  const runFrames = () =>
    act(() => {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((callback) => callback(performance.now()));
    });

  it('opens another page at the top', async () => {
    scrollTo(800);
    await go('/customers');
    expect(main().scrollTop).toBe(0);
  });

  it('keeps the place when moving inside the same page', async () => {
    scrollTo(800);
    await go('/inventory?productKey=p_1');
    expect(main().scrollTop).toBe(800);
  });

  it('returns to where the page was left on Back', async () => {
    scrollTo(800);
    await go('/customers');
    scrollTo(120);
    await go(-1);
    expect(main().scrollTop).toBe(800);
    await go(1);
    expect(main().scrollTop).toBe(120);
  });

  it('keeps trying while the page is still too short, then reaches the place', async () => {
    scrollTo(800);
    await go('/customers');
    scrollBox.max = 300;
    await go(-1);
    expect(main().scrollTop).toBe(300);
    scrollBox.max = 5000;
    runFrames();
    expect(main().scrollTop).toBe(800);
  });

  it('stops trying once the person scrolls', async () => {
    scrollTo(800);
    await go('/customers');
    scrollBox.max = 300;
    await go(-1);
    act(() => {
      main().dispatchEvent(new Event('wheel'));
    });
    scrollBox.max = 5000;
    runFrames();
    expect(main().scrollTop).toBe(300);
  });
});
