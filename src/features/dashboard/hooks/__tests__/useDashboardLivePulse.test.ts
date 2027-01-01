/**
 * @vitest-environment jsdom
 */
import { act, createElement, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PERMISSIONS } from '@/constants/permissions';
import { jobsLink } from '@/features/jobs/lib/jobsView';
import {
  toDashboardData,
  toEndingSoonItem,
  toReminderItems,
  useDashboardLivePulse,
} from '../useDashboardLivePulse';
import type { ReminderEntry } from '@/features/reports/types';
import type { DashboardDayReply, DashboardPulseReply } from '../../types';

const granted = vi.hoisted(() => new Set<string>());
const remindersEnabled = vi.hoisted(() => [] as boolean[]);

vi.mock('@/shared/hooks/usePermissions', () => ({
  useHasPermission: (permission: string) => granted.has(permission),
}));
vi.mock('@/features/reports/hooks/useAnalyticsQueries', () => ({
  useReminders: (_params: unknown, enabled: boolean) => {
    remindersEnabled.push(enabled);
    return {
      data: enabled
        ? {
            reminders: [
              {
                kind: 'credit_overdue',
                id: 'inv_9',
                key: 'inv_9',
                referenceNumber: 'INV-9',
                title: 'Kamal Perera',
                amountCents: 100000,
                dueDate: '2026-09-01',
                daysFromDue: 5,
                severity: 'warning',
                linkTo: '/invoices?invoiceKey=inv_9&action=recordPayment',
              },
            ],
          }
        : undefined,
      error: null,
    };
  },
}));
vi.mock('@/features/billing/hooks/useBillingStats', () => ({
  useBillingStats: () => ({ data: { todayInvoiceCount: 1, avgBasketCents: 1500 } }),
}));
vi.mock('@/features/billing/hooks/useRegisterSession', () => ({
  useCurrentSession: () => ({ isSuccess: true, session: null }),
}));
vi.mock('../../api/dashboardApi', () => ({
  fetchDashboardPulse: () => Promise.resolve(PULSE),
  fetchDashboardDay: () => Promise.resolve(DAY),
}));

// The server's answer as literals: this layer lays figures out and never adds anything up.
const PULSE: DashboardPulseReply = {
  activeRepairsCount: 3,
  readyRepairsCount: 1,
  readyPrintJobsCount: 1,
  uncollectedReadyValueCents: 17_000,
  activePrintJobsCount: 2,
  repairPipeline: [
    { stage: 'received', count: 1, percent: 25 },
    { stage: 'diagnosing', count: 1, percent: 25 },
    { stage: 'in_repair', count: 1, percent: 25 },
    { stage: 'ready', count: 1, percent: 25 },
  ],
  printPipeline: [
    { stage: 'received', count: 1, percent: 50 },
    { stage: 'in_repair', count: 0, percent: 0 },
    { stage: 'ready', count: 0, percent: 0 },
    { stage: 'delivered', count: 1, percent: 50 },
  ],
  technicians: [
    {
      employeeKey: 'emp_1',
      name: 'Nimal',
      role: 'technician',
      activeJobsCount: 2,
      completedTodayCount: 1,
      capacityPercent: 40,
      status: 'busy',
      currentDeviceModel: 'Galaxy S21',
      currentTicketNumber: 'REP-000001',
    },
  ],
  fastMovers: [
    {
      productKey: 'prod_1',
      name: 'USB Cable',
      soldTodayUnits: 4,
      sellingPriceCents: 150_000,
      category: 'Accessories',
      remainingStock: 2,
      minThreshold: 5,
    },
    {
      productKey: null,
      name: 'Old Item',
      soldTodayUnits: 1,
      sellingPriceCents: 1_000,
      category: null,
      remainingStock: null,
      minThreshold: null,
    },
  ],
  lowStock: [
    {
      productId: 'p1',
      reference: 'SKU-1',
      name: 'Charger',
      stockQuantity: 0,
      threshold: 5,
      outOfStock: true,
      updatedAt: '2026-08-20T10:00:00Z',
      daysSinceUpdate: 7,
    },
  ],
  readyRepairs: [
    {
      id: 'r1',
      ticketNumber: 'REP-000009',
      deviceModel: 'iPhone 12',
      customerName: 'Asha',
      customerPhone: '0771234567',
      createdAt: '2026-08-20T10:00:00Z',
      daysWaiting: 7,
      severity: 'critical',
      amountCents: 13_000,
    },
  ],
  readyPrintJobs: [
    {
      id: 'p1',
      ticketNumber: 'PRN-000004',
      jobType: 'mug',
      quantity: 10,
      customerName: 'Kamal',
      customerPhone: '',
      createdAt: '2026-08-27T10:00:00Z',
      daysWaiting: 0,
      severity: 'warning',
      amountCents: 4_000,
    },
  ],
  recentActivity: [
    {
      kind: 'sale',
      id: 'inv_1',
      reference: 'INV-1',
      amountCents: 1_500,
      createdAt: '2026-08-27T11:00:00Z',
      paymentMethod: 'cash',
      cashierName: 'Admin',
      status: null,
      deviceModel: null,
      customerName: null,
      jobType: null,
      quantity: null,
    },
  ],
  pendingStockQuotations: [],
};

