import { useState, type ReactNode } from 'react';
import { Button, Group, Modal, Select, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { CustomerChoiceCard } from '@/features/customers/components/CustomerChoiceCard';
import { CustomerPickerModal } from '@/features/customers/components/CustomerPickerModal';
import type { Customer } from '@/features/customers/types';
import { DateInput } from '@mantine/dates';
import dayjs from 'dayjs';
import { usePayees } from '@/features/billing/hooks/useCashLookups';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { toIsoDate } from '@/shared/lib/date';
import { getErrorMessage } from '@/shared/lib/error';
import { useClaimStep, type ClaimStepInput } from '../hooks/useClaims';
import {
  DECISIONS,
  OUTCOMES,
  decisionHint,
  decisionLabel,
  outcomeLabel,
  type ClaimAction,
} from '../lib/claimView';
import type { ClaimDecision, SupplierOutcome, WarrantyClaim, WarrantySourceType } from '../types';
import { ChoiceCards } from './ChoiceCards';
import { ManagerApprovalModal } from './ManagerApprovalModal';
import { ReplacementEndsNote, ReplacementPicker } from './ReplacementPicker';

/** The steps that open a window here; a refund opens the credit-note window instead. */
export type DialogAction = Exclude<ClaimAction, 'refund'>;

export interface ClaimStepDialogProps {
  claim: WarrantyClaim;
  action: DialogAction;
  /** Where the claimed warranty came from; a job opened from the claim is of the same kind. */
  source: WarrantySourceType;
  /** The end date of the claimed warranty (`undefined` for lifetime), shown for a replacement. */
  warrantyEndsOn: string | undefined;
  onClose: () => void;
}

/** A centred window with the house header and footer, for one claim step. */
const StepModal = ({
  title,
  confirmLabel,
  loading,
  error,
  onClose,
  onSubmit,
  disabled,
  closeOnEscape = true,
  children,
}: {
  title: string;
  confirmLabel: string;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: () => void;
  disabled: boolean;
  /** False while a window opened from this one is showing, so Escape closes only that one. */
  closeOnEscape?: boolean;
  children: ReactNode;
}) => {
  const isMobile = useIsMobile();
  return (
    <Modal
      opened
      onClose={onClose}
      closeOnEscape={closeOnEscape}
      title={
        <Text fw={700} size="lg">
          {title}
        </Text>
      }
      size="lg"
      centered
      fullScreen={isMobile}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!disabled) onSubmit();
        }}
      >
        <Stack gap="md">
          {children}
          {error !== null && (
            <Text size="sm" c="error" role="alert">
              {error}
            </Text>
          )}
          <Group justify="flex-end" mt="md" gap="sm">
            <Button variant="default" onClick={onClose} disabled={loading}>
              {t('Cancel')}
            </Button>
            <Button type="submit" loading={loading} disabled={disabled}>
              {confirmLabel}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
};

const optional = (text: string): string | undefined =>
  text.trim() === '' ? undefined : text.trim();

/**
 * The window for one step of a claim after it was opened: inspect, decide (manager PIN), send to
 * or receive back from the supplier, finish (with the replacement unit), give back, or turn a
 * rejected claim into a paid repair. The server checks every step again.
 */
