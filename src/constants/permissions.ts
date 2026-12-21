/**
 * Permission strings mirroring the backend's `core::constants::permissions`
 * 1:1 — checked against `AuthUser.permissions`, the JWT-embedded permission
 * list the backend derives once at login from the caller's fixed role
 * (Admin/Manager/Staff). There are no custom per-user permissions; a
 * permission string here always means "does the current role grant this."
 * `inventory:admin` is omitted — the backend documents it as
 * reserved/unenforced, with no frontend consumer needed.
 */
export const PERMISSIONS = {
  USERS_MANAGE: 'users:manage',
  USERS_MANAGE_STAFF: 'users:manage:staff',
  SESSIONS_VIEW: 'sessions:view',
  REGISTER_SESSIONS_VIEW: 'register_sessions:view',
  REGISTER_SESSIONS_MANAGE: 'register_sessions:manage',
  CASH_MOVEMENTS_CREATE: 'cash_movements:create',
  CASH_MOVEMENTS_CREATE_MANAGED: 'cash_movements:create:managed',
  CASH_MOVEMENTS_REVERSE: 'cash_movements:reverse',
  CASH_CATEGORIES_CREATE: 'cash_categories:create',
  CASH_CATEGORIES_MANAGE: 'cash_categories:manage',
  PAYEES_MANAGE: 'payees:manage',
  SUPPLIERS_CREATE: 'suppliers:create',
  EXPENSES_VIEW: 'expenses:view',
  EXPENSES_MANAGE: 'expenses:manage',
  BALANCES_VIEW: 'balances:view',
  BALANCES_MANAGE: 'balances:manage',
  ATTACHMENTS_VIEW: 'attachments:view',
  ATTACHMENTS_CREATE: 'attachments:create',
  ACCOUNTS_VIEW: 'accounts:view',
  ACCOUNTS_MANAGE: 'accounts:manage',
  INCOME_VIEW: 'income:view',
  INCOME_MANAGE: 'income:manage',
  INVENTORY_READ: 'inventory:read',
  INVENTORY_WRITE: 'inventory:write',
  CUSTOMERS_WRITE: 'customers:write',
  BILLING_WRITE: 'billing:write',
  REPAIRS_WRITE: 'repairs:write',
  REPAIR_SERVICES_MANAGE: 'repair_services:manage',
  PRINT_JOBS_WRITE: 'print_jobs:write',
  PRINT_SERVICES_MANAGE: 'print_services:manage',
  PRINT_FRAME_SIZES_MANAGE: 'print_frame_sizes:manage',
  QUOTATIONS_MANAGE: 'quotations:manage',
  BUNDLES_USE: 'bundles:use',
  BUNDLES_MANAGE: 'bundles:manage',
  REPORTS_VIEW: 'reports:view',
  EMPLOYEES_READ: 'employees:read',
  EMPLOYEES_WRITE: 'employees:write',
  WARRANTIES_VIEW: 'warranties:view',
  WARRANTY_CLAIMS_RECORD: 'warranty_claims:record',
  WARRANTIES_ADJUST_AT_SALE: 'warranties:adjust_at_sale',
  WARRANTY_REPORTS_VIEW: 'warranty_reports:view',
  ADVANCES_VIEW: 'advances:view',
  ADVANCES_RECEIVE: 'advances:receive',
  ADVANCES_REFUND: 'advances:refund',
  ADVANCES_FORFEIT: 'advances:forfeit',
  /** Your own notifications: the bell, the history, marking read. Every role. */
  NOTIFICATIONS_VIEW: 'notifications:view',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
