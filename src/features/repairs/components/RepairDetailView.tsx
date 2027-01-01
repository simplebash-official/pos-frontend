import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Anchor, Button, Group, Stack, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconCalendarPlus,
  IconCash,
  IconChartPie,
  IconDeviceFloppy,
  IconShieldCheck,
  IconTool,
} from '@tabler/icons-react';
import { JOB_STATUS, JOB_STATUS_LABELS, ROUTES } from '@/constants';
import { PERMISSIONS } from '@/constants/permissions';
import { ItemCountBadge } from '@/shared/components/ticket-items/ItemCountBadge';
import { JobAdvances } from '@/features/advances';
import { JobWarrantiesPanel } from '@/shared/components/ticket-items/JobWarrantiesPanel';
import { coverageLabel } from '@/features/warranties';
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
import { useTicketInvoice } from '@/features/billing/hooks/useTicketInvoice';
import type { Invoice } from '@/features/billing/types';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { JobCustomerCard } from '@/features/customers/components/JobCustomerCard';
import { useJobEarnings } from '@/shared/hooks/useJobEarnings';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { JobDeletedCard } from '@/shared/components/JobDeletedCard';
import { JobHero, JobHeroRow } from '@/shared/components/JobHero';
import { t } from '@/shared/i18n/t';
import { usePanelLinkState } from '@/shared/panelTrail';
import { jobDeleteBlock } from '@/shared/lib/jobDeleteBlock';
import { formatDate, formatDateTime } from '@/shared/lib/date';
import { PromisedDateTile } from '@/shared/components/PromisedDateTile';
import { getJobDueMeta } from '@/shared/lib/jobDueDate';
import { canHandBack, nextStatus, stepLabel } from '@/shared/lib/jobStatusFlow';
import { getErrorMessage } from '@/shared/lib/error';
import { formatMoney } from '@/shared/lib/money';
import { snapshot } from '@/shared/lib/jobPanelState';
import { notify } from '@/shared/notify';
import { billBlocker } from '../lib/billable';
import {
  itemsFromSaved,
  countItems,
  itemsProblem,
  toItemInputs,
  useRepairTotals,
  type ItemDraft,
} from '../lib/repairItems';
import { repairStepBlock } from '../lib/statusStep';
import { useUpdateRepairJob } from '../hooks/useRepairs';
import type { RepairItem, RepairJob } from '../types';
import { RepairItemsEditor } from './RepairItemsEditor';
import { JobOneLineField } from '@/shared/components/ticket-items/JobOneLineField';
import {
  oneLineDraft,
  oneLineProblem,
  toOneLine,
  type OneLineDraft,
} from '@/shared/components/ticket-items/jobOneLine';
import { JOB_STATUS_COLORS } from '@/styles/colors';

type Tab = 'work' | 'warranty';

/** What the footer's buttons do; the panel that shows this view supplies them. */
export interface RepairDetailActions {
  onEdit: (job: RepairJob) => void;
  /** Opens the preview of the invoice that billed this job. */
  onPrintInvoice: (invoice: Invoice) => void;
  onBill: (job: RepairJob) => void;
  /** `null` when this person may not delete jobs. */
  onDelete: ((job: RepairJob) => void) | null;
}

const itemNetCents = (item: RepairItem) =>
  item.laborCents + item.partCents - (item.discount === undefined ? 0 : item.discount.amountCents);

const partLine = (item: RepairItem): string | null => {
  if (item.part === undefined) return null;
  if (item.part.source === 'outside') return item.part.name;
  return item.part.serialNumber === undefined
    ? item.part.productName
    : `${item.part.productName} · ${item.part.serialNumber}`;
};

