// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MantineProvider } from '@mantine/core';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import type { Invoice } from '@/features/billing/types';
import authReducer from '@/store/slices/authSlice';
import settingsReducer from '@/store/slices/settingsSlice';
import { InvoicesList } from '../InvoicesList';

installDrawerTestEnv();

const api = vi.hoisted(() => ({ page: vi.fn(), one: vi.fn(), error: vi.fn() }));
vi.mock('@/features/billing/api/invoicesApi', () => ({
  fetchPaginatedInvoices: api.page,
  fetchInvoiceById: api.one,
}));
vi.mock('@/features/billing/hooks/useBillingStats', () => ({
  useBillingStats: () => ({ data: undefined, isLoading: false, staleAsOf: null }),
}));
vi.mock('@/shared/notify', () => ({ notify: { error: api.error } }));
vi.mock('../InvoiceDetailDrawer', () => ({
  InvoiceDetailDrawer: (props: {
    opened: boolean;
    invoice: Invoice | null;
    openPaymentModalOnMount: boolean;
  }) =>
    props.opened && props.invoice ? (
      <div data-testid="drawer">
        {props.invoice.invoiceNumber} {props.openPaymentModalOnMount ? 'pay' : 'view'}
      </div>
    ) : null,
}));

const invoice = (n: number) =>
  ({
    id: `inv_${n}`,
    invoiceNumber: `INV-${n}`,
    createdAt: '2026-12-23T04:00:00Z',
    items: [],
    paymentMethod: 'cash',
    status: 'paid',
    totalCents: 1_000,
  }) as unknown as Invoice;

describe('InvoicesList', () => {
  let root: Root;
  const open = async (address = '/invoices') => {
    root = createRoot(document.body.appendChild(document.createElement('div')));
    const store = configureStore({ reducer: { auth: authReducer, settings: settingsReducer } });
    await act(async () =>
      root.render(
        <Provider store={store}>
          <QueryClientProvider
            client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
          >
            <MantineProvider>
              <LayoutTierProvider>
                <UiScaleProvider>
                  <MemoryRouter initialEntries={[address]}>
                    <InvoicesList />
                  </MemoryRouter>
                </UiScaleProvider>
              </LayoutTierProvider>
            </MantineProvider>
          </QueryClientProvider>
        </Provider>
      )
    );
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  };
  const text = () => document.body.textContent ?? '';

  beforeEach(() => {
    api.page.mockReset().mockImplementation(async ({ page }: { page: number }) => ({
      invoices: [invoice(page)],
      total: 45,
      page,
      limit: 20,
      totalPages: 3,
    }));
    api.one.mockReset().mockResolvedValue(invoice(99));
    api.error.mockReset();
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = '';
  });

  it('asks the server for one page at a time, not for every invoice ever made', async () => {
    await open();
    expect(api.page).toHaveBeenCalledTimes(1);
    expect(api.page.mock.calls[0][0]).toMatchObject({ page: 1, limit: 20 });
    expect(text()).toContain('INV-1');

    const second = [...document.querySelectorAll('button')].find((b) => b.textContent === '2');
    await act(async () => second!.click());
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(api.page.mock.lastCall![0]).toMatchObject({ page: 2 });
    expect(text()).toContain('INV-2');
  });

  it('starts at the first page again when a filter changes', async () => {
    await open();
    const click = (label: string) =>
      act(async () =>
        [...document.querySelectorAll('button, label')]
          .find((b) => b.textContent === label)!
          .dispatchEvent(new MouseEvent('click', { bubbles: true }))
      );
    await click('3');
    await click('Today');
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(api.page.mock.lastCall![0]).toMatchObject({ page: 1, datePreset: 'today' });
  });

  it('opens a linked invoice that is not on the page shown', async () => {
    await open('/invoices?invoiceKey=inv_99&action=recordPayment');
    expect(api.one).toHaveBeenCalledWith('inv_99');
    expect(document.querySelector('[data-testid="drawer"]')?.textContent).toBe('INV-99 pay');
  });

  it('says so when a linked invoice cannot be opened', async () => {
    api.one.mockRejectedValue({ message: 'Invoice not found', statusCode: 404 });
    await open('/invoices?invoiceKey=inv_gone');
    expect(api.error).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[data-testid="drawer"]')).toBeNull();
  });
});
