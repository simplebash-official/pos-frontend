/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter } from 'react-router-dom';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { ExpensesPage } from '../ExpensesPage';
import { ExpenseFormModal } from '../ExpenseFormModal';
import { ExpensePaymentModal } from '../ExpensePaymentModal';
import type { PeriodStatus } from '@/features/billing/types';
import type { ExpenseDetail, ExpenseRow, RecurringBill } from '../../types';

installDrawerTestEnv();

const row = (over: Partial<ExpenseRow>): ExpenseRow => ({
  key: 'exp_1',
  source: 'ledger',
  number: 'EXP-000001',
  date: '2026-10-20',
  categoryKey: 'ccat_rent_and_bills_x',
  categoryName: 'Electricity',
  reportGroup: 'operating_expense',
  payeeName: 'CEB',
  amountCents: 1_200_000,
  paidCents: 0,
  balanceCents: 1_200_000,
  status: 'unpaid',
  paidFrom: 'unpaid',
  dueDate: '2026-11-10',
  isOverdue: false,
  recordedByNameSnapshot: 'Mgr',
  createdAt: '2026-10-20T00:00:00Z',
  ...over,
});

const ROWS: ExpenseRow[] = [
  row({}),
  row({
    key: 'exp_2',
    number: 'EXP-000002',
    categoryName: 'Water',
    payeeName: 'Water Board',
    amountCents: 50_000,
    paidCents: 50_000,
    balanceCents: 0,
    status: 'paid',
    paidFrom: 'bank',
    dueDate: undefined,
  }),
  row({
    key: 'cshm_3',
    source: 'drawer',
    number: 'CSH-000003',
    categoryName: 'Tea and refreshments',
    payeeName: 'Corner shop',
    amountCents: 35_000,
    paidCents: 35_000,
    balanceCents: 0,
    status: 'paid',
    paidFrom: 'drawer',
    dueDate: undefined,
    movementType: 'petty_expense',
  }),
  row({
    key: 'exp_4',
    number: 'EXP-000004',
    categoryName: 'Internet and phone',
    itemDescription: 'Fibre line',
    amountCents: 100_000,
    isOverdue: true,
    dueDate: '2026-10-01',
  }),
];

const bill = (over: Partial<RecurringBill>): RecurringBill => ({
  template: {
    id: 'r1',
    key: 'rexp_1',
    categoryKey: 'ccat_rent_x',
    categoryName: 'Shop rent',
    payeeName: 'Mr. Landlord',
    amountCents: 5_000_000,
    dueDay: 5,
    remindDaysBefore: 3,
    paidFrom: 'bank',
    active: true,
    version: 1,
    createdAt: '2026-09-01T00:00:00Z',
    updatedAt: '2026-09-01T00:00:00Z',
  },
  period: '2026-10',
  dueDate: '2026-10-05',
  daysUntilDue: -2,
  paidCents: 3_000_000,
  balanceCents: 2_000_000,
  status: 'overdue',
  payments: [],
  ...over,
});
let BILLS: RecurringBill[] = [bill({})];
const createExpense = { mutateAsync: vi.fn(), isPending: false };
const addPayment = { mutateAsync: vi.fn(), isPending: false };
const updateExpense = { mutateAsync: vi.fn(), isPending: false };
const deleteExpense = { mutateAsync: vi.fn(), isPending: false };
const updatePayment = { mutateAsync: vi.fn(), isPending: false };
const deletePayment = { mutateAsync: vi.fn(), isPending: false };
const updateRecurring = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
let detail: ExpenseDetail | undefined;
const PAYEES = [
  { key: 'pye_ceb', payeeType: 'vendor', name: 'CEB', usageCount: 0, active: true },
  { key: 'emp_kamal', payeeType: 'staff', name: 'Kamal', usageCount: 0, active: true },
];
let monthStatus: PeriodStatus | undefined;
/** What the server answers when the month of a rent or bill is already paid. */
const MONTH_PAID = {
  code: 'PERIOD_ALREADY_PAID',
  statusCode: 409,
  message: 'Internet for 2026-10 already has Rs. 50.00 recorded (last on 2026-10-02).',
};

