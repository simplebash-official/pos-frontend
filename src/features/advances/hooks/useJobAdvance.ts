import { useState } from 'react';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { t } from '@/shared/i18n/t';
import {
  emptyReceiveForm,
  receiveProblem,
  toAdvancePayment,
  type ReceiveForm,
} from '../lib/advanceView';
import type { AdvancePaymentInput } from '../types';
import { useAdvanceShift } from './useAdvanceShift';

export interface JobAdvanceOptions {
  /** The form is creating a job; a saved job takes its advances from its own panel. */
  creating: boolean;
  /** The chosen status means no advance can be taken for the job. */
  jobClosed: boolean;
}

/** The advance typed into a new job's form, saved together with the job. */
export const useJobAdvance = ({ creating, jobClosed }: JobAdvanceOptions) => {
  const mayReceive = useHasPermission(PERMISSIONS.ADVANCES_RECEIVE);
  const offered = creating && mayReceive;
  const [typed, setTyped] = useState<ReceiveForm | null>(null);
  /** `null` when no advance is being taken. */
  const form = offered && !jobClosed ? typed : null;
  const shift = useAdvanceShift(form !== null);
  const blockedByShift = form !== null && shift.blocks(form.method);

  return {
    offered,
    jobClosed,
    form,
    blockedByShift,
    shiftCounting: shift.counting,
    /** What the customer is about to pay, for the save button; 0 when nothing is typed. */
    amountCents: form === null ? 0 : form.amountCents,
    toggle: (on: boolean) => setTyped(on ? emptyReceiveForm() : null),
    change: (changes: Partial<ReceiveForm>) =>
      setTyped((current) => (current === null ? null : { ...current, ...changes })),
    reset: () => setTyped(null),
    /** Why the job cannot be saved with this advance, or `null`. */
    problem: (): string | null => {
      if (form === null) return null;
      const problem = receiveProblem(form);
      if (problem !== null) return problem;
      if (!blockedByShift) return null;
      return shift.counting
        ? t('Cash and card advances can be taken once the count finishes.')
        : t('Cash and card money goes into the drawer, so a shift must be open.');
    },
    /** What to send with the new job. */
    payment: (): AdvancePaymentInput | null => (form === null ? null : toAdvancePayment(form)),
  };
};

export type JobAdvance = ReturnType<typeof useJobAdvance>;