const WorkList = ({ job }: { job: RepairJob }) => {
  if (job.items.length === 0) {
    return (
      <Text size="sm" c="dimmed" ta="center" py="md">
        {t('No work has been added yet.')}
      </Text>
    );
  }
  const rework = job.kind.kind === 'warranty_rework';
  return (
    <Stack gap="xs">
      <div>
        {job.items.map((item, index) => {
          const part = partLine(item);
          const warranty =
            item.warranty.coverage.kind === 'none' ? null : coverageLabel(item.warranty.coverage);
          return (
            <ListRow
              key={item.key}
              index={index}
              first={index === 0}
              icon={<IconTool size={20} style={{ color: 'var(--mantine-color-brand-mark)' }} />}
              title={item.description}
              meta={
                <>
                  {part !== null && <div>{`${t('Part')}: ${part}`}</div>}
                  {warranty !== null && <div>{`${t('Warranty')}: ${warranty}`}</div>}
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
          );
        })}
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
 * The work card. Someone who may edit the ticket gets the parts-and-fees editor right here
 * (search, rows); saving sends only the items, so the full form shows them at once.
 * Everyone else, and a handed-back ticket, gets the plain list.
 */
const WorkPanel = ({
  job,
  card,
  onNestedWindowChange,
  onUnsavedChange,
}: {
  job: RepairJob;
  /** The title of the card to wrap the work in, with the item count at its right; `null` when a tab already holds it. */
  card: { label: string; icon: ReactNode } | null;
  onNestedWindowChange: (open: boolean) => void;
  onUnsavedChange: (unsaved: boolean) => void;
}) => {
  const canWrite = useHasPermission(PERMISSIONS.REPAIRS_WRITE);
  const update = useUpdateRepairJob();
  const rework = job.kind.kind === 'warranty_rework';
  // A billed job's work is locked, whether or not it has been handed back.
  const billed = job.billedInvoiceKey !== undefined;
  const editable =
    canWrite && job.status !== JOB_STATUS.DELIVERED && !billed && job.deletion === undefined;
  const savedSignature = snapshot(job.items);
  const [loaded, setLoaded] = useState(() => ({
    signature: savedSignature,
    drafts: itemsFromSaved(job.items),
    version: job.version,
  }));
  const [drafts, setDrafts] = useState<ItemDraft[]>(loaded.drafts);
  const savedOneLine = snapshot(oneLineDraft(job.oneLine));
  const [loadedOneLine, setLoadedOneLine] = useState(savedOneLine);
  const [oneLine, setOneLine] = useState<OneLineDraft>(() => oneLineDraft(job.oneLine));
  const [tried, setTried] = useState(false);
  const totals = useRepairTotals(drafts, rework);

  const strip = (list: ItemDraft[]) => snapshot(list.map(({ uid: _uid, ...rest }) => rest));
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
  // The saved work changed (a save here, or in the full form) and nothing was typed: follow it.
  if (loaded.signature !== savedSignature && !itemsDirty) {
    const fresh = itemsFromSaved(job.items);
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

  const framed = (count: number, body: ReactNode) =>
    card === null ? (
      body
    ) : (
      <DrawerCard label={card.label} icon={card.icon} action={<ItemCountBadge count={count} />}>
        {body}
      </DrawerCard>
    );

  if (!editable) {
    return framed(
      countItems(itemsFromSaved(job.items)),
      <Stack gap="sm">
        <WorkList job={job} />
        {job.oneLine !== undefined && (
          <Text size="sm">{`${t('Printed as')}: ${job.oneLine.name} · ${coverageLabel(job.oneLine.warranty.coverage)}`}</Text>
        )}
        {billed && job.status !== JOB_STATUS.DELIVERED && (
          <Text size="xs" c="dimmed">
            {t('Its work is locked. Void the invoice to change it.')}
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
        repairKey: job.id,
        version: loaded.version,
        // Only what changed, so naming the line never fails because stock moved.
        input: {
          ...(itemsDirty && { items: toItemInputs(drafts, rework) }),
          ...(oneLineDirty && { oneLine: toOneLine(oneLine) }),
        },
      });
      notify.success({ title: t('Repair Ticket Updated'), message: job.ticketNumber });
      setTried(false);
      // What was sent is now the saved work; the refreshed job then reloads the rows.
      setLoaded((now) => ({ ...now, drafts }));
      setLoadedOneLine(snapshot(oneLine));
    } catch (error: unknown) {
      notify.error({ title: t('Could not update the ticket'), message: getErrorMessage(error) });
    }
  };

  return framed(
    countItems(drafts),
    <Stack gap="md">
      <RepairItemsEditor
        drafts={drafts}
        onChange={setDrafts}
        rework={rework}
        readOnly={false}
        showProblems={tried}
        totals={totals}
        onNestedWindowChange={onNestedWindowChange}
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
            {t('Save work')}
          </Button>
        </Group>
      )}
    </Stack>
  );
};

/** The panel's body for a job: figures, hero, customer, details and the work. */
export const RepairDetailView = ({
  job,
  onJobSlip,
  onNestedWindowChange,
  onUnsavedChange,
}: {
  job: RepairJob;
  /** `null` when this person may not print job slips. */
  onJobSlip: ((job: RepairJob) => void) | null;
  onNestedWindowChange: (open: boolean) => void;
  /** Says whether the work on screen has changes that are not saved. */
  onUnsavedChange: (unsaved: boolean) => void;
}) => {
  const navigate = useNavigate();
  const from = usePanelLinkState();
  const canViewWarranties = useHasPermission(PERMISSIONS.WARRANTIES_VIEW);
  const [tab, setTab] = useState<Tab>('work');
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
  const showWarranties = canViewWarranties && job.status === JOB_STATUS.DELIVERED && !rework;
  const activeTab: Tab = showWarranties ? tab : 'work';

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
          icon={<IconTool size={26} />}
          title={job.deviceModel}
          ticketNumber={job.ticketNumber}
          status={{
            color: JOB_STATUS_COLORS[job.status],
            label: t(JOB_STATUS_LABELS[job.status]),
          }}
          personLabel={t('Technician')}
          personName={job.assignedEmployeeName}
          due={due}
        >
          <JobHeroRow label={t('Problem')}>
            <span style={{ whiteSpace: 'pre-wrap' }}>{job.issueDescription}</span>
          </JobHeroRow>
          {job.serialNumber !== undefined && (
            <JobHeroRow label={t('Serial or IMEI')}>{job.serialNumber}</JobHeroRow>
          )}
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
                kind: 'repair',
                key: job.id,
                ticketNumber: job.ticketNumber,
                priceCents: job.priceCents,
              }}
              open={
                job.deletion === undefined &&
                job.billedInvoiceKey === undefined &&
                job.status !== JOB_STATUS.DELIVERED &&
                job.status !== JOB_STATUS.CANCELLED
              }
              onNestedWindowChange={onNestedWindowChange}
            />
          </DrawerAfter>
        )}

        <DrawerAfter>
          <Stack gap="md">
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
                value: 'work',
                label: t('Work'),
                icon: <IconTool size={16} />,
                count: job.items.length,
              },
              { value: 'warranty', label: t('Warranty'), icon: <IconShieldCheck size={16} /> },
            ]}
          >
            {(value) =>
              value === 'work' ? (
                <WorkPanel
                  job={job}
                  card={null}
                  onNestedWindowChange={onNestedWindowChange}
                  onUnsavedChange={onUnsavedChange}
                />
              ) : (
                <JobWarrantiesPanel
                  job={{ repairKey: job.id }}
                  onNestedWindowChange={onNestedWindowChange}
                />
              )
            }
          </AnimatedTabs>
        ) : (
          <WorkPanel
            job={job}
            card={{ label: t('Work'), icon: <IconTool size={14} /> }}
            onNestedWindowChange={onNestedWindowChange}
            onUnsavedChange={onUnsavedChange}
          />
        )}
      </DrawerMain>
    </DrawerGrid>
  );
};

