/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import cartReducer from '@/store/slices/cartSlice';
import * as printJobsApi from '@/features/print-jobs/api/printJobsApi';
import * as repairsApi from '@/features/repairs/api/repairsApi';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { CatalogPanel } from '../CatalogPanel';
import { BillableJobList } from '../BillableJobList';

installDrawerTestEnv();

vi.mock('@/features/repairs/api/repairsApi', () => ({ fetchRepairs: vi.fn() }));
vi.mock('@/features/print-jobs/api/printJobsApi', () => ({ fetchPrintJobs: vi.fn() }));
vi.mock('@/features/inventory/hooks/useProducts', () => ({
  useAllProducts: () => ({ data: [], isLoading: false }),
  useProductBatches: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/features/inventory/hooks/useCategories', () => {
  // One array for every render, as the query cache gives.
  const data: never[] = [];
  return {
    useCategories: () => ({ data, isLoading: false }),
    useCategoryLookup: () => ({ getCategory: () => undefined }),
    useCategoryIcons: () => null,
  };
});
vi.mock('@/shared/hooks/usePermissions', () => ({
  useHasPermission: () => false,
  useIsAdmin: () => false,
}));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

const job = (ticketNumber: string, over: Record<string, unknown> = {}) => ({
  id: ticketNumber.toLowerCase(),
  ticketNumber,
  customerName: 'Kamal Silva',
  customerPhone: '0771234567',
  deviceModel: 'Galaxy A15',
  issueDescription: 'Screen',
  jobType: 'mug',
  quantity: 1,
  status: 'ready',
  kind: { kind: 'standard' },
  items: [{ key: 'item_1', description: 'Work', quantity: 1 }],
  priceCents: 850_000,
  costCents: 0,
  ...over,
});

const NO_JOBS_READY =
  'No jobs are ready to bill. A job shows here once it is marked ready for pickup.';

describe('the till’s job list', () => {
  let container: HTMLDivElement;
  let root: Root;
  const makeStore = () =>
    configureStore({ reducer: { cart: cartReducer, auth: () => ({ user: null }) } });
  let store: ReturnType<typeof makeStore>;

  const settle = () =>
    act(async () => {
      for (let i = 0; i < 6; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
    });
  const render = async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        <Provider store={store}>
          <QueryClientProvider client={client}>
            <MantineProvider>
              <LayoutTierProvider>
                <UiScaleProvider>
                  <CatalogPanel mode="jobs" onModeChange={() => undefined} />
                </UiScaleProvider>
              </LayoutTierProvider>
            </MantineProvider>
          </QueryClientProvider>
        </Provider>
      );
    });
    await settle();
  };
  const text = () => container.textContent ?? '';
  const billButtons = () =>
    [...container.querySelectorAll('button')].filter((b) => b.textContent === 'Bill ticket');

  beforeEach(() => {
    vi.resetAllMocks();
    store = makeStore();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('lists only the jobs that are ready to bill', async () => {
    vi.mocked(repairsApi.fetchRepairs).mockResolvedValue([
      job('REP-000001'),
      job('REP-000002', { status: 'received', items: [], priceCents: 0 }),
      job('REP-000003', { status: 'in_repair' }),
      job('REP-000004', { billedInvoiceNumber: 'INV-1' }),
      job('REP-000005', { status: 'delivered' }),
    ] as never);
    vi.mocked(printJobsApi.fetchPrintJobs).mockResolvedValue([
      job('PRN-000001'),
      job('PRN-000002', { status: 'in_repair' }),
    ] as never);
    await render();

    expect(text()).toContain('REP-000001');
    expect(text()).toContain('PRN-000001');
    expect(text()).toContain('077 123 4567');
    for (const hidden of ['REP-000002', 'REP-000003', 'REP-000004', 'REP-000005', 'PRN-000002']) {
      expect(text()).not.toContain(hidden);
    }
    expect(billButtons()).toHaveLength(2);
    expect(billButtons().every((button) => !button.disabled)).toBe(true);
  });

  it('bills a job that costs nothing, showing Rs. 0.00', async () => {
    vi.mocked(repairsApi.fetchRepairs).mockResolvedValue([
      job('REP-000001', { priceCents: 0 }),
    ] as never);
    vi.mocked(printJobsApi.fetchPrintJobs).mockResolvedValue([]);
    await render();

    expect(text()).toContain('Rs. 0.00');
    await act(async () => billButtons()[0].click());
    expect(store.getState().cart.items.map((item) => item.productId)).toEqual(['rep-000001']);
  });

  it('says how a job gets here when none is ready', async () => {
    vi.mocked(repairsApi.fetchRepairs).mockResolvedValue([
      job('REP-000003', { status: 'in_repair' }),
    ] as never);
    vi.mocked(printJobsApi.fetchPrintJobs).mockResolvedValue([]);
    await render();

    expect(text()).toContain(NO_JOBS_READY);
    expect(billButtons()).toHaveLength(0);
  });

  it('marks its search for a window to focus only when asked', async () => {
    vi.mocked(repairsApi.fetchRepairs).mockResolvedValue([] as never);
    vi.mocked(printJobsApi.fetchPrintJobs).mockResolvedValue([] as never);
    const search = () =>
      container.querySelector<HTMLInputElement>('input[placeholder^="Search ticket #"]')!;
    const renderList = async (autoFocusSearch: boolean) => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      await act(async () => {
        root.render(
          <Provider store={store}>
            <QueryClientProvider client={client}>
              <MantineProvider>
                <LayoutTierProvider>
                  <UiScaleProvider>
                    <BillableJobList autoFocusSearch={autoFocusSearch} />
                  </UiScaleProvider>
                </LayoutTierProvider>
              </MantineProvider>
            </QueryClientProvider>
          </Provider>
        );
      });
      await settle();
    };

    await renderList(true);
    expect(search().hasAttribute('data-autofocus')).toBe(true);
    await renderList(false);
    expect(search().hasAttribute('data-autofocus')).toBe(false);
  });
});
