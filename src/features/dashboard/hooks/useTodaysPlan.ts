import { useEffect, useMemo, useState } from 'react';
import type { UrgentActionItem } from '../types';
import {
  loadPlanMemory,
  planView,
  putOff,
  rememberToday,
  savePlanMemory,
  type PlanMemory,
  type PlanView,
} from '../lib/todaysPlan';

/**
 * Today's plan over the live tasks: what is still open, what was dealt with since the shop day
 * began, and "Not today" that holds until tomorrow. Kept on this computer.
 */
export const useTodaysPlan = (
  items: UrgentActionItem[],
  today: string
): PlanView & { putOffTask: (id: string) => void } => {
  const ids = items.map((item) => item.id);
  const seenKey = `${today}\n${ids.join('\n')}`;
  const [memory, setMemory] = useState<PlanMemory>(() =>
    rememberToday(loadPlanMemory(), today, ids)
  );
  const [rememberedKey, setRememberedKey] = useState(seenKey);

  // New tasks join what was seen today; a new shop day starts afresh. Adjusted while rendering,
  // so the plan never shows a frame with the old memory.
  if (rememberedKey !== seenKey) {
    setRememberedKey(seenKey);
    setMemory(rememberToday(memory, today, ids));
  }

  useEffect(() => {
    savePlanMemory(memory);
  }, [memory]);

  const view = useMemo(() => planView(items, memory), [items, memory]);
  return { ...view, putOffTask: (id) => setMemory((previous) => putOff(previous, id)) };
};
