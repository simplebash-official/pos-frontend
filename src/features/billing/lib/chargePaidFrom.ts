import { t } from '@/shared/i18n/t';
import { paidFromLabel } from '@/features/expenses/lib/expenseView';
import type { ChargePaidFrom } from '../types';

export const paidFromText = (paidFrom: ChargePaidFrom): string =>
  paidFrom === 'already_paid' ? t('Already paid') : paidFromLabel(paidFrom);
