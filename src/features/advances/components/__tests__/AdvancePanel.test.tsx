/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { tokenizeQuery } from '@/shared/lib/search';
import type { Advance } from '../../types';
import { AdvancePanel, type AdvancePanelProps } from '../AdvancePanel';

installDrawerTestEnv();

const advance = (changes: Partial<Advance>): Advance => ({
  id: 'a',
  key: 'adv_1',
  advanceNumber: 'ADV-000001',
  customerKey: 'cust_1',
  customerNameSnapshot: 'Nimal Perera',
  amountCents: 500000,
  paymentMethod: 'cash',
  receivedByNameSnapshot: 'Kamal',
  receivedAt: '2026-12-15T04:30:00Z',
  appliedCents: 0,
  refundedCents: 0,
  forfeitedCents: 0,
  reversedCents: 0,
  remainingCents: 500000,
  status: 'held',
  version: 1,
  createdAt: '2026-12-15T04:30:00Z',
  ...changes,
});

describe('AdvancePanel', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const refetch = vi.fn();
  const read = (advances: Advance[]): AdvancePanelProps['query'] => ({
    data: { advances, total: advances.length, page: 1, limit: 100, totalPages: 1 },
    isError: false,
    error: null,
    isFetching: false,
    refetch,
  });

  const showQuery = async (
    permissions: string[],
    query: AdvancePanelProps['query'],
    canTake = true,
    look?: string
  ) => {
    await act(async () => {
      root.render(
        <TestHarness key={permissions.join()} role="staff" permissions={permissions}>
          <AdvancePanel
            title="Advance paid"
            query={query}
            customer={{ key: 'cust_1', name: 'Nimal Perera' }}
            canTake={canTake}
            heldLabel="Held for this job"
            search={
              look === undefined
                ? undefined
                : { terms: tokenizeQuery(look), nothingFound: 'nothing found' }
            }
          />
        </TestHarness>
      );
    });
  };
  const show = (permissions: string[], advances: Advance[], canTake = true, look?: string) =>
    showQuery(permissions, read(advances), canTake, look);

  const text = () => (document.body.textContent ?? '').replaceAll('\u00a0', ' ');
  const button = (name: string) =>
    Array.from(document.querySelectorAll<HTMLElement>('button, [role="menuitem"]')).find(
      (el) => (el.querySelector('p')?.textContent ?? el.textContent) === name
    );
  const has = (name: string) => button(name) !== undefined;
  const lines = () =>
    Array.from(container.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')).filter(
      (el) => el.classList.contains('drawer-box-row')
    );
  const openLine = (index: number) => act(async () => lines()[index].click());
  const takeButton = () =>
    container.querySelector<HTMLButtonElement>('[data-log-id="advances.open-take"]');
  const openMenu = async () => {
    await act(async () => button('Actions')?.click());
    // The dropdown is mounted by a transition, a tick after the click.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 200)));
  };

  it('shows nothing without permission to view advances', async () => {
    await show(['advances:receive'], [advance({})]);
    expect(text()).not.toContain('Advance paid');
  });

  it('says plainly when nothing was paid in advance', async () => {
    await show(['advances:view', 'advances:receive'], []);
    expect(lines()).toHaveLength(0);
    expect(text()).toContain('Nothing paid yetRs. 0.00');
    expect(takeButton()?.textContent).toBe('Take advance');
  });

  it('lists the advances oldest first with the total under them', async () => {
    await show(
      ['advances:view', 'advances:receive'],
      [
        advance({ key: 'adv_2', paymentMethod: 'card', receivedAt: '2026-12-17T04:30:00Z' }),
        advance({}),
      ]
    );
    expect(lines().map((line) => line.textContent)).toEqual([
      '15 Dec 2026, CashRs. 5,000.00',
      '17 Dec 2026, CardRs. 5,000.00',
    ]);
    expect(text()).toContain('Total paidRs. 10,000.00');
    expect(takeButton()?.textContent).toBe('Take another advance');
  });

  it('opens a line in place to show the time, the number, who took it and one Actions button', async () => {
    await show(
      ['advances:view'],
      [advance({ appliedCents: 200000, remainingCents: 300000, status: 'partly_used' })]
    );
    expect(lines()[0].textContent).toContain('Partly used');
    expect(lines()[0].getAttribute('aria-expanded')).toBe('false');
    expect(has('Actions')).toBe(false);
    expect(text()).not.toContain('Kamal');

    await openLine(0);
    expect(lines()[0].getAttribute('aria-expanded')).toBe('true');
    expect(text()).toMatch(
      /Time\d{2}:\d{2} (AM|PM)Advance no\.ADV-000001Recorded byKamalUsedRs\. 2,000\.00HeldRs\. 3,000\.00Actions/
    );
    expect(has('Receipt')).toBe(false);

    await openLine(0);
    expect(has('Actions')).toBe(false);
  });

  it('opens the window to take an advance from the button under the total', async () => {
    await show(['advances:view', 'advances:receive'], []);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    await act(async () => takeButton()?.click());
    await act(async () => {
      await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull());
    });
  });

  it('takes nothing on a closed job or without permission, and still shows the total', async () => {
    await show(['advances:view', 'advances:receive'], [advance({})], false);
    expect(takeButton()).toBeNull();
    expect(text()).toContain('Total paidRs. 5,000.00');
    expect(text()).not.toContain('Take another advance');
    await show(['advances:view'], [advance({})]);
    expect(takeButton()).toBeNull();
  });

  it('keeps pay back, keep and cancel for those allowed', async () => {
    await show(['advances:view', 'advances:receive'], [advance({})]);
    await openLine(0);
    await openMenu();
    expect(has('Receipt')).toBe(true);
    expect(has('Pay back')).toBe(false);
    expect(has('Keep the money')).toBe(false);
    expect(has('Cancel this advance')).toBe(false);
    expect(document.querySelector('.mantine-Menu-divider')).toBeNull();

    await show(['advances:view', 'advances:refund', 'advances:forfeit'], [advance({})]);
    await openLine(0);
    await openMenu();
    expect(has('Pay back')).toBe(true);
    expect(has('Keep the money')).toBe(true);
    expect(has('Cancel this advance')).toBe(true);
    expect(text()).toContain('Return the money to the customer');
  });

  it('shows no amount while the advances are loading', async () => {
    await showQuery(['advances:view', 'advances:receive'], {
      data: undefined,
      isError: false,
      error: null,
      isFetching: true,
      refetch,
    });
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(text()).not.toContain('Rs.');
  });

  it('says that the read failed instead of showing nothing paid, and tries again', async () => {
    await showQuery(['advances:view', 'advances:receive'], {
      data: undefined,
      isError: true,
      error: new Error('No connection'),
      isFetching: false,
      refetch,
    });
    expect(text()).toContain('Could not load the advances: No connection');
    expect(text()).not.toContain('Rs.');
    expect(takeButton()).toBeNull();
    await act(async () => button('Try again')?.click());
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('counts money paid back, so the figures add up to what is held', async () => {
    await show(
      ['advances:view'],
      [advance({ refundedCents: 100000, remainingCents: 400000, status: 'partly_used' })]
    );
    expect(text()).toContain(
      'Held for this jobRs. 4,000.00Paid Rs. 5,000.00 · Paid back Rs. 1,000.00'
    );
    await openLine(0);
    expect(text()).toContain('Paid backRs. 1,000.00HeldRs. 4,000.00');
    expect(text()).not.toContain('UsedRs.');
  });

  it('hides advances that do not match, and still counts them in the totals', async () => {
    const both = [
      advance({}),
      advance({ key: 'adv_2', advanceNumber: 'ADV-000002', paymentMethod: 'card' }),
    ];
    await show(['advances:view'], both, true, 'card 5000');
    expect(text()).toContain('ADV-000002');
    expect(text()).not.toContain('ADV-000001');
    // Open without a tap, so a match in the details is seen.
    expect(lines()[0].getAttribute('aria-expanded')).toBe('true');
    expect(text()).toContain('Total paidRs. 10,000.00');
    await show(['advances:view'], both, true, 'zzz');
    expect(text()).toContain('nothing found');
    expect(text()).toContain('Total paidRs. 10,000.00');
  });

  it('offers no cancel for an advance already used on a bill', async () => {
    await show(
      ['advances:view', 'advances:refund', 'advances:forfeit'],
      [advance({ appliedCents: 100000, remainingCents: 400000 })]
    );
    await openLine(0);
    await openMenu();
    expect(has('Pay back')).toBe(true);
    expect(has('Keep the money')).toBe(true);
    expect(has('Cancel this advance')).toBe(false);
  });
});
