import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Anchor, Button, Group, Stack, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconCalendarPlus,
  IconCash,
  IconChartPie,
  IconDeviceFloppy,
  IconFrame,
  IconNote,
  IconPrinter,
  IconShieldCheck,
  IconTool,
} from '@tabler/icons-react';
import { PRINT_JOB_STATUS, PRINT_JOB_STATUS_LABELS, ROUTES } from '@/constants';
import { PERMISSIONS } from '@/constants/permissions';
import { coverageLabel } from '@/features/warranties';
import { useTicketInvoice } from '@/features/billing/hooks/useTicketInvoice';
import type { Invoice } from '@/features/billing/types';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import {
  AnimatedTabs,
  DrawerAfter,
  DrawerCard,
  DrawerGrid,
  DrawerMain,
  DrawerRail,
  Figure,
  FooterDanger,
  FooterMain,
  JobFooter,
  JobSlipButton,
  KpiStrip,
  KpiTile,
  ListRow,
  type FooterAction,
} from '@/shared/components/drawer';
import { JobCustomerCard } from '@/features/customers/components/JobCustomerCard';
import { ItemCountBadge } from '@/shared/components/ticket-items/ItemCountBadge';
import { JobAdvances } from '@/features/advances';
import { JobWarrantiesPanel } from '@/shared/components/ticket-items/JobWarrantiesPanel';
import { useJobEarnings } from '@/shared/hooks/useJobEarnings';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { JobDeletedCard } from '@/shared/components/JobDeletedCard';
import { JobHero, JobHeroRow } from '@/shared/components/JobHero';
import { t } from '@/shared/i18n/t';
import { usePanelLinkState } from '@/shared/panelTrail';
import { jobDeleteBlock } from '@/shared/lib/jobDeleteBlock';
import { billBlocker } from '@/shared/lib/billBlocker';
import { formatDate, formatDateTime } from '@/shared/lib/date';
import { getErrorMessage } from '@/shared/lib/error';
import { PromisedDateTile } from '@/shared/components/PromisedDateTile';
import { getJobDueMeta } from '@/shared/lib/jobDueDate';
import { snapshot } from '@/shared/lib/jobPanelState';
import { canHandBack, nextPrintJobStatus, printJobStepLabel } from '@/shared/lib/jobStatusFlow';
import { formatMoney } from '@/shared/lib/money';
import { notify } from '@/shared/notify';
import { useUpdatePrintJob } from '../hooks/usePrintJobs';
import { printJobTypeLabel } from '../lib/jobTypeLabels';
import {
  draftsFromSaved,
  isRework,
  itemsProblem,
  toItemInputs,
  usePrintTotals,
  type PrintDraft,
} from '../lib/printItems';
import { printStepBlock } from '../lib/statusStep';
import type { PrintJob, PrintJobItem } from '../types';
import { PrintItemsEditor } from './PrintItemsEditor';
import { WantedFrames } from './WantedFrames';
import { JobOneLineField } from '@/shared/components/ticket-items/JobOneLineField';
import {
  oneLineDraft,
  oneLineProblem,
  toOneLine,
  type OneLineDraft,
} from '@/shared/components/ticket-items/jobOneLine';
import { JOB_STATUS_COLORS } from '@/styles/colors';

/** What the footer's buttons do; the panel that shows this view supplies them. */
export interface PrintJobDetailActions {
  onEdit: (job: PrintJob) => void;
  /** Opens the preview of the invoice that billed this job. */
  onPrintInvoice: (invoice: Invoice) => void;
  onBill: (job: PrintJob) => void;
  /** `null` when this person may not delete jobs. */
  onDelete: ((job: PrintJob) => void) | null;
}

/** What a line sells, in one short phrase. */
const sourceLine = (item: PrintJobItem): string => {
  switch (item.source.type) {
    case 'service':
      return t('Service fee');
    case 'outside':
      return `${t('Part')}: ${item.source.name}`;
    case 'stock':
      return item.source.serialNumber === undefined
        ? `${t('Part')}: ${item.source.productName}`
        : `${t('Part')}: ${item.source.productName} · ${item.source.serialNumber}`;
  }
};

