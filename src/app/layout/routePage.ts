/** The page a path belongs to: its first segment (`/invoices/x` → `invoices`). */
export const pageOf = (pathname: string): string => pathname.split('/')[1];
