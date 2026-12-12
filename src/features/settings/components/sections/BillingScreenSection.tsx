import { t } from '@/shared/i18n/t';
import { SectionShell } from '../SectionShell';
// Direct paths, not the billing barrel, so the billing screen stays out of the Settings bundle.
import { BillingLayoutCards } from '@/features/billing/components/BillingLayoutCards';
import { useBillingLayout } from '@/features/billing/hooks/useBillingLayout';

/** Which billing screen layout this login uses. Saved as soon as it is picked. */
export const BillingScreenSection = () => {
  const [chosen, setLayout] = useBillingLayout();
  return (
    <SectionShell
      title={t('Billing Screen')}
      description={t('How the billing screen looks for you.')}
      isDirty={false}
      onSave={() => undefined}
      onCancel={() => undefined}
      hideActions
    >
      <BillingLayoutCards value={chosen} onSelect={setLayout} />
    </SectionShell>
  );
};
