import dayjs from 'dayjs';
import type { DayRangePreset } from '@/shared/components/DateRangeFilter';
import { t } from '@/shared/i18n/t';
import { presetToRange, toIsoDate, type DayRange, type RangePreset } from '@/shared/lib/date';

/** The days of a named period, first and last included. */
const daysOf = (preset: RangePreset): DayRange => {
  const { from, to } = presetToRange(preset);
  return { from: toIsoDate(from), to: toIsoDate(dayjs(to).subtract(1, 'day').toDate()) };
};

/** The day this many days from today. */
const dayFromToday = (days: number): string => toIsoDate(dayjs().add(days, 'day').toDate());

/** The usual choices for when a job was taken in. */
export const createdPresets = (): DayRangePreset[] => [
  { label: t('Today'), value: daysOf('today') },
  { label: t('Yesterday'), value: daysOf('yesterday') },
  { label: t('This week'), value: daysOf('this_week') },
  { label: t('This month'), value: daysOf('this_month') },
];

/** The usual choices for when a job is promised. */
export const duePresets = (): DayRangePreset[] => [
  { label: t('Today'), value: daysOf('today') },
  { label: t('Tomorrow'), value: { from: dayFromToday(1), to: dayFromToday(1) } },
  { label: t('Next 7 days'), value: { from: dayFromToday(0), to: dayFromToday(6) } },
];
