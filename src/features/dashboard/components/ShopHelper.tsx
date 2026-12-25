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
  readyToHandBack: number;
  goalReached: boolean;
  /** A register shift is open on this computer: someone is working, so no sleeping. */
  shiftOpen: boolean;
  /** Hop with hearts: only the first time the goal is seen reached on a shop day. */
  cheer: boolean;
}

const NOD_MS = 1200;
const BOX_MS = 8000;

/** True for `ms` each time `count` goes up; what is already there at the start does not count. */
const useJustRose = (count: number, ms: number): boolean => {
  const [seen, setSeen] = useState(count);
  const [rose, setRose] = useState(false);
  if (seen !== count) {
    setSeen(count);
    if (count > seen) setRose(true);
  }
  useEffect(() => {
    if (!rose) return;
    const timer = setTimeout(() => setRose(false), ms);
    return () => clearTimeout(timer);
  }, [rose, count, ms]);
  return rose;
};

const moodOf = (nodding: boolean, phase: DayPhase, shiftOpen: boolean): HelperMood => {
  if (nodding) return 'done';
  return phase === 'evening' && !shiftOpen ? 'evening' : 'idle';
};

/**
 * A quiet companion in the sky card: it follows the time of day, nods when a task is dealt with,
 * holds up a box when a repair becomes ready and cheers the daily goal. It never looks sad, and can
 * be hidden on this computer.
 */
export const ShopHelper = ({
  phase,
  doneToday,
  readyToHandBack,
  goalReached,
  shiftOpen,
  cheer,
}: ShopHelperProps) => {
  const [hidden, setHidden] = useState(
    () => localStorage.getItem(STORAGE_KEYS.DASHBOARD_HELPER_HIDDEN) === 'true'
  );
  const nodding = useJustRose(doneToday, NOD_MS);
  const carrying = useJustRose(readyToHandBack, BOX_MS);
  const label = t(hidden ? 'Show the helper' : 'Hide the helper');
  const toggle = () => {
    localStorage.setItem(STORAGE_KEYS.DASHBOARD_HELPER_HIDDEN, String(!hidden));
    setHidden(!hidden);
  };
  return (
    <Group gap={4} align="flex-end" wrap="nowrap" ml="auto">
      {!hidden && (
        <BulbHelper
          mood={moodOf(nodding, phase, shiftOpen)}
          goalReached={goalReached}
          cheer={cheer}
          carrying={carrying}
          morning={phase === 'morning'}
        />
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
