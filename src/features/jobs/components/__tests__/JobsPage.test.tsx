/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useState, type ReactNode } from 'react';
import dayjs from 'dayjs';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter, useLocation, type InitialEntry } from 'react-router-dom';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import type { RepairJob } from '@/features/repairs/types';
import * as repairsApi from '@/features/repairs/api/repairsApi';
import * as jobsApi from '../../api/jobsApi';
import { JobsPage } from '../JobsPage';

installDrawerTestEnv();

vi.mock('../../api/jobsApi', () => ({ fetchJobs: vi.fn(), fetchJobStats: vi.fn() }));
vi.mock('@/features/repairs/api/repairsApi', () => ({ fetchRepairJob: vi.fn() }));
vi.mock('@/features/print-jobs/api/printJobsApi', () => ({ fetchPrintJob: vi.fn() }));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));
vi.mock('@/shared/hooks/useModuleStats', () => ({
  useModuleStats: () => ({
    data: {
      todayJobCount: 2,
      todayRevenueCents: 0,
      openJobCount: 5,
      overdueJobCount: 1,
      readyJobCount: 3,
    },
    isLoading: false,
    isStale: false,
    staleAsOf: null,
  }),
}));

const fetchJobs = vi.mocked(jobsApi.fetchJobs);
const fetchRepairJob = vi.mocked(repairsApi.fetchRepairJob);

const JOB: RepairJob = {
  id: 'rep_1',
  ticketNumber: 'REP-000001',
  customerKey: 'cus_nimal',
  customerName: 'Nimal Perera',
  customerPhone: '0771234567',
  deviceModel: 'Galaxy A55',
  issueDescription: 'Cracked screen',
  status: 'received',
  kind: { kind: 'standard' },
  items: [],
  priceCents: 0,
  costCents: 0,
  version: 1,
  createdAt: '2026-11-03T05:00:00Z',
};
const PAGE = { jobs: [{ kind: 'repair' as const, job: JOB }], total: 1, page: 1, totalPages: 1 };
const EMPTY = { jobs: [], total: 0, page: 1, totalPages: 0 };

const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
};

const Harness = ({
  permissions,
  entry,
  children,
}: {
  permissions: string[];
  entry: InitialEntry;
  children: ReactNode;
}) => {
  const [store] = useState(() =>
    configureStore({
      reducer: {
        auth: () => ({
          user: { id: 'u1', name: 'T', username: 't', role: 'staff', permissions },
        }),
        settings: () => ({ printSettings: { receiptPaper: '80mm' } }),
      },
    })
  );
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
  );
  return (
    <Provider store={store}>
      <QueryClientProvider client={client}>
        <MantineProvider>
          <LayoutTierProvider>
            <UiScaleProvider>
              <MemoryRouter initialEntries={[entry]}>
                {children}
                <LocationProbe />
              </MemoryRouter>
            </UiScaleProvider>
          </LayoutTierProvider>
        </MantineProvider>
      </QueryClientProvider>
    </Provider>
  );
};

const button = (text: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(text));
const where = () => document.querySelector('[data-testid="location"]')?.textContent;

