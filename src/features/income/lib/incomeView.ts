import { t } from '@/shared/i18n/t';
import type { IncomeRow, ReceivedInto } from '../types';

/** Plain words for where the money went. */
export const receivedIntoLabel = (receivedInto: ReceivedInto): string => {
  switch (receivedInto) {
    case 'drawer':
      return t('Cash drawer');
    case 'cash':
      return t('Cash');
    case 'bank':
      return t('Bank');
    case 'card':
      return t('Card');
    case 'online':
      return t('Online');
  }
};

/** What a row was received for: the typed description, or for drawer cash the movement's note. */
export const incomeWhat = (row: IncomeRow): string | undefined =>
  row.source === 'drawer' ? row.note : row.itemDescription;
