/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { Invoice } from '@/features/billing/types';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { InvoiceDetailDrawer } from '../InvoiceDetailDrawer';
import type { InvoicePaymentModalProps } from '../InvoicePaymentModal';

installDrawerTestEnv();

let PAY: InvoicePaymentModalProps;
let BALANCE: {
  data: { paidCents: number; balanceDueCents: number } | undefined;
  isCurrent: boolean;
};

vi.mock('@/features/billing/hooks/useRegisterSession', () => ({
  useCurrentSession: () => ({ session: null, isLoading: false }),
}));
vi.mock('@/features/billing/hooks/useInvoiceBalance', () => ({
  useInvoiceBalance: () => ({ ...BALANCE, error: null }),
  invalidateInvoiceBalance: vi.fn(),
}));
vi.mock('@/features/billing/hooks/usePayments', () => ({
  useInvoicePayments: () => ({ data: [] }),
  useRecordPayment: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('@/features/billing/hooks/useCreditNotes', () => ({
  useInvoiceCreditNotes: () => ({ data: [] }),
}));
vi.mock('../InvoicePaymentModal', () => ({
  InvoicePaymentModal: (props: InvoicePaymentModalProps) => {
    PAY = props;
    return props.opened ? <output data-testid="pay">{props.amountRupees}</output> : null;
  },
}));

const INVOICE = {
  id: 'inv_1',
  invoiceNumber: 'INV-1',
  customerId: 'cus_1',
  customerName: 'Nimal Perera',
  totalCents: 1_200_000,
  paymentMethod: 'cash',
  status: 'partially_paid',
  isCredit: true,
  createdAt: '2026-12-15T10:00:00Z',
  items: [],
} as unknown as Invoice;

describe('taking a payment straight from a list', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onClose = vi.fn();

  beforeEach(() => {
    onClose.mockReset();
    BALANCE = { data: undefined, isCurrent: false };
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = (hideCustomerLink = false) =>
    act(async () => {
      root.render(
        <TestHarness role="admin">
          <InvoiceDetailDrawer
            back={null}
            opened
            onClose={onClose}
            invoice={INVOICE}
            openPaymentModalOnMount
            hideCustomerLink={hideCustomerLink}
          />
        </TestHarness>
      );
    });
  const pay = () => document.body.querySelector('[data-testid="pay"]');
  const recordButton = () =>
    [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Record Payment')
    );

  it('waits for what is left to pay instead of starting at 0', async () => {
    await render();
    expect(pay()).toBeNull();
    expect(recordButton()?.disabled).toBe(true);

    BALANCE = { data: { paidCents: 400_000, balanceDueCents: 600_000 }, isCurrent: true };
    await render();
    expect(pay()?.textContent).toBe('6000');
    expect(recordButton()?.disabled).toBe(false);
  });

  it('starts from the exact balance, cents included, and keeps nothing from the last payment', async () => {
    BALANCE = { data: { paidCents: 0, balanceDueCents: 125_050 }, isCurrent: true };
    await render();
    expect(pay()?.textContent).toBe('1250.5');

    await act(async () => {
      PAY.onMethodChange('card');
      PAY.onNotesChange('Cheque 118');
      PAY.onClose();
    });
    expect(PAY).toMatchObject({ opened: false, method: 'card', notes: 'Cheque 118' });
    await act(async () => recordButton()?.click());
    expect(PAY).toMatchObject({ opened: true, amountRupees: 1250.5, method: 'cash', notes: '' });
  });

  it('leaves the bill open when Escape is meant for the payment window', async () => {
    const escape = () =>
      act(async () => {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
    await render();
    await escape();
    expect(onClose).toHaveBeenCalledTimes(1);

    BALANCE = { data: { paidCents: 400_000, balanceDueCents: 600_000 }, isCurrent: true };
    await render();
    await escape();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('links the customer’s name, except over their own drawer', async () => {
    await render();
    expect(document.body.querySelector('a[href="/customers?customerKey=cus_1"]')).not.toBeNull();
    await render(true);
    expect(document.body.querySelector('a[href="/customers?customerKey=cus_1"]')).toBeNull();
    expect(document.body.textContent).toContain('Nimal Perera');
  });
});
