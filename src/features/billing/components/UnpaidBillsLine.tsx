import { useState, type ReactNode } from 'react';
import {
  Box,
  Button,
  Drawer,
  Group,
  Popover,
  Skeleton,
  Text,
  UnstyledButton,
  rem,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconCircleCheck,
  IconFileInvoice,
  IconRefresh,
  IconUser,
} from '@tabler/icons-react';
import { PagedRows } from '@/features/customers/components/detail/PagedRows';
import { useLedgerBills, useLedgerSummary } from '@/features/customers/hooks/useCustomerLedger';
import { billStatus } from '@/features/customers/lib/ledgerView';
import type { LedgerBill } from '@/features/customers/types';
import { ListRow, StatusDot } from '@/shared/components/drawer';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { formatDateTime } from '@/shared/lib/date';
import { formatMoney } from '@/shared/lib/money';
import { colorVar } from '@/styles/colors';
import { BillCustomerDrawer } from './BillCustomerDrawer';

const TABULAR = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;

/** The list is never searched: it is the short one shown before paying. */
const NO_SEARCH = { terms: [], clear: () => undefined };

const UnpaidBillRow = ({ bill, index }: { bill: LedgerBill; index: number }) => {
  const status = billStatus(bill);
  return (
    <ListRow
      index={index}
      first={index === 0}
      icon={
        <IconFileInvoice
          size={20}
          style={{ color: colorVar(status.color, 'filled'), flexShrink: 0 }}
        />
      }
      title={`#${bill.invoiceNumber}`}
      meta={
        <>
          <Group gap="0 6px">
            <StatusDot {...status} />
            <span>{formatDateTime(bill.createdAt)}</span>
          </Group>
          <Group gap="0 8px" style={TABULAR}>
            <span>
              {t('Total')} {formatMoney(bill.totalCents)}
            </span>
            <span>
              {t('Paid')} {formatMoney(bill.paidCents)}
            </span>
            {bill.returnedCents > 0 && (
              <span>
                {t('Returned')} {formatMoney(bill.returnedCents)}
              </span>
            )}
          </Group>
        </>
      }
      trailing={
        <>
          <Text size="sm" fw={700} c={bill.isOverdue ? 'error' : 'warn'} style={TABULAR}>
            {formatMoney(bill.balanceDueCents)}
          </Text>
          <Text size="xs" c="dimmed">
            {t('Balance due')}
          </Text>
        </>
      }
    />
  );
};

const UnpaidBillList = ({ customerKey }: { customerKey: string }) => (
  <PagedRows
    list={useLedgerBills(customerKey, 'unpaid', NO_SEARCH.terms)}
    search={NO_SEARCH}
    empty={{ icon: <IconCircleCheck size={22} />, text: t('Every bill is paid.') }}
  >
    {(bill, index) => <UnpaidBillRow key={bill.invoiceKey} bill={bill} index={index} />}
  </PagedRows>
);

export interface UnpaidBillsLineProps {
  /** The saved customer on the bill. */
  customerKey: string;
}

/**
 * What the bill's customer still owes on earlier bills, in one button above the figures of this
 * sale; pressing it lists those bills. It only informs: nothing here changes the sale.
 */
