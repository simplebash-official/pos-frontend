import { t } from '@/shared/i18n/t';
import type { Quotation } from '../types';

/** The word and colour for where a quotation stands. */
export const quotationStatusMeta = (quotation: Pick<Quotation, 'status' | 'isExpired'>) => {
  if (quotation.status === 'cancelled') return { label: t('Cancelled'), color: 'error' };
  if (quotation.status === 'fulfilled') return { label: t('Fulfilled'), color: 'ok' };
  if (quotation.isExpired) return { label: t('Expired'), color: 'warn' };
  return { label: t('Valid'), color: 'ok' };
};
