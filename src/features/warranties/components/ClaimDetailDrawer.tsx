import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Anchor, Badge, Button, Center, Group, Loader, Stack, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconBox,
  IconBuildingStore,
  IconCamera,
  IconClipboardCheck,
  IconClockHour4,
  IconGavel,
  IconPhone,
  IconPrinter,
  IconReceiptRefund,
  IconShieldCheck,
  IconSearch,
  IconTool,
  IconTruckDelivery,
  IconUser,
} from '@tabler/icons-react';
import { ReceiptPhotosModal } from '@/features/attachments/components/ReceiptPhotosModal';
import { PERMISSIONS } from '@/constants/permissions';
import { jobLink } from '@/features/jobs/lib/jobsView';
import {
  DrawerAfter,
  DrawerCard,
  DrawerFooter,
  DrawerGrid,
  DrawerHero,
  DrawerMain,
  DrawerRail,
  Figure,
  InfoRow,
  KpiStrip,
  KpiTile,
  RichDrawer,
} from '@/shared/components/drawer';
import { useCanSelfApprove, useHasPermission } from '@/shared/hooks/usePermissions';
import { ROUTES } from '@/constants/routes';
import { t } from '@/shared/i18n/t';
import {
  PanelPlaceProvider,
  usePanelAddress,
  usePanelPlace,
  type PanelBack,
  type PanelLinkState,
} from '@/shared/panelTrail';
import { formatDate } from '@/shared/lib/date';
import { getErrorMessage } from '@/shared/lib/error';
import { useClaim } from '../hooks/useClaims';
import { useWarranty } from '../hooks/useWarranties';
import {
  ageLabel,
  claimActions,
  claimStatusLook,
  decisionLabel,
  needsAttention,
  outcomeLabel,
  refundPath,
  tickedChecks,
  type ClaimAction,
} from '../lib/claimView';
import type { WarrantyClaim } from '../types';
import { ClaimStepDialog, type DialogAction } from './ClaimStepDialog';
import { ClaimTimeline } from './ClaimTimeline';
import { ACCENT } from '@/styles/colors';
import { formatPhone } from '@/shared/lib/phone';

const ACTION_LABEL: Record<ClaimAction, string> = {
  inspect: 'Inspect',
  decide: 'Decide',
  reject: 'Reject the claim',
  sendToSupplier: 'Send to the supplier',
  supplierReturn: 'Back from the supplier',
  resolve: 'Finish the claim',
  refund: 'Give the refund',
  return: 'Give it back',
  paidRepair: 'Make a paid repair job',
  paidPrintJob: 'Make a paid print job',
  rework: 'Open the rework job',
};

type Loaded =
  | { kind: 'loading' }
  | { kind: 'failed'; message: string }
  | { kind: 'ready'; claim: WarrantyClaim };

export interface ClaimDetailDrawerProps {
  /** The `wcl_` key to show; `null` while closed. */
  claimKey: string | null;
  onClose: () => void;
  /** Where the person came from; `null` when the claim was opened from the page. */
  back: PanelBack | null;
  /** Shows the claimed warranty instead of this claim. */
  onOpenWarranty: (warrantyKey: string, from: PanelLinkState) => void;
}

/**
 * One claim: where it is (timeline), what came in, what was found and decided, the supplier trip
 * and the outcome. The next steps are the footer's buttons; each opens its own window.
 */
