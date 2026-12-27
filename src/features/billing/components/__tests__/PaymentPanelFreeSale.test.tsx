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
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import authReducer from '@/store/slices/authSlice';
import cartReducer, {
  addItem,
  removeItem,
  setCustomer,
  setIsCredit,
  setPaymentMethod,
} from '@/store/slices/cartSlice';
import settingsReducer from '@/store/slices/settingsSlice';
import themeReducer from '@/store/slices/themeSlice';
import { PaymentPanel } from '../PaymentPanel';

installDrawerTestEnv();

vi.mock('@/features/customers/api/customerLedgerApi', () => ({
  fetchLedgerSummary: vi.fn(async () => ({
    balanceDueCents: 500,
    overdueCents: 0,
    unpaidBillCount: 1,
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

describe('PaymentPanel on a free sale', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof makeStore>;
  const onCompleteCheckout = vi.fn();

  beforeEach(async () => {
    onCompleteCheckout.mockReset();
    store = makeStore();
    store.dispatch(line('gift', 0));
    store.dispatch(setCustomer({ id: 'cus_1', name: 'Nimal', phone: '' }));
    store.dispatch(setIsCredit(true));
    store.dispatch(setPaymentMethod('card'));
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
    act(() => root.unmount());
    container.remove();
  });

  const text = () => document.body.textContent ?? '';
  const button = (label: string) =>
    Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(label)
    );

  it('asks for no payment and completes at once, whatever was chosen before', async () => {
    expect(text()).toContain('Free sale');
    expect(text()).toContain('No payment is needed.');
    // No credit choice, no card box, even though both were chosen before the cart became free.
    expect(text()).not.toContain('Credit Sale');
    expect(text()).not.toContain('Card');

    const complete = button('Complete Free Sale')!;
    expect(complete.disabled).toBe(false);
    await act(async () => complete.click());
    // One click: a customer who owes money does not turn this into a credit confirmation.
    expect(onCompleteCheckout).toHaveBeenCalledTimes(1);
  });

  it("brings back the cashier's choices once the sale costs something", async () => {
    await act(async () => {
      store.dispatch(line('cable', 1000));
    });
    expect(text()).not.toContain('Free sale');
    expect(text()).toContain('Credit Sale');
    expect(store.getState().cart.isCredit).toBe(true);
    expect(store.getState().cart.paymentMethod).toBe('card');

    await act(async () => {
      store.dispatch(removeItem('cable'));
    });
    expect(text()).toContain('Free sale');
  });
});
