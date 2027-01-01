// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import type { Advance } from '../../types';
import { CancelWithAdvanceModal } from '../CancelWithAdvanceModal';

let advances: Advance[] = [];
vi.mock('../../hooks/useAdvances', () => ({
  useJobAdvances: () => ({ data: { advances, total: advances.length } }),
}));

beforeAll(() => installDrawerTestEnv());

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

const held = {
  key: 'a1',
  advanceNumber: 'ADV-000001',
  amountCents: 5000,
  remainingCents: 5000,
  paymentMethod: 'cash',
  receivedAt: '2026-12-10T09:30:00Z',
  status: 'held',
  appliedCents: 0,
  refundedCents: 0,
  forfeitedCents: 0,
  reversedCents: 0,
} as unknown as Advance;

const mount = (jobKey: string | null, onCancelJob = vi.fn(), onClose = vi.fn()) => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <TestHarness role="manager" permissions={[]}>
        <CancelWithAdvanceModal jobKey={jobKey} onCancelJob={onCancelJob} onClose={onClose} />
      </TestHarness>
    )
  );
  return { onCancelJob, onClose };
};

const button = (log: string) => document.querySelector<HTMLButtonElement>(`[data-log-id="${log}"]`);

describe('CancelWithAdvanceModal', () => {
  it('stays closed without a job', () => {
    advances = [held];
    mount(null);
    expect(document.body.textContent).not.toContain('This job has money held');
  });

  it('says the money stays held and cancels only when asked', async () => {
    advances = [held];
    const { onCancelJob } = mount('rep_1');
    await vi.waitFor(() => expect(button('advances.cancel-job')).not.toBeNull());
    // The line is open already: its number and actions show without a tap.
    expect(document.body.textContent).toContain('ADV-000001');
    expect(button('advances.open-actions')).not.toBeNull();
    expect(document.body.textContent).toContain('Keep Money Held');
    expect(onCancelJob).not.toHaveBeenCalled();
    act(() => button('advances.cancel-job')?.click());
    expect(onCancelJob).toHaveBeenCalledTimes(1);
  });
});
