import { describe, expect, it } from 'vitest';
import {
  emptyExpenseForm,
  emptyPaymentForm,
  expenseToForm,
  isDay,
  paymentToForm,
  toExpenseInput,
  toExpenseUpdateInput,
  toPaymentInput,
  validateExpense,
  validateExpenseEdit,
  validatePayment,
  validatePaymentEdit,
} from '../expenseForm';
import { needsItemDescription } from '../itemDescription';
import type { CashCategory } from '@/features/billing/types';

describe('isDay', () => {
  it('accepts only real calendar days', () => {
    expect(isDay('2026-10-23')).toBe(true);
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay('2026-02-29')).toBe(false);
    expect(isDay('2026-13-01')).toBe(false);
    expect(isDay('23/10/2026')).toBe(false);
    expect(isDay('')).toBe(false);
  });
});

const category = (movementType: string, reportGroup: string) =>
  ({ movementType, reportGroup }) as CashCategory;
const SMALL = category('petty_expense', 'operating_expense');
const STOCK = category('petty_expense', 'purchases');
const SUPPLIER = category('supplier_payment', 'operating_expense');

describe('needsItemDescription', () => {
  it('is needed unless a supplier or a stock purchase explains the cost', () => {
    expect(needsItemDescription(SMALL)).toBe(true);
    expect(needsItemDescription(undefined)).toBe(true);
    expect(needsItemDescription(STOCK)).toBe(false);
    expect(needsItemDescription(SUPPLIER)).toBe(false);
  });
});

describe('validateExpense', () => {
  const ready = {
    ...emptyExpenseForm('2026-10-23'),
    categoryKey: 'ccat_x',
    itemDescription: 'Printer toner',
    amountCents: 5000,
    paidFrom: 'bank' as const,
  };

  it('accepts a complete expense', () => {
    expect(validateExpense(ready, SMALL)).toBeNull();
  });

  it('asks for each missing thing in turn', () => {
    expect(validateExpense({ ...ready, date: '' }, SMALL)).toContain('date');
    expect(validateExpense({ ...ready, categoryKey: null }, SMALL)).toContain(
      'what this cost is for'
    );
    expect(validateExpense({ ...ready, amountCents: 0 }, SMALL)).toContain('amount');
    expect(validateExpense({ ...ready, paidFrom: null }, SMALL)).toContain('how it was paid');
  });

  it('asks what the money was spent on, except for stock and supplier payments', () => {
    const blank = { ...ready, itemDescription: '   ' };
    expect(validateExpense(blank, SMALL)).toContain('what the money was spent on');
    expect(validateExpense(blank, STOCK)).toBeNull();
    expect(validateExpense({ ...blank, payeeKey: 'sup_1' }, SUPPLIER)).toBeNull();
  });

  it('asks for a saved payee of the right kind for rent, staff and supplier costs', () => {
    const typed = { ...ready, payeeName: 'Kamal' };
    for (const [movementType, problem] of [
      ['rent_and_bills', 'Please pick who is being paid.'],
      ['staff_payment', 'Please pick the staff member.'],
      ['supplier_payment', 'Please pick the supplier.'],
    ]) {
      const cost = category(movementType, 'operating_expense');
      expect(validateExpense(typed, cost)).toBe(problem);
      expect(validateExpense({ ...ready, payeeKey: 'saved_1' }, cost)).toBeNull();
    }
    expect(validateExpense(typed, SMALL)).toBeNull();
  });

  it('checks a due date only on a bill that is not paid yet', () => {
    expect(validateExpense({ ...ready, paidFrom: 'unpaid', dueDate: 'soon' }, SMALL)).toContain(
      'due date'
    );
    expect(validateExpense({ ...ready, paidFrom: 'unpaid', dueDate: '' }, SMALL)).toBeNull();
    expect(
      validateExpense({ ...ready, paidFrom: 'unpaid', dueDate: '2026-11-10' }, SMALL)
    ).toBeNull();
  });
});

describe('toExpenseInput', () => {
  it('sends a typed name only when no saved payee is picked, and a due date only when unpaid', () => {
    const typed = {
      ...emptyExpenseForm('2026-10-23'),
      categoryKey: 'k',
      amountCents: 100,
      paidFrom: 'bank' as const,
      itemDescription: ' Toner ',
      payeeName: ' CEB ',
      dueDate: '2026-11-10',
    };
    const input = toExpenseInput(typed);
    expect(input.itemDescription).toBe('Toner');
    expect(input.payeeName).toBe('CEB');
    expect(input.dueDate).toBeUndefined();

    const saved = toExpenseInput({ ...typed, payeeKey: 'pye_1', paidFrom: 'unpaid' });
    expect(toExpenseInput({ ...typed, itemDescription: ' ' }).itemDescription).toBeUndefined();
    expect(saved.payeeKey).toBe('pye_1');
    expect(saved.payeeName).toBeUndefined();
    expect(saved.dueDate).toBe('2026-11-10');
  });
});

