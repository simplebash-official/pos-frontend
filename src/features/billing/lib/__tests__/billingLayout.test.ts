import { describe, expect, it } from 'vitest';
import authReducer, { setUser, setUserPreferences } from '@/store/slices/authSlice';
import { BILLING_LAYOUTS } from '../billingLayout';

describe('billing layouts', () => {
  it('offers exactly Classic and Counter', () => {
    expect(BILLING_LAYOUTS).toEqual(['classic', 'counter']);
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