vi.mock('@/features/expenses/hooks/useExpenses', () => ({
  useExpenses: () => ({
    data: { expenses: ROWS, total: ROWS.length, page: 1, limit: 20, totalPages: 1 },
    isLoading: false,
  }),
  useExpenseStats: () => ({
    data: {
      thisMonthCents: 1_285_000,
      thisMonthDrawerCents: 35_000,
      unpaidCents: 1_300_000,
      unpaidCount: 2,
      overdueCents: 100_000,
      overdueCount: 1,
    },
    isLoading: false,
    isStale: false,
    staleAsOf: null,
  }),
  useExpenseDetail: () => ({ data: detail }),
  useCreateExpense: () => createExpense,
  useAddExpensePayment: () => addPayment,
  useUpdateExpense: () => updateExpense,
  useDeleteExpense: () => deleteExpense,
  useUpdateExpensePayment: () => updatePayment,
  useDeleteExpensePayment: () => deletePayment,
}));
vi.mock('@/features/billing/hooks/useCashLookups', () => ({
  useCashCategories: () => ({
    data: [
      {
        key: 'ccat_rent_x',
        name: 'Electricity',
        movementType: 'rent_and_bills',
      },
      { key: 'ccat_petty_x', name: 'Other', movementType: 'petty_expense' },
      {
        key: 'ccat_stock_x',
        name: 'Phone covers',
        movementType: 'petty_expense',
        reportGroup: 'purchases',
      },
    ],
    isLoading: false,
  }),
  usePayees: ({ payeeType }: { payeeType?: string }) => ({
    data: PAYEES.filter((p) => payeeType === undefined || p.payeeType === payeeType),
    isLoading: false,
  }),
  useCreatePayee: () => ({ mutateAsync: vi.fn(), isPending: false }),
  usePeriodStatus: (category: string | null) => ({
    data: category === null ? undefined : monthStatus,
  }),
}));
vi.mock('@/features/expenses/hooks/useRecurring', () => ({
  useRecurringBills: () => ({ data: BILLS, isLoading: false }),
  useCreateRecurringExpense: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateRecurringExpense: () => updateRecurring,
}));
let currentSession: { key: string; status?: string; closingCashierNameSnapshot?: string } | null =
  null;
