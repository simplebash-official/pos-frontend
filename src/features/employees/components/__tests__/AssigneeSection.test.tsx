/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { MantineProvider } from '@mantine/core';
import { MotionGlobalConfig } from 'framer-motion';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import type { Employee } from '../../types';
import type { AssigneeValues } from '../../lib/assignee';
import { AssigneeSection } from '../AssigneeSection';

MotionGlobalConfig.skipAnimations = true;

let EMPLOYEES: Employee[] = [];
const createProfile = vi.fn();

vi.mock('../../hooks/useEmployees', () => ({
  useAllEmployees: () => ({ data: EMPLOYEES }),
  useCreateOwnerProfile: () => ({ mutateAsync: createProfile, isPending: false }),
}));

const employee = (overrides: Partial<Employee>): Employee =>
  ({
    id: '1',
    key: 'emp_1',
    name: 'Kamal',
    phone: '0771234567',
    role: 'technician',
    defaultSplitType: 'percentage',
    defaultSplitValue: 20,
    status: 'active',
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
    ...overrides,
  }) as Employee;

const OWNER = employee({
  id: '2',
  key: 'emp_owner',
  name: 'Mayura',
  role: 'owner',
  login: { userId: 'u1', username: 'admin', role: 'admin', isActive: true },
});

const Harness = ({ role, children }: { role: string; children: ReactNode }) => {
  const [store] = useState(() =>
    configureStore({
      reducer: {
        auth: () => ({ user: { id: 'u1', name: 'T', username: 'admin', role, permissions: [] } }),
      },
    })
  );
  return (
    <Provider store={store}>
      <MantineProvider>
        <LayoutTierProvider>{children}</LayoutTierProvider>
      </MantineProvider>
    </Provider>
  );
};

const FIGURES = {
  priced: true,
  hint: null,
  profitCents: 100_000,
  payoutCents: 20_000,
  capped: false,
};

