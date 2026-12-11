/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cartReducer, { addItem, type CartItem } from '@/store/slices/cartSlice';
import { STORAGE_KEYS } from '@/constants/storage';
import { formatMoney } from '@/shared/lib/money';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { CounterCartTable } from '../CounterCartTable';

installDrawerTestEnv();

// Who a job belongs to is not what this table is about.
vi.mock('../../../hooks/useBillTo', () => ({
  useBillTo: () => ({ ownerOfLine: () => undefined, stateOf: () => 'same' }),
}));
vi.mock('@/shared/hooks/usePermissions', () => ({
  useHasPermission: () => false,
  useIsAdmin: () => false,
}));

const retail = (over: Partial<CartItem>): Omit<CartItem, 'id'> & { id: string } =>
  ({
    id: 'line-retail',
    productId: 'p1',
    productKey: 'prod_1',
    name: 'Spare screen',
    sku: 'SCR-1',
    unitPriceCents: 65_000,
    quantity: 2,
    stockQuantity: 5,
    discount: null,
    sourceType: 'retail',
    ...over,
  }) as CartItem;

describe('the Counter bill table', () => {
  let container: HTMLDivElement;
  let root: Root;
  const makeStore = () =>
    configureStore({ reducer: { cart: cartReducer, auth: () => ({ user: null }) } });
  let store: ReturnType<typeof makeStore>;

  const render = async (lines: CartItem[]) => {
    store = makeStore();
    lines.forEach((line) => store.dispatch(addItem(line)));
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <Provider store={store}>
          <QueryClientProvider client={new QueryClient()}>
            <MantineProvider>
              <LayoutTierProvider>
                <CounterCartTable />
              </LayoutTierProvider>
            </MantineProvider>
          </QueryClientProvider>
        </Provider>
      );
    });
  };
  const rows = () =>
    Array.from(container.querySelectorAll('[role="row"]')).filter(
      (row) => row.querySelector('[role="cell"]') !== null
    );

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('says how to start when the bill is empty', async () => {
    await render([]);
    expect(container.textContent).toContain('Scan an item, or press F4 for jobs ready to bill.');
    expect(rows()).toHaveLength(0);
    expect(container.querySelector('[aria-label="Pet the helper"]')).not.toBeNull();
  });

  it('keeps the helper away when it was hidden on the dashboard', async () => {
    localStorage.setItem(STORAGE_KEYS.DASHBOARD_HELPER_HIDDEN, 'true');
    await render([]);
    expect(container.querySelector('[aria-label="Pet the helper"]')).toBeNull();
    localStorage.removeItem(STORAGE_KEYS.DASHBOARD_HELPER_HIDDEN);
  });

  it('shows the newest line on top, numbered in the order added', async () => {
    await render([
      retail({ id: 'a', productId: 'p1', name: 'First', sku: 'A-1' }),
      retail({ id: 'b', productId: 'p2', name: 'Second', sku: 'B-1' }),
    ]);
    const [top, bottom] = rows();
    expect(top.textContent).toContain('Second');
    expect(top.querySelector('[role="cell"]')!.textContent).toBe('2');
    expect(bottom.querySelector('[role="cell"]')!.textContent).toBe('1');
    expect(top.querySelector('[data-cart-newest-qty="true"]')).not.toBeNull();
    expect(bottom.querySelector('[data-cart-newest-qty="true"]')).toBeNull();
  });

  it('shows the server’s line total, discount and subtotal', async () => {
    await render([retail({ discount: { type: 'percentage', value: 10 } })]);
    const row = rows()[0];
    expect(row.textContent).toContain(formatMoney(130_000));
    expect(row.textContent).toContain(`-${formatMoney(13_000)}`);
    expect(row.textContent).toContain(formatMoney(117_000));
    expect(container.textContent).toContain(`Subtotal ${formatMoney(117_000)}`);
  });

  it('warns about a line with more than the shop has', async () => {
    await render([retail({ quantity: 3, stockQuantity: 1 })]);
    expect(rows()[0].querySelector('[aria-label="Out of Stock"]')).not.toBeNull();
  });

  it('locks a repair at one and asks about handing it over', async () => {
    await render([
      retail({
        id: 'rep',
        productId: 'rep-1',
        name: 'REP-000004',
        sku: 'REP-000004',
        quantity: 1,
        stockQuantity: undefined,
        unitPriceCents: 850_000,
        sourceType: 'repair',
        sourceTicketNumber: 'REP-000004',
      }),
    ]);
    const row = rows()[0];
    expect(row.textContent).toContain('1 (Locked)');
    expect(row.querySelector('[data-cart-newest-qty]')).toBeNull();
    expect(row.textContent).toContain('Hand over');
  });

  it('removes a line', async () => {
    await render([retail({})]);
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[aria-label="Remove line"]')!.click();
    });
    expect(store.getState().cart.items).toEqual([]);
  });
});
