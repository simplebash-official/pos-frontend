/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MantineProvider } from '@mantine/core';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { ItemStockCard } from '../ItemStockCard';
import type { Product, StockBatch } from '../../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
if (typeof (globalThis as { ResizeObserver?: unknown }).ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverStub;
}

const batch = (overrides: Partial<StockBatch>): StockBatch =>
  ({
    key: 'stb_1',
    productKey: 'prod_a',
    receivedQuantity: 20,
    remainingQuantity: 20,
    sellingPriceCents: 4_000,
    unitCostCents: 3_000,
    receivedAt: '2026-10-15T00:00:00Z',
    source: 'adjustment',
    ...overrides,
  }) as StockBatch;

const batches: StockBatch[] = [
  batch({}),
  batch({
    key: 'stb_2',
    receivedQuantity: 30,
    remainingQuantity: 0,
    sellingPriceCents: 4_800,
    unitCostCents: 2_500,
    receivedAt: '2026-10-13T00:00:00Z',
    source: 'opening',
  }),
];

const adjust = vi.hoisted(() => vi.fn());
vi.mock('../../hooks/useProducts', () => ({
  useProductBatches: () => ({ data: batches, isLoading: false }),
  useUpdateStockBatch: () => ({ mutate: () => undefined, isPending: false }),
  useAdjustStock: () => ({ mutate: adjust, isPending: false }),
}));
vi.mock('../../hooks/useProductSerials', () => ({
  useProductSerials: () => ({
    data: [
      { serialNumber: 'SN-1', batchKey: 'stb_1' },
      { serialNumber: 'SN-2', batchKey: 'stb_1' },
      { serialNumber: 'SN-OTHER', batchKey: 'stb_2' },
    ],
  }),
}));

const product = {
  id: 'p1',
  key: 'prod_a',
  name: 'Item A',
  stockQuantity: 20,
  minStockThreshold: 25,
  priceTiers: [
    {
      sellingPriceCents: 4_000,
      quantity: 20,
      minUnitCostCents: 3_000,
      maxUnitCostCents: 3_000,
      oldestReceivedAt: '2026-10-15T00:00:00Z',
    },
  ],
} as Product;

describe('ItemStockCard', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    adjust.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const open = async (role: string, item: Product = product) => {
    const store = configureStore({
      reducer: {
        auth: () => ({ user: { id: 'u1', name: 'T', username: 't', role, permissions: [] } }),
      },
    });
    await act(async () => {
      root.render(
        <Provider store={store}>
          <MantineProvider>
            <LayoutTierProvider>
              <ItemStockCard product={item} onProductChange={() => undefined} />
            </LayoutTierProvider>
          </MantineProvider>
        </Provider>
      );
    });
  };

  it('shows the stock total, the low-stock line and each delivery with what is left', async () => {
    await open('staff');
    const text = container.textContent ?? '';
    expect(text).toContain('20');
    expect(text).toContain('Min Threshold: 25 units');
    expect(text).toContain('20 left of 20');
    expect(text).toContain('0 left of 30');
    expect(text).toContain('Added by hand');
    expect(text).toContain('Starting stock');
    expect(text).toContain('Rs. 40.00');
    expect(text).toContain('Rs. 48.00');
    // The stock-by-price legend lists only the prices still in stock.
    expect(text).toContain('Rs. 40.00 · 20 left');
    expect(text).not.toContain('Rs. 48.00 · ');
  });

  it('says there is no alert when the item has no alert level', async () => {
    await open('staff', { ...product, minStockThreshold: null });
    const text = container.textContent ?? '';
    expect(text).toContain('No alert set');
    expect(text).not.toContain('Min Threshold');
    expect(text).not.toContain('null');
  });

  it('shows what each delivery cost to an admin only', async () => {
    await open('staff');
    expect(container.textContent).not.toContain('Cost Rs. 30.00');
    act(() => root.unmount());
    root = createRoot(container);
    await open('admin');
    expect(container.textContent).toContain('Cost Rs. 30.00');
    expect(container.textContent).toContain('Cost Rs. 25.00');
  });

  it('offers to take stock out only of a delivery that still has units', async () => {
    await open('staff');
    expect(container.querySelectorAll('button[aria-label="Take stock out"]')).toHaveLength(1);
    expect(container.querySelectorAll('button[aria-label="Change price"]')).toHaveLength(2);
  });

  const button = (label: string) =>
    [...container.querySelectorAll('button')].find(
      (b) => b.textContent === label || b.getAttribute('aria-label') === label
    ) as HTMLButtonElement;
  const type = async (input: HTMLInputElement, value: string) =>
    act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  const field = (label: string) => {
    const found = [...container.querySelectorAll('label')].find((l) =>
      l.textContent?.startsWith(label)
    ) as HTMLLabelElement;
    return document.getElementById(found.htmlFor) as HTMLInputElement;
  };

  it('asks for the serial number of every unit added by hand', async () => {
    await open('admin', { ...product, isSerialized: true });
    await act(async () => button('Add stock by hand').click());
    await type(field('Units to add'), '2');
    await type(field('Selling Price each'), '40');
    const reason = container.querySelector(
      'input[placeholder="e.g. Found in store room"]'
    ) as HTMLInputElement;
    await type(reason, 'Found');
    const boxes = [
      ...container.querySelectorAll<HTMLInputElement>(
        'input[aria-label^="Serial number for unit"]'
      ),
    ];
    expect(boxes).toHaveLength(2);
    expect(button('Add Stock').disabled).toBe(true);
    await type(boxes[0], ' SN-8 ');
    await type(boxes[1], 'SN-9');
    await act(async () => button('Add Stock').click());
    expect(adjust.mock.calls[0][0].adjustment).toMatchObject({
      direction: 'in',
      delta: 2,
      serialNumbers: ['SN-8', 'SN-9'],
    });
  });

  it('takes a serial-tracked unit out only when it is named', async () => {
    batches[0].remainingQuantity = 2;
    await open('admin', { ...product, isSerialized: true });
    await act(async () => button('Take stock out').click());
    await type(field('How many to take out'), '1');
    const reason = container.querySelector(
      'input[placeholder="e.g. Damaged, Stock count correction"]'
    ) as HTMLInputElement;
    await type(reason, 'Damaged');
    expect(button('Take out').disabled).toBe(true);
    await act(async () => field('Serial numbers taken out').click());
    const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
    const mine = options.filter((o) => o.textContent?.startsWith('SN-'));
    expect(mine.map((o) => o.textContent)).toEqual(['SN-1', 'SN-2']);
    await act(async () => mine[0].click());
    await act(async () => button('Take out').click());
    expect(adjust.mock.calls[0][0].adjustment).toEqual({
      direction: 'out',
      delta: 1,
      reason: 'Damaged',
      batchKey: 'stb_1',
      serialNumbers: ['SN-1'],
    });
    batches[0].remainingQuantity = 20;
  });

  it('asks nothing about serial numbers for an ordinary item', async () => {
    await open('admin', { ...product, isSerialized: false });
    await act(async () => button('Take stock out').click());
    expect(container.textContent).not.toContain('Serial numbers');
  });
});
