import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Divider,
  Flex,
  Group,
  Modal,
  Stack,
  Text,
  TextInput,
  rem,
} from '@mantine/core';
import {
  IconAlertCircle,
  IconCash,
  IconCreditCard,
  IconLock,
  IconWorld,
} from '@tabler/icons-react';
import { getDeviceId } from '@/api/deviceId';
import { ROUTES } from '@/constants/routes';
import { useCurrentSession } from '@/features/billing/hooks/useRegisterSession';
import { ChoiceCard, ChoiceGroup } from '@/shared/components/ChoiceCard';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { FadeIn } from '@/shared/motion';
import { useReceiveAdvance } from '../hooks/useAdvances';
import {
  ADVANCE_METHODS,
  advanceErrorMessage,
  emptyReceiveForm,
  methodLabel,
  receiveProblem,
  type ReceiveForm,
} from '../lib/advanceView';
import type { Advance, AdvanceJob, AdvanceMethod } from '../types';
import { AdvanceSaved } from './AdvanceSaved';
import { AdvanceSummaryPanel } from './AdvanceSummaryPanel';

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

const METHOD_ICONS: Record<AdvanceMethod, typeof IconCash> = {
  cash: IconCash,
  card: IconCreditCard,
  online: IconWorld,
};

const TakeAdvanceBody = ({ onClose, customer, job, onPrintReceipt, isMobile }: BodyProps) => {
  const navigate = useNavigate();
  const receive = useReceiveAdvance();
  const { session } = useCurrentSession(getDeviceId());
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
      <AdvanceSaved
        advance={saved}
        isMobile={isMobile}
        onDone={onClose}
        onPrintReceipt={onPrintReceipt}
      />
    );
  }

  const fieldStyles = { input: { fontSize: isMobile ? rem(16) : rem(14) } };
  const buttonHeight = isMobile ? 44 : 36;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack gap="lg">
        <Flex direction={isMobile ? 'column-reverse' : 'row'} gap="xl" align="stretch">
          <Stack gap="lg" style={{ flex: 3, minWidth: 0 }}>
            <MoneyInput
              label={t('How much is the customer paying now?')}
              valueCents={form.amountCents}
              onChangeCents={(amountCents) => patch({ amountCents })}
              data-autofocus={isMobile ? undefined : true}
              hideControls
              styles={{
                label: { marginBottom: rem(8) },
                input: {
                  height: rem(72),
                  fontSize: rem(32),
                  fontWeight: 700,
                  textAlign: 'center',
                  fontVariantNumeric: 'tabular-nums',
                },
              }}
            />

            <Stack gap="xs">
              <Text size="sm" fw={500}>
                {t('How did the customer pay?')}
              </Text>
              <ChoiceGroup
                label={t('How did the customer pay?')}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                  gap: 'var(--mantine-spacing-xs)',
                }}
              >
                {ADVANCE_METHODS.map((method) => {
                  const Icon = METHOD_ICONS[method];
                  return (
                    <ChoiceCard
                      key={method}
                      label={methodLabel(method)}
                      icon={<Icon size={20} />}
                      selected={form.method === method}
                      allowed
                      tall
                      hideTick
                      onSelect={() => patch({ method })}
                    />
                  );
                })}
              </ChoiceGroup>
            </Stack>

            {form.method === 'card' && (
              <FadeIn key="card">
                <Group grow align="flex-start">
                  <TextInput
                    label={t('Last 4 numbers of the card')}
                    value={form.cardLast4}
                    onChange={(e) =>
                      patch({ cardLast4: e.currentTarget.value.replace(/\D/g, '').slice(0, 4) })
                    }
                    inputMode="numeric"
                    maxLength={4}
                    styles={fieldStyles}
                  />
                  <TextInput
                    label={t('Slip number (optional)')}
                    value={form.reference}
                    onChange={(e) => patch({ reference: e.currentTarget.value })}
                    maxLength={60}
                    styles={fieldStyles}
                  />
                </Group>
              </FadeIn>
            )}
            {form.method === 'online' && (
              <FadeIn key="online">
                <TextInput
                  label={t('Reference number of the online payment')}
                  value={form.reference}
                  onChange={(e) => patch({ reference: e.currentTarget.value })}
                  maxLength={60}
                  styles={fieldStyles}
                />
              </FadeIn>
            )}

            <TextInput
              label={t('Note (optional)')}
              value={form.note}
              onChange={(e) => patch({ note: e.currentTarget.value })}
              maxLength={200}
              styles={fieldStyles}
            />

            {blockedByShift && (
              <Alert
                color="warn"
                variant="light"
                icon={<IconLock size={16} />}
                title={
                  session !== null ? t('A cash count is in progress') : t('Open a shift first')
                }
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
                      h={buttonHeight}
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
          </Stack>

          <Stack style={{ flex: 2, minWidth: 0 }}>
            <AdvanceSummaryPanel
              customerKey={customer.key}
              customerName={customer.name}
              job={job}
              payingCents={form.amountCents}
            />
          </Stack>
        </Flex>

        <Divider />

        <Group justify="flex-end" gap="sm">
          <Button
            type="button"
            variant="default"
            onClick={onClose}
            disabled={receive.isPending}
            h={buttonHeight}
          >
            {t('Cancel')}
          </Button>
          <Button
            type="submit"
            color="brand"
            loading={receive.isPending}
            disabled={blockedByShift}
            h={buttonHeight}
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
      size="xl"
      centered
      fullScreen={isMobile}
      // Opened from side panels (200 to 300), so it must sit above them.
      zIndex={400}
    >
      <TakeAdvanceBody {...rest} isMobile={isMobile} />
    </Modal>
  );
};
