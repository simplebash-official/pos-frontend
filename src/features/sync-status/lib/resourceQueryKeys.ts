import { queryKeys } from '@/api/queryKeys';

/**
 * Which cached screens a change to each synced record type can affect. When
 * another device or the website changes data, sync only says *which kind* of
 * record changed (never the record itself); every query under these roots is
 * then marked stale, so open screens reload and closed ones load fresh.
 *
 * Wider than strictly needed on purpose: a sale changes a customer's balance,
 * stock and today's report figures, and a missed reload is worse than an
 * extra one.
 */
export const RESOURCE_QUERY_ROOTS: Record<string, ReadonlyArray<readonly unknown[]>> = {
  categories: [queryKeys.categories.all, queryKeys.inventory.all],
  suppliers: [
    queryKeys.suppliers.all,
    queryKeys.supplierProducts.all,
    queryKeys.purchases.all,
    queryKeys.receipts.all,
  ],
  products: [
    queryKeys.inventory.all,
    queryKeys.supplierProducts.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  supplierProducts: [queryKeys.supplierProducts.all],
  employees: [queryKeys.employees.all, queryKeys.reports.all, queryKeys.moneyReports.all],
  customers: [queryKeys.customers.all, queryKeys.reports.all, queryKeys.moneyReports.all],
  purchases: [
    queryKeys.purchases.all,
    queryKeys.receipts.all,
    queryKeys.inventory.all,
    queryKeys.balances.all,
    queryKeys.moneyReports.all,
  ],
  purchaseReceipts: [
    queryKeys.purchases.all,
    queryKeys.receipts.all,
    queryKeys.balances.all,
    queryKeys.moneyReports.all,
  ],
  receiptSettlements: [queryKeys.receipts.all, queryKeys.balances.all, queryKeys.moneyReports.all],
  receiptCharges: [
    queryKeys.purchases.all,
    queryKeys.receipts.all,
    queryKeys.balances.all,
    queryKeys.moneyReports.all,
  ],
  supplierCredits: [
    queryKeys.supplierCredits.all,
    queryKeys.receipts.all,
    queryKeys.balances.all,
    queryKeys.moneyReports.all,
  ],
  stockMovements: [queryKeys.inventory.all, queryKeys.reports.all, queryKeys.moneyReports.all],
  stockBatches: [queryKeys.inventory.all, queryKeys.reports.all, queryKeys.moneyReports.all],
  productSerials: [queryKeys.inventory.all],
  repairs: [
    queryKeys.repairs.all,
    queryKeys.jobs.all,
    queryKeys.warranties.stats(),
    queryKeys.employees.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  repairServices: [queryKeys.repairServices.all],
  printServices: [queryKeys.printServices.all],
  printFrameSizes: [queryKeys.printFrameSizes.all],
  notifications: [queryKeys.notifications.all],
  notificationReads: [queryKeys.notifications.all],
  printJobs: [
    queryKeys.printJobs.all,
    queryKeys.jobs.all,
    queryKeys.employees.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  invoices: [
    queryKeys.billing.all,
    queryKeys.customers.all,
    queryKeys.inventory.all,
    queryKeys.employees.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  payments: [
    queryKeys.billing.all,
    queryKeys.customers.all,
    queryKeys.accounts.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  creditNotes: [
    queryKeys.billing.all,
    queryKeys.customers.all,
    queryKeys.inventory.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  quotations: [queryKeys.quotations.all],
  bundles: [queryKeys.bundles.all],
  warranties: [queryKeys.warranties.all, queryKeys.reports.all],
  warrantyEvents: [queryKeys.warranties.all],
  warrantyClaims: [queryKeys.warrantyClaims.all, queryKeys.warranties.all, queryKeys.reports.all],
  cashMovements: [
    queryKeys.billing.sessions.all,
    queryKeys.billing.cash.all,
    queryKeys.expenses.all,
    queryKeys.income.all,
    queryKeys.accounts.all,
    queryKeys.balances.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  cashCategories: [queryKeys.billing.cash.all],
  cashSettings: [queryKeys.billing.cash.all],
  expenses: [
    queryKeys.expenses.all,
    queryKeys.accounts.all,
    queryKeys.balances.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  recurringExpenses: [queryKeys.expenses.all],
  incomes: [
    queryKeys.income.all,
    queryKeys.accounts.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  accountOpenings: [queryKeys.accounts.all],
  balanceOpenings: [queryKeys.balances.all, queryKeys.moneyReports.all],
  advanceRecoveries: [queryKeys.balances.all],
  advances: [
    queryKeys.advances.all,
    queryKeys.customers.all,
    queryKeys.repairs.all,
    queryKeys.printJobs.all,
    queryKeys.jobs.all,
    queryKeys.billing.sessions.all,
    queryKeys.accounts.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  advanceSettlements: [
    queryKeys.advances.all,
    queryKeys.customers.all,
    queryKeys.repairs.all,
    queryKeys.printJobs.all,
    queryKeys.jobs.all,
    queryKeys.billing.sessions.all,
    queryKeys.accounts.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  attachments: [queryKeys.attachments.all],
  expensePayments: [
    queryKeys.expenses.all,
    queryKeys.accounts.all,
    queryKeys.balances.all,
    queryKeys.reports.all,
    queryKeys.moneyReports.all,
  ],
  payees: [queryKeys.billing.cash.all],
  users: [queryKeys.users.all],
  // The daily sales goal is on the shop profile and shown on the dashboard.
  shopProfiles: [queryKeys.settings.all, queryKeys.reports.dashboardDay()],
  registerSessions: [queryKeys.billing.sessions.all, queryKeys.accounts.all],
  drawerState: [queryKeys.billing.sessions.all, queryKeys.accounts.all],
};

/** `"*"` (everything was replaced, e.g. a full re-download) or an unknown type. */
export const EVERYTHING = '*';

/**
 * The query roots to mark stale for these changed record types, de-duplicated.
 * `null` means "everything": a full re-download, or a record type this build
 * does not know (a newer cloud), where guessing would risk a stale screen.
 */
export const queryRootsFor = (resources: readonly string[]): unknown[][] | null => {
  const seen = new Map<string, unknown[]>();
  for (const resource of resources) {
    const roots = RESOURCE_QUERY_ROOTS[resource];
    if (resource === EVERYTHING || !roots) return null;
    for (const root of roots) seen.set(JSON.stringify(root), [...root]);
  }
  return [...seen.values()];
};