const itemNetCents = (item: PrintJobItem): number =>
  item.quantity * item.unitPriceCents -
  (item.discount === undefined ? 0 : item.discount.amountCents);

const ItemList = ({ job }: { job: PrintJob }) => {
  if (job.items.length === 0) {
    return (
      <Text size="sm" c="dimmed" ta="center" py="md">
        {t('No items have been added yet.')}
      </Text>
    );
  }
  const rework = job.kind.kind === 'warranty_rework';
  return (
    <Stack gap="xs">
      <div>
        {job.items.map((item, index) => (
          <ListRow
            key={item.key}
            index={index}
            first={index === 0}
            icon={<IconTool size={20} style={{ color: 'var(--mantine-color-brand-mark)' }} />}
            title={item.description}
            meta={
              <>
                <div>{sourceLine(item)}</div>
                <div>
                  {rework
                    ? `${t('Quantity')} ${item.quantity}`
                    : `${item.quantity} × ${formatMoney(item.unitPriceCents)}`}
                </div>
                {item.warranty.coverage.kind !== 'none' && (
                  <div>{`${t('Warranty')}: ${coverageLabel(item.warranty.coverage)}`}</div>
                )}
              </>
            }
            trailing={
              <>
                <Text size="sm" fw={700} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {rework ? t('Free (warranty)') : formatMoney(itemNetCents(item))}
                </Text>
                {item.discount !== undefined && item.discount.amountCents > 0 && (
                  <Text size="xs" c="dimmed">
                    {`${t('Discount')} −${formatMoney(item.discount.amountCents)}`}
                  </Text>
                )}
              </>
            }
          />
        ))}
      </div>
      <Stack gap={4} pt="xs" style={{ borderTop: '1px solid var(--border)' }}>
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {t('Customer pays')}
          </Text>
          <Text size="sm" fw={700} style={{ fontVariantNumeric: 'tabular-nums' }}>
            {rework ? t('Free (warranty)') : formatMoney(job.priceCents)}
          </Text>
        </Group>
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            {t('Cost to shop')}
          </Text>
          <Text size="sm" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {formatMoney(job.costCents)}
          </Text>
        </Group>
      </Stack>
    </Stack>
  );
};

/**
 * The items card. Someone who may edit the job gets the editor right here (search, print
 * services, rows); saving sends only the items, so the full form shows them at once. Everyone
 * else, and a billed or handed-back job, gets the plain list.
 */
