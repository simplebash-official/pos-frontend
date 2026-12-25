// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MantineProvider, Modal } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { closeWriteDesk, postOnce } from '@/api/confirmedWrite';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import cartReducer, { addItem } from '@/store/slices/cartSlice';
import { UnconfirmedWriteWindow } from '../UnconfirmedWriteWindow';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', () => ({
  apiClient: { post, get: vi.fn() },
  setSessionExpiredHandler: vi.fn(),
}));
const notified = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/shared/notify', () => ({ notify: notified }));

installDrawerTestEnv();

const LOST = { statusCode: 0, message: 'Network error or unreachable server.' };
let root: Root;
let store: ReturnType<typeof makeStore>;
const makeStore = () =>
  configureStore({
    reducer: { cart: cartReducer, auth: () => ({ user: { id: 'u1' } }) },
    middleware: (defaults) => defaults({ serializableCheck: false }),
  });

const mount = async () => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root.render(
      <Provider store={store}>
        <QueryClientProvider client={new QueryClient()}>
          <MantineProvider>
            <UnconfirmedWriteWindow />
          </MantineProvider>
        </QueryClientProvider>
      </Provider>
    )
  );
};
const button = (name: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === name);
const click = async (name: string) => {
  const target = button(name);
  if (target === undefined) throw new Error(`no button "${name}"`);
  await act(async () => target.click());
};

beforeEach(async () => {
  localStorage.clear();
  post.mockReset();
  notified.success.mockReset();
  notified.error.mockReset();
  store = makeStore();
  await mount();
});
afterEach(async () => {
  await act(async () => root.unmount());
  closeWriteDesk();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('UnconfirmedWriteWindow', () => {
  it('is not there while every reply arrives', async () => {
    post.mockResolvedValueOnce({ data: 1 });
    await act(async () => void (await postOnce('sale', '/billing/sales', {})));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('checks a sale again and lets the till carry on with the answer', async () => {
    post.mockRejectedValueOnce(LOST).mockResolvedValueOnce({ data: 'INV-1' });
    let sale: Promise<unknown> = Promise.resolve();
    await act(async () => {
      sale = postOnce('sale', '/billing/sales', {});
    });
    expect(document.body.textContent).toContain('We could not confirm this sale');
    await click('Check again');
    await expect(sale).resolves.toEqual({ data: 'INV-1' });
    // The screen that made the sale shows it; the window adds nothing.
    expect(notified.success).not.toHaveBeenCalled();
    expect(button('Check again')).toBeUndefined();
  });

  it('says so when there is still no answer', async () => {
    post.mockRejectedValue(LOST);
    await act(async () => void postOnce('payment', '/x', {}).catch(() => undefined));
    await click('Check again');
    expect(document.body.textContent).toContain('Still no answer');
    expect(button('Check again')).toBeDefined();
  });

  it('asks before it stops checking', async () => {
    post.mockRejectedValueOnce(LOST);
    const failed = vi.fn();
    await act(async () => void postOnce('sale', '/billing/sales', {}).catch(failed));
    await click('Stop checking');
    expect(failed).not.toHaveBeenCalled();
    await act(async () => {
      await vi.waitFor(() => expect(button('Yes, I will look myself')).toBeDefined());
    });
    await click('Yes, I will look myself');
    expect(failed).toHaveBeenCalledWith(expect.objectContaining({ code: 'WRITE_UNCONFIRMED' }));
  });

  it.each([
    ['expense', 'this expense'],
    ['expense_payment', 'this bill payment'],
    ['supplier_payment', 'this supplier payment'],
    ['income', 'this income'],
    ['advance_received', 'this advance'],
    ['advance_change', 'this change to the advance'],
    ['job_advance', 'this new job'],
    ['stock_receipt', 'this stock bill'],
    ['supplier_credit', 'this supplier credit'],
    ['staff_recovery', 'this recovery'],
    ['stock_adjustment', 'this stock change'],
    ['new_item', 'this new item'],
    ['stock_import', 'this import'],
  ] as const)('words a lost %s reply', async (kind, words) => {
    post.mockRejectedValueOnce(LOST);
    await act(async () => void postOnce(kind, '/x', {}).catch(() => undefined));
    expect(document.body.textContent).toContain(`We could not confirm ${words}`);
  });

  it('keeps Escape from closing the form behind it', async () => {
    const closed = vi.fn();
    const form = createRoot(document.body.appendChild(document.createElement('div')));
    await act(async () =>
      form.render(
        <MantineProvider>
          <Modal opened onClose={closed} title="Form">
            fields
          </Modal>
        </MantineProvider>
      )
    );
    const escape = () =>
      act(async () => {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });

    post.mockRejectedValueOnce(LOST);
    await act(async () => void postOnce('expense', '/expenses', {}).catch(() => undefined));
    await escape();
    expect(closed).not.toHaveBeenCalled();

    post.mockResolvedValueOnce({ data: 1 });
    await click('Check again');
    await escape();
    expect(closed).toHaveBeenCalledTimes(1);
    await act(async () => form.unmount());
  });

  const checkAfterReload = async (invoiceProductKey: string) => {
    vi.useFakeTimers();
    post.mockRejectedValueOnce(LOST);
    await act(async () => void postOnce('sale', '/billing/sales', {}).catch(() => undefined));
    await act(async () => root.unmount());
    closeWriteDesk();
    store.dispatch(
      addItem({
        id: 'l1',
        productId: 'p1',
        productKey: 'prod_1',
        name: 'Cable',
        unitPriceCents: 100,
        quantity: 1,
      } as never)
    );
    await mount();
    await act(async () => void (await vi.advanceTimersByTimeAsync(11_000)));

    post.mockResolvedValueOnce({
      data: {
        invoice: {
          key: 'inv_1',
          invoiceNumber: 'INV-7',
          changeDueCents: 50,
          items: [
            { productKey: invoiceProductKey, name: 'Cable', quantity: 1, sourceType: 'retail' },
          ],
        },
      },
    });
    await click('Check again');
  };

  it('finishes a sale that was left unconfirmed before a reload', async () => {
    await checkAfterReload('prod_1');
    expect(store.getState().cart.completedSale).toMatchObject({
      invoice: { invoiceNumber: 'INV-7' },
      changeDueCents: 50,
    });
    expect(notified.success).toHaveBeenCalledTimes(1);
  });

  it('leaves a different bill on the counter unpaid', async () => {
    await checkAfterReload('prod_2');
    expect(store.getState().cart.completedSale).toBeNull();
    expect(notified.success).toHaveBeenCalledTimes(1);
  });
});
