/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import * as lookupsApi from '@/features/billing/api/cashLookupsApi';
import type { CashCategory } from '@/features/billing/types';
import * as expensesApi from '../../api/expensesApi';
import { ExpenseFormModal } from '../ExpenseFormModal';

installDrawerTestEnv();
// jsdom has no layout, and the search list scrolls its highlighted row into view.
Element.prototype.scrollIntoView = () => undefined;

vi.mock('@/features/billing/api/cashLookupsApi', () => ({
  listCashCategories: vi.fn(),
  listCashCategoryKinds: vi.fn(),
  listPayees: vi.fn(),
  findSimilarCashCategories: vi.fn(),
  createCashCategory: vi.fn(),
}));
vi.mock('../../api/expensesApi', () => ({ createExpense: vi.fn() }));

const api = {
  categories: vi.mocked(lookupsApi.listCashCategories),
  kinds: vi.mocked(lookupsApi.listCashCategoryKinds),
  payees: vi.mocked(lookupsApi.listPayees),
  similar: vi.mocked(lookupsApi.findSimilarCashCategories),
  create: vi.mocked(lookupsApi.createCashCategory),
  expense: vi.mocked(expensesApi.createExpense),
};

const category = (key: string, name: string, extra: Partial<CashCategory>): CashCategory => ({
  id: key,
  key,
  movementType: 'petty_expense',
  name,
  reportGroup: 'operating_expense',
  isSystem: false,
  reviewStatus: 'approved',
  pinned: false,
  sortOrder: 0,
  active: true,
  requiresReceipt: false,
  usageCount: 0,
  version: 1,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
  ...extra,
});

const TEA = category('cc_tea', 'Tea', {});
const INK = category('cc_ink', 'Printing ink', {});

describe('adding a category from Add Expense', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.values(api).forEach((mock) => mock.mockReset());
    api.categories.mockResolvedValue([TEA]);
    api.payees.mockResolvedValue([]);
    api.similar.mockResolvedValue([]);
    api.kinds.mockResolvedValue([
      { movementType: 'petty_expense', reportGroup: 'operating_expense', forExpenses: true },
      { movementType: 'supplier_payment', reportGroup: 'purchases', forExpenses: true },
      { movementType: 'add_cash', reportGroup: 'transfer', forExpenses: false },
    ]);
    api.create.mockImplementation(async () => {
      api.categories.mockResolvedValue([TEA, INK]);
      return INK;
    });
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (permissions: string[]) => {
    await act(async () => {
      root.render(
        <TestHarness role="manager" permissions={permissions}>
          <ExpenseFormModal opened onClose={() => undefined} />
        </TestHarness>
      );
    });
  };
  const text = () => document.body.textContent ?? '';
  const field = (label: string) => {
    const found = [...document.querySelectorAll('label')].find((l) =>
      l.textContent?.startsWith(label)
    );
    return document.getElementById(found?.htmlFor ?? '') as HTMLInputElement;
  };
  const type = async (input: HTMLInputElement, value: string) => {
    await act(async () => {
      input.focus();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  const click = async (element: Element | null | undefined) => {
    expect(element).toBeTruthy();
    await act(async () => (element as HTMLElement).click());
  };
  const button = (label: string) =>
    [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
  const kind = (label: string) => document.querySelector(`[role="radio"][aria-label="${label}"]`);

  const openDraft = async () => {
    await render(['cash_categories:create']);
    await type(field('What is it for?'), 'Printing ink');
    await vi.waitFor(() =>
      expect(document.querySelector('[data-testid="combobox-create"]')).not.toBeNull()
    );
    await click(document.querySelector('[data-testid="combobox-create"]'));
    await vi.waitFor(() => expect(kind('Small expense')).not.toBeNull());
  };

  it('asks for the kind of cost with nothing chosen, then selects the new category', async () => {
    await openDraft();
    expect(document.querySelectorAll('[role="radio"][aria-checked="true"]')).toHaveLength(0);
    // Money added to the drawer is not a kind of cost.
    expect(kind('Add cash to drawer')).toBeNull();
    expect(text()).toContain('Lowers profit');
    expect(text()).toContain('Stock not an expense');

    await click(button('Use this category'));
    expect(text()).toContain('Pick what kind of cost it is.');
    expect(api.create).not.toHaveBeenCalled();

    await click(kind('Small expense'));
    await click(button('Use this category'));
    await vi.waitFor(() => expect(field('What is it for?')?.value).toBe('Printing ink'));
    expect(api.create).toHaveBeenCalledWith({
      movementType: 'petty_expense',
      name: 'Printing ink',
    });
    expect(text()).toContain('Lowers profit');
  });

  it('does not save the expense while the new category is unfinished', async () => {
    await openDraft();
    await click(button('Save Expense'));
    expect(text()).toContain('Finish adding the new category, or cancel it.');
    expect(api.expense).not.toHaveBeenCalled();
  });

  it('sends people without the permission to a manager', async () => {
    await render([]);
    await type(field('What is it for?'), 'Printing ink');
    await vi.waitFor(() => expect(text()).toContain('To add a new one, ask a manager.'));
    expect(document.querySelector('[data-testid="combobox-create"]')).toBeNull();
  });
});