const ItemsPanel = ({
  job,
  framed,
  onUnsavedChange,
}: {
  job: PrintJob;
  framed: boolean;
  onUnsavedChange: (unsaved: boolean) => void;
}) => {
  const canWrite = useHasPermission(PERMISSIONS.PRINT_JOBS_WRITE);
  const update = useUpdatePrintJob();
  const rework = isRework(job.kind);
  // A billed job's items are locked, whether or not it has been handed back.
  const billed = job.billedInvoiceKey !== undefined;
  const editable =
    canWrite && job.status !== PRINT_JOB_STATUS.DELIVERED && !billed && job.deletion === undefined;
  const savedSignature = snapshot(job.items);
  const [loaded, setLoaded] = useState(() => ({
    signature: savedSignature,
    drafts: draftsFromSaved(job.items),
    version: job.version,
  }));
  const [drafts, setDrafts] = useState<PrintDraft[]>(loaded.drafts);
  const savedOneLine = snapshot(oneLineDraft(job.oneLine));
  const [loadedOneLine, setLoadedOneLine] = useState(savedOneLine);
  const [oneLine, setOneLine] = useState<OneLineDraft>(() => oneLineDraft(job.oneLine));
  const [tried, setTried] = useState(false);
  const totals = usePrintTotals(drafts, rework);

  const strip = (list: PrintDraft[]) => snapshot(list.map(({ uid: _uid, ...rest }) => rest));
  const itemsDirty = strip(drafts) !== strip(loaded.drafts);
  const oneLineDirty = snapshot(oneLine) !== loadedOneLine;
  const dirty = itemsDirty || oneLineDirty;
  // The panel around this card must not close, bill or move the job on over unsaved work.
  const unsaved = editable && dirty;
  useEffect(() => {
    onUnsavedChange(unsaved);
    return () => onUnsavedChange(false);
  }, [unsaved, onUnsavedChange]);
  if (loadedOneLine !== savedOneLine && !oneLineDirty) {
    setLoadedOneLine(savedOneLine);
    setOneLine(oneLineDraft(job.oneLine));
  }
  // The saved items changed (a save here, or in the full form) and nothing was typed: follow it.
  if (loaded.signature !== savedSignature && !itemsDirty) {
    const fresh = draftsFromSaved(job.items);
    setLoaded({ ...loaded, signature: savedSignature, drafts: fresh });
    setDrafts(fresh);
  }
  // A save names the version the rows on screen come from. That is the newest one while the saved
  // work is still what was loaded; once someone else changes the work, it stays behind and the
  // save is refused.
  if (
    loaded.version !== job.version &&
    loaded.signature === savedSignature &&
    loadedOneLine === savedOneLine
  ) {
    setLoaded({ ...loaded, version: job.version });
  }

  const frame = (count: number, body: ReactNode) =>
    framed ? (
      <DrawerCard
        label={t('Items')}
        icon={<IconTool size={14} />}
        action={<ItemCountBadge count={count} />}
      >
        {body}
      </DrawerCard>
    ) : (
      body
    );

  if (!editable) {
    return frame(
      job.items.length,
      <Stack gap="sm">
        <ItemList job={job} />
        {job.oneLine !== undefined && (
          <Text size="sm">{`${t('Printed as')}: ${job.oneLine.name} · ${coverageLabel(job.oneLine.warranty.coverage)}`}</Text>
        )}
        {billed && job.status !== PRINT_JOB_STATUS.DELIVERED && (
          <Text size="xs" c="dimmed">
            {t('Its items are locked. Void the invoice to change them.')}
          </Text>
        )}
      </Stack>
    );
  }

  const problem = itemsProblem(drafts, job.kind, job.status, totals);
  const save = async () => {
    setTried(true);
    if (problem !== null || (oneLineDirty && oneLineProblem(oneLine) !== null)) return;
    try {
      await update.mutateAsync({
        printJobKey: job.id,
        version: loaded.version,
        // Only what changed, so naming the line never fails because stock moved.
        input: {
          ...(itemsDirty && { items: toItemInputs(drafts, rework) }),
          ...(oneLineDirty && { oneLine: toOneLine(oneLine) }),
        },
      });
      notify.success({ title: t('Print Job Updated'), message: job.ticketNumber });
      setTried(false);
      // What was sent is now the saved items; the refreshed job then reloads the rows.
      setLoaded((now) => ({ ...now, drafts }));
      setLoadedOneLine(snapshot(oneLine));
    } catch (error: unknown) {
      notify.error({ title: t('Could not update the ticket'), message: getErrorMessage(error) });
    }
  };

  return frame(
    drafts.length,
    <Stack gap="md">
      <PrintItemsEditor
        drafts={drafts}
        onChange={setDrafts}
        rework={rework}
        readOnly={false}
        showProblems={tried}
        totals={totals}
        orderQuantity={job.quantity}
      />
      {tried && problem !== null && (
        <Text size="sm" c="error" role="alert">
          {problem}
        </Text>
      )}
      {!rework && (drafts.length > 0 || oneLine !== null) && (
        <JobOneLineField value={oneLine} onChange={setOneLine} showProblem={tried} />
      )}
      {dirty && (
        <Group justify="flex-end" gap="sm" pt="sm" style={{ borderTop: '1px solid var(--border)' }}>
          <Button
            variant="default"
            size="sm"
            disabled={update.isPending}
            onClick={() => {
              setDrafts(loaded.drafts);
              setOneLine(oneLineDraft(job.oneLine));
              setTried(false);
            }}
          >
            {t('Cancel')}
          </Button>
          <Button
            size="sm"
            loading={update.isPending}
            leftSection={<IconDeviceFloppy size={16} />}
            onClick={() => void save()}
          >
            {t('Save items')}
          </Button>
        </Group>
      )}
    </Stack>
  );
};