const DAY: DashboardDayReply = {
  today: '2026-08-27',
  todaySalesCents: 1500,
  last7Days: [
    { date: '2026-08-21', salesCents: 0 },
    { date: '2026-08-22', salesCents: 0 },
    { date: '2026-08-23', salesCents: 0 },
    { date: '2026-08-24', salesCents: 0 },
    { date: '2026-08-25', salesCents: 0 },
    { date: '2026-08-26', salesCents: 900 },
    { date: '2026-08-27', salesCents: 1500 },
  ],
  sameWeekdayLastWeekSalesCents: 1000,
  changeVsLastWeekCents: 500,
  goalCents: null,
  suggestedGoalCents: 10_000,
  progressBasisPoints: null,
  remainingCents: null,
};

const MONEY = {
  todayInvoicesCount: 1,
  avgBasketCents: 1500,
  shift: {
    openingFloatCents: 5000,
    cashSalesCents: 1500,
    cardSalesCents: 0,
    onlineSalesCents: 0,
    creditSalesCents: 0,
    expectedDrawerCashCents: 6500,
  },
};

describe('toDashboardData', () => {
  const data = toDashboardData(PULSE, DAY, MONEY);

  it('shows the counts and totals the server sent, the day and the open shift', () => {
    expect(data.kpis.activeRepairsCount).toBe(3);
    expect(data.kpis.uncollectedReadyValueCents).toBe(17_000);
    // Finished repairs and print jobs together, so the card matches the list under it.
    expect(data.kpis.readyToHandBackCount).toBe(2);
    expect(data.kpis.todayInvoicesCount).toBe(1);
    expect(data.day).toBe(DAY);
    expect(data.shiftSummary?.expectedDrawerCashCents).toBe(6500);
    expect(data.shiftSummary?.openingFloatCents).toBe(5000);
  });

  it('with no open shift there is no drawer to report, not a zero', () => {
    const none = toDashboardData(PULSE, DAY, { ...MONEY, shift: null });
    expect(none.shiftSummary).toBeNull();
  });

  it('names the pipeline stages and keeps the server shares', () => {
    expect(data.repairPipeline.map((s) => [s.label, s.count, s.percentage])).toEqual([
      ['Received', 1, 25],
      ['Diagnosing', 1, 25],
      ['In Repair', 1, 25],
      ['Ready for Pickup', 1, 25],
    ]);
    expect(data.printPipeline[3]).toMatchObject({ label: 'Delivered Today', percentage: 50 });
  });

  it('turns low stock and waiting repairs into urgent actions with the server severity', () => {
    const stock = data.urgentActions.find((a) => a.type === 'stockout');
    expect(stock).toMatchObject({ severity: 'critical', daysWaiting: 7, referenceId: 'SKU-1' });
    expect(stock?.title).toBe('Restock Charger');
    expect(stock?.subtitle).toContain('None left on the shelf');
    const ready = data.urgentActions.find((a) => a.type === 'uncollected');
    expect(ready).toMatchObject({ severity: 'critical', amountCents: 13_000, daysWaiting: 7 });
    expect(ready?.title).toBe('Hand back iPhone 12 to Asha');
    expect(ready?.subtitle).toContain('REP-000009');
    expect(ready?.subtitle).toContain('077 123 4567');
    expect(ready?.timestamp).toBe('Ready for 7 days');
    expect(ready?.linkTo).toBe(jobsLink({ kind: 'repair', stage: 'ready' }));
  });

  it('asks to hand back a finished print job too, opening the ready print jobs', () => {
    const ready = data.urgentActions.find((a) => a.id === 'ready-p1');
    expect(ready).toMatchObject({ type: 'uncollected', severity: 'warning', amountCents: 4_000 });
    expect(ready?.title).toBe('Hand back Mug (10 units) to Kamal');
    expect(ready?.subtitle).toBe('PRN-000004 · Ready today · Rs. 40.00 to collect');
    expect(ready?.linkTo).toBe(jobsLink({ kind: 'print', stage: 'ready' }));
  });

  it('shows a technician with the server load and current job', () => {
    expect(data.technicians[0]).toMatchObject({
      name: 'Nimal',
      capacityPercentage: 40,
      status: 'busy',
      currentTask: 'Galaxy S21 (REP-000001)',
    });
  });

  it('leaves out stock figures for a product that no longer exists', () => {
    expect(data.fastMovingItems[0]).toMatchObject({ productKey: 'prod_1', remainingStock: 2 });
    expect(data.fastMovingItems[1]).toMatchObject({ productKey: null, remainingStock: null });
  });

  it('words the activity rows', () => {
    expect(data.recentActivities[0]).toMatchObject({
      id: 'sale-inv_1',
      type: 'sale',
      title: 'Sale Completed · INV-1',
    });
  });

  it('names a print order by its type, not its stored code', () => {
    const printed = toDashboardData(
      {
        ...PULSE,
        recentActivity: [
          {
            ...PULSE.recentActivity[0],
            kind: 'print',
            id: 'prn_1',
            reference: 'PRN-000001',
            customerName: 'Nimal',
            jobType: 'photo-copy',
            quantity: 20,
          },
        ],
      },
      DAY,
      MONEY
    );
    expect(printed.recentActivities[0].description).toBe('Photo Copy (20 units) · Customer: Nimal');
  });

  it('turns pending stock quotations into urgent actions', () => {
    const pulseWithQuotes: DashboardPulseReply = {
      ...PULSE,
      pendingStockQuotations: [
        {
          key: 'quo_ready',
          quotationNumber: 'QUO-0001',
          customerName: 'Kamal',
          customerPhone: '0771234567',
          totalCents: 5000,
          createdAt: '2026-08-20T10:00:00Z',
          validUntil: '2026-09-20',
          isReadyToFill: true,
          items: [
            {
              productKey: 'p1',
              name: 'Screen Protector',
              sku: 'SP-1',
              quotedQuantity: 2,
              currentStockQuantity: 10,
              unitPriceCents: 2500,
              hasSufficientStock: true,
            },
          ],
        },
        {
          key: 'quo_waiting',
          quotationNumber: 'QUO-0002',
          customerName: 'Nimal',
          customerPhone: null,
          totalCents: 3000,
          createdAt: '2026-08-20T10:00:00Z',
          validUntil: '2026-09-20',
          isReadyToFill: false,
          items: [
            {
              productKey: 'p2',
              name: 'Battery',
              sku: 'BAT-1',
              quotedQuantity: 1,
              currentStockQuantity: 0,
              unitPriceCents: 3000,
              hasSufficientStock: false,
            },
          ],
        },
      ],
    };

    const result = toDashboardData(pulseWithQuotes, DAY, MONEY);
    const readyQuote = result.urgentActions.find((a) => a.id === 'quotation-quo_ready');
    expect(readyQuote).toBeDefined();
    expect(readyQuote?.type).toBe('quotation_ready_to_fill');
    expect(readyQuote?.actionLabel).toBe('Fill quotation');
    expect(readyQuote?.linkTo).toBe('/billing?fillQuotation=quo_ready');
    expect(readyQuote?.title).toBe('Fill quotation QUO-0001 for Kamal');

    const waitingQuote = result.urgentActions.find((a) => a.id === 'quotation-quo_waiting');
    expect(waitingQuote).toBeDefined();
    expect(waitingQuote?.type).toBe('quotation_stock_needed');
    expect(waitingQuote?.actionLabel).toBe('View quotation');
    expect(waitingQuote?.linkTo).toBe('/quotations');
    expect(waitingQuote?.title).toBe('Get stock for quotation QUO-0002');
  });
});

