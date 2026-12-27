import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  forfeitAdvance,
  receiveAdvance,
  refundAdvance,
  reverseAdvance,
} from '@/features/advances/api/advancesApi';
import { recoverAdvance } from '@/features/balances/api/balancesApi';
import { addExpensePayment, createExpense } from '@/features/expenses/api/expensesApi';
import { processImportBatch } from '@/features/imports/api/importsApi';
import { createIncome } from '@/features/income/api/incomeApi';
import { adjustStock, createProduct } from '@/features/inventory/api/productsApi';
import { createPrintJobRaw } from '@/features/print-jobs/api/printJobsApi';
import { createReceipt, createSupplierCredit } from '@/features/purchases/api/purchasesApi';
import { createRepairJobRaw } from '@/features/repairs/api/repairsApi';

const sent = vi.hoisted(() => ({
  postOnce: vi.fn(),
  patchOnce: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));
vi.mock('@/api/confirmedWrite', () => ({
  postOnce: sent.postOnce,
  patchOnce: sent.patchOnce,
}));
vi.mock('@/api/client', () => ({
  apiClient: { post: sent.post, patch: sent.patch, get: vi.fn(), put: vi.fn(), delete: vi.fn() },
  setSessionExpiredHandler: vi.fn(),
}));

// Only what each function reads from what it is given matters here.
const input = <T>(value: object) => value as T;

beforeEach(() => {
  Object.values(sent).forEach((mock) => mock.mockReset());
  // The job adapters need a real job, so an empty reply is enough to make them stop after sending.
  Object.values(sent).forEach((mock) => mock.mockResolvedValue({ data: {} }));
});

const onlyOnce = async (run: () => Promise<unknown>, kind: string, url: string) => {
  await run().catch(() => undefined);
  expect(sent.postOnce).toHaveBeenCalledWith(kind, url, expect.anything());
  expect(sent.post).not.toHaveBeenCalled();
};

describe('money and stock entries are never saved twice', () => {
  it.each([
    ['expense', '/expenses', () => createExpense(input({ amountCents: 1 }))],
    [
      'supplier_payment',
      '/expenses',
      () => createExpense(input({ amountCents: 1, settlements: [] })),
    ],
    ['expense_payment', '/expenses/e1/payments', () => addExpensePayment('e1', input({}))],
    ['income', '/incomes', () => createIncome(input({}))],
    ['advance_received', '/advances', () => receiveAdvance(input({}))],
    ['advance_change', '/advances/a1/refund', () => refundAdvance('a1', input({}))],
    ['advance_change', '/advances/a1/forfeit', () => forfeitAdvance('a1', input({}))],
    ['advance_change', '/advances/a1/reverse', () => reverseAdvance('a1', input({}))],
    ['stock_receipt', '/purchase-receipts', () => createReceipt(input({}))],
    ['supplier_credit', '/supplier-credits', () => createSupplierCredit(input({}))],
    ['staff_recovery', '/balances/staff/emp1/recoveries', () => recoverAdvance('emp1', input({}))],
    ['new_item', '/inventory/products', () => createProduct(input({ openingStock: {} }))],
    ['new_item', '/inventory/products', () => createProduct(input({ suppliers: [{}] }))],
    ['stock_import', '/imports', () => processImportBatch(input({ target: 'inventory' }))],
    ['job_advance', '/repairs', () => createRepairJobRaw(input({ advance: {} }))],
    ['job_advance', '/print-jobs', () => createPrintJobRaw(input({ advance: {} }))],
  ])('%s goes through postOnce (%s)', async (kind, url, run) => {
    await onlyOnce(run, kind, url);
  });

  it('sends a stock change through patchOnce', async () => {
    await adjustStock('p1', {
      direction: 'out',
      delta: 2,
      reason: 'broken',
      batchKey: 'b1',
      serialNumbers: [],
    });
    expect(sent.patchOnce).toHaveBeenCalledWith(
      'stock_adjustment',
      '/inventory/products/p1/stock',
      { delta: -2, reason: 'broken', batchKey: 'b1', serialNumbers: [] }
    );
    expect(sent.patch).not.toHaveBeenCalled();
  });

  it.each([
    ['an item with no stock', () => createProduct(input({}))],
    ['an import that brings no stock', () => processImportBatch(input({ target: 'customers' }))],
    ['a repair with no advance', () => createRepairJobRaw(input({ advance: null }))],
    ['a print job with no advance', () => createPrintJobRaw(input({ advance: null }))],
  ])('leaves %s as an ordinary save', async (_name, run) => {
    await run().catch(() => undefined);
    expect(sent.post).toHaveBeenCalledTimes(1);
    expect(sent.postOnce).not.toHaveBeenCalled();
  });
});
