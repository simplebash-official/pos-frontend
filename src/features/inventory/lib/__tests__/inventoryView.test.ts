import { describe, expect, it } from 'vitest';
import type { PriceTier, Product } from '../../types';
import {
  activeFilterChips,
  clearedFilters,
  inventoryViewParams,
  isFiltering,
  matchesStatus,
  matchesView,
  parseInventoryView,
  priceRangeReversed,
  sortProducts,
  STARTING_VIEW,
  statusCounts,
  type InventoryView,
} from '../inventoryView';

const NOW = Date.parse('2026-12-08T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

const tier = (price: number, quantity: number): PriceTier => ({
  sellingPriceCents: price,
  quantity,
  oldestReceivedAt: '2026-10-01T00:00:00Z',
});

const product = (overrides: Partial<Product>): Product => ({
  id: 'p1',
  key: 'prod_1',
  name: 'Item',
  sku: 'SKU-1',
  barcode: '12345678',
  category: 'Phones',
  categoryKey: 'cat_phones',
  subcategory: 'Cases',
  subcategoryKey: 'sub_cases',
  lastDelivery: null,
  priceTiers: [tier(100_000, 10)],
  stockQuantity: 10,
  minStockThreshold: 2,
  isSerialized: false,
  isService: false,
  servicePriceCents: null,
  warranty: { coverage: { kind: 'none' } },
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-05T00:00:00Z',
  ...overrides,
});

const view = (overrides: Partial<InventoryView>): InventoryView => ({
  ...STARTING_VIEW,
  ...overrides,
});

const ok = product({ id: 'ok', name: 'Ok' });
const low = product({ id: 'low', name: 'Low', stockQuantity: 2, priceTiers: [tier(100_000, 2)] });
const out = product({ id: 'out', name: 'Out', stockQuantity: 0, priceTiers: [] });
const noAlert = product({ id: 'na', name: 'No alert', minStockThreshold: null });
const service = product({
  id: 'svc',
  name: 'Photocopy',
  isService: true,
  servicePriceCents: 2_000,
  stockQuantity: 0,
  minStockThreshold: null,
  priceTiers: [tier(2_000, 0)],
});

describe('parseInventoryView', () => {
  it('reads an empty address as the starting view', () => {
    expect(parseInventoryView(new URLSearchParams())).toEqual({
      view: STARTING_VIEW,
      invalid: [],
    });
  });

  it('writes back exactly what it read', () => {
    const full = view({
      status: 'low',
      search: 'case',
      type: 'serialized',
      categoryKeys: ['cat_a', 'cat_b'],
      subcategoryKeys: ['sub_a'],
      checks: ['noBarcode', 'multiPrice'],
      priceMinCents: 50_000,
      priceMaxCents: 200_000,
      addedWithinDays: 30,
      sort: 'priceDesc',
      layout: 'list',
    });
    const params = inventoryViewParams(full);
    expect(params.toString()).toBe(
      'status=low&q=case&type=serialized&cat=cat_a&cat=cat_b&sub=sub_a&check=noBarcode&check=multiPrice&min=50000&max=200000&added=30&sort=priceDesc&layout=list'
    );
    expect(parseInventoryView(params)).toEqual({ view: full, invalid: [] });
  });

  it('leaves the starting view out of the address', () => {
    expect(inventoryViewParams(STARTING_VIEW).toString()).toBe('');
  });

  it('reports every value it cannot read and keeps the rest', () => {
    const { view: read, invalid } = parseInventoryView(
      new URLSearchParams(
        'status=foo&type=x&added=14&sort=cheap&layout=grid&check=noBarcode&check=bad&min=0&max=abc&cat=&q=ok'
      )
    );
    expect(invalid).toEqual([
      'status',
      'type',
      'added',
      'sort',
      'layout',
      'cat',
      'check',
      'min',
      'max',
    ]);
    expect(read).toEqual(view({ search: 'ok' }));
  });

  it('refuses a repeated key', () => {
    const { invalid } = parseInventoryView(
      new URLSearchParams('sub=a&sub=a&check=noAlert&check=noAlert')
    );
    expect(invalid).toEqual(['sub', 'check']);
  });

  it('keeps a reversed price range, which the Filters panel points out', () => {
    const { view: read, invalid } = parseInventoryView(new URLSearchParams('min=500&max=100'));
    expect(invalid).toEqual([]);
    expect(priceRangeReversed(read)).toBe(true);
    expect(priceRangeReversed(view({ priceMinCents: 100, priceMaxCents: 500 }))).toBe(false);
    expect(priceRangeReversed(view({ priceMinCents: 100 }))).toBe(false);
  });
});

describe('matchesStatus and statusCounts', () => {
  it('puts each stocked item in its own tab and services only under All', () => {
    expect(matchesStatus(ok, 'in')).toBe(true);
    expect(matchesStatus(low, 'low')).toBe(true);
    expect(matchesStatus(out, 'out')).toBe(true);
    expect(matchesStatus(noAlert, 'noAlert')).toBe(true);
    expect(matchesStatus(service, 'all')).toBe(true);
    for (const status of ['in', 'low', 'out', 'noAlert'] as const) {
      expect(matchesStatus(service, status)).toBe(false);
    }
  });

  it('does not count an out-of-stock item as low', () => {
    expect(matchesStatus(out, 'low')).toBe(false);
  });

  it('counts every tab', () => {
    expect(statusCounts([ok, low, out, noAlert, service])).toEqual({
      all: 5,
      in: 2,
      low: 1,
      out: 1,
      noAlert: 1,
    });
  });
});

describe('matchesView', () => {
  it('filters by type', () => {
    const serial = product({ isSerialized: true });
    expect(matchesView(service, view({ type: 'stocked' }), NOW)).toBe(false);
    expect(matchesView(service, view({ type: 'service' }), NOW)).toBe(true);
    expect(matchesView(ok, view({ type: 'serialized' }), NOW)).toBe(false);
    expect(matchesView(serial, view({ type: 'serialized' }), NOW)).toBe(true);
  });

  it('keeps a product whose category or subcategory is chosen', () => {
    expect(matchesView(ok, view({ categoryKeys: ['cat_phones'] }), NOW)).toBe(true);
    expect(matchesView(ok, view({ subcategoryKeys: ['sub_cases'] }), NOW)).toBe(true);
    expect(
      matchesView(ok, view({ categoryKeys: ['cat_other'], subcategoryKeys: ['sub_cases'] }), NOW)
    ).toBe(true);
    expect(matchesView(ok, view({ categoryKeys: ['cat_other'] }), NOW)).toBe(false);
  });

  it('applies every chosen check together', () => {
    const bare = product({ barcode: null, minStockThreshold: null });
    expect(matchesView(bare, view({ checks: ['noBarcode', 'noAlert'] }), NOW)).toBe(true);
    expect(matchesView(product({ barcode: '' }), view({ checks: ['noBarcode'] }), NOW)).toBe(true);
    expect(matchesView(ok, view({ checks: ['noBarcode'] }), NOW)).toBe(false);
    expect(matchesView(service, view({ checks: ['noAlert'] }), NOW)).toBe(false);
    expect(matchesView(ok, view({ checks: ['noWarranty'] }), NOW)).toBe(true);
    const covered = product({ warranty: { coverage: { kind: 'lifetime' } } });
    expect(matchesView(covered, view({ checks: ['noWarranty'] }), NOW)).toBe(false);
    const twoPrices = product({ priceTiers: [tier(100, 1), tier(200, 1)] });
    expect(matchesView(twoPrices, view({ checks: ['multiPrice'] }), NOW)).toBe(true);
    expect(matchesView(ok, view({ checks: ['multiPrice'] }), NOW)).toBe(false);
  });

  it('keeps a product whose prices overlap the range, and none without a price', () => {
    const ranged = product({ priceTiers: [tier(50_000, 1), tier(150_000, 1)] });
    expect(matchesView(ranged, view({ priceMinCents: 100_000 }), NOW)).toBe(true);
    expect(matchesView(ranged, view({ priceMaxCents: 60_000 }), NOW)).toBe(true);
    expect(matchesView(ranged, view({ priceMinCents: 160_000 }), NOW)).toBe(false);
    expect(matchesView(ranged, view({ priceMaxCents: 40_000 }), NOW)).toBe(false);
    expect(matchesView(out, view({ priceMinCents: 1 }), NOW)).toBe(false);
    expect(matchesView(ranged, view({ priceMinCents: 120_000, priceMaxCents: 100_000 }), NOW)).toBe(
      false
    );
    const lastSold = product({ priceTiers: [], lastDelivery: { sellingPriceCents: 70_000 } });
    expect(matchesView(lastSold, view({ priceMaxCents: 80_000 }), NOW)).toBe(true);
  });

  it('keeps only products added within the chosen days', () => {
    const fresh = product({ createdAt: new Date(NOW - 3 * DAY).toISOString() });
    const old = product({ createdAt: new Date(NOW - 10 * DAY).toISOString() });
    const undated = product({ createdAt: undefined });
    expect(matchesView(fresh, view({ addedWithinDays: 7 }), NOW)).toBe(true);
    expect(matchesView(old, view({ addedWithinDays: 7 }), NOW)).toBe(false);
    expect(matchesView(old, view({ addedWithinDays: 30 }), NOW)).toBe(true);
    expect(matchesView(undated, view({ addedWithinDays: 30 }), NOW)).toBe(false);
  });
});

describe('sortProducts', () => {
  const a = product({ id: 'a', name: 'Apple', stockQuantity: 5, priceTiers: [tier(300, 5)] });
  const b = product({ id: 'b', name: 'Banana', stockQuantity: 1, priceTiers: [tier(100, 1)] });
  const c = product({ id: 'c', name: 'Cherry', stockQuantity: 0, priceTiers: [] });
  const ids = (list: Product[]) => list.map((p) => p.id);

  it('sorts by name and never changes the input', () => {
    const input = [c, a, b];
    expect(ids(sortProducts(input, 'name'))).toEqual(['a', 'b', 'c']);
    expect(ids(input)).toEqual(['c', 'a', 'b']);
  });

  it('sorts by stock with services last', () => {
    expect(ids(sortProducts([service, a, b, c], 'stock'))).toEqual(['c', 'b', 'a', 'svc']);
  });

  it('sorts by price both ways with unpriced items last', () => {
    expect(ids(sortProducts([c, a, b], 'priceAsc'))).toEqual(['b', 'a', 'c']);
    expect(ids(sortProducts([c, b, a], 'priceDesc'))).toEqual(['a', 'b', 'c']);
  });

  it('sorts newest first with undated items last', () => {
    const newer = product({ id: 'n', name: 'Z', createdAt: '2026-12-07T00:00:00Z' });
    const undated = product({ id: 'u', name: 'A', createdAt: undefined });
    expect(ids(sortProducts([undated, a, newer], 'newest'))).toEqual(['n', 'a', 'u']);
  });

  it('breaks ties by name, then id', () => {
    const twin1 = product({ id: 'x2', name: 'Same' });
    const twin2 = product({ id: 'x1', name: 'Same' });
    expect(ids(sortProducts([twin1, twin2], 'updated'))).toEqual(['x1', 'x2']);
  });
});

describe('chips and clearing', () => {
  const names = {
    category: (key: string) => `C:${key}`,
    subcategory: (key: string) => `S:${key}`,
  };

  it('makes one removable pill per dropdown filter', () => {
    const v = view({
      type: 'service',
      categoryKeys: ['a', 'b'],
      subcategoryKeys: ['s'],
      checks: ['noBarcode'],
      priceMinCents: 50_000,
      addedWithinDays: 7,
    });
    const chips = activeFilterChips(v, names);
    expect(chips.map((chip) => chip.label)).toEqual([
      'Services',
      'C:a',
      'C:b',
      'S:s',
      'No barcode',
      'From Rs. 500.00',
      'Added in the last 7 days',
    ]);
    expect(chips.find((chip) => chip.key === 'cat:a')?.remove).toEqual({ categoryKeys: ['b'] });
    expect(chips.find((chip) => chip.key === 'price')?.remove).toEqual({
      priceMinCents: null,
      priceMaxCents: null,
    });
  });

  it('words each price range', () => {
    const label = (min: number | null, max: number | null) =>
      activeFilterChips(view({ priceMinCents: min, priceMaxCents: max }), names)[0].label;
    expect(label(50_000, 200_000)).toBe('Rs. 500.00 – Rs. 2,000.00');
    expect(label(null, 200_000)).toBe('Up to Rs. 2,000.00');
  });

  it('knows when anything narrows the list, and clears it all but sort and layout', () => {
    expect(isFiltering(STARTING_VIEW)).toBe(false);
    expect(isFiltering(view({ sort: 'stock', layout: 'list' }))).toBe(false);
    expect(isFiltering(view({ search: '  ' }))).toBe(false);
    expect(isFiltering(view({ status: 'out' }))).toBe(true);
    expect(clearedFilters(view({ status: 'out', sort: 'stock', layout: 'list' }))).toEqual(
      view({ sort: 'stock', layout: 'list' })
    );
  });
});