describe('toReminderItems', () => {
  const entry = (over: Partial<ReminderEntry>): ReminderEntry => ({
    kind: 'credit_overdue',
    id: 'inv_1',
    key: 'inv_1',
    referenceNumber: 'INV-1',
    title: 'Kamal Perera',
    amountCents: 100000,
    dueDate: '2026-09-01',
    daysFromDue: 5,
    severity: 'warning',
    linkTo: '/invoices?invoiceKey=inv_1&action=recordPayment',
    ...over,
  });

  it('maps a credit-overdue reminder to a Record payment urgent action', () => {
    const [item] = toReminderItems([entry({})]);
    expect(item.type).toBe('credit_overdue');
    expect(item.severity).toBe('warning');
    expect(item.amountCents).toBe(100000);
    expect(item.actionLabel).toBe('Record payment');
    expect(item.linkTo).toContain('action=recordPayment');
    expect(item.title).toBe('Collect Rs. 1,000.00 from Kamal Perera');
    expect(item.subtitle).toContain('INV-1');
    expect(item.rawDate).toBe('2026-09-01');
    expect(item.daysWaiting).toBe(5);
  });

  it('maps a job-due-soon reminder to an Open job action with info severity', () => {
    const [item] = toReminderItems([
      entry({
        kind: 'job_due_soon',
        severity: 'info',
        daysFromDue: -2,
        linkTo: '/jobs?jobKey=rep_1',
      }),
    ]);
    expect(item.type).toBe('due_soon_job');
    expect(item.severity).toBe('info');
    expect(item.actionLabel).toBe('Open job');
    expect(item.linkTo).toBe('/jobs?jobKey=rep_1');
    expect(item.rawDate).toBe('2026-09-01');
    expect(item.daysWaiting).toBe(-2);
  });

  it('returns [] when the feed is empty', () => {
    expect(toReminderItems([])).toEqual([]);
  });

  it('maps a late supplier to an Open claim action on the claim', () => {
    const [item] = toReminderItems([
      entry({
        kind: 'claim_supplier_late',
        key: 'wcl_1',
        referenceNumber: 'WCL-000001',
        title: 'Galaxy A55',
        customerName: 'Nimal Perera',
        amountCents: 0,
        dueDate: '2026-11-01',
        daysFromDue: 3,
        linkTo: '/warranties?view=claims&claim=wcl_1',
      }),
    ]);
    expect(item.type).toBe('warranty_claim_late');
    expect(item.title).toBe('Chase the supplier for Galaxy A55');
    expect(item.subtitle).toContain('WCL-000001 · Nimal Perera · Was due back on');
    expect(item.timestamp).toBe('3 days late');
    expect(item.actionLabel).toBe('Open claim');
    expect(item.linkTo).toBe('/warranties?view=claims&claim=wcl_1');
    expect(item.daysWaiting).toBe(3);
    expect(item.amountCents).toBeUndefined();
  });

  it('maps a slow claim, naming a walk-in customer as such', () => {
    const [item] = toReminderItems([
      entry({ kind: 'claim_slow', title: 'Charger', daysFromDue: 1, customerName: undefined }),
    ]);
    expect(item.type).toBe('warranty_claim_late');
    expect(item.title).toBe('Follow up the claim for Charger');
    expect(item.subtitle).toContain('Walk-in customer · Waiting more than a week');
    expect(item.timestamp).toBe('1 day late');
  });
});

