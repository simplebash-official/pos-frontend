import { describe, expect, it } from 'vitest';
import type { Product } from '@/features/inventory/types';
import { planBundleLoad, splitAcrossTiers } from '../planBundleLoad';
import { product, tier } from './productFixture';
import { availableTiers } from '@/features/inventory/lib/priceTiers';

const catalog = (...products: Product[]) => new Map(products.map((p) => [p.key, p]));
const none = new Map<string, Map<number, number>>();
const noChoices = new Map<string, number>();

describe('planBundleLoad', () => {
  it('adds a one-price product straight away', () => {
    const a = product('a', [tier(100, 10)]);
    const plan = planBundleLoad([{ productKey: 'a', quantity: 3 }], catalog(a), none, noChoices);
    expect(plan.lines).toHaveLength(1);
    expect(plan.lines[0]).toMatchObject({ product: a, tier: a.priceTiers[0], quantity: 3 });
    expect(plan.decisions).toEqual([]);
    expect(plan.skipped).toEqual([]);
  });

  it('skips a product that no longer exists', () => {
    const plan = planBundleLoad([{ productKey: 'gone', quantity: 2 }], catalog(), none, noChoices);
    expect(plan.lines).toEqual([]);
    expect(plan.skipped).toEqual([
      { productKey: 'gone', name: null, reason: 'removed', wanted: 2, added: 0 },
    ]);
  });

  it('skips an out-of-stock product instead of adding a red line', () => {
    const a = product('a', []);
    const plan = planBundleLoad([{ productKey: 'a', quantity: 1 }], catalog(a), none, noChoices);
    expect(plan.lines).toEqual([]);
    expect(plan.skipped[0]).toMatchObject({ reason: 'out_of_stock', name: 'Name a' });
  });

  it('adds what exists and says so when stock is short', () => {
    const a = product('a', [tier(100, 2)]);
    const plan = planBundleLoad([{ productKey: 'a', quantity: 5 }], catalog(a), none, noChoices);
    expect(plan.lines[0].quantity).toBe(2);
    expect(plan.skipped[0]).toMatchObject({ reason: 'partly_available', wanted: 5, added: 2 });
  });

  it('counts units already in the sale', () => {
    const a = product('a', [tier(100, 4)]);
    const reserved = new Map([['id_a', new Map([[100, 3]])]]);
    const plan = planBundleLoad(
      [{ productKey: 'a', quantity: 4 }],
      catalog(a),
      reserved,
      noChoices
    );
    expect(plan.lines[0].quantity).toBe(1);
    expect(plan.skipped[0].added).toBe(1);
  });

  it('adds a service item at its single price with no stock check', () => {
    const s = product('s', [tier(500, 0)], { isService: true, servicePriceCents: 500 });
    const plan = planBundleLoad([{ productKey: 's', quantity: 7 }], catalog(s), none, noChoices);
    expect(plan.lines).toEqual([{ product: s, tier: s.priceTiers[0], quantity: 7 }]);
    expect(plan.skipped).toEqual([]);
  });

  it('asks for a choice when a product has several prices, and fills the chosen price first', () => {
    const a = product('a', [tier(100, 2, '2026-01-01'), tier(120, 5, '2026-02-01')]);
    const items = [{ productKey: 'a', quantity: 4 }];
    const asked = planBundleLoad(items, catalog(a), none, noChoices);
    expect(asked.lines).toEqual([]);
    expect(asked.decisions).toHaveLength(1);
    expect(asked.decisions[0].quantity).toBe(4);

    const picked = planBundleLoad(items, catalog(a), none, new Map([['a', 120]]));
    expect(picked.decisions).toEqual([]);
    expect(picked.lines.map((l) => [l.tier.sellingPriceCents, l.quantity])).toEqual([[120, 4]]);
  });

  it('spills over to the oldest stock when the chosen price runs out', () => {
    const a = product('a', [
      tier(100, 1, '2026-01-01'),
      tier(110, 1, '2026-02-01'),
      tier(120, 2, '2026-03-01'),
    ]);
    const plan = planBundleLoad(
      [{ productKey: 'a', quantity: 3 }],
      catalog(a),
      none,
      new Map([['a', 120]])
    );
    expect(plan.lines.map((l) => [l.tier.sellingPriceCents, l.quantity])).toEqual([
      [120, 2],
      [100, 1],
    ]);
  });

  it('does not ask when only one price still has room', () => {
    const a = product('a', [tier(100, 2), tier(120, 3)]);
    const reserved = new Map([['id_a', new Map([[100, 2]])]]);
    const plan = planBundleLoad(
      [{ productKey: 'a', quantity: 1 }],
      catalog(a),
      reserved,
      noChoices
    );
    expect(plan.decisions).toEqual([]);
    expect(plan.lines[0].tier.sellingPriceCents).toBe(120);
  });
});

describe('splitAcrossTiers', () => {
  it('never takes more than the prices hold together', () => {
    const tiers = availableTiers([tier(100, 1), tier(120, 1)], new Map());
    const split = splitAcrossTiers(tiers, 5, 100);
    expect(split.reduce((sum, part) => sum + part.quantity, 0)).toBe(2);
  });
});
