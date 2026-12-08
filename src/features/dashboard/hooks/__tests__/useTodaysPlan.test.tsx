/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { STORAGE_KEYS } from '@/constants/storage';
import { useTodaysPlan } from '../useTodaysPlan';
import type { UrgentActionItem } from '../../types';

const task = (id: string): UrgentActionItem => ({
  id,
  type: 'stockout',
  title: id,
  subtitle: '',
  severity: 'warning',
  timestamp: 'now',
  referenceId: id,
  actionLabel: 'Open',
});

let view: ReturnType<typeof useTodaysPlan>;
const report = (latest: ReturnType<typeof useTodaysPlan>) => {
  view = latest;
};
const Probe = ({ items, today }: { items: UrgentActionItem[]; today: string }) => {
  const latest = useTodaysPlan(items, today);
  useEffect(() => report(latest));
  return null;
};

describe('useTodaysPlan', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    container = document.createElement('div');
    root = createRoot(container);
  });
  afterEach(() => act(() => root.unmount()));

  const render = async (ids: string[], today = '2026-12-08') => {
    await act(async () => root.render(<Probe items={ids.map(task)} today={today} />));
  };

  it('counts a task that went away as done, and keeps the day on this computer', async () => {
    await render(['a', 'b']);
    expect([view.doneCount, view.total]).toEqual([0, 2]);

    await render(['b', 'c']);
    expect([view.doneCount, view.total]).toEqual([1, 3]);
    expect(view.open.map((item) => item.id)).toEqual(['b', 'c']);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.DASHBOARD_PLAN) ?? 'null')).toEqual({
      day: '2026-12-08',
      seenIds: ['a', 'b', 'c'],
      dismissedIds: [],
    });
  });

  it('puts a task off for the day and starts afresh the next day', async () => {
    await render(['a', 'b']);
    await act(async () => view.putOffTask('a'));
    expect(view.open.map((item) => item.id)).toEqual(['b']);

    await render(['a', 'b'], '2026-12-09');
    expect(view.open.map((item) => item.id)).toEqual(['a', 'b']);
    expect(view.doneCount).toBe(0);
  });
});
