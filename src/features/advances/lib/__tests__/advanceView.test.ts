import { describe, expect, it } from 'vitest';
import type { Advance } from '../../types';
import {
  advanceErrorMessage,
  advanceTotal,
  applicableCents,
  emptyReceiveForm,
  forfeitProblem,
  heldTotal,
  receiveProblem,
  refundProblem,
  statusLook,
} from '../advanceView';

const advance = (changes: Partial<Advance>): Advance => ({
  id: 'a',
  key: 'adv_1',
  advanceNumber: 'ADV-000001',
  customerKey: 'cust_1',
  customerNameSnapshot: 'Nimal',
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
  ...changes,
});

describe('receiveProblem', () => {
  it('asks for an amount, then a way of paying', () => {
    expect(receiveProblem(emptyReceiveForm())).toMatch(/how much/i);
    expect(receiveProblem({ ...emptyReceiveForm(), amountCents: 100 })).toMatch(
      /how the customer paid/i
    );
  });

  it('needs the last four card numbers for a card', () => {
    const form = { ...emptyReceiveForm(), amountCents: 100, method: 'card' as const };
    expect(receiveProblem(form)).toMatch(/last 4/i);
    expect(receiveProblem({ ...form, cardLast4: '4242' })).toBeNull();
  });

  it('needs a reference for an online payment but not for cash', () => {
    const online = { ...emptyReceiveForm(), amountCents: 100, method: 'online' as const };
    expect(receiveProblem(online)).toMatch(/reference/i);
    expect(receiveProblem({ ...online, reference: 'TX1' })).toBeNull();
    expect(receiveProblem({ ...online, method: 'cash' })).toBeNull();
  });
});

describe('refund and forfeit', () => {
  it('refuses more than is left and a missing reason', () => {
    const held = advance({ remainingCents: 1000 });
    expect(refundProblem({ amountCents: 2000, reason: 'x', reference: '' }, held)).toMatch(
      /more than/i
    );
    expect(refundProblem({ amountCents: 500, reason: ' ', reference: '' }, held)).toMatch(/why/i);
    expect(
      refundProblem({ amountCents: 500, reason: 'Job cancelled', reference: '' }, held)
    ).toBeNull();
  });

  it('asks for a reference when a card or online advance is paid back', () => {
    const card = advance({ paymentMethod: 'card', remainingCents: 1000 });
    expect(refundProblem({ amountCents: 500, reason: 'r', reference: '' }, card)).toMatch(
      /reference/i
    );
    expect(refundProblem({ amountCents: 500, reason: 'r', reference: 'RF1' }, card)).toBeNull();
  });

  it('keeps only what is held', () => {
    expect(forfeitProblem({ amountCents: 1500, reason: 'r' }, { remainingCents: 1000 })).toMatch(
      /more than/i
    );
    expect(
      forfeitProblem({ amountCents: 1000, reason: 'No show' }, { remainingCents: 1000 })
    ).toBeNull();
  });
});

describe('advanceTotal', () => {
  const total = (...advances: Advance[]) => advanceTotal(advances, 'Held for this job');

  it('says nothing was paid', () => {
    expect(total()).toEqual({ cents: 0, label: 'Nothing paid yet', breakdown: null });
  });

  it('is everything paid while none of it was used', () => {
    expect(total(advance({}), advance({ amountCents: 100000, remainingCents: 100000 }))).toEqual({
      cents: 600000,
      label: 'Total paid',
      breakdown: null,
    });
  });

  it('is what is still held once some was used, paid back or cancelled', () => {
    expect(
      total(
        advance({ appliedCents: 200000, remainingCents: 300000 }),
        advance({ amountCents: 100000, refundedCents: 100000, remainingCents: 0 }),
        advance({ amountCents: 50000, reversedCents: 50000, remainingCents: 0 })
      )
    ).toEqual({
      cents: 300000,
      label: 'Held for this job',
      breakdown: [
        'Paid Rs. 6,500.00',
        'Used Rs. 2,000.00',
        'Paid back Rs. 1,000.00',
        'Cancelled Rs. 500.00',
      ]
        .map((part) => part.replaceAll(' ', '\u00a0'))
        .join(' · '),
    });
  });

  it('holds nothing when it was all paid back', () => {
    expect(total(advance({ refundedCents: 500000, remainingCents: 0 }))).toMatchObject({
      cents: 0,
      label: 'Held for this job',
    });
  });
});

describe('amounts and words', () => {
  it('limits an advance to what is held and what the bill still asks', () => {
    expect(applicableCents(advance({ remainingCents: 5000 }), 3000)).toBe(3000);
    expect(applicableCents(advance({ remainingCents: 2000 }), 3000)).toBe(2000);
    expect(applicableCents(advance({ remainingCents: 2000 }), 0)).toBe(0);
  });

  it('adds up what is held and ignores an over-used advance', () => {
    expect(heldTotal([advance({ remainingCents: 1000 }), advance({ remainingCents: -200 })])).toBe(
      1000
    );
  });

  it('shows an over-used advance in the error colour', () => {
    expect(statusLook('over_applied').color).toBe('error');
  });

  it('turns a known code into plain words and keeps other messages', () => {
    expect(advanceErrorMessage({ code: 'ADVANCE_OTHER_CUSTOMER', message: 'x' })).toMatch(
      /another customer/i
    );
    expect(advanceErrorMessage({ code: 'SOMETHING', message: 'Shift is closed' })).toBe(
      'Shift is closed'
    );
  });
});
