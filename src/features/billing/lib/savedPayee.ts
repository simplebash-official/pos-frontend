// Which kinds of payment must go to a saved payee. The server enforces the same rule for the
// drawer and for expenses.

import { t } from '@/shared/i18n/t';
import type { CashMovementType, PayeeType } from '../types';

/** The kind of saved payee this payment must pick; `undefined` when it may go to anyone. */
export const savedPayeeType = (
  type: CashMovementType | undefined
): Exclude<PayeeType, 'other'> | undefined => {
  switch (type) {
    case 'rent_and_bills':
      return 'vendor';
    case 'staff_payment':
      return 'staff';
    case 'supplier_payment':
      return 'supplier';
    default:
      return undefined;
  }
};

/** What to say when that payee is not picked yet. */
export const pickPayeeText = (payeeType: Exclude<PayeeType, 'other'>): string => {
  switch (payeeType) {
    case 'vendor':
      return t('Please pick who is being paid.');
    case 'staff':
      return t('Please pick the staff member.');
    case 'supplier':
      return t('Please pick the supplier.');
  }
};
