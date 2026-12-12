/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import type { Category, PriceTier, Product } from '../../types';
import { ProductTable } from '../ProductTable';

installDrawerTestEnv();

const tier = (price: number, quantity: number): PriceTier => ({
  sellingPriceCents: price,
  quantity,
  // An Admin is sent what the shop paid.
  minUnitCostCents: price / 2,
  maxUnitCostCents: price / 2,
  oldestReceivedAt: '2026-10-01T00:00:00Z',
});

const product = (overrides: Partial<Product>): Product => ({
  id: 'p',
  key: 'prod',
  name: 'Item',
  sku: 'SKU',
  barcode: '12345678',
  category: 'Phones',
  categoryKey: 'cat_phones',
  subcategory: 'Cases',
  subcategoryKey: 'sub_cases',
  lastDelivery: null,
  priceTiers: [tier(100_000, 10)],
  stockQuantity: 10,
  minStockThreshold: 2,
  isSerialized: false,
  isService: false,
  servicePriceCents: null,
  warranty: { coverage: { kind: 'none' } },
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-05T00:00:00Z',
  ...overrides,
});

const PRODUCTS: Product[] = [
  product({ id: 'ok', key: 'prod_ok', sku: 'SKU-OK', name: 'Clear case' }),
  product({
    id: 'out',
    key: 'prod_out',
    sku: 'SKU-OUT',
    name: 'Flip case',
    stockQuantity: 0,
    priceTiers: [],
  }),
  product({
    id: 'low',
    key: 'prod_low',
    sku: 'SKU-LOW',
    name: 'Laptop sleeve',
    barcode: null,
    category: 'Laptops',
    categoryKey: 'cat_laptops',
    subcategory: 'Bags',
    subcategoryKey: 'sub_bags',
    stockQuantity: 1,
    priceTiers: [tier(300_000, 1)],
  }),
  product({
    id: 'svc',
    key: 'prod_svc',
    sku: 'SKU-SVC',
    name: 'Photocopy',
    isService: true,
    servicePriceCents: 2_000,
    stockQuantity: 0,
    minStockThreshold: null,
    priceTiers: [tier(2_000, 0)],
  }),
];

const CATEGORIES: Category[] = [
  {
    key: 'cat_phones',
    name: 'Phones',
    icon: 'device-mobile',
    color: 'blue',
    subcategories: [
      {
        key: 'sub_cases',
        categoryKey: 'cat_phones',
        name: 'Cases',
        createdAt: '',
        updatedAt: '',
      },
    ],
    createdAt: '',
    updatedAt: '',
  },
  {
    key: 'cat_laptops',
    name: 'Laptops',
    icon: 'device-laptop',
    color: 'grape',
    subcategories: [
      {
        key: 'sub_bags',
        categoryKey: 'cat_laptops',
        name: 'Bags',
        createdAt: '',
        updatedAt: '',
      },
    ],
    createdAt: '',
    updatedAt: '',
  },
];

const mutation = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };

vi.mock('../../hooks/useProducts', () => ({
  useAllProducts: () => ({ data: PRODUCTS, isLoading: false, isFetching: false }),
  useCreateProduct: () => mutation,
  useUpdateProduct: () => mutation,
  useDeleteProducts: () => mutation,
}));
vi.mock('../../hooks/useCategories', () => ({
  useCategories: () => ({ data: CATEGORIES, isSuccess: true }),
  useCategoryLookup: () => ({
    getCategory: (key: string) => CATEGORIES.find((category) => category.key === key),
  }),
  useCategoryIcons: () => null,
}));
vi.mock('../ItemDetailDrawer', () => ({ ItemDetailDrawer: () => null }));
vi.mock('@/features/labels', () => ({
  newRow: vi.fn(),
  offerLabelPrint: vi.fn(),
  LabelPrintModal: () => null,
}));

const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
};

const Harness = ({
  entry,
  children,
  permissions,
}: {
  entry: string;
  children: ReactNode;
  permissions: string[];
}) => {
  const [store] = useState(() =>
    configureStore({
      reducer: {
        auth: () => ({
          user: { id: 'u1', name: 'T', username: 't', role: 'admin', permissions },
          permissions,
        }),
      },
    })
  );
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
  );
  return (
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <MantineProvider>
          <LayoutTierProvider>
            <MemoryRouter initialEntries={[entry]}>
              {children}
              <LocationProbe />
            </MemoryRouter>
          </LayoutTierProvider>
        </MantineProvider>
      </QueryClientProvider>
    </Provider>
  );
};

const where = () => document.querySelector('[data-testid="location"]')?.textContent;
const tab = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('.filter-tab')].find((button) =>
    button.textContent?.startsWith(label)
  );
