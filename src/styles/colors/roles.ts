import type { JobStatus } from '@/constants/jobs';
import type { UserRole } from '@/constants/roles';

import type { Accent, Hue } from './meanings';

/**
 * Which colour each thing wears where the point is to tell things apart (statuses of one job,
 * sidebar sections, chart series), not to say good or bad. Those colours are chosen here only.
 */
export const JOB_STATUS_COLORS: Record<JobStatus, Hue> = {
  received: 'blue',
  diagnosing: 'yellow',
  in_repair: 'orange',
  ready: 'teal',
  delivered: 'green',
  cancelled: 'gray',
};

/** The colours a shop can give a category. The chosen name is saved with the category. */
export const CATEGORY_COLOR_OPTIONS: readonly Hue[] = [
  'blue',
  'indigo',
  'grape',
  'teal',
  'orange',
  'cyan',
  'green',
  'red',
  'pink',
  'yellow',
];

/** An item whose category list has not arrived yet. */
export const CATEGORY_NOT_LOADED: Accent = 'idle';

/** Cart and catalogue rows by what was sold. */
export const ITEM_SOURCE_COLOR: Record<'product' | 'repair' | 'print' | 'charge', Accent> = {
  product: 'brand',
  repair: 'orange',
  print: 'teal',
  charge: 'grape',
};

export const NAV_COLOR = {
  dashboard: 'blue',
  billing: 'cyan',
  jobs: 'orange',
  sales: 'cyan',
  invoices: 'grape',
  customers: 'violet',
  warranties: 'blue',
  quotations: 'lime',
  stock: 'lime',
  items: 'indigo',
  suppliers: 'amber',
  labels: 'blue',
  money: 'green',
  shifts: 'teal',
  expenses: 'red',
  income: 'green',
  balances: 'orange',
  accounts: 'indigo',
  business: 'orange',
  reports: 'green',
  moneyReports: 'teal',
  employees: 'pink',
  logins: 'red',
} as const satisfies Record<string, Hue>;

/** Colours too pale for white writing on their filled tile. */
export const DARK_INK_HUES: ReadonlySet<string> = new Set<Hue>(['lime', 'yellow', 'amber']);

export const USER_ROLE_COLOR: Record<UserRole, Accent> = {
  admin: 'brand',
  manager: 'violet',
  staff: 'idle',
};

export const AVATAR_COLORS: readonly Hue[] = [
  'blue',
  'cyan',
  'teal',
  'green',
  'indigo',
  'violet',
  'grape',
  'orange',
];

/** One colour per selling price in stock, cheapest first. */
export const TIER_COLORS = ['blue.6', 'cyan.6', 'teal.6', 'indigo.6', 'grape.6'] as const;

/** A delivery with nothing left no longer belongs to a price in stock. */
export const SOLD_OUT_COLOR = 'gray.5';

export const SERIES = {
  revenue: 'blue.6',
  retail: 'indigo.5',
  repair: 'orange.6',
  print: 'teal.6',
  charge: 'grape.6',
  profit: 'green.6',
  cogs: 'red.6',
  commission: 'grape.5',
  discount: 'yellow.7',
  margin: 'green.7',
  net: 'green.8',
  card: 'grape.6',
  advance: 'teal.6',
} as const;

export const DONUT_COLORS = [
  'blue.6',
  'indigo.5',
  'teal.6',
  'orange.6',
  'grape.6',
  'cyan.6',
  'lime.6',
  'pink.6',
] as const;

export const EXPENSE_GROUP_COLORS = [
  'blue.6',
  'orange.6',
  'teal.6',
  'grape.5',
  'yellow.7',
  'gray.6',
] as const;

export const SALE_HERO_COLOR = {
  onAccount: 'amber',
  changeDue: 'bordeaux',
  paid: 'ok',
} as const satisfies Record<string, Accent>;

/** Single things that carry their own colour so the eye finds them again. */
export const ACCENT = {
  earnings: 'indigo',
  charge: 'grape',
  claim: 'grape',
  claimInspected: 'cyan',
  claimDecided: 'grape',
  units: 'violet',
  everything: 'violet',
  sharedShift: 'cyan',
  reopened: 'grape',
  employee: 'indigo',
  system: 'indigo',
  closed: 'violet',
  openBox: 'cyan',
  returnToSupplier: 'violet',
  managerApproved: 'grape',
  exchange: 'indigo',
  logFatal: 'grape',
  tour: 'cyan',
  stepConnect: 'cyan',
  stepSchema: 'indigo',
  stepData: 'grape',
} as const satisfies Record<string, Hue>;

export const BRAND_GRADIENT = { from: 'blue', to: 'cyan' } as const;