describe('the Jobs screen', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    fetchJobs.mockReset();
    fetchJobs.mockResolvedValue(PAGE);
    fetchRepairJob.mockReset();
    fetchRepairJob.mockResolvedValue(JOB);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (
    entry: InitialEntry = '/jobs',
    permissions = ['repairs:write', 'print_jobs:write']
  ) => {
    await act(async () => {
      root.render(
        <Harness permissions={permissions} entry={entry}>
          <JobsPage />
        </Harness>
      );
    });
  };

  it('starts on the open jobs of every kind', async () => {
    await render();
    await vi.waitFor(() => expect(document.body.textContent).toContain('REP-000001'));
    expect(fetchJobs).toHaveBeenCalledWith(
      expect.objectContaining({ kind: null, stage: 'open', page: 1, pageSize: 25 })
    );
  });

  it('leads back to the panel the job was opened from, until the job is closed', async () => {
    const trail = [{ to: '/customers?customerKey=cus_nimal', name: 'Nimal Perera' }];
    const back = () =>
      document.querySelector<HTMLButtonElement>('button[aria-label="Back: Nimal Perera"]');
    await render({
      pathname: '/jobs',
      search: '?stage=all&jobKey=rep_1',
      state: { panelTrail: trail },
    });
    await vi.waitFor(() => expect(back()).not.toBeNull());
    expect(where()).toBe('/jobs?stage=all');

    await act(async () =>
      document.querySelector<HTMLButtonElement>('.mantine-Drawer-close')?.click()
    );
    const row = [...document.querySelectorAll<HTMLElement>('tbody tr')][0];
    await act(async () => row.click());
    await vi.waitFor(() =>
      expect(document.querySelector('.mantine-Drawer-content')).not.toBeNull()
    );
    expect(back()).toBeNull();

    act(() => root.unmount());
    root = createRoot(container);
    await render({ pathname: '/jobs', search: '?jobKey=rep_1', state: { panelTrail: trail } });
    await vi.waitFor(() => expect(back()).not.toBeNull());
    await act(async () => back()?.click());
    expect(where()).toBe('/customers?customerKey=cus_nimal');
  });

  it('puts a chosen stage and kind in the address and asks the server for them', async () => {
    await render();
    await vi.waitFor(() => expect(button('Overdue')).toBeDefined());
    await act(async () => button('Overdue')?.click());
    expect(where()).toBe('/jobs?stage=overdue');
    await vi.waitFor(() =>
      expect(fetchJobs).toHaveBeenLastCalledWith(expect.objectContaining({ stage: 'overdue' }))
    );

    const repairs = [...document.querySelectorAll('label')].find(
      (label) => label.textContent?.trim() === 'Repairs'
    );
    await act(async () => repairs?.click());
    expect(where()).toBe('/jobs?kind=repair&stage=overdue');
  });

  it('picks a rarer stage from More, which then carries its name', async () => {
    await render();
    await vi.waitFor(() => expect(button('More')).toBeDefined());
    await act(async () => button('More')?.click());
    await vi.waitFor(() => expect(button('Cancelled')).toBeDefined());
    await act(async () => button('Cancelled')?.click());
    expect(where()).toBe('/jobs?stage=cancelled');
    const chosen = document.querySelector('.filter-tab[aria-pressed="true"]');
    expect(chosen?.textContent).toBe('Cancelled');
  });

  it('lists the deleted jobs under More, only for someone who may delete', async () => {
    await render('/jobs', ['repairs:write']);
    await vi.waitFor(() => expect(button('More')).toBeDefined());
    await act(async () => button('More')?.click());
    await vi.waitFor(() => expect(button('Cancelled')).toBeDefined());
    expect(button('Deleted')).toBeUndefined();

    act(() => root.unmount());
    root = createRoot(container);
    await render('/jobs?sort=due-asc', ['repairs:write', 'jobs:delete']);
    await vi.waitFor(() => expect(button('More')).toBeDefined());
    await act(async () => button('More')?.click());
    await vi.waitFor(() => expect(button('Deleted')).toBeDefined());
    await act(async () => button('Deleted')?.click());
    expect(where()).toBe('/jobs?stage=deleted');
  });

  it('drops the deleted stage from the address of someone who may not see it', async () => {
    await render('/jobs?stage=deleted', ['repairs:write']);
    await vi.waitFor(() => expect(where()).toBe('/jobs'));
    expect(fetchJobs).not.toHaveBeenCalledWith(expect.objectContaining({ stage: 'deleted' }));
  });

  it('filters by the created and the due days together, and clears one alone', async () => {
    const today = dayjs().format('YYYY-MM-DD');
    const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD');
    await render('/jobs?page=2');
    await vi.waitFor(() => expect(button('Created')).toBeDefined());
    await act(async () => button('Created')?.click());
    await vi.waitFor(() => expect(button('Yesterday')).toBeDefined());
    await act(async () => button('Today')?.click());
    expect(where()).toBe(`/jobs?created=${today}..${today}`);
    expect(button('Created: Today')).toBeDefined();

    await act(async () => button('Promised date')?.click());
    await vi.waitFor(() => expect(button('Tomorrow')).toBeDefined());
    await act(async () => button('Tomorrow')?.click());
    await vi.waitFor(() =>
      expect(fetchJobs).toHaveBeenLastCalledWith(
        expect.objectContaining({
          created: { from: today, to: today },
          due: { from: tomorrow, to: tomorrow },
          page: 1,
        })
      )
    );

    const clear = document.querySelector<HTMLElement>('[aria-label="Clear: Created"]');
    await act(async () => clear?.click());
    expect(where()).toBe(`/jobs?due=${tomorrow}..${tomorrow}`);
  });

  it('sorts from a column header, starting again at the first page', async () => {
    await render('/jobs?page=2');
    await vi.waitFor(() => expect(button('Customer')).toBeDefined());
    await act(async () => button('Customer')?.click());
    expect(where()).toBe('/jobs?sort=customer-asc');
    await vi.waitFor(() =>
      expect(fetchJobs).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: { field: 'customer', direction: 'asc' }, page: 1 })
      )
    );
    await act(async () => button('Customer')?.click());
    await act(async () => button('Customer')?.click());
    expect(where()).toBe('/jobs');
  });

  it('says nothing matches, and clears the filters, when a search finds no job', async () => {
    fetchJobs.mockResolvedValue(EMPTY);
    await render('/jobs?stage=all&q=zzz');
    await vi.waitFor(() => expect(document.body.textContent).toContain('No jobs match'));
    await act(async () => button('Clear filters')?.click());
    expect(where()).toBe('/jobs');
  });

  it('opens the panel of the job a link names, then drops the parameter', async () => {
    await render('/jobs?jobKey=rep_1');
    await vi.waitFor(() => expect(fetchRepairJob).toHaveBeenCalledWith('rep_1'));
    expect(where()).toBe('/jobs');
  });

  it('drops an address parameter it cannot read', async () => {
    await render('/jobs?stage=nope');
    await vi.waitFor(() => expect(where()).toBe('/jobs'));
  });

  it('offers new jobs only for the kinds the person may take in', async () => {
    await render('/jobs', ['repairs:write', 'print_jobs:write']);
    expect(button('New job')).toBeDefined();
    act(() => root.unmount());
    root = createRoot(container);
    await render('/jobs', ['print_jobs:write']);
    expect(button('New print job')).toBeDefined();
    expect(button('New repair')).toBeUndefined();
  });
});
