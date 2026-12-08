import { STORAGE_KEYS } from '@/constants/storage';
import type { UrgentActionItem, UrgentItemType } from '../types';

/** How soon a task wants doing, shown as a calm tone instead of an alarm colour. */
export type PlanTone = 'now' | 'soon' | 'later';

export const PLAN_TONE: Record<UrgentActionItem['severity'], PlanTone> = {
  critical: 'now',
  warning: 'soon',
  info: 'later',
};

export const TONE_LABEL: Record<PlanTone, string> = {
  now: 'Do first',
  soon: 'Soon',
  later: 'When you can',
};

export type PlanFilter = 'all' | 'credit' | 'repairs' | 'stock' | 'quotations' | 'warranties';

const GROUP: Record<UrgentItemType, Exclude<PlanFilter, 'all'>> = {
  credit_overdue: 'credit',
  credit_due_soon: 'credit',
  pending_approval: 'repairs',
  overdue_repair: 'repairs',
  due_soon_job: 'repairs',
  uncollected: 'repairs',
  stockout: 'stock',
  quotation_stock_needed: 'quotations',
  quotation_ready_to_fill: 'quotations',
  warranty_claim_late: 'warranties',
  warranties_ending: 'warranties',
};

export const matchesFilter = (item: UrgentActionItem, filter: PlanFilter): boolean =>
  filter === 'all' || GROUP[item.type] === filter;

const SEVERITY_WEIGHT: Record<UrgentActionItem['severity'], number> = {
  critical: 3,
  warning: 2,
  info: 1,
};

/** Larger first; a figure that is not there sorts after every figure that is. */
const largerFirst = (a: number | undefined, b: number | undefined): number => {
  if (a === undefined && b === undefined) return 0;
  if (a === undefined) return 1;
  if (b === undefined) return -1;
  return b - a;
};

/**
 * The one order of the plan: overdue payments first, then by how urgent, how long it has
 * waited, how much money it holds, and newest.
 */
export const sortPlan = (items: UrgentActionItem[]): UrgentActionItem[] =>
  [...items].sort((a, b) => {
    const paymentA = a.type === 'credit_overdue';
    const paymentB = b.type === 'credit_overdue';
    if (paymentA !== paymentB) return paymentA ? -1 : 1;
    return (
      SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity] ||
      largerFirst(a.daysWaiting, b.daysWaiting) ||
      largerFirst(a.amountCents, b.amountCents) ||
      largerFirst(
        a.rawDate === undefined ? undefined : Date.parse(a.rawDate),
        b.rawDate === undefined ? undefined : Date.parse(b.rawDate)
      )
    );
  });

/** What the plan remembers for one shop day. */
export interface PlanMemory {
  /** The shop day, `YYYY-MM-DD`. */
  day: string;
  /** Every task shown today; one that has since gone was dealt with. */
  seenIds: string[];
  /** Tasks put off with "Not today". */
  dismissedIds: string[];
}

/** Starts afresh on a new day and adds the tasks showing now to what was seen. */
export const rememberToday = (
  memory: PlanMemory | null,
  today: string,
  currentIds: string[]
): PlanMemory => {
  const kept = memory !== null && memory.day === today ? memory : null;
  const seen = new Set(kept === null ? [] : kept.seenIds);
  currentIds.forEach((id) => seen.add(id));
  return {
    day: today,
    seenIds: [...seen],
    dismissedIds: kept === null ? [] : kept.dismissedIds,
  };
};

export const putOff = (memory: PlanMemory, id: string): PlanMemory =>
  memory.dismissedIds.includes(id)
    ? memory
    : { ...memory, dismissedIds: [...memory.dismissedIds, id] };

export interface PlanView {
  /** Tasks still to do (not put off), in plan order. */
  open: UrgentActionItem[];
  /** Tasks seen today that are gone now. */
  doneCount: number;
  /** Done plus still open. */
  total: number;
}

export const planView = (items: UrgentActionItem[], memory: PlanMemory): PlanView => {
  const currentIds = new Set(items.map((item) => item.id));
  const doneCount = memory.seenIds.filter((id) => !currentIds.has(id)).length;
  const open = sortPlan(items.filter((item) => !memory.dismissedIds.includes(item.id)));
  return { open, doneCount, total: doneCount + open.length };
};

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string');

/** The saved memory, or `null` when nothing was saved on this computer. */
export const loadPlanMemory = (): PlanMemory | null => {
  const raw = localStorage.getItem(STORAGE_KEYS.DASHBOARD_PLAN);
  if (raw === null) return null;
  const parsed: unknown = JSON.parse(raw);
  if (
    typeof parsed === 'object' &&
    parsed !== null &&
    'day' in parsed &&
    typeof parsed.day === 'string' &&
    'seenIds' in parsed &&
    isStringList(parsed.seenIds) &&
    'dismissedIds' in parsed &&
    isStringList(parsed.dismissedIds)
  ) {
    return { day: parsed.day, seenIds: parsed.seenIds, dismissedIds: parsed.dismissedIds };
  }
  throw new Error(`The saved dashboard plan has an unknown shape: ${raw}`);
};

export const savePlanMemory = (memory: PlanMemory): void => {
  localStorage.setItem(STORAGE_KEYS.DASHBOARD_PLAN, JSON.stringify(memory));
};
