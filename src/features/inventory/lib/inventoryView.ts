import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import type { Product } from '../types';
import { sellingPriceRange } from './priceTiers';
import { stockStatus } from './stockStatus';

/** Where a stocked item's stock stands. Service items have no stock, so only `all` shows them. */
export type StatusFilter = 'all' | 'in' | 'low' | 'out' | 'noAlert';
export type TypeFilter = 'all' | 'stocked' | 'service' | 'serialized';
/** Something an item is missing or has twice; every chosen check must hold. */
export type ItemCheck = 'noBarcode' | 'noAlert' | 'noWarranty' | 'multiPrice';
export type AddedWithin = 7 | 30;
export type InventorySort = 'name' | 'stock' | 'priceAsc' | 'priceDesc' | 'newest' | 'updated';
export type InventoryLayout = 'tree' | 'list';

/** What the Inventory screen is showing, read from the address (see `parseInventoryView`). */
export interface InventoryView {
  status: StatusFilter;
  search: string;
  type: TypeFilter;
  categoryKeys: string[];
  subcategoryKeys: string[];
  checks: ItemCheck[];
  priceMinCents: number | null;
  priceMaxCents: number | null;
  addedWithinDays: AddedWithin | null;
  sort: InventorySort;
  layout: InventoryLayout;
}

export const STATUS_FILTERS: readonly StatusFilter[] = ['all', 'in', 'low', 'out', 'noAlert'];
export const TYPE_FILTERS: readonly TypeFilter[] = ['all', 'stocked', 'service', 'serialized'];
export const ITEM_CHECKS: readonly ItemCheck[] = [
  'noBarcode',
  'noAlert',
  'noWarranty',
  'multiPrice',
];
export const ADDED_WITHIN: readonly AddedWithin[] = [7, 30];
export const INVENTORY_SORTS: readonly InventorySort[] = [
  'name',
  'stock',
  'priceAsc',
  'priceDesc',
  'newest',
  'updated',
];
export const INVENTORY_LAYOUTS: readonly InventoryLayout[] = ['tree', 'list'];

/** The screen's own starting point: every item, by name, in the category tree. */
export const STARTING_VIEW: InventoryView = {
  status: 'all',
  search: '',
  type: 'all',
  categoryKeys: [],
  subcategoryKeys: [],
  checks: [],
  priceMinCents: null,
  priceMaxCents: null,
  addedWithinDays: null,
  sort: 'name',
  layout: 'tree',
};

export const TYPE_LABELS: Record<TypeFilter, string> = {
  all: 'All kinds',
  stocked: 'Stocked',
  service: 'Services',
  serialized: 'Serial numbers',
};

export const CHECK_LABELS: Record<ItemCheck, string> = {
  noBarcode: 'No barcode',
  noAlert: 'No low-stock alert',
  noWarranty: 'No warranty',
  multiPrice: 'Selling at more than one price',
};

export const SORT_LABELS: Record<InventorySort, string> = {
  name: 'Name (A to Z)',
  stock: 'Stock (lowest first)',
  priceAsc: 'Price (lowest first)',
  priceDesc: 'Price (highest first)',
  newest: 'Newest added',
  updated: 'Recently changed',
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** A typed price range whose top is below its bottom; the Filters panel says so. */
export const priceRangeReversed = (view: InventoryView): boolean =>
  view.priceMinCents !== null &&
  view.priceMaxCents !== null &&
  view.priceMaxCents < view.priceMinCents;

const pick = <V extends string | number>(options: readonly V[], text: string): V | undefined =>
  options.find((option) => String(option) === text);

const positiveInteger = (text: string): number | null => {
  if (!/^[1-9]\d*$/.test(text)) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) ? value : null;
};

/** Every value of a repeated parameter, or `null` when one is empty or repeated. */
const distinctValues = (params: URLSearchParams, name: string): string[] | null => {
  const values = params.getAll(name);
  if (values.some((value) => value === '')) return null;
  return new Set(values).size === values.length ? values : null;
};

/**
 * Reads the Inventory screen's state from the address. This is the one place its starting values
 * live: an absent parameter means the starting value, and a value that cannot be read is
 * reported in `invalid` (never silently turned into another one).
 */
