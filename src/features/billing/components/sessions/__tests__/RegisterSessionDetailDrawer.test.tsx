/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { RegisterSessionDetailDrawer } from '../RegisterSessionDetailDrawer';
import type { RegisterSession } from '../../../types';

installDrawerTestEnv();

const closedSession: RegisterSession = {
  id: 'ses_2',
  key: 'ses_2',
  sessionNumber: 'SES-000041',
  terminalId: 'side-counter-pos',
  cashierId: 'u2',
  cashierNameSnapshot: 'Bob Silva',
  status: 'closed',
  openedAt: '2026-10-21T08:00:00Z',
  closedAt: '2026-10-21T17:00:00Z',
  closingCashierId: 'u2',
  closingCashierNameSnapshot: 'Bob Silva',
  openingFloatCents: 10000,
  openingDiscrepancyCents: 0,
  expectedCashCents: 35000,
  countedCashCents: 35000,
  cashVarianceCents: 0,
  closingDenominations: {
    '5000': 5,
    '1000': 10,
  },
  totalCashSalesCents: 25000,
  totalCardSalesCents: 10000,
  totalOnlineSalesCents: 5000,
  totalCreditSalesCents: 0,
  creditRepaymentsCents: 0,
  totalCashRefundsCents: 0,
  totalPayInCents: 0,
  totalPayOutCents: 0,
  totalOwnerWithdrawalsCents: 0,
  totalCashDropsCents: 0,
  hasLateMovements: false,
  version: 4,
  createdAt: '2026-10-21T08:00:00Z',
  updatedAt: '2026-10-21T17:00:00Z',
};

