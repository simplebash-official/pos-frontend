/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { DataTable, type Column } from '../DataTable';

installDrawerTestEnv();

interface Row {
  id: string;
  name: string;
  due: string | null;
}
const ROWS: Row[] = [
  { id: '1', name: 'bandu', due: null },
  { id: '2', name: 'Chari', due: '2026-01-05' },
  { id: '3', name: 'Amal', due: '2026-02-10' },
];
const COLUMNS: Column<Row>[] = [
  { key: 'name', header: 'Name', align: 'left', width: 100, sortable: true, render: (r) => r.name },
  { key: 'due', header: 'Due', align: 'right', width: 100, sortable: true, render: (r) => r.due },
  { key: 'id', header: 'Id', align: 'left', width: 100, render: (r) => r.id },
];

describe('DataTable sorting', () => {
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

  const render = (virtualized: boolean, onSortChange?: () => void) =>
    act(() =>
      root.render(
        <MantineProvider>
          <LayoutTierProvider>
            <UiScaleProvider>
              <DataTable
                data={ROWS}
                columns={COLUMNS}
                keyExtractor={(row) => row.id}
                virtualized={virtualized}
                onSortChange={onSortChange}
              />
            </UiScaleProvider>
          </LayoutTierProvider>
        </MantineProvider>
      )
    );
  const names = () =>
    [...container.querySelectorAll('tbody tr')].map((tr) => tr.children[1].textContent);
  const button = (text: string) =>
    [...container.querySelectorAll<HTMLElement>('.data-table-sort-button')].find(
      (candidate) => candidate.textContent === text
    );

  it('sorts its own rows on click: up, down, then as they came', () => {
    render(false);
    act(() => button('Name')?.click());
    expect(names()).toEqual(['Amal', 'bandu', 'Chari']);
    act(() => button('Name')?.click());
    expect(names()).toEqual(['Chari', 'bandu', 'Amal']);
    act(() => button('Name')?.click());
    expect(names()).toEqual(['bandu', 'Chari', 'Amal']);
  });

  it('keeps rows without a value last in both directions', () => {
    render(false);
    act(() => button('Due')?.click());
    expect(names()).toEqual(['Chari', 'Amal', 'bandu']);
    act(() => button('Due')?.click());
    expect(names()).toEqual(['Amal', 'Chari', 'bandu']);
  });

  it.each([false, true])('has the same headers when virtualized is %s', (virtualized) => {
    const onSortChange = vi.fn();
    render(virtualized, onSortChange);
    expect(button('Id')).toBeUndefined();
    act(() => button('Name')?.click());
    expect(onSortChange).toHaveBeenCalledExactlyOnceWith('name', 'asc');
    const sorted = container.querySelector('[aria-sort="ascending"]');
    expect(sorted?.textContent).toBe('Name');
    expect(sorted?.getAttribute('role')).toBe(virtualized ? 'columnheader' : null);
  });
});
