import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '@/constants/storage';
import type { UrgentActionItem } from '../../types';
import {
  loadPlanMemory,
  matchesFilter,
  planView,
  putOff,
  rememberToday,
  savePlanMemory,
  sortPlan,
} from '../todaysPlan';

const item = (
  over: Partial<UrgentActionItem> & Pick<UrgentActionItem, 'id'>
): UrgentActionItem => ({
  type: 'stockout',
  title: over.id,
  subtitle: '',
  severity: 'warning',
  timestamp: '',
  referenceId: over.id,
  actionLabel: 'Open',
  ...over,
});

describe('sortPlan', () => {
  it('puts overdue payments first, then urgency, days waiting, amount and newest', () => {
    const sorted = sortPlan([
      item({ id: 'info', severity: 'info' }),
      item({ id: 'warn-old', daysWaiting: 9 }),
      item({ id: 'warn-new', daysWaiting: 2 }),
      item({ id: 'crit', severity: 'critical' }),
      item({ id: 'pay', type: 'credit_overdue', severity: 'info' }),
      item({ id: 'warn-no-days' }),
      item({ id: 'warn-big', daysWaiting: 2, amountCents: 900 }),
    ]);
    expect(sorted.map((i) => i.id)).toEqual([
      'pay',
      'crit',
      'warn-old',
      'warn-big',
      'warn-new',
      'warn-no-days',
      'info',
    ]);
  });
});

describe('matchesFilter', () => {
  it('groups the task kinds under their chips', () => {
    expect(matchesFilter(item({ id: 'a', type: 'credit_due_soon' }), 'credit')).toBe(true);
    expect(matchesFilter(item({ id: 'b', type: 'uncollected' }), 'repairs')).toBe(true);
    expect(matchesFilter(item({ id: 'c', type: 'warranties_ending' }), 'warranties')).toBe(true);
    expect(matchesFilter(item({ id: 'd', type: 'stockout' }), 'quotations')).toBe(false);
    expect(matchesFilter(item({ id: 'e', type: 'stockout' }), 'all')).toBe(true);
  });
});

describe('the day plan memory', () => {
  beforeEach(() => localStorage.clear());

  it('counts a task that went away as done and keeps put-off tasks out of the list', () => {
    let memory = rememberToday(null, '2026-12-08', ['a', 'b', 'c']);
    memory = putOff(memory, 'c');
    // `a` was dealt with: it is no longer among the tasks.
    const view = planView([item({ id: 'b' }), item({ id: 'c' })], memory);
    expect(view.open.map((i) => i.id)).toEqual(['b']);
    expect(view.doneCount).toBe(1);
    expect(view.total).toBe(2);
  });

  it('keeps today and starts again on a new day', () => {
    const morning = putOff(rememberToday(null, '2026-12-08', ['a']), 'a');
    const later = rememberToday(morning, '2026-12-08', ['b']);
    expect(later.seenIds).toEqual(['a', 'b']);
    expect(later.dismissedIds).toEqual(['a']);
    const tomorrow = rememberToday(later, '2026-12-09', ['b']);
    expect(tomorrow).toEqual({ day: '2026-12-09', seenIds: ['b'], dismissedIds: [] });
  });

  it('is saved on this computer and survives a reload', () => {
    expect(loadPlanMemory()).toBeNull();
    const memory = putOff(rememberToday(null, '2026-12-08', ['a', 'b']), 'b');
    savePlanMemory(memory);
    expect(loadPlanMemory()).toEqual(memory);
  });

  it('refuses a saved value it does not understand', () => {
    localStorage.setItem(STORAGE_KEYS.DASHBOARD_PLAN, JSON.stringify({ day: 3 }));
    expect(() => loadPlanMemory()).toThrow(/unknown shape/);
  });
});
