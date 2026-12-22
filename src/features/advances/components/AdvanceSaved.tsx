import { Button, Group, Stack, Text, ThemeIcon, rem } from '@mantine/core';
import { IconCheck, IconPrinter } from '@tabler/icons-react';
import { formatMoney } from '@/shared/calculations/currency';
import { t } from '@/shared/i18n/t';
import { FadeIn } from '@/shared/motion';
import type { Advance } from '../types';

export interface AdvanceSavedProps {
  advance: Advance;
  isMobile: boolean;
  onDone: () => void;
  onPrintReceipt: (advance: Advance) => void;
}

/** Said once the advance is saved, with the receipt one tap away. */
export const AdvanceSaved = ({ advance, isMobile, onDone, onPrintReceipt }: AdvanceSavedProps) => (
  <FadeIn>
    <Stack gap="md" align="center" py="md" data-testid="advance-saved">
      <ThemeIcon size={rem(64)} radius="xl" color="ok" variant="light">
        <IconCheck size={32} />
      </ThemeIcon>
      <Stack gap={rem(2)} align="center">
        <Text fw={700}>{t('Advance recorded')}</Text>
        <Text fz={rem(32)} fw={800} lh={1.2}>
          {formatMoney(advance.amountCents)}
        </Text>
        <Text size="sm" c="dimmed">
          {t('from')} {advance.customerNameSnapshot} · {advance.advanceNumber}
        </Text>
      </Stack>
      <Text size="sm" c="dimmed" ta="center">
        {t('The shop now holds')} {formatMoney(advance.remainingCents)}{' '}
        {t('for this advance. It can pay the bill later.')}
      </Text>
      <Group justify="center" mt="md" gap="sm">
        <Button variant="default" onClick={onDone} h={isMobile ? 44 : 36}>
          {t('Done')}
        </Button>
        <Button
          color="brand"
          h={isMobile ? 44 : 36}
          leftSection={<IconPrinter size={16} />}
          onClick={() => onPrintReceipt(advance)}
          data-log-id="advances.print-receipt"
        >
          {t('Print receipt')}
        </Button>
      </Group>
    </Stack>
  </FadeIn>
);