const rowNames = () =>
  [...document.querySelectorAll('tbody tr')].map(
    // The name cell's first line; the barcode sits under it.
    (row) => row.querySelectorAll('td')[2]?.querySelector('p')?.textContent
  );

describe('the Inventory screen', () => {
  let container: HTMLElement;
  let root: Root;

  beforeEach(() => {
    // The app shell's scrolling box, which the page's back-to-top button looks for.
    container = document.createElement('main');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (entry: string, permissions: string[] = []) => {
    await act(async () => {
      root.render(
        <Harness entry={entry} permissions={permissions}>
          <ProductTable />
        </Harness>
      );
    });
  };

  it('shows the Items and Bundles tabs only to people who manage bundles', async () => {
    await render('/inventory');
    expect(document.querySelector('[aria-label="Items and bundles"]')).toBeNull();
    await act(async () => root.unmount());
    root = createRoot(container);
    await render('/inventory', ['bundles:manage']);
    expect(document.querySelector('[aria-label="Items and bundles"]')?.textContent).toBe(
      'ItemsBundles'
    );
  });

  it('counts every stock tab and shows only out-of-stock items on that tab', async () => {
    await render('/inventory');
    expect(tab('All items')?.textContent).toBe('All items4');
    expect(tab('In stock')?.textContent).toBe('In stock1');
    expect(tab('Low')?.textContent).toBe('Low1');
    expect(tab('Out of stock')?.textContent).toBe('Out of stock1');

    await act(async () => tab('Out of stock')?.click());
    expect(where()).toBe('/inventory?status=out');
    expect(tab('Out of stock')?.getAttribute('aria-pressed')).toBe('true');
    await vi.waitFor(() => expect(rowNames()).toEqual(['Flip case']));
  });

  it('keeps both of two changes made before the screen redraws', async () => {
    await render('/inventory');
    const list = [...document.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find(
      (radio) => radio.value === 'list'
    );
    expect(list).toBeDefined();
    // One act: the router has not re-rendered between the two clicks.
    await act(async () => {
      tab('Low')?.click();
      list?.click();
    });
    expect(where()).toBe('/inventory?status=low&layout=list');
  });

  it('makes the tab counts follow the other filters', async () => {
    await render('/inventory?type=service');
    expect(tab('All items')?.textContent).toBe('All items1');
    expect(tab('In stock')?.textContent).toBe('In stock0');
  });

  it('shows a removable pill for a dropdown filter', async () => {
    await render('/inventory?check=noBarcode&layout=list');
    expect(rowNames()).toEqual(['Laptop sleeve']);
    const remove = document.querySelector<HTMLButtonElement>(
      '[aria-label="Remove filter No barcode"]'
    );
    expect(remove).not.toBeNull();
    await act(async () => remove?.click());
    expect(where()).toBe('/inventory?layout=list');
    expect(rowNames()).toHaveLength(4);
  });

  it('lists items of every category in one sorted table', async () => {
    await render('/inventory?layout=list&sort=stock');
    expect(document.querySelectorAll('table')).toHaveLength(1);
    expect(rowNames()).toEqual(['Flip case', 'Laptop sleeve', 'Clear case', 'Photocopy']);
    expect(document.body.textContent).toContain('Laptops › Bags');
    expect(document.body.textContent).toContain('Phones › Cases');
  });

  it('filters as the search is typed and puts it in the address after a pause', async () => {
    await render('/inventory?layout=list');
    const input = document.querySelector<HTMLInputElement>(
      'input[placeholder="Search by product name, SKU, or barcode..."]'
    );
    expect(input).not.toBeNull();
    await act(async () => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setValue?.call(input, 'sleeve');
      input?.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await vi.waitFor(() => expect(rowNames()).toEqual(['Laptop sleeve']));
    await vi.waitFor(() => expect(where()).toBe('/inventory?q=sleeve&layout=list'));
  });

  it('clears every filter but keeps the layout', async () => {
    await render('/inventory?status=low&type=stocked&layout=list');
    const clear = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === 'Clear all'
    );
    await act(async () => clear?.click());
    expect(where()).toBe('/inventory?layout=list');
  });

  it('drops values in the address it cannot read', async () => {
    await render('/inventory?status=foo&sort=stock');
    await vi.waitFor(() => expect(where()).toBe('/inventory?sort=stock'));
  });

  it('drops categories the shop no longer has', async () => {
    await render('/inventory?cat=cat_gone&cat=cat_phones');
    await vi.waitFor(() => expect(where()).toBe('/inventory?cat=cat_phones'));
    expect(document.body.textContent).toContain('Phones');
  });
});
