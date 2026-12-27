import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from '@mantine/form';
import {
  heldTotal,
  useJobAdvance,
  useJobAdvances,
  type AdvancePaymentInput,
} from '@/features/advances';
import { useOwnerSelfAssignment } from '@/features/employees/hooks/useOwnerSelfAssignment';
import { JOB_STATUS, JOB_STATUS_LABELS, ROUTES, type JobStatus } from '@/constants';
import { toSplit, useJobEarnings } from '@/shared/hooks/useJobEarnings';
import { t } from '@/shared/i18n/t';
import { getErrorMessage } from '@/shared/lib/error';
import { snapshot } from '@/shared/lib/jobPanelState';
import { canHandBack } from '@/shared/lib/jobStatusFlow';
import { RepairFormValues, fromRepairJob, toRepairInput } from '@/shared/lib/moneyFormUtils';
import { notify } from '@/shared/notify';
import { billBlocker } from '../lib/billable';
import {
  isRework,
  itemsFromSaved,
  itemsProblem,
  toItemInputs,
  useRepairTotals,
  type ItemDraft,
} from '../lib/repairItems';
import type { RepairJob, RepairJobInput } from '../types';
import {
  oneLineDraft,
  oneLineProblem,
  toOneLine,
  type OneLineDraft,
} from '@/shared/components/ticket-items/jobOneLine';

export interface RepairEditorOptions {
  /** The job being changed; `null` for a new ticket. */
  job: RepairJob | null;
  /** The form is on screen. It loads the job when this turns on and clears itself when it turns off. */
  active: boolean;
  /**
   * `advance` is taken with a new job only; it is `null` when changing one. `version` is the saved
   * version the form was opened on; `null` for a new job.
   */
  onSubmit: (
    values: RepairJobInput,
    advance: AdvancePaymentInput | null,
    version: number | null
  ) => Promise<void>;
  /** Called once a save went through (before the browser moves on to billing, if it does). */
  onSaved: () => void;
}

/** The empty form for the same customer's next device. */
const nextForSameCustomer = (saved: RepairFormValues): RepairFormValues => ({
  ...fromRepairJob(null),
  customerKey: saved.customerKey,
  customerName: saved.customerName,
  customerPhone: saved.customerPhone,
  // Usually the same person does the next job too.
  assignedEmployeeId: saved.assignedEmployeeId,
  assignedEmployeeName: saved.assignedEmployeeName,
  splitType: saved.splitType,
  splitValueRupeesOrPercent: saved.splitValueRupeesOrPercent,
});

/**
 * Everything the repair form works out: the typed values, the work items, what they come to, the
 * profit and the technician's share, and saving. The side panel calls this once and hands the
 * result to both the form and its pinned footer.
 */
