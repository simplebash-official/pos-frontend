// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import type { PaymentRecord } from '@/features/billing/api/paymentsApi';
import { formatDateTime } from '@/shared/lib/date';
import { InvoicePaymentsPanel } from '../InvoicePaymentsPanel';

const RECEIVED = '2026-12-10T09:30:00Z';
const BILLED = '2026-12-16T08:00:00Z';

let result: { data?: { advance: { key: string; receivedAt: string } }; isError: boolean };
vi.mock('@/features/advances', () => ({
  useAdvancesByKey: (keys: string[]) => keys.map(() => result),
}));

beforeAll(() => installDrawerTestEnv());

let root: Root | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

const payment = (id: string, advanceKey?: string): PaymentRecord => ({
  id,
  invoiceId: 'inv_1',
  amountCents: 1000,
  paymentMethod: advanceKey === undefined ? 'cash' : 'advance',
  advanceKey,
  recordedBy: 'T',
  recordedAt: BILLED,
});

const mount = () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() =>
    root?.render(
      <TestHarness role="manager" permissions={[]}>
        <InvoicePaymentsPanel
          payments={[payment('p1'), payment('p2', 'adv_1')]}
          remainingCents={0}
        />
      </TestHarness>
    )
  );
  return host.textContent;
};

describe('InvoicePaymentsPanel', () => {
  it('dates an advance by when it was paid, and lists it first', () => {
    result = { data: { advance: { key: 'adv_1', receivedAt: RECEIVED } }, isError: false };
    const text = mount();
    expect(text.indexOf(formatDateTime(RECEIVED))).toBeGreaterThan(-1);
    expect(text.indexOf(formatDateTime(RECEIVED))).toBeLessThan(
      text.indexOf(formatDateTime(BILLED))
    );
  });

  it('says so when the advance cannot be loaded, rather than showing the bill time', () => {
    result = { isError: true };
    const text = mount();
    expect(text).toContain('Could not load when this was paid');
    expect(text.split(formatDateTime(BILLED))).toHaveLength(2);
  });
});
