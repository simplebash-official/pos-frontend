/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { RepairFormHost } from '@/features/repairs/testing/RepairFormHost';
import { PrintJobFormHost } from '@/features/print-jobs/testing/PrintJobFormHost';
import type { PrintJob } from '@/features/print-jobs/types';

installDrawerTestEnv();

// jsdom has no font loading API; Mantine's growing inputs listen to it.
if (!('fonts' in document)) {
  Object.defineProperty(document, 'fonts', {
    value: { addEventListener: () => undefined, removeEventListener: () => undefined },
  });
}

let mayReceive = true;
vi.mock('@/shared/hooks/usePermissions', () => ({
  usePermissions: () => [],
  useHasPermission: (permission: string) => permission !== 'advances:receive' || mayReceive,
  useHasAnyPermission: () => true,
  useIsAdmin: () => true,
  useCanSelfApprove: () => true,
}));
let session: { status: string } | null = { status: 'open' };
vi.mock('@/features/billing/hooks/useRegisterSession', () => ({
  useCurrentSession: () => ({ session }),
}));
vi.mock('@/features/employees/components/AssigneeSection', () => ({
  AssigneeSection: ({ onChange }: { onChange: (changes: Record<string, unknown>) => void }) => (
    <button
      type="button"
      onClick={() => onChange({ assignedEmployeeId: 'emp_1', assignedEmployeeName: 'Kamal' })}
    >
      pick Kamal
    </button>
  ),
}));
vi.mock('@/features/customers/components/CustomerPickerModal', () => ({
  CustomerPickerModal: ({
    opened,
    onSelectCustomer,
  }: {
    opened: boolean;
    onSelectCustomer: (customer: unknown) => void;
  }) =>
    opened ? (
      <button
        type="button"
        onClick={() =>
          onSelectCustomer({ key: 'cust_1', name: 'Sunil Silva', primaryPhone: '0777654321' })
        }
      >
        pick Sunil
      </button>
    ) : null,
}));
vi.mock('@/features/inventory/hooks/useProducts', () => ({
  useAllProducts: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/features/inventory/hooks/useCategories', () => ({
  useCategories: () => ({ data: [], isLoading: false }),
  useCategoryIcons: () => null,
  useCategoryLookup: () => ({ getCategory: () => undefined, getCategoryName: () => '' }),
}));
vi.mock('@/features/print-jobs/hooks/usePrintServices', () => ({
  usePrintServices: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/features/repairs/hooks/useRepairServices', () => ({
  useRepairServices: () => ({ data: [], isLoading: false }),
}));
vi.mock('@/shared/hooks/useJobEarnings', () => ({
  useJobEarnings: () => ({ data: undefined }),
  toSplit: () => ({ splitType: null, splitValue: 0 }),
}));
vi.mock('@/shared/i18n/t', () => ({ t: (key: string) => key }));

const SAVED_JOB: PrintJob = {
  id: 'prn_1',
  ticketNumber: 'PRN-000001',
  customerKey: 'cust_1',
  customerName: 'Sunil Silva',
  customerPhone: '0777654321',
  jobType: 'photo-copy',
  quantity: 1,
  status: 'received',
  kind: { kind: 'standard' },
  items: [],
  frames: [],
  priceCents: 0,
  costCents: 0,
  version: 1,
  createdAt: '2026-08-20T10:00:00.000Z',
};

const OPENER = 'Take an advance';