export const ClaimDetailDrawer = ({
  claimKey,
  onClose,
  back,
  onOpenWarranty,
}: ClaimDetailDrawerProps) => {
  const navigate = useNavigate();
  const query = useClaim(claimKey);
  const claim = query.data;
  const address = usePanelAddress(ROUTES.WARRANTIES);
  const place = usePanelPlace(
    claim === undefined ? null : { to: address('claim', claim.key), name: claim.claimNumber },
    back
  );
  const warranty = useWarranty(claim === undefined ? null : claim.warrantyKey);
  const canRecord = useHasPermission(PERMISSIONS.WARRANTY_CLAIMS_RECORD);
  const selfApproves = useCanSelfApprove();
  const canRepair = useHasPermission(PERMISSIONS.REPAIRS_WRITE);
  const canPrint = useHasPermission(PERMISSIONS.PRINT_JOBS_WRITE);
  const canSeePhotos = useHasPermission(PERMISSIONS.ATTACHMENTS_VIEW);
  const [dialog, setDialog] = useState<DialogAction | null>(null);
  const [photosOpen, setPhotosOpen] = useState(false);

  const data: Loaded | null =
    claimKey === null
      ? null
      : claim !== undefined
        ? { kind: 'ready', claim }
        : query.isError
          ? { kind: 'failed', message: getErrorMessage(query.error) }
          : { kind: 'loading' };

  const start = (action: ClaimAction, current: WarrantyClaim) => {
    if (action === 'refund') {
      navigate(refundPath(current), { state: place });
      return;
    }
    setDialog(action);
  };

  const claimed = warranty.data === undefined ? null : warranty.data.warranty;
  const source = claimed === null ? null : claimed.sourceType;
  // Opening a job, paid or rework, also needs the right to change that kind of job.
  const allowed = (action: ClaimAction) => {
    if (!canRecord) return false;
    switch (action) {
      case 'paidRepair':
        return canRepair;
      case 'paidPrintJob':
        return canPrint;
      case 'rework':
        return source === 'print' ? canPrint : canRepair;
      default:
        return true;
    }
  };

  return (
    <PanelPlaceProvider value={place}>
      <RichDrawer<Loaded>
        data={data}
        opened={claimKey !== null}
        onClose={onClose}
        back={back}
        // Escape closes the window on top (a step, the photos), never the drawer under it.
        closeOnEscape={dialog === null && !photosOpen}
        width="wide"
        title={{
          icon: <IconClipboardCheck size={20} />,
          text: t('Warranty claim'),
          subtitle: t('What came in, what was decided, what happens next'),
        }}
        footer={(loaded) => {
          if (loaded.kind !== 'ready') {
            return (
              <DrawerFooter>
                <Button variant="default" onClick={onClose}>
                  {t('Close')}
                </Button>
              </DrawerFooter>
            );
          }
          const actions = claimActions(loaded.claim, claimed).filter(allowed);
          return (
            <DrawerFooter
              start={
                canSeePhotos ? (
                  <Button
                    variant="default"
                    leftSection={<IconCamera size={16} />}
                    onClick={() => setPhotosOpen(true)}
                  >
                    {t('Photos')}
                  </Button>
                ) : undefined
              }
            >
              <Button
                variant="default"
                leftSection={<IconShieldCheck size={16} />}
                onClick={() => onOpenWarranty(loaded.claim.warrantyKey, place)}
              >
                {t('Warranty')}
              </Button>
              {actions.map((action, index) => (
                <Button
                  key={action}
                  variant={index === 0 ? 'filled' : 'default'}
                  onClick={() => start(action, loaded.claim)}
                  disabled={warranty.data === undefined}
                  data-log-id={`warranties.claim.${action}`}
                >
                  {t(ACTION_LABEL[action])}
                </Button>
              ))}
            </DrawerFooter>
          );
        }}
      >
        {(loaded) => {
          if (loaded.kind === 'loading') {
            return (
              <Center py="xl">
                <Loader size="sm" />
              </Center>
            );
          }
          if (loaded.kind === 'failed') {
            return (
              <Alert color="error" icon={<IconAlertTriangle size={18} />}>
                {loaded.message}
              </Alert>
            );
          }
          const c = loaded.claim;
          const { reworkRepairKey, reworkPrintJobKey } = c;
          const look = claimStatusLook(c.status);
          const checks =
            c.conditions && c.conditions.length > 0 ? c.conditions : tickedChecks(c.voidChecks);
          const slow = needsAttention(c);
          return (
            <DrawerGrid>
              <KpiStrip>
                <KpiTile
                  icon={<IconClockHour4 size={16} />}
                  color={slow ? 'warn' : 'brand'}
                  label={t('Waiting')}
                  info={t(
                    'How long ago the item came in. It turns orange when it is taking too long.'
                  )}
                >
                  <Figure value={ageLabel(c.ageDays)} color={slow ? 'warn' : 'brand'} />
                </KpiTile>
                <KpiTile
                  icon={<IconGavel size={16} />}
                  color={ACCENT.claim}
                  label={t('Decision')}
                  info={
                    c.decision === undefined && !selfApproves
                      ? t('What the shop will do about the claim. A manager decides.')
                      : t(
                          'What the shop will do about the claim: repair, replace, refund or reject.'
                        )
                  }
                >
                  <Figure
                    value={c.decision === undefined ? t('Not yet') : decisionLabel(c.decision)}
                    color={ACCENT.claim}
                  />
                </KpiTile>
                <KpiTile
                  icon={<IconTool size={16} />}
                  color="ok"
                  label={t('Technician')}
                  info={t('Who is looking at the item.')}
                >
                  <Figure
                    value={
                      c.assignedEmployeeName === undefined
                        ? t('Nobody yet')
                        : c.assignedEmployeeName
                    }
                    color="ok"
                  />
                </KpiTile>
              </KpiStrip>

              <DrawerRail>
                <DrawerHero
                  accent={look.color}
                  icon={<IconClipboardCheck size={32} />}
                  eyebrow={c.claimNumber}
                  status={look}
                  title={c.itemName}
                  subtitle={
                    <>
                      {c.serialNumber !== undefined && (
                        <div style={{ fontFamily: 'var(--mantine-font-family-monospace)' }}>
                          {c.serialNumber}
                        </div>
                      )}
                      {(c.quantity ?? 1) > 1 && (
                        <div>
                          {c.quantity} {t('units claimed')}
                        </div>
                      )}
                      <div>
                        {c.warrantyNumber} ·{' '}
                        <Anchor
                          component="a"
                          href={`/invoices?invoiceKey=${c.invoiceKey}`}
                          size="xs"
                          fw={600}
                        >
                          {c.invoiceNumber}
                        </Anchor>
                      </div>
                    </>
                  }
                />
                <DrawerAfter>
                  <DrawerCard label={t('Customer')} icon={<IconUser size={14} />}>
                    <InfoRow icon={<IconUser size={14} />} label={t('Name')}>
                      {c.customerName === undefined ? t('Walk-in customer') : c.customerName}
                    </InfoRow>
                    {c.customerPhone !== undefined && (
                      <InfoRow icon={<IconPhone size={14} />} label={t('Phone')}>
                        {formatPhone(c.customerPhone)}
                      </InfoRow>
                    )}
                  </DrawerCard>
                </DrawerAfter>
              </DrawerRail>

              <DrawerMain>
                {c.supplierOverdue && c.supplier !== undefined && (
                  <Alert
                    color="warn"
                    icon={<IconAlertTriangle size={18} />}
                    title={t('The supplier is late')}
                  >
                    {`${c.supplier.supplierName} ${t('said it would be back on')} ${formatDate(
                      c.supplier.expectedBackOn as string
                    )}.`}
                  </Alert>
                )}
                <DrawerCard label={t('Progress')} icon={<IconClockHour4 size={14} />}>
                  <ClaimTimeline claim={c} />
                </DrawerCard>

                <DrawerCard label={t('What came in')} icon={<IconSearch size={14} />}>
                  <Stack gap="xs">
                    {(c.quantity ?? 1) > 1 && (
                      <InfoRow icon={<IconBox size={14} />} label={t('Units claimed')}>
                        {c.quantity}
                      </InfoRow>
                    )}
                    <InfoRow icon={<IconAlertTriangle size={14} />} label={t('The fault')} stacked>
                      {c.issueDescription}
                    </InfoRow>
                    <InfoRow icon={<IconSearch size={14} />} label={t('Seen on it')} stacked>
                      {checks.length === 0 ? (
                        <Text size="sm" c="dimmed">
                          {t('Nothing; it looked fine')}
                        </Text>
                      ) : (
                        <Group gap="xs" wrap="wrap" mt={4}>
                          {checks.map((item) => (
                            <Badge key={item} color="warn" variant="light" size="sm">
                              {item}
                            </Badge>
                          ))}
                        </Group>
                      )}
                    </InfoRow>
                    {c.inspectionNotes !== undefined && (
                      <InfoRow
                        icon={<IconTool size={14} />}
                        label={t('Found when inspected')}
                        stacked
                      >
                        {c.inspectionNotes}
                      </InfoRow>
                    )}
                  </Stack>
                </DrawerCard>

                {(c.decision !== undefined || c.expiredOverrideByName !== undefined) && (
                  <DrawerCard label={t('Decision')} icon={<IconGavel size={14} />}>
                    <Stack gap="xs">
                      {c.expiredOverrideByName !== undefined && (
                        <InfoRow
                          icon={<IconShieldCheck size={14} />}
                          label={t('Ended warranty accepted by')}
                        >
                          {c.expiredOverrideByName}
                        </InfoRow>
                      )}
                      {c.decision !== undefined && (
                        <InfoRow icon={<IconGavel size={14} />} label={t('Decided')}>
                          {decisionLabel(c.decision)}
                        </InfoRow>
                      )}
                      {c.decidedByName !== undefined && (
                        <InfoRow icon={<IconUser size={14} />} label={t('Decided by')}>
                          {c.decidedByName}
                        </InfoRow>
                      )}
                      {c.decisionReason !== undefined && (
                        <InfoRow icon={<IconGavel size={14} />} label={t('Why')} stacked>
                          {c.decisionReason}
                        </InfoRow>
                      )}
                    </Stack>
                  </DrawerCard>
                )}

                {c.supplier !== undefined && (
                  <DrawerCard label={t('Supplier')} icon={<IconTruckDelivery size={14} />}>
                    <Stack gap="xs">
                      <InfoRow icon={<IconBuildingStore size={14} />} label={t('Sent to')}>
                        {c.supplier.supplierName}
                      </InfoRow>
                      <InfoRow icon={<IconTruckDelivery size={14} />} label={t('Sent on')}>
                        {formatDate(c.supplier.sentOn)}
                      </InfoRow>
                      {c.supplier.reference !== undefined && (
                        <InfoRow
                          icon={<IconClipboardCheck size={14} />}
                          label={t('Their number')}
                          mono
                        >
                          {c.supplier.reference}
                        </InfoRow>
                      )}
                      {c.supplier.expectedBackOn !== undefined && (
                        <InfoRow icon={<IconClockHour4 size={14} />} label={t('Expected back')}>
                          {formatDate(c.supplier.expectedBackOn)}
                        </InfoRow>
                      )}
                      {c.supplier.receivedBackOn !== undefined && (
                        <InfoRow icon={<IconTruckDelivery size={14} />} label={t('Came back')}>
                          {formatDate(c.supplier.receivedBackOn)}
                        </InfoRow>
                      )}
                      {c.supplier.outcome !== undefined && (
                        <InfoRow icon={<IconTool size={14} />} label={t('What they did')}>
                          {outcomeLabel(c.supplier.outcome)}
                        </InfoRow>
                      )}
                      {c.supplier.note !== undefined && (
                        <InfoRow icon={<IconClipboardCheck size={14} />} label={t('Note')} stacked>
                          {c.supplier.note}
                        </InfoRow>
                      )}
                    </Stack>
                  </DrawerCard>
                )}

                {(c.resolutionNote !== undefined ||
                  c.replacementSerialNumber !== undefined ||
                  c.creditNoteKey !== undefined ||
                  c.paidRepairNumber !== undefined ||
                  c.reworkRepairNumber !== undefined ||
                  c.paidPrintJobNumber !== undefined ||
                  c.reworkPrintJobNumber !== undefined) && (
                  <DrawerCard label={t('Outcome')} icon={<IconReceiptRefund size={14} />}>
                    <Stack gap="xs">
                      {c.replacementSerialNumber !== undefined && (
                        <InfoRow icon={<IconShieldCheck size={14} />} label={t('New unit')} mono>
                          {c.replacementSerialNumber}
                        </InfoRow>
                      )}
                      {c.creditNoteKey !== undefined && (
                        <InfoRow icon={<IconReceiptRefund size={14} />} label={t('Refund')}>
                          {t('Given with a credit note')}
                        </InfoRow>
                      )}
                      {reworkRepairKey !== undefined && c.reworkRepairNumber !== undefined && (
                        <InfoRow icon={<IconTool size={14} />} label={t('Rework job')} mono>
                          <Anchor
                            component="button"
                            type="button"
                            size="sm"
                            ff="monospace"
                            onClick={() => navigate(jobLink(reworkRepairKey), { state: place })}
                          >
                            {c.reworkRepairNumber}
                          </Anchor>
                        </InfoRow>
                      )}
                      {reworkPrintJobKey !== undefined && c.reworkPrintJobNumber !== undefined && (
                        <InfoRow icon={<IconPrinter size={14} />} label={t('Rework job')} mono>
                          <Anchor
                            component="button"
                            type="button"
                            size="sm"
                            ff="monospace"
                            onClick={() => navigate(jobLink(reworkPrintJobKey), { state: place })}
                          >
                            {c.reworkPrintJobNumber}
                          </Anchor>
                        </InfoRow>
                      )}
                      {c.paidPrintJobNumber !== undefined && (
                        <InfoRow icon={<IconPrinter size={14} />} label={t('Paid print job')} mono>
                          {c.paidPrintJobNumber}
                        </InfoRow>
                      )}
                      {c.paidRepairNumber !== undefined && (
                        <InfoRow icon={<IconTool size={14} />} label={t('Paid repair job')} mono>
                          {c.paidRepairNumber}
                        </InfoRow>
                      )}
                      {c.resolutionNote !== undefined && (
                        <InfoRow icon={<IconClipboardCheck size={14} />} label={t('Note')} stacked>
                          {c.resolutionNote}
                        </InfoRow>
                      )}
                    </Stack>
                  </DrawerCard>
                )}
                {c.status === 'returned' && (
                  <Text size="xs" c="dimmed" ta="center">
                    {`${t('Given back on')} ${formatDate(c.returnedOn as string)}`}
                  </Text>
                )}
              </DrawerMain>
            </DrawerGrid>
          );
        }}
      </RichDrawer>

      {claim !== undefined && dialog !== null && warranty.data !== undefined && (
        <ClaimStepDialog
          claim={claim}
          action={dialog}
          source={warranty.data.warranty.sourceType}
          warrantyEndsOn={warranty.data.warranty.endsOn}
          onClose={() => setDialog(null)}
        />
      )}
      {claim !== undefined && photosOpen && (
        <ReceiptPhotosModal
          ownerKind="warranty_claim"
          ownerKey={claim.key}
          title={`${t('Photos')} — ${claim.claimNumber}`}
          emptyText={t('No photos of this item yet.')}
          canAdd={false}
          onClose={() => setPhotosOpen(false)}
        />
      )}
    </PanelPlaceProvider>
  );
};
