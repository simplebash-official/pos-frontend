// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import cartReducer, { type CartItem } from '@/store/slices/cartSlice';
import { LineChargeCost } from '../LineChargeCost';

vi.mock('@/shared/hooks/useResponsive', () => ({ useIsMobile: () => false }));
vi.mock('@/shared/hooks/usePermissions', () => ({ useHasPermission: () => true }));

const charge: CartItem = {
  id: 'c1',
  productId: 'charge-c1',
  name: 'Mouse pad',
  unitPriceCents: 50000,
  quantity: 1,
  discount: null,
  sourceType: 'charge',
};

describe('LineChargeCost', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (item: CartItem, locked = false) => {
    const store = configureStore({ reducer: { cart: cartReducer } });
    await act(async () => {
      root.render(
        <Provider store={store}>
          <MantineProvider env="test">
            <LineChargeCost item={item} locked={locked} />
          </MantineProvider>
        </Provider>
      );
    });
  };

  it('asks for a cost when the charge has none', async () => {
    await render(charge);
    expect(document.body.textContent).toContain('Add cost price');
  });

  it('shows the cost and how it was paid', async () => {
    await render({ ...charge, chargeCost: { unitCostCents: 30000, paidFrom: 'drawer' } });
    expect(document.body.textContent).toContain('Cash drawer');
    expect(document.body.textContent).toContain('Edit cost');
  });

  it('offers no editing once the sale is completed', async () => {
    await render({ ...charge, chargeCost: { unitCostCents: 30000, paidFrom: 'drawer' } }, true);
    expect(document.body.textContent).toContain('Cash drawer');
    expect(document.body.textContent).not.toContain('Edit cost');
  });

  it('draws nothing on a line that is not a charge', async () => {
    await render({ ...charge, sourceType: 'retail' });
    expect(document.body.textContent).not.toContain('Add cost price');
  });
});
