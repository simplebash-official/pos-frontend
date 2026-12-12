/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { MotionGlobalConfig } from 'framer-motion';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { availableTiers } from '@/features/inventory/lib/priceTiers';
import { product, tier } from '../../lib/__tests__/productFixture';
import { planBundleLoad } from '../../lib/planBundleLoad';
import { BundleLoadStepper } from '../BundleLoadStepper';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

const a = product('a', [tier(100, 2, '2026-01-01'), tier(120, 5, '2026-02-01')]);
const b = product('b', [tier(50, 9)]);
const gone = { productKey: 'gone', quantity: 1 };
const items = [{ productKey: 'a', quantity: 4 }, { productKey: 'b', quantity: 1 }, gone];
const byKey = new Map([a, b].map((p) => [p.key, p]));
const reserved = new Map<string, Map<number, number>>();

describe('BundleLoadStepper', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onConfirm = vi.fn();
  const onCancel = vi.fn();

  beforeEach(async () => {
    onConfirm.mockReset();
    onCancel.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const { decisions } = planBundleLoad(items, byKey, reserved, new Map());
    expect(availableTiers(a.priceTiers, new Map())).toHaveLength(2);
    await act(async () => {
      root.render(
        <MantineProvider>
          <LayoutTierProvider>
            <BundleLoadStepper
              items={items}
              productsByKey={byKey}
              reserved={reserved}
              decisions={decisions}
              onConfirm={onConfirm}
              onCancel={onCancel}
            />
          </LayoutTierProvider>
        </MantineProvider>
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const button = (label: string) =>
    Array.from(document.body.querySelectorAll('button')).find((x) =>
      x.textContent?.includes(label)
    ) as HTMLButtonElement;

  it('makes the cashier pick a price before going on', async () => {
    expect(document.body.textContent).toContain('Step 1 of 2');
    expect(button('Next').disabled).toBe(true);
    await act(async () => button('Rs. 1.20').click());
    expect(document.body.textContent).toContain('4 × Rs. 1.20');
    expect(button('Next').disabled).toBe(false);
  });

  it('shows what will be added and what was left out, then confirms', async () => {
    await act(async () => button('Rs. 1.00').click());
    await act(async () => button('Next').click());
    const text = document.body.textContent ?? '';
    expect(text).toContain('Step 2 of 2');
    expect(text).toContain('Name a');
    expect(text).toContain('Name b');
    expect(text).toContain('is no longer sold');
    await act(async () => button('items to cart').click());
    expect(onConfirm).toHaveBeenCalledTimes(1);
    const lines = onConfirm.mock.calls[0][0] as { quantity: number }[];
    expect(lines.map((l) => l.quantity)).toEqual([2, 2, 1]);
  });

  it('shows no step bar when there is no price to choose', async () => {
    await act(async () => {
      root.render(
        <MantineProvider>
          <LayoutTierProvider>
            <BundleLoadStepper
              key="no-choice"
              items={[{ productKey: 'b', quantity: 1 }, gone]}
              productsByKey={byKey}
              reserved={reserved}
              decisions={[]}
              onConfirm={onConfirm}
              onCancel={onCancel}
            />
          </LayoutTierProvider>
        </MantineProvider>
      );
    });
    expect(document.querySelector('[role="progressbar"]')).toBeNull();
    expect(document.body.textContent).toContain('is no longer sold');
    expect(document.body.textContent).toContain('Name b');
  });

  it('goes back a step and leaves from the first', async () => {
    await act(async () => button('Rs. 1.00').click());
    await act(async () => button('Next').click());
    await act(async () => button('Back').click());
    expect(document.body.textContent).toContain('Step 1 of 2');
    await act(async () => button('Cancel').click());
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