export const ClaimStepDialog = ({
  claim,
  action,
  source,
  warrantyEndsOn,
  onClose,
}: ClaimStepDialogProps) => {
  const isMobile = useIsMobile();
  const mutation = useClaimStep();
  const [notes, setNotes] = useState('');
  const [decision, setDecision] = useState<ClaimDecision | null>(null);
  const [supplierKey, setSupplierKey] = useState<string | null>(null);
  const [reference, setReference] = useState('');
  const [expectedBackOn, setExpectedBackOn] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<SupplierOutcome | null>(null);
  const [serial, setSerial] = useState<string | null>(null);
  const [priceCents, setPriceCents] = useState<string | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const suppliers = usePayees({ payeeType: 'supplier' }, action === 'sendToSupplier');

  const loading = mutation.isPending;
  const error = mutation.isError ? getErrorMessage(mutation.error) : null;
  const close = () => {
    mutation.reset();
    onClose();
  };
  const run = (step: ClaimStepInput) => mutation.mutate(step, { onSuccess: close });
  const key = claim.key;

  switch (action) {
    case 'inspect':
      return (
        <StepModal
          title={`${t('Inspect')} ${claim.claimNumber}`}
          confirmLabel={t('Save what was found')}
          loading={loading}
          error={error}
          onClose={close}
          disabled={notes.trim() === ''}
          onSubmit={() => run({ kind: 'inspect', key, inspectionNotes: notes.trim() })}
        >
          <Text size="sm" c="dimmed">
            {claim.itemName} · {claim.issueDescription}
          </Text>
          <Textarea
            label={t('What did you find?')}
            required
            placeholder={t('e.g. Battery swollen, no liquid marks, seal intact')}
            autosize
            minRows={3}
            maxLength={1000}
            value={notes}
            onChange={(event) => setNotes(event.currentTarget.value)}
            size={isMobile ? 'md' : 'sm'}
          />
        </StepModal>
      );

    case 'decide':
    case 'reject': {
      const chosen = action === 'reject' ? 'reject' : decision;
      return (
        <ManagerApprovalModal
          opened
          onClose={close}
          title={`${t('Decide')} ${claim.claimNumber}`}
          description={
            claim.inspectionNotes === undefined
              ? claim.issueDescription
              : `${t('Found')}: ${claim.inspectionNotes}`
          }
          reasonLabel={t('Why this decision?')}
          confirmLabel={t('Save the decision')}
          confirmColor="brand"
          blocker={chosen === null ? t('Choose what to do.') : null}
          loading={loading}
          error={error}
          onConfirm={(approval) => {
            if (chosen !== null) run({ kind: 'decide', key, decision: chosen, approval });
          }}
        >
          {action === 'reject' ? (
            <Text size="sm">
              {t('This warranty was cancelled, so the claim can only be rejected.')}
            </Text>
          ) : (
            <ChoiceCards
              groupLabel={t('What to do')}
              value={decision}
              onChange={setDecision}
              options={DECISIONS}
              label={decisionLabel}
              hint={decisionHint}
              unavailable={null}
            />
          )}
        </ManagerApprovalModal>
      );
    }

    case 'sendToSupplier':
      return (
        <StepModal
          title={`${t('Send to the supplier')} · ${claim.claimNumber}`}
          confirmLabel={t('Mark as sent')}
          loading={loading}
          error={error}
          onClose={close}
          disabled={supplierKey === null}
          onSubmit={() => {
            if (supplierKey === null) return;
            run({
              kind: 'send',
              key,
              input: {
                supplierKey,
                reference: optional(reference),
                expectedBackOn: expectedBackOn === null ? undefined : expectedBackOn,
              },
            });
          }}
        >
          <Select
            label={t('Which supplier?')}
            required
            placeholder={t('Choose a supplier')}
            data={
              suppliers.data === undefined
                ? []
                : suppliers.data.map((payee) => ({ value: payee.key, label: payee.name }))
            }
            disabled={suppliers.data === undefined}
            value={supplierKey}
            onChange={setSupplierKey}
            searchable
            nothingFoundMessage={t('No supplier matches')}
            size={isMobile ? 'md' : 'sm'}
            comboboxProps={{ withinPortal: true }}
          />
          <TextInput
            label={t('Their claim number (if they gave one)')}
            value={reference}
            onChange={(event) => setReference(event.currentTarget.value)}
            maxLength={80}
            size={isMobile ? 'md' : 'sm'}
          />
          <DateInput
            label={t('When did they say it will be back?')}
            placeholder={t('Not given')}
            value={expectedBackOn}
            onChange={(value) =>
              setExpectedBackOn(value === null ? null : dayjs(value).format('YYYY-MM-DD'))
            }
            minDate={toIsoDate(new Date())}
            valueFormat="DD MMM YYYY"
            clearable
            size={isMobile ? 'md' : 'sm'}
          />
        </StepModal>
      );

    case 'supplierReturn':
      return (
        <StepModal
          title={`${t('Back from the supplier')} · ${claim.claimNumber}`}
          confirmLabel={t('Mark as back')}
          loading={loading}
          error={error}
          onClose={close}
          disabled={outcome === null}
          onSubmit={() => {
            if (outcome !== null) {
              run({ kind: 'supplierReturn', key, outcome, note: optional(notes) });
            }
          }}
        >
          <ChoiceCards
            groupLabel={t('What the supplier did')}
            value={outcome}
            onChange={setOutcome}
            options={OUTCOMES}
            label={outcomeLabel}
            hint={null}
            unavailable={null}
          />
          <Textarea
            label={t('Note (optional)')}
            autosize
            minRows={2}
            maxLength={500}
            value={notes}
            onChange={(event) => setNotes(event.currentTarget.value)}
            size={isMobile ? 'md' : 'sm'}
          />
        </StepModal>
      );

    case 'resolve': {
      const replace = claim.decision === 'replace';
      const replacementMissing = replace && serial === null && priceCents === null;
      return (
        <StepModal
          title={
            replace
              ? `${t('Give a replacement')} · ${claim.claimNumber}`
              : `${t('Repair finished')} · ${claim.claimNumber}`
          }
          confirmLabel={replace ? t('Hand over the new unit') : t('Mark as repaired')}
          loading={loading}
          error={error}
          onClose={close}
          disabled={replacementMissing}
          onSubmit={() =>
            run({
              kind: 'resolve',
              key,
              resolutionNote: optional(notes),
              replacement: replace
                ? serial !== null
                  ? { serialNumber: serial }
                  : { sellingPriceCents: Number(priceCents) }
                : undefined,
            })
          }
        >
          {replace && (
            <>
              <ReplacementPicker
                productKey={claim.productKey}
                serialized={claim.serialNumber !== undefined}
                serial={serial}
                onSerial={setSerial}
                priceCents={priceCents}
                onPrice={setPriceCents}
              />
              <ReplacementEndsNote endsOn={warrantyEndsOn} />
            </>
          )}
          {!replace && (
            <Text size="sm" c="dimmed">
              {t('The warranty carries on to the same end day once the item is repaired.')}
            </Text>
          )}
          <Textarea
            label={t('Note (optional)')}
            autosize
            minRows={2}
            maxLength={500}
            value={notes}
            onChange={(event) => setNotes(event.currentTarget.value)}
            size={isMobile ? 'md' : 'sm'}
          />
        </StepModal>
      );
    }

    case 'return':
      return (
        <ConfirmDialog
          opened
          onClose={close}
          onConfirm={() => run({ kind: 'return', key })}
          title={t('Give the item back?')}
          confirmLabel={t('Given back')}
          confirmColor="brand"
          loading={loading}
        >
          <Text size="sm">{t('Mark that the customer has taken the item.')}</Text>
          {error !== null && (
            <Text size="sm" c="error" role="alert" mt="xs">
              {error}
            </Text>
          )}
        </ConfirmDialog>
      );

    case 'rework':
      return (
        <ConfirmDialog
          opened
          onClose={close}
          onConfirm={() => run({ kind: 'rework', key })}
          title={t('Open a free rework job?')}
          confirmLabel={t('Open the rework job')}
          confirmColor="brand"
          loading={loading}
        >
          <Text size="sm">
            {source === 'print'
              ? t(
                  'A print job is opened to redo the work for free, for the same customer. Add any materials used there, and hand it back from the print job screen.'
                )
              : t(
                  'A repair job is opened to redo the work for free, for the same customer and device. The technician adds any parts used there, and hands it back from the repair screen.'
                )}
          </Text>
          {error !== null && (
            <Text size="sm" c="error" role="alert" mt="xs">
              {error}
            </Text>
          )}
        </ConfirmDialog>
      );

    case 'paidRepair':
    case 'paidPrintJob': {
      const print = action === 'paidPrintJob';
      const title = print ? t('Make a paid print job?') : t('Make a paid repair job?');
      const confirmLabel = print ? t('Make the print job') : t('Make the repair job');
      const explanation = print
        ? t('The fault is not covered. A print job the customer pays for is made for this order.')
        : t('The fault is not covered. A repair job the customer pays for is made for this item.');
      // A walk-in sale leaves the claim without a customer, so the new job needs one here.
      const needsCustomer =
        claim.customerKey === undefined &&
        (claim.customerName === undefined || claim.customerPhone === undefined);
      if (needsCustomer) {
        return (
          <>
            <StepModal
              title={title}
              confirmLabel={confirmLabel}
              loading={loading}
              error={error}
              onClose={close}
              closeOnEscape={!pickerOpen}
              disabled={customer === null}
              onSubmit={() => {
                if (customer !== null) run({ kind: action, key, customerKey: customer.key });
              }}
            >
              <Text size="sm">{explanation}</Text>
              <Text size="sm" c="dimmed">
                {print
                  ? t('This sale had no customer, so choose who the print job is for.')
                  : t('This sale had no customer, so choose who the repair job is for.')}
              </Text>
              <CustomerChoiceCard
                customer={
                  customer === null ? null : { name: customer.name, phone: customer.primaryPhone }
                }
                onChoose={() => setPickerOpen(true)}
                required
              />
            </StepModal>
            <CustomerPickerModal
              opened={pickerOpen}
              onClose={() => setPickerOpen(false)}
              onSelectCustomer={setCustomer}
              selectedCustomerId={customer?.key}
            />
          </>
        );
      }
      return (
        <ConfirmDialog
          opened
          onClose={close}
          onConfirm={() => run({ kind: action, key })}
          title={title}
          confirmLabel={confirmLabel}
          confirmColor="brand"
          loading={loading}
        >
          <Text size="sm">{explanation}</Text>
          {error !== null && (
            <Text size="sm" c="error" role="alert" mt="xs">
              {error}
            </Text>
          )}
        </ConfirmDialog>
      );
    }
  }
};
