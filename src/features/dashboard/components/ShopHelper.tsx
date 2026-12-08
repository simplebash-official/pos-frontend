import { useEffect, useState } from 'react';
import { ActionIcon, Group, Tooltip } from '@mantine/core';
import { IconEye, IconEyeOff } from '@tabler/icons-react';
import { STORAGE_KEYS } from '@/constants/storage';
import { t } from '@/shared/i18n/t';
import type { DayPhase } from '../lib/dayPhase';
import { BulbHelper, type HelperMood } from './BulbHelper';

export interface ShopHelperProps {
  phase: DayPhase;
  doneToday: number;
  goalReached: boolean;
  /** A register shift is open on this computer: someone is working, so no sleeping. */
  shiftOpen: boolean;
  /** Hop and sparkle: only the first time the goal is seen reached on a shop day. */
  cheer: boolean;
}

const NOD_MS = 1200;

const useNod = (doneToday: number): boolean => {
  const [seen, setSeen] = useState(doneToday);
  const [nodding, setNodding] = useState(false);
  if (seen !== doneToday) {
    setSeen(doneToday);
    if (doneToday > seen) setNodding(true);
  }
  useEffect(() => {
    if (!nodding) return;
    const timer = setTimeout(() => setNodding(false), NOD_MS);
    return () => clearTimeout(timer);
  }, [nodding, doneToday]);
  return nodding;
};

const moodOf = (
  goalReached: boolean,
  nodding: boolean,
  phase: DayPhase,
  shiftOpen: boolean
): HelperMood => {
  if (goalReached) return 'goal';
  if (nodding) return 'done';
  if (phase === 'afternoon' || (phase === 'evening' && shiftOpen)) return 'idle';
  return phase;
};

/**
 * A quiet companion in the sky card: it follows the time of day, nods when a task is dealt with
 * and cheers the daily goal. It never looks sad, and can be hidden on this computer.
 */
export const ShopHelper = ({
  phase,
  doneToday,
  goalReached,
  shiftOpen,
  cheer,
}: ShopHelperProps) => {
  const [hidden, setHidden] = useState(
    () => localStorage.getItem(STORAGE_KEYS.DASHBOARD_HELPER_HIDDEN) === 'true'
  );
  const nodding = useNod(doneToday);
  const label = t(hidden ? 'Show the helper' : 'Hide the helper');
  const toggle = () => {
    localStorage.setItem(STORAGE_KEYS.DASHBOARD_HELPER_HIDDEN, String(!hidden));
    setHidden(!hidden);
  };
  return (
    <Group gap={4} align="flex-end" wrap="nowrap" ml="auto">
      {!hidden && (
        <BulbHelper mood={moodOf(goalReached, nodding, phase, shiftOpen)} cheer={cheer} />
      )}
      <Tooltip label={label}>
        <ActionIcon
          variant="transparent"
          c={`var(--dash-ink-soft-${phase})`}
          size={36}
          aria-label={label}
          onClick={toggle}
        >
          {hidden ? <IconEye size={18} /> : <IconEyeOff size={18} />}
        </ActionIcon>
      </Tooltip>
    </Group>
  );
};