export const UnpaidBillsLine = ({ customerKey }: UnpaidBillsLineProps) => {
  const isMobile = useIsMobile();
  const summary = useLedgerSummary(customerKey);
  const [isListOpen, setIsListOpen] = useState(false);
  const [isCustomerOpen, setIsCustomerOpen] = useState(false);
  const height = isMobile ? 48 : rem(44);

  const plainLine = (content: ReactNode, role?: 'alert') => (
    <Group justify="space-between" wrap="nowrap" gap="xs" mih={height} role={role}>
      {content}
    </Group>
  );

  if (summary.isPending || (summary.isError && summary.isFetching)) {
    return <Skeleton height={height} aria-label={t('Checking unpaid bills…')} aria-busy="true" />;
  }
  if (summary.isError) {
    return plainLine(
      <>
        <Group gap={6} wrap="nowrap">
          <IconAlertTriangle
            size={16}
            color="var(--mantine-color-warn-text)"
            style={{ flexShrink: 0 }}
          />
          <Text size="xs">{t('Could not check unpaid bills')}</Text>
        </Group>
        <Button
          size="xs"
          variant="light"
          h={isMobile ? 44 : undefined}
          style={{ flexShrink: 0 }}
          leftSection={<IconRefresh size={14} />}
          onClick={() => void summary.refetch()}
          data-log-id="billing.unpaid-bills-retry"
        >
          {t('Retry')}
        </Button>
      </>,
      'alert'
    );
  }

  const { balanceDueCents, overdueCents, unpaidBillCount } = summary.data;
  if (unpaidBillCount === 0) {
    return plainLine(
      <Text size="xs" c="dimmed">
        {t('No unpaid bills')}
      </Text>
    );
  }

  const color = overdueCents > 0 ? 'error' : 'warn';
  const count = `${unpaidBillCount} ${unpaidBillCount === 1 ? t('bill') : t('bills')}`;
  const line = (
    <UnstyledButton
      w="100%"
      mih={height}
      px="xs"
      py={4}
      onClick={() => setIsListOpen((isOpen) => !isOpen)}
      aria-haspopup="dialog"
      aria-expanded={isListOpen}
      style={{
        backgroundColor: colorVar(color, 'light'),
        borderRadius: 'var(--mantine-radius-default)',
      }}
      data-log-id="billing.unpaid-bills"
    >
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Text size="xs" fw={600}>
          {t('Previous unpaid')}
        </Text>
        <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
          <Text size="sm" fw={700} c={color} style={TABULAR}>
            {formatMoney(balanceDueCents)}
          </Text>
          <IconChevronRight size={14} color="var(--text-muted)" aria-hidden />
        </Group>
      </Group>
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Text size="xs" c="dimmed">
          {count}
        </Text>
        {overdueCents > 0 && (
          <Text size="xs" c={color} style={TABULAR}>
            {formatMoney(overdueCents)} {t('overdue')}
          </Text>
        )}
      </Group>
    </UnstyledButton>
  );

  const list = (
    <>
      <Box mah={isMobile ? '60dvh' : rem(360)} style={{ overflowY: 'auto' }}>
        <UnpaidBillList customerKey={customerKey} />
      </Box>
      <Button
        fullWidth
        mt="xs"
        size="xs"
        variant="light"
        h={isMobile ? 44 : undefined}
        leftSection={<IconUser size={14} />}
        onClick={() => {
          setIsListOpen(false);
          setIsCustomerOpen(true);
        }}
        data-log-id="billing.unpaid-bills-customer"
      >
        {t('View customer')}
      </Button>
    </>
  );

  return (
    <>
      {isMobile ? (
        <>
          {line}
          <Drawer
            opened={isListOpen}
            onClose={() => setIsListOpen(false)}
            position="bottom"
            size="auto"
            classNames={{ content: 'bottom-sheet' }}
            title={t('Previous unpaid bills')}
          >
            {list}
          </Drawer>
        </>
      ) : (
        <Popover
          opened={isListOpen}
          onChange={setIsListOpen}
          position="bottom-end"
          shadow="md"
          width="min(420px, calc(100vw - 32px))"
          trapFocus
          returnFocus
        >
          <Popover.Target>{line}</Popover.Target>
          {/* Escape stops here: the billing screen's own Escape would take the focus away. */}
          <Popover.Dropdown
            p="sm"
            aria-label={t('Previous unpaid bills')}
            onKeyDown={(event) => {
              if (event.key === 'Escape') event.stopPropagation();
            }}
          >
            {list}
          </Popover.Dropdown>
        </Popover>
      )}
      <BillCustomerDrawer
        customerKey={customerKey}
        opened={isCustomerOpen}
        onClose={() => setIsCustomerOpen(false)}
      />
    </>
  );
};
