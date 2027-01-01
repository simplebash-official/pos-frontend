/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import type { Advance, AdvanceJob } from '../../types';
import { TakeAdvanceModal } from '../TakeAdvanceModal';

const receiveAdvance = vi.fn();
const listAdvances = vi.fn();
vi.mock('../../api/advancesApi', () => ({
  receiveAdvance: (input: unknown) => receiveAdvance(input),
  listAdvances: (filters: unknown) => listAdvances(filters),
}));

let session: { status: string } | null = { status: 'open' };
vi.mock('@/features/billing/hooks/useRegisterSession', () => ({
  useCurrentSession: () => ({ session }),
}));

const saved: Advance = {
  id: 'a',
  key: 'adv_1',
  advanceNumber: 'ADV-000001',
  customerKey: 'cust_1',
  customerNameSnapshot: 'Nimal Perera',
  amountCents: 500000,
  paymentMethod: 'cash',
  receivedByNameSnapshot: 'Kamal',
  receivedAt: '2026-12-15T04:00:00Z',
  appliedCents: 0,
  refundedCents: 0,
  forfeitedCents: 0,
  reversedCents: 0,
  remainingCents: 500000,
  status: 'held',
  version: 1,
  createdAt: '2026-12-15T04:00:00Z',
};

const repairJob: AdvanceJob = {
  kind: 'repair',
  key: 'rep_1',
  ticketNumber: 'REP-0001',
  priceCents: 2_500_000,
};

installDrawerTestEnv();

// jsdom has no font loading API; Mantine's growing inputs listen to it.
if (!('fonts' in document)) {
  Object.defineProperty(document, 'fonts', {
    value: { addEventListener: () => undefined, removeEventListener: () => undefined },
  });
}

const text = () => document.body.textContent ?? '';
const button = (label: string) =>
  [...document.querySelectorAll('button')].find(
    // A payment tile is named by its label; its text also carries a hint line.
    (b) => (b.getAttribute('aria-label') ?? b.textContent) === label
  ) as HTMLButtonElement | undefined;
const click = async (label: string) => {
  const target = await vi.waitFor(() => {
    const found = button(label);
    expect(found).toBeDefined();
    return found as HTMLButtonElement;
  });
  await act(async () => target.click());
};

const listed = (advances: Advance[]) => ({
  advances,
  total: advances.length,
  page: 1,
  limit: 100,
  totalPages: 1,
});
const summary = () => document.querySelector('[data-testid="advance-summary"]')?.textContent ?? '';

