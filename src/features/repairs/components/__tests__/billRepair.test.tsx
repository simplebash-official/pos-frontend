/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { notifications } from '@mantine/notifications';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import type { RepairJob, RepairJobInput } from '../../types';
import { RepairFormHost } from '../../testing/RepairFormHost';
import * as jobsApi from '@/features/jobs/api/jobsApi';
import { JobsPage } from '@/features/jobs/components/JobsPage';

installDrawerTestEnv();

vi.mock('../../api/repairsApi', () => ({
  fetchRepairJob: vi.fn(),
  createRepairJobRaw: vi.fn(),
  updateRepairJobRaw: vi.fn(),
  deleteRepairsRaw: vi.fn(),
}));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));
vi.mock('@/features/jobs/api/jobsApi', () => ({ fetchJobs: vi.fn(), fetchJobStats: vi.fn() }));
vi.mock('@/shared/hooks/useModuleStats', () => ({
  useModuleStats: () => ({
    data: {
      todayJobCount: 0,
      todayRevenueCents: 0,
      openJobCount: 0,
      overdueJobCount: 0,
      readyJobCount: 0,
    },
    isLoading: false,
    isStale: false,
    staleAsOf: null,
  }),
}));
vi.mock('@/features/warranties/api/warrantiesApi', () => ({
  lookupWarranties: vi.fn(),
  fetchWarranties: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 200 }),
  fetchWarranty: vi.fn(),
  voidWarranty: vi.fn(),
  extendWarranty: vi.fn(),
}));
vi.mock('../../api/repairServicesApi', () => ({
  fetchRepairServices: vi.fn().mockResolvedValue([]),
  createRepairService: vi.fn(),
  updateRepairService: vi.fn(),
}));
vi.mock('@/features/employees/hooks/useEmployees', () => ({
  useAllEmployees: () => ({ data: [] }),
  useCreateOwnerProfile: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

if (!('fonts' in document)) {
  Object.defineProperty(document, 'fonts', {
    value: { addEventListener: () => undefined, removeEventListener: () => undefined },
  });
}

const fetchJobs = vi.mocked(jobsApi.fetchJobs);
const show = vi.mocked(notifications.show);

const NO_WARRANTY = { coverage: { kind: 'none' }, warrantyType: 'shop' } as const;

const JOB: RepairJob = {
  id: 'rep_1',
  ticketNumber: 'REP-000001',
  customerKey: 'cus_nimal',
  customerName: 'Nimal Perera',
  customerPhone: '0771234567',
  deviceModel: 'Galaxy A55',
  issueDescription: 'Cracked screen',
  status: 'ready',
  kind: { kind: 'standard' },
  items: [
    {
      key: 'rit_1',
      description: 'Replace screen',
      laborCents: 250_000,
      partCents: 0,
      partCostCents: 0,
      warranty: NO_WARRANTY,
    },
  ],
  priceCents: 250_000,
  costCents: 0,
  version: 1,
  createdAt: '2026-11-03T05:00:00Z',
};

const REWORK: RepairJob = {
  ...JOB,
  id: 'rep_2',
  ticketNumber: 'REP-000002',
  kind: {
    kind: 'warranty_rework',
    claimKey: 'wcl_1',
    claimNumber: 'WCL-000001',
    originalRepairKey: 'rep_0',
    originalTicketNumber: 'REP-000000',
  },
};
const DELIVERED: RepairJob = {
  ...JOB,
  id: 'rep_3',
  ticketNumber: 'REP-000003',
  status: 'delivered',
};
const NO_WORK: RepairJob = {
  ...JOB,
  id: 'rep_4',
  ticketNumber: 'REP-000004',
  items: [],
  priceCents: 0,
};
const CANCELLED: RepairJob = {
  ...JOB,
  id: 'rep_5',
  ticketNumber: 'REP-000005',
  status: 'cancelled',
};

const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
};

const Harness = ({ children }: { children: ReactNode }) => {
  const [store] = useState(() =>
    configureStore({
      reducer: {
        auth: () => ({
          user: {
            id: 'u1',
            name: 'T',
            username: 't',
            role: 'manager',
            permissions: ['repairs:write', 'warranties:view', 'warranty_claims:record'],
          },
        }),
        // The receipt preview on the list reads this computer's receipt paper.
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
              <MemoryRouter initialEntries={['/jobs']}>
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

const buttons = () => [...document.querySelectorAll('button')];
const button = (text: string) => buttons().find((b) => b.textContent?.trim() === text);
const location = () => document.querySelector('[data-testid="location"]')?.textContent;
const billButtons = () => [
  ...document.querySelectorAll<HTMLButtonElement>('button[aria-label="Bill this repair"]'),
];

describe('billing a repair from the repair screen', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    fetchJobs.mockReset();
    show.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (node: ReactNode) => {
    await act(async () => {
      root.render(<Harness>{node}</Harness>);
    });
  };

  describe('the edit window', () => {
    it('saves first, then opens the billing counter with that repair', async () => {
      const onSubmit = vi.fn<(values: RepairJobInput) => Promise<void>>().mockResolvedValue();
      const onClose = vi.fn();
      await render(<RepairFormHost opened onClose={onClose} onSubmit={onSubmit} jobToEdit={JOB} />);

      await act(async () => button('Update & bill')?.click());

      await vi.waitFor(() => expect(location()).toBe('/billing?billRepair=rep_1'));
      expect(onSubmit).toHaveBeenCalledTimes(1);
      expect(onSubmit.mock.calls[0][0].items).toHaveLength(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('stays on the repair screen and says so when the save fails', async () => {
      const onSubmit = vi
        .fn<(values: RepairJobInput) => Promise<void>>()
        .mockRejectedValue(new Error('Version conflict'));
      await render(<RepairFormHost opened onClose={vi.fn()} onSubmit={onSubmit} jobToEdit={JOB} />);

      await act(async () => button('Update & bill')?.click());

      await vi.waitFor(() => expect(show).toHaveBeenCalledTimes(1));
      expect(show).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Could not save the repair', color: 'error' })
      );
      expect(location()).toBe('/jobs');
    });

    it('says so when a plain update fails, and keeps the window open', async () => {
      const onClose = vi.fn();
      const onSubmit = vi
        .fn<(values: RepairJobInput) => Promise<void>>()
        .mockRejectedValue(new Error('Someone else changed this job just now.'));
      await render(<RepairFormHost opened onClose={onClose} onSubmit={onSubmit} jobToEdit={JOB} />);

      await act(async () => button('Update Ticket')?.click());

      await vi.waitFor(() => expect(show).toHaveBeenCalledTimes(1));
      expect(show).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Could not save the repair',
          message: 'Someone else changed this job just now.',
        })
      );
      expect(onClose).not.toHaveBeenCalled();
    });

    /** Whether the edit window for `job` offers Update & bill. */
    const offersBill = async (job: RepairJob | null) => {
      await render(<RepairFormHost opened onClose={vi.fn()} onSubmit={vi.fn()} jobToEdit={job} />);
      const offered = button('Update & bill') !== undefined;
      act(() => root.unmount());
      root = createRoot(container);
      return offered;
    };

    it('is offered for a saved job that can be billed, not for a new one', async () => {
      expect(await offersBill(JOB)).toBe(true);
      expect(await offersBill(null)).toBe(false);
    });

    it.each([
      ['a warranty rework', REWORK],
      ['a handed-back job', DELIVERED],
      ['a cancelled job', CANCELLED],
      ['a job with no work', NO_WORK],
    ])('is not offered for %s', async (_, job) => {
      expect(await offersBill(job)).toBe(false);
    });

    it.each(['received', 'diagnosing', 'in_repair'] as const)(
      'is not offered while the saved job is %s',
      async (status) => {
        expect(await offersBill({ ...JOB, status })).toBe(false);
      }
    );
  });

  describe('the jobs list', () => {
    it('has no Bill button on its rows; billing starts from the side panel', async () => {
      fetchJobs.mockResolvedValue({
        jobs: [{ kind: 'repair', job: JOB }],
        total: 1,
        page: 1,
        totalPages: 1,
      });
      await render(<JobsPage />);
      await vi.waitFor(() => expect(document.body.textContent).toContain('REP-000001'));
      expect(billButtons()).toHaveLength(0);
    });
  });
});
