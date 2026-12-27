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
import { notifications } from '@mantine/notifications';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import cartReducer, {
  addItem,
  completeSaleSuccess,
  setCustomer,
  setIsCredit,
  setPaymentMethod,
  setSplitPayments,
  setTenderedAmountCents,
} from '@/store/slices/cartSlice';
import settingsReducer from '@/store/slices/settingsSlice';
import themeReducer from '@/store/slices/themeSlice';
import type { Invoice } from '../../types';
import { BillingCounter } from '../BillingCounter';

installDrawerTestEnv();

const completeSale = vi.fn();
const setHeldDrawerOpen = vi.fn();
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
vi.mock('../../hooks/useInvoices', () => ({
  useCompleteSale: () => ({ mutateAsync: completeSale }),
}));
vi.mock('@/features/inventory/hooks/useProducts', () => ({ useAllProducts: () => ({ data: [] }) }));
vi.mock('../sessions/OpenSessionModal', () => ({ OpenSessionModal: () => null }));
vi.mock('@/features/customers/components/CustomerPickerModal', () => ({
  CustomerPickerModal: () => null,
}));
// A phone or tablet off the payment pane: the regions are there, the payment panel is not.
vi.mock('../BillingRegions', () => ({
  BillingRegions: (props: { activePane: string; onCompleteCheckout: () => void }) => (
    <>
      <button data-testid="pane" onClick={props.onCompleteCheckout}>
        {props.activePane}
      </button>
      <input data-barcode-scanner />
    </>
  ),
}));

const makeStore = () =>
  configureStore({
    reducer: {
      auth: () => ({
        user: {
          id: 'u1',
          name: 'Nimali',
          username: 'nimali',
          role: 'admin',
          permissions: [],
          preferences: { billingLayout: 'classic' },
        },
      }),
      cart: cartReducer,
      settings: settingsReducer,
      theme: themeReducer,
    },
  });