describe('toEndingSoonItem', () => {
  const stats = (endingSoonCount: number) => ({
    inForceCount: 10,
    endingSoonCount,
    endingSoonUntil: '2026-11-09',
    openClaimCount: 0,
    lateClaimCount: 0,
    reworkCostThisMonthCents: 0,
  });

  it('is one row opening the ending-soon list', () => {
    const [item] = toEndingSoonItem(stats(3));
    expect(item.type).toBe('warranties_ending');
    expect(item.title).toBe('3 warranties end this week');
    expect(item.severity).toBe('info');
    expect(item.linkTo).toBe('/warranties?view=ending');
    expect(toEndingSoonItem(stats(1))[0].title).toBe('1 warranty ends this week');
  });

  it('is nothing when none end or the numbers have not loaded', () => {
    expect(toEndingSoonItem(stats(0))).toEqual([]);
    expect(toEndingSoonItem(undefined)).toEqual([]);
  });
});

describe('useDashboardLivePulse', () => {
  type Result = ReturnType<typeof useDashboardLivePulse>;

  /** Mounts the hook with these permissions and waits until its data has loaded. */
  const loaded = async (permissions: string[]): Promise<Result> => {
    granted.clear();
    permissions.forEach((p) => granted.add(p));
    remindersEnabled.length = 0;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let latest: Result | null = null;
    const Probe = () => {
      const result = useDashboardLivePulse();
      useEffect(() => {
        latest = result;
      });
      return null;
    };
    const root = createRoot(document.createElement('div'));
    await act(async () => {
      root.render(createElement(QueryClientProvider, { client }, createElement(Probe)));
    });
    await vi.waitFor(() => expect(latest?.data).toBeTruthy());
    act(() => root.unmount());
    if (latest === null) throw new Error('The hook never rendered');
    return latest;
  };

  it('loads without reminders for someone who may not see reports', async () => {
    const result = await loaded([]);
    expect(remindersEnabled.every((enabled) => !enabled)).toBe(true);
    expect(result.error).toBeUndefined();
    expect(result.data?.urgentActions.some((a) => a.id.includes('inv_9'))).toBe(false);
  });

  it('puts the reminders in the plan for someone who may see reports', async () => {
    const result = await loaded([PERMISSIONS.REPORTS_VIEW]);
    expect(remindersEnabled.every((enabled) => enabled)).toBe(true);
    expect(result.data?.urgentActions.map((a) => a.title)).toContain(
      'Collect Rs. 1,000.00 from Kamal Perera'
    );
  });
});
