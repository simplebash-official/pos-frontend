import { Badge, Button, Group, Stack, Text } from '@mantine/core';
import { IconPlus, IconWallet, IconX } from '@tabler/icons-react';
import { DrawerCard } from '@/shared/components/drawer';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { FadeIn } from '@/shared/motion';
import type { JobAdvance } from '../hooks/useJobAdvance';
import { AdvancePaymentFields } from './AdvancePaymentFields';
import { AdvanceShiftAlert } from './AdvanceShiftAlert';

const OptionalBadge = () => (
  <Badge size="sm" variant="default">
    {t('Optional')}
  </Badge>
);

/** The part of a new job's form where the customer's advance is taken, if they pay one. */
export const JobAdvanceSection = ({ advance }: { advance: JobAdvance }) => {
  const isMobile = useIsMobile();
  if (!advance.offered) return null;

  if (advance.form === null) {
    return (
      <button
        type="button"
        className="choice-card choice-more"
        disabled={advance.jobClosed}
        onClick={() => advance.toggle(true)}
      >
        <IconWallet size={22} aria-hidden color="var(--text-secondary)" />
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Group gap="xs">
            <Text size="sm" fw={700}>
              {t('Take an advance')}
            </Text>
            <OptionalBadge />
          </Group>
          <Text size="xs" c="dimmed">
            {advance.jobClosed
              ? t('A cancelled or delivered job cannot take an advance.')
              : t('Customer paying something now?')}
          </Text>
        </Stack>
        <IconPlus size={18} aria-hidden color="var(--mantine-primary-color-filled)" />
      </button>
    );
  }

  return (
    <FadeIn>
      <DrawerCard
        label={t('Advance')}
        icon={<IconWallet size={14} />}
        action={
          <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
            <OptionalBadge />
            <Button
              type="button"
              variant="subtle"
              c="dimmed"
              size="compact-sm"
              h={isMobile ? 44 : undefined}
              leftSection={<IconX size={14} />}
              onClick={() => advance.toggle(false)}
            >
              {t('Remove')}
            </Button>
          </Group>
        }
      >
        <Stack gap="lg">
          <AdvancePaymentFields
            form={advance.form}
            onChange={advance.change}
            isMobile={isMobile}
            autoFocusAmount={!isMobile}
          />
          {advance.blockedByShift && <AdvanceShiftAlert shiftCounting={advance.shiftCounting} />}
        </Stack>
      </DrawerCard>
    </FadeIn>
  );
};
