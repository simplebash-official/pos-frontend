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
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { formatDateTime } from '@/shared/lib/date';
import * as ledgerApi from '@/features/customers/api/customerLedgerApi';
import type { LedgerBill } from '@/features/customers/types';
import authReducer from '@/store/slices/authSlice';
import cartReducer, {
  addItem,
  parkCart,
  restoreCart,
  setCustomer,
  setIsCredit,
} from '@/store/slices/cartSlice';
import settingsReducer from '@/store/slices/settingsSlice';
import themeReducer from '@/store/slices/themeSlice';
import { PaymentPanel } from '../PaymentPanel';

installDrawerTestEnv();

vi.mock('@/features/customers/api/customerLedgerApi', () => ({
  fetchLedgerSummary: vi.fn(),
  fetchLedgerBills: vi.fn(),
}));
vi.mock('@/features/customers/components/CustomerDetailDrawer', () => ({
  CustomerDetailDrawer: ({ customerKey }: { customerKey: string | null }) => (
    <output data-testid="drawer">{customerKey}</output>
  ),
}));
vi.mock('@/api/deviceId', () => ({ getDeviceId: () => 'counter-1' }));
vi.mock('../../hooks/useRegisterSession', () => ({
  useCurrentSession: () => ({ session: { key: 'ses_1', status: 'open' }, isLoading: false }),
}));
vi.mock('../sessions/OpenSessionModal', () => ({ OpenSessionModal: () => null }));

const FIRST_AT = '2026-12-12T05:12:00Z';
const bill = (over: Partial<LedgerBill>): LedgerBill =>
  ({
    invoiceKey: 'inv_1',
    invoiceNumber: 'INV-000121',
    createdAt: FIRST_AT,
    status: 'partially_paid',
    isCredit: true,
    isOverdue: false,
    itemNames: [],
    totalCents: 800_000,
    paidCents: 450_000,
    returnedCents: 0,
    balanceDueCents: 350_000,
    ...over,
  }) as LedgerBill;

const owes = (balanceDueCents: number, unpaidBillCount: number, overdueCents = 0) => ({
  balanceDueCents,
  overdueCents,
  unpaidBillCount,
});

const makeStore = () =>
  configureStore({
    reducer: {
      auth: authReducer,
      cart: cartReducer,
      settings: settingsReducer,
      theme: themeReducer,
    },
  });

