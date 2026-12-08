import type { AuthUser } from '@/features/auth/types';
import type { Employee, SplitType } from '../types';

/** The assignment fields of a job form (a repair and a print job share them). */
export interface AssigneeValues {
  assignedEmployeeId?: string;
  assignedEmployeeName?: string;
  splitType?: SplitType;
  splitValueRupeesOrPercent?: number | string;
}

/** The employee profile linked to the signed-in login, if it has one. */
export const findMyEmployee = (
  employees: Employee[],
  user: AuthUser | null
): Employee | undefined =>
  user === null ? undefined : employees.find((e) => e.login?.username === user.username);

/** What the form holds once someone is picked: an owner takes no split, anyone else their usual one. */
export const toAssigneeValues = (employee: Employee): AssigneeValues =>
  employee.role === 'owner'
    ? {
        assignedEmployeeId: employee.key,
        assignedEmployeeName: employee.name,
        splitType: undefined,
        splitValueRupeesOrPercent: undefined,
      }
    : {
        // The server finds an employee by this business key, not the local id.
        assignedEmployeeId: employee.key,
        assignedEmployeeName: employee.name,
        splitType: employee.defaultSplitType,
        splitValueRupeesOrPercent:
          employee.defaultSplitType === 'fixed'
            ? employee.defaultSplitValue / 100
            : employee.defaultSplitValue,
      };
