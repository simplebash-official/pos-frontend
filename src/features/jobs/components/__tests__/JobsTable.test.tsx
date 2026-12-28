/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import type { PrintJob } from '@/features/print-jobs/types';
import type { RepairJob } from '@/features/repairs/types';
import type { Job } from '../../types';
import { JobsTable } from '../JobsTable';

installDrawerTestEnv();

const REPAIR: RepairJob = {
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
  assignedEmployeeName: 'Asha Silva',
  employeeEarningsCents: 50_000,
  promisedReadyAt: '2099-01-05',
  version: 1,
  createdAt: '2026-11-03T05:00:00Z',
};

const PRINT: PrintJob = {
  id: 'prn_1',
  ticketNumber: 'PRN-000001',
  customerKey: 'cus_nimal',
  customerName: 'Nimal Perera',
  customerPhone: '0771234567',
  jobType: 'mug',
  quantity: 10,
  status: 'received',
  kind: { kind: 'standard' },
  items: [],
  frames: [],
  priceCents: 700,
  costCents: 0,
  version: 1,
  createdAt: '2026-11-04T05:00:00Z',
};

describe('JobsTable', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onOpen = vi.fn();

  beforeEach(() => {
    onOpen.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = (jobs: Job[]) =>
    act(() =>
      root.render(
        <MantineProvider>
          <LayoutTierProvider>
            <UiScaleProvider>
              <JobsTable
                jobs={jobs}
                loading={false}
                terms={[]}
                page={1}
                pageSize={25}
                total={jobs.length}
                totalPages={1}
                onPageChange={vi.fn()}
                onPageSizeChange={vi.fn()}
                onOpen={onOpen}
                onDelete={null}
              />
            </UiScaleProvider>
          </LayoutTierProvider>
        </MantineProvider>
      )
    );

  const row = () => container.querySelector('tbody tr') as HTMLTableRowElement;
  const cells = () => [...row().querySelectorAll('td')].map((cell) => cell.textContent);

  it('has one column for each fact, with the two dates side by side', () => {
    render([{ kind: 'repair', job: REPAIR }]);
    // The last header is the arrow that opens the job.
    expect([...container.querySelectorAll('th')].map((th) => th.textContent)).toEqual([
      'Ticket #',
      'Customer',
      'Job',
      'Details',
      'Created',
      'Due date',
      'Status',
      '',
    ]);
  });

  it('shows a repair, without its phone number, technician or amount', () => {
    render([{ kind: 'repair', job: REPAIR }]);
    expect(cells()).toEqual([
      'REP-000001',
      'Nimal Perera',
      'Galaxy A55',
      'Cracked screen',
      '03 Nov 2026',
      '05 Jan 2099',
      'Received',
      '',
    ]);
  });

  it('shows the quantity of a print job, and a note icon only when it has a note', () => {
    render([{ kind: 'print', job: PRINT }]);
    expect(cells().slice(2, 6)).toEqual(['Mug', '10 units', '04 Nov 2026', 'No due date']);
    expect(row().querySelector('[role="img"]')).toBeNull();

    render([{ kind: 'print', job: { ...PRINT, note: 'Gift wrap' } }]);
    expect(row().querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Gift wrap');
  });

  it('opens the job when its row is clicked', () => {
    const job: Job = { kind: 'repair', job: REPAIR };
    render([job]);
    act(() => row().click());
    expect(onOpen).toHaveBeenCalledWith(job);
  });
});