describe('unpaid bills in the payment panel', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof makeStore>;
  const onCompleteCheckout = vi.fn();

  const settle = () =>
    act(async () => {
      for (let i = 0; i < 8; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
    });
  const attach = async (id: string, name = 'Nimal') => {
    await act(async () => {
      store.dispatch(setCustomer({ id, name }));
    });
    await settle();
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    store = makeStore();
    store.dispatch(
      addItem({
        id: 'cable',
        productId: 'cable',
        name: 'Cable',
        unitPriceCents: 100_000,
        quantity: 1,
        discount: null,
        sourceType: 'retail',
      })
    );
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <Provider store={store}>
          <QueryClientProvider
            client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
          >
            <MantineProvider env="test">
              <LayoutTierProvider>
                <PaymentPanel
                  isProcessing={false}
                  onCompleteCheckout={onCompleteCheckout}
                  onOpenDocumentPreview={vi.fn()}
                />
              </LayoutTierProvider>
            </MantineProvider>
          </QueryClientProvider>
        </Provider>
      );
    });
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const text = () => document.body.textContent ?? '';
  const line = () =>
    document.body.querySelector<HTMLButtonElement>('[data-log-id="billing.unpaid-bills"]');
  const click = async (element: Element) => {
    await act(async () => {
      element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await settle();
  };
  const button = (label: string) =>
    [...document.body.querySelectorAll('button')].find((b) => b.textContent?.includes(label));

  it('says nothing for a walk-in', () => {
    expect(ledgerApi.fetchLedgerSummary).not.toHaveBeenCalled();
    expect(text()).not.toContain('unpaid');
  });

  it('keeps a place while it checks', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockReturnValue(new Promise(() => undefined));
    await attach('cus_1');
    expect(document.body.querySelector('[aria-label="Checking unpaid bills…"]')).not.toBeNull();
    expect(line()).toBeNull();
  });

  it('says so when every bill is paid', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockResolvedValue(owes(0, 0));
    await attach('cus_1');
    expect(text()).toContain('No unpaid bills');
    expect(line()).toBeNull();
  });

  it('shows the amount and how many bills, and leaves this sale’s total alone', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockResolvedValue(owes(550_000, 2, 350_000));
    await attach('cus_1');
    expect(line()?.textContent).toMatch(/5,500\.00/);
    expect(line()?.textContent).toContain('2 bills');
    expect(line()?.textContent).toMatch(/3,500\.00 overdue/);
    expect(line()?.className).not.toContain('billing-pay-optional');
    expect(text()).toMatch(/TOTAL DUE\s?Rs\.\s?1,000\.00/);
    expect(ledgerApi.fetchLedgerBills).not.toHaveBeenCalled();
  });

  it('lists each bill with its date, time, total, paid, returned and balance', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockResolvedValue(owes(550_000, 2, 350_000));
    vi.mocked(ledgerApi.fetchLedgerBills).mockResolvedValue({
      items: [
        bill({ isOverdue: true }),
        bill({
          invoiceKey: 'inv_2',
          invoiceNumber: 'INV-000134',
          totalCents: 260_000,
          paidCents: 0,
          returnedCents: 60_000,
          balanceDueCents: 200_000,
        }),
      ],
      total: 2,
      page: 1,
      limit: 20,
    } as never);
    await attach('cus_1');
    await click(line()!);
    const list = document.body.querySelector('[role="dialog"]')!.textContent!;
    for (const part of [
      '#INV-000121',
      formatDateTime(FIRST_AT),
      '8,000.00',
      '4,500.00',
      '3,500.00',
      'Overdue',
      '#INV-000134',
      '2,600.00',
      '2,000.00',
    ]) {
      expect(list).toContain(part);
    }
    expect(list.match(/Returned/g)).toHaveLength(1);

    await click(button('View customer')!);
    await act(async () => {
      await vi.waitFor(() =>
        expect(document.body.querySelector('[data-testid="drawer"]')?.textContent).toBe('cus_1')
      );
    });
    expect(line()?.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes on Escape without the billing screen hearing it', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockResolvedValue(owes(350_000, 1));
    vi.mocked(ledgerApi.fetchLedgerBills).mockResolvedValue({
      items: [bill({})],
      total: 1,
      page: 1,
      limit: 20,
    } as never);
    const heard = vi.fn();
    window.addEventListener('keydown', heard);
    await attach('cus_1');
    await click(line()!);
    await act(async () => {
      button('View customer')!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
      );
    });
    await settle();
    window.removeEventListener('keydown', heard);
    expect(line()?.getAttribute('aria-expanded')).toBe('false');
    expect(heard).not.toHaveBeenCalled();
  });

  it('says it could not check, never that nothing is owed, and tries again', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockRejectedValueOnce(new Error('down'));
    await attach('cus_1');
    expect(text()).toContain('Could not check unpaid bills');
    expect(text()).not.toContain('No unpaid bills');
    vi.mocked(ledgerApi.fetchLedgerSummary).mockResolvedValue(owes(350_000, 1));
    await click(button('Retry')!);
    expect(line()?.textContent).toContain('1 bill');
  });

  it('follows the customer when another is chosen', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockImplementation(async (key) =>
      key === 'cus_1' ? owes(350_000, 1) : owes(0, 0)
    );
    await attach('cus_1');
    expect(line()).not.toBeNull();
    await attach('cus_2', 'Saman');
    expect(line()).toBeNull();
    expect(text()).toContain('No unpaid bills');
  });

  it('reads what is owed again when a held sale is opened', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockResolvedValue(owes(350_000, 1));
    await attach('cus_1');
    await act(async () => {
      store.dispatch(parkCart());
    });
    await settle();
    // Paid at the other counter meanwhile.
    vi.mocked(ledgerApi.fetchLedgerSummary).mockResolvedValue(owes(0, 0));
    await act(async () => {
      store.dispatch(restoreCart(store.getState().cart.heldCarts[0].id));
    });
    await settle();
    expect(text()).toContain('No unpaid bills');
  });

  it('asks twice before more credit, and names the new balance only when it is known', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockResolvedValue(owes(350_000, 1));
    await attach('cus_1');
    await act(async () => {
      store.dispatch(setIsCredit(true));
    });
    await settle();
    expect(text()).toContain('RESULTING NEW BALANCE');
    await click(button('Issue on Credit')!);
    expect(onCompleteCheckout).not.toHaveBeenCalled();
    expect(button('New Bal')?.textContent).toMatch(/4,500\.00/);
    await click(button('New Bal')!);
    expect(onCompleteCheckout).toHaveBeenCalledTimes(1);
  });

  it('still sells on credit, after a second click, when the balance cannot be read', async () => {
    vi.mocked(ledgerApi.fetchLedgerSummary).mockRejectedValue(new Error('down'));
    await attach('cus_1');
    await act(async () => {
      store.dispatch(setIsCredit(true));
    });
    await settle();
    expect(text()).not.toContain('RESULTING NEW BALANCE');
    await click(button('Issue on Credit')!);
    expect(onCompleteCheckout).not.toHaveBeenCalled();
    expect(text()).toContain('Unpaid bills could not be checked.');
    await click(button('Confirm credit sale')!);
    expect(onCompleteCheckout).toHaveBeenCalledTimes(1);
  });
});
