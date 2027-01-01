import { useCallback, useEffect, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/api/queryKeys';
import { useBillingStats } from '@/features/billing/hooks/useBillingStats';
import { useCurrentSession } from '@/features/billing/hooks/useRegisterSession';
import { getDeviceId } from '@/api/deviceId';
import { useReminders } from '@/features/reports/hooks/useAnalyticsQueries';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import type { ReminderEntry } from '@/features/reports/types';
import { EMPLOYEE_ROLE_LABELS } from '@/features/employees/types';
import { formatDate, formatRelativeTime } from '@/shared/lib/date';
import type { PrintJobType } from '@/features/print-jobs';
import { printJobTypeName } from '@/features/print-jobs/lib/jobTypeLabels';
import { ROUTES } from '@/constants';
import { jobsLink } from '@/features/jobs/lib/jobsView';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { fetchWarrantyStats, type WarrantyStats } from '@/features/warranties';
import { formatPhone } from '@/shared/lib/phone';
import { fetchDashboardDay, fetchDashboardPulse } from '../api/dashboardApi';
import type {
  DashboardData,
  DashboardDayReply,
  DashboardPulseKpis,
  DashboardPulseReply,
  UrgentActionItem,
  PipelineStageCount,
  TechnicianWorkload,
  FastMovingItem,
  ActivityEvent,
  CashDrawerShiftSummary,
  PulseActivity,
  PulseReadyJob,
} from '../types';

/** What was billed today and what the open shift holds, as the server worked them out. */
export interface DashboardMoney {
  todayInvoicesCount: number;
  avgBasketCents: number;
  /** `null` when no shift is open: nothing is in a drawer to report. */
  shift: CashDrawerShiftSummary | null;
}

const REPAIR_STAGES: Record<string, string> = {
  received: 'Received',
  diagnosing: 'Diagnosing',
  in_repair: 'In Repair',
  ready: 'Ready for Pickup',
};

const PRINT_STAGES: Record<string, string> = {
  received: 'Queued',
  in_repair: 'In Production',
  ready: 'Ready for Collection',
  delivered: 'Delivered Today',
};

const toActivity = (row: PulseActivity): ActivityEvent => {
  const common = {
    amountCents: row.amountCents,
    timeAgo: formatRelativeTime(row.createdAt),
  };
  if (row.kind === 'sale') {
    return {
      ...common,
      id: `sale-${row.id}`,
      type: 'sale',
      title: `Sale Completed · ${row.reference}`,
      description: `${formatMoney(row.amountCents)} (${row.paymentMethod}) · Cashier: ${row.cashierName}`,
      icon: 'IconReceipt',
      color: 'brand',
      linkTo: '/invoices',
    };
  }
  if (row.kind === 'repair') {
    return {
      ...common,
      id: `rep-${row.id}`,
      type: 'repair_update',
      title: `Repair ${row.status?.toUpperCase()} · ${row.reference}`,
      description: `${row.deviceModel} · Customer: ${row.customerName}`,
      icon: 'IconHammer',
      color: 'ok',
      linkTo: jobsLink({ kind: 'repair', stage: 'all' }),
    };
  }
  return {
    ...common,
    id: `print-${row.id}`,
    type: 'print_new',
    title: `Print Job · ${row.reference}`,
    description: `${printJobTypeName(row.jobType as PrintJobType)} (${row.quantity} units) · Customer: ${row.customerName}`,
    icon: 'IconPrinter',
    color: 'warn',
    linkTo: jobsLink({ kind: 'print', stage: 'all' }),
  };
};

/** A finished job as a "Hand back" row that opens the ready jobs of its kind. */
const toReadyItem = (
  job: PulseReadyJob,
  work: string,
  kind: 'repair' | 'print'
): UrgentActionItem => {
  const waited =
    job.daysWaiting > 0
      ? `${t('Ready for')} ${job.daysWaiting} ${t(job.daysWaiting === 1 ? 'day' : 'days')}`
      : t('Ready today');
  return {
    id: `ready-${job.id}`,
    type: 'uncollected',
    title: `${t('Hand back')} ${work} ${t('to')} ${job.customerName}`,
    subtitle: `${job.ticketNumber} · ${waited} · ${formatMoney(job.amountCents)} ${t('to collect')}${
      job.customerPhone === '' ? '' : ` · ${formatPhone(job.customerPhone)}`
    }`,
    severity: job.severity,
    timestamp: waited,
    rawDate: job.createdAt,
    referenceId: job.ticketNumber,
    customerName: job.customerName,
    customerPhone: job.customerPhone,
    amountCents: job.amountCents,
    daysWaiting: job.daysWaiting,
    actionLabel: t('View job'),
    linkTo: jobsLink({ kind, stage: 'ready' }),
  };
};

/**
 * Lays the server's groupings out as the dashboard's cards: wording, colours and "time ago" only.
 * Every count, share, severity and total arrives from the server already worked out.
 */
export const toDashboardData = (
  pulse: DashboardPulseReply,
  day: DashboardDayReply,
  money: DashboardMoney
): DashboardData => {
  const kpis: DashboardPulseKpis = {
    todayInvoicesCount: money.todayInvoicesCount,
    avgBasketCents: money.avgBasketCents,
    activeRepairsCount: pulse.activeRepairsCount,
    readyToHandBackCount: pulse.readyRepairsCount + pulse.readyPrintJobsCount,
    uncollectedReadyValueCents: pulse.uncollectedReadyValueCents,
    activePrintJobsCount: pulse.activePrintJobsCount,
  };

  const stockItems: UrgentActionItem[] = pulse.lowStock.map((item) => ({
    id: `stock-${item.productId}`,
    type: 'stockout',
    title: `${t('Restock')} ${item.name}`,
    subtitle: `${
      item.outOfStock
        ? t('None left on the shelf')
        : `${item.stockQuantity} ${t('left on the shelf')}`
    } · ${t('Reorder at')} ${item.threshold} · SKU ${item.reference}`,
    severity: item.outOfStock ? 'critical' : 'warning',
    timestamp: formatRelativeTime(item.updatedAt),
    rawDate: item.updatedAt,
    daysWaiting: item.daysSinceUpdate,
    referenceId: item.reference,
    actionLabel: t('Restock'),
    linkTo: '/inventory',
  }));

  const readyItems: UrgentActionItem[] = [
    ...pulse.readyRepairs.map((job) => toReadyItem(job, job.deviceModel, 'repair')),
    ...pulse.readyPrintJobs.map((job) =>
      toReadyItem(job, `${printJobTypeName(job.jobType)} (${job.quantity} ${t('units')})`, 'print')
    ),
  ];

  const quotationItems: UrgentActionItem[] = pulse.pendingStockQuotations.map((q) => {
    const isReady = q.isReadyToFill;
    const itemsSummary = q.items.map((i) => `${i.name} (x${i.quotedQuantity})`).join(', ');
    return {
      id: `quotation-${q.key}`,
      type: isReady ? 'quotation_ready_to_fill' : 'quotation_stock_needed',
      title: isReady
        ? `${t('Fill quotation')} ${q.quotationNumber} ${t('for')} ${q.customerName}`
        : `${t('Get stock for quotation')} ${q.quotationNumber}`,
      subtitle: `${q.customerName}${q.customerPhone ? ` (${formatPhone(q.customerPhone)})` : ''} · ${formatMoney(q.totalCents)} · Items: ${itemsSummary}`,
      severity: isReady ? 'info' : 'warning',
      timestamp: formatRelativeTime(q.createdAt),
      rawDate: q.createdAt,
      referenceId: q.quotationNumber,
      referenceKey: q.key,
      customerName: q.customerName,
      customerPhone: q.customerPhone ?? undefined,
      amountCents: q.totalCents,
      actionLabel: isReady ? t('Fill quotation') : t('View quotation'),
      linkTo: isReady ? `/billing?fillQuotation=${q.key}` : '/quotations',
    };
  });

  const pipeline = (
    stages: DashboardPulseReply['repairPipeline'],
    labels: Record<string, string>
  ): PipelineStageCount[] =>
    stages.map((s) => ({
      stage: s.stage,
      label: labels[s.stage],
      count: s.count,
      percentage: s.percent,
    }));

  const technicians: TechnicianWorkload[] = pulse.technicians.map((tech) => ({
    employeeKey: tech.employeeKey,
    name: tech.name,
    role: EMPLOYEE_ROLE_LABELS[tech.role],
    activeJobsCount: tech.activeJobsCount,
    completedTodayCount: tech.completedTodayCount,
    capacityPercentage: tech.capacityPercent,
    currentTask:
      tech.currentDeviceModel === null
        ? undefined
        : `${tech.currentDeviceModel} (${tech.currentTicketNumber})`,
    status: tech.status,
  }));

  const fastMovingItems: FastMovingItem[] = pulse.fastMovers.map((m) => ({
    productId: m.productKey === null ? m.name : m.productKey,
    productKey: m.productKey,
    name: m.name,
    category: m.category,
    soldTodayUnits: m.soldTodayUnits,
    remainingStock: m.remainingStock,
    sellingPriceCents: m.sellingPriceCents,
    minThreshold: m.minThreshold,
  }));

  return {
    kpis,
    day,
    urgentActions: [...quotationItems, ...stockItems, ...readyItems],
    repairPipeline: pipeline(pulse.repairPipeline, REPAIR_STAGES),
    printPipeline: pipeline(pulse.printPipeline, PRINT_STAGES),
    technicians,
    fastMovingItems,
    recentActivities: pulse.recentActivity.map(toActivity),
    shiftSummary: money.shift,
  };
};

/**
 * Safety-net refresh. Changes made on other computers or the website reach the
 * dashboard as they happen (`LiveRefresh` marks these queries stale); this
 * only covers a lost realtime connection and the time-based reminders.
 */
const LIVE_PULSE_REFETCH_MS = 5 * 60_000;

const REMINDER_TYPE: Record<ReminderEntry['kind'], UrgentActionItem['type']> = {
  credit_overdue: 'credit_overdue',
  credit_due_soon: 'credit_due_soon',
  job_overdue: 'overdue_repair',
  job_due_soon: 'due_soon_job',
  claim_slow: 'warranty_claim_late',
  claim_supplier_late: 'warranty_claim_late',
};

/** A warranty claim waiting too long, as an urgent-action row. */
const toClaimItem = (r: ReminderEntry): UrgentActionItem => {
  const supplierLate = r.kind === 'claim_supplier_late';
  const days = `${r.daysFromDue} ${t(r.daysFromDue === 1 ? 'day' : 'days')}`;
  const customer = r.customerName === undefined ? t('Walk-in customer') : r.customerName;
  return {
    id: `${r.kind}-${r.key}`,
    type: REMINDER_TYPE[r.kind],
    title: `${supplierLate ? t('Chase the supplier for') : t('Follow up the claim for')} ${r.title}`,
    subtitle: `${r.referenceNumber} · ${customer} · ${
      supplierLate
        ? `${t('Was due back on')} ${formatDate(r.dueDate)}`
        : t('Waiting more than a week')
    }`,
    severity: r.severity,
    timestamp: `${days} ${t('late')}`,
    rawDate: r.dueDate,
    referenceId: r.referenceNumber,
    referenceKey: r.key,
    customerName: r.customerName,
    customerPhone: r.customerPhone,
    daysWaiting: r.daysFromDue,
    actionLabel: t('Open claim'),
    linkTo: r.linkTo,
  };
};

/** One row for the warranties ending this week, opening their list; nothing when none end. */
export const toEndingSoonItem = (stats: WarrantyStats | undefined): UrgentActionItem[] => {
  if (stats === undefined || stats.endingSoonCount === 0) return [];
  const count = stats.endingSoonCount;
  return [
    {
      id: `warranties-ending-${stats.endingSoonUntil}`,
      type: 'warranties_ending',
      title:
        count === 1 ? t('1 warranty ends this week') : `${count} ${t('warranties end this week')}`,
      subtitle: `${t('On or before')} ${formatDate(stats.endingSoonUntil)} · ${t(
        'Call the customers while the items are still covered'
      )}`,
      severity: 'info',
      timestamp: t('This week'),
      rawDate: stats.endingSoonUntil,
      referenceId: stats.endingSoonUntil,
      actionLabel: t('See the list'),
      linkTo: `${ROUTES.WARRANTIES}?view=ending`,
    },
  ];
};

/** Maps the server reminders feed into the dashboard's urgent-action rows. */
export const toReminderItems = (reminders: ReminderEntry[]): UrgentActionItem[] =>
  reminders.map((r) => {
    if (r.kind === 'claim_slow' || r.kind === 'claim_supplier_late') return toClaimItem(r);
    const isCredit = r.kind === 'credit_overdue' || r.kind === 'credit_due_soon';
    const isOverdue = r.kind === 'credit_overdue' || r.kind === 'job_overdue';
    const timing = isOverdue
      ? `${r.daysFromDue} ${t(isCredit ? 'days past due' : 'days overdue')}`
      : `${t('due in')} ${Math.abs(r.daysFromDue)} ${t('days')}`;
    const customer = r.customerName === undefined ? '' : ` · ${r.customerName}`;
    return {
      id: `${r.kind}-${r.key}`,
      type: REMINDER_TYPE[r.kind],
      // Credit reminders are titled with the customer, job reminders with the device or work.
      title: isCredit
        ? `${t('Collect')} ${formatMoney(r.amountCents)} ${t('from')} ${r.title}`
        : `${t('Finish')} ${r.title}`,
      subtitle: isCredit
        ? `${r.referenceNumber} · ${timing}`
        : `${r.referenceNumber}${customer} · ${timing} · ${t('Estimate')} ${formatMoney(r.amountCents)}`,
      severity: r.severity,
      timestamp: timing,
      rawDate: r.dueDate,
      referenceId: r.referenceNumber,
      referenceKey: r.key,
      customerName: r.customerName,
      customerPhone: r.customerPhone,
      amountCents: r.amountCents,
      daysWaiting: isOverdue ? r.daysFromDue : -Math.abs(r.daysFromDue),
      actionLabel: isCredit ? t('Record payment') : t('Open job'),
      linkTo: r.linkTo,
    };
  });

/**
 * Everything the dashboard shows, or `null` until every answer it needs has arrived, so the
 * page shows placeholders rather than figures it does not have yet.
 */
export const useDashboardLivePulse = () => {
  const queryClient = useQueryClient();
  const pulseQuery = useQuery({
    queryKey: queryKeys.reports.dashboardPulse(),
    queryFn: fetchDashboardPulse,
  });
  const dayQuery = useQuery({
    queryKey: queryKeys.reports.dashboardDay(),
    queryFn: fetchDashboardDay,
  });
  // Reminders need `reports:view`; without it the plan has no reminder tasks.
  const canSeeReminders = useHasPermission(PERMISSIONS.REPORTS_VIEW);
  const remindersQuery = useReminders({ dueWithinDays: 7, limit: 100 }, canSeeReminders);
  const canSeeWarranties = useHasPermission(PERMISSIONS.WARRANTIES_VIEW);
  const warrantyStatsQuery = useQuery({
    queryKey: queryKeys.warranties.stats(),
    queryFn: fetchWarrantyStats,
    enabled: canSeeWarranties,
  });
  const stats = useBillingStats().data;
  const sessionQuery = useCurrentSession(getDeviceId());

  const pulse = pulseQuery.data;
  const day = dayQuery.data;
  const reminders = remindersQuery.data;
  const warrantyStats = warrantyStatsQuery.data;
  const sessionLoaded = sessionQuery.isSuccess;
  const session = sessionQuery.session;

  const data = useMemo((): DashboardData | null => {
    if (
      pulse === undefined ||
      day === undefined ||
      (canSeeReminders && reminders === undefined) ||
      stats === undefined ||
      !sessionLoaded ||
      (canSeeWarranties && warrantyStats === undefined)
    ) {
      return null;
    }
    const computed = toDashboardData(pulse, day, {
      todayInvoicesCount: stats.todayInvoiceCount,
      avgBasketCents: stats.avgBasketCents,
      shift:
        session === null
          ? null
          : {
              openingFloatCents: session.openingFloatCents,
              cashSalesCents: session.totalCashSalesCents,
              cardSalesCents: session.totalCardSalesCents,
              onlineSalesCents: session.totalOnlineSalesCents,
              creditSalesCents: session.totalCreditSalesCents,
              expectedDrawerCashCents: session.expectedCashCents,
            },
    });
    return {
      ...computed,
      urgentActions: [
        ...(canSeeReminders && reminders !== undefined ? toReminderItems(reminders.reminders) : []),
        ...computed.urgentActions,
        ...toEndingSoonItem(canSeeWarranties ? warrantyStats : undefined),
      ],
    };
  }, [
    pulse,
    day,
    reminders,
    canSeeReminders,
    warrantyStats,
    canSeeWarranties,
    stats,
    sessionLoaded,
    session,
  ]);

  const errors = [pulseQuery.error, dayQuery.error, remindersQuery.error, warrantyStatsQuery.error];
  const error = errors.find((e) => e !== null);

  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.billing.all }),
      // The pulse, the day and the reminders; `reports.reminders()` would not match the
      // reminders query, whose key ends in its filters.
      queryClient.invalidateQueries({ queryKey: queryKeys.reports.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.warranties.stats() }),
    ]);
  }, [queryClient]);

  // A slow fallback poll; live updates arrive through `LiveRefresh`. Scoped to
  // this hook's own lifetime so it only polls while the dashboard is mounted.
  useEffect(() => {
    const interval = setInterval(() => {
      void refresh();
    }, LIVE_PULSE_REFETCH_MS);
    return () => clearInterval(interval);
  }, [refresh]);

  return { data, error };
};
