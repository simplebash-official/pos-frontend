// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { apiClient } from '@/api/client';
import type { Advance } from '@/features/advances';
import type { PrintJob } from '@/features/print-jobs/types';
import type { RepairJob } from '@/features/repairs/types';
import type { Job } from '../../types';
import { DeleteJobModal } from '../DeleteJobModal';

installDrawerTestEnv();
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

const REPAIR = {
  id: 'rep_1',
  ticketNumber: 'REP-000001',
  customerName: 'Nimal Perera',
  status: 'ready',
  kind: { kind: 'standard' },
  items: [],
  priceCents: 0,
  costCents: 0,
  version: 4,
} as unknown as RepairJob;
const PRINT = { ...REPAIR, id: 'prn_1', ticketNumber: 'PRN-000001' } as unknown as PrintJob;

const HELD = {
  key: 'a1',
  advanceNumber: 'ADV-000001',
  amountCents: 5000,
  remainingCents: 5000,
  paymentMethod: 'cash',
  receivedAt: '2026-12-10T09:30:00Z',
  receivedByNameSnapshot: 'Ruwan',
  status: 'held',
  appliedCents: 0,
  refundedCents: 0,
  forfeitedCents: 0,
  reversedCents: 0,
} as unknown as Advance;

describe('DeleteJobModal', () => {
  let root: Root;
  const get = vi.spyOn(apiClient, 'get');
  const remove = vi.spyOn(apiClient, 'delete');
  const onClose = vi.fn();
  const onDeleted = vi.fn();

  beforeEach(() => {
    [get, remove, onClose, onDeleted].forEach((fn) => fn.mockReset());
    get.mockResolvedValue({ data: { advances: [], total: 0 } });
    remove.mockResolvedValue({ data: { ...REPAIR, items: [], frames: [] } });
    root = createRoot(document.createElement('div'));
  });
  afterEach(() => act(() => root.unmount()));

  const open = async (job: Job = { kind: 'repair', job: REPAIR }) => {
    await act(async () => {
      root.render(
        <TestHarness role="manager" permissions={['advances:refund', 'advances:forfeit']}>
          <DeleteJobModal job={job} onClose={onClose} onDeleted={onDeleted} />
        </TestHarness>
      );
    });
  };
  const text = () => document.body.textContent ?? '';
  const submit = () =>
    document.body.querySelector<HTMLButtonElement>('button[type="submit"]') as HTMLButtonElement;
  const ready = () => act(() => vi.waitFor(() => expect(submit().disabled).toBe(false)));
  const problem = () => document.body.querySelector('[role="alert"]')?.textContent;
  const giveReason = async (reason: string) => {
    const input = document.body.querySelector('input') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
        input,
        reason
      );
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => submit().click());
  };

  it('asks why first, and deletes nothing without an answer', async () => {
    await open();
    await ready();
    await giveReason('   ');
    expect(text()).toContain('Please say why this is being deleted.');
    expect(remove).not.toHaveBeenCalled();
  });

  it('deletes the version on screen, with the reason', async () => {
    await open();
    await ready();
    await giveReason(' Entered twice ');
    expect(problem()).toBeUndefined();
    await act(() => vi.waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1)));
    expect(remove).toHaveBeenCalledWith('/repairs/rep_1', {
      data: { reason: 'Entered twice', heldAdvanceCents: 0 },
      headers: { 'If-Match': '4' },
    });
  });

  it('deletes a print job through its own address', async () => {
    await open({ kind: 'print', job: PRINT });
    await ready();
    await giveReason('Mistake');
    await act(() => vi.waitFor(() => expect(remove).toHaveBeenCalled()));
    expect(remove.mock.calls[0][0]).toBe('/print-jobs/prn_1');
  });

  it('shows the money held, says it stays held, and sends that figure', async () => {
    get.mockResolvedValue({ data: { advances: [HELD], total: 1 } });
    await open();
    await ready();
    expect(text()).toContain('ADV-000001');
    expect(document.querySelector('[data-log-id="advances.open-actions"]')).not.toBeNull();
    expect(submit().textContent).toBe('Delete Job, Keep Money Held');
    await giveReason('Mistake');
    await act(() => vi.waitFor(() => expect(remove).toHaveBeenCalled()));
    expect(remove.mock.calls[0][1]).toMatchObject({ data: { heldAdvanceCents: 5000 } });
  });

  it('cannot delete while the advances are unknown, and offers another try', async () => {
    get.mockRejectedValue({ message: 'offline', statusCode: 0 });
    await open();
    await act(() => vi.waitFor(() => expect(text()).toContain('Could not load the advances')));
    expect(submit().disabled).toBe(true);
  });

  it('stays open with the server’s words, and reads the money again, when refused', async () => {
    remove.mockRejectedValue({ message: 'The advance money changed.', statusCode: 409 });
    await open();
    await ready();
    const reads = get.mock.calls.length;
    await giveReason('Mistake');
    await act(() => vi.waitFor(() => expect(text()).toContain('The advance money changed.')));
    expect(onDeleted).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    await act(() => vi.waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(reads)));
  });

  it('says that a rework’s claim is free again', async () => {
    const kind = {
      kind: 'warranty_rework',
      claimKey: 'wcl_1',
      claimNumber: 'WCL-000003',
      originalTicketNumber: 'REP-000000',
    };
    await open({ kind: 'repair', job: { ...REPAIR, kind } as unknown as RepairJob });
    expect(text()).toContain('WCL-000003');
  });
});
