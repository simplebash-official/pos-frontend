/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cartReducer, { addItem, setCustomer } from '@/store/slices/cartSlice';
import settingsReducer from '@/store/slices/settingsSlice';
import * as ledgerApi from '@/features/customers/api/customerLedgerApi';
import * as repairsApi from '@/features/repairs/api/repairsApi';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { CustomerStrip } from '../CustomerStrip';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('@/features/customers/api/customerLedgerApi', () => ({ fetchLedgerSummary: vi.fn() }));
vi.mock('@/features/repairs/api/repairsApi', () => ({ fetchRepairJob: vi.fn() }));
vi.mock('@/features/print-jobs/api/printJobsApi', () => ({ fetchPrintJob: vi.fn() }));
vi.mock('@/features/customers/api/customersApi', () => ({ fetchCustomerById: vi.fn() }));
// The drawer has its own tests; this one says whose it is.
vi.mock('@/features/customers/components/CustomerDetailDrawer', () => ({
  CustomerDetailDrawer: ({ customerKey }: { customerKey: string | null }) => (
    <output data-testid="drawer">{customerKey}</output>
  ),
}));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

const openPicker = vi.fn();

/** A bill action, plus one drawn in a portal the way its dialogs are. */
const actions = (
  <>
    <button type="button">bill action</button>
    {createPortal(<button type="button">dialog button</button>, document.body)}
  </>
);

describe('the customer strip with the bill actions inside it', () => {
  let container: HTMLDivElement;
  let root: Root;
  const makeStore = () =>
    configureStore({
      reducer: {
        cart: cartReducer,
        settings: settingsReducer,
        auth: () => ({
          user: { id: 'u1', name: 'T', username: 't', role: 'staff', permissions: [] },
        }),
      },
    });
  let store: ReturnType<typeof makeStore>;

  const settle = () =>
    act(async () => {
      for (let i = 0; i < 6; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
    });
  const render = async (billActions: ReactNode | null) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        <Provider store={store}>
          <QueryClientProvider client={client}>
            <MantineProvider env="test">
              <LayoutTierProvider>
                <CustomerStrip onOpenCustomerPicker={openPicker} billActions={billActions} />
              </LayoutTierProvider>
            </MantineProvider>
          </QueryClientProvider>
        </Provider>
      );
    });
    await settle();
  };
  const text = () => document.body.textContent ?? '';
  const button = (label: string) =>
    [...document.body.querySelectorAll('button')].find((b) => b.textContent === label);
  const click = async (element: Element) => {
    await act(async () => {
      element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
  };
  const walkInLabel = () =>
    [...container.querySelectorAll('p')].find((p) => p.textContent === 'Walk-in customer')!;

  beforeEach(() => {
    vi.resetAllMocks();
    window.matchMedia ??= ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as never;
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as never;
    vi.mocked(repairsApi.fetchRepairJob).mockResolvedValue({
      ticketNumber: 'REP-1',
      customerKey: 'cus_kamal',
      customerName: 'Kamal Silva',
      customerPhone: '0771234567',
    } as never);
    store = makeStore();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('opens the picker from the walk-in side only, never from the actions', async () => {
    await render(actions);
    await click(button('bill action')!);
    await click(button('dialog button')!);
    expect(openPicker).not.toHaveBeenCalled();

    await click(walkInLabel());
    expect(openPicker).toHaveBeenCalledTimes(1);
  });

  it('keeps the actions mounted while the customer side changes', async () => {
    await render(actions);
    const action = button('bill action');
    expect(action).toBeDefined();

    await act(async () => {
      store.dispatch(setCustomer({ id: 'cus_nimal', name: 'Nimal Perera' }));
    });
    expect(text()).toContain('Detach');
    expect(button('bill action')).toBe(action);

    await act(async () => {
      store.dispatch(
        addItem({
          id: 'line-1',
          productId: 'rep_1',
          name: 'REP-1: Galaxy A15 repair',
          unitPriceCents: 850_000,
          quantity: 1,
          discount: null,
          sourceType: 'repair',
          sourceTicketNumber: 'REP-1',
        })
      );
    });
    await settle();
    expect(text()).toContain('Choose who to bill');
    expect(button('bill action')).toBe(action);
  });

  it('draws no actions area when the screen keeps them elsewhere', async () => {
    await render(null);
    expect(container.querySelector('[data-testid="bill-actions"]')).toBeNull();
  });

  const attachNimal = () =>
    act(async () => {
      store.dispatch(setCustomer({ id: 'cus_nimal', name: 'Nimal Perera', phone: '0771234567' }));
    });

  it('says what the customer owes, from their ledger', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockResolvedValue({
      balanceDueCents: 600_000,
      overdueCents: 0,
      unpaidBillCount: 2,
    });
    await render(null);
    await attachNimal();
    await settle();
    expect(text()).toContain('077 123 4567');
    expect(ledgerApi.fetchLedgerSummary).toHaveBeenCalledWith('cus_nimal');
    expect(text()).toMatch(/Owes Rs\.\s?6,000\.00/);
  });

  it('claims nothing about a balance that could not be read', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockRejectedValue(new Error('down'));
    await render(null);
    await attachNimal();
    await settle();
    expect(text()).toContain('Nimal Perera');
    expect(text()).not.toContain('Owes');
  });

  it('opens the customer over the bill', async () => {
    await render(null);
    await attachNimal();
    await click(container.querySelector('[aria-label="View customer: Nimal Perera"]')!);
    await settle();
    await act(async () => {
      await vi.waitFor(() =>
        expect(document.body.querySelector('[data-testid="drawer"]')?.textContent).toBe('cus_nimal')
      );
    });
    expect(openPicker).not.toHaveBeenCalled();
  });
});