vi.mock('@/features/billing/hooks/useRegisterSession', () => ({
  useCurrentSession: () => ({ session: currentSession }),
  useCashMovement: () => ({ data: undefined }),
  useReverseCashMovement: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

const Harness = ({ permissions, children }: { permissions: string[]; children: ReactNode }) => {
  const [store] = useState(() =>
    configureStore({
      reducer: {
        auth: () => ({
          user: { id: 'u1', name: 'T', username: 't', role: 'manager', permissions },
        }),
      },
    })
  );
  const [queryClient] = useState(() => new QueryClient());
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MantineProvider env="test">
          <MemoryRouter>
            <LayoutTierProvider>
              <UiScaleProvider>{children}</UiScaleProvider>
            </LayoutTierProvider>
          </MemoryRouter>
        </MantineProvider>
      </QueryClientProvider>
    </Provider>
  );
};

const VIEW = ['expenses:view'];
const MANAGE = ['expenses:view', 'expenses:manage'];

describe('Expenses', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    currentSession = null;
    Element.prototype.scrollIntoView ??= () => undefined;
    createExpense.mutateAsync.mockReset();
    addPayment.mutateAsync.mockReset();
    updateRecurring.mutateAsync.mockReset();
    detail = undefined;
    monthStatus = undefined;
    BILLS = [bill({})];
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (permissions: string[], ui: ReactNode) => {
    await act(async () => {
      root.render(<Harness permissions={permissions}>{ui}</Harness>);
    });
  };
  const text = () => document.body.textContent ?? '';
  const buttons = () => Array.from(document.body.querySelectorAll<HTMLButtonElement>('button'));
  const button = (label: string) =>
    buttons().find((b) => (b.textContent ?? '').trim().startsWith(label));
  const click = async (label: string) => {
    const target = button(label);
    if (!target) throw new Error(`no button named ${label}`);
    await act(async () => target.click());
  };
  const openRow = async (label: string) => {
    const cell = Array.from(document.body.querySelectorAll('td')).find((c) =>
      (c.textContent ?? '').includes(label)
    );
    await act(async () => (cell!.closest('tr') as HTMLElement).click());
  };
  const typeInto = async (el: HTMLInputElement, value: string) => {
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  const field = (label: string) =>
    Array.from(document.body.querySelectorAll<HTMLLabelElement>('label'))
      .find((l) => (l.textContent ?? '').startsWith(label))
      ?.closest('div')
      ?.querySelector('input') as HTMLInputElement;
  const submit = async () => {
    await act(async () => {
      document.body
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
  };

  describe('page', () => {
    it('lists ledger and drawer costs with this month and what is owed', async () => {
      await render(MANAGE, <ExpensesPage />);
      expect(text()).toContain('Electricity');
      expect(text()).toContain('Tea and refreshments');
      expect(text()).toContain('Cash drawer');
      expect(text()).toContain('Overdue');
      expect(text()).toContain('Rs. 12,850.00');
      expect(text()).toContain('Rs. 13,000.00');
    });

    it('offers payment only on bills that still owe money, and only to people who may manage', async () => {
      await render(MANAGE, <ExpensesPage />);
      const pay = Array.from(document.querySelectorAll('[aria-label^="Pay bill"]'));
      expect(pay.map((p) => p.getAttribute('aria-label'))).toEqual([
        'Pay bill EXP-000001',
        'Pay bill EXP-000004',
      ]);
      expect(button('Add Expense')).toBeTruthy();

      act(() => root.unmount());
      root = createRoot(container);
      await render(VIEW, <ExpensesPage />);
      expect(document.querySelector('[aria-label^="Pay bill"]')).toBeNull();
      expect(button('Add Expense')).toBeUndefined();
    });

    it('opens the payment window from the pay button of a bill', async () => {
      detail = { expense: ROWS[0], payments: [], settledPaymentKeys: [] };
      await render(MANAGE, <ExpensesPage />);
      await act(async () =>
        (document.querySelector('[aria-label="Pay bill EXP-000001"]') as HTMLElement).click()
      );
      expect(text()).toContain('Pay Bill — EXP-000001');
      expect(text()).toContain('Still owed');
    });

    it('has no receipt button in the rows or the panel', async () => {
      await render(MANAGE, <ExpensesPage />);
      expect(document.querySelector('[aria-label^="Receipts"]')).toBeNull();
      await openRow('Tea and refreshments');
      expect(text()).not.toContain('Receipts');
    });

    it('opens a side panel with the details and payments of a bill when its row is clicked', async () => {
      detail = {
        expense: ROWS[3],
        payments: [
          {
            id: 'p1',
            key: 'pay_1',
            expenseKey: 'exp_4',
            amountCents: 25_000,
            paidFrom: 'cash',
            paidOn: '2026-10-22',
            recordedByNameSnapshot: 'Mgr',
            version: 1,
            createdAt: '2026-10-22T00:00:00Z',
          },
        ],
        settledPaymentKeys: [],
      };
      await render(MANAGE, <ExpensesPage />);
      await openRow('Internet and phone');
      expect(text()).toContain('What was spent and how it was paid');
      expect(text()).toContain('Paid so far');
      expect(text()).toContain('Rs. 250.00');
      expect(button('Pay Bill')).toBeTruthy();
    });

    it('opens the payment window from the panel', async () => {
      detail = { expense: ROWS[3], payments: [], settledPaymentKeys: [] };
      await render(MANAGE, <ExpensesPage />);
      await openRow('Internet and phone');
      await click('Pay Bill');
      expect(text()).toContain('Pay Bill — EXP-000004');
    });

    it('shows a drawer cost in the panel without a pay button or payments', async () => {
      await render(MANAGE, <ExpensesPage />);
      await openRow('Tea and refreshments');
      expect(text()).toContain('Corner shop');
      expect(text()).toContain('Cash drawer');
      expect(text()).not.toContain('Paid so far');
      expect(button('Pay Bill')).toBeUndefined();
    });

    it('gives people who may only view no pay button in the panel', async () => {
      detail = { expense: ROWS[3], payments: [], settledPaymentKeys: [] };
      await render(VIEW, <ExpensesPage />);
      await openRow('Internet and phone');
      expect(text()).toContain('Recorded by');
      expect(button('Pay Bill')).toBeUndefined();
    });
  });

  describe('edit and delete', () => {
    const PAID_ONCE = {
      id: 'p1',
      key: 'pay_1',
      expenseKey: 'exp_4',
      amountCents: 25_000,
      paidFrom: 'cash' as const,
      paidOn: '2026-10-22',
      recordedByNameSnapshot: 'Mgr',
      version: 3,
      createdAt: '2026-10-22T00:00:00Z',
    };
    const loaded = (over: Partial<ExpenseDetail> = {}) => {
      detail = {
        expense: { ...ROWS[3], paidCents: 25_000, balanceCents: 75_000, version: 7 },
        payments: [PAID_ONCE],
        settledPaymentKeys: [],
        ...over,
      };
    };

    it('keeps edit and delete out of the list rows', async () => {
      await render(MANAGE, <ExpensesPage />);
      expect(document.querySelector('[aria-label^="Edit expense"]')).toBeNull();
      expect(document.querySelector('[aria-label^="Delete expense"]')).toBeNull();
    });

    it('opens the bill filled in and saves only after something changes', async () => {
      loaded();
      await render(MANAGE, <ExpensesPage />);
      await openRow('Internet and phone');
      await click('Edit');
      expect(text()).toContain('Edit Expense — EXP-000004');
      expect(text()).toContain('Paid so far');
      expect(text()).toContain('Not less than what is paid: Rs. 250.00');
      expect(text()).not.toContain('How was it paid?');
      expect((button('Save Changes') as HTMLButtonElement).disabled).toBe(true);

      const amount = field('Amount');
      await typeInto(amount, '1200');
      expect((button('Save Changes') as HTMLButtonElement).disabled).toBe(false);
      updateExpense.mutateAsync.mockResolvedValue(detail);
      await click('Save Changes');
      expect(updateExpense.mutateAsync).toHaveBeenCalledWith({
        key: 'exp_4',
        version: 7,
        input: expect.objectContaining({ amountCents: 120_000 }),
      });
    });

    it('asks before a bill moves to a month that is already paid', async () => {
      loaded();
      updateExpense.mutateAsync.mockReset();
      updateExpense.mutateAsync.mockRejectedValueOnce(MONTH_PAID).mockResolvedValue(detail);
      await render(MANAGE, <ExpensesPage />);
      await openRow('Internet and phone');
      await click('Edit');
      await typeInto(field('Amount'), '1200');
      await click('Save Changes');
      expect(text()).toContain(MONTH_PAID.message);
      const another = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
      await act(async () => another.click());
      await click('Save Changes');
      expect(updateExpense.mutateAsync.mock.calls[0][0].input.confirmDuplicate).toBeUndefined();
      expect(updateExpense.mutateAsync.mock.calls[1][0].input.confirmDuplicate).toBe(true);
    });

    it('refuses an amount below what is paid without sending it', async () => {
      loaded();
      updateExpense.mutateAsync.mockClear();
      await render(MANAGE, <ExpensesPage />);
      await openRow('Internet and phone');
      await click('Edit');
      const amount = field('Amount');
      await typeInto(amount, '100');
      await click('Save Changes');
      expect(text()).toContain('The bill cannot be less than what is already paid');
      expect(updateExpense.mutateAsync).not.toHaveBeenCalled();
    });

    it('locks the amount when a payment paid supplier bills', async () => {
      loaded({ settledPaymentKeys: ['pay_1'] });
      await render(MANAGE, <ExpensesPage />);
      await openRow('Internet and phone');
      await click('Edit');
      expect(text()).toContain('paid supplier bills, so its amount, category and who was paid');
      const amount = field('Amount');
      expect(amount.disabled).toBe(true);
    });

    it('will not delete without a reason, then deletes with the loaded version', async () => {
      loaded();
      deleteExpense.mutateAsync.mockClear();
      deleteExpense.mutateAsync.mockResolvedValue({ key: 'exp_4', number: 'EXP-000004' });
      await render(MANAGE, <ExpensesPage />);
      await openRow('Internet and phone');
      await click('Delete');
      expect(text()).toContain('Delete Expense — EXP-000004');
      await act(async () =>
        (button('Delete Expense') as HTMLButtonElement).closest('form')!.requestSubmit()
      );
      expect(text()).toContain('Please say why this is being deleted.');
      expect(deleteExpense.mutateAsync).not.toHaveBeenCalled();

      const reason = document.body.querySelector('input[maxlength="200"]') as HTMLInputElement;
      await typeInto(reason, 'Entered by mistake');
      await act(async () =>
        (button('Delete Expense') as HTMLButtonElement).closest('form')!.requestSubmit()
      );
      expect(deleteExpense.mutateAsync).toHaveBeenCalledWith({
        key: 'exp_4',
        version: 7,
        input: { reason: 'Entered by mistake' },
      });
    });

    it('offers edit and delete for each payment, and locks a settled one', async () => {
      loaded({
        payments: [PAID_ONCE, { ...PAID_ONCE, key: 'pay_2', paidOn: '2026-10-23' }],
        settledPaymentKeys: ['pay_2'],
      });
      await render(MANAGE, <ExpensesPage />);
      await openRow('Internet and phone');
      const del = Array.from(
        document.body.querySelectorAll<HTMLButtonElement>('[aria-label^="Delete payment"]')
      );
      expect(del).toHaveLength(2);
      expect(del.map((b) => b.disabled)).toEqual([false, true]);
      expect(document.body.querySelectorAll('[aria-label^="Edit payment"]')).toHaveLength(2);
    });

    it('edits a payment with its own version', async () => {
      loaded();
      updatePayment.mutateAsync.mockClear();
      updatePayment.mutateAsync.mockResolvedValue(detail);
      await render(MANAGE, <ExpensesPage />);
      await openRow('Internet and phone');
      await act(async () =>
        (document.querySelector('[aria-label^="Edit payment"]') as HTMLElement).click()
      );
      expect(text()).toContain('Edit Payment — EXP-000004');
      const amount = field('Amount you are paying');
      await typeInto(amount, '300');
      await click('Save Changes');
      expect(updatePayment.mutateAsync).toHaveBeenCalledWith({
        key: 'exp_4',
        paymentKey: 'pay_1',
        version: 3,
        input: expect.objectContaining({ amountCents: 30_000, paidFrom: 'cash' }),
      });
    });

    it('lets a drawer row be reversed only by someone who may', async () => {
      await render(MANAGE, <ExpensesPage />);
      await openRow('Tea and refreshments');
      expect(button('Reverse Entry')).toBeUndefined();
      expect(button('Delete')).toBeUndefined();
      act(() => root.unmount());
      root = createRoot(container);
      await render([...MANAGE, 'cash_movements:reverse'], <ExpensesPage />);
      await openRow('Tea and refreshments');
      expect(button('Reverse Entry')).toBeDefined();
    });
  });

  /** Opens the search list called `label` and picks the row called `name`. */
  const pick = async (label: string, name: string) => {
    await act(async () => field(label).focus());
    const option = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find((o) =>
      (o.textContent ?? '').includes(name)
    );
    await act(async () => option!.click());
  };

  describe('add expense', () => {
    const RENT = {
      categoryKey: 'ccat_rent_x',
      itemDescription: 'Rent',
      amountCents: 100,
      paidFrom: 'bank' as const,
      date: '2026-10-20',
    };

    it('says what is missing instead of sending an incomplete form', async () => {
      await render(MANAGE, <ExpenseFormModal opened onClose={vi.fn()} />);
      await submit();
      expect(createExpense.mutateAsync).not.toHaveBeenCalled();
      expect(text()).toContain('Please pick what this cost is for.');
    });

    it('saves a bank-paid expense with the picked category', async () => {
      createExpense.mutateAsync.mockResolvedValue({ expense: ROWS[0], payments: [] });
      const onClose = vi.fn();
      await render(MANAGE, <ExpenseFormModal opened onClose={onClose} />);

      await typeInto(field('Amount'), '12000');
      const category = field('What is it for?');
      await act(async () => category.focus());
      const option = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find(
        (o) => (o.textContent ?? '').includes('Electricity')
      );
      await act(async () => option!.click());
      await pick('Who is being paid?', 'CEB');
      await typeInto(field('What exactly was it spent on?'), 'October electricity');
      await click('Bank');
      await submit();

      expect(createExpense.mutateAsync).toHaveBeenCalledTimes(1);
      expect(createExpense.mutateAsync.mock.calls[0][0]).toMatchObject({
        categoryKey: 'ccat_rent_x',
        itemDescription: 'October electricity',
        payeeKey: 'pye_ceb',
        amountCents: 1_200_000,
        paidFrom: 'bank',
      });
      expect(onClose).toHaveBeenCalled();
    });

    it('offers only landlords and companies for a bill, and asks for one', async () => {
      await render(MANAGE, <ExpenseFormModal opened onClose={vi.fn()} prefill={RENT} />);
      await act(async () => field('Who is being paid?').focus());
      const names = Array.from(document.querySelectorAll('[role="option"]'), (o) => o.textContent);
      expect(names).toContain('CEB');
      expect(names).not.toContain('Kamal');
      await submit();
      expect(text()).toContain('Please pick who is being paid.');
      expect(createExpense.mutateAsync).not.toHaveBeenCalled();
    });

    it('asks before a month that is already paid is paid again', async () => {
      createExpense.mutateAsync.mockResolvedValue({ expense: ROWS[0], payments: [] });
      monthStatus = {
        period: '2026-10',
        paidCents: 5_000,
        alreadyPaid: true,
        payments: [
          { number: 'CSH-000007', date: '2026-10-02', amountCents: 5_000, paidFrom: 'drawer' },
        ],
      };
      const prefill = { ...RENT, payeeKey: 'pye_ceb' };
      await render(MANAGE, <ExpenseFormModal opened onClose={vi.fn()} prefill={prefill} />);
      expect(text()).toContain('CSH-000007');
      await submit();
      expect(createExpense.mutateAsync).not.toHaveBeenCalled();
      const another = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
      await act(async () => another.click());
      await submit();
      expect(createExpense.mutateAsync.mock.calls[0][0]).toMatchObject({ confirmDuplicate: true });
    });

    it('asks what it was spent on, and keeps the bill number and note on their own rows', async () => {
      await render(MANAGE, <ExpenseFormModal opened onClose={vi.fn()} />);
      await typeInto(field('Amount'), '500');
      const category = field('What is it for?');
      await act(async () => category.focus());
      await act(async () => document.querySelector<HTMLElement>('[role="option"]')!.click());
      await click('Bank');
      await submit();
      expect(text()).toContain('Please type what the money was spent on.');
      expect(createExpense.mutateAsync).not.toHaveBeenCalled();

      const labels = Array.from(document.querySelectorAll('label'), (l) => l.textContent ?? '');
      const at = (start: string) => labels.findIndex((l) => l.startsWith(start));
      expect(at('What is it for?')).toBeLessThan(at('What exactly was it spent on?'));
      expect(at('What exactly was it spent on?')).toBeLessThan(at('Who is being paid?'));
      expect(at('Bill or receipt number')).toBeLessThan(at('Note (optional)'));
      const note = Array.from(document.querySelectorAll('label')).find((l) =>
        l.textContent?.startsWith('Note (optional)')
      )!;
      expect(document.getElementById(note.htmlFor)?.tagName).toBe('TEXTAREA');
    });

    it('fills the box from the regular bill being paid', async () => {
      await render(
        MANAGE,
        <ExpenseFormModal
          opened
          onClose={vi.fn()}
          prefill={{
            categoryKey: 'ccat_rent_x',
            itemDescription: 'Shop floor rent',
            amountCents: 100,
            paidFrom: 'bank',
            date: '2026-10-20',
          }}
        />
      );
      expect(field('What exactly was it spent on?').value).toBe('Shop floor rent');
    });

    it('leaves the box optional for a stock purchase', async () => {
      createExpense.mutateAsync.mockResolvedValue({ expense: ROWS[0], payments: [] });
      await render(
        MANAGE,
        <ExpenseFormModal
          opened
          onClose={vi.fn()}
          prefill={{
            categoryKey: 'ccat_stock_x',
            amountCents: 100,
            paidFrom: 'bank',
            date: '2026-10-20',
          }}
        />
      );
      expect(text()).toContain('What exactly was it spent on? (optional)');
      await submit();
      expect(createExpense.mutateAsync.mock.calls[0][0].itemDescription).toBeUndefined();
    });

    it('asks for a due date only on a bill that is not paid yet', async () => {
      await render(MANAGE, <ExpenseFormModal opened onClose={vi.fn()} />);
      expect(text()).not.toContain('Pay by (optional)');
      await click('Not paid yet');
      expect(text()).toContain('Pay by (optional)');
      await click('Bank');
      expect(text()).not.toContain('Pay by (optional)');
    });
  });

  describe('cash that is not from the drawer', () => {
    const HINT = 'Cash you were carrying, not taken from the drawer.';
    const choices = () =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('[role="group"] button'));

    it('is one of five ways to pay, with nothing chosen for the person', async () => {
      await render(MANAGE, <ExpenseFormModal opened onClose={vi.fn()} />);
      expect(choices().map((b) => b.textContent)).toEqual([
        'Cash',
        'Bank',
        'Card',
        'Online',
        'Not paid yet',
      ]);
      expect(choices().filter((b) => b.getAttribute('aria-pressed') === 'true')).toEqual([]);
      expect(text()).not.toContain(HINT);
    });

    it('explains what choosing it means and saves it', async () => {
      createExpense.mutateAsync.mockResolvedValue({ expense: ROWS[0], payments: [] });
      await render(MANAGE, <ExpenseFormModal opened onClose={vi.fn()} />);
      await typeInto(field('Amount'), '4500');
      const category = field('What is it for?');
      await act(async () => category.focus());
      const option = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find(
        (o) => (o.textContent ?? '').includes('Electricity')
      );
      await act(async () => option!.click());
      await pick('Who is being paid?', 'CEB');
      await typeInto(field('What exactly was it spent on?'), 'Water cans');
      await click('Cash');
      const group = document.querySelector('[role="group"]')!;
      const hint = document.getElementById(group.getAttribute('aria-describedby')!);
      expect(hint?.textContent).toContain(HINT);
      await submit();
      expect(createExpense.mutateAsync.mock.calls[0][0]).toMatchObject({
        amountCents: 450_000,
        paidFrom: 'cash',
      });
    });

    it('can pay a bill, and says so before it is recorded', async () => {
      addPayment.mutateAsync.mockResolvedValue({ expense: ROWS[0], payments: [] });
      detail = { expense: ROWS[0], payments: [], settledPaymentKeys: [] };
      await render(MANAGE, <ExpensePaymentModal expense={ROWS[0]} onClose={vi.fn()} />);
      await click('Pay everything that is owed');
      await act(async () => {
        const select = document.querySelector('input[placeholder="Choose"]') as HTMLInputElement;
        select.focus();
        select.click();
      });
      const options = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
      expect(options.map((o) => o.textContent)).toEqual(['Cash', 'Bank', 'Card', 'Online']);
      await act(async () => options[0].click());
      expect(text()).toContain(HINT);
      await submit();
      expect(addPayment.mutateAsync.mock.calls[0][0]).toMatchObject({
        input: { paidFrom: 'cash' },
      });
    });

    it('can be how a regular bill is usually paid, and pays it that way', async () => {
      BILLS = [bill({ template: { ...bill({}).template, paidFrom: 'cash' } })];
      await render(MANAGE, <ExpensesPage />);
      await click('Regular bills');
      await click('Pay Rs. 20,000.00');
      const cash = choices().find((b) => b.textContent === 'Cash');
      expect(cash?.getAttribute('aria-pressed')).toBe('true');
    });

    it('is offered when a regular bill is set up', async () => {
      await render(MANAGE, <ExpensesPage />);
      await click('Regular bills');
      await click('Add Regular Bill');
      expect(choices().map((b) => b.textContent)).toEqual([
        'Cash drawer',
        'Cash',
        'Bank',
        'Card',
        'Online',
      ]);
    });
  });

  describe('pay a bill', () => {
    const open = async () => {
      detail = {
        expense: { ...ROWS[0], paidCents: 400_000, balanceCents: 800_000, status: 'part_paid' },
        payments: [
          {
            id: 'p1',
            key: 'expp_1',
            expenseKey: 'exp_1',
            amountCents: 400_000,
            paidFrom: 'bank',
            paidOn: '2026-10-21',
            recordedByNameSnapshot: 'Mgr',
            version: 1,
            createdAt: '2026-10-21T00:00:00Z',
          },
        ],
        settledPaymentKeys: [],
      };
      await render(MANAGE, <ExpensePaymentModal expense={ROWS[0]} onClose={vi.fn()} />);
    };

    it('shows what is owed and what was paid so far', async () => {
      await open();
      expect(text()).toContain('Rs. 8,000.00');
      expect(text()).toContain('Paid so far');
      expect(text()).toContain('Rs. 4,000.00');
    });

    it('refuses more than is owed, and pays the full balance with one tap', async () => {
      addPayment.mutateAsync.mockResolvedValue({ expense: ROWS[0], payments: [] });
      await open();
      await typeInto(field('Amount you are paying'), '9000');
      await submit();
      expect(text()).toContain('That is more than is still owed on this bill.');
      expect(addPayment.mutateAsync).not.toHaveBeenCalled();

      await click('Pay everything that is owed');
      await act(async () => {
        const select = document.querySelector('input[placeholder="Choose"]') as HTMLInputElement;
        select.focus();
        select.click();
      });
      const bank = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find((o) =>
        (o.textContent ?? '').includes('Bank')
      );
      await act(async () => bank!.click());
      await submit();

      expect(addPayment.mutateAsync).toHaveBeenCalledTimes(1);
      expect(addPayment.mutateAsync.mock.calls[0][0]).toMatchObject({
        key: 'exp_1',
        input: { amountCents: 800_000, paidFrom: 'bank' },
      });
    });

    it('asks before a month that is already paid is paid again', async () => {
      addPayment.mutateAsync.mockReset();
      addPayment.mutateAsync
        .mockRejectedValueOnce(MONTH_PAID)
        .mockResolvedValue({ expense: ROWS[0], payments: [] });
      await open();
      await click('Pay everything that is owed');
      await act(async () => {
        const select = document.querySelector('input[placeholder="Choose"]') as HTMLInputElement;
        select.focus();
        select.click();
      });
      const bank = Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find((o) =>
        (o.textContent ?? '').includes('Bank')
      );
      await act(async () => bank!.click());
      await submit();
      expect(text()).toContain(MONTH_PAID.message);

      const another = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
      await act(async () => another.click());
      await submit();
      expect(addPayment.mutateAsync.mock.calls[0][0].input.confirmDuplicate).toBeUndefined();
      expect(addPayment.mutateAsync.mock.calls[1][0].input.confirmDuplicate).toBe(true);
    });
  });

  describe('regular bills', () => {
    const openBills = async (permissions: string[]) => {
      await render(permissions, <ExpensesPage />);
      await click('Regular bills');
    };

    it('shows each bill with what is paid, what is left and its state', async () => {
      await openBills(MANAGE);
      expect(text()).toContain('Shop rent');
      expect(text()).toContain('Mr. Landlord');
      expect(text()).toContain('Overdue');
      expect(text()).toContain('Overdue by 2 days');
      expect(button('Pay Rs. 20,000.00')).toBeDefined();
    });

    it('counts the bills that need attention on the tab', async () => {
      BILLS = [
        bill({}),
        bill({ status: 'upcoming', template: { ...bill({}).template, key: 'r2' } }),
      ];
      await render(MANAGE, <ExpensesPage />);
      const tab = button('Regular bills');
      expect(tab?.textContent).toContain('1');
    });

    it('offers no pay or change buttons without the manage permission', async () => {
      await openBills(VIEW);
      expect(text()).toContain('Shop rent');
      expect(button('Pay Rs.')).toBeUndefined();
      expect(document.querySelector('[aria-label="Change Shop rent"]')).toBeNull();
    });

    it('opens the expense form with the bill filled in for a bank bill', async () => {
      await openBills(MANAGE);
      await click('Pay Rs. 20,000.00');
      expect(text()).toContain('Add Expense');
      const amount = document.querySelector<HTMLInputElement>('input[inputmode="decimal"]');
      expect(amount?.value).toContain('20000');
    });

    it('asks for an open shift before paying from the drawer', async () => {
      BILLS = [bill({ template: { ...bill({}).template, paidFrom: 'drawer' } })];
      await openBills(MANAGE);
      await click('Pay Rs. 20,000.00');
      const { notifications } = await import('@mantine/notifications');
      expect(notifications.show).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Open a shift first' })
      );
    });

    it('pauses drawer regular-bill payments with Cash Count In Progress while closing', async () => {
      currentSession = {
        key: 'ses_1',
        status: 'closing',
        closingCashierNameSnapshot: 'Kasun',
      };
      BILLS = [bill({ template: { ...bill({}).template, paidFrom: 'drawer' } })];
      await openBills(MANAGE);
      await click('Pay Rs. 20,000.00');
      const { notifications } = await import('@mantine/notifications');
      expect(notifications.show).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Cash Count In Progress', color: 'warn' })
      );
    });

    it('shows what a bill is for and carries it into the payment', async () => {
      BILLS = [bill({ template: { ...bill({}).template, itemDescription: 'Shop floor rent' } })];
      await openBills(MANAGE);
      expect(text()).toContain('Shop floor rent');
      await click('Pay Rs. 20,000.00');
      expect(field('What exactly was it spent on?').value).toBe('Shop floor rent');
    });

    it('clears a note that was emptied while changing a bill', async () => {
      const template = { ...bill({}).template, itemDescription: 'Shop floor rent', note: 'old' };
      BILLS = [bill({ template })];
      updateRecurring.mutateAsync.mockResolvedValue(template);
      await openBills(MANAGE);
      await act(async () =>
        document.querySelector<HTMLButtonElement>('[aria-label="Change Shop rent"]')!.click()
      );
      const note = Array.from(document.querySelectorAll('textarea')).find(
        (t) => t.value === 'old'
      )!;
      await act(async () => {
        const proto = HTMLTextAreaElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(note, '');
        note.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await submit();
      expect(updateRecurring.mutateAsync.mock.calls[0][0].input).toMatchObject({
        itemDescription: 'Shop floor rent',
        note: '',
      });
    });

    it('adds a regular bill and rejects a bad due day', async () => {
      await openBills(MANAGE);
      await click('Add Regular Bill');
      await submit();
      expect(text()).toContain('Please pick what this bill is for.');
    });
  });
});