export const useRepairEditor = ({ job, active, onSubmit, onSaved }: RepairEditorOptions) => {
  const navigate = useNavigate();
  const form = useForm<RepairFormValues>({
    initialValues: fromRepairJob(null),
    validate: {
      // Required on a new job only, so an older job saved without anyone can still be edited.
      assignedEmployeeId: (val) =>
        job === null && (val === undefined || val === '')
          ? t('Choose who does this repair.')
          : null,
      customerKey: (val) => (val === '' ? t('Choose the customer for this repair.') : null),
      deviceModel: (val) => (val.trim() ? null : t('Enter the device model.')),
      issueDescription: (val) => (val.trim() ? null : t('Describe the problem.')),
    },
  });

  const [drafts, setDrafts] = useState<ItemDraft[]>([]);
  const [tried, setTried] = useState(false);
  /** Kept from when the form opened: a background refresh must not hide someone else's save. */
  const [loadedVersion, setLoadedVersion] = useState<number | null>(null);
  const [oneLine, setOneLine] = useState<OneLineDraft>(null);
  /** "Print as one line" as the form opened with it. */
  const [loadedOneLine, setLoadedOneLine] = useState(() => snapshot(null));
  const [nestedOpen, setNestedOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  /** What was typed when Cancel was chosen for a job that still holds an advance. */
  const [cancelAsk, setCancelAsk] = useState<RepairFormValues | null>(null);
  /** The values and rows as the form opened with them. */
  const [baseline, setBaseline] = useState<[RepairFormValues, ItemDraft[]]>(() => [
    fromRepairJob(null),
    [],
  ]);

  const advance = useJobAdvance({
    creating: active && job === null,
    jobClosed:
      form.values.status === JOB_STATUS.CANCELLED || form.values.status === JOB_STATUS.DELIVERED,
  });

  // Reload when the form is shown or another job is chosen. Keyed on the job's key, not the
  // object: a background refresh of the list must not wipe what is being typed.
  const jobKey = job === null ? null : job.id;
  useEffect(() => {
    if (active) {
      // Loading the job being edited into local state when the form opens.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoadedVersion(job === null ? null : job.version);
      const values = fromRepairJob(job);
      const items = job === null ? [] : itemsFromSaved(job.items);
      form.setValues(values);
      // Loading the job being edited into local state when the form opens.

      setDrafts(items);
      setBaseline([values, items]);
      const saved = oneLineDraft(job === null ? undefined : job.oneLine);
      setOneLine(saved);
      setLoadedOneLine(snapshot(saved));
    } else {
      setLoadedVersion(null);
      form.reset();
      setDrafts([]);
      setBaseline([fromRepairJob(null), []]);
      setOneLine(null);
      setLoadedOneLine(snapshot(null));
    }
    advance.reset();
    setTried(false);
    setNestedOpen(false);
    setPickerOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, jobKey]);

  useOwnerSelfAssignment(active && job === null, form, (changes) =>
    setBaseline(([values, items]) => [{ ...values, ...changes }, items])
  );

  const oneLineChanged = snapshot(oneLine) !== loadedOneLine;
  const dirty =
    active &&
    (snapshot([form.values, drafts]) !== snapshot(baseline) ||
      oneLineChanged ||
      advance.form !== null);

  const kind = job === null ? ({ kind: 'standard' } as const) : job.kind;
  const rework = isRework(kind);
  // A billed or handed-back job's work no longer changes (the server refuses it too).
  const workLocked =
    job !== null && (job.status === 'delivered' || job.billedInvoiceNumber !== undefined);
  const totals = useRepairTotals(drafts, rework);
  const workProblem = workLocked ? null : itemsProblem(drafts, kind, form.values.status, totals);

  // Profit and commission are the server's figures for what is typed so far.
  const split = toSplit(form.values);
  const priced = drafts.length > 0 && totals !== null && totals.costKnown;
  const earnings = useJobEarnings({
    ...split,
    priceCents: priced ? totals.totals.priceCents : null,
    materialCostCents: priced ? totals.totals.costCents : 0,
  });
  const figures = earnings.data;
  const profitCents = figures === undefined ? 0 : figures.profitCents;
  const payoutCents = figures === undefined ? 0 : figures.commissionCents;
  const capped = figures !== undefined && figures.capped;
  const priceHint = !priced
    ? drafts.length === 0
      ? t('Add the work to see profit')
      : t('Profit shows once saved')
    : null;

  // "Update & bill", for a job saved as ready: what is typed is saved first, so the bill carries
  // the saved price.
  const billJobId =
    job !== null &&
    job.status === 'ready' &&
    billBlocker({
      kind: job.kind,
      status: form.values.status,
      billedInvoiceNumber: job.billedInvoiceNumber,
      items: drafts,
    }) === null
      ? job.id
      : null;

  /** Saves what is typed; `false` when something on the form stops it. */
  const save = async (values: RepairFormValues) => {
    setTried(true);
    if (workProblem !== null) {
      notify.error({ title: t('Cannot save repair'), message: workProblem });
      return false;
    }
    const lineProblem = oneLineChanged ? oneLineProblem(oneLine) : null;
    if (lineProblem !== null) {
      notify.error({ title: t('Cannot save repair'), message: lineProblem });
      return false;
    }
    const advanceProblem = advance.problem();
    if (advanceProblem !== null) {
      notify.error({ title: t('Cannot save repair'), message: advanceProblem });
      return false;
    }
    await onSubmit(
      toRepairInput(
        values,
        workLocked ? undefined : toItemInputs(drafts, rework),
        !workLocked && oneLineChanged ? toOneLine(oneLine) : undefined
      ),
      advance.payment(),
      loadedVersion
    );
    return true;
  };

  const advances = useJobAdvances(job === null ? null : job.id);
  const heldCents = advances.data === undefined ? 0 : heldTotal(advances.data.advances);
  const saveAndLeave = async (
    values: RepairFormValues,
    billAfterSave: string | null,
    cancelConfirmed = false
  ) => {
    // Cancelling never moves money, so a job holding an advance asks what happens to it first.
    if (!cancelConfirmed && job !== null && job.status !== JOB_STATUS.CANCELLED) {
      if (values.status === JOB_STATUS.CANCELLED && heldCents > 0) {
        setCancelAsk(values);
        setNestedOpen(true);
        return;
      }
    }
    if (!(await save(values))) return;
    onSaved();
    if (billAfterSave !== null) navigate(`${ROUTES.BILLING}?billRepair=${billAfterSave}`);
  };

  /** Saves and leaves the form; a refused save says why and keeps what was typed. */
  const handleSubmit = (...args: Parameters<typeof saveAndLeave>) =>
    saveAndLeave(...args).catch((error: unknown) =>
      notify.error({ title: t('Could not save the repair'), message: getErrorMessage(error) })
    );
  const billAfterSave = (values: RepairFormValues, jobId: string) => handleSubmit(values, jobId);

  /** Saves this ticket and leaves the form open, empty, for the same customer's next one. */
  const addAnother = async (values: RepairFormValues) => {
    try {
      if (!(await save(values))) return;
    } catch (error) {
      notify.error({ title: t('Could not save the repair'), message: getErrorMessage(error) });
      return;
    }
    advance.reset();
    const next = nextForSameCustomer(values);
    form.setValues(next);
    form.clearErrors();
    setDrafts([]);
    setBaseline([next, []]);
    setOneLine(null);
    setLoadedOneLine(snapshot(null));
    setTried(false);
    form.getInputNode('deviceModel')?.focus();
  };

  // The customer card sits at the top of the form, already in view; the other fields may not be.
  const focusFirstError = (keys: string[]) => {
    const key = keys.find(
      (k) => form.getInputNode(k) !== null && form.getInputNode(k) !== undefined
    );
    if (key !== undefined) form.getInputNode(key)?.focus();
  };

  // Only a billed job or a free rework is handed back by hand (a new job is neither); a job that
  // is already handed back keeps its status.
  const handBackOff = job === null || (job.status !== 'delivered' && !canHandBack(job));
  let statusHint: string | undefined;
  if (job !== null && job.status !== 'delivered') {
    if (handBackOff) {
      statusHint = t('To hand it back, mark it ready for pickup and bill it.');
    } else if (job.billedInvoiceNumber !== undefined) {
      statusHint = t('Billed. Set it to Delivered when the customer collects it.');
    }
  }

  const statusOptions = Object.values(JOB_STATUS).map((status: JobStatus) => ({
    value: status,
    label: JOB_STATUS_LABELS[status],
    disabled: status === 'delivered' && handBackOff,
  }));

  return {
    form,
    drafts,
    setDrafts,
    oneLine,
    setOneLine,
    tried,
    nestedOpen,
    setNestedOpen,
    pickerOpen,
    setPickerOpen,
    cancelAsk,
    dismissCancel: () => {
      setCancelAsk(null);
      setNestedOpen(false);
    },
    confirmCancel: () => {
      if (cancelAsk === null) return;
      const values = cancelAsk;
      setCancelAsk(null);
      setNestedOpen(false);
      void handleSubmit(values, null, true);
    },
    dirty,
    focusFirstError,
    rework,
    workLocked,
    totals,
    workProblem,
    priced,
    profitCents,
    payoutCents,
    capped,
    priceHint,
    billJobId,
    statusOptions,
    statusHint,
    advance,
    handleSubmit,
    addAnother,
    billAfterSave,
  };
};

export type RepairEditor = ReturnType<typeof useRepairEditor>;
