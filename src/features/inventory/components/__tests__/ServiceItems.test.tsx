/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { ProductFormModal } from '../ProductFormModal';
import { ProductPickerModal } from '../ProductPickerModal';
import type { Product } from '../../types';

installDrawerTestEnv();

const service = {
  id: 'p1',
  key: 'prod_1',
  name: 'Photocopy A4',
  sku: 'SER-COP-0001',
  categoryKey: 'cat_1',
  category: 'Services',
  subcategoryKey: 'sub_1',
  subcategory: 'Copies',
  lastDelivery: null,
  priceTiers: [{ sellingPriceCents: 1000, quantity: 0, minUnitCostCents: 0, maxUnitCostCents: 0 }],
  stockQuantity: 0,
  minStockThreshold: null,
  isSerialized: false,
  isService: true,
  servicePriceCents: 1000,
  warranty: { coverage: { kind: 'none' } },
} as unknown as Product;

vi.mock('../../hooks/useCategories', () => ({
  useCategories: () => ({ data: [] }),
  useValidCategories: () => ({
    data: [{ key: 'cat_1', name: 'Services', subcategories: [{ key: 'sub_1', name: 'Copies' }] }],
  }),
  useCategoryLookup: () => ({ getCategory: () => undefined }),
  useCategoryIcons: () => null,
}));
vi.mock('../../hooks/useProducts', () => ({
  useAllProducts: () => ({
    data: [service, { ...service, id: 'p2', key: 'prod_2', name: 'A4 Paper', isService: false }],
    isLoading: false,
  }),
}));
vi.mock('@/features/suppliers/hooks/useSuppliers', () => ({
  useAllSuppliers: () => ({ data: [] }),
}));
vi.mock('@/shared/components/calculator', () => ({
  useGlobalCalculator: () => ({ openCalculator: () => undefined }),
}));

if (!('fonts' in document)) {
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { addEventListener: () => undefined, removeEventListener: () => undefined },
  });
}

describe('service items', () => {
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

  const render = async (element: React.ReactNode) => {
    await act(async () => {
      root.render(<TestHarness role="admin">{element}</TestHarness>);
    });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  };

  it('edits only the name, category, barcode and price, and cannot change the type', async () => {
    const onSubmit = vi.fn<(values: unknown) => Promise<void>>().mockResolvedValue(undefined);
    await render(
      <ProductFormModal
        opened
        onClose={() => undefined}
        onSubmit={onSubmit}
        productToEdit={service}
      />
    );
    const text = document.body.textContent ?? '';
    expect(text).toContain('Selling Price (Rs.)');
    expect(text).not.toContain('Low-Stock Alert');
    expect(document.body.querySelector<HTMLInputElement>('input[role="switch"]')?.disabled).toBe(
      true
    );

    await act(async () => {
      document.body
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(onSubmit.mock.calls[0][0]).toEqual({
      name: 'Photocopy A4',
      categoryKey: 'cat_1',
      subcategoryKey: 'sub_1',
      servicePriceCents: 1000,
    });
  });

  it('is not offered where stock is bought', async () => {
    await render(
      <ProductPickerModal opened onClose={() => undefined} onSelect={() => undefined} />
    );
    expect(document.body.textContent).toContain('A4 Paper');
    expect(document.body.textContent).not.toContain('Photocopy A4');
  });
});
