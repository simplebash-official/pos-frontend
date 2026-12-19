/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import type { Advance } from '../../types';
import { TakeAdvanceModal } from '../TakeAdvanceModal';

const receiveAdvance = vi.fn();
vi.mock('../../api/advancesApi', () => ({
  receiveAdvance: (input: unknown) => receiveAdvance(input),
  listAdvances: () =>
    Promise.resolve({ advances: [], total: 0, page: 1, limit: 100, totalPages: 0 }),
}));

let session: { status: string } | null = { status: 'open' };
vi.mock('@/features/billing/hooks/useRegisterSession', () => ({
  useCurrentSession: () => ({ session }),
}));
vi.mock('@/features/billing/hooks/useCashLookups', () => ({
  useCashSettings: () => ({ data: { quickAmountsCents: [100000, 500000] } }),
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

installDrawerTestEnv();

// jsdom has no font loading API; Mantine's growing inputs listen to it.
if (!('fonts' in document)) {
  Object.defineProperty(document, 'fonts', {
    value: { addEventListener: () => undefined, removeEventListener: () => undefined },
  });
}

const text = () => document.body.textContent ?? '';
const button = (label: string) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent === label) as
    HTMLButtonElement | undefined;
const click = async (label: string) => {
  const target = await vi.waitFor(() => {
    const found = button(label);
    expect(found).toBeDefined();
    return found as HTMLButtonElement;
  });
  await act(async () => target.click());
};

describe('TakeAdvanceModal', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    receiveAdvance.mockReset();
    session = { status: 'open' };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const renderModal = async () => {
    const onPrintReceipt = vi.fn();
    await act(async () => {
      root.render(
        <TestHarness role="staff" permissions={['advances:receive']}>
          <TakeAdvanceModal
            opened
            onClose={vi.fn()}
            customer={{ key: 'cust_1', name: 'Nimal Perera' }}
            job={{ kind: 'repair', key: 'rep_1', ticketNumber: 'REP-0001' }}
            onPrintReceipt={onPrintReceipt}
          />
        </TestHarness>
      );
    });
    return onPrintReceipt;
  };

  it('asks for an amount before saving', async () => {
    await renderModal();
    await click('Take Advance');
    await vi.waitFor(() => expect(text()).toMatch(/how much the customer is paying/i));
    expect(receiveAdvance).not.toHaveBeenCalled();
  });

  it('takes a cash advance for the job and offers the receipt', async () => {
    receiveAdvance.mockResolvedValue(saved);
    const onPrint = await renderModal();
    await click('5,000.00');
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

  it('blocks cash when no shift is open but not an online payment', async () => {
    session = null;
    await renderModal();
    await click('Cash');
    await vi.waitFor(() => expect(text()).toContain('Open a shift first'));
    expect(button('Take Advance')?.disabled).toBe(true);
    await click('Online');
    await vi.waitFor(() => expect(text()).not.toContain('Open a shift first'));
  });

  it('shows the server reason in plain words when saving fails', async () => {
    receiveAdvance.mockRejectedValue({ code: 'ADVANCE_JOB_CLOSED', message: 'x' });
    await renderModal();
    await click('1,000.00');
    await click('Cash');
    await click('Take Advance');
    await vi.waitFor(() => expect(text()).toMatch(/already billed or closed/i));
  });
});
