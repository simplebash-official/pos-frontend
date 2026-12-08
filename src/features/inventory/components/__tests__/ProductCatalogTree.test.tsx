/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MantineProvider } from '@mantine/core';
import { ProductCatalogTree } from '../ProductCatalogTree';
import type { Product } from '../../types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
}
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// A Staff response carries no cost, so reading it there would throw.
const product = (cost: number | undefined): Product =>
  ({
    id: 'p1',
    key: 'prod_a',
    sku: 'SKU-1',
    name: 'Item A',
    category: 'Cables',
    priceTiers: [],
    lastDelivery: { sellingPriceCents: 4999, unitCostCents: cost },
    stockQuantity: 0,
    minStockThreshold: null,
    isService: false,
  }) as unknown as Product;

describe('ProductCatalogTree cost column', () => {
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

  const headers = async (role: string, item: Product) => {
    const store = configureStore({
      reducer: {
        auth: () => ({ user: { id: 'u1', name: 'T', username: 't', role, permissions: [] } }),
      },
    });
    await act(async () => {
      root.render(
        <Provider store={store}>
          <MantineProvider>
            <ProductCatalogTree
              hierarchy={new Map([['cat', new Map([['sub', [item]]])]])}
              expandedCategories={['cat']}
              onExpandedCategoriesChange={() => {}}
              expandedSubcategories={{ 'cat::sub': true }}
              onToggleSubcategory={() => {}}
              selectedProductIds={[]}
              onSelectionChange={() => {}}
              onOpenProduct={() => {}}
              getCategory={() => undefined}
              iconMap={null}
              searchTerms={[]}
            />
          </MantineProvider>
        </Provider>
      );
    });
    return [...container.querySelectorAll('th')].map((th) => th.textContent);
  };

  it.each(['admin', 'manager'])('shows cost before selling price to a %s', async (role) => {
    const columns = await headers(role, product(2200));
    expect(columns.indexOf('Cost Price')).toBe(columns.indexOf('Selling Price') - 1);
    expect(container.textContent).toContain('Rs. 22.00 (last)');
  });

  it('shows no cost column to staff', async () => {
    const columns = await headers('staff', product(undefined));
    expect(columns).toContain('Selling Price');
    expect(columns).not.toContain('Cost Price');
  });
});