/** The panel's pinned footer for a job: edit, invoice, bill and the next status. */
export const RepairDetailFooter = ({
  job,
  unsaved,
  onEdit,
  onPrintInvoice,
  onBill,
  onDelete,
}: RepairDetailActions & {
  job: RepairJob;
  /** The work above has changes that are not saved: billing or moving on would leave them out. */
  unsaved: boolean;
}) => {
  const invoice = useTicketInvoice(job.id);
  const update = useUpdateRepairJob();
  const canBill = billBlocker(job) === null;
  const next = nextStatus(job.status);
  // An unbilled paid job leaves the shop through its bill, so it has no hand-over step.
  const step = next === JOB_STATUS.DELIVERED && !canHandBack(job) ? null : next;
  const block = step === null ? null : repairStepBlock(job, step);
  const [confirmingHandBack, setConfirmingHandBack] = useState(false);
  // A job billed with the hand-over later gets its warranties the day it is handed back.
  const warrantiesStartToday =
    job.billedInvoiceKey !== undefined &&
    job.items.some((item) => item.warranty.coverage.kind !== 'none');
  const confirmsHandBack = step === JOB_STATUS.DELIVERED && warrantiesStartToday;

  const moveOn = async () => {
    if (step === null) return;
    try {
      await update.mutateAsync({
        repairKey: job.id,
        version: job.version,
        input: { status: step },
      });
      notify.success({
        title: t('Repair Ticket Updated'),
        message: `${job.ticketNumber}: ${t(JOB_STATUS_LABELS[step])}`,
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
        message: t('Press Save work or Cancel, then try again.'),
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
        logId="repairs.bill"
      />
    );
  } else if (step !== null) {
    main = (
      <FooterMain
        label={stepLabel(step)}
        icon={<IconArrowRight size={16} />}
        iconSide="right"
        color={JOB_STATUS_COLORS[step]}
        loading={update.isPending}
        blockedMessage={block === null ? undefined : block}
        onClick={() =>
          afterSaving(() => (confirmsHandBack ? setConfirmingHandBack(true) : void moveOn()))
        }
        logId="repairs.next-status"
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
              logId="repairs.open-delete"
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
