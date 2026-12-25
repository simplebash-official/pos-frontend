import { t } from '@/shared/i18n/t';
import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Button } from '@mantine/core';
import { IconCloudOff } from '@tabler/icons-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  initializeAuth,
  logout,
  selectIsAuthenticated,
  selectIsAuthInitialized,
  selectIsAuthLoading,
  selectIsServerUnreachable,
} from '@/store/slices/authSlice';
import { useSetupStatus } from '@/features/onboarding/hooks/useSetupStatus';
import { PageLoader } from '@/shared/components/PageLoader';
import { ProblemScreen } from '@/shared/components/ProblemScreen';
import { ROUTES } from '@/constants/routes';
import { isTauri } from '@/shared/lib/runtime';

export interface RequireAuthProps {
  children: ReactNode;
}

export const RequireAuth = ({ children }: RequireAuthProps) => {
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const isInitialized = useAppSelector(selectIsAuthInitialized);
  const isLoading = useAppSelector(selectIsAuthLoading);
  const isServerUnreachable = useAppSelector(selectIsServerUnreachable);
  const dispatch = useAppDispatch();
  const { data: status, isPending: isStatusPending } = useSetupStatus();
  const location = useLocation();

  // Before the wait below: with no connection the setup status never arrives.
  if (isServerUnreachable && !isLoading) {
    return (
      <ProblemScreen
        icon={<IconCloudOff size={48} color="var(--text-muted)" />}
        title={t('Cannot reach the server')}
        message={t('Check your internet connection, then try again. You are still signed in.')}
        fullHeight
      >
        <Button onClick={() => dispatch(initializeAuth())}>{t('Try again')}</Button>
        <Button variant="default" onClick={() => dispatch(logout())}>
          {t('Sign Out')}
        </Button>
      </ProblemScreen>
    );
  }

  // Also wait for this session's setup status, so a set-up shop is never
  // bounced to /welcome (or a new one flashed the dashboard) on a guess.
  if (!isInitialized || isLoading || (isAuthenticated && isStatusPending)) {
    return (
      <PageLoader
        variant="orb"
        orbState="connecting"
        size={88}
        title={t('Signing you in...')}
        subtitle={t('This takes a moment.')}
        height="100vh"
      />
    );
  }

  if (!isAuthenticated) {
    if (status && !status.setup_completed && isTauri()) {
      return <Navigate to={ROUTES.WELCOME} replace />;
    }
    return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  if (status && !status.setup_completed) {
    return <Navigate to={ROUTES.WELCOME} replace />;
  }

  return <>{children}</>;
};
