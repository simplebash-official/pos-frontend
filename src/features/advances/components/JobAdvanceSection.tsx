import { Stack, Switch } from '@mantine/core';
import { IconWallet } from '@tabler/icons-react';
import { DrawerCard } from '@/shared/components/drawer';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import type { JobAdvance } from '../hooks/useJobAdvance';
import { AdvancePaymentFields } from './AdvancePaymentFields';
import { AdvanceShiftAlert } from './AdvanceShiftAlert';

/** The part of a new job's form where the customer's advance is taken. */
export const JobAdvanceSection = ({ advance }: { advance: JobAdvance }) => {
  const isMobile = useIsMobile();
  if (!advance.offered) return null;

  return (
    <DrawerCard label={t('Advance')} icon={<IconWallet size={14} />}>
      <Stack gap="lg">
        <Switch
          size="md"
          label={t('Customer is paying an advance')}
          description={advance.jobClosed ? t('A cancelled or delivered job cannot take an advance.') : undefined}
          checked={advance.form !== null}
          disabled={advance.jobClosed}
          onChange={(e) => advance.toggle(e.currentTarget.checked)}
        />
        {advance.form !== null && (
          <>
            <AdvancePaymentFields
              form={advance.form}
              onChange={advance.change}
              isMobile={isMobile}
              autoFocusAmount={false}
            />
            {advance.blockedByShift && <AdvanceShiftAlert shiftCounting={advance.shiftCounting} />}
          </>
        )}
      </Stack>
    </DrawerCard>
  );
};
