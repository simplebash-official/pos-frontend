import { formatMoney } from '@/shared/calculations/currency';
import { t } from '@/shared/i18n/t';
import { getErrorMessage } from '@/shared/lib/error';
import type { ApiError } from '@/shared/types/common';
import type { Advance, AdvanceMethod, AdvancePaymentInput, AdvanceStatus } from '../types';

export const ADVANCE_METHODS: readonly AdvanceMethod[] = ['cash', 'card', 'online'];

export const methodLabel = (method: AdvanceMethod): string => {
  switch (method) {
    case 'cash':
      return t('Cash');
    case 'card':
      return t('Card');
    case 'online':
      return t('Online');
  }
};

export interface StatusLook {
  label: string;
  /** A meaning colour from the theme (`ok`, `busy`, `warn`, `error`, `idle`). */
  color: 'ok' | 'busy' | 'warn' | 'error' | 'idle';
}

/** The word and colour for where an advance stands. */
export const statusLook = (status: AdvanceStatus): StatusLook => {
  switch (status) {
    case 'held':
      return { label: t('Held'), color: 'busy' };
    case 'partly_used':
      return { label: t('Partly used'), color: 'busy' };
    case 'used':
      return { label: t('Used on a bill'), color: 'ok' };
    case 'refunded':
      return { label: t('Paid back'), color: 'idle' };
    case 'forfeited':
      return { label: t('Kept by the shop'), color: 'warn' };
    case 'reversed':
      return { label: t('Cancelled'), color: 'idle' };
    case 'over_applied':
      return { label: t('Used too much'), color: 'error' };
  }
};

/** An advance that still holds money for the customer. */
export const isHeld = (advance: Advance): boolean => advance.remainingCents > 0;

/** What the shop still holds across these advances. */
export const heldTotal = (advances: readonly Advance[]): number =>
  advances.reduce((sum, advance) => sum + Math.max(0, advance.remainingCents), 0);

const ERROR_WORDS: Record<string, () => string> = {
  ADVANCE_OTHER_CUSTOMER: () =>
    t('This advance belongs to another customer, so it cannot pay this bill.'),
  ADVANCE_EXCEEDS_REMAINING: () => t('That is more than is left of this advance.'),
  ADVANCE_EXCEEDS_TOTAL: () => t('The advances are more than the bill comes to.'),
  ADVANCE_LISTED_TWICE: () => t('The same advance is on the bill twice.'),
  ADVANCE_NOT_FOUND: () => t('This advance could not be found.'),
  ADVANCE_JOB_CLOSED: () =>
    t('That job is already billed or closed, so no advance can be taken for it.'),
  ADVANCE_NOT_REVERSIBLE: () =>
    t('This advance has already been used or settled, so it cannot be cancelled.'),
  ADVANCE_ALREADY_REVERSED: () => t('This advance was already cancelled.'),
  CUSTOMER_HAS_HELD_ADVANCE: () =>
    t('This customer still has money held for them. Pay it back or keep it first.'),
  DRAWER_CASH_EXCEEDED: () => t('The drawer does not hold that much cash.'),
};

/** A plain-language message for a failed advance request. */
export const advanceErrorMessage = (error: unknown): string => {
  const code = (error as Partial<ApiError> | null)?.code;
  if (code !== undefined && code in ERROR_WORDS) return ERROR_WORDS[code]();
  return getErrorMessage(error, t('Something went wrong. Please try again.'));
};

export interface ReceiveForm {
  amountCents: number;
  method: AdvanceMethod | null;
  cardLast4: string;
  reference: string;
  note: string;
}

export const emptyReceiveForm = (): ReceiveForm => ({
  amountCents: 0,
  method: null,
  cardLast4: '',
  reference: '',
  note: '',
});

const optionalText = (text: string): string | undefined => {
  const trimmed = text.trim();
  return trimmed === '' ? undefined : trimmed;
};

/** The payment to send for a form that `receiveProblem` has passed. */
export const toAdvancePayment = (form: ReceiveForm): AdvancePaymentInput => {
  if (form.method === null) {
    throw new Error('An advance cannot be sent without how it was paid.');
  }
  return {
    amountCents: form.amountCents,
    paymentMethod: form.method,
    cardLast4: form.method === 'card' ? form.cardLast4 : undefined,
    reference: form.method === 'cash' ? undefined : optionalText(form.reference),
    note: optionalText(form.note),
  };
};

