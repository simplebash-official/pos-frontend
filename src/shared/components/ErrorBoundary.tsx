import { t } from '@/shared/i18n/t';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { ROUTES } from '@/constants';
import { ProblemScreen } from './ProblemScreen';

const WarningIcon = () => <IconAlertTriangle size={48} color="var(--mantine-color-error-filled)" />;

/** The whole window failed: the last resort around the app's own frame. */
export const ErrorBoundary = () => (
  <ProblemScreen
    icon={<WarningIcon />}
    title={t('Something went wrong')}
    message={t('The app ran into a problem. Go back to the dashboard and try again.')}
    fullHeight
  >
    <Button onClick={() => (window.location.href = ROUTES.DASHBOARD)}>
      {t('Return to Dashboard')}
    </Button>
  </ProblemScreen>
);

/**
 * One page failed. It is drawn inside the app's frame, so the menu still works
 * and the bill on the counter is kept.
 */
export const PageErrorBoundary = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <ProblemScreen
      icon={<WarningIcon />}
      title={t('This page has a problem')}
      message={t('Try again, or open another page from the menu. If it keeps happening, reload.')}
    >
      {/* Going to the same address again is what clears the router's error. */}
      <Button onClick={() => navigate(location, { replace: true })}>{t('Try again')}</Button>
      {/* A page that failed to download is only asked for again after a reload. */}
      <Button variant="default" onClick={() => window.location.reload()}>
        {t('Reload')}
      </Button>
    </ProblemScreen>
  );
};