export const parseInventoryView = (
  params: URLSearchParams
): { view: InventoryView; invalid: readonly string[] } => {
  const view: InventoryView = { ...STARTING_VIEW };
  const invalid: string[] = [];

  const readOne = <V extends string | number>(
    name: string,
    options: readonly V[],
    apply: (value: V) => void
  ) => {
    const text = params.get(name);
    if (text === null) return;
    const found = pick(options, text);
    if (found === undefined) invalid.push(name);
    else apply(found);
  };

  readOne('status', STATUS_FILTERS, (value) => (view.status = value));
  readOne('type', TYPE_FILTERS, (value) => (view.type = value));
  readOne('added', ADDED_WITHIN, (value) => (view.addedWithinDays = value));
  readOne('sort', INVENTORY_SORTS, (value) => (view.sort = value));
  readOne('layout', INVENTORY_LAYOUTS, (value) => (view.layout = value));

  const search = params.get('q');
  if (search !== null) view.search = search;

  const categoryKeys = distinctValues(params, 'cat');
  if (categoryKeys === null) invalid.push('cat');
  else view.categoryKeys = categoryKeys;

  const subcategoryKeys = distinctValues(params, 'sub');
  if (subcategoryKeys === null) invalid.push('sub');
  else view.subcategoryKeys = subcategoryKeys;

  const checkTexts = distinctValues(params, 'check');
  const checks: ItemCheck[] = [];
  for (const text of checkTexts === null ? [] : checkTexts) {
    const check = pick(ITEM_CHECKS, text);
    if (check !== undefined) checks.push(check);
  }
  if (checkTexts === null || checks.length !== checkTexts.length) invalid.push('check');
  else view.checks = checks;

  const min = params.get('min');
  if (min !== null) {
    const cents = positiveInteger(min);
    if (cents === null) invalid.push('min');
    else view.priceMinCents = cents;
  }
  const max = params.get('max');
  if (max !== null) {
    const cents = positiveInteger(max);
    if (cents === null) invalid.push('max');
    else view.priceMaxCents = cents;
  }

  return { view, invalid };
};

/** The address for a view: only what differs from the starting view, in a fixed order. */
export const inventoryViewParams = (view: InventoryView): URLSearchParams => {
  const params = new URLSearchParams();
  if (view.status !== STARTING_VIEW.status) params.set('status', view.status);
  if (view.search !== '') params.set('q', view.search);
  if (view.type !== STARTING_VIEW.type) params.set('type', view.type);
  for (const key of view.categoryKeys) params.append('cat', key);
  for (const key of view.subcategoryKeys) params.append('sub', key);
  for (const check of view.checks) params.append('check', check);
  if (view.priceMinCents !== null) params.set('min', String(view.priceMinCents));
  if (view.priceMaxCents !== null) params.set('max', String(view.priceMaxCents));
  if (view.addedWithinDays !== null) params.set('added', String(view.addedWithinDays));
  if (view.sort !== STARTING_VIEW.sort) params.set('sort', view.sort);
  if (view.layout !== STARTING_VIEW.layout) params.set('layout', view.layout);
  return params;
};

const passesCheck = (product: Product, check: ItemCheck): boolean => {
  switch (check) {
    case 'noBarcode':
      return product.barcode === undefined || product.barcode === null || product.barcode === '';
    case 'noAlert':
      return !product.isService && product.minStockThreshold === null;
    case 'noWarranty':
      return product.warranty.coverage.kind === 'none';
    case 'multiPrice':
      return product.priceTiers.length > 1;
  }
};

const passesType = (product: Product, type: TypeFilter): boolean => {
  switch (type) {
    case 'all':
      return true;
    case 'stocked':
      return !product.isService;
    case 'service':
      return product.isService;
    case 'serialized':
      return product.isSerialized;
  }
};

/**
 * Whether a product passes every filter of the view except the stock status and the search
 * text: the status tabs count what these leave, and the search ranks it.
 */
export const matchesView = (product: Product, view: InventoryView, nowMs: number): boolean => {
  if (!passesType(product, view.type)) return false;

  const anyCategory = view.categoryKeys.length > 0 || view.subcategoryKeys.length > 0;
  if (
    anyCategory &&
    !view.categoryKeys.includes(product.categoryKey) &&
    !view.subcategoryKeys.includes(product.subcategoryKey)
  ) {
    return false;
  }

  if (!view.checks.every((check) => passesCheck(product, check))) return false;

  if (view.priceMinCents !== null || view.priceMaxCents !== null) {
    // A reversed range holds no price, and a product never delivered has none to hold.
    if (priceRangeReversed(view)) return false;
    const range = sellingPriceRange(product);
    if (range === null) return false;
    if (view.priceMinCents !== null && range.max < view.priceMinCents) return false;
    if (view.priceMaxCents !== null && range.min > view.priceMaxCents) return false;
  }

  if (view.addedWithinDays !== null) {
    if (product.createdAt === undefined) return false;
    if (Date.parse(product.createdAt) < nowMs - view.addedWithinDays * DAY_MS) return false;
  }

  return true;
};

/** Whether a product is in a stock-status tab. Only `all` shows service items. */
export const matchesStatus = (product: Product, status: StatusFilter): boolean => {
  if (status === 'all') return true;
  if (product.isService) return false;
  switch (status) {
    case 'in':
      return stockStatus(product.stockQuantity, product.minStockThreshold) === 'ok';
    case 'low':
      return stockStatus(product.stockQuantity, product.minStockThreshold) === 'low';
    case 'out':
      return stockStatus(product.stockQuantity, product.minStockThreshold) === 'out';
    case 'noAlert':
      return product.minStockThreshold === null;
  }
};

