import { useState } from 'react';
import { STORAGE_KEYS } from '@/constants/storage';

/**
 * Whether this visit is the one that celebrates the goal. Read while rendering, before
 * `Celebration` remembers the day in an effect, then held so a live refresh does not cut it off.
 */
export const useGoalCheer = (reached: boolean, today: string): boolean => {
  const [cheerDay, setCheerDay] = useState<string | null>(null);
  const due = reached && localStorage.getItem(STORAGE_KEYS.DASHBOARD_GOAL_CELEBRATED) !== today;
  if (due && cheerDay !== today) setCheerDay(today);
  return reached && (due || cheerDay === today);
};