const typeAmount = async (value: string) => {
  const input = await vi.waitFor(() => {
    const found = document.querySelector<HTMLInputElement>('input[inputmode="decimal"]');
    expect(found).not.toBeNull();
    return found as HTMLInputElement;
  });
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  await act(async () => {
    setValue?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

describe('TakeAdvanceModal', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    receiveAdvance.mockReset();
    listAdvances.mockReset();
    listAdvances.mockResolvedValue(listed([]));
    session = { status: 'open' };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const renderModal = async (options: { job: AdvanceJob | undefined } = { job: repairJob }) => {
    const onPrintReceipt = vi.fn();
    await act(async () => {
      root.render(
        <TestHarness role="staff" permissions={['advances:receive']}>
          <TakeAdvanceModal
            opened
            onClose={vi.fn()}
            customer={{ key: 'cust_1', name: 'Nimal Perera' }}
            job={options.job}
            onPrintReceipt={onPrintReceipt}
          />
        </TestHarness>
      );
    });
    return onPrintReceipt;
  };

  it('marks what must be filled in, and nothing that may be left empty', async () => {
    await renderModal();
    await click('Card');
    await vi.waitFor(() => expect(text()).toContain('Last 4 numbers of the card *'));
    expect(text()).toContain('How much is the customer paying now? *');
    expect(text()).toContain('How did the customer pay? *');
    expect(text()).not.toContain('Slip number (optional) *');
    expect(text()).not.toContain('Note (optional) *');
  });

  it('asks for an amount before saving', async () => {
    await renderModal();
    await click('Take Advance');
    await vi.waitFor(() => expect(text()).toMatch(/how much the customer is paying/i));
    expect(receiveAdvance).not.toHaveBeenCalled();
  });

  it('takes a cash advance for the job and offers the receipt', async () => {
    receiveAdvance.mockResolvedValue(saved);
    const onPrint = await renderModal();
    await typeAmount('5000');
    await click('Cash');
    await click('Take Advance');

    await vi.waitFor(() => expect(receiveAdvance).toHaveBeenCalledTimes(1));
    expect(receiveAdvance).toHaveBeenCalledWith({
      customerKey: 'cust_1',
      job: { kind: 'repair', key: 'rep_1' },
      amountCents: 500000,
      paymentMethod: 'cash',
      cardLast4: undefined,
      reference: undefined,
      note: undefined,
    });
    await vi.waitFor(() =>
      expect(document.querySelector('[data-testid="advance-saved"]')).toBeTruthy()
    );
    await click('Print receipt');
    expect(onPrint).toHaveBeenCalledWith(saved);
  });

  it('blocks cash when no shift is open, and Online is switched off', async () => {
    session = null;
    await renderModal();
    await click('Cash');
    await vi.waitFor(() => expect(text()).toContain('Open a shift first'));
    expect(button('Take Advance')?.disabled).toBe(true);
    const online = [...document.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((el) =>
      el.textContent?.includes('Online')
    );
    expect(online?.disabled).toBe(true);
  });

  it('shows the server reason in plain words when saving fails', async () => {
    receiveAdvance.mockRejectedValue({ code: 'ADVANCE_JOB_CLOSED', message: 'x' });
    await renderModal();
    await typeAmount('1000');
    await click('Cash');
    await click('Take Advance');
    await vi.waitFor(() => expect(text()).toMatch(/already billed or closed/i));
  });

  it('shows what the job costs, what was paid and what is left', async () => {
    listAdvances.mockResolvedValue(listed([saved]));
    await renderModal();
    await typeAmount('1000');
    await vi.waitFor(() => {
      expect(summary()).toContain('Job totalRs. 25,000.00');
      expect(summary()).toContain('Paid in advanceRs. 5,000.00');
      expect(summary()).toContain('Left to payRs. 19,000.00');
      expect(summary()).toContain('Shop will holdRs. 6,000.00');
    });
  });

  it('says how much more than the job costs is being paid', async () => {
    await renderModal({ job: { ...repairJob, priceCents: 100_000 } });
    await typeAmount('1500');
    await vi.waitFor(() => expect(summary()).toContain('Rs. 500.00 more than the job costs'));
  });

  it('gives no left-to-pay figure for a job without a price', async () => {
    await renderModal({ job: { ...repairJob, priceCents: 0 } });
    await vi.waitFor(() => expect(summary()).toContain('Not priced yet'));
    expect(summary()).not.toContain('Left to pay');
  });

  it('shows only the held money when there is no job', async () => {
    await renderModal({ job: undefined });
    await typeAmount('200');
    await vi.waitFor(() => expect(summary()).toContain('Shop will holdRs. 200.00'));
    expect(summary()).not.toContain('Job total');
  });

  it('says so when the figures cannot be loaded, and never shows zero for them', async () => {
    listAdvances.mockRejectedValue(new Error('offline'));
    await renderModal();
    await vi.waitFor(() => expect(summary()).toContain('Could not load'), { timeout: 10_000 });
    expect(summary()).not.toContain('Paid in advanceRs.');
  });

  it('moves between the payment methods with the arrow keys', async () => {
    await renderModal();
    await click('Cash');
    await act(async () => {
      button('Cash')?.focus();
      button('Cash')?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
    });
    expect(button('Card')?.getAttribute('aria-checked')).toBe('true');
  });
});
