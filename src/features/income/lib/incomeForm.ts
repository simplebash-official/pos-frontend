// The Income form's state and rules, free of React so they can be tested on their own. The server
// enforces every rule again; these say what is wrong in plain words before anything is sent.

import { t } from '@/shared/i18n/t';
import { isDay } from '@/features/expenses/lib/expenseForm';
import { ITEM_DESCRIPTION_MAX } from '@/features/expenses/lib/itemDescription';
import type { CreateCashMovementInput } from '@/features/billing/types';
import type { CreateIncomeInput, ReceivedInto } from '../types';

export interface IncomeFormState {
  date: string;
  categoryKey: string | null;
  payeeKey: string | null;
  /** A name typed instead of picking a saved payer. */
  payeeName: string;
  amountCents: number;
  /** Chosen on purpose; `null` until the person says where the money went. */
  receivedInto: ReceivedInto | null;
  /** What the money was received for, in the person's own words. */
  itemDescription: string;
  referenceNo: string;
  note: string;
}

/** The register an income put into the drawer is added to. */
export interface DrawerTarget {
  terminalId: string;
  /** The open shift, or `undefined` between shifts. */
  sessionKey: string | undefined;
}

/** What saving an income sends: a ledger entry, or an add-cash movement for the drawer. */
export type IncomeSubmission =
  { kind: 'ledger'; input: CreateIncomeInput } | { kind: 'drawer'; input: CreateCashMovementInput };

const MOVEMENT_NOTE_MAX = 200;

/** A drawer movement has no description of its own: its note says what it was for, then the note. */
const drawerNote = (form: IncomeFormState): string =>
  [form.itemDescription.trim(), form.note.trim()].filter((part) => part !== '').join(' — ');

/** A new income dated `today`, with nothing chosen yet. */
export const emptyIncomeForm = (today: string): IncomeFormState => ({
  date: today,
  categoryKey: null,
  payeeKey: null,
  payeeName: '',
  amountCents: 0,
  receivedInto: null,
  itemDescription: '',
  referenceNo: '',
  note: '',
});

/**
 * The first thing that stops this income from being saved, in plain words, or `null`. A movement
 * has no date of its own, so drawer cash is always today's, and it takes no reference number.
 */
export const validateIncome = (form: IncomeFormState, today: string): string | null => {
  if (!isDay(form.date)) return t('Please pick the date you received the money.');
  if (!form.categoryKey) return t('Please pick what this money is for.');
  if (form.itemDescription.trim() === '') return t('Please type what the money was received for.');
  if (form.itemDescription.trim().length > ITEM_DESCRIPTION_MAX) {
    return t('Please use 100 letters or fewer to say what it was received for.');
  }
  if (form.amountCents <= 0) return t('Please enter an amount greater than zero.');
  if (form.receivedInto === null) return t('Please say where the money went.');
  if (form.receivedInto === 'drawer') {
    if (form.date !== today) {
      return t('Cash put into the drawer is recorded today. Pick today, or choose another way.');
    }
    if (form.referenceNo.trim() !== '') {
      return t('Cash put into the drawer takes no reference number.');
    }
    if (drawerNote(form).length > MOVEMENT_NOTE_MAX) {
      return t('Please shorten what it was received for, or the note.');
    }
  }
  return null;
};

/** The request to send, with empty optional fields left out. Call it only after `validateIncome`. */
export const toIncomeSubmission = (
  form: IncomeFormState,
  drawer: DrawerTarget
): IncomeSubmission => {
  const text = (value: string) => value.trim() || undefined;
  const { receivedInto, categoryKey } = form;
  if (receivedInto === null || categoryKey === null) {
    throw new Error('toIncomeSubmission needs a form that passed validateIncome');
  }
  const payeeKey = form.payeeKey ?? undefined;
  const payeeName = form.payeeKey ? undefined : text(form.payeeName);
  if (receivedInto === 'drawer') {
    return {
      kind: 'drawer',
      input: {
        movementType: 'add_cash',
        amountCents: form.amountCents,
        terminalId: drawer.terminalId,
        sessionKey: drawer.sessionKey,
        categoryKey,
        payeeKey,
        payeeName,
        note: drawerNote(form),
      },
    };
  }
  return {
    kind: 'ledger',
    input: {
      incomeDate: form.date,
      categoryKey,
      payeeKey,
      payeeName,
      amountCents: form.amountCents,
      receivedInto,
      itemDescription: form.itemDescription.trim(),
      referenceNo: text(form.referenceNo),
      note: text(form.note),
    },
  };
};
