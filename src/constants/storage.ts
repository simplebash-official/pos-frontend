export const STORAGE_KEYS = {
  AUTH_TOKEN: 'auth_token',
  /** What the suspended page shows (sessionStorage, so a reload keeps it). See features/account/lib/suspension.ts */
  SUSPENSION: 'pos_suspension',
  /** Last shop code typed on the multi-tenant web login (never the password). */
  SHOP_CODE: 'pos_shop_code',
  // keep in sync with the inline color-scheme script in index.html
  COLOR_SCHEME: 'pos-color-scheme',
  /** Whether the user collapsed the desktop sidebar to its icon rail. */
  SIDEBAR_COLLAPSED: 'pos-sidebar-collapsed',
  /** Ids of sidebar sections the user folded shut. */
  SIDEBAR_FOLDED: 'pos-sidebar-folded',
  /** How many warranty cards the Warranties page shows in a row. */
  WARRANTY_COLUMNS: 'pos-warranty-columns',
  /** Whether this computer prints job receipts on an A5 sheet or the receipt roll. */
  JOB_RECEIPT_SHEET: 'pos-job-receipt-sheet',
  ADVANCE_RECEIPT_SHEET: 'pos-advance-receipt-sheet',
  CUSTOMERS: 'pos_customers_data',
  HELD_CARTS: 'pos_held_carts_data',
  ACTIVE_CART: 'pos_active_cart',
  SETTINGS: 'pos_settings_data',
  /** Sales, payments and drawer entries whose reply was lost, per login: `${prefix}:${userId}`. See src/api/confirmedWrite.ts */
  UNCONFIRMED_WRITES_PREFIX: 'pos_unconfirmed_writes',
  /** Per-install device identity, minted once and never rotated. See src/offline/ids/deviceId.ts */
  DEVICE_ID: 'pos_device_id',
  /** Dev-only offline simulator override. See src/offline/connectivity/ConnectivityMonitor.ts */
  OFFLINE_SIMULATION: 'pos_offline_simulation',
  /** Local search history records partitioned by namespace */
  SEARCH_HISTORY: 'pos_search_history',
  /** Last used print document selection for cash/card sales */
  PRINT_SELECTION_PAY_NOW: 'pos_print_selection_pay_now',
  /** Last used print document selection for credit sales */
  PRINT_SELECTION_CREDIT: 'pos_print_selection_credit',
  /** Billing catalog sort, per login: `${prefix}:${userId}`. Mirrors the server preference for first paint/offline. */
  CATALOG_SORT_PREFIX: 'pos_catalog_sort',
  /** Latest hardware and POS system benchmark test result */
  BENCHMARK_RESULT: 'pos_benchmark_result',
  /** Today's plan on the dashboard: the shop day, the tasks seen and those put off until tomorrow. */
  DASHBOARD_PLAN: 'pos-dashboard-plan',
  /** The shop day the daily-goal celebration last played, so it plays once a day. */
  DASHBOARD_GOAL_CELEBRATED: 'pos-dashboard-goal-celebrated',
  /** `'true'` when the dashboard's shop helper was hidden on this computer. */
  DASHBOARD_HELPER_HIDDEN: 'pos-dashboard-helper-hidden',
  /** Set once the shop helper has walked in (sessionStorage, so it walks in once a session). */
  DASHBOARD_HELPER_ARRIVED: 'pos-dashboard-helper-arrived',
} as const;
