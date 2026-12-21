import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Group, Modal, Stack, Text, TextInput, rem } from '@mantine/core';
import { IconAlertCircle, IconCheck, IconLock } from '@tabler/icons-react';
import { getDeviceId } from '@/api/deviceId';
import { ROUTES } from '@/constants/routes';
import { useCashSettings } from '@/features/billing/hooks/useCashLookups';
import { useCurrentSession } from '@/features/billing/hooks/useRegisterSession';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/calculations/currency';
import { useCustomerAdvances, useReceiveAdvance } from '../hooks/useAdvances';
import {
  ADVANCE_METHODS,
  advanceErrorMessage,
  emptyReceiveForm,
  heldTotal,
  methodLabel,
  receiveProblem,
  type ReceiveForm,
} from '../lib/advanceView';
import type { Advance, AdvanceJob } from '../types';

export interface AdvanceCustomer {
  key: string;
  name: string;
}

export interface TakeAdvanceModalProps {
  opened: boolean;
  onClose: () => void;
  /** Who is paying. */
  customer: AdvanceCustomer;
  /** The job the money is for, when it is for one. */
  job?: AdvanceJob;
  /** Called with the saved advance so a screen can open its receipt. */
  onPrintReceipt: (advance: Advance) => void;
}

const optionalText = (text: string): string | undefined => {
  const trimmed = text.trim();
  return trimmed === '' ? undefined : trimmed;
};

interface BodyProps extends Omit<TakeAdvanceModalProps, 'opened'> {
  isMobile: boolean;
}

