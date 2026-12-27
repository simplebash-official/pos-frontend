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
import {
  PRINT_JOB_STATUS,
  PRINT_JOB_STATUS_LABELS,
  ROUTES,
  type PrintJobStatus,
} from '@/constants';
import { toSplit, useJobEarnings } from '@/shared/hooks/useJobEarnings';
import { billBlocker } from '@/shared/lib/billBlocker';
import { t } from '@/shared/i18n/t';
import { getErrorMessage } from '@/shared/lib/error';
import { snapshot } from '@/shared/lib/jobPanelState';
import { canHandBack } from '@/shared/lib/jobStatusFlow';
import { PrintJobFormValues, fromPrintJob, toPrintJobInput } from '@/shared/lib/moneyFormUtils';
import { notify } from '@/shared/notify';
import {
  frameDraftsFromSaved,
  framesProblem,
  toFrameInputs,
  type FrameDraft,
} from '../lib/frameSizes';
import {
  draftsFromSaved,
  isRework,
  itemsProblem,
  lineQuantity,
  toItemInputs,
  usePrintTotals,
  type PrintDraft,
} from '../lib/printItems';
import type { PrintJob, PrintJobFrameInput, PrintJobInput } from '../types';
import {
  oneLineDraft,
  oneLineProblem,
  toOneLine,
  type OneLineDraft,
} from '@/shared/components/ticket-items/jobOneLine';

/** The most characters a note can have; the server enforces the same. */
export const NOTE_MAX = 1000;

export interface PrintJobEditorOptions {
  /** The job being changed; `null` for a new order. */
  job: PrintJob | null;
  /** The form is on screen. It loads the job when this turns on and clears itself when it turns off. */
  active: boolean;
  /**
   * `advance` is taken with a new job only; it is `null` when changing one. `version` is the saved
   * version the form was opened on; `null` for a new job.
   */
  onSubmit: (
    values: PrintJobInput,
    advance: AdvancePaymentInput | null,
    version: number | null
  ) => Promise<void>;
  /** Called once a save went through (before the browser moves on to billing, if it does). */
  onSaved: () => void;
}

/** The empty form for the same customer's next order. */
const nextForSameCustomer = (saved: PrintJobFormValues): PrintJobFormValues => ({
  ...fromPrintJob(null),
  customerKey: saved.customerKey,
  customerName: saved.customerName,
  customerPhone: saved.customerPhone,
  // Usually the same person does the next job too.
  assignedEmployeeId: saved.assignedEmployeeId,
  assignedEmployeeName: saved.assignedEmployeeName,
  splitType: saved.splitType,
  splitValueRupeesOrPercent: saved.splitValueRupeesOrPercent,
});

/** The rows without their on-screen ids, to tell whether anything was changed. */
const rowsSignature = (drafts: PrintDraft[]): string =>
  snapshot(drafts.map(({ uid: _uid, ...rest }) => rest));

/**
 * Everything the print job form works out: the typed values, the lines, what they come to, the
 * profit and the operator's share, and saving. The side panel calls this once and hands the
 * result to both the form and its pinned footer.
 */
