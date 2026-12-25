/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cartReducer from '@/store/slices/cartSlice';
import * as repairsApi from '@/features/repairs/api/repairsApi';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { CounterScanBar } from '../CounterScanBar';

installDrawerTestEnv();

vi.mock('@/features/repairs/api/repairsApi', () => ({ fetchRepairs: vi.fn() }));
vi.mock('@/features/print-jobs/api/printJobsApi', () => ({
  fetchPrintJobs: vi.fn(async () => []),
}));
vi.mock('@/features/inventory/api/productsApi', () => ({
  fetchProductByBarcode: vi.fn(() =>
    Promise.reject({ statusCode: 404, message: 'no such barcode' })
  ),
  fetchSerialByNumber: vi.fn(() => Promise.reject({ statusCode: 404, message: 'no such serial' })),
}));
vi.mock('@/features/inventory/hooks/useProducts', () => {
  const product = (id: string, name: string, sku: string) => ({
    id,
    key: id,
    name,
    sku,
    category: 'Parts',
    categoryKey: 'cat_parts',
    stockQuantity: 5,
    minStockThreshold: null,
    priceTiers: [{ sellingPriceCents: 1000, quantity: 5 }],
    isSerialized: false,
  });
  const data = [
    product('prod_1', 'Spare screen', 'SCR-1'),
    product('prod_2', 'Spare battery', 'BAT-1'),
    product('prod_3', 'USB cable', 'USB-1'),
    { ...product('prod_4', 'Lamp bulb', 'LMP-1'), stockQuantity: 0 },
    { ...product('prod_5', 'Lamp fitting', 'LMP-2'), stockQuantity: 0, isService: true },
    product('prod_6', 'Lamp shade', 'LMP-3'),
    {
      ...product('prod_7', 'Twin cable', 'TWN-1'),
      priceTiers: [
        { sellingPriceCents: 1000, quantity: 3 },
        { sellingPriceCents: 1200, quantity: 2 },
      ],
    },
  ];
  return {
    useAllProducts: () => ({ data, isLoading: false }),
    useProductBatches: () => ({ data: [], isLoading: false }),
  };
});
vi.mock('@/features/inventory/hooks/useCategories', () => {
  const data: never[] = [];
  return {
    useCategories: () => ({ data, isLoading: false }),
    useCategoryLookup: () => ({ getCategory: () => undefined }),
    useCategoryIcons: () => null,
  };
});
const permissions = vi.hoisted(() => ({ allowed: false }));
vi.mock('../../QuickAddItemModal', () => ({
  QuickAddItemModal: () => <div role="dialog">quick add window</div>,
}));
vi.mock('@/features/bundles', () => ({
  BundlePickerModal: () => <div role="dialog">bundle window</div>,
}));
vi.mock('@/shared/hooks/usePermissions', () => ({
  useHasPermission: () => permissions.allowed,
  useIsAdmin: () => false,
}));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

const fetchRepairs = vi.mocked(repairsApi.fetchRepairs);

