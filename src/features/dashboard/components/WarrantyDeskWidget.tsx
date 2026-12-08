import { Button } from '@mantine/core';
import { IconArrowRight, IconShieldCheck } from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants';
import { WarrantyMetrics } from '@/features/warranties';
import { t } from '@/shared/i18n/t';
import { DashboardSection } from './DashboardSection';

/** The warranty desk's numbers on the dashboard, with a way into the Warranties page. */
export const WarrantyDeskWidget = () => {
  const navigate = useNavigate();
  return (
    <DashboardSection
      title={t('Warranties')}
      description={t('What is covered, what ends this week, and the claims in hand.')}
      icon={IconShieldCheck}
      accent="--dash-accent-teal"
      aside={
        <Button
          variant="subtle"
          h={44}
          rightSection={<IconArrowRight size={16} />}
          onClick={() => navigate(ROUTES.WARRANTIES)}
        >
          {t('Open warranties')}
        </Button>
      }
    >
      <WarrantyMetrics />
    </DashboardSection>
  );
};
