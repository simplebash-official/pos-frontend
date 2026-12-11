import { describe, expect, it } from 'vitest';
import authReducer, { setUser, setUserPreferences } from '@/store/slices/authSlice';
import { BILLING_LAYOUTS, layoutForTier } from '../billingLayout';

describe('which billing layout shows', () => {
  it('offers exactly Classic and Counter', () => {
    expect(BILLING_LAYOUTS).toEqual(['classic', 'counter']);
  });

  it('asks on a computer until a layout is picked', () => {
    expect(layoutForTier('desktop', undefined)).toBe('choose');
  });

  it('uses the picked layout on a computer', () => {
    expect(layoutForTier('desktop', 'counter')).toBe('counter');
    expect(layoutForTier('desktop', 'classic')).toBe('classic');
  });

  it('always uses Classic on a tablet or phone, picked or not', () => {
    for (const tier of ['tablet', 'mobile'] as const) {
      expect(layoutForTier(tier, undefined)).toBe('classic');
      expect(layoutForTier(tier, 'counter')).toBe('classic');
    }
  });

  it('keeps the catalog sort when the layout is saved beside it', () => {
    let state = authReducer(
      undefined,
      setUser({ id: 'u1', name: 'A', username: 'a', role: 'staff' })
    );
    state = authReducer(state, setUserPreferences({ billingCatalogSort: 'price_desc' }));
    state = authReducer(state, setUserPreferences({ billingLayout: 'counter' }));
    expect(state.user?.preferences).toEqual({
      billingCatalogSort: 'price_desc',
      billingLayout: 'counter',
    });
  });
});
