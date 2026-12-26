import { t } from '@/shared/i18n/t';
import { formatDate } from '@/shared/lib/date';
import type { SearchField } from '@/shared/lib/search';
import { moneySearchText } from '@/shared/lib/searchFields';
import type { Advance } from '../types';
import { methodLabel, spentParts, statusLook } from './advanceView';

/** Where the money of a touched advance went and what is left of it, as its row says. */
const partsText = (advance: Advance): string | undefined =>
  advance.remainingCents === advance.amountCents
    ? undefined
    : [...spentParts([advance]), { label: t('Held'), cents: Math.max(0, advance.remainingCents) }]
        .map((part) => `${part.label} ${moneySearchText(part.cents)}`)
        .join(' ');

/** What the search of the customer drawer looks through on an advance: what its row shows. */
export const ADVANCE_FIELDS: readonly SearchField<Advance>[] = [
  { get: (a) => a.advanceNumber, weight: 1, kind: 'sequence' },
  { get: (a) => a.receivedByNameSnapshot, weight: 1, kind: 'text' },
  { get: (a) => methodLabel(a.paymentMethod), weight: 1, kind: 'text' },
  { get: (a) => statusLook(a.status).label, weight: 1, kind: 'text' },
  { get: (a) => formatDate(a.receivedAt), weight: 1, kind: 'text' },
  { get: (a) => moneySearchText(a.amountCents), weight: 1, kind: 'text' },
  { get: partsText, weight: 1, kind: 'text' },
];
