// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import type { HeldAdvanceSummary } from '../../types';
import { HeldAdvancesPage } from '../HeldAdvancesPage';

let summary: HeldAdvanceSummary;
vi.mock('../../hooks/useAdvances', () => ({
  useHeldAdvanceSummary: () => ({ data: summary, isLoading: false, isError: false }),
}));

beforeAll(() => installDrawerTestEnv());

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

const mount = () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <TestHarness role="manager" permissions={[]}>
        <HeldAdvancesPage />
      </TestHarness>
    )
  );
  return host;
};

describe('HeldAdvancesPage', () => {
  it('lists customers and ageing, with no warning when nothing is over-used', () => {
    summary = {
      totalHeldCents: 15000,
      advanceCount: 2,
      customers: [
        {
          customerKey: 'c1',
          customerName: 'Nimal',
          heldCents: 15000,
          advanceCount: 2,
          oldestReceivedAt: '2026-12-01T08:00:00Z',
        },
      ],
      ageing: [{ fromDays: 0, toDays: 7, heldCents: 15000, advanceCount: 2 }],
      overApplied: [],
    };
    const text = mount().textContent;
    expect(text).toContain('Nimal');
    expect(text).toContain('0 - 7');
    expect(text).not.toContain('Used more than was paid');
  });

  it('warns about an advance used more than it held', () => {
    summary = {
      totalHeldCents: 0,
      advanceCount: 0,
      customers: [],
      ageing: [],
      overApplied: [{ advanceNumber: 'ADV-000007' } as never],
    };
    const text = mount().textContent;
    expect(text).toContain('Used more than was paid');
    expect(text).toContain('ADV-000007');
  });
});
