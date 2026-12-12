import { t } from '@/shared/i18n/t';
import { Paper, Stack, Text, Title } from '@mantine/core';
import { FadeIn } from '@/shared/motion';
import type { BillingLayout } from '../lib/billingLayout';
import { BillingLayoutCards } from './BillingLayoutCards';

export interface BillingLayoutChooserProps {
  onSelect: (layout: BillingLayout) => void;
}

/** Shown on a computer until this login picks a billing layout; nothing else of billing runs. */
export function BillingLayoutChooser({ onSelect }: BillingLayoutChooserProps) {
  return (
    <Paper
      withBorder
      h="100%"
      p="xl"
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', overflowY: 'auto' }}
    >
      <FadeIn>
        <Stack gap="lg" maw={760}>
          <Stack gap={4}>
            <Title order={2}>{t('How do you want the billing screen?')}</Title>
            <Text c="dimmed">
              {t('Pick the one that suits how you sell. You can change it later in Settings.')}
            </Text>
          </Stack>
          <BillingLayoutCards value={undefined} onSelect={onSelect} />
        </Stack>
      </FadeIn>
    </Paper>
  );
}
