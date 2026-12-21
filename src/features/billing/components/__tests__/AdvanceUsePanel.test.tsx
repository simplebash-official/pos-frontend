// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MantineProvider } from '@mantine/core';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { PERMISSIONS } from '@/constants/permissions';
import type { Advance } from '@/features/advances';
import cartReducer, { addItem, selectAppliedAdvances } from '@/store/slices/cartSlice';
import { AdvanceUsePanel } from '../AdvanceUsePanel';

const advance = (key: string, remainingCents: number): Advance =>
  ({
    key,
    advanceNumber: `ADV-${key}`,
    customerKey: 'cus_1',
    amountCents: remainingCents,
    remainingCents,
    paymentMethod: 'cash',
    receivedAt: '2026-12-10T09:30:00Z',
    status: 'held',
  }) as unknown as Advance;

const makeStore = (permissions: string[]) =>
  configureStore({
    reducer: {
      auth: () => ({ user: { id: 'u1', name: 'T', username: 't', role: 'manager', permissions } }),
      cart: cartReducer,
    },
  });

let advances: Advance[] = [];
vi.mock('@/features/advances', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/advances')>()),
  useCustomerAdvances: () => ({ data: { advances, total: advances.length } }),
}));

beforeAll(() => installDrawerTestEnv());

let root: Root | null = null;
let store = makeStore([]);
afterEach(() => {
  act(() => root?.unmount());
  root = null;
});

const mount = (
  customerKey: string | null,
  totalCents: number,
  permissions: string[],
  ticket?: string
) => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  store = makeStore(permissions);
  if (ticket !== undefined) {
    store.dispatch(
      addItem({
        id: 'repair-1',
        name: 'Repair',
        price: 8000,
        quantity: 1,
        sourceType: 'repair',
        sourceTicketNumber: ticket,
      } as unknown as Parameters<typeof addItem>[0])
    );
  }
  act(() => {
    root?.render(
      <Provider store={store}>
        <QueryClientProvider client={new QueryClient()}>
          <MantineProvider>
            <LayoutTierProvider>
              <UiScaleProvider>
                <AdvanceUsePanel customerKey={customerKey} totalCents={totalCents} />
              </UiScaleProvider>
            </LayoutTierProvider>
          </MantineProvider>
        </QueryClientProvider>
      </Provider>
    );
  });
  return host;
};

describe('AdvanceUsePanel', () => {
  it('shows nothing without advances:view', () => {
    advances = [advance('a1', 5000)];
    const host = mount('cus_1', 8000, []);
    expect(host.querySelector('[data-testid="advance-use-panel"]')).toBeNull();
  });

  it('shows nothing for a walk-in', () => {
    advances = [advance('a1', 5000)];
    const host = mount(null, 8000, [PERMISSIONS.ADVANCES_VIEW]);
    expect(host.querySelector('[data-testid="advance-use-panel"]')).toBeNull();
  });

  it('uses the most the advance holds and leaves the rest due', () => {
    advances = [advance('a1', 5000)];
    const host = mount('cus_1', 8000, [PERMISSIONS.ADVANCES_VIEW]);
    const button = host.querySelector<HTMLButtonElement>('[data-log-id="billing.use-advance"]');
    act(() => button?.click());
    expect(store.getState().cart.appliedAdvances).toEqual([
      { advanceKey: 'a1', amountCents: 5000 },
    ]);
    expect(selectAppliedAdvances(store.getState())).toHaveLength(1);
  });

  it('caps an advance at what the bill still asks for', () => {
    advances = [advance('a1', 9000)];
    const host = mount('cus_1', 3000, [PERMISSIONS.ADVANCES_VIEW]);
    const button = host.querySelector<HTMLButtonElement>('[data-log-id="billing.use-advance"]');
    act(() => button?.click());
    expect(store.getState().cart.appliedAdvances).toEqual([
      { advanceKey: 'a1', amountCents: 3000 },
    ]);
  });

  it('lists the advance of the job being billed first', () => {
    const forJob = {
      ...advance('a2', 1000),
      job: { kind: 'repair', key: 'rep_1', ticketNumber: 'REP-000002' },
    } as Advance;
    advances = [advance('a1', 5000), forJob];
    const host = mount('cus_1', 8000, [PERMISSIONS.ADVANCES_VIEW], 'REP-000002');
    const text = host.textContent;
    expect(text.indexOf('ADV-a2')).toBeGreaterThan(-1);
    expect(text.indexOf('ADV-a2')).toBeLessThan(text.indexOf('ADV-a1'));
  });
});