export const usePrintJobEditor = ({ job, active, onSubmit, onSaved }: PrintJobEditorOptions) => {
  const navigate = useNavigate();
  const [drafts, setDrafts] = useState<PrintDraft[]>([]);
  /** The frames the customer wants (photo and framing orders). */
  const [frames, setFrames] = useState<FrameDraft[]>([]);
  const [tried, setTried] = useState(false);
  /** Kept from when the form opened: a background refresh must not hide someone else's save. */
  const [loadedVersion, setLoadedVersion] = useState<number | null>(null);
  const [oneLine, setOneLine] = useState<OneLineDraft>(null);
  /** "Print as one line" as the form opened with it. */
  const [loadedOneLine, setLoadedOneLine] = useState(() => snapshot(null));
  const [nestedOpen, setNestedOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  /** What was typed when Cancel was chosen for a job that still holds an advance. */
  const [cancelAsk, setCancelAsk] = useState<PrintJobFormValues | null>(null);
  /** The values, rows and wanted frames as the form opened with them. */
  const [loaded, setLoaded] = useState(() => ({
    values: fromPrintJob(null),
    rows: '',
    frames: '',
    note: '',
  }));

  const form = useForm<PrintJobFormValues>({
    initialValues: fromPrintJob(null),
    validate: {
      jobType: (val) => (val === null ? t('Choose what to print for this order.') : null),
      // Required on a new job only, so an older job saved without anyone can still be edited.
      assignedEmployeeId: (val) =>
        job === null && (val === undefined || val === '') ? t('Choose who does this job.') : null,
      customerKey: (val) => (val === '' ? t('Choose the customer for this print order.') : null),
      quantity: (val) =>
        Number.isInteger(Number(val)) && Number(val) >= 1 ? null : t('Quantity must be at least 1'),
      // An untouched note is not sent, so a longer one saved by the server is left as it is.
      note: (val) =>
        val !== loaded.note && val.trim().length > NOTE_MAX
          ? t('A note can be at most 1000 characters.')
          : null,
    },
  });

  const advance = useJobAdvance({
    creating: active && job === null,
    jobClosed:
      form.values.status === PRINT_JOB_STATUS.CANCELLED ||
      form.values.status === PRINT_JOB_STATUS.DELIVERED,
  });

  // Reload when the form is shown or another job is chosen. Keyed on the job's key, not the
  // object: a background refresh of the list must not wipe what is being typed.
  const jobKey = job === null ? null : job.id;
  useEffect(() => {
    if (active) {
      // Loading the job being edited into local state when the form opens.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoadedVersion(job === null ? null : job.version);
      const values = fromPrintJob(job);
      const rows = job === null ? [] : draftsFromSaved(job.items);
      const wanted = job === null ? [] : frameDraftsFromSaved(job.frames);
      form.setValues(values);
      // Loading the job being edited into local state when the form opens.

      setDrafts(rows);
      setFrames(wanted);
      const saved = oneLineDraft(job === null ? undefined : job.oneLine);
      setOneLine(saved);
      setLoadedOneLine(snapshot(saved));
      setLoaded({
        values,
        rows: rowsSignature(rows),
        frames: snapshot(wanted),
        note: values.note,
      });
    } else {
      setLoadedVersion(null);
      form.reset();
      setDrafts([]);
      setFrames([]);
      setOneLine(null);
      setLoadedOneLine(snapshot(null));
      setLoaded({ values: fromPrintJob(null), rows: '', frames: '', note: '' });
    }
    advance.reset();
    setTried(false);
    setNestedOpen(false);
    setPickerOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, jobKey]);

  useOwnerSelfAssignment(active && job === null, form, (changes) =>
    setLoaded((previous) => ({ ...previous, values: { ...previous.values, ...changes } }))
  );

  const rowsChanged = rowsSignature(drafts) !== loaded.rows;
  const framesChanged = snapshot(frames) !== loaded.frames;
  const oneLineChanged = snapshot(oneLine) !== loadedOneLine;
  const dirty =
    active &&
    (snapshot(form.values) !== snapshot(loaded.values) ||
      rowsChanged ||
      framesChanged ||
      oneLineChanged ||
      advance.form !== null);

  const kind = job === null ? ({ kind: 'standard' } as const) : job.kind;
  const rework = isRework(kind);
  // A billed or handed-back job's lines no longer change (the server refuses it too).
  const workLocked =
    job !== null && (job.status === 'delivered' || job.billedInvoiceNumber !== undefined);
  // Only a photo and framing order lists frames.
  const framing = form.values.jobType === 'photo-framing';
  const frameProblem = framing && !workLocked ? framesProblem(frames) : null;
  const totals = usePrintTotals(drafts, rework);
  const workProblem = workLocked ? null : itemsProblem(drafts, kind, form.values.status, totals);
  const orderQuantity = lineQuantity(
    form.values.quantity === '' ? '' : Number(form.values.quantity)
  );

  // Profit and commission are the server's figures for what is typed so far.
  const priced = drafts.length > 0 && totals !== null && totals.costKnown;
  const earnings = useJobEarnings({
    ...toSplit(form.values),
    priceCents: priced ? totals.totals.priceCents : null,
    materialCostCents: priced ? totals.totals.costCents : 0,
  });
  const figures = earnings.data;
  const profitCents = figures === undefined ? 0 : figures.profitCents;
  const payoutCents = figures === undefined ? 0 : figures.commissionCents;
  const capped = figures !== undefined && figures.capped;
  const priceHint = !priced
    ? drafts.length === 0
      ? t('Add the items to see profit')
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
  const save = async (values: PrintJobFormValues) => {
    setTried(true);
    const lineProblem = oneLineChanged ? oneLineProblem(oneLine) : null;
    const problem = frameProblem ?? workProblem ?? lineProblem;
    if (problem !== null) {
      notify.error({ title: t('Cannot save the print job'), message: problem });
      return false;
    }
    // Lines are sent only when they changed, so saving a note never fails because stock moved.
    const sendItems = !workLocked && (job === null || rowsChanged);
    // Frames follow the same rule. An order changed to another kind has its saved ones removed.
    let sentFrames: PrintJobFrameInput[] | undefined;
    if (!workLocked && framing && (job === null || framesChanged)) {
      sentFrames = toFrameInputs(frames);
    } else if (!workLocked && !framing && job !== null && job.frames.length > 0) {
      sentFrames = [];
    }
    const payload = toPrintJobInput(values, {
      items: sendItems ? toItemInputs(drafts, rework) : undefined,
      frames: sentFrames,
      note: job === null || values.note !== loaded.note,
      oneLine: !workLocked && oneLineChanged ? toOneLine(oneLine) : undefined,
    });
    const advanceProblem = advance.problem();
    if (advanceProblem !== null) {
      notify.error({ title: t('Cannot save the print job'), message: advanceProblem });
      return false;
    }
    await onSubmit(payload, advance.payment(), loadedVersion);
    return true;
  };

  const advances = useJobAdvances(job === null ? null : job.id);
  const heldCents = advances.data === undefined ? 0 : heldTotal(advances.data.advances);

  const saveAndLeave = async (
    values: PrintJobFormValues,
    billAfterSave: string | null,
    cancelConfirmed = false
  ) => {
    // Cancelling never moves money, so a job holding an advance asks what happens to it first.
    if (!cancelConfirmed && job !== null && job.status !== PRINT_JOB_STATUS.CANCELLED) {
      if (values.status === PRINT_JOB_STATUS.CANCELLED && heldCents > 0) {
        setCancelAsk(values);
        setNestedOpen(true);
        return;
      }
    }
    if (!(await save(values))) return;
    onSaved();
    if (billAfterSave !== null) navigate(`${ROUTES.BILLING}?billPrint=${billAfterSave}`);
  };

  /** Saves and leaves the form; a refused save says why and keeps what was typed. */
  const handleSubmit = (...args: Parameters<typeof saveAndLeave>) =>
    saveAndLeave(...args).catch((error: unknown) =>
      notify.error({ title: t('Could not save the print job'), message: getErrorMessage(error) })
    );
  const billAfterSave = (values: PrintJobFormValues, jobId: string) => handleSubmit(values, jobId);

  /** Saves this order and leaves the form open, empty, for the same customer's next one. */
  const addAnother = async (values: PrintJobFormValues) => {
    try {
      if (!(await save(values))) return;
    } catch (error) {
      notify.error({ title: t('Could not save the print job'), message: getErrorMessage(error) });
      return;
    }
    advance.reset();
    const next = nextForSameCustomer(values);
    form.setValues(next);
    form.clearErrors();
    setOneLine(null);
    setLoadedOneLine(snapshot(null));
    setDrafts([]);
    setFrames([]);
    setLoaded({
      values: next,
      rows: rowsSignature([]),
      frames: snapshot([]),
      note: next.note,
    });
    setTried(false);
    form.getInputNode('jobType')?.focus();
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

  const statusOptions = Object.values(PRINT_JOB_STATUS).map((status: PrintJobStatus) => ({
    value: status,
    label: t(PRINT_JOB_STATUS_LABELS[status]),
    disabled: status === 'delivered' && handBackOff,
  }));

  return {
    form,
    drafts,
    setDrafts,
    oneLine,
    setOneLine,
    frames,
    setFrames,
    frameProblem,
    tried,
    nestedOpen,
    setNestedOpen,
    pickerOpen,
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
    setPickerOpen,
    dirty,
    focusFirstError,
    rework,
    workLocked,
    totals,
    workProblem,
    orderQuantity,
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

export type PrintJobEditor = ReturnType<typeof usePrintJobEditor>;
