import { describe, expect, it } from 'vitest';
import type { CreditNote } from '@/features/billing/types';
import type { CustomerJob } from '@/features/customer-jobs/types';
import type { Quotation } from '@/features/quotations';
import type { Warranty, WarrantyClaim } from '@/features/warranties';
import { buildSearchIndex, filterIndex, type SearchField } from '@/shared/lib/search';
import type { LedgerActivity, LedgerBill, LedgerItem, LedgerPayment } from '../../types';
import {
  ACTIVITY_FIELDS,
  BILL_FIELDS,
  CLAIM_FIELDS,
  ITEM_FIELDS,
  JOB_FIELDS,
  PAYMENT_FIELDS,
  QUOTE_FIELDS,
  RETURN_FIELDS,
  WARRANTY_FIELDS,
  foundIn,
  historyTerms,
} from '../historySearch';

const find = <Row>(rows: Row[], fields: readonly SearchField<Row>[], text: string): Row[] =>
  filterIndex(buildSearchIndex(rows, fields), historyTerms(text));

/** Which of `texts` find the row. */
const finding = <Row>(row: Row, fields: readonly SearchField<Row>[], texts: string[]): string[] =>
  texts.filter((text) => find([row], fields, text).length === 1);

const all = <Row>(row: Row, fields: readonly SearchField<Row>[], texts: string[]) =>
  expect(finding(row, fields, texts)).toEqual(texts);
const none = <Row>(row: Row, fields: readonly SearchField<Row>[], texts: string[]) =>
  expect(finding(row, fields, texts)).toEqual([]);

const bill: LedgerBill = {
  invoiceKey: 'inv_1',
  invoiceNumber: 'INV-000227',
  createdAt: '2026-11-29T06:47:00Z',
  status: 'paid',
  isCredit: false,
  isOverdue: false,
  totalCents: 120_000,
  paidCents: 120_000,
  returnedCents: 0,
  balanceDueCents: 0,
  itemNames: ['USB Cable', 'Mouse'],
};

const activity: LedgerActivity = {
  kind: 'bill',
  key: 'inv_1',
  invoiceKey: 'inv_1',
  invoiceNumber: 'INV-000227',
  at: '2026-11-29T06:47:00Z',
  isVoided: false,
  isCredit: true,
  amountCents: 120_000,
  effectCents: 120_000,
  balanceAfterCents: 350_050,
  itemNames: ['USB Cable'],
};

