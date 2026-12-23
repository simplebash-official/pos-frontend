import { ROUTES } from '@/constants/routes';

/** The search parameter that opens one customer on the Customers page. */
export const CUSTOMER_KEY_PARAM = 'customerKey';

/** A link that opens one customer's drawer. */
export const customerLink = (key: string): string =>
  `${ROUTES.CUSTOMERS}?${CUSTOMER_KEY_PARAM}=${encodeURIComponent(key)}`;