/** How many products each status tab would show. */
export const statusCounts = (products: readonly Product[]): Record<StatusFilter, number> => {
  const counts: Record<StatusFilter, number> = { all: 0, in: 0, low: 0, out: 0, noAlert: 0 };
  for (const product of products) {
    for (const status of STATUS_FILTERS) {
      if (matchesStatus(product, status)) counts[status] += 1;
    }
  }
  return counts;
};

/** Ascending order with missing values last, whichever way the values themselves run. */
const missingLast = (a: number | null, b: number | null, direction: 1 | -1): number => {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return (a - b) * direction;
};

const lowestPrice = (product: Product): number | null => {
  const range = sellingPriceRange(product);
  return range === null ? null : range.min;
};

const timeOf = (iso: string | undefined): number | null =>
  iso === undefined ? null : Date.parse(iso);

const compareBy = (sort: InventorySort, a: Product, b: Product): number => {
  switch (sort) {
    case 'name':
      return 0;
    case 'stock':
      // A service has no stock to run low on, so it goes after every stocked item.
      return missingLast(
        a.isService ? null : a.stockQuantity,
        b.isService ? null : b.stockQuantity,
        1
      );
    case 'priceAsc':
      return missingLast(lowestPrice(a), lowestPrice(b), 1);
    case 'priceDesc':
      return missingLast(lowestPrice(a), lowestPrice(b), -1);
    case 'newest':
      return missingLast(timeOf(a.createdAt), timeOf(b.createdAt), -1);
    case 'updated':
      return missingLast(timeOf(a.updatedAt), timeOf(b.updatedAt), -1);
  }
};

/** A sorted copy. Ties fall back to name, then id, so equal rows never swap places. */
export const sortProducts = (products: readonly Product[], sort: InventorySort): Product[] =>
  [...products].sort(
    (a, b) =>
      compareBy(sort, a, b) ||
      a.name.localeCompare(b.name) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );

/** One removable pill under the toolbar for an active filter. */
export interface FilterChip {
  key: string;
  label: string;
  /** Applying it removes this filter. */
  remove: Partial<InventoryView>;
}

/** Names for the category and subcategory keys a view holds. */
export interface CategoryNames {
  category: (key: string) => string;
  subcategory: (key: string) => string;
}

/** The price pill's words, or `null` when no price limit is set. */
const priceChipLabel = (min: number | null, max: number | null): string | null => {
  if (min !== null && max !== null) return `${formatMoney(min)} – ${formatMoney(max)}`;
  if (min !== null) return `${t('From')} ${formatMoney(min)}`;
  if (max !== null) return `${t('Up to')} ${formatMoney(max)}`;
  return null;
};

/** The filters set in the toolbar's dropdowns, as pills. The tabs and search box show their own. */
export const activeFilterChips = (view: InventoryView, names: CategoryNames): FilterChip[] => {
  const chips: FilterChip[] = [];
  if (view.type !== 'all') {
    chips.push({ key: 'type', label: t(TYPE_LABELS[view.type]), remove: { type: 'all' } });
  }
  for (const key of view.categoryKeys) {
    chips.push({
      key: `cat:${key}`,
      label: names.category(key),
      remove: { categoryKeys: view.categoryKeys.filter((other) => other !== key) },
    });
  }
  for (const key of view.subcategoryKeys) {
    chips.push({
      key: `sub:${key}`,
      label: names.subcategory(key),
      remove: { subcategoryKeys: view.subcategoryKeys.filter((other) => other !== key) },
    });
  }
  for (const check of view.checks) {
    chips.push({
      key: `check:${check}`,
      label: t(CHECK_LABELS[check]),
      remove: { checks: view.checks.filter((other) => other !== check) },
    });
  }
  const priceLabel = priceChipLabel(view.priceMinCents, view.priceMaxCents);
  if (priceLabel !== null) {
    chips.push({
      key: 'price',
      label: priceLabel,
      remove: { priceMinCents: null, priceMaxCents: null },
    });
  }
  if (view.addedWithinDays !== null) {
    chips.push({
      key: 'added',
      label: `${t('Added in the last')} ${view.addedWithinDays} ${t('days')}`,
      remove: { addedWithinDays: null },
    });
  }
  return chips;
};

/** Whether anything but the sort and layout narrows the list. */
export const isFiltering = (view: InventoryView): boolean =>
  view.status !== 'all' ||
  view.search.trim() !== '' ||
  view.type !== 'all' ||
  view.categoryKeys.length > 0 ||
  view.subcategoryKeys.length > 0 ||
  view.checks.length > 0 ||
  view.priceMinCents !== null ||
  view.priceMaxCents !== null ||
  view.addedWithinDays !== null;

/** The view with every filter cleared; sort and layout stay as chosen. */
export const clearedFilters = (view: InventoryView): InventoryView => ({
  ...STARTING_VIEW,
  sort: view.sort,
  layout: view.layout,
});
