import { describe, expect, it } from 'vitest';
import { emptyIncomeForm, toIncomeSubmission, validateIncome } from '../incomeForm';

const TODAY = '2026-10-23';
const DRAWER = { terminalId: 'term_1', sessionKey: 'ses_1' };

const filled = () => ({
  ...emptyIncomeForm(TODAY),
  categoryKey: 'ccat_add_cash_scrap',
  itemDescription: 'Old laptops sold for scrap',
  amountCents: 150000,
  receivedInto: 'bank' as const,
});

describe('validateIncome', () => {
  it('accepts a complete entry', () => {
    expect(validateIncome(filled(), TODAY)).toBeNull();
  });

  it('says what is missing, one thing at a time', () => {
    expect(validateIncome({ ...filled(), date: '2026-02-30' }, TODAY)).toMatch(/date/);
    expect(validateIncome({ ...filled(), categoryKey: null }, TODAY)).toMatch(
      /what this money is for/
    );
    expect(validateIncome({ ...filled(), itemDescription: '   ' }, TODAY)).toMatch(
      /what the money was received for/
    );
    expect(validateIncome({ ...filled(), itemDescription: 'x'.repeat(101) }, TODAY)).toMatch(
      /100 letters/
    );
    expect(validateIncome({ ...filled(), amountCents: 0 }, TODAY)).toMatch(/amount/);
    expect(validateIncome({ ...filled(), receivedInto: null }, TODAY)).toMatch(
      /where the money went/
    );
  });

  it('accepts cash kept outside the drawer on an earlier date, with a reference', () => {
    const cash = {
      ...filled(),
      receivedInto: 'cash' as const,
      date: '2026-10-01',
      referenceNo: 'R1',
    };
    expect(validateIncome(cash, TODAY)).toBeNull();
  });

  it('records drawer cash only for today and without a reference', () => {
    const drawer = { ...filled(), receivedInto: 'drawer' as const };
    expect(validateIncome(drawer, TODAY)).toBeNull();
    expect(validateIncome({ ...drawer, date: '2026-10-01' }, TODAY)).toMatch(/recorded today/);
    expect(validateIncome({ ...drawer, referenceNo: 'R1' }, TODAY)).toMatch(/no reference/);
    expect(validateIncome({ ...drawer, note: 'n'.repeat(190) }, TODAY)).toMatch(/shorten/);
  });
});

describe('toIncomeSubmission', () => {
  it('leaves empty optional fields out of a ledger entry', () => {
    expect(toIncomeSubmission(filled(), DRAWER)).toEqual({
      kind: 'ledger',
      input: {
        incomeDate: TODAY,
        categoryKey: 'ccat_add_cash_scrap',
        payeeKey: undefined,
        payeeName: undefined,
        amountCents: 150000,
        receivedInto: 'bank',
        itemDescription: 'Old laptops sold for scrap',
        referenceNo: undefined,
        note: undefined,
      },
    });
  });

  it('sends cash kept outside the drawer to the ledger', () => {
    const submission = toIncomeSubmission({ ...filled(), receivedInto: 'cash' }, DRAWER);
    expect(submission.kind).toBe('ledger');
    expect(submission.kind === 'ledger' && submission.input.receivedInto).toBe('cash');
  });

  it('sends drawer cash as an add-cash movement whose note is what it was for', () => {
    const submission = toIncomeSubmission(
      { ...filled(), receivedInto: 'drawer', note: ' Sold Friday ', itemDescription: ' Scrap ' },
      DRAWER
    );
    expect(submission).toEqual({
      kind: 'drawer',
      input: {
        movementType: 'add_cash',
        amountCents: 150000,
        terminalId: 'term_1',
        sessionKey: 'ses_1',
        categoryKey: 'ccat_add_cash_scrap',
        payeeKey: undefined,
        payeeName: undefined,
        note: 'Scrap — Sold Friday',
      },
    });
  });

  it('sends a saved payer by key and a typed one by name, never both', () => {
    const saved = toIncomeSubmission(
      { ...filled(), payeeKey: 'pye_1', payeeName: 'Dialog' },
      DRAWER
    );
    expect(saved.input.payeeKey).toBe('pye_1');
    expect(saved.input.payeeName).toBeUndefined();
    const typed = toIncomeSubmission({ ...filled(), payeeName: '  Dialog ' }, DRAWER);
    expect(typed.input.payeeKey).toBeUndefined();
    expect(typed.input.payeeName).toBe('Dialog');
  });

  it('refuses a form that was not validated', () => {
    expect(() => toIncomeSubmission(emptyIncomeForm(TODAY), DRAWER)).toThrow();
  });
});
