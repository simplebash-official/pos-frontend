import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';

/**
 * What a bill line or a bill total comes to: "Free" when it is 0. Only for a line or a sale that
 * exists; an empty bill and money summaries show the number.
 */
export const formatBillAmount = (cents: number): string =>
  cents === 0 ? t('Free') : formatMoney(cents);

/** The note under a price box that holds a typed 0, so a mistyped 0 is noticed. */
export const freePriceHint = (price: number | string | null): string | undefined =>
  price !== null && price !== '' && Number(price) === 0 ? t('This will be free') : undefined;