vi.mock('@/features/billing/hooks/useRegisterSession', () => ({
  useCurrentSession: () => ({ session: null, isLoading: false }),
  useReverseCashMovement: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSessionDetail: () => ({
    session: closedSession,
    isLoading: false,
  }),
  useCashMovementList: () => ({
    data: {
      movements: [
        {
          id: 'mov_1',
          key: 'mov_1',
          movementNumber: 'MOV-001',
          movementType: 'add_cash',
          direction: 'in',
          amountCents: 5000,
          terminalId: 'side-counter-pos',
          categoryKey: 'ccat_add_cash_test',
          categoryName: 'Change float top-up',
          payeeName: 'Main safe',
          note: 'Counted twice',
          recordedByUserId: 'u2',
          recordedByNameSnapshot: 'Bob Silva',
          recordedLate: false,
          createdAt: '2026-10-21T09:00:00Z',
          updatedAt: '2026-10-21T09:00:00Z',
          version: 1,
        },
        {
          id: 'mov_2',
          key: 'mov_2',
          movementNumber: 'MOV-002',
          movementType: 'petty_expense',
          direction: 'out',
          amountCents: 3000,
          terminalId: 'side-counter-pos',
          categoryKey: 'ccat_petty_x',
          categoryName: 'Fuel',
          reversedByKey: 'mov_2_rev',
          recordedByUserId: 'u2',
          recordedByNameSnapshot: 'Bob Silva',
          recordedLate: false,
          createdAt: '2026-10-21T09:05:00Z',
          updatedAt: '2026-10-21T09:05:00Z',
          version: 1,
        },
        {
          id: 'mov_3',
          key: 'mov_2_rev',
          movementNumber: 'MOV-003',
          movementType: 'petty_expense',
          direction: 'in',
          amountCents: 3000,
          terminalId: 'side-counter-pos',
          categoryKey: 'ccat_petty_x',
          categoryName: 'Fuel',
          reversesKey: 'mov_2',
          approvalReason: 'Wrong amount',
          recordedByUserId: 'u1',
          recordedByNameSnapshot: 'Mia Manager',
          recordedLate: false,
          createdAt: '2026-10-21T09:10:00Z',
          updatedAt: '2026-10-21T09:10:00Z',
          version: 1,
        },
      ],
      total: 3,
      page: 1,
      limit: 100,
      totalPages: 1,
    },
    isLoading: false,
  }),
  useZReport: () => ({
    data: {
      advances: [],
      movementSummary: [
        {
          movementType: 'add_cash',
          direction: 'in',
          categoryName: 'Change float top-up',
          count: 2,
          totalCents: 250000,
        },
      ],
    },
    isLoading: false,
  }),
  useReopenSession: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useConvertVariance: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

// The server's total for the saved count (5 x Rs 5,000 and 10 x Rs 1,000), as literals.
vi.mock('@/features/billing/api/calcApi', () => ({
  calcCashCount: () =>
    Promise.resolve({
      lines: [
        { id: '5000', valueCents: 500_000, count: 5, subtotalCents: 2_500_000 },
        { id: '1000', valueCents: 100_000, count: 10, subtotalCents: 1_000_000 },
      ],
      totalCents: 3_500_000,
    }),
}));
vi.mock('@/features/billing/hooks/useInvoiceBalance', () => ({
  useInvoiceBalance: () => ({
    data: { paidCents: 0, balanceDueCents: 0 },
    isCurrent: true,
    error: null,
  }),
  invalidateInvoiceBalance: vi.fn(),
}));
vi.mock('@/features/billing/hooks/useInvoices', () => ({
  useVoidInvoice: () => ({ mutateAsync: vi.fn() }),
  useCloseInvoice: () => ({ mutateAsync: vi.fn() }),
  useSessionInvoices: () => ({
    data: {
      invoices: [
        {
          id: 'inv_1',
          key: 'inv_1',
          invoiceNumber: 'INV-000042',
          customerName: 'Alice Green',
          paymentMethod: 'cash',
          status: 'paid',
          totalCents: 25000,
          createdAt: '2026-10-21T10:00:00Z',
          items: [],
          isCredit: false,
          subtotalCents: 25000,
          discountCents: 0,
          discountType: 'fixed',
          discountValue: 0,
          cashierId: 'u2',
          cashierName: 'Bob Silva',
          isOverdue: false,
          creditNoteCount: 0,
          hasCreditNotes: false,
          refundedCents: 0,
        },
      ],
      total: 1,
      page: 1,
      limit: 15,
      totalPages: 1,
    },
    isLoading: false,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/features/billing/hooks/usePayments', () => ({
  useInvoicePayments: () => ({ data: [] }),
  useRecordPayment: () => ({ mutateAsync: vi.fn() }),
}));

vi.mock('@/features/billing/hooks/useCreditNotes', () => ({
  useInvoiceCreditNotes: () => ({ data: [] }),
}));

vi.mock('@/features/billing/hooks/useZReportDocument', () => ({
  useZReportDocument: () => ({
    blob: null,
    loading: false,
    error: null,
    errorCode: null,
    isPaused: false,
  }),
  useZReportDocumentDesign: () => ({
    data: null,
    isLoading: false,
  }),
}));

vi.mock('@/shared/components/PdfCanvasViewer', () => ({
  PdfCanvasViewer: () => null,
}));

describe('RegisterSessionDetailDrawer', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const renderComponent = async () => {
    await act(async () => {
      root.render(
        <TestHarness role="admin">
          <RegisterSessionDetailDrawer opened={true} onClose={vi.fn()} session={closedSession} />
        </TestHarness>
      );
    });
  };

  const text = () => document.body.textContent ?? '';

  it('renders session header, terminal and cashier information', async () => {
    await renderComponent();
    expect(text()).toContain('SES-000041');
    expect(text()).toContain('side-counter-pos');
    expect(text()).toContain('Bob Silva');
  });

  it('renders KPI financial figures', async () => {
    await renderComponent();
    expect(text()).toContain('Total Gross Sales');
    expect(text()).toContain('Opening Float');
    expect(text()).toContain('Counted Cash');
    expect(text()).toContain('Cash Variance');
    expect(text()).toContain('Balanced');
  });

  it('renders denomination breakdown when present', async () => {
    await renderComponent();
    expect(text()).toContain('Denomination Count Breakdown');
  });

  it('renders action buttons in footer (View Z-Report and Reopen Shift)', async () => {
    await renderComponent();
    const zReportBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('View Z-Report')
    );
    const reopenBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reopen Shift')
    );

    expect(zReportBtn).toBeDefined();
    expect(reopenBtn).toBeDefined();
  });

  it('switches to Movements tab and renders movement log', async () => {
    await renderComponent();
    const movementsTab = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Movements')
    );
    expect(movementsTab).toBeDefined();

    await act(async () => {
      movementsTab?.click();
    });

    expect(text()).toContain('Change float top-up');
    expect(text()).toContain('Main safe');
    expect(text()).toContain('Counted twice');
    expect(text()).toContain('Add cash to drawer');
    // A reversed entry says so, its reversal is labelled and carries the reason, and the totals net out.
    expect(text()).toContain('Reversed');
    expect(text()).toContain('Reversal');
    expect(text()).toContain('Wrong amount');
    expect(text()).toContain('-Rs. 0.00');
    // The server's totals by kind and category sit above the log.
    expect(text()).toContain('By kind and category');
    expect(text()).toContain('Add cash to drawer · Change float top-up');
    expect(text()).toContain('× 2');
    // Every payout has a voucher to print again.
    expect(document.body.querySelector('button[aria-label^="Print voucher"]')).not.toBeNull();
  });

  it('narrows the movement log by the words typed and says when nothing matches', async () => {
    await renderComponent();
    const movementsTab = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Movements')
    );
    await act(async () => {
      movementsTab?.click();
    });
    const search = document.body.querySelector<HTMLInputElement>('input[placeholder^="Voucher"]')!;
    const type = async (value: string) =>
      act(async () => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        setter.call(search, value);
        search.dispatchEvent(new Event('input', { bubbles: true }));
      });
    await type('main safe');
    const rows = () => document.body.querySelectorAll('tbody tr').length;
    expect(text()).toContain('Main safe');
    const matching = rows();
    await type('zzzz-nothing');
    expect(text()).toContain('No movement matches');
    expect(rows()).toBeLessThan(matching);
  });

  it('switches to Invoices tab, displays paginated invoices, and opens InvoiceDetailDrawer on row click', async () => {
    await renderComponent();
    const invoicesTab = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Invoices')
    );
    expect(invoicesTab).toBeDefined();

    await act(async () => {
      invoicesTab?.click();
    });

    expect(text()).toContain('INV-000042');
    expect(text()).toContain('Alice Green');

    // Click the invoice row to open InvoiceDetailDrawer on top
    const invoiceRow = Array.from(
      document.body.querySelectorAll<HTMLElement>('[data-testid="shift-invoice-row"]')
    ).find((row) => row.textContent?.includes('INV-000042'));
    expect(invoiceRow).toBeDefined();

    await act(async () => {
      invoiceRow?.click();
    });

    // InvoiceDetailDrawer title appears with high-level invoice header (it opens through a transition)
    await act(async () => {
      await vi.waitFor(() => expect(text()).toContain('Invoice #INV-000042'));
    });
    // Session drawer header is still mounted underneath
    expect(text()).toContain('SES-000041');
  });
});
