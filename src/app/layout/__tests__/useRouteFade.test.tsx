/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';

const motion = vi.hoisted(() => ({
  reduced: false,
  animate: vi.fn(() => ({ complete: () => undefined })),
}));

vi.mock('framer-motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('framer-motion')>()),
  animate: motion.animate,
  useReducedMotion: () => motion.reduced,
}));

import { useRouteFade } from '../useRouteFade';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const Page = () => {
  const ref = useRef<HTMLDivElement>(null);
  useRouteFade(ref);
  return <div ref={ref} data-testid="page" />;
};

describe('useRouteFade', () => {
  let container: HTMLDivElement;
  let root: Root;
  let router: ReturnType<typeof createMemoryRouter>;

  beforeEach(() => {
    motion.reduced = false;
    motion.animate.mockClear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    router = createMemoryRouter([{ path: '*', element: <Page /> }], {
      initialEntries: ['/invoices'],
    });
    act(() => root.render(<RouterProvider router={router} />));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const go = (to: string) => act(() => router.navigate(to));

  it('does not fade the first page shown', () => {
    expect(motion.animate).not.toHaveBeenCalled();
  });

  it('fades the content in, opacity only, when moving to another page', async () => {
    await go('/inventory');
    expect(motion.animate).toHaveBeenCalledTimes(1);
    const [element, keyframes] = motion.animate.mock.calls[0] as unknown as [Element, object];
    expect(element).toBe(container.querySelector('[data-testid="page"]'));
    expect(keyframes).toEqual({ opacity: [0, 1] });
  });

  it('does not fade when moving inside the same page', async () => {
    await go('/invoices?invoiceKey=inv_1');
    await go('/invoices/inv_1');
    expect(motion.animate).not.toHaveBeenCalled();
  });

  it('does not fade for reduced motion', async () => {
    motion.reduced = true;
    await go('/inventory');
    expect(motion.animate).not.toHaveBeenCalled();
  });
});
