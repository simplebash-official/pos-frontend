/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import * as creditNotesApi from '@/features/billing/api/creditNotesApi';
import * as invoicesApi from '@/features/billing/api/invoicesApi';
import * as quotationsApi from '@/features/quotations/api/quotationsApi';
import * as claimsApi from '@/features/warranties/api/claimsApi';
import * as warrantiesApi from '@/features/warranties/api/warrantiesApi';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import * as ledgerApi from '../../api/customerLedgerApi';
import * as customersApi from '../../api/customersApi';
import type { Customer, LedgerActivity, LedgerBill } from '../../types';
import { CustomerDetailDrawer, type CustomerDetailDrawerProps } from '../CustomerDetailDrawer';

installDrawerTestEnv();

vi.mock('../../api/customersApi');
vi.mock('../../api/customerLedgerApi');
vi.mock('@/features/billing/api/invoicesApi');
vi.mock('@/features/billing/api/creditNotesApi');
vi.mock('@/features/quotations/api/quotationsApi');
vi.mock('@/features/warranties/api/claimsApi');
vi.mock('@/features/warranties/api/warrantiesApi');
vi.mock('@/features/repairs/api/repairsApi', () => ({
  fetchCustomerRepairs: async () => [
    {
      id: 'r1',
      ticketNumber: 'REP-1',
      deviceModel: 'Phone X',
      status: 'received',
      createdAt: '2026-10-13T10:00:00Z',
      kind: { kind: 'standard' },
      items: [],
      priceCents: 0,
    },
  ],
}));
vi.mock('@/features/print-jobs/api/printJobsApi', () => ({
  fetchCustomerPrintJobs: async () => [],
}));
vi.mock('@/features/advances', () => ({
  useCustomerAdvances: () => ({ data: { advances: [] }, isError: false }),
  heldTotal: () => 150_000,
  CustomerAdvances: () => <div>advances list</div>,
}));
// The windows over the drawer have their own tests; these say what they were asked to show.
vi.mock('@/features/job-receipts/components/JobReceiptModal', () => ({
  JobReceiptModal: ({ target }: { target: { jobs: { id: string }[] } | null }) =>
    target === null ? null : <output data-testid="slip">{target.jobs.map((j) => j.id)}</output>,
}));
vi.mock('@/features/invoices/components/InvoiceDetailDrawer', () => ({
  InvoiceDetailDrawer: (p: {
    opened: boolean;
    invoice: { id: string } | null;
    openPaymentModalOnMount: boolean;
    onClose: () => void;
  }) =>
    p.opened ? (
      <button data-testid="bill" onClick={p.onClose}>
        {`${p.invoice?.id}:${p.openPaymentModalOnMount ? 'pay' : 'view'}`}
      </button>
    ) : null,
}));
vi.mock('@/features/quotations/components/QuotationPreviewModal', () => ({
  QuotationPreviewModal: ({ quotation }: { quotation: { key: string } | null }) =>
    quotation === null ? null : <output data-testid="quotation">{quotation.key}</output>,
}));
vi.mock('@/features/warranties/components/ClaimDetailDrawer', () => ({
  ClaimDetailDrawer: ({ claimKey }: { claimKey: string | null }) =>
    claimKey === null ? null : <output data-testid="claim">{claimKey}</output>,
}));

const CUSTOMER: Customer = {
  id: 'c1',
  key: 'cus_1',
  name: 'Nimal Perera',
  contactPerson: 'Kamal',
  primaryPhone: '0771234567',
  email: 'nimal@example.com',
  address: '12 Galle Road',
  tags: ['VIP', 'Wholesale'],
  notes: 'Pays on the first of the month.',
  outstandingBalanceCents: 600_000,
  totalPurchasesCents: 1_000_000,
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-12T00:00:00Z',
};

const row = (over: Partial<LedgerActivity>): LedgerActivity => ({
  kind: 'bill',
  key: 'inv_1',
  invoiceKey: 'inv_1',
  invoiceNumber: 'INV-1',
  at: '2026-12-15T05:00:00Z',
  isVoided: false,
  isCredit: true,
  amountCents: 1_200_000,
  effectCents: 1_200_000,
  balanceAfterCents: 1_200_000,
  itemNames: [],
  ...over,
});

