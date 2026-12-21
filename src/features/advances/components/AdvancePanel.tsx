import { useEffect, useState, type ReactNode } from 'react';
import { Button, Group, Skeleton, Stack, Text } from '@mantine/core';
import { IconPlus, IconWallet } from '@tabler/icons-react';
import { PERMISSIONS } from '@/constants/permissions';
import { DrawerCard } from '@/shared/components/drawer/DrawerCard';
import { formatMoney } from '@/shared/calculations/currency';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { heldTotal } from '../lib/advanceView';
import type { Advance, AdvanceJob } from '../types';
import { AdvanceList } from './AdvanceList';
import { AdvanceReceiptModal } from './AdvanceReceiptModal';
import { SettleAdvanceModal, type SettleAdvanceTarget } from './SettleAdvanceModal';
import { TakeAdvanceModal, type AdvanceCustomer } from './TakeAdvanceModal';

export interface AdvancePanelProps {
  title: string;
  advances: readonly Advance[] | undefined;
  loading: boolean;
  customer: AdvanceCustomer;
  /** The job a new advance is for; omitted on the customer's own page. */
  job?: AdvanceJob;
  /** False once nothing more can be taken, e.g. a billed or cancelled job. */
  canTake: boolean;
  /** Shown above the list, e.g. what is held for the customer in all. */
  summary?: ReactNode;
  /** Told when one of this card's windows opens or closes (a drawer around it ignores Escape). */
  onNestedWindowChange?: (open: boolean) => void;
}

const Figure = ({ label, cents }: { label: string; cents: number }) => (
  <Stack gap={0}>
    <Text size="xs" c="dimmed">
      {label}
    </Text>
    <Text size="sm" fw={700}>
      {formatMoney(cents)}
    </Text>
  </Stack>
);

/**
 * Advances paid by a customer: received, used and held, each one timed, with the buttons the
 * person may use. Used on a job and on the customer's page.
 */
export const AdvancePanel = ({
  title,
  advances,
  loading,
  customer,
  job,
  canTake,
  summary,
  onNestedWindowChange,
}: AdvancePanelProps) => {
  const isMobile = useIsMobile();
  const mayView = useHasPermission(PERMISSIONS.ADVANCES_VIEW);
  const mayReceive = useHasPermission(PERMISSIONS.ADVANCES_RECEIVE);
  const [taking, setTaking] = useState(false);
  const [receipt, setReceipt] = useState<Advance | null>(null);
  const [settling, setSettling] = useState<SettleAdvanceTarget | null>(null);

  const windowOpen = taking || receipt !== null || settling !== null;
  useEffect(() => {
    if (onNestedWindowChange !== undefined) onNestedWindowChange(windowOpen);
  }, [windowOpen, onNestedWindowChange]);

  if (!mayView) return null;

  const list = advances === undefined ? [] : advances;
  const received = list.reduce((sum, a) => sum + a.amountCents, 0);
  const used = list.reduce((sum, a) => sum + a.appliedCents, 0);

  return (
    <>
      <DrawerCard
        label={title}
        icon={<IconWallet size={14} />}
        action={
          mayReceive && canTake ? (
            <Button
              size="compact-sm"
              variant="light"
              h={isMobile ? 44 : undefined}
              leftSection={<IconPlus size={14} />}
              onClick={() => setTaking(true)}
              data-log-id="advances.open-take"
            >
              {t('Take advance')}
            </Button>
          ) : undefined
        }
      >
        {loading ? (
          <Skeleton height={48} />
        ) : list.length === 0 ? (
          <Text size="sm" c="dimmed">
            {t('No money has been paid in advance yet.')}
          </Text>
        ) : (
          <>
            <Group gap="xl" wrap="wrap">
              <Figure label={t('Received')} cents={received} />
              <Figure label={t('Used on bills')} cents={used} />
              <Figure label={t('Held now')} cents={heldTotal(list)} />
            </Group>
            {summary}
            <AdvanceList advances={list} onReceipt={setReceipt} onSettle={setSettling} />
          </>
        )}
      </DrawerCard>
      <TakeAdvanceModal
        opened={taking}
        onClose={() => setTaking(false)}
        customer={customer}
        job={job}
        onPrintReceipt={(advance) => {
          setTaking(false);
          setReceipt(advance);
        }}
      />
      {receipt !== null && (
        <AdvanceReceiptModal advance={receipt} onClose={() => setReceipt(null)} />
      )}
      <SettleAdvanceModal target={settling} onClose={() => setSettling(null)} />
    </>
  );
};
