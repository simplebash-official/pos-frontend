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
import * as incomeApi from '../../api/incomeApi';
import { IncomeFormModal } from '../IncomeFormModal';

installDrawerTestEnv();
// jsdom has no layout, and the search list scrolls its highlighted row into view.
Element.prototype.scrollIntoView = () => undefined;

vi.mock('@/features/billing/api/cashLookupsApi', () => ({
  listCashCategories: vi.fn(),
  listPayees: vi.fn(),
  findSimilarCashCategories: vi.fn(),
  createCashCategory: vi.fn(),
}));
vi.mock('../../api/incomeApi', () => ({ createIncome: vi.fn() }));

const api = {
  categories: vi.mocked(lookupsApi.listCashCategories),
  payees: vi.mocked(lookupsApi.listPayees),
  similar: vi.mocked(lookupsApi.findSimilarCashCategories),
  create: vi.mocked(lookupsApi.createCashCategory),
  income: vi.mocked(incomeApi.createIncome),
};

const category = (key: string, name: string): CashCategory => ({
  id: key,
  key,
  movementType: 'add_cash',
  name,
  reportGroup: 'other_income',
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
});

const SCRAP = category('cc_scrap', 'Scrap and waste sale');
const TIPS = category('cc_tips', 'Tips');

describe('adding a category from Record Income', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    Object.values(api).forEach((mock) => mock.mockReset());
    api.categories.mockResolvedValue([SCRAP]);
    api.payees.mockResolvedValue([]);
    api.similar.mockResolvedValue([]);
    api.create.mockImplementation(async () => {
      api.categories.mockResolvedValue([SCRAP, TIPS]);
      return TIPS;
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
          <IncomeFormModal opened onClose={() => undefined} />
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

  const openDraft = async () => {
    await render(['cash_categories:manage']);
    await type(field('What is it for?'), 'Tips');
    await vi.waitFor(() =>
      expect(document.querySelector('[data-testid="combobox-create"]')).not.toBeNull()
    );
    await click(document.querySelector('[data-testid="combobox-create"]'));
    await vi.waitFor(() => expect(button('Use this category')).toBeTruthy());
  };

  it('creates an income category that adds to profit, then selects it', async () => {
    await openDraft();
    expect(text()).toContain('Adds to profit');
    expect(text()).toContain('It will also be offered when you add cash to the drawer.');
    await click(button('Use this category'));
    await vi.waitFor(() => expect(field('What is it for?')?.value).toBe('Tips'));
    expect(api.create).toHaveBeenCalledWith({
      movementType: 'add_cash',
      name: 'Tips',
      reportGroup: 'other_income',
    });
  });

  it('shows the server message when the name is taken and stays on the draft', async () => {
    api.create.mockRejectedValue(new Error('A category with this name already exists.'));
    await openDraft();
    await click(button('Use this category'));
    await vi.waitFor(() => expect(text()).toContain('already exists'));
    expect(button('Use this category')).toBeTruthy();
  });

  it('does not save the income while the new category is unfinished', async () => {
    await openDraft();
    await click(button('Save Income'));
    expect(text()).toContain('Finish adding the new category, or cancel it.');
    expect(api.income).not.toHaveBeenCalled();
  });

  it('sends people without the permission to a manager', async () => {
    await render([]);
    await type(field('What is it for?'), 'Tips');
    await vi.waitFor(() => expect(text()).toContain('To add a new one, ask a manager.'));
    expect(document.querySelector('[data-testid="combobox-create"]')).toBeNull();
  });
});
