import type { DashboardDayReply } from '../types';
import type { DayPhase } from './dayPhase';

/** A piece of the hero's message: a static phrase (shown through `t()`), money or a count. */
export type InsightPart = string | { money: number } | { count: number };

/**
 * One true, kind sentence for the hero, picked by the time of day from the server's figures:
 * the morning looks back at yesterday, the afternoon at the goal or last week, the evening
 * thanks the person for the day. A slow day is never told off.
 */
export const pickInsight = (
  phase: DayPhase,
  day: DashboardDayReply,
  billsToday: number
): InsightPart[] => {
  if (phase === 'morning') {
    // `last7Days` ends with today, so yesterday is the one before it.
    const yesterday = day.last7Days[day.last7Days.length - 2];
    return yesterday.salesCents > 0
      ? ['A fresh day. Yesterday you sold', { money: yesterday.salesCents }]
      : ['A fresh day. Every sale today counts.'];
  }
  if (phase === 'afternoon') {
    if (day.remainingCents !== null) {
      return day.remainingCents === 0
        ? ["Today's goal is reached. Sold so far:", { money: day.todaySalesCents }]
        : ["Still to go for today's goal:", { money: day.remainingCents }];
    }
    if (day.changeVsLastWeekCents > 0) {
      return ['More than the same day last week:', { money: day.changeVsLastWeekCents }];
    }
    return day.todaySalesCents > 0
      ? ['Sold so far today:', { money: day.todaySalesCents }]
      : ['A quiet start. One sale gets things moving.'];
  }
  return day.todaySalesCents > 0
    ? [
        "Thank you for today's work. Sold today:",
        { money: day.todaySalesCents },
        'from',
        { count: billsToday },
        billsToday === 1 ? 'bill' : 'bills',
      ]
    : ['A quiet day. Rest well, tomorrow is a new start.'];
};
