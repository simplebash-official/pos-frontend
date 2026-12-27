/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MantineProvider } from '@mantine/core';
import { STORAGE_KEYS } from '@/constants/storage';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import authReducer from '@/store/slices/authSlice';
import cartReducer, {
  addItem,
  completeSaleSuccess,
  parkCart,
  restoreCart,
  setCreditDepositCents,
  setCustomer,
  setDiscount,
  setIsCredit,
  setPaymentMethod,
  setSplitPayments,
} from '@/store/slices/cartSlice';
import settingsReducer from '@/store/slices/settingsSlice';
import themeReducer from '@/store/slices/themeSlice';
import type { Invoice } from '../../types';
import { PaymentPanel } from '../PaymentPanel';

installDrawerTestEnv();

vi.mock('@/features/customers/api/customerLedgerApi', () => ({
  fetchLedgerSummary: vi.fn(async () => ({
    balanceDueCents: 0,
    overdueCents: 0,
    unpaidBillCount: 0,
  })),
  fetchLedgerBills: vi.fn(),
}));
vi.mock('@/api/deviceId', () => ({ getDeviceId: () => 'counter-1' }));
vi.mock('../../hooks/useRegisterSession', () => ({
  useCurrentSession: () => ({ session: { key: 'ses_1', status: 'open' }, isLoading: false }),
}));
vi.mock('../sessions/OpenSessionModal', () => ({ OpenSessionModal: () => null }));
vi.mock('../../hooks/useInvoiceBalance', () => ({
  useInvoiceBalance: () => ({ data: undefined, isCurrent: true, error: null }),
}));
vi.mock('@/features/warranties/components/WarrantySummarySection', () => ({
  WarrantySummarySection: () => null,
}));

const line = (id: string, unitPriceCents: number) =>
  addItem({
    id,
    productId: id,
    name: id,
    unitPriceCents,
    quantity: 1,
    discount: null,
    sourceType: 'retail',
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

describe('PaymentPanel amounts and dates', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof makeStore>;
  const onCompleteCheckout = vi.fn();

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 23, 2, 30) });
    onCompleteCheckout.mockReset();
    store = makeStore();
    store.dispatch(line('cable', 125_050));
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <Provider store={store}>
          <QueryClientProvider client={new QueryClient()}>
            <MantineProvider>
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
    vi.useRealTimers();
    act(() => root.unmount());
    container.remove();
  });

  const text = () => document.body.textContent ?? '';
  const button = (label: string) =>
    Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label)
    );

  it('shows and stores the cents of a split payment', async () => {
    await act(async () => {
      store.dispatch(setPaymentMethod('split'));
      store.dispatch(
        setSplitPayments([
          { id: 'a', method: 'cash', amountCents: 100_050 },
          { id: 'b', method: 'cash', amountCents: 25_000 },
        ])
      );
    });
    const amounts = () => [
      ...document.body.querySelectorAll<HTMLInputElement>('input[placeholder="Amount"]'),
    ];
    expect(amounts().map((box) => box.value)).toEqual(['1000.50', '250']);
    expect(button('Complete')!.disabled).toBe(false);

    await act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      set.call(amounts()[1], '19.99');
      amounts()[1].dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(store.getState().cart.splitPayments[1].amountCents).toBe(1_999);
    expect(button('Complete')!.disabled).toBe(true);
    expect(text()).toContain('The split payments must add up to the total.');
  });

  it('asks for a due date only when part of a credit sale is paid now', async () => {
    await act(async () => {
      store.dispatch(setCustomer({ id: 'cus_1', name: 'Nimal', phone: '' }));
      store.dispatch(setIsCredit(true));
    });
    expect(button('Issue on Credit')!.disabled).toBe(false);

    await act(async () => {
      store.dispatch(setCreditDepositCents(50_000));
    });
    expect(button('On account')!.disabled).toBe(true);
    expect(text()).toContain('Choose a due date for the rest');

    // Half past two at night in Colombo is still yesterday in UTC.
    await act(async () => button('Set 30-day default')!.click());
    expect(store.getState().cart.dueDate).toBe('2027-01-22');
    expect(button('On account')!.disabled).toBe(false);
  });

  const values = () =>
    [
      ...document.body.querySelectorAll<HTMLInputElement>(
        'input:not([type="radio"]):not([type="checkbox"])'
      ),
    ].map((box) => box.value);
  const exactCash = () => act(async () => button('Exact')!.click());

  it('starts empty for the next customer, and Exact cash still works for the same total', async () => {
    await act(async () => {
      store.dispatch(setDiscount({ type: 'percentage', value: 10 }));
    });
    await exactCash();
    expect(values()).toContain('10');
    expect(store.getState().cart.tenderedAmountCents).toBe(112_545);

    await act(async () => {
      store.dispatch(
        completeSaleSuccess({ invoice: { items: [] } as unknown as Invoice, changeDueCents: 0 })
      );
    });
    await act(async () => {
      store.dispatch(line('next', 112_545));
    });
    expect(store.getState().cart).toMatchObject({ tenderedAmountCents: 0, discountType: null });
    expect(values().filter((value) => value !== '')).toEqual([]);

    await exactCash();
    expect(store.getState().cart.tenderedAmountCents).toBe(112_545);
  });

  it('keeps and shows the discount of a sale taken back from hold', async () => {
    await act(async () => {
      store.dispatch(setDiscount({ type: 'percentage', value: 10 }));
      store.dispatch(parkCart());
    });
    await act(async () => {
      store.dispatch(restoreCart(store.getState().cart.heldCarts[0].id));
    });
    expect(store.getState().cart).toMatchObject({ discountType: 'percentage', discountValue: 10 });
    expect(values()).toContain('10');
  });

  it('shows a discount changed in the discount window and does not write the old one back', async () => {
    await act(async () => {
      store.dispatch(setDiscount({ type: 'percentage', value: 10 }));
    });
    await act(async () => {
      store.dispatch(setDiscount({ type: 'fixed', value: 25_050 }));
    });
    expect(values()).toContain('250.50');
    expect(store.getState().cart).toMatchObject({ discountType: 'fixed', discountValue: 25_050 });
  });

  it("keeps the cashier's saved print choice when a customer is added", async () => {
    localStorage.setItem(STORAGE_KEYS.PRINT_SELECTION_PAY_NOW, 'none');
    await act(async () => void store.dispatch(setCustomer({ id: 'cust_1', name: 'Nimal' })));
    const forAccounts = store.getState().settings.printSettings.defaultDocumentForAccountCustomer;
    expect(store.getState().cart.documentSelection).toBe(forAccounts);
    expect(localStorage.getItem(STORAGE_KEYS.PRINT_SELECTION_PAY_NOW)).toBe('none');
  });
});
