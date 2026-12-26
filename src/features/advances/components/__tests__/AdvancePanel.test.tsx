/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { tokenizeQuery } from '@/shared/lib/search';
import type { Advance } from '../../types';
import { AdvancePanel } from '../AdvancePanel';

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

  const show = async (
    permissions: string[],
    advances: Advance[] | undefined,
    canTake = true,
    look?: string
  ) => {
    await act(async () => {
      root.render(
        <TestHarness key={permissions.join()} role="staff" permissions={permissions}>
          <AdvancePanel
            title="Advance paid"
            advances={advances}
            loading={false}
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

  const text = () => document.body.textContent ?? '';
  const button = (name: string) =>
    Array.from(document.querySelectorAll<HTMLElement>('button, [role="menuitem"]')).find(
      (el) => el.getAttribute('aria-label') === name || el.textContent === name
    );
  const has = (name: string) => button(name) !== undefined;
  const openMenu = async () => {
    await act(async () => button('More actions')?.click());
    // The dropdown is mounted by a transition, a tick after the click.
    await act(async () => new Promise((resolve) => setTimeout(resolve, 200)));
  };

  it('shows nothing without permission to view advances', async () => {
    await show(['advances:receive'], [advance({})]);
    expect(text()).not.toContain('Advance paid');
  });

  it('says plainly when nothing was paid in advance', async () => {
    await show(['advances:view'], []);
    expect(text()).toContain('No money has been paid in advance yet.');
  });

  it('lists each advance with its date, time, way of paying and who took it', async () => {
    await show(
      ['advances:view', 'advances:receive'],
      [advance({ appliedCents: 200000, remainingCents: 300000, status: 'partly_used' })]
    );
    expect(text()).toContain('ADV-000001');
    expect(text()).toMatch(/15 Dec 2026, \d{2}:\d{2} (AM|PM)/);
    expect(text()).toContain('Cash');
    expect(text()).toContain('Kamal');
    expect(text()).toContain('Partly used');
    expect(text()).toContain('Take advance');
    expect(has('Receipt')).toBe(true);
  });

  it('keeps refund and keep actions for those allowed, and hides Take advance when closed', async () => {
    await show(['advances:view', 'advances:receive'], [advance({})], false);
    expect(text()).not.toContain('Take advance');
    expect(has('Pay back')).toBe(false);
    expect(has('More actions')).toBe(false);

    await show(['advances:view', 'advances:refund', 'advances:forfeit'], [advance({})]);
    expect(has('Pay back')).toBe(true);
    await openMenu();
    expect(has('Keep the money')).toBe(true);
    expect(has('Cancel this advance')).toBe(true);
  });

  it('counts money paid back, so the figures add up to what is held', async () => {
    await show(
      ['advances:view'],
      [advance({ refundedCents: 100000, remainingCents: 400000, status: 'partly_used' })]
    );
    expect(text()).toContain('Received Rs. 5,000.00 · Paid back Rs. 1,000.00');
    expect(text()).toContain('Paid back Rs. 1,000.00 · Held Rs. 4,000.00');
    expect(text()).not.toContain('Used Rs.');
  });

  it('hides advances that do not match, and still counts them in the totals', async () => {
    const both = [
      advance({}),
      advance({ key: 'adv_2', advanceNumber: 'ADV-000002', paymentMethod: 'card' }),
    ];
    await show(['advances:view'], both, true, 'card 5000');
    expect(text()).toContain('ADV-000002');
    expect(text()).not.toContain('ADV-000001');
    expect(text()).toContain('Received Rs. 10,000.00');
    await show(['advances:view'], both, true, 'zzz');
    expect(text()).toContain('nothing found');
    expect(text()).toContain('Received Rs. 10,000.00');
  });

  it('offers no cancel for an advance already used on a bill', async () => {
    await show(
      ['advances:view', 'advances:refund', 'advances:forfeit'],
      [advance({ appliedCents: 100000, remainingCents: 400000 })]
    );
    expect(has('Pay back')).toBe(true);
    await openMenu();
    expect(has('Keep the money')).toBe(true);
    expect(has('Cancel this advance')).toBe(false);
  });
});