const ACTIVITY = [
  row({
    kind: 'payment',
    key: 'pay_1',
    paymentMethod: 'cash',
    amountCents: 400_000,
    effectCents: -400_000,
    balanceAfterCents: 600_000,
  }),
  row({
    kind: 'return',
    key: 'cn_1',
    creditNoteNumber: 'CN-1',
    amountCents: 200_000,
    cashBackCents: 0,
    effectCents: -200_000,
    balanceAfterCents: 1_000_000,
  }),
  row({}),
];

const bill = (over: Partial<LedgerBill>): LedgerBill => ({
  invoiceKey: 'inv_1',
  invoiceNumber: 'INV-1',
  createdAt: '2026-12-15T05:00:00Z',
  dueDate: '2026-12-28',
  status: 'partially_paid',
  isCredit: true,
  isOverdue: false,
  totalCents: 1_200_000,
  paidCents: 400_000,
  returnedCents: 200_000,
  balanceDueCents: 600_000,
  itemNames: [],
  ...over,
});

const page = <T,>(items: T[], total = items.length) => ({ items, total, page: 1, limit: 20 });

const EVERYTHING = [
  'repairs:write',
  'billing:write',
  'advances:view',
  'warranties:view',
  'quotations:manage',
];

describe('CustomerDetailDrawer', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onClose = vi.fn();
  const manage = { onEdit: vi.fn(), onDelete: vi.fn() };
  const ledger = vi.mocked(ledgerApi);

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(customersApi.fetchCustomerById).mockResolvedValue(CUSTOMER);
    ledger.fetchLedgerSummary.mockResolvedValue({
      balanceDueCents: 600_000,
      overdueCents: 0,
      unpaidBillCount: 1,
      nextDueDate: '2026-12-28',
    });
    ledger.fetchLedgerActivity.mockResolvedValue(page(ACTIVITY));
    ledger.fetchLedgerBills.mockResolvedValue(page([bill({})]));
    ledger.fetchLedgerPayments.mockResolvedValue(page([]));
    ledger.fetchLedgerItems.mockResolvedValue(page([]));
    vi.mocked(invoicesApi.fetchInvoiceById).mockImplementation(async (id) => ({ id }) as never);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const until = (check: () => void) =>
    act(async () => {
      await vi.waitFor(check, { timeout: 2000 });
    });
  const text = () => document.body.textContent ?? '';
  const open = async (
    props: Partial<CustomerDetailDrawerProps> = {},
    permissions: string[] = EVERYTHING
  ) => {
    await act(async () => {
      root.render(
        <TestHarness role="staff" permissions={permissions}>
          <CustomerDetailDrawer
            back={null}
            customerKey="cus_1"
            onClose={onClose}
            manage={manage}
            {...props}
          />
        </TestHarness>
      );
    });
  };
  const button = (label: string) =>
    [...document.body.querySelectorAll('button')].find(
      (b) => b.getAttribute('aria-label') === label || b.textContent?.includes(label)
    ) as HTMLButtonElement;
  const press = (element: HTMLElement) => act(async () => element.click());
  const tab = (label: string) =>
    [...document.body.querySelectorAll('[role="tab"]')].find((el) =>
      el.textContent?.includes(label)
    ) as HTMLElement | undefined;
  const choose = (label: string) =>
    press([...document.body.querySelectorAll('label')].find((l) => l.textContent === label)!);
  const shown = (id: string) =>
    document.body.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;

  it('asks for nothing while closed', async () => {
    await open({ customerKey: null });
    expect(customersApi.fetchCustomerById).not.toHaveBeenCalled();
    expect(ledger.fetchLedgerSummary).not.toHaveBeenCalled();
  });

  it('shows who the customer is, what they owe and their notes', async () => {
    await open();
    await until(() => expect(text()).toContain('1 unpaid bill'));
    expect(text()).toContain('Nimal Perera');
    expect(text()).toContain('VIP · Wholesale');
    expect(text()).toContain('Pays on the first of the month.');
    expect(text()).toContain('Rs. 6,000.00 to pay');
    expect(text()).toContain('Next due 28 Dec 2026');
    expect(text()).toContain('Rs. 10,000.00'); // purchases
    expect(text()).toContain('Rs. 1,500.00'); // held in advance
    expect(text()).not.toContain('cus_1');
  });

  it('says so in the card when the balance could not be loaded', async () => {
    vi.mocked(ledger.fetchLedgerSummary).mockRejectedValue(new Error('offline'));
    await open();
    await until(() => expect(text()).toContain('Balance dueCould not load'));
  });

  it('lists what happened with the balance after each', async () => {
    await open();
    await until(() => expect(text()).toContain('Bill #INV-1'));
    expect(text()).toContain('−Rs. 4,000.00');
    expect(text()).toContain('Balance Rs. 6,000.00');
    expect(text()).toContain('Return #CN-1');
    expect(text()).toContain('+Rs. 12,000.00');
  });

  it('opens a bill from a row, and comes back', async () => {
    await open();
    await until(() => expect(button('Return #CN-1')).toBeDefined());
    await press(button('Return #CN-1'));
    await until(() => expect(shown('bill')?.textContent).toBe('inv_1:view'));
    await press(shown('bill')!);
    expect(shown('bill')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('takes a payment on an unpaid bill', async () => {
    await open();
    await until(() => expect(tab('Bills')).toBeDefined());
    await press(tab('Bills')!);
    await until(() => expect(text()).toContain('of Rs. 12,000.00'));
    expect(ledger.fetchLedgerBills).toHaveBeenCalledWith('cus_1', 'unpaid', 1, 20);
    await press(button('Take payment #INV-1'));
    await until(() => expect(shown('bill')?.textContent).toBe('inv_1:pay'));
  });

  it('keeps Take payment from someone who may not take one', async () => {
    await open({}, []);
    await until(() => expect(tab('Bills')).toBeDefined());
    await press(tab('Bills')!);
    await until(() => expect(text()).toContain('of Rs. 12,000.00'));
    expect(button('Take payment')).toBeUndefined();
  });

  it('loads a long list a page at a time', async () => {
    ledger.fetchLedgerActivity.mockImplementation(async (_key, number) =>
      page([row({ key: `inv_${number}`, invoiceNumber: `INV-P${number}` })], 25)
    );
    await open();
    await until(() => expect(text()).toContain('#INV-P1'));
    await press(button('Show more'));
    await until(() => expect(text()).toContain('#INV-P2'));
    expect(text()).toContain('#INV-P1');
    expect(button('Show more')).toBeUndefined();
  });

  it('says when a list could not be loaded, and tries again', async () => {
    ledger.fetchLedgerActivity.mockRejectedValueOnce({ message: 'down' });
    await open();
    await until(() => expect(text()).toContain('Could not load this list.'));
    await press(button('Try again'));
    await until(() => expect(text()).toContain('Bill #INV-1'));
  });

  it('says the customer could not be loaded', async () => {
    vi.mocked(customersApi.fetchCustomerById).mockRejectedValue({ message: 'Customer not found' });
    await open();
    await until(() => expect(text()).toContain('Could not load this customer'));
    expect(text()).toContain('Customer not found');
    expect(button('Edit Details')).toBeUndefined();
  });

  it('says a bill could not be opened', async () => {
    vi.mocked(invoicesApi.fetchInvoiceById).mockRejectedValue({ message: 'down' });
    await open();
    await until(() => expect(button('Bill #INV-1')).toBeDefined());
    await press(button('Bill #INV-1'));
    await until(() => expect(button('Bill #INV-1').getAttribute('aria-busy')).toBe('false'));
    expect(shown('bill')).toBeNull();
  });

  it('shows payments, advances and returns', async () => {
    ledger.fetchLedgerPayments.mockResolvedValue(
      page([
        {
          key: 'pay_1',
          invoiceKey: 'inv_1',
          invoiceNumber: 'INV-1',
          at: '2026-12-21T05:00:00Z',
          paymentMethod: 'cash',
          amountCents: -50_000,
          recordedBy: 'Saman',
        },
      ])
    );
    vi.mocked(creditNotesApi.fetchCustomerCreditNotes).mockResolvedValue({
      items: [
        {
          id: 'cn_1',
          creditNoteNumber: 'CN-1',
          items: [{ name: 'Mouse' }],
          exchangeItems: [],
          returnSubtotalCents: 200_000,
          status: 'resolved',
          createdAt: '2026-12-18T05:00:00Z',
        } as never,
      ],
      total: 1,
    });
    await open();
    await until(() => expect(tab('Payments')).toBeDefined());
    await press(tab('Payments')!);
    await until(() => expect(text()).toContain('Paid back'));
    expect(text()).toContain('Saman');
    await choose('Advances');
    expect(text()).toContain('advances list');
    await choose('Returns');
    await until(() => expect(text()).toContain('#CN-1'));
    expect(text()).toContain('No bill'); // it was made without one, so there is nothing to open
    expect(button('#CN-1')).toBeUndefined();
  });

  it('opens a warranty claim and a quotation', async () => {
    vi.mocked(warrantiesApi.fetchCustomerWarranties).mockResolvedValue(page([]) as never);
    vi.mocked(claimsApi.fetchCustomerClaims).mockResolvedValue(
      page([
        {
          key: 'wcl_1',
          claimNumber: 'WC-1',
          itemName: 'Galaxy A15',
          status: 'received',
          createdAt: '2026-12-18T05:00:00Z',
        },
      ]) as never
    );
    vi.mocked(quotationsApi.fetchQuotations).mockResolvedValue({
      ...page([]),
      quotations: [
        {
          key: 'quo_1',
          quotationNumber: 'QUO-1',
          status: 'active',
          isExpired: true,
          items: [{ name: 'Printer' }],
          totalCents: 90_000,
          validUntil: '2026-12-01',
          createdAt: '2026-11-18T05:00:00Z',
        },
      ],
      total: 1,
      totalPages: 1,
    } as never);
    await open();
    await until(() => expect(tab('Warranty')).toBeDefined());
    await press(tab('Warranty')!);
    await until(() => expect(text()).toContain('This customer has no warranties yet.'));
    await choose('Claims');
    await until(() => expect(button('Galaxy A15')).toBeDefined());
    await press(button('Galaxy A15'));
    expect(shown('claim')?.textContent).toBe('wcl_1');

    await press(tab('Quotes')!);
    await until(() => expect(text()).toContain('Expired'));
    await press(button('#QUO-1'));
    expect(shown('quotation')?.textContent).toBe('quo_1');
  });

  const box = () =>
    document.body.querySelector<HTMLInputElement>(
      'input[aria-label="Search this customer’s history"]'
    )!;
  const type = (value: string) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box(), value);
      box().dispatchEvent(new Event('input', { bubbles: true }));
    });
  const escape = () =>
    act(async () => {
      box().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

  it('finds activity in its own order, and brings everything back when cleared', async () => {
    await open();
    await until(() => expect(text()).toContain('Bill #INV-1'));
    await type('return');
    await until(() => expect(text()).not.toContain('Bill #INV-1'));
    expect(text()).toContain('Return #CN-1');
    expect(ledger.fetchLedgerActivity).toHaveBeenCalledTimes(1); // all of it was here already
    await press(button('Clear search'));
    await until(() => expect(text()).toContain('Bill #INV-1'));
    expect(box().value).toBe('');
  });

  it('keeps the words when the tab changes, and says which item was found', async () => {
    ledger.fetchLedgerBills.mockResolvedValue(
      page([
        bill({ itemNames: ['USB Cable', 'Mouse'] }),
        bill({ invoiceKey: 'inv_2', invoiceNumber: 'INV-2', itemNames: ['Pen'] }),
      ])
    );
    await open();
    await until(() => expect(text()).toContain('Bill #INV-1'));
    await type('cable');
    await until(() => expect(text()).toContain('Nothing here matches your search.'));
    await press(tab('Bills')!);
    await until(() => expect(text()).toContain('Items: USB Cable'));
    expect(box().value).toBe('cable');
    expect(text()).not.toContain('Mouse');
    expect(text()).not.toContain('#INV-2');
  });

  it('marks an amount that was typed without its comma', async () => {
    await open();
    await until(() => expect(tab('Bills')).toBeDefined());
    await press(tab('Bills')!);
    await type('12000');
    await until(() =>
      expect(document.body.querySelector('mark.search-highlight')?.textContent).toBe('12,000')
    );
  });

  it('looks among every bill when no unpaid one matches', async () => {
    ledger.fetchLedgerBills.mockImplementation(async (_key, view) =>
      page(
        view === 'unpaid'
          ? [bill({})]
          : [bill({}), bill({ invoiceKey: 'inv_9', invoiceNumber: 'INV-000009', status: 'paid' })]
      )
    );
    await open();
    await until(() => expect(tab('Bills')).toBeDefined());
    await press(tab('Bills')!);
    await type('#INV-9');
    await until(() => expect(button('Search all bills')).toBeDefined());
    await press(button('Search all bills'));
    await until(() => expect(text()).toContain('#INV-000009'));
    expect(button('Search all bills')).toBeUndefined();
  });

  it('loads a long list to its end before saying nothing matches', async () => {
    let finish = () => {};
    ledger.fetchLedgerActivity.mockImplementation(async (_key, _page, limit) => {
      if (limit === 20) return page([row({})], 25);
      await new Promise<void>((resolve) => (finish = resolve));
      return page([row({}), row({ key: 'inv_old', invoiceNumber: 'INV-OLD' })], 2);
    });
    await open();
    await until(() => expect(button('Show more')).toBeDefined());
    await type('old');
    await until(() => expect(document.body.querySelector('[aria-busy="true"]')).not.toBeNull());
    expect(text()).not.toContain('Nothing here matches');
    await act(async () => finish());
    await until(() => expect(text()).toContain('Bill #INV-OLD'));
    expect(ledger.fetchLedgerActivity).toHaveBeenLastCalledWith('cus_1', 1, 200);
    expect(button('Show more')).toBeUndefined();
  });

  it('empties the box on Escape, then closes on the next one', async () => {
    await open();
    await until(() => expect(text()).toContain('Bill #INV-1'));
    await type('zzz');
    await escape();
    expect(box().value).toBe('');
    expect(onClose).not.toHaveBeenCalled();
    await escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('starts empty for another customer', async () => {
    vi.mocked(customersApi.fetchCustomerById).mockImplementation(async (key) => ({
      ...CUSTOMER,
      key,
    }));
    await open();
    await until(() => expect(text()).toContain('Bill #INV-1'));
    await type('cable');
    await open({ customerKey: 'cus_2' });
    await until(() => expect(box().value).toBe(''));
  });

  it('prints one slip for the open jobs', async () => {
    await open();
    await until(() => expect(tab('Jobs')).toBeDefined());
    await press(tab('Jobs')!);
    await until(() => expect(button('Print job slip')).toBeDefined());
    await press(button('Print job slip'));
    expect(shown('slip')?.textContent).toBe('r1');
  });

  it('leaves out what the person may not see, and never asks for it', async () => {
    await open({}, []);
    await until(() => expect(tab('Payments')).toBeDefined());
    expect(tab('Warranty')).toBeUndefined();
    expect(tab('Quotes')).toBeUndefined();
    expect(text()).not.toContain('Advance held');
    await press(tab('Payments')!);
    await until(() => expect(text()).toContain('Returns'));
    expect(text()).not.toContain('Advances');
    expect(warrantiesApi.fetchCustomerWarranties).not.toHaveBeenCalled();
    expect(quotationsApi.fetchQuotations).not.toHaveBeenCalled();
  });

  it('calls back for Edit, Delete and Close; the bill screen has only Close', async () => {
    await open();
    await until(() => expect(button('Edit Details')).toBeDefined());
    await press(button('Edit Details'));
    expect(manage.onEdit).toHaveBeenCalledWith(CUSTOMER);
    await press(button('Delete'));
    expect(manage.onDelete).toHaveBeenCalledWith(CUSTOMER);
    await press(button('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);

    await open({ manage: undefined });
    expect(button('Edit Details')).toBeUndefined();
  });
});
