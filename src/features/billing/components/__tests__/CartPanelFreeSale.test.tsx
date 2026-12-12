import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MantineProvider } from '@mantine/core';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureStore } from '@reduxjs/toolkit';
import cartReducer, { addItem } from '@/store/slices/cartSlice';
import settingsReducer from '@/store/slices/settingsSlice';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { CartPanel } from '../CartPanel';

vi.mock('@/shared/hooks/useResponsive', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/hooks/useResponsive')>()),
  useIsMobile: () => true,
}));

const render = (unitPriceCents: number) => {
  const store = configureStore({
    reducer: {
      cart: cartReducer,
      settings: settingsReducer,
      auth: () => ({
        user: { id: 'u1', name: 'T', username: 't', role: 'manager', permissions: [] },
        permissions: [],
      }),
    },
  });
  store.dispatch(
    addItem({
      id: 'line-1',
      productId: 'p1',
      productKey: 'prod_1',
      name: 'Galaxy A15',
      unitPriceCents,
      quantity: 1,
      discount: null,
      sourceType: 'retail',
    })
  );
  return renderToString(
    <Provider store={store}>
      <QueryClientProvider client={new QueryClient()}>
        <MantineProvider>
          <LayoutTierProvider>
            <CartPanel onOpenCustomerPicker={() => undefined} onRequestPayment={() => undefined} />
          </LayoutTierProvider>
        </MantineProvider>
      </QueryClientProvider>
    </Provider>
  );
};

describe('CartPanel phone button to payment', () => {
  it('asks to charge the total', () => {
    expect(render(65000)).toContain('Charge Rs. 650.00');
  });

  it('only continues when the sale is free', () => {
    const html = render(0);
    expect(html).toContain('Continue');
    expect(html).not.toContain('Charge Free');
  });
});
