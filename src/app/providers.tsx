import { ReactNode, useState, useEffect, useRef } from 'react';
import { Provider as ReduxProvider } from 'react-redux';
import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { ModalsProvider } from '@mantine/modals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { attachMutationFeedback } from '@/api/mutationFeedback';
import {
  createLoggingMutationCache,
  createLoggingQueryCache,
} from '@/shared/logging/capture/query';
import { store } from '@/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { initializeAuth } from '@/store/slices/authSlice';
import { selectAppLanguage } from '@/store/slices/settingsSlice';
import { PwaUpdateProvider } from '@/app/pwa/PwaUpdateContext';
import { AppUpdateProvider } from '@/app/update/AppUpdateContext';
import { ConnectionWatcher } from '@/app/components/ConnectionWatcher';
import { ForgetDataOnSignOut } from '@/app/components/ForgetDataOnSignOut';
import { UnconfirmedWriteWindow } from '@/app/components/UnconfirmedWriteWindow';
import { HeldCartCatchupNotifier } from '@/app/components/HeldCartCatchupNotifier';
import { BillReminderNotifier } from '@/features/expenses/components/BillReminderNotifier';
import { NotificationStream } from '@/features/notifications';
import { LiveRefresh, PresenceHeartbeat } from '@/features/sync-status';
import { reduxColorSchemeManager } from '@/store/colorSchemeManager';
import { mantineTheme } from '@/styles/theme';
import { mantineCssVariableResolver } from '@/styles/cssVariablesResolver';
import { LayoutTierProvider } from '@/shared/hooks/useResponsive';
import { UiScaleProvider } from '@/shared/ui-scale';
import { CalculatorProvider } from '@/shared/components/calculator';
import '@/offline/connectivity/onlineManagerBridge';

import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/charts/styles.css';
import '@/styles/global.css';

export interface AppProvidersProps {
  children: ReactNode;
}

const AuthInitializer = ({ children }: { children: ReactNode }) => {
  const dispatch = useAppDispatch();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    dispatch(initializeAuth());
  }, [dispatch]);

  return <>{children}</>;
};

const LanguageRemounter = ({ children }: { children: ReactNode }) => {
  const language = useAppSelector(selectAppLanguage);
  // Changing the key forces a full unmount and remount of the app when language changes.
  // This allows us to use a simple pure function t() without React hooks.
  return (
    <div key={language} style={{ display: 'contents' }}>
      {children}
    </div>
  );
};

export const AppProviders = ({ children }: AppProvidersProps) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: createLoggingQueryCache(),
        mutationCache: attachMutationFeedback(createLoggingMutationCache()),
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 5, // 5 minutes
            // Changes made elsewhere mark screens stale as they happen
            // (`LiveRefresh`); coming back to the window reloads anything
            // that went stale meanwhile, as a safety net.
            refetchOnWindowFocus: true,
            retry: 1,
          },
          // Never held back while offline: a payment kept waiting would be sent later, by itself.
          mutations: { networkMode: 'always' },
        },
      })
  );

  return (
    <ReduxProvider store={store}>
      <LanguageRemounter>
        <AuthInitializer>
          <QueryClientProvider client={queryClient}>
            <MantineProvider
              theme={mantineTheme}
              cssVariablesResolver={mantineCssVariableResolver}
              colorSchemeManager={reduxColorSchemeManager}
              defaultColorScheme="light"
            >
              <Notifications position="top-right" zIndex={1000} limit={4} />
              <LayoutTierProvider>
                <UiScaleProvider>
                  <PwaUpdateProvider>
                    <AppUpdateProvider>
                      <ConnectionWatcher />
                      <ForgetDataOnSignOut />
                      <UnconfirmedWriteWindow />
                      <HeldCartCatchupNotifier />
                      <LiveRefresh />
                      <PresenceHeartbeat />
                      <NotificationStream />
                      <BillReminderNotifier />
                      <ModalsProvider>
                        <CalculatorProvider>{children}</CalculatorProvider>
                      </ModalsProvider>
                    </AppUpdateProvider>
                  </PwaUpdateProvider>
                </UiScaleProvider>
              </LayoutTierProvider>
            </MantineProvider>
          </QueryClientProvider>
        </AuthInitializer>
      </LanguageRemounter>
    </ReduxProvider>
  );
};
