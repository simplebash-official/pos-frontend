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
import type { Job, JobSort } from '../../types';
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
  const onSortChange = vi.fn();

  beforeEach(() => {
    onOpen.mockReset();
    onSortChange.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = (jobs: Job[], sort: JobSort | null = null, deleted = false) =>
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
                sort={sort}
                onSortChange={onSortChange}
                onPageChange={vi.fn()}
                onPageSizeChange={vi.fn()}
                onOpen={onOpen}
                deleted={deleted}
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
      'Promised date',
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
    expect(cells().slice(2, 6)).toEqual(['Mug', '10 units', '04 Nov 2026', 'No promised date']);
    expect(row().querySelector('[role="img"]')).toBeNull();

    render([{ kind: 'print', job: { ...PRINT, note: 'Gift wrap' } }]);
    expect(row().querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Gift wrap');
  });

  const header = (name: string) =>
    [...container.querySelectorAll('th')].find((th) => th.textContent === name) as HTMLElement;

  it('sorts by the ticket, the customer and the two dates only', () => {
    render([{ kind: 'repair', job: REPAIR }]);
    const sortable = [...container.querySelectorAll('th[aria-sort]')].map((th) => th.textContent);
    expect(sortable).toEqual(['Ticket #', 'Customer', 'Created', 'Promised date']);
  });

  it('asks for ascending, then descending, then the usual order', () => {
    const jobs: Job[] = [{ kind: 'repair', job: REPAIR }];
    render(jobs);
    act(() => header('Promised date').querySelector('button')?.click());
    expect(onSortChange).toHaveBeenLastCalledWith({ field: 'due', direction: 'asc' });

    render(jobs, { field: 'due', direction: 'asc' });
    expect(header('Promised date').getAttribute('aria-sort')).toBe('ascending');
    expect(header('Created').getAttribute('aria-sort')).toBe('none');
    act(() => header('Promised date').click());
    expect(onSortChange).toHaveBeenLastCalledWith({ field: 'due', direction: 'desc' });

    render(jobs, { field: 'due', direction: 'desc' });
    act(() => header('Promised date').click());
    expect(onSortChange).toHaveBeenLastCalledWith(null);
    expect(onSortChange).toHaveBeenCalledTimes(3);
  });

  it('leaves the rows in the order the server gave them', () => {
    render(
      [
        { kind: 'repair', job: REPAIR },
        { kind: 'print', job: PRINT },
      ],
      { field: 'ticket', direction: 'asc' }
    );
    const tickets = [...container.querySelectorAll('tbody tr')].map(
      (tr) => tr.querySelector('td')?.textContent
    );
    expect(tickets).toEqual(['REP-000001', 'PRN-000001']);
  });

  it('shows when, by whom and why in the deleted list, instead of the promised date', () => {
    const deletion = {
      reason: 'Entered twice',
      deletedByName: 'Ruwan',
      deletedAt: '2026-12-30T05:00:00Z',
    };
    render([{ kind: 'repair', job: { ...REPAIR, deletion } }], null, true);
    expect([...container.querySelectorAll('th')].map((th) => th.textContent)).toContain('Deleted');
    expect(header('Promised date')).toBeUndefined();
    expect(cells()[3]).toContain('Reason: Entered twice');
    expect(cells()[5]).toBe('30 Dec 2026Ruwan');
  });

  it('has no tick boxes: jobs are deleted one at a time from their panel', () => {
    render([{ kind: 'repair', job: REPAIR }]);
    expect(container.querySelector('input[type="checkbox"]')).toBeNull();
  });

  it('opens the job when its row is clicked', () => {
    const job: Job = { kind: 'repair', job: REPAIR };
    render([job]);
    act(() => row().click());
    expect(onOpen).toHaveBeenCalledWith(job);
  });
});
