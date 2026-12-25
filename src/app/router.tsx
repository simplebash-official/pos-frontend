/* eslint-disable react-refresh/only-export-components */
import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from './layout/AppShell';
import { RequireAuth } from './components/RequireAuth';
import { RequireAdmin } from './components/RequireAdmin';
import { RequireSettingsAccess } from './components/RequireSettingsAccess';
import { RequirePermission } from './components/RequirePermission';
import { GuestOnly } from './components/GuestOnly';
import { SignedOutUpdate } from './update/SignedOutUpdate';
import { PageSkeleton } from '@/shared/components/PageSkeleton';
import { BillingPageSkeleton } from '@/shared/components/BillingPageSkeleton';
import { ErrorBoundary, PageErrorBoundary } from '@/shared/components/ErrorBoundary';
import { NotFoundPage } from '@/shared/components/NotFoundPage';
import { ROUTES, ROUTE_PATHS } from '@/constants';
import { PERMISSIONS } from '@/constants/permissions';

// Code-split features using direct dynamic imports (avoids barrel re-export bloat)
const DashboardPage = lazy(() =>
  import('@/features/dashboard/components/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  }))
);
const BillingCounter = lazy(() =>
  import('@/features/billing/components/BillingCounter').then((m) => ({
    default: m.BillingCounter,
  }))
);
const WarrantiesPage = lazy(() =>
  import('@/features/warranties/components/WarrantiesPage').then((m) => ({
    default: m.WarrantiesPage,
  }))
);
const InvoicesList = lazy(() =>
  import('@/features/invoices/components/InvoicesList').then((m) => ({ default: m.InvoicesList }))
);
const RegisterShiftsPage = lazy(() =>
  import('@/features/billing/components/sessions/RegisterShiftsPage').then((m) => ({
    default: m.RegisterShiftsPage,
  }))
);
const JobsPage = lazy(() =>
  import('@/features/jobs/components/JobsPage').then((m) => ({ default: m.JobsPage }))
);
const ExpensesPage = lazy(() =>
  import('@/features/expenses/components/ExpensesPage').then((m) => ({
    default: m.ExpensesPage,
  }))
);
const IncomePage = lazy(() =>
  import('@/features/income/components/IncomePage').then((m) => ({ default: m.IncomePage }))
);
const MoneyReportsPage = lazy(() =>
  import('@/features/finance-reports/components/MoneyReportsPage').then((m) => ({
    default: m.MoneyReportsPage,
  }))
);
const MoneyAccountsPage = lazy(() =>
  import('@/features/money-accounts/components/MoneyAccountsPage').then((m) => ({
    default: m.MoneyAccountsPage,
  }))
);
const HeldAdvancesPage = lazy(() =>
  import('@/features/advances/components/HeldAdvancesPage').then((m) => ({
    default: m.HeldAdvancesPage,
  }))
);
const BalancesPage = lazy(() =>
  import('@/features/balances/components/BalancesPage').then((m) => ({ default: m.BalancesPage }))
);
const BundlesPage = lazy(() =>
  import('@/features/bundles/components/BundlesPage').then((m) => ({
    default: m.BundlesPage,
  }))
);
const QuotationsPage = lazy(() =>
  import('@/features/quotations/components/QuotationsPage').then((m) => ({
    default: m.QuotationsPage,
  }))
);
const ProductTable = lazy(() =>
  import('@/features/inventory/components/ProductTable').then((m) => ({ default: m.ProductTable }))
);
const LabelsPage = lazy(() =>
  import('@/features/labels/components/LabelsPage').then((m) => ({ default: m.LabelsPage }))
);
const CustomerList = lazy(() =>
  import('@/features/customers/components/CustomerList').then((m) => ({ default: m.CustomerList }))
);
const SupplierList = lazy(() =>
  import('@/features/suppliers/components/SupplierList').then((m) => ({ default: m.SupplierList }))
);
const EmployeeList = lazy(() =>
  import('@/features/employees/components/EmployeeList').then((m) => ({ default: m.EmployeeList }))
);
const UsersList = lazy(() =>
  import('@/features/users/components/UsersList').then((m) => ({ default: m.UsersList }))
);
const AnalyticsReportsPage = lazy(() =>
  import('@/features/reports/components/AnalyticsReportsPage').then((m) => ({
    default: m.AnalyticsReportsPage,
  }))
);
const SettingsPage = lazy(() =>
  import('@/features/settings/components/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const EmailLoginScreen = lazy(() =>
  import('@/features/auth/components/EmailLoginScreen').then((m) => ({
    default: m.EmailLoginScreen,
  }))
);
const ForgotPasswordScreen = lazy(() =>
  import('@/features/auth/components/ForgotPasswordScreen').then((m) => ({
    default: m.ForgotPasswordScreen,
  }))
);
const ResetPasswordScreen = lazy(() =>
  import('@/features/auth/components/ResetPasswordScreen').then((m) => ({
    default: m.ResetPasswordScreen,
  }))
);
const AccountSuspendedPage = lazy(() =>
  import('@/features/account/components/AccountSuspendedPage').then((m) => ({
    default: m.AccountSuspendedPage,
  }))
);
const WelcomeWizard = lazy(() =>
  import('@/features/onboarding/components/WelcomeWizard').then((m) => ({
    default: m.WelcomeWizard,
  }))
);
const StandalonePrintView = lazy(() =>
  import('@/features/billing/components/StandalonePrintView').then((m) => ({
    default: m.StandalonePrintView,
  }))
);

export const router = createBrowserRouter([
  {
    path: ROUTES.HOME,
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    errorElement: <ErrorBoundary />,
    children: [
      {
        errorElement: <PageErrorBoundary />,
        children: [
          {
            index: true,
            element: <Navigate to={ROUTES.DASHBOARD} replace />,
          },
          {
            path: ROUTE_PATHS.DASHBOARD,
            element: (
              <Suspense fallback={<PageSkeleton />}>
                <DashboardPage />
              </Suspense>
            ),
          },
          {
            path: ROUTE_PATHS.BILLING,
            element: (
              <Suspense fallback={<BillingPageSkeleton />}>
                <BillingCounter />
              </Suspense>
            ),
          },
          {
            path: ROUTE_PATHS.SHIFTS,
            element: (
              <RequirePermission permissions={[PERMISSIONS.REGISTER_SESSIONS_VIEW]}>
                <Suspense fallback={<PageSkeleton />}>
                  <RegisterShiftsPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.INVOICES,
            element: (
              <Suspense fallback={<PageSkeleton />}>
                <InvoicesList />
              </Suspense>
            ),
          },
          {
            path: ROUTE_PATHS.JOBS,
            element: (
              <Suspense fallback={<PageSkeleton />}>
                <JobsPage />
              </Suspense>
            ),
          },
          {
            path: ROUTE_PATHS.WARRANTIES,
            element: (
              <RequirePermission permissions={[PERMISSIONS.WARRANTIES_VIEW]}>
                <Suspense fallback={<PageSkeleton />}>
                  <WarrantiesPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.QUOTATIONS,
            element: (
              <RequirePermission permissions={[PERMISSIONS.QUOTATIONS_MANAGE]}>
                <Suspense fallback={<PageSkeleton />}>
                  <QuotationsPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.INVENTORY_BUNDLES,
            element: (
              <RequirePermission permissions={[PERMISSIONS.BUNDLES_MANAGE]}>
                <Suspense fallback={<PageSkeleton />}>
                  <BundlesPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.EXPENSES,
            element: (
              <RequirePermission permissions={[PERMISSIONS.EXPENSES_VIEW]}>
                <Suspense fallback={<PageSkeleton />}>
                  <ExpensesPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.INCOME,
            element: (
              <RequirePermission permissions={[PERMISSIONS.INCOME_VIEW]}>
                <Suspense fallback={<PageSkeleton />}>
                  <IncomePage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.MONEY_ACCOUNTS,
            element: (
              <RequirePermission permissions={[PERMISSIONS.ACCOUNTS_VIEW]}>
                <Suspense fallback={<PageSkeleton />}>
                  <MoneyAccountsPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.MONEY_REPORTS,
            element: (
              <RequirePermission permissions={[PERMISSIONS.REPORTS_VIEW]}>
                <Suspense fallback={<PageSkeleton />}>
                  <MoneyReportsPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.HELD_ADVANCES,
            element: (
              <RequirePermission permissions={[PERMISSIONS.ADVANCES_VIEW]}>
                <Suspense fallback={<PageSkeleton />}>
                  <HeldAdvancesPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.BALANCES,
            element: (
              <RequirePermission permissions={[PERMISSIONS.BALANCES_VIEW]}>
                <Suspense fallback={<PageSkeleton />}>
                  <BalancesPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.INVENTORY,
            element: (
              <Suspense fallback={<PageSkeleton />}>
                <ProductTable />
              </Suspense>
            ),
          },
          {
            path: ROUTE_PATHS.LABELS,
            element: (
              <RequirePermission permissions={[PERMISSIONS.INVENTORY_WRITE]}>
                <Suspense fallback={<PageSkeleton />}>
                  <LabelsPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.CUSTOMERS,
            element: (
              <Suspense fallback={<PageSkeleton />}>
                <CustomerList />
              </Suspense>
            ),
          },
          {
            path: ROUTE_PATHS.SUPPLIERS,
            element: (
              <RequireAdmin>
                <Suspense fallback={<PageSkeleton />}>
                  <SupplierList />
                </Suspense>
              </RequireAdmin>
            ),
          },
          {
            path: ROUTE_PATHS.EMPLOYEES,
            element: (
              <RequirePermission permissions={[PERMISSIONS.EMPLOYEES_READ]}>
                <Suspense fallback={<PageSkeleton />}>
                  <EmployeeList />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.ACCOUNTS,
            element: (
              <RequirePermission
                permissions={[PERMISSIONS.USERS_MANAGE, PERMISSIONS.USERS_MANAGE_STAFF]}
              >
                <Suspense fallback={<PageSkeleton />}>
                  <UsersList />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.REPORTS,
            element: (
              <RequirePermission permissions={[PERMISSIONS.REPORTS_VIEW]}>
                <Suspense fallback={<PageSkeleton />}>
                  <AnalyticsReportsPage />
                </Suspense>
              </RequirePermission>
            ),
          },
          {
            path: ROUTE_PATHS.SETTINGS,
            element: (
              <RequireSettingsAccess>
                <Suspense fallback={<PageSkeleton />}>
                  <SettingsPage />
                </Suspense>
              </RequireSettingsAccess>
            ),
          },
          {
            path: '*',
            element: <NotFoundPage />,
          },
        ],
      },
    ],
  },
  {
    path: ROUTES.WELCOME,
    element: (
      <SignedOutUpdate>
        <Suspense fallback={<PageSkeleton />}>
          <WelcomeWizard />
        </Suspense>
      </SignedOutUpdate>
    ),
    errorElement: <ErrorBoundary />,
  },
  {
    path: ROUTES.LOGIN,
    element: (
      <GuestOnly>
        <SignedOutUpdate>
          <Suspense fallback={<PageSkeleton />}>
            <EmailLoginScreen />
          </Suspense>
        </SignedOutUpdate>
      </GuestOnly>
    ),
    errorElement: <ErrorBoundary />,
  },
  {
    path: ROUTES.FORGOT_PASSWORD,
    element: (
      <GuestOnly>
        <Suspense fallback={<PageSkeleton />}>
          <ForgotPasswordScreen />
        </Suspense>
      </GuestOnly>
    ),
    errorElement: <ErrorBoundary />,
  },
  {
    path: ROUTES.RESET_PASSWORD,
    element: (
      <GuestOnly>
        <Suspense fallback={<PageSkeleton />}>
          <ResetPasswordScreen />
        </Suspense>
      </GuestOnly>
    ),
    errorElement: <ErrorBoundary />,
  },
  {
    // Outside RequireAuth/GuestOnly: the shop's token is refused, so there is no session to gate on.
    path: ROUTES.SUSPENDED,
    element: (
      <Suspense fallback={<PageSkeleton />}>
        <AccountSuspendedPage />
      </Suspense>
    ),
    errorElement: <ErrorBoundary />,
  },
  {
    path: '/print/invoice/:id',
    element: (
      <RequireAuth>
        <Suspense fallback={<PageSkeleton />}>
          <StandalonePrintView />
        </Suspense>
      </RequireAuth>
    ),
    errorElement: <ErrorBoundary />,
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);
