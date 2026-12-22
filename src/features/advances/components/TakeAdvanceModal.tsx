import { useState } from 'react';
import { Alert, Button, Divider, Flex, Group, Modal, Stack, Text } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { useReceiveAdvance } from '../hooks/useAdvances';
import { useAdvanceShift } from '../hooks/useAdvanceShift';
import {
  advanceErrorMessage,
  emptyReceiveForm,
  receiveProblem,
  toAdvancePayment,
  type ReceiveForm,
} from '../lib/advanceView';
import type { Advance, AdvanceJob } from '../types';
import { AdvancePaymentFields } from './AdvancePaymentFields';
import { AdvanceSaved } from './AdvanceSaved';
import { AdvanceShiftAlert } from './AdvanceShiftAlert';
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

interface BodyProps extends Omit<TakeAdvanceModalProps, 'opened'> {
  isMobile: boolean;
}

const TakeAdvanceBody = ({ onClose, customer, job, onPrintReceipt, isMobile }: BodyProps) => {
  const receive = useReceiveAdvance();
  const shift = useAdvanceShift(true);
  const [form, setForm] = useState<ReceiveForm>(emptyReceiveForm);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Advance | null>(null);

  const patch = (changes: Partial<ReceiveForm>) => {
    setForm((current) => ({ ...current, ...changes }));
    setError(null);
  };

  const blockedByShift = shift.blocks(form.method);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = receiveProblem(form);
    if (problem !== null) {
      setError(problem);
      return;
    }
    try {
      const advance = await receive.mutateAsync({
        customerKey: customer.key,
        job: job === undefined ? undefined : { kind: job.kind, key: job.key },
        ...toAdvancePayment(form),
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

  const buttonHeight = isMobile ? 44 : 36;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack gap="lg">
        <Flex direction={isMobile ? 'column-reverse' : 'row'} gap="xl" align="stretch">
          <Stack gap="lg" style={{ flex: 3, minWidth: 0 }}>
            <AdvancePaymentFields
              form={form}
              onChange={patch}
              isMobile={isMobile}
              autoFocusAmount={!isMobile}
            />

            {blockedByShift && <AdvanceShiftAlert shiftCounting={shift.counting} />}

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
