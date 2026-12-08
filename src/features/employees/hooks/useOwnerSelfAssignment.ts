import { useEffect, useEffectEvent } from 'react';
import { USER_ROLES } from '@/constants/roles';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { findMyEmployee, toAssigneeValues, type AssigneeValues } from '../lib/assignee';
import { useAllEmployees } from './useEmployees';

/**
 * Starts a new repair or print job with the shop owner chosen, when the owner is signed in and has
 * an active employee profile. Call it after the effect that loads the form.
 */
export const useOwnerSelfAssignment = (
  newJob: boolean,
  form: { getValues: () => AssigneeValues; setValues: (changes: AssigneeValues) => void },
  /** Adds the choice to what the form opened with, so it does not count as an unsaved change. */
  patchBaseline: (changes: AssigneeValues) => void
) => {
  const { data: employees } = useAllEmployees();
  const user = useAppSelector(selectAuthUser);
  const mine = findMyEmployee(employees, user);
  const own = user?.role === USER_ROLES.ADMIN && mine?.status === 'active' ? mine : undefined;

  const assign = useEffectEvent(() => {
    if (own === undefined) return;
    const picked = form.getValues().assignedEmployeeId;
    // Our own key goes through again: a second run of the load effect (StrictMode) puts the
    // blank form's split back over it.
    if (picked !== undefined && picked !== own.key) return;
    const changes = toAssigneeValues(own);
    form.setValues(changes);
    patchBaseline(changes);
  });

  const ownKey = own?.key;
  useEffect(() => {
    if (newJob) assign();
  }, [newJob, ownKey]);
};