type Tab = 'items' | 'warranty';

/** The panel's body for a job: figures, hero, customer, details, the note and the items. */
export const PrintJobDetailView = ({
  job,
  onJobSlip,
  onNestedWindowChange,
  onUnsavedChange,
}: {
  job: PrintJob;
  /** `null` when this person may not print job slips. */
  onJobSlip: ((job: PrintJob) => void) | null;
  onNestedWindowChange: (open: boolean) => void;
  /** Says whether the work on screen has changes that are not saved. */
  onUnsavedChange: (unsaved: boolean) => void;
}) => {
  const navigate = useNavigate();
  const from = usePanelLinkState();
  const canViewWarranties = useHasPermission(PERMISSIONS.WARRANTIES_VIEW);
  const [tab, setTab] = useState<Tab>('items');
  const rework = job.kind.kind === 'warranty_rework';
  const priced = job.items.length > 0;
  const earnings = useJobEarnings({
    priceCents: priced ? job.priceCents : null,
    materialCostCents: job.costCents,
    splitType: job.splitType ?? null,
    splitValue: job.splitValue ?? 0,
  });
  // Nobody works to a deleted job's date any more.
  const due = job.deletion === undefined ? getJobDueMeta(job) : null;
  const showWarranties = canViewWarranties && job.status === PRINT_JOB_STATUS.DELIVERED && !rework;
  const activeTab: Tab = showWarranties ? tab : 'items';

  return (
    <DrawerGrid>
      <KpiStrip>
        <KpiTile
          icon={<IconCash size={16} />}
          color="brand"
          label={t('Amount')}
          info={
            rework
              ? t('This is a warranty rework, so the customer pays nothing.')
              : priced
                ? t('What the customer pays for this job.')
                : t('This job has no price yet. Add the work to see the amount.')
          }
        >
          {rework ? (
            <Figure value={t('Free')} color="ok" />
          ) : priced ? (
            <Figure value={formatMoney(job.priceCents)} color="brand" />
          ) : (
            <Figure value="—" color="idle" />
          )}
        </KpiTile>
        <KpiTile
          icon={<IconChartPie size={16} />}
          color="ok"
          label={t('Profit')}
          info={t(
            'The price of the job less what it cost the shop. The commission is not taken off here.'
          )}
        >
          {priced && earnings.data !== undefined ? (
            <Figure value={formatMoney(earnings.data.profitCents)} color="ok" />
          ) : (
            <Figure value="—" color="idle" />
          )}
        </KpiTile>
        <KpiTile
          icon={<IconCalendarPlus size={16} />}
          color="idle"
          label={t('Received date')}
          info={`${t('When the customer left this job with the shop:')} ${formatDateTime(job.createdAt)}`}
        >
          <Figure value={formatDate(job.createdAt)} color="idle" />
        </KpiTile>
        <PromisedDateTile promisedReadyAt={job.promisedReadyAt} due={due} />
      </KpiStrip>

      <DrawerRail>
        {job.deletion !== undefined && <JobDeletedCard deletion={job.deletion} />}
        <JobHero
          icon={<IconPrinter size={26} />}
          title={printJobTypeLabel(job.jobType)}
          ticketNumber={job.ticketNumber}
          status={{
            color: JOB_STATUS_COLORS[job.status],
            label: t(PRINT_JOB_STATUS_LABELS[job.status]),
          }}
          personLabel={t('Operator')}
          personName={job.assignedEmployeeName}
          due={due}
        >
          <JobHeroRow label={t('Quantity')}>{`${job.quantity} ${t('units')}`}</JobHeroRow>
          {job.billedInvoiceKey !== undefined && (
            <JobHeroRow label={t('Billed on')}>
              <Anchor
                component="button"
                type="button"
                inherit
                onClick={() =>
                  navigate(`${ROUTES.INVOICES}?invoiceKey=${job.billedInvoiceKey}`, { state: from })
                }
              >
                {job.billedInvoiceNumber}
              </Anchor>
            </JobHeroRow>
          )}
          {job.kind.kind === 'warranty_rework' && (
            <JobHeroRow label={t('Rework job')}>
              {`${t('Rework of')} ${job.kind.originalTicketNumber} · `}
              <Anchor
                component="button"
                type="button"
                inherit
                onClick={() => {
                  if (job.kind.kind !== 'warranty_rework') return;
                  navigate(`${ROUTES.WARRANTIES}?view=claims&claim=${job.kind.claimKey}`, {
                    state: from,
                  });
                }}
              >
                {job.kind.claimNumber}
              </Anchor>
            </JobHeroRow>
          )}
        </JobHero>

        <DrawerAfter>
          <JobCustomerCard customerKey={job.customerKey} customerName={job.customerName} />
        </DrawerAfter>

        {!rework && (
          <DrawerAfter>
            <JobAdvances
              customer={{ key: job.customerKey, name: job.customerName }}
              job={{
                kind: 'print_job',
                key: job.id,
                ticketNumber: job.ticketNumber,
                priceCents: job.priceCents,
              }}
              open={
                job.deletion === undefined &&
                job.billedInvoiceKey === undefined &&
                job.status !== PRINT_JOB_STATUS.DELIVERED &&
                job.status !== PRINT_JOB_STATUS.CANCELLED
              }
              onNestedWindowChange={onNestedWindowChange}
            />
          </DrawerAfter>
        )}

        <DrawerAfter>
          <Stack gap="md">
            {job.frames.length > 0 && (
              <DrawerCard label={t('Frames wanted')} icon={<IconFrame size={14} />}>
                <WantedFrames
                  frames={job.frames}
                  onChange={() => undefined}
                  readOnly
                  showProblems={false}
                />
              </DrawerCard>
            )}
            {job.note !== undefined && (
              <DrawerCard label={t('Note')} icon={<IconNote size={14} />}>
                <Text size="sm" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                  {job.note}
                </Text>
              </DrawerCard>
            )}
            {onJobSlip === null || job.deletion !== undefined ? null : (
              <JobSlipButton onClick={() => onJobSlip(job)} />
            )}
          </Stack>
        </DrawerAfter>
      </DrawerRail>

      <DrawerMain>
        {showWarranties ? (
          <AnimatedTabs<Tab>
            value={activeTab}
            onChange={setTab}
            tabs={[
              {
                value: 'items',
                label: t('Items'),
                icon: <IconTool size={16} />,
                count: job.items.length,
              },
              { value: 'warranty', label: t('Warranty'), icon: <IconShieldCheck size={16} /> },
            ]}
          >
            {(value) =>
              value === 'items' ? (
                <ItemsPanel job={job} framed={false} onUnsavedChange={onUnsavedChange} />
              ) : (
                <JobWarrantiesPanel
                  job={{ printJobKey: job.id }}
                  onNestedWindowChange={onNestedWindowChange}
                />
              )
            }
          </AnimatedTabs>
        ) : (
          <ItemsPanel job={job} framed onUnsavedChange={onUnsavedChange} />
        )}
      </DrawerMain>
    </DrawerGrid>
  );
};