describe('searching a customer’s history', () => {
  it('finds a bill by its number however it is typed', () => {
    all(bill, BILL_FIELDS, ['227', '000227', 'inv-227', 'INV227', '#INV-000227', '# 227']);
    none(bill, BILL_FIELDS, ['228', 'inv-22700']);
  });

  it('finds a bill by amount, date, status and item, in any order', () => {
    all(bill, BILL_FIELDS, [
      '1200',
      '1,200',
      '1,200.00',
      'Rs. 1,200',
      '29 nov',
      'nov 2026',
      'paid',
      'cable mouse',
      'mouse nov 1200',
    ]);
    none(bill, BILL_FIELDS, ['cable dec', '30 nov', 'keyboard']);
  });

  it('finds an unpaid bill by when it is due and what is left', () => {
    const unpaid: LedgerBill = {
      ...bill,
      status: 'partially_paid',
      isOverdue: true,
      dueDate: '2026-12-05',
      balanceDueCents: 70_000,
    };
    all(unpaid, BILL_FIELDS, ['overdue', 'due 05 dec', '700', '1200']);
    none(unpaid, BILL_FIELDS, ['29 nov']);
    all({ ...bill, totalCents: 0 }, BILL_FIELDS, ['free']);
  });

  it('keeps the order of the rows', () => {
    const rows = ['INV-000012', 'INV-000001', 'INV-000021'].map((invoiceNumber) => ({
      ...bill,
      invoiceNumber,
    }));
    expect(find(rows, BILL_FIELDS, '1')).toEqual(rows);
    expect(find(rows, BILL_FIELDS, '')).toEqual(rows);
  });

  it('finds activity by what the row says, never by the clock', () => {
    all(activity, ACTIVITY_FIELDS, ['bill 227', '1200', '3500.50', 'cable', '29 nov']);
    none(activity, ACTIVITY_FIELDS, ['am', 'pm', ':47', 'payment']);
    all({ ...activity, isVoided: true }, ACTIVITY_FIELDS, ['voided']);
    all({ ...activity, isCredit: false }, ACTIVITY_FIELDS, ['counter']);
    const payment: LedgerActivity = {
      ...activity,
      kind: 'payment',
      paymentMethod: 'cash',
      amountCents: 40_000,
      effectCents: -40_000,
      itemNames: [],
    };
    all(payment, ACTIVITY_FIELDS, ['payment', 'cash', '400', '227']);
    const returned: LedgerActivity = {
      ...activity,
      kind: 'return',
      creditNoteNumber: 'CN-000008',
      cashBackCents: 15_000,
    };
    all(returned, ACTIVITY_FIELDS, ['return', 'cn-8', 'paid back', '150', '227']);
  });

  it('finds items, payments and returns', () => {
    const item: LedgerItem = {
      name: 'Galaxy A15',
      quantity: 2,
      lastUnitPriceCents: 4_500_000,
      lastBoughtAt: '2026-11-29T06:47:00Z',
      lastInvoiceKey: 'inv_1',
      lastInvoiceNumber: 'INV-000227',
    };
    all(item, ITEM_FIELDS, ['galaxy', 'a15 nov', '45000', '45,000', '227']);

    const payment: LedgerPayment = {
      key: 'pay_1',
      invoiceKey: 'inv_1',
      invoiceNumber: 'INV-000227',
      at: '2026-11-29T06:47:00Z',
      paymentMethod: 'card',
      amountCents: -50_000,
      recordedBy: 'Saman',
    };
    all(payment, PAYMENT_FIELDS, ['card', 'saman', '500', 'paid back', '227', '29 nov']);
    none({ ...payment, amountCents: 50_000 }, PAYMENT_FIELDS, ['paid back']);

    const note = {
      id: 'cn_1',
      creditNoteNumber: 'CN-000008',
      returnSubtotalCents: 200_000,
      status: 'awaiting_resolution',
      createdAt: '2026-11-29T06:47:00Z',
      items: [{ name: 'USB Cable' }],
      exchangeItems: [{ name: 'Keyboard' }],
    } as CreditNote;
    all(note, RETURN_FIELDS, ['cn-8', '2000', 'no bill', 'needs review', 'cable', 'keyboard']);
    const onBill = { ...note, invoiceNumber: 'INV-000227' };
    all(onBill, RETURN_FIELDS, ['227']);
    none(onBill, RETURN_FIELDS, ['no bill']);
  });

  it('finds jobs, warranties, claims and quotations', () => {
    const job = {
      ticketNumber: 'REP-000019',
      title: 'Galaxy A15',
      statusLabel: 'Ready',
      isRework: false,
      billedInvoiceNumber: 'INV-000227',
      createdAt: '2026-11-29T06:47:00Z',
    } as CustomerJob;
    all(job, JOB_FIELDS, ['rep-19', 'galaxy ready', 'not priced', '227', '29 nov']);
    all({ ...job, priceCents: 250_000 }, JOB_FIELDS, ['2500']);

    const warranty = {
      itemName: 'Galaxy A15',
      serialNumber: '356789012345678',
      invoiceNumber: 'INV-000227',
      warrantyNumber: 'WAR-000031',
      endsOn: '2027-11-29',
      state: 'active',
    } as Warranty;
    all(warranty, WARRANTY_FIELDS, ['galaxy', '35678', '227', 'war-31', 'nov 2027', 'active']);

    const claim = {
      claimNumber: 'CLM-000004',
      itemName: 'Galaxy A15',
      serialNumber: '356789012345678',
      invoiceNumber: 'INV-000227',
      status: 'received',
      createdAt: '2026-11-29T06:47:00Z',
    } as WarrantyClaim;
    all(claim, CLAIM_FIELDS, ['clm-4', 'galaxy', '35678', '227', '29 nov']);

    const quotation = {
      quotationNumber: 'QUO-000012',
      status: 'active',
      isExpired: true,
      totalCents: 90_000,
      validUntil: '2026-12-10',
      createdAt: '2026-11-29T06:47:00Z',
      items: [{ name: 'Printer' }],
    } as Quotation;
    all(quotation, QUOTE_FIELDS, ['quo-12', 'expired', '900', '10 dec', '29 nov', 'printer']);
  });

  it('says which hidden text was found, once each', () => {
    const items = ['USB Cable', 'Mouse', 'USB Cable', 'HDMI Cable'];
    expect(foundIn(items, 'text', historyTerms('cable nov'))).toEqual(['USB Cable', 'HDMI Cable']);
    expect(foundIn(items, 'text', historyTerms(''))).toEqual([]);
    expect(foundIn(['INV-000227'], 'sequence', historyTerms('#inv-227'))).toEqual(['INV-000227']);
  });
});
