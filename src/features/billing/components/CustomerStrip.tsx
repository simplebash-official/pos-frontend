import { useState, type ReactNode } from 'react';
import { t } from '@/shared/i18n/t';
import { HeldAdvanceChip } from '@/features/advances';
import {
  Box,
  Paper,
  Group,
  Text,
  Button,
  Stack,
  Badge,
  ThemeIcon,
  UnstyledButton,
} from '@mantine/core';
import { IconChevronRight, IconUser, IconPlus } from '@tabler/icons-react';
import { useCartCustomer } from '../hooks/useCart';
import { useBillTo } from '../hooks/useBillTo';
import { BillCustomerDrawer } from './BillCustomerDrawer';
import { BillToCard } from './BillToCard';
import { formatMoney } from '@/shared/lib/money';
import { getActionShortcut } from '@/shared/lib/shortcuts';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { focusBarcodeScanner } from '../lib/focusScanner';

export interface CustomerStripProps {
  onOpenCustomerPicker: () => void;
  /** Whole-bill actions drawn at the end of this card; `null` when the screen shows them elsewhere. */
  billActions: ReactNode | null;
}

/** Who the bill is for: the job owners, an attached customer, or a walk-in. */
export function CustomerStrip({ onOpenCustomerPicker, billActions }: CustomerStripProps) {
  const { customerId, customerName, customerPhone, customerBalanceCents, attachCustomer } =
    useCartCustomer();
  const billTo = useBillTo();
  const isMobile = useIsMobile();
  // Stays in place once it has been opened, so it can slide shut.
  const [viewed, setViewed] = useState<{ customerKey: string; opened: boolean } | null>(null);
  const viewCustomer = (customerKey: string) => setViewed({ customerKey, opened: true });
  const asking = billTo.unanswered.length > 0;
  const hasActions = billActions !== null;
  const walkIn = billTo.status === 'none' && !customerName;

  // One card for every state, so the actions never remount (that would close their windows) and are
  // never inside the walk-in click target (their clicks, dialogs included, would open the picker).
  return (
    <Paper
      className="billing-card"
      p={0}
      withBorder
      style={{
        backgroundColor: asking ? 'var(--mantine-color-warn-light)' : 'var(--bg-card)',
        borderColor: asking ? 'var(--mantine-color-warn-text)' : undefined,
      }}
    >
      <Group gap={0} align="center">
        <Box
          p="xs"
          style={{ flex: '1 1 260px', minWidth: 0, cursor: walkIn ? 'pointer' : undefined }}
          onClick={walkIn ? onOpenCustomerPicker : undefined}
        >
          {billTo.status !== 'none' ? (
            <BillToCard
              billTo={billTo}
              onOpenCustomerPicker={onOpenCustomerPicker}
              onViewCustomer={viewCustomer}
            />
          ) : customerName ? (
            <Group
              justify={hasActions ? 'flex-start' : 'space-between'}
              align="center"
              wrap="nowrap"
            >
              <Group
                gap="xs"
                wrap="nowrap"
                align="center"
                style={{ minWidth: 0, flex: hasActions ? undefined : 1 }}
              >
                <ThemeIcon size={36} color="brand" variant="light" style={{ flexShrink: 0 }}>
                  <IconUser size={18} />
                </ThemeIcon>
                <Stack gap={0} style={{ minWidth: 0, flex: 1 }}>
                  {/* The name has the first line to itself, so the badges never squeeze it out. */}
                  <Group gap="xs" align="center" wrap="nowrap">
                    {customerId === null ? (
                      <Text size="sm" fw={700} lineClamp={1}>
                        {customerName}
                      </Text>
                    ) : (
                      <UnstyledButton
                        className="customer-link"
                        onClick={() => viewCustomer(customerId)}
                        aria-label={`${t('View customer')}: ${customerName}`}
                        style={{ minWidth: 0 }}
                        data-log-id="billing.view-customer"
                      >
                        <Group gap={2} wrap="nowrap">
                          <Text size="sm" fw={700} lineClamp={1}>
                            {customerName}
                          </Text>
                          <IconChevronRight size={14} style={{ flexShrink: 0 }} />
                        </Group>
                      </UnstyledButton>
                    )}
                  </Group>
                  <Group gap="2px var(--mantine-spacing-xs)" align="center">
                    {customerPhone && (
                      <Text size="xs" c="dimmed" lineClamp={1}>
                        {customerPhone}
                      </Text>
                    )}
                    <HeldAdvanceChip customerKey={customerId} />
                    {customerBalanceCents > 0 && (
                      <Badge
                        size="xs"
                        color="error"
                        variant="light"
                        radius="xl"
                        fw={600}
                        style={{ flexShrink: 0 }}
                      >
                        {t('Bal:')} {formatMoney(customerBalanceCents)}
                      </Badge>
                    )}
                  </Group>
                </Stack>
              </Group>

              <Group gap={6} wrap="nowrap" align="center" style={{ flexShrink: 0 }}>
                <Button size="xs" variant="light" color="brand" onClick={onOpenCustomerPicker}>
                  {t('Change')}
                </Button>
                <Button
                  size="xs"
                  variant="light"
                  color="error"
                  onClick={() => {
                    attachCustomer(null, null);
                    focusBarcodeScanner(true);
                  }}
                >
                  {t('Detach')}
                </Button>
              </Group>
            </Group>
          ) : (
            <Group justify={hasActions ? 'flex-start' : 'space-between'} align="center">
              <Group gap="xs">
                <IconUser size={18} color="var(--text-muted)" />
                <Text size="sm" c="dimmed">
                  {t('Walk-in customer')}
                </Text>
              </Group>
              <Button
                size="xs"
                variant="light"
                color="brand"
                leftSection={<IconPlus size={12} />}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCustomerPicker();
                }}
              >
                {isMobile
                  ? t('Attach')
                  : `${t('Attach')} (${getActionShortcut('attachCustomer').formattedPrimary})`}
              </Button>
            </Group>
          )}
        </Box>
        {hasActions && (
          <Group data-testid="bill-actions" gap="xs" wrap="wrap" px="xs" pb={4} pt={4} ml="auto">
            {billActions}
          </Group>
        )}
      </Group>
      {viewed !== null && viewed.customerKey === customerId && (
        <BillCustomerDrawer
          customerKey={viewed.customerKey}
          opened={viewed.opened}
          onClose={() => setViewed({ ...viewed, opened: false })}
        />
      )}
    </Paper>
  );
}
