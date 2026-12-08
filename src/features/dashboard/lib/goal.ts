import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';

/** Basis points of a reached goal. */
export const FULL_GOAL = 10_000;

/** From here on the goal feels close, so the card says how little is left. */
const NEAR_GOAL = 8_000;

/** What the goal card says under the ring, by how close the day is to its goal. */
export const goalNudge = (progressBasisPoints: number, remainingCents: number): string => {
  if (progressBasisPoints >= FULL_GOAL) return t('Goal reached!');
  if (progressBasisPoints >= NEAR_GOAL)
    return `${t('Only')} ${formatMoney(remainingCents)} ${t('to go')}`;
  return `${formatMoney(remainingCents)} ${t('to go')}`;
};
