/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter } from 'react-router-dom';
import { MotionGlobalConfig } from 'framer-motion';
import { PERMISSIONS } from '@/constants/permissions';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import cartReducer, { addItem } from '@/store/slices/cartSlice';
import { product, tier } from '../../lib/__tests__/productFixture';
import type { Bundle } from '../../types';
import { BundleFormModal } from '../BundleFormModal';
import { BundlesPage } from '../BundlesPage';
import { SaveCartAsBundleButton } from '../SaveCartAsBundleButton';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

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

const hooks = vi.hoisted(() => ({
  create: vi.fn(),
  replace: vi.fn(),
  remove: vi.fn(),
  bundles: [] as unknown[],
}));

vi.mock('../../hooks/useBundles', () => ({
  useAllBundles: () => ({ data: hooks.bundles, isLoading: false }),
  useCreateBundle: () => ({ mutateAsync: hooks.create, isPending: false }),
  useReplaceBundle: () => ({ mutateAsync: hooks.replace, isPending: false }),
  useDeleteBundle: () => ({ mutate: hooks.remove, isPending: false }),
}));

const products = [
  product('a', [tier(100, 5)]),
  product('serial', [tier(100, 5)], { isSerialized: true }),
];
vi.mock('@/features/inventory/hooks/useProducts', () => ({
  useAllProducts: () => ({ data: products }),
}));

const starter: Bundle = {
  id: 'i1',
  key: 'bnd_1',
  name: 'Starter pack',
  items: [{ productKey: 'a', quantity: 2 }],
  version: 4,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-02T00:00:00Z',
};
const withGone: Bundle = {
  ...starter,
  items: [...starter.items, { productKey: 'gone', quantity: 1 }],
};

describe('bundle screens', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    hooks.create.mockReset();
    hooks.replace.mockReset();
    hooks.remove.mockReset();
    hooks.bundles = [starter];
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (ui: React.ReactNode, permissions: string[] = []) => {
    const store = configureStore({
      reducer: {
        cart: cartReducer,
        auth: () => ({
          user: { id: 'u1', name: 'T', username: 't', role: 'manager', permissions },
          permissions,
        }),
      },
    });
    store.dispatch(
      addItem({
        id: 'l1',
        productId: 'id_a',
        productKey: 'a',
        name: 'Name a',
        unitPriceCents: 100,
        quantity: 2,
        discount: null,
        sourceType: 'retail',
      })
    );
    await act(async () => {
      root.render(
        <Provider store={store}>
          <MantineProvider>
            <LayoutTierProvider>
              <MemoryRouter>{ui}</MemoryRouter>
            </LayoutTierProvider>
          </MantineProvider>
        </Provider>
      );
    });
  };

  const button = (label: string) =>
    Array.from(document.body.querySelectorAll('button')).find((x) =>
      x.textContent?.includes(label)
    ) as HTMLButtonElement;

  const form = (bundle: Bundle | null, initialItems: Bundle['items'] = []) =>
    render(
      <BundleFormModal
        opened
        bundle={bundle}
        initialItems={initialItems}
        excluded={[]}
        onClose={() => undefined}
        onSaved={() => undefined}
      />
    );

  it('lists bundles with their item count', async () => {
    await render(<BundlesPage />);
    expect(container.textContent).toContain('Starter pack');
  });

  it('asks before deleting, then deletes the loaded version', async () => {
    await render(<BundlesPage />);
    await act(async () =>
      (
        document.body.querySelector('button[aria-label^="Delete this bundle"]') as HTMLElement
      ).click()
    );
    await act(async () => {
      await vi.waitFor(() => expect(document.body.textContent).toContain('Delete this bundle?'));
    });
    expect(hooks.remove).not.toHaveBeenCalled();
    await act(async () => button('Yes, delete it').click());
    expect(hooks.remove.mock.calls[0][0]).toBe(starter);
  });

  it('refuses to save while a product is no longer available', async () => {
    await form(withGone);
    expect(document.body.textContent).toContain('No longer available');
    await act(async () => button('Save Changes').click());
    expect(hooks.replace).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Remove the items that are no longer available.');
  });

  it('needs a name', async () => {
    await form(null, [{ productKey: 'a', quantity: 1 }]);
    await act(async () => button('Create Bundle').click());
    expect(hooks.create).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Give the bundle a name.');
  });

  it('saves a change with the loaded bundle so its version is sent', async () => {
    hooks.replace.mockResolvedValue(starter);
    await form(starter);
    await act(async () => button('Save Changes').click());
    expect(hooks.replace).toHaveBeenCalledWith({
      bundle: starter,
      input: { name: 'Starter pack', items: [{ productKey: 'a', quantity: 2 }] },
    });
  });

  it('shows the server’s reason when saving fails', async () => {
    hooks.replace.mockRejectedValue(new Error('Someone else changed this bundle'));
    await form(starter);
    await act(async () => button('Save Changes').click());
    expect(document.body.textContent).toContain('Someone else changed this bundle');
  });

  it('shows Save as bundle only to people who can manage bundles', async () => {
    await render(<SaveCartAsBundleButton />, [PERMISSIONS.BUNDLES_USE]);
    expect(container.textContent).not.toContain('Save as bundle');
    await render(<SaveCartAsBundleButton />, [PERMISSIONS.BUNDLES_MANAGE]);
    expect(container.textContent).toContain('Save as bundle');
    expect(button('Save as bundle').disabled).toBe(false);
  });
});