const TakeAdvanceBody = ({ onClose, customer, job, onPrintReceipt, isMobile }: BodyProps) => {
  const navigate = useNavigate();
  const receive = useReceiveAdvance();
  const { session } = useCurrentSession(getDeviceId());
  const settings = useCashSettings(true);
  const held = useCustomerAdvances(customer.key);
  const [form, setForm] = useState<ReceiveForm>(emptyReceiveForm);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Advance | null>(null);

  const patch = (changes: Partial<ReceiveForm>) => {
    setForm((current) => ({ ...current, ...changes }));
    setError(null);
  };

  const shiftOpen = session !== null && session.status !== 'closing';
  const needsShift = form.method === 'cash' || form.method === 'card';
  const blockedByShift = needsShift && !shiftOpen;
  const heldBefore = held.data === undefined ? null : heldTotal(held.data.advances);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = receiveProblem(form);
    if (problem !== null) {
      setError(problem);
      return;
    }
    if (form.method === null) return;
    try {
      const advance = await receive.mutateAsync({
        customerKey: customer.key,
        job: job === undefined ? undefined : { kind: job.kind, key: job.key },
        amountCents: form.amountCents,
        paymentMethod: form.method,
        cardLast4: form.method === 'card' ? form.cardLast4 : undefined,
        reference: form.method === 'cash' ? undefined : optionalText(form.reference),
        note: optionalText(form.note),
      });
      setSaved(advance);
    } catch (err) {
      setError(advanceErrorMessage(err));
    }
  };

  if (saved !== null) {
    return (
      <Stack gap="md" data-testid="advance-saved">
        <Group gap="xs" wrap="nowrap">
          <IconCheck size={20} color="var(--mantine-color-ok-filled)" />
          <Text fw={700}>{t('Advance recorded')}</Text>
        </Group>
        <Text size="sm">
          {formatMoney(saved.amountCents)} {t('from')} {saved.customerNameSnapshot} ·{' '}
          {saved.advanceNumber}
        </Text>
        <Text size="sm" c="dimmed">
          {t('The shop now holds')} {formatMoney(saved.remainingCents)}{' '}
          {t('for this advance. It can pay the bill later.')}
        </Text>
        <Group justify="flex-end" mt="md" gap="sm">
          <Button variant="default" onClick={onClose} h={isMobile ? 44 : undefined}>
            {t('Done')}
          </Button>
          <Button
            color="brand"
            h={isMobile ? 44 : undefined}
            onClick={() => onPrintReceipt(saved)}
            data-log-id="advances.print-receipt"
          >
            {t('Print receipt')}
          </Button>
        </Group>
      </Stack>
    );
  }

  const quickAmounts = settings.data === undefined ? [] : settings.data.quickAmountsCents;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack gap="md">
        <Stack gap={2}>
          <Text size="sm" fw={600}>
            {customer.name}
          </Text>
          {job !== undefined && (
            <Text size="xs" c="dimmed">
              {t('For job')} {job.ticketNumber}
            </Text>
          )}
        </Stack>

        <Stack gap="xs">
          <MoneyInput
            label={t('How much is the customer paying now?')}
            valueCents={form.amountCents}
            onChangeCents={(amountCents) => patch({ amountCents })}
            data-autofocus={isMobile ? undefined : true}
          />
          {quickAmounts.length > 0 && (
            <Group gap="xs" align="center">
              <Text size="xs" c="dimmed">
                {t('Quick amounts')}
              </Text>
              {quickAmounts.map((cents) => (
                <Button
                  key={cents}
                  type="button"
                  size="compact-sm"
                  variant="light"
                  h={isMobile ? 44 : undefined}
                  onClick={() => patch({ amountCents: cents })}
                >
                  {formatMoney(cents, false)}
                </Button>
              ))}
            </Group>
          )}
        </Stack>

        <Stack gap={4}>
          <Text size="sm" fw={500} id="advance-method-label">
            {t('How did the customer pay?')}
          </Text>
          <Button.Group aria-labelledby="advance-method-label">
            {ADVANCE_METHODS.map((method) => (
              <Button
                key={method}
                type="button"
                fullWidth
                variant={form.method === method ? 'filled' : 'default'}
                color={form.method === method ? 'brand' : undefined}
                aria-pressed={form.method === method}
                h={isMobile ? 44 : undefined}
                onClick={() => patch({ method })}
              >
                {methodLabel(method)}
              </Button>
            ))}
          </Button.Group>
        </Stack>

        {form.method === 'card' && (
          <Group grow align="flex-start">
            <TextInput
              label={t('Last 4 numbers of the card')}
              value={form.cardLast4}
              onChange={(e) =>
                patch({ cardLast4: e.currentTarget.value.replace(/\D/g, '').slice(0, 4) })
              }
              inputMode="numeric"
              maxLength={4}
              styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
            />
            <TextInput
              label={t('Slip number (optional)')}
              value={form.reference}
              onChange={(e) => patch({ reference: e.currentTarget.value })}
              maxLength={60}
              styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
            />
          </Group>
        )}
        {form.method === 'online' && (
          <TextInput
            label={t('Reference number of the online payment')}
            value={form.reference}
            onChange={(e) => patch({ reference: e.currentTarget.value })}
            maxLength={60}
            styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
          />
        )}

        <TextInput
          label={t('Note (optional)')}
          value={form.note}
          onChange={(e) => patch({ note: e.currentTarget.value })}
          maxLength={200}
          styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
        />

        {heldBefore !== null && form.amountCents > 0 && (
          <Text size="sm" c="dimmed" aria-live="polite">
            {t('Held for this customer after this:')}{' '}
            <Text span fw={700} c="var(--text-primary)">
              {formatMoney(heldBefore + form.amountCents)}
            </Text>
          </Text>
        )}

        {blockedByShift && (
          <Alert
            color="warn"
            variant="light"
            icon={<IconLock size={16} />}
            title={session !== null ? t('A cash count is in progress') : t('Open a shift first')}
          >
            <Stack gap="xs" align="flex-start">
              <Text size="sm">
                {session !== null
                  ? t('Cash and card advances can be taken once the count finishes.')
                  : t('Cash and card money goes into the drawer, so a shift must be open.')}
              </Text>
              {session === null && (
                <Button
                  type="button"
                  size="compact-sm"
                  variant="light"
                  h={isMobile ? 44 : undefined}
                  onClick={() => navigate(ROUTES.SHIFTS)}
                >
                  {t('Open a shift')}
                </Button>
              )}
            </Stack>
          </Alert>
        )}

        {error !== null && (
          <Alert
            icon={<IconAlertCircle size={16} />}
            color="error"
            variant="light"
            title={t('Please check')}
          >
            {error}
          </Alert>
        )}

        <Group justify="flex-end" mt="md" gap="sm">
          <Button
            type="button"
            variant="default"
            onClick={onClose}
            disabled={receive.isPending}
            h={isMobile ? 44 : undefined}
          >
            {t('Cancel')}
          </Button>
          <Button
            type="submit"
            color="brand"
            loading={receive.isPending}
            disabled={blockedByShift}
            h={isMobile ? 44 : undefined}
            data-log-id="advances.take"
          >
            {t('Take Advance')}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};

/** Takes money from a customer before their bill, for a job or for them in general. */
export const TakeAdvanceModal = ({ opened, ...rest }: TakeAdvanceModalProps) => {
  const isMobile = useIsMobile();
  return (
    <Modal
      opened={opened}
      onClose={rest.onClose}
      title={
        <Text fw={700} size="lg">
          {t('Take an Advance')}
        </Text>
      }
      size="md"
      centered
      fullScreen={isMobile}
      // Opened from side panels (200 to 300), so it must sit above them.
      zIndex={400}
    >
      <TakeAdvanceBody {...rest} isMobile={isMobile} />
    </Modal>
  );
};
