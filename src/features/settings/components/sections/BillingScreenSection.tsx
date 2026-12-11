import { t } from '@/shared/i18n/t';
import { Stack, Text } from '@mantine/core';
import { SectionShell } from '../SectionShell';
// Direct paths, not the billing barrel, so the billing screen stays out of the Settings bundle.
import { BillingLayoutCards } from '@/features/billing/components/BillingLayoutCards';
import { useBillingLayout } from '@/features/billing/hooks/useBillingLayout';

/** Which billing screen layout this login uses on a computer. Saved as soon as it is picked. */
export const BillingScreenSection = () => {
  const [chosen, setLayout] = useBillingLayout();
  return (
    <SectionShell
      title={t('Billing Screen')}
      description={t('How the billing screen looks for you on a computer.')}
      isDirty={false}
      onSave={() => undefined}
      onCancel={() => undefined}
      hideActions
    >
      <Stack gap="md">
        <BillingLayoutCards value={chosen} onSelect={setLayout} />
        <Text size="sm" c="dimmed">
          {t('On a tablet or phone, billing always uses Classic.')}
        </Text>
      </Stack>
    </SectionShell>
  );
};