describe('completing a sale when the payment panel is not on screen', () => {
  let container: HTMLDivElement;
  let root: Root;
  let store: ReturnType<typeof makeStore>;

  beforeEach(async () => {
    completeSale.mockReset().mockRejectedValue({ message: 'stop here', statusCode: 400 });
    store = makeStore();
    store.dispatch(
      addItem({
        id: 'cable',
        productId: 'p1',
        productKey: 'prod_1',
        name: 'Cable',
        unitPriceCents: 125_050,
        quantity: 1,
        discount: null,
        sourceType: 'retail',
        stockQuantity: 5,
      })
    );
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <Provider store={store}>
          <QueryClientProvider client={new QueryClient()}>
            <MantineProvider>
              <MemoryRouter>
                <LayoutTierProvider>
                  <Routes>
                    <Route element={<Outlet context={{ setHeldDrawerOpen }} />}>
                      <Route path="/" element={<BillingCounter />} />
                    </Route>
                  </Routes>
                </LayoutTierProvider>
              </MemoryRouter>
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

  const pane = () => document.body.querySelector<HTMLButtonElement>('[data-testid="pane"]')!;
  const complete = () => act(async () => pane().click());

  it('opens the payment view on F2 instead of paying unseen', async () => {
    store.dispatch(setTenderedAmountCents(200_000));
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true }));
    });
    expect(completeSale).not.toHaveBeenCalled();
    expect(pane().textContent).toBe('pay');
  });

  it('sends no sale while the cash does not cover it, whoever asks', async () => {
    await complete();
    expect(completeSale).not.toHaveBeenCalled();

    await act(async () => {
      store.dispatch(setTenderedAmountCents(125_050));
    });
    await complete();
    expect(completeSale).toHaveBeenCalledTimes(1);
    expect(completeSale.mock.calls[0][0].payment.amountReceivedCents).toBe(125_050);
  });

  it('sends no due date for a credit sale left open-ended', async () => {
    await act(async () => {
      store.dispatch(setCustomer({ id: 'cus_1', name: 'Nimal', phone: '' }));
      store.dispatch(setIsCredit(true));
    });
    await complete();
    expect(completeSale).toHaveBeenCalledTimes(1);
    expect(completeSale.mock.calls[0][0].payment.isCredit).toBe(true);
    expect(completeSale.mock.calls[0][0].payment.dueDate).toBeUndefined();
  });

  it('forgets a chosen split when the sale goes on credit', async () => {
    await act(async () => {
      store.dispatch(setPaymentMethod('split'));
      store.dispatch(setSplitPayments([{ id: 'leg_1', method: 'cash', amountCents: 125_050 }]));
      store.dispatch(setCustomer({ id: 'cus_1', name: 'Nimal', phone: '' }));
      store.dispatch(setIsCredit(true));
    });
    await complete();
    const { payment } = completeSale.mock.calls[0][0];
    expect(payment).toMatchObject({ paymentMethod: 'cash', isCredit: true });
    expect(payment.splitPayments).toBeUndefined();
  });

  const press = async (init: KeyboardEventInit) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    await act(async () => {
      document.activeElement!.dispatchEvent(event);
    });
    return event;
  };
  const finishSale = () =>
    act(async () => {
      store.dispatch(
        completeSaleSuccess({
          invoice: { invoiceNumber: 'INV-1', documentSelection: 'invoice' } as Invoice,
          changeDueCents: 0,
        })
      );
    });
  const scanBox = () =>
    document.body.querySelector<HTMLInputElement>('input[data-barcode-scanner]')!;

  it('lets the first scan after a sale through, and starts the next sale on an empty Enter', async () => {
    await finishSale();
    scanBox().focus();
    scanBox().value = '890123';
    const scan = await press({ key: 'Enter' });
    expect(scan.defaultPrevented).toBe(false);
    expect(store.getState().cart.completedSale).not.toBeNull();

    scanBox().value = '';
    const next = await press({ key: 'Enter' });
    expect(next.defaultPrevented).toBe(true);
    expect(store.getState().cart.completedSale).toBeNull();
  });

  it('does not take letters typed into the scan box as commands', async () => {
    await finishSale();
    scanBox().focus();
    for (const key of ['n', 'r', 'i', 'p']) {
      const typed = await press({ key });
      expect(typed.defaultPrevented).toBe(false);
    }
    expect(store.getState().cart.completedSale).not.toBeNull();
  });

  it('locks the bill until the answer arrives, and frees it when the sale is refused', async () => {
    await act(async () => {
      store.dispatch(setTenderedAmountCents(125_050));
    });
    let refuse = (_: unknown) => {};
    completeSale.mockReset().mockReturnValue(new Promise((_, reject) => (refuse = reject)));
    await complete();
    expect(store.getState().cart.isSending).toBe(true);
    await complete();
    expect(completeSale).toHaveBeenCalledTimes(1);

    await act(async () => refuse({ message: 'No stock', statusCode: 409 }));
    expect(store.getState().cart.isSending).toBe(false);
  });

  it("names the total it showed and gives the server's change", async () => {
    await act(async () => {
      store.dispatch(setTenderedAmountCents(130_000));
    });
    completeSale.mockReset().mockResolvedValue({
      invoice: { invoiceNumber: 'INV-1', documentSelection: 'none' },
      changeDueCents: 4_900,
      warnings: [],
    });
    await complete();
    expect(completeSale.mock.calls[0][0].expectedTotalCents).toBe(125_050);
    expect(store.getState().cart.completedSale).toMatchObject({ changeDueCents: 4_900 });
  });

  it('keeps the bill and says what to do when the total changed meanwhile', async () => {
    const show = vi.spyOn(notifications, 'show');
    await act(async () => {
      store.dispatch(setTenderedAmountCents(130_000));
    });
    completeSale.mockReset().mockRejectedValue({ code: 'SALE_TOTAL_CHANGED', statusCode: 409 });
    await complete();
    expect(store.getState().cart.completedSale).toBeNull();
    expect(store.getState().cart.items).toHaveLength(1);
    expect(show).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'The total has changed, nothing was charged' })
    );
    show.mockRestore();
  });

  it('does not hold the sale when the held sales list is opened', async () => {
    await press({ key: 'H', code: 'KeyH', ctrlKey: true, shiftKey: true });
    await press({ key: 'H', code: 'KeyH', metaKey: true, shiftKey: true });
    expect(setHeldDrawerOpen).toHaveBeenCalledTimes(2);
    expect(store.getState().cart.heldCarts).toHaveLength(0);
    await press({ key: 'h', code: 'KeyH', altKey: true });
    expect(store.getState().cart.heldCarts).toHaveLength(1);
  });
});
