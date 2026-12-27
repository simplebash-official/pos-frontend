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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { MotionGlobalConfig } from 'framer-motion';
import { PERMISSIONS } from '@/constants/permissions';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { formatMoney } from '@/shared/lib/money';
import cartReducer, { addItem, clearCart } from '@/store/slices/cartSlice';
import { product, tier } from '../../lib/__tests__/productFixture';
import type { Bundle } from '../../types';
import { BundleFormModal } from '../BundleFormModal';
import { BundlesPage } from '../BundlesPage';
import { BundlePickerModal } from '../BundlePickerModal';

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
              <UiScaleProvider>
                <QueryClientProvider client={new QueryClient()}>
                  <MemoryRouter>{ui}</MemoryRouter>
                </QueryClientProvider>
              </UiScaleProvider>
            </LayoutTierProvider>
          </MantineProvider>
        </Provider>
      );
    });
    return store;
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

  const openRow = async () =>
    act(async () => (document.body.querySelector('tbody tr') as HTMLElement).click());
  const panel = () => document.body.querySelector('.rich-drawer') as HTMLElement | null;

  it('has no edit or delete buttons on the rows, only a way to open the bundle', async () => {
    await render(<BundlesPage />);
    expect(container.querySelector('button[aria-label^="Edit this bundle"]')).toBeNull();
    expect(container.querySelector('button[aria-label^="Delete this bundle"]')).toBeNull();
    expect(panel()).toBeNull();
    expect(container.querySelector('tbody tr svg.tabler-icon-chevron-right')).not.toBeNull();
  });

  it('opens a side panel with the items of the clicked bundle', async () => {
    hooks.bundles = [withGone];
    await render(<BundlesPage />);
    await openRow();
    await vi.waitFor(() => expect(panel()).not.toBeNull());
    const text = panel()?.textContent ?? '';
    expect(text).toContain('Starter pack');
    expect(text).toContain('Name a');
    expect(text).toContain('× 2');
    expect(text).toContain('No longer available');
    expect(text).toContain('× 1');
  });

  it('opens the panel from the keyboard', async () => {
    await render(<BundlesPage />);
    const row = document.body.querySelector('tbody tr') as HTMLElement;
    await act(async () => {
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    await vi.waitFor(() => expect(panel()).not.toBeNull());
  });

  it('edits the bundle from the panel', async () => {
    await render(<BundlesPage />);
    await openRow();
    await vi.waitFor(() => expect(button('Edit Bundle')).toBeDefined());
    await act(async () => button('Edit Bundle').click());
    await vi.waitFor(() => expect(document.body.textContent).toContain('Edit: Starter pack'));
  });

  it('asks before deleting from the panel, then deletes the loaded version', async () => {
    await render(<BundlesPage />);
    await openRow();
    await vi.waitFor(() => expect(button('Delete')).toBeDefined());
    await act(async () => button('Delete').click());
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

  const SAVE = 'Save this bill as a bundle';
  const NOTHING = 'Nothing on this bill can go in a bundle.';

  const picker = (permissions: string[], onClose: () => void = () => undefined) =>
    render(<BundlePickerModal opened onClose={onClose} />, permissions);

  const manager = [PERMISSIONS.BUNDLES_USE, PERMISSIONS.BUNDLES_MANAGE];

  it('offers saving the bill only to people who can manage bundles', async () => {
    await picker([PERMISSIONS.BUNDLES_USE]);
    expect(document.body.textContent).toContain('Starter pack');
    expect(button(SAVE)).toBeUndefined();
    await picker(manager);
    expect(button(SAVE).disabled).toBe(false);
    expect(button(SAVE).textContent).toContain('1 items');
  });

  it('shows what a bundle would cost before it is picked', async () => {
    await picker(manager);
    // 2 × 100 cents; the cart already holds 2 of the 5 in stock.
    expect(document.body.textContent).toContain(formatMoney(200));
  });

  it('swaps to the review for a bundle with a missing item, and Cancel goes back', async () => {
    hooks.bundles = [withGone];
    await picker(manager);
    await act(async () => button('Starter pack').click());
    await act(async () => {
      await vi.waitFor(() => expect(document.body.textContent).toContain('Ready to add'));
    });
    await act(async () => button('Cancel').click());
    await act(async () => {
      await vi.waitFor(() => expect(button(SAVE)).toBeDefined());
    });
  });

  it('cannot save a bill with nothing that can go in a bundle', async () => {
    const store = await picker(manager);
    await act(async () => {
      store.dispatch(clearCart());
    });
    expect(button(SAVE).disabled).toBe(true);
    expect(document.body.textContent).toContain(NOTHING);
  });

  it('swaps the list for the new-bundle form, and Cancel goes back', async () => {
    const onClose = vi.fn();
    await picker(manager, onClose);
    await act(async () => button(SAVE).click());
    expect(document.body.textContent).toContain('New bundle');
    expect(document.body.textContent).toContain('Name a');
    expect(document.body.textContent).not.toContain('Starter pack');
    await act(async () => button('Cancel').click());
    expect(document.body.textContent).toContain('Starter pack');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('saves the bill as a bundle and closes', async () => {
    hooks.create.mockResolvedValue(starter);
    const onClose = vi.fn();
    await picker(manager, onClose);
    await act(async () => button(SAVE).click());
    const name = document.body.querySelector(
      'input[placeholder="For example: New shop starter pack"]'
    ) as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(name, 'Kit');
      name.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => button('Create Bundle').click());
    expect(hooks.create).toHaveBeenCalledWith({
      name: 'Kit',
      items: [{ productKey: 'a', quantity: 2 }],
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes the window only after it has animated away', async () => {
    const onClose = vi.fn();
    await picker(manager, onClose);
    await act(async () =>
      (document.body.querySelector('button[aria-label="Close"]') as HTMLElement).click()
    );
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => {
      await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });
  });
});
