/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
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

  const show = async (permissions: string[], advances: Advance[] | undefined, canTake = true) => {
    await act(async () => {
      root.render(
        <TestHarness key={permissions.join()} role="staff" permissions={permissions}>
          <AdvancePanel
            title="Advance paid"
            advances={advances}
            loading={false}
            customer={{ key: 'cust_1', name: 'Nimal Perera' }}
            canTake={canTake}
          />
        </TestHarness>
      );
    });
  };

  const text = () => document.body.textContent ?? '';
  const has = (label: string) => document.querySelector(`[aria-label="${label}"]`) !== null;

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
    expect(has('Print receipt')).toBe(true);
  });

  it('keeps refund and keep buttons for those allowed, and hides Take advance when closed', async () => {
    await show(['advances:view', 'advances:receive'], [advance({})], false);
    expect(text()).not.toContain('Take advance');
    expect(has('Pay the money back')).toBe(false);
    expect(has('Keep the money')).toBe(false);

    await show(['advances:view', 'advances:refund', 'advances:forfeit'], [advance({})]);
    expect(has('Pay the money back')).toBe(true);
    expect(has('Keep the money')).toBe(true);
    expect(has('Cancel this advance')).toBe(true);
  });

  it('offers no cancel for an advance already used on a bill', async () => {
    await show(
      ['advances:view', 'advances:refund'],
      [advance({ appliedCents: 100000, remainingCents: 400000 })]
    );
    expect(has('Pay the money back')).toBe(true);
    expect(has('Cancel this advance')).toBe(false);
  });
});