/** The panel's pinned footer for a job: edit, invoice, bill and the next status. */
export const PrintJobDetailFooter = ({
  job,
  unsaved,
  onEdit,
  onPrintInvoice,
  onBill,
  onDelete,
}: PrintJobDetailActions & {
  job: PrintJob;
  /** The work above has changes that are not saved: billing or moving on would leave them out. */
  unsaved: boolean;
}) => {
  const invoice = useTicketInvoice(job.id);
  const update = useUpdatePrintJob();
  const canBill = billBlocker(job) === null;
  const next = nextPrintJobStatus(job.status);
  // An unbilled paid job leaves the shop through its bill, so it has no hand-over step.
  const step = next === PRINT_JOB_STATUS.DELIVERED && !canHandBack(job) ? null : next;
  const block = step === null ? null : printStepBlock(job, step);
  const [confirmingHandBack, setConfirmingHandBack] = useState(false);
  // A job billed with the hand-over later gets its warranties the day it is handed back.
  const warrantiesStartToday =
    job.billedInvoiceKey !== undefined &&
    job.items.some((item) => item.warranty.coverage.kind !== 'none');
  const confirmsHandBack = step === PRINT_JOB_STATUS.DELIVERED && warrantiesStartToday;

  const moveOn = async () => {
    if (step === null) return;
    try {
      await update.mutateAsync({
        printJobKey: job.id,
        version: job.version,
        input: { status: step },
      });
      notify.success({
        title: t('Print Job Updated'),
        message: `${job.ticketNumber}: ${t(PRINT_JOB_STATUS_LABELS[step])}`,
      });
    } catch (error: unknown) {
      notify.error({ title: t('Could not update the ticket'), message: getErrorMessage(error) });
    }
  };

  /** Runs `action`, or asks for the work to be saved first. */
  const afterSaving = (action: () => void) => {
    if (unsaved) {
      notify.warning({
        title: t('Save your changes first'),
        message: t('Press Save items or Cancel, then try again.'),
      });
      return;
    }
    action();
  };

  const tools: FooterAction[] = [
    {
      id: 'edit',
      label: t('Edit'),
      onClick: () => onEdit(job),
    },
    ...(invoice === null
      ? []
      : [
          {
            id: 'print-invoice',
            label: t('Print invoice'),
            onClick: () => onPrintInvoice(invoice),
          },
        ]),
  ];

  let main: ReactNode = null;
  if (canBill) {
    main = (
      <FooterMain
        label={t('Bill')}
        icon={<IconArrowRight size={16} />}
        iconSide="right"
        color="brand"
        onClick={() => afterSaving(() => onBill(job))}
        logId="print-jobs.bill"
      />
    );
  } else if (step !== null) {
    main = (
      <FooterMain
        label={printJobStepLabel(step)}
        icon={<IconArrowRight size={16} />}
        iconSide="right"
        color={JOB_STATUS_COLORS[step]}
        loading={update.isPending}
        blockedMessage={block === null ? undefined : block}
        onClick={() =>
          afterSaving(() => (confirmsHandBack ? setConfirmingHandBack(true) : void moveOn()))
        }
        logId="print-jobs.next-status"
      />
    );
  }

  return (
    <>
      <JobFooter
        danger={
          onDelete === null ? null : (
            <FooterDanger
              label={t('Delete')}
              blockedMessage={jobDeleteBlock(job)}
              onClick={() => afterSaving(() => onDelete(job))}
              logId="print-jobs.open-delete"
            />
          )
        }
        tools={tools}
        main={main}
      />
      <ConfirmDialog
        opened={confirmingHandBack}
        onClose={() => setConfirmingHandBack(false)}
        onConfirm={() => {
          setConfirmingHandBack(false);
          void moveOn();
        }}
        title={t('Did the customer collect it?')}
        confirmLabel={t('Customer collected it')}
        confirmColor="ok"
        loading={update.isPending}
        zIndex={400}
      >
        {`${job.ticketNumber} · ${job.customerName}. ${t('Its warranties start today.')}`}
      </ConfirmDialog>
    </>
  );
};
