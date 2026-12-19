export const CURRENCY = {
  symbol: 'Rs.',
  code: 'LKR',
  decimals: 2,
};

export const PAYMENT_METHODS = {
  CASH: 'cash',
  CARD: 'card',
  ONLINE: 'online',
  SPLIT: 'split',
} as const;

/** What a bill is paid by when advances the customer paid earlier cover all of it. */
export const ADVANCE_PAYMENT_METHOD = 'advance';

export type PaymentMethod = (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];
