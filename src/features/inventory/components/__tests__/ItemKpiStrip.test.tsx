/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MantineProvider } from '@mantine/core';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { ItemKpiStrip } from '../ItemKpiStrip';
import type { PriceTier, Product } from '../../types';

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

const tier = (price: number, cost: number): PriceTier => ({
  sellingPriceCents: price,
  quantity: 10,
  minUnitCostCents: cost,
  maxUnitCostCents: cost,
  oldestReceivedAt: '2026-10-01T00:00:00Z',
});

const product = (tiers: PriceTier[], stock = 20, minStockThreshold: number | null = 8): Product =>
  ({
    id: 'p1',
    key: 'prod_a',
    name: 'Item A',
    priceTiers: tiers,
    stockQuantity: stock,
    minStockThreshold,
    lastDelivery: null,
  }) as Product;

describe('ItemKpiStrip', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const show = async (role: string, item: Product) => {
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
              <ItemKpiStrip product={item} />
            </LayoutTierProvider>
          </MantineProvider>
        </Provider>
      );
    });
    return container.textContent ?? '';
  };

  it('spells a price range out as lowest and highest', async () => {
    const text = await show('admin', product([tier(4_000, 3_000), tier(4_800, 2_500)]));
    // Selling 40 to 48, cost 25 to 30, profit 10 to 23: each range shows both ends, labelled.
    expect(text.match(/Lowest/g)).toHaveLength(3);
    expect(text.match(/Highest/g)).toHaveLength(3);
    for (const figure of ['Rs. 40.00', 'Rs. 48.00', 'Rs. 25.00', 'Rs. 30.00']) {
      expect(text).toContain(figure);
    }
    expect(text).toContain('20 units');
  });

  it('shows a single price once, per unit', async () => {
    const text = await show('admin', product([tier(4_800, 2_500)]));
    expect(text).toContain('Rs. 48.00');
    expect(text).toContain('per unit');
    expect(text).not.toContain('Lowest');
    expect(text).not.toContain('Highest');
  });

  it('keeps cost and profit from staff', async () => {
    const text = await show('staff', product([tier(4_800, 2_500)]));
    expect(text).toContain('Selling');
    expect(text).not.toContain('Cost');
    expect(text).not.toContain('Profit per unit');
  });

  it('shows the alert level when the item has one', async () => {
    const text = await show('admin', product([tier(4_800, 2_500)], 20, 8));
    expect(text).toContain('Min Threshold: 8');
    expect(text).not.toContain('No alert set');
  });

  it('says there is no alert, never "null", when the item has none', async () => {
    const text = await show('admin', product([tier(4_800, 2_500)], 20, null));
    expect(text).toContain('No alert set');
    expect(text).not.toContain('null');
    expect(text).not.toContain('Min Threshold');
  });

  it('shows the last delivery of an out-of-stock item, labelled as the last', async () => {
    const text = await show('admin', {
      ...product([], 0),
      lastDelivery: { sellingPriceCents: 4_999, unitCostCents: 2_200 },
    });
    for (const shown of ['Rs. 49.99', 'Rs. 22.00', 'Rs. 27.99']) expect(text).toContain(shown);
    for (const hint of ['Last price', 'Last cost', 'At last price']) expect(text).toContain(hint);
    expect(text).not.toContain('No stock');
  });

  it('shows a last delivery that sold below cost as a loss', async () => {
    const text = await show('admin', {
      ...product([], 0),
      lastDelivery: { sellingPriceCents: 2_000, unitCostCents: 2_500 },
    });
    expect(text).toMatch(/-\s?Rs\. 5\.00|Rs\. -5\.00/);
  });

  it('gives staff only the last price of an out-of-stock item', async () => {
    const text = await show('staff', {
      ...product([], 0),
      lastDelivery: { sellingPriceCents: 4_999 },
    });
    expect(text).toContain('Last price');
    expect(text).not.toContain('Last cost');
    expect(text).not.toContain('At last price');
  });

  it('says so when nothing is in stock', async () => {
    const text = await show('admin', product([], 0));
    expect(text).toContain('0 units');
    expect(text).toContain('No stock');
  });
});
