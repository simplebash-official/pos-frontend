import { t } from '@/shared/i18n/t';
import { Paper, Group, Text, Button, Stack, Badge, ThemeIcon } from '@mantine/core';
import { IconUser, IconPlus } from '@tabler/icons-react';
import { useCartCustomer } from '../hooks/useCart';
import { useBillTo } from '../hooks/useBillTo';
import { BillToCard } from './BillToCard';
import { formatMoney } from '@/shared/lib/money';
import { getActionShortcut } from '@/shared/lib/shortcuts';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { focusBarcodeScanner } from '../lib/focusScanner';

export interface CustomerStripProps {
  onOpenCustomerPicker: () => void;
}

/** Who the bill is for: the job owners, an attached customer, or a walk-in. */
export function CustomerStrip({ onOpenCustomerPicker }: CustomerStripProps) {
  const { customerName, customerPhone, customerBalanceCents, attachCustomer } = useCartCustomer();
  const billTo = useBillTo();
  const isMobile = useIsMobile();

  return (
    <>
      {billTo.status !== 'none' ? (
        <BillToCard billTo={billTo} onOpenCustomerPicker={onOpenCustomerPicker} />
      ) : customerName ? (
        <Paper
          className="billing-card"
          p="xs"
          withBorder
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <Group justify="space-between" align="center" wrap="nowrap">
            <Group gap="xs" wrap="nowrap" align="center" style={{ minWidth: 0, flex: 1 }}>
              <ThemeIcon size={36} color="blue" variant="light" style={{ flexShrink: 0 }}>
                <IconUser size={18} />
              </ThemeIcon>
              <Stack gap={0} style={{ minWidth: 0, flex: 1 }}>
                <Group gap="xs" align="center" wrap="nowrap">
                  <Text size="sm" fw={700} lineClamp={1}>
                    {customerName}
                  </Text>
                  {customerBalanceCents > 0 && (
                    <Badge
                      size="xs"
                      color="red"
                      variant="light"
                      radius="xl"
                      fw={600}
                      style={{ flexShrink: 0 }}
                    >
                      {t('Bal:')} {formatMoney(customerBalanceCents)}
                    </Badge>
                  )}
                </Group>
                {customerPhone && (
                  <Text size="xs" c="dimmed" lineClamp={1}>
                    {customerPhone}
                  </Text>
                )}
              </Stack>
            </Group>

            <Group gap={6} wrap="nowrap" align="center" style={{ flexShrink: 0 }}>
              <Button size="xs" variant="light" color="blue" onClick={onOpenCustomerPicker}>
                {t('Change')}
              </Button>
              <Button
                size="xs"
                variant="light"
                color="red"
                onClick={() => {
                  attachCustomer(null, null);
                  focusBarcodeScanner(true);
                }}
              >
                {t('Detach')}
              </Button>
            </Group>
          </Group>
        </Paper>
      ) : (
        <Paper
          className="billing-card"
          p="xs"
          withBorder
          style={{
            backgroundColor: 'var(--bg-card)',
            cursor: 'pointer',
          }}
          onClick={onOpenCustomerPicker}
        >
          <Group justify="space-between" align="center">
            <Group gap="xs">
              <IconUser size={18} color="var(--text-muted)" />
              <Text size="sm" c="dimmed">
                {t('Walk-in customer')}
              </Text>
            </Group>
            <Button
              size="xs"
              variant="light"
              color="blue"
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
        </Paper>
      )}
    </>
  );
}
