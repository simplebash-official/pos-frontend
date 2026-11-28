/**
 * @vitest-environment jsdom
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { notify } from '@/shared/notify';
import { EmployeeList } from '../EmployeeList';
import type { Employee } from '../../types';

installDrawerTestEnv();

const OWNER = {
  id: '6af97c7879d015b3a533f67a',
  key: 'emp_owner',
  name: 'Mayura Owner',
  phone: '0771234567',
  role: 'owner',
  defaultSplitType: 'percentage',
  defaultSplitValue: 0,
  status: 'active',
  login: { userId: 'u1', username: 'admin', role: 'admin', isActive: true },
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
} as Employee;

const deleteEmployee = vi.fn();
const idle = { mutateAsync: vi.fn(), isPending: false };

vi.mock('../../hooks/useEmployees', () => ({
  useAllEmployees: () => ({ data: [OWNER], isLoading: false, isFetching: false }),
  useCreateEmployee: () => idle,
  useUpdateEmployee: () => idle,
  useDeleteEmployee: () => ({ mutateAsync: deleteEmployee, isPending: false }),
  useDeleteEmployees: () => idle,
}));
vi.mock('../EmployeeFormModal', () => ({ EmployeeFormModal: () => null }));
vi.mock('../EmployeeDetailDrawer', () => ({ EmployeeDetailDrawer: () => null }));
vi.mock('@/shared/notify', () => ({
  notify: { success: vi.fn(), info: vi.fn(), error: vi.fn() },
}));

const dialogText = () => document.querySelector('[role="dialog"]')?.textContent;

describe('deleting an employee', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.clearAllMocks();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    document.body.innerHTML = '';
  });

  const click = async (element: Element | null | undefined) => {
    expect(element).toBeTruthy();
    await act(async () => {
      (element as HTMLElement).click();
    });
  };

  const askAndConfirm = async () => {
    await act(async () => {
      root.render(
        <TestHarness role="admin" permissions={['employees:write']}>
          <EmployeeList />
        </TestHarness>
      );
    });
    await click(document.querySelector('.tabler-icon-trash')?.closest('button'));
    // The question fades in, so its button is there a moment later.
    const confirmButton = await vi.waitFor(() => {
      const found = Array.from(document.querySelectorAll('[role="dialog"] button')).find(
        (button) => button.textContent === 'Delete Employee'
      );
      expect(found).toBeDefined();
      return found;
    });
    await click(confirmButton);
  };

  it('says why when the server refuses, and keeps the question open', async () => {
    deleteEmployee.mockRejectedValue({ message: "Only the owner can delete the owner's profile." });

    await askAndConfirm();

    expect(deleteEmployee).toHaveBeenCalledWith({ employeeKey: OWNER.id });
    expect(notify.error).toHaveBeenCalledWith({
      title: 'Could not delete the employee',
      message: "Only the owner can delete the owner's profile.",
    });
    expect(notify.info).not.toHaveBeenCalled();
    expect(dialogText()).toContain('Are you sure you want to delete');
  });

  it('confirms the delete and closes the question when it worked', async () => {
    deleteEmployee.mockResolvedValue(undefined);

    await askAndConfirm();

    expect(notify.info).toHaveBeenCalledWith({
      title: 'Employee Deleted',
      message: 'Employee record removed successfully',
    });
    expect(notify.error).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
  });
});