describe('the Counter scan bar', () => {
  let container: HTMLDivElement;
  let root: Root;
  const makeStore = () =>
    configureStore({ reducer: { cart: cartReducer, auth: () => ({ user: null }) } });
  let store: ReturnType<typeof makeStore>;
  const nudge = vi.fn();
  const openJobs = vi.fn();

  const settle = () =>
    act(async () => {
      for (let i = 0; i < 6; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
    });
  const input = () => container.querySelector<HTMLInputElement>('input[data-barcode-scanner]')!;
  const type = async (text: string) => {
    await act(async () => {
      input().focus();
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setValue.call(input(), text);
      input().dispatchEvent(new Event('input', { bubbles: true }));
    });
    await settle();
  };
  const press = (key: string) =>
    act(async () => {
      input().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    });
  const enter = async () => {
    await act(async () => {
      input().form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await settle();
  };
  const options = () => Array.from(document.querySelectorAll('[role="option"]'));
  const billed = () => store.getState().cart.items.map((item) => item.sku);

  beforeEach(async () => {
    vi.clearAllMocks();
    permissions.allowed = false;
    fetchRepairs.mockImplementation(
      async (params) =>
        (params?.search === 'rep-000004'
          ? [
              {
                id: 'rep-000004',
                ticketNumber: 'REP-000004',
                customerName: 'Kamal Silva',
                customerPhone: '0771234567',
                deviceModel: 'Galaxy A15',
                issueDescription: 'Screen',
                status: 'ready',
                kind: { kind: 'standard' },
                items: [{ key: 'item_1', description: 'Work', quantity: 1 }],
                priceCents: 850_000,
                costCents: 0,
              },
            ]
          : []) as never
    );
    store = makeStore();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        <Provider store={store}>
          <QueryClientProvider client={client}>
            <MantineProvider>
              <LayoutTierProvider>
                <CounterScanBar onNudgeNewestQty={nudge} onOpenJobs={openJobs} />
              </LayoutTierProvider>
            </MantineProvider>
          </QueryClientProvider>
        </Provider>
      );
    });
    await settle();
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('opens the jobs window from its button, for screens without F4', async () => {
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-log-id="billing.jobs-open"]')!.click();
    });
    expect(openJobs).toHaveBeenCalledOnce();
  });

  it('is the scanner field and a combobox', () => {
    expect(input().getAttribute('role')).toBe('combobox');
    expect(input().getAttribute('aria-expanded')).toBe('false');
  });

  it('lists matches with nothing highlighted until ↓ is pressed', async () => {
    await type('spare');
    expect(input().getAttribute('aria-expanded')).toBe('true');
    expect(options().map((o) => o.textContent)).toEqual([
      expect.stringContaining('Spare screen'),
      expect.stringContaining('Spare battery'),
    ]);
    expect(options().some((o) => o.getAttribute('aria-selected') === 'true')).toBe(false);
  });

  it('marks only an out-of-stock match, never a service', async () => {
    await type('lamp');
    const marked = options().filter((o) => o.hasAttribute('data-out-of-stock'));
    expect(options()).toHaveLength(3);
    expect(marked.map((o) => o.textContent)).toEqual([expect.stringContaining('Lamp bulb')]);
  });

  it.each([
    ['billing.quick-add-open', 'quick add window'],
    ['billing.bundles-open', 'bundle window'],
  ])('opens a window from the %s button', async (logId, text) => {
    permissions.allowed = true;
    await type('spare'); // re-renders with the permission
    await act(async () => {
      container.querySelector<HTMLButtonElement>(`[data-log-id="${logId}"]`)!.click();
    });
    await settle();
    expect(document.body.textContent).toContain(text);
  });

  it('asks which price when an item has two', async () => {
    await type('TWN-1');
    await enter();
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(billed()).toEqual([]);
  });

  it('never adds a fuzzy match on a plain Enter', async () => {
    await type('spare');
    await enter();
    expect(billed()).toEqual([]);
    expect(container.textContent).toContain('No product found for "spare".');
  });

  it('adds the highlighted match with ↓ and Enter, then clears', async () => {
    await type('spare');
    await press('ArrowDown');
    await press('ArrowDown');
    expect(input().getAttribute('aria-activedescendant')).toBe('counter-scan-option-1');
    await enter();
    expect(billed()).toEqual(['BAT-1']);
    expect(input().value).toBe('');
  });

  it('↑ from the first match takes the highlight off', async () => {
    await type('spare');
    await press('ArrowDown');
    await press('ArrowUp');
    expect(input().getAttribute('aria-activedescendant')).toBeNull();
  });

  it('adds an exact SKU on Enter', async () => {
    await type('USB-1');
    await enter();
    expect(billed()).toEqual(['USB-1']);
  });

  it('bills a scanned repair ticket', async () => {
    await type('REP-000004');
    await enter();
    expect(billed()).toEqual(['REP-000004']);
  });

  it('clears on Escape', async () => {
    await type('spare');
    await press('Escape');
    expect(input().value).toBe('');
  });

  it('↑ / ↓ on an empty box change the newest line’s quantity', async () => {
    await act(async () => input().focus());
    await press('ArrowUp');
    await press('ArrowDown');
    expect(nudge.mock.calls).toEqual([[1], [-1]]);
  });
});
