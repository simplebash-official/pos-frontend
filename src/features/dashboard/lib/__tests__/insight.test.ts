import { describe, expect, it } from 'vitest';
import type { DashboardDayReply } from '../../types';
import { pickInsight } from '../insight';

const day = (over: Partial<DashboardDayReply>): DashboardDayReply => ({
  today: '2026-12-08',
  todaySalesCents: 0,
  last7Days: [
    { date: '2026-12-02', salesCents: 0 },
    { date: '2026-12-03', salesCents: 0 },
    { date: '2026-12-04', salesCents: 0 },
    { date: '2026-12-05', salesCents: 0 },
    { date: '2026-12-06', salesCents: 0 },
    { date: '2026-12-07', salesCents: 0 },
    { date: '2026-12-08', salesCents: 0 },
  ],
  sameWeekdayLastWeekSalesCents: 0,
  changeVsLastWeekCents: 0,
  goalCents: null,
  suggestedGoalCents: null,
  progressBasisPoints: null,
  remainingCents: null,
  ...over,
});

describe('pickInsight', () => {
  it('looks back at yesterday in the morning', () => {
    const withYesterday = day({});
    withYesterday.last7Days[5] = { date: '2026-12-07', salesCents: 1_250_000 };
    expect(pickInsight('morning', withYesterday, 0)).toEqual([
      'A fresh day. Yesterday you sold',
      { money: 1_250_000 },
    ]);
    expect(pickInsight('morning', day({}), 0)).toEqual(['A fresh day. Every sale today counts.']);
  });

  it('speaks of the goal in the afternoon when there is one', () => {
    expect(
      pickInsight('afternoon', day({ goalCents: 500_000, remainingCents: 120_000 }), 3)
    ).toEqual(["Still to go for today's goal:", { money: 120_000 }]);
    expect(
      pickInsight(
        'afternoon',
        day({ goalCents: 500_000, remainingCents: 0, todaySalesCents: 650_000 }),
        3
      )
    ).toEqual(["Today's goal is reached. Sold so far:", { money: 650_000 }]);
  });

  it('compares with last week, or stays kind on a slow afternoon, when there is no goal', () => {
    expect(pickInsight('afternoon', day({ changeVsLastWeekCents: 40_000 }), 2)).toEqual([
      'More than the same day last week:',
      { money: 40_000 },
    ]);
    expect(
      pickInsight('afternoon', day({ todaySalesCents: 90_000, changeVsLastWeekCents: -5_000 }), 2)
    ).toEqual(['Sold so far today:', { money: 90_000 }]);
    expect(pickInsight('afternoon', day({}), 0)).toEqual([
      'A quiet start. One sale gets things moving.',
    ]);
  });

  it('thanks the person in the evening', () => {
    expect(pickInsight('evening', day({ todaySalesCents: 300_000 }), 1)).toEqual([
      "Thank you for today's work. Sold today:",
      { money: 300_000 },
      'from',
      { count: 1 },
      'bill',
    ]);
    expect(pickInsight('evening', day({ todaySalesCents: 300_000 }), 4).at(-1)).toBe('bills');
    expect(pickInsight('evening', day({}), 0)).toEqual([
      'A quiet day. Rest well, tomorrow is a new start.',
    ]);
  });
});
