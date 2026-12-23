import { describe, expect, it } from 'vitest';
import type { LedgerSummary } from '../../types';
import { balanceLook, billStatus, paymentMethodName, signedMoney } from '../ledgerView';

const summary = (over: Partial<LedgerSummary>): LedgerSummary => ({
  balanceDueCents: 600_000,
  overdueCents: 0,
  unpaidBillCount: 1,
  ...over,
});

describe('the customer ledger in words', () => {
  it('turns red only once a due date has passed', () => {
    expect(balanceLook(summary({ overdueCents: 200_000 }))).toEqual({
      color: 'error',
      hint: 'Rs. 2,000.00 overdue',
    });
    expect(balanceLook(summary({ nextDueDate: '2026-12-28' }))).toEqual({
      color: 'warn',
      hint: 'Next due 28 Dec 2026',
    });
    expect(balanceLook(summary({}))).toEqual({ color: 'warn', hint: 'No due date' });
    expect(balanceLook(summary({ balanceDueCents: 0, unpaidBillCount: 0 }))).toEqual({
      color: 'ok',
      hint: 'Nothing to pay',
    });
  });

  it('says overdue before partly paid', () => {
    expect(billStatus({ status: 'partially_paid', isOverdue: true }).label).toBe('Overdue');
    expect(billStatus({ status: 'partially_paid', isOverdue: false }).label).toBe('Partly Paid');
    expect(billStatus({ status: 'paid', isOverdue: false })).toEqual({
      color: 'ok',
      label: 'Paid',
    });
    expect(billStatus({ status: 'voided', isOverdue: false }).label).toBe('Voided');
  });

  it('always signs a change and names the method', () => {
    expect(signedMoney(1_200_000)).toBe('+Rs. 12,000.00');
    expect(signedMoney(-400_000)).toBe('−Rs. 4,000.00');
    expect(paymentMethodName('cash')).toBe('Cash');
    expect(paymentMethodName('advance')).toBe('Advance');
  });
});