describe('the advance on a new job', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onSubmit = vi.fn();

  beforeEach(() => {
    mayReceive = true;
    session = { status: 'open' };
    onSubmit.mockReset();
    onSubmit.mockResolvedValue(undefined);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (jobToEdit: PrintJob | null = null) => {
    await act(async () => {
      root.render(
        <TestHarness role="admin">
          <PrintJobFormHost opened onClose={vi.fn()} onSubmit={onSubmit} jobToEdit={jobToEdit} />
        </TestHarness>
      );
    });
  };
  const text = () => document.body.textContent ?? '';
  const button = (label: string) =>
    [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
  const click = async (label: string) => {
    expect(button(label), label).toBeDefined();
    await act(async () => button(label)?.click());
  };
  const opener = () =>
    [...document.querySelectorAll('button')].find((b) => b.textContent?.includes(OPENER));
  const turnOn = async () => {
    expect(opener()).toBeDefined();
    await act(async () => opener()?.click());
  };
  const choose = async (method: string) => {
    const card = [...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((el) =>
      el.textContent?.includes(method)
    );
    expect(card, method).toBeDefined();
    await act(async () => card?.click());
  };
  const typeAmount = async (value: string) => {
    const found = [...document.querySelectorAll<HTMLInputElement>('input')].find(
      (el) => el.labels?.[0]?.textContent === 'How much is the customer paying now?'
    );
    expect(found).toBeDefined();
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    await act(async () => {
      setValue?.call(found, value);
      found?.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  const typeInto = async (labelStart: string, value: string) => {
    const found = [
      ...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea'),
    ].find((el) => el.labels?.[0]?.textContent?.startsWith(labelStart));
    expect(found, labelStart).toBeDefined();
    const proto = found instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
    const setValue = Object.getOwnPropertyDescriptor(proto.prototype, 'value')?.set;
    await act(async () => {
      setValue?.call(found, value);
      found?.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  const fill = async () => {
    await click('Choose customer');
    await click('pick Sunil');
    await click('pick Kamal');
    Element.prototype.scrollIntoView = () => undefined;
    const type = document.querySelector<HTMLInputElement>(
      'input[placeholder="Choose what to print"]'
    );
    await act(async () => type?.click());
    const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
      (o) => o.textContent === 'Photo Copy'
    );
    await act(async () => option?.click());
  };
  const submit = async () => {
    await act(async () => {
      document
        .querySelector('form')
        ?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    });
  };

  it('takes an advance with a new repair too', async () => {
    await act(async () => {
      root.render(
        <TestHarness role="admin">
          <RepairFormHost opened onClose={vi.fn()} onSubmit={onSubmit} />
        </TestHarness>
      );
    });
    await click('Choose customer');
    await click('pick Sunil');
    await click('pick Kamal');
    for (const [placeholderStart, value] of [
      ['Device Model', 'Galaxy A55'],
      ['Issue', 'Cracked screen'],
    ]) {
      await typeInto(placeholderStart, value);
    }
    await turnOn();
    await typeAmount('1500');
    await choose('Cash');
    await submit();
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][1]).toEqual({ amountCents: 150_000, paymentMethod: 'cash' });
  });

  it('sends no advance while the switch is off', async () => {
    await render();
    await fill();
    await submit();
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][1]).toBeNull();
  });

  it('sends what was typed and names the amount on the button', async () => {
    await render();
    await fill();
    await turnOn();
    await typeAmount('2000');
    await choose('Cash');
    expect(text()).toContain('Create & take Rs. 2,000.00');
    await submit();
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][1]).toEqual({ amountCents: 200_000, paymentMethod: 'cash' });
  });

  it('will not save until the amount and the method are given', async () => {
    await render();
    await fill();
    await turnOn();
    await submit();
    await typeAmount('2000');
    await submit();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('will not take cash with no open shift, and Online is switched off', async () => {
    session = null;
    await render();
    await fill();
    await turnOn();
    await typeAmount('2000');
    await choose('Cash');
    expect(text()).toContain('Open a shift first');
    await submit();
    expect(onSubmit).not.toHaveBeenCalled();

    const online = [...document.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((el) =>
      el.textContent?.includes('Online')
    );
    expect(online?.disabled).toBe(true);
    expect(online?.textContent).toContain('Coming soon');
  });

  it('starts the next job without the advance', async () => {
    await render();
    await fill();
    await turnOn();
    await typeAmount('2000');
    await choose('Cash');
    await click('Save & add another');
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(opener()).toBeDefined());
  });

  it('says it is optional, and Remove leaves the job without an advance', async () => {
    await render();
    await fill();
    expect(opener()?.textContent).toContain('Optional');
    await turnOn();
    expect(text()).toContain('Optional');
    await typeAmount('2000');
    await click('Remove');
    expect(opener()).toBeDefined();
    await submit();
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][1]).toBeNull();
  });

  it('is not offered without the permission', async () => {
    mayReceive = false;
    await render();
    expect(text()).not.toContain(OPENER);
  });

  it('is not offered when changing a saved job', async () => {
    await render(SAVED_JOB);
    expect(text()).not.toContain(OPENER);
  });
});
