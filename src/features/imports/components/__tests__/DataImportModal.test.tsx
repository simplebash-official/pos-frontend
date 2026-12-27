/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { inventoryImportConfig } from '@/features/inventory/config/inventoryImportConfig';
import type { ParsedFileResult } from '../../types';
import { DataImportModal } from '../DataImportModal';

installDrawerTestEnv();

let isAdmin = false;
vi.mock('@/shared/hooks/usePermissions', () => ({ useIsAdmin: () => isAdmin }));

const createCategory = vi.fn();
vi.mock('@/features/inventory/api/categoriesApi', () => ({
  createCategory: (input: unknown) => createCategory(input),
  updateCategory: vi.fn(),
}));
vi.mock('@/features/inventory/hooks/useCategories', () => ({
  useCategories: () => ({ data: [] }),
}));

const processImport = vi.fn();
vi.mock('../../hooks/useImportBatches', () => ({
  useProcessImport: () => ({ mutate: processImport, isPending: false, isError: false }),
}));

const parsed: ParsedFileResult = {
  fileName: 'items.csv',
  fileType: 'csv',
  fileSizeBytes: 10,
  totalRows: 1,
  validRowCount: 1,
  invalidRowCount: 0,
  detectedHeaders: ['Product Name'],
  rows: [
    {
      _rowNumber: 1,
      _isValid: true,
      _errors: {},
      _raw: {},
      data: { name: 'Case', category: 'Covers', subcategory: 'Clear', sellingPrice: 500 },
    },
  ],
};
vi.mock('../../lib/fileParser', () => ({ parseSpreadsheetFile: () => Promise.resolve(parsed) }));

describe('DataImportModal: new categories in the file', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    createCategory.mockReset();
    processImport.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const openWithFile = async () => {
    await act(async () => {
      root.render(
        <QueryClientProvider client={new QueryClient()}>
          <MantineProvider env="test">
            <LayoutTierProvider>
              <DataImportModal opened onClose={vi.fn()} config={inventoryImportConfig} />
            </LayoutTierProvider>
          </MantineProvider>
        </QueryClientProvider>
      );
    });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('no file input');
    Object.defineProperty(input, 'files', { value: [new File(['x'], 'items.csv')] });
    await act(async () => {
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
  };

  const confirm = async () => {
    const buttons = [...document.querySelectorAll('button')];
    const button = buttons.filter((b) => /^Import /.test(b.textContent ?? '')).at(-1);
    if (!button) throw new Error(buttons.map((b) => b.textContent).join(' | '));
    await act(async () => button.click());
  };

  it('are created by an admin import', async () => {
    isAdmin = true;
    await openWithFile();
    expect(document.body.textContent).toContain('Category Styling');
    await confirm();
    expect(createCategory).toHaveBeenCalledWith(expect.objectContaining({ name: 'Covers' }));
    expect(processImport.mock.calls[0]?.[0]).toMatchObject({
      options: { autoGenerateBarcodes: true, autoCreateCategories: true },
    });
  });

  it('are named, and left to an admin, for anyone else', async () => {
    isAdmin = false;
    await openWithFile();
    expect(document.body.textContent).toContain('until an admin adds them: Covers');
    expect(document.body.textContent).not.toContain('Category Styling');
    expect(document.body.textContent).not.toContain('Automatically create missing categories');
    await confirm();
    expect(createCategory).not.toHaveBeenCalled();
    expect(processImport.mock.calls[0]?.[0].options).toEqual({ autoGenerateBarcodes: true });
  });
});
