/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { PERMISSIONS } from '@/constants/permissions';
import { ROUTES } from '@/constants/routes';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { InventorySectionTabs } from '../InventorySectionTabs';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}
if (typeof (globalThis as { ResizeObserver?: unknown }).ResizeObserver === 'undefined') {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  (globalThis as { ResizeObserver?: unknown }).ResizeObserver = ResizeObserverStub;
}

const Where = () => <div data-testid="where">{useLocation().pathname}</div>;

describe('InventorySectionTabs', () => {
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

  const render = async (permissions: string[], active: 'items' | 'bundles') => {
    const store = configureStore({
      reducer: {
        auth: () => ({
          user: { id: 'u', name: 'T', username: 't', role: 'manager', permissions },
          permissions,
        }),
      },
    });
    await act(async () => {
      root.render(
        <Provider store={store}>
          <MantineProvider>
            <LayoutTierProvider>
              <MemoryRouter initialEntries={[ROUTES.INVENTORY]}>
                <InventorySectionTabs active={active} />
                <Where />
              </MemoryRouter>
            </LayoutTierProvider>
          </MantineProvider>
        </Provider>
      );
    });
  };
  const tab = (name: string) =>
    Array.from(container.querySelectorAll('.filter-tab')).find(
      (x) => x.textContent === name
    ) as HTMLElement;

  it('is hidden for people who may only load bundles', async () => {
    await render([PERMISSIONS.BUNDLES_USE], 'items');
    expect(container.querySelector('[aria-label="Items and bundles"]')).toBeNull();
  });

  it('marks the open section and moves between them', async () => {
    await render([PERMISSIONS.BUNDLES_MANAGE], 'items');
    expect(tab('Items').getAttribute('aria-pressed')).toBe('true');
    expect(tab('Bundles').getAttribute('aria-pressed')).toBe('false');
    await act(async () => tab('Bundles').click());
    expect(container.querySelector('[data-testid="where"]')?.textContent).toBe(
      ROUTES.INVENTORY_BUNDLES
    );
  });

  it('goes back to the items list from the bundles tab', async () => {
    await render([PERMISSIONS.BUNDLES_MANAGE], 'bundles');
    expect(tab('Bundles').getAttribute('aria-pressed')).toBe('true');
    await act(async () => tab('Items').click());
    expect(container.querySelector('[data-testid="where"]')?.textContent).toBe(ROUTES.INVENTORY);
  });
});
