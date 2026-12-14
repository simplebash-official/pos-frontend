/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fetchPrintJobs } from '@/features/print-jobs/api/printJobsApi';
import { fetchRepairs } from '@/features/repairs/api/repairsApi';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { formatMoney } from '@/shared/lib/money';
import type { BillJobRow } from '@/shared/types/billJobRow';
import type { CartItem } from '@/store/slices/cartSlice';
import { CartJobRows } from '../CartJobRows';

installDrawerTestEnv();

vi.mock('@/features/repairs/api/repairsApi', () => ({ fetchRepairs: vi.fn() }));
vi.mock('@/features/print-jobs/api/printJobsApi', () => ({ fetchPrintJobs: vi.fn() }));

const rows: BillJobRow[] = [
  {
    key: 'a',
    description: 'Replace screen',
    quantity: 1,
    unitPriceCents: 1_500_000,
    discountCents: 50_000,
  },
  { key: 'b', description: 'Mug', quantity: 25, unitPriceCents: 15_000, discountCents: 0 },
  { key: 'c', description: 'Port clean', quantity: 1, unitPriceCents: 0, discountCents: 0 },
];

const line = (sourceType: 'repair' | 'print'): CartItem => ({
  id: 'line-1',
  productId: 'job_1',
  name: 'The job',
  unitPriceCents: 1_825_000,
  quantity: 1,
  discount: null,
  sourceType,
});

const job = (billItems?: BillJobRow[], priceCents = 1_825_000) =>
  [{ id: 'job_1', priceCents, billItems }] as never;

describe('the rows under a job on the till', () => {
  let container: HTMLDivElement;
  let root: Root;

  const render = async (item: CartItem) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <MantineProvider>
            <CartJobRows item={item} />
          </MantineProvider>
        </QueryClientProvider>
      );
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.resetAllMocks();
  });

  it('lists each service with its price, quantity and discount', async () => {
    vi.mocked(fetchRepairs).mockResolvedValue(job(rows));
    await render(line('repair'));
    const items = container.querySelectorAll('li');
    expect(items).toHaveLength(3);
    expect(items[0].textContent).toContain('Replace screen');
    expect(items[0].textContent).toContain(formatMoney(1_500_000));
    expect(items[0].textContent).toContain(`-${formatMoney(50_000)}`);
    expect(items[1].textContent).toContain(formatMoney(375_000));
    expect(items[1].textContent).toContain(`25 × ${formatMoney(15_000)}`);
    expect(items[2].textContent).toContain('Free');
    expect(fetchPrintJobs).not.toHaveBeenCalled();
  });

  it('reads a print line from the print jobs', async () => {
    vi.mocked(fetchPrintJobs).mockResolvedValue(job(rows));
    await render(line('print'));
    expect(container.querySelectorAll('li')).toHaveLength(3);
    expect(fetchRepairs).not.toHaveBeenCalled();
  });

  it('shows nothing for a job that prints as one line', async () => {
    vi.mocked(fetchRepairs).mockResolvedValue(job(undefined));
    await render(line('repair'));
    expect(container.querySelector('li')).toBeNull();
    expect(container.querySelector('[role="alert"]')).toBeNull();
  });

  it('says so when the job no longer matches the line', async () => {
    vi.mocked(fetchRepairs).mockResolvedValue(job(rows, 2_000_000));
    await render(line('repair'));
    expect(container.textContent).toContain('This job changed. Remove it and add it again.');
    expect(container.querySelector('li')).toBeNull();
  });

  it('offers a retry when the job cannot be loaded', async () => {
    vi.mocked(fetchRepairs).mockRejectedValueOnce(new Error('offline'));
    vi.mocked(fetchRepairs).mockResolvedValue(job(rows));
    await render(line('repair'));
    expect(container.textContent).toContain("Could not load the job's items");
    await act(async () => {
      container.querySelector('button')!.click();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.querySelectorAll('li')).toHaveLength(3);
  });
});
