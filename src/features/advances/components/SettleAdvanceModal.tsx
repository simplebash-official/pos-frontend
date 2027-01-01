import { useState } from 'react';
import { Alert, Button, Group, Modal, Stack, Text, TextInput, rem } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { formatMoney } from '@/shared/calculations/currency';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { useForfeitAdvance, useRefundAdvance, useReverseAdvance } from '../hooks/useAdvances';
import {
  advanceErrorMessage,
  forfeitProblem,
  methodLabel,
  refundProblem,
} from '../lib/advanceView';
import type { Advance } from '../types';

/** What the manager is doing with the money held in an advance. */
export type SettleMode = 'refund' | 'forfeit' | 'reverse';

export interface SettleAdvanceTarget {
  advance: Advance;
  mode: SettleMode;
}

export interface SettleAdvanceModalProps {
  target: SettleAdvanceTarget | null;
  onClose: () => void;
}

const titles: Record<SettleMode, () => string> = {
  refund: () => t('Pay the Money Back'),
  forfeit: () => t('Keep the Money'),
  reverse: () => t('Cancel This Advance'),
};

const confirmLabels: Record<SettleMode, () => string> = {
  refund: () => t('Pay Back'),
  forfeit: () => t('Keep Money'),
  reverse: () => t('Cancel Advance'),
};

interface BodyProps {
  advance: Advance;
  mode: SettleMode;
  onClose: () => void;
  isMobile: boolean;
}

const optionalText = (text: string): string | undefined => {
  const trimmed = text.trim();
  return trimmed === '' ? undefined : trimmed;
};

const SettleBody = ({ advance, mode, onClose, isMobile }: BodyProps) => {
  const refund = useRefundAdvance();
  const forfeit = useForfeitAdvance();
  const reverse = useReverseAdvance();
  const [amountCents, setAmountCents] = useState(advance.remainingCents);
  const [reason, setReason] = useState('');
  const [reference, setReference] = useState('');
  const [error, setError] = useState<string | null>(null);

  const pending = refund.isPending || forfeit.isPending || reverse.isPending;
  const needsReference = advance.paymentMethod !== 'cash';

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    let problem: string | null = null;
    if (mode === 'refund') {
      problem = refundProblem({ amountCents, reason, reference }, advance);
    } else if (mode === 'forfeit') {
      problem = forfeitProblem({ amountCents, reason }, advance);
    } else if (reason.trim() === '') {
      problem = t('Say why this advance is being cancelled.');
    } else if (needsReference && reference.trim() === '') {
      problem = t('Enter the reference number of the refund.');
    }
    if (problem !== null) {
      setError(problem);
      return;
    }
    try {
      if (mode === 'refund') {
        await refund.mutateAsync({
          key: advance.key,
          input: {
            amountCents,
            reason: reason.trim(),
            reference: needsReference ? reference.trim() : undefined,
          },
        });
      } else if (mode === 'forfeit') {
        await forfeit.mutateAsync({
          key: advance.key,
          input: { amountCents, reason: reason.trim() },
        });
      } else {
        await reverse.mutateAsync({
          key: advance.key,
          input: { reason: reason.trim(), reference: optionalText(reference) },
        });
      }
      onClose();
    } catch (err) {
      setError(advanceErrorMessage(err));
    }
  };

  const explanation: Record<SettleMode, string> = {
    refund: t(
      'The money goes back to the customer the way they paid. It leaves the drawer if they paid cash.'
    ),
    forfeit: t(
      'The shop keeps this money. It becomes shop income and the customer is not paid back.'
    ),
    reverse: t(
      'Use this only if the advance was entered by mistake. It has not been used on a bill.'
    ),
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack gap="md">
        <Stack gap={2}>
          <Text size="sm" fw={600}>
            {advance.customerNameSnapshot} · {advance.advanceNumber}
          </Text>
          <Text size="xs" c="dimmed">
            {t('Paid by')} {methodLabel(advance.paymentMethod).toLowerCase()} · {t('still held')}{' '}
            {formatMoney(advance.remainingCents)}
          </Text>
        </Stack>
        <Text size="sm">{explanation[mode]}</Text>

        {mode !== 'reverse' && (
          <MoneyInput
            label={mode === 'refund' ? t('How much to pay back') : t('How much the shop keeps')}
            required
            valueCents={amountCents}
            onChangeCents={(cents) => {
              setAmountCents(cents);
              setError(null);
            }}
          />
        )}
        <TextInput
          label={t('Why?')}
          required
          value={reason}
          onChange={(e) => {
            setReason(e.currentTarget.value);
            setError(null);
          }}
          maxLength={200}
          styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
        />
        {mode !== 'forfeit' && needsReference && (
          <TextInput
            label={t('Reference number of the refund')}
            required
            value={reference}
            onChange={(e) => {
              setReference(e.currentTarget.value);
              setError(null);
            }}
            maxLength={60}
            styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
          />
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
            disabled={pending}
            h={isMobile ? 44 : undefined}
          >
            {t('Back')}
          </Button>
          <Button
            type="submit"
            color={mode === 'refund' ? 'brand' : 'error'}
            loading={pending}
            h={isMobile ? 44 : undefined}
            data-log-id={`advances.${mode}`}
          >
            {confirmLabels[mode]()}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};

/** Pays an advance back, keeps it for the shop, or cancels one entered by mistake. */
export const SettleAdvanceModal = ({ target, onClose }: SettleAdvanceModalProps) => {
  const isMobile = useIsMobile();
  return (
    <Modal
      opened={target !== null}
      onClose={onClose}
      title={
        <Text fw={700} size="lg">
          {target === null ? '' : titles[target.mode]()}
        </Text>
      }
      size="md"
      centered
      fullScreen={isMobile}
      zIndex={400}
    >
      {target !== null && (
        <SettleBody
          advance={target.advance}
          mode={target.mode}
          onClose={onClose}
          isMobile={isMobile}
        />
      )}
    </Modal>
  );
};