/** What to fix before the advance can be taken, or null when it is ready. */
export const receiveProblem = (form: ReceiveForm): string | null => {
  if (form.amountCents <= 0) return t('Enter how much the customer is paying.');
  if (form.method === null) return t('Choose how the customer paid.');
  if (form.method === 'card' && !/^\d{4}$/.test(form.cardLast4)) {
    return t('Enter the last 4 numbers of the card.');
  }
  if (form.method === 'online' && form.reference.trim() === '') {
    return t('Enter the reference number of the online payment.');
  }
  if (form.note.length > 200) return t('The note can be at most 200 letters.');
  return null;
};

export interface RefundForm {
  amountCents: number;
  reason: string;
  reference: string;
}

/** What to fix before paying money back, or null when it is ready. */
export const refundProblem = (
  form: RefundForm,
  advance: Pick<Advance, 'paymentMethod' | 'remainingCents'>
): string | null => {
  if (form.amountCents <= 0) return t('Enter how much to pay back.');
  if (form.amountCents > advance.remainingCents)
    return t('That is more than is left of this advance.');
  if (form.reason.trim() === '') return t('Say why the money is being paid back.');
  if (form.reason.length > 200) return t('The reason can be at most 200 letters.');
  if (advance.paymentMethod !== 'cash' && form.reference.trim() === '') {
    return t('Enter the reference number of the refund.');
  }
  return null;
};

/** What to fix before keeping the money, or null when it is ready. */
export const forfeitProblem = (
  form: { amountCents: number; reason: string },
  advance: Pick<Advance, 'remainingCents'>
): string | null => {
  if (form.amountCents <= 0) return t('Enter how much the shop keeps.');
  if (form.amountCents > advance.remainingCents)
    return t('That is more than is left of this advance.');
  if (form.reason.trim() === '') return t('Say why the shop keeps the money.');
  if (form.reason.length > 200) return t('The reason can be at most 200 letters.');
  return null;
};

/**
 * Where the money of these advances went, apart from what is still held. Only the parts that are
 * not zero, so that received less these is what is held.
 */
export const spentParts = (advances: readonly Advance[]): { label: string; cents: number }[] => {
  const sum = (pick: (advance: Advance) => number): number =>
    advances.reduce((total, advance) => total + pick(advance), 0);
  return [
    { label: t('Used'), cents: sum((a) => a.appliedCents) },
    { label: t('Paid back'), cents: sum((a) => a.refundedCents) },
    { label: t('Kept by the shop'), cents: sum((a) => a.forfeitedCents) },
    { label: t('Cancelled'), cents: sum((a) => a.reversedCents) },
  ].filter((part) => part.cents !== 0);
};

export interface AdvanceTotal {
  cents: number;
  /** What the figure is. */
  label: string;
  /** How the figure came about; `null` while nothing was used or paid back. */
  breakdown: string | null;
}

/** The total row of the "Advance paid" card: everything paid, or what is left of it. */
export const advanceTotal = (advances: readonly Advance[], heldLabel: string): AdvanceTotal => {
  const paid = advances.reduce((sum, advance) => sum + advance.amountCents, 0);
  const spent = spentParts(advances);
  if (spent.length === 0) {
    const label = advances.length === 0 ? t('Nothing paid yet') : t('Total paid');
    return { cents: paid, label, breakdown: null };
  }
  return {
    cents: heldTotal(advances),
    label: heldLabel,
    breakdown: [{ label: t('Paid'), cents: paid }, ...spent]
      // A line breaks between the parts, never inside one.
      .map((part) => `${part.label} ${formatMoney(part.cents)}`.replaceAll(' ', '\u00a0'))
      .join(' · '),
  };
};

/** The most one advance can pay on a bill: what it holds, and what the bill still asks for. */
export const applicableCents = (advance: Advance, stillDueCents: number): number =>
  Math.max(0, Math.min(advance.remainingCents, stillDueCents));