describe('AssigneeSection', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onChange = vi.fn();
  const onNested = vi.fn();

  const Host = ({ start }: { start: AssigneeValues }) => {
    const [values, setValues] = useState(start);
    return (
      <AssigneeSection
        label="Assign"
        placeholder="Pick someone"
        profitNoun="repair"
        values={values}
        onChange={(changes) => {
          onChange(changes);
          setValues((previous) => ({ ...previous, ...changes }));
        }}
        figures={FIGURES}
        onNestedWindowChange={onNested}
        error={undefined}
      />
    );
  };

  const render = async (role: string, start: AssigneeValues = {}) => {
    await act(async () => {
      root.render(
        <Harness role={role}>
          <Host start={start} />
        </Harness>
      );
    });
  };
  const text = () => document.body.textContent ?? '';
  const openList = async () => {
    await act(async () => document.querySelector<HTMLInputElement>('input')?.click());
  };
  const options = () => [...document.querySelectorAll('[role="option"]')];
  const pick = async (label: string) => {
    const option = options().find((o) => o.textContent === label);
    if (option === undefined)
      throw new Error(`no option ${label}: ${options().map((o) => o.textContent)}`);
    await act(async () => (option as HTMLElement).click());
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    onChange.mockReset();
    onNested.mockReset();
    createProfile.mockReset();
    EMPLOYEES = [employee({})];
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('offers an admin with no profile a way to add themselves', async () => {
    await render('admin');
    await openList();
    expect(options().map((o) => o.textContent)).toEqual([
      'Add me as a technicianIf you do repairs yourself',
      'Kamal (TECHNICIAN)',
    ]);
  });

  const button = (label: string) =>
    [...document.querySelectorAll('button')].find((b) => b.textContent === label);

  it('explains, asks for a phone number, then picks the new profile with no split', async () => {
    createProfile.mockResolvedValue(OWNER);
    await render('admin');
    await openList();
    await pick('Add me as a technicianIf you do repairs yourself');
    expect(onNested).toHaveBeenLastCalledWith(true);
    await vi.waitFor(() => expect(text()).toContain('Do the repairs yourself?'));
    expect(text()).toContain('Keep the whole profit');
    await act(async () => button('Continue')?.click());
    await vi.waitFor(() =>
      expect(document.querySelector('input[placeholder="e.g. 0771234567"]')).not.toBeNull()
    );

    const phone = document.querySelector<HTMLInputElement>('input[placeholder="e.g. 0771234567"]');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
        phone,
        '0771234567'
      );
      phone?.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      document
        .querySelectorAll('form')
        .forEach((form) =>
          form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
        );
    });
    await vi.waitFor(() => expect(createProfile).toHaveBeenCalledWith({ phone: '0771234567' }));
    await vi.waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith({
        assignedEmployeeId: 'emp_owner',
        assignedEmployeeName: 'Mayura',
        splitType: undefined,
        splitValueRupeesOrPercent: undefined,
      })
    );
    await vi.waitFor(() => expect(text()).toContain("You're on the team!"));
    expect(onNested).toHaveBeenLastCalledWith(true);
    // The "done" step closes the window by itself.
    await vi.waitFor(() => expect(onNested).toHaveBeenLastCalledWith(false), { timeout: 4000 });
  });

  it('keeps the window open and says why when the profile cannot be made', async () => {
    createProfile.mockRejectedValue({ message: 'You already have a staff profile.' });
    await render('admin');
    await openList();
    await pick('Add me as a technicianIf you do repairs yourself');
    await vi.waitFor(() => expect(button('Continue')).toBeDefined());
    await act(async () => button('Continue')?.click());
    const phone = await vi.waitFor(() => {
      const input = document.querySelector<HTMLInputElement>(
        'input[placeholder="e.g. 0771234567"]'
      );
      expect(input).not.toBeNull();
      return input as HTMLInputElement;
    });
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(
        phone,
        '0771234567'
      );
      phone.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      document
        .querySelectorAll('form')
        .forEach((form) =>
          form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
        );
    });
    await vi.waitFor(() => expect(text()).toContain('You already have a staff profile.'));
    expect(onChange).not.toHaveBeenCalled();
    expect(onNested).toHaveBeenLastCalledWith(true);
  });

  it('asks an admin with no staff at all to add themselves', async () => {
    EMPLOYEES = [];
    await render('admin');
    expect(text()).toContain('No technicians yet.');
    await act(async () => button('Add me as a technician')?.click());
    await vi.waitFor(() => expect(text()).toContain('Do the repairs yourself?'));
    expect(onNested).toHaveBeenLastCalledWith(true);
  });

  it('tells anyone else with no staff to ask the owner', async () => {
    EMPLOYEES = [];
    await render('manager');
    expect(text()).toContain('Ask the owner to add a staff member first.');
    expect(button('Add me as a technician')).toBeUndefined();
  });

  it('shows why the field is refused', async () => {
    await act(async () => {
      root.render(
        <Harness role="admin">
          <AssigneeSection
            label="Assign"
            placeholder="Pick someone"
            profitNoun="repair"
            values={{}}
            onChange={onChange}
            figures={FIGURES}
            onNestedWindowChange={onNested}
            error="Choose who does this repair."
          />
        </Harness>
      );
    });
    expect(text()).toContain('Choose who does this repair.');
    expect(document.querySelector('[data-path="assignedEmployeeId"]')).not.toBeNull();
  });

  it('leaves the list empty when the add-me window is cancelled', async () => {
    await render('admin');
    await openList();
    await pick('Add me as a technicianIf you do repairs yourself');
    await vi.waitFor(() => expect(text()).toContain('Do the repairs yourself?'));
    await act(async () => button('Not now')?.click());
    expect(onChange).not.toHaveBeenCalled();
    expect(onNested).toHaveBeenLastCalledWith(false);
    expect(
      document.querySelector<HTMLInputElement>('input[placeholder="Pick someone"]')?.value
    ).toBe('');
  });

  it('lists an admin with a profile as "Me" and takes no commission for them', async () => {
    EMPLOYEES = [employee({}), OWNER];
    await render('admin');
    await openList();
    expect(options().map((o) => o.textContent)).toEqual(['Me (Mayura)', 'Kamal (TECHNICIAN)']);
    await pick('Me (Mayura)');
    expect(text()).toContain('You keep the whole profit, so no commission is paid.');
    expect(text()).not.toContain('Split Type');
  });

  it('shows the usual split for a technician', async () => {
    EMPLOYEES = [employee({}), OWNER];
    await render('admin');
    await openList();
    await pick('Kamal (TECHNICIAN)');
    expect(text()).toContain('Split Type');
    expect(text()).toContain('Employee Commission Payout:');
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ assignedEmployeeId: 'emp_1', splitType: 'percentage' })
    );
  });

  it('offers nobody but an admin the add-me choice', async () => {
    await render('manager');
    await openList();
    expect(options().map((o) => o.textContent)).toEqual(['Kamal (TECHNICIAN)']);
  });
});