describe('payments', () => {
  const form = { ...emptyPaymentForm('2026-10-23'), amountCents: 400, paidFrom: 'online' as const };

  it('never accepts more than is still owed', () => {
    expect(validatePayment(form, 400)).toBeNull();
    expect(validatePayment(form, 399)).toContain('more than is still owed');
    expect(validatePayment({ ...form, amountCents: 0 }, 400)).toContain('amount');
    expect(validatePayment({ ...form, paidFrom: null }, 400)).toContain('how you paid');
    expect(validatePayment({ ...form, paidFrom: 'cash' }, 400)).toBeNull();
    expect(toPaymentInput({ ...form, paidFrom: 'cash' }).paidFrom).toBe('cash');
    expect(validatePayment({ ...form, paidOn: 'x' }, 400)).toContain('date');
  });

  it('builds the request', () => {
    expect(toPaymentInput({ ...form, referenceNo: ' TXN ', note: '' })).toEqual({
      amountCents: 400,
      paidFrom: 'online',
      paidOn: '2026-10-23',
      referenceNo: 'TXN',
      note: undefined,
    });
  });
});

describe('editing an expense', () => {
  const saved = {
    date: '2026-10-20',
    categoryKey: 'ccat_x',
    itemDescription: 'Toner',
    payeeKey: 'pye_1',
    amountCents: 10_000,
    dueDate: '2026-11-01',
    referenceNo: undefined,
    note: undefined,
  } as unknown as Parameters<typeof expenseToForm>[0];

  it('starts from what was saved, with no way of payment chosen', () => {
    const form = expenseToForm(saved);
    expect(form).toMatchObject({ itemDescription: 'Toner', payeeKey: 'pye_1', referenceNo: '' });
    expect(form.paidFrom).toBeNull();
  });

  it('never lets the bill fall below what is paid', () => {
    const form = { ...expenseToForm(saved), amountCents: 3_999 };
    expect(validateExpenseEdit(form, SMALL, 4_000)).toContain('Rs. 40.00');
    expect(validateExpenseEdit({ ...form, amountCents: 4_000 }, SMALL, 4_000)).toBeNull();
  });

  it('asks for what it was spent on again when the category needs it', () => {
    const form = { ...expenseToForm(saved), itemDescription: ' ' };
    expect(validateExpenseEdit(form, SMALL, 0)).not.toBeNull();
    expect(validateExpenseEdit(form, SUPPLIER, 0)).toBeNull();
  });

  it('asks for the saved payee when changed into a cost that needs one', () => {
    const form = { ...expenseToForm(saved), payeeKey: null, payeeName: 'Kamal' };
    const advance = category('staff_payment', 'payroll');
    expect(validateExpenseEdit(form, advance, 0)).toBe('Please pick the staff member.');
  });

  it('sends a due date only while something is still owed', () => {
    const form = expenseToForm(saved);
    expect(toExpenseUpdateInput(form, 4_000).dueDate).toBe('2026-11-01');
    expect(toExpenseUpdateInput(form, 10_000).dueDate).toBeUndefined();
  });

  it('sends a typed payee name only when no saved payee is chosen', () => {
    const typed = { ...expenseToForm(saved), payeeKey: null, payeeName: ' Office Mart ' };
    expect(toExpenseUpdateInput(typed, 0)).toMatchObject({ payeeName: 'Office Mart' });
    expect(toExpenseUpdateInput(typed, 0).payeeKey).toBeUndefined();
  });
});

describe('editing a payment', () => {
  const payment = {
    amountCents: 4_000,
    paidFrom: 'bank',
    paidOn: '2026-10-21',
  } as unknown as Parameters<typeof paymentToForm>[0];

  it('starts from the saved payment', () => {
    expect(paymentToForm(payment)).toMatchObject({ amountCents: 4_000, paidFrom: 'bank' });
  });

  it('is limited to what the bill leaves for it', () => {
    const form = paymentToForm(payment);
    expect(validatePaymentEdit({ ...form, amountCents: 9_001 }, 9_000)).toContain('Rs. 90.00');
    expect(validatePaymentEdit({ ...form, amountCents: 9_000 }, 9_000)).toBeNull();
    expect(validatePaymentEdit({ ...form, amountCents: 0 }, 9_000)).not.toBeNull();
    expect(validatePaymentEdit({ ...form, paidOn: 'x' }, 9_000)).not.toBeNull();
  });
});
