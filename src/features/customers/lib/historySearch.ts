/**
 * What the search box of the customer drawer looks through, one list of fields for each kind of
 * row: what the row shows, and the few things it does not show that people search by (`FoundIn`
 * then says so on the row). Clock times are left out, or "12" would find every 12:xx.
 */
import type { CreditNote } from '@/features/billing/types';
import type { CustomerJob } from '@/features/customer-jobs/types';
import { getCreditNoteStatusMeta } from '@/features/invoices/lib/invoiceStatus';
import type { Quotation } from '@/features/quotations';
import { quotationStatusMeta } from '@/features/quotations/lib/quotationStatus';
import { stateLook, validUntil, type Warranty, type WarrantyClaim } from '@/features/warranties';
import { claimStatusLook } from '@/features/warranties/lib/claimView';
import { t } from '@/shared/i18n/t';
import { formatDate } from '@/shared/lib/date';
import {
  buildSearchIndex,
  scoreEntry,
  tokenizeQuery,
  type SearchField,
  type SearchTerm,
} from '@/shared/lib/search';
import { moneySearchText } from '@/shared/lib/searchFields';
import type { LedgerActivity, LedgerBill, LedgerItem, LedgerPayment } from '../types';
import {
  activityName,
  activityStanding,
  billDate,
  billStatus,
  cashBackWord,
  jobPrice,
  paymentMethodName,
} from './ledgerView';

/** The words to look for. Rows write numbers as "#INV-000227", so a typed "#" counts as a space. */
export const historyTerms = (text: string): readonly SearchTerm[] =>
  tokenizeQuery(text.replace(/#/g, ' '));

/** Those of `texts` that hold any of the words, each one once. */
export const foundIn = (
  texts: readonly string[],
  kind: 'text' | 'sequence',
  terms: readonly SearchTerm[]
): string[] =>
  buildSearchIndex([...new Set(texts)], [{ get: (value) => value, weight: 1, kind }])
    .filter((entry) => terms.some((term) => scoreEntry(entry, [term]) !== null))
    .map((entry) => entry.item);

// These lists keep their order, so every field weighs the same.
const words = <Row>(get: SearchField<Row>['get']): SearchField<Row> => ({
  get,
  weight: 1,
  kind: 'text',
});
const number = <Row>(get: SearchField<Row>['get']): SearchField<Row> => ({
  get,
  weight: 1,
  kind: 'sequence',
});

/** A bill line or total, which reads "Free" when it is 0. */
const billAmountText = (cents: number): string =>
  cents === 0 ? t('Free') : moneySearchText(cents);

/** The amounts an activity row shows: the change and the balance, or the amount when nothing changed. */
const activityAmounts = (row: LedgerActivity): string =>
  (activityStanding(row) === null ? [row.effectCents, row.balanceAfterCents] : [row.amountCents])
    .map(moneySearchText)
    .join(' ');

export const ACTIVITY_FIELDS: readonly SearchField<LedgerActivity>[] = [
  words(activityName),
  number((row) => row.invoiceNumber),
  number((row) => row.creditNoteNumber),
  words((row) => formatDate(row.at)),
  words((row) =>
    row.paymentMethod === undefined ? undefined : paymentMethodName(row.paymentMethod)
  ),
  words(cashBackWord),
  words((row) =>
    row.cashBackCents === undefined || row.cashBackCents === 0
      ? undefined
      : moneySearchText(row.cashBackCents)
  ),
  words(activityAmounts),
  words(activityStanding),
  words((row) => row.itemNames.join(' ')),
];

export const BILL_FIELDS: readonly SearchField<LedgerBill>[] = [
  number((bill) => bill.invoiceNumber),
  words((bill) => billStatus(bill).label),
  words(billDate),
  words((bill) => (bill.balanceDueCents > 0 ? moneySearchText(bill.balanceDueCents) : undefined)),
  words((bill) => billAmountText(bill.totalCents)),
  words((bill) => bill.itemNames.join(' ')),
];

export const ITEM_FIELDS: readonly SearchField<LedgerItem>[] = [
  words((item) => item.name),
  words((item) => formatDate(item.lastBoughtAt)),
  number((item) => item.lastInvoiceNumber),
  words((item) => billAmountText(item.lastUnitPriceCents)),
];

export const PAYMENT_FIELDS: readonly SearchField<LedgerPayment>[] = [
  words((payment) => paymentMethodName(payment.paymentMethod)),
  words((payment) => formatDate(payment.at)),
  number((payment) => payment.invoiceNumber),
  words((payment) => payment.recordedBy),
  words((payment) => moneySearchText(payment.amountCents)),
  words((payment) => (payment.amountCents < 0 ? t('Paid back') : undefined)),
];

/** The goods brought back, then those given for them. */
export const returnItemNames = (note: CreditNote): string[] =>
  [...note.items, ...note.exchangeItems].map((item) => item.name);

export const RETURN_FIELDS: readonly SearchField<CreditNote>[] = [
  number((note) => note.creditNoteNumber),
  number((note) => note.invoiceNumber),
  words((note) => (note.invoiceNumber === undefined ? t('No bill') : undefined)),
  words((note) => formatDate(note.createdAt)),
  words((note) => moneySearchText(note.returnSubtotalCents)),
  words((note) => t(getCreditNoteStatusMeta(note.status).label)),
  words((note) => returnItemNames(note).join(' ')),
];

export const JOB_FIELDS: readonly SearchField<CustomerJob>[] = [
  number((job) => job.ticketNumber),
  words((job) => job.title),
  words((job) => job.statusLabel),
  words((job) => formatDate(job.createdAt)),
  words((job) => (job.priceCents === undefined ? jobPrice(job) : moneySearchText(job.priceCents))),
  number((job) => job.billedInvoiceNumber),
];

export const WARRANTY_FIELDS: readonly SearchField<Warranty>[] = [
  words((warranty) => warranty.itemName),
  words((warranty) => warranty.serialNumber),
  number((warranty) => warranty.invoiceNumber),
  number((warranty) => warranty.warrantyNumber),
  words(validUntil),
  words((warranty) => stateLook(warranty.state).label),
];

export const CLAIM_FIELDS: readonly SearchField<WarrantyClaim>[] = [
  words((claim) => claim.itemName),
  number((claim) => claim.claimNumber),
  words((claim) => formatDate(claim.createdAt)),
  words((claim) => claimStatusLook(claim.status).label),
  words((claim) => claim.serialNumber),
  number((claim) => claim.invoiceNumber),
];

export const QUOTE_FIELDS: readonly SearchField<Quotation>[] = [
  number((quotation) => quotation.quotationNumber),
  words((quotation) => formatDate(quotation.createdAt)),
  words((quotation) => `${t('Valid until')} ${formatDate(quotation.validUntil)}`),
  words((quotation) => billAmountText(quotation.totalCents)),
  words((quotation) => quotationStatusMeta(quotation).label),
  words((quotation) => quotation.items.map((item) => item.name).join(' ')),
];
