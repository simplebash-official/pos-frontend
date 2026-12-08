/** The part of the day the dashboard dresses itself for: its sky, greeting and message. */
export type DayPhase = 'morning' | 'afternoon' | 'evening';

/** Morning before noon, afternoon until 5 pm, evening after. `hour` is the local 0–23 hour. */
export const dayPhase = (hour: number): DayPhase => {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
};

export const GREETING: Record<DayPhase, string> = {
  morning: 'Good morning',
  afternoon: 'Good afternoon',
  evening: 'Good evening',
};
