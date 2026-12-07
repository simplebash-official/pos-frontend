import { useEffect, useRef, useState, lazy, Suspense } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useQueryClient } from '@tanstack/react-query';
import { AppShell as MantineAppShell } from '@mantine/core';
import { useDisclosure, useLocalStorage } from '@mantine/hooks';
import { Outlet, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { useShellWidthTransition } from './useShellWidthTransition';
import { useRouteFade } from './useRouteFade';
import { useMainScrollRestoration } from './useMainScrollRestoration';
import {
  BILLING_HEADER_HEIGHT,
  SHELL_HEADER_HEIGHT,
  SHELL_NAVBAR_RAIL_WIDTH,
  SHELL_NAVBAR_WIDTH,
} from './constants';
import { ROUTES } from '@/constants/routes';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { STORAGE_KEYS } from '@/constants/storage';
import { queryKeys } from '@/api/queryKeys';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectIsAuthenticated } from '@/store/slices/authSlice';
import { setShopProfile } from '@/store/slices/settingsSlice';
import { updateShopProfileApi, useShopProfile } from '@/features/settings';
import { useCloudState } from '@/features/account';
import { GlobalQuickSearchModal } from '@/shared/components/GlobalQuickSearchModal';
import { UpdateSpotlight } from '@/app/update/UpdateSpotlight';
import { useAppShortcuts } from '@/shared/hooks/useShortcuts';
import { getActionShortcut } from '@/shared/lib/shortcuts';
import { useLayoutTier } from '@/shared/hooks/useResponsive';
import { PRODUCT_NAME } from '@/config/branding';

// Offers to print labels when new stock comes in (see features/labels/lib/labelPrintOffer).
const LabelPrintOfferHost = lazy(() =>
  import('@/features/labels/components/LabelPrintOfferHost').then((m) => ({
    default: m.LabelPrintOfferHost,
  }))
);
const HeldSalesDrawer = lazy(() =>
  import('@/features/billing/components/HeldSalesDrawer').then((m) => ({
    default: m.HeldSalesDrawer,
  }))
);
const KeyboardShortcutsModal = lazy(() =>
  import('@/features/billing/components/KeyboardShortcutsModal').then((m) => ({
    default: m.KeyboardShortcutsModal,
  }))
);
import { useGlobalCalculator } from '@/shared/components/calculator';

const ROUTE_TITLES: Record<string, string> = {
  [ROUTES.DASHBOARD]: `Shop Cockpit · ${PRODUCT_NAME}`,
  [ROUTES.BILLING]: `Billing Counter · ${PRODUCT_NAME}`,
  [ROUTES.INVOICES]: `Invoices · ${PRODUCT_NAME}`,
  [ROUTES.JOBS]: `Jobs · ${PRODUCT_NAME}`,
  [ROUTES.WARRANTIES]: `Warranties · ${PRODUCT_NAME}`,
  [ROUTES.EXPENSES]: `Expenses · ${PRODUCT_NAME}`,
  [ROUTES.INCOME]: `Income · ${PRODUCT_NAME}`,
  [ROUTES.BALANCES]: `Balances · ${PRODUCT_NAME}`,
  [ROUTES.MONEY_ACCOUNTS]: `Money Accounts · ${PRODUCT_NAME}`,
  [ROUTES.MONEY_REPORTS]: `Money Reports · ${PRODUCT_NAME}`,
  [ROUTES.INVENTORY]: `Inventory & Stock · ${PRODUCT_NAME}`,
  [ROUTES.LABELS]: `Labels · ${PRODUCT_NAME}`,
  [ROUTES.CUSTOMERS]: `Customer Directory · ${PRODUCT_NAME}`,
  [ROUTES.SUPPLIERS]: `Suppliers Directory · ${PRODUCT_NAME}`,
  [ROUTES.EMPLOYEES]: `Employees & Earnings · ${PRODUCT_NAME}`,
  [ROUTES.REPORTS]: `Reports & Analytics · ${PRODUCT_NAME}`,
  [ROUTES.SETTINGS]: `Settings · ${PRODUCT_NAME}`,
};

export const AppShell = () => {
  const [opened, { toggle, close }] = useDisclosure();
  const [collapsed, setCollapsed] = useLocalStorage({
    key: STORAGE_KEYS.SIDEBAR_COLLAPSED,
    defaultValue: false,
  });
  const [focusMode, setFocusMode] = useState(false);
  const [heldDrawerOpen, setHeldDrawerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const { openCalculator, closeCalculator, toggleCalculator } = useGlobalCalculator();

  const location = useLocation();
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const { shopProfile } = useShopProfile({ enabled: isAuthenticated });
  const { state: cloudState } = useCloudState();
  const isBillingPage = location.pathname === ROUTES.BILLING;
  const tier = useLayoutTier();
  const reduceMotion = useReducedMotion();
  const navbarRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);

  // When device is linked to a cloud account, seed trading name if current profile is still unset
  useEffect(() => {
    if (!isAuthenticated || !shopProfile) return;
    if (cloudState.linked && cloudState.shopName?.trim()) {
      const linkedName = cloudState.shopName.trim();
      const currentName = shopProfile.tradingName?.trim();
      if (!currentName || currentName === 'SimpleBash POS') {
        const seededProfile = { ...shopProfile, tradingName: linkedName };
        dispatch(setShopProfile(seededProfile));
        queryClient.setQueryData(queryKeys.settings.shopProfile(), seededProfile);
        void updateShopProfileApi({ tradingName: linkedName })
          .then((persisted) => {
            dispatch(setShopProfile(persisted));
            queryClient.setQueryData(queryKeys.settings.shopProfile(), persisted);
          })
          .catch((err) => {
            console.warn('Failed to seed linked shop name to local backend:', err);
          });
      }
    }
  }, [isAuthenticated, shopProfile, cloudState.linked, cloudState.shopName, dispatch, queryClient]);

  // Entering/leaving billing is a navigation, not a resize: the header/navbar
  // dimension change should snap instantly instead of racing billing's heavy
  // first mount with a 200ms layout animation. In-page dimension changes
  // (tier crossings, focus-mode toggle) still animate normally.
  const [prevIsBillingPage, setPrevIsBillingPage] = useState(isBillingPage);
  const isBillingBoundaryChange = prevIsBillingPage !== isBillingPage;
  if (isBillingBoundaryChange) {
    setPrevIsBillingPage(isBillingPage);
  }

  useEffect(() => {
    const title = ROUTE_TITLES[location.pathname] || `${PRODUCT_NAME} System`;
    document.title = title;
  }, [location.pathname]);

  // Focus mode hotkey (F11 on Windows, Mod+Shift+F on Mac)
  useAppShortcuts(
    [
      {
        key: ['F11', 'Mod+Shift+F'],
        ignoreInput: true,
        handler: () => setFocusMode((prev) => !prev),
      },
    ],
    isBillingPage
  );

  // Alt+C calculator hotkey
  useAppShortcuts([{ key: 'Alt+C', ignoreInput: true, handler: () => toggleCalculator() }]);

  // Alt+W opens the warranty lookup from anywhere, for people who may check warranties.
  const navigate = useNavigate();
  const canCheckWarranties = useHasPermission(PERMISSIONS.WARRANTIES_VIEW);
  useAppShortcuts(
    [
      {
        key: getActionShortcut('warrantyLookup').primary,
        ignoreInput: true,
        handler: () => navigate(ROUTES.WARRANTIES),
      },
    ],
    canCheckWarranties
  );

  const isDashboard = location.pathname === ROUTES.DASHBOARD || location.pathname === '/';
  const [heroClockVisible, setHeroClockVisible] = useState(isDashboard);

  // Dynamic observer for hero clock on Dashboard
  useEffect(() => {
    if (!isDashboard) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHeroClockVisible(false);
      return;
    }

    let observer: IntersectionObserver | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const setupObserver = () => {
      const heroClockEl = document.getElementById('cockpit-hero-clock');
      if (heroClockEl) {
        observer = new IntersectionObserver(
          ([entry]) => {
            setHeroClockVisible(entry.isIntersecting);
          },
          {
            threshold: 0.1,
          }
        );
        observer.observe(heroClockEl);
      } else {
        timeoutId = setTimeout(setupObserver, 50);
      }
    };

    setupObserver();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (observer) observer.disconnect();
    };
  }, [isDashboard, location.pathname]);

  const headerHeight = isBillingPage ? BILLING_HEADER_HEIGHT : SHELL_HEADER_HEIGHT;
  // The user's collapse choice only applies where the bar could be full: Billing and tablet are
  // already forced to the rail, and a phone uses a drawer.
  const canToggleSidebar = tier === 'desktop' && !isBillingPage;
  const showRail = isBillingPage
    ? !focusMode
    : tier === 'tablet' || (canToggleSidebar && collapsed);
  const navbarWidth = isBillingPage
    ? focusMode
      ? 0
      : SHELL_NAVBAR_RAIL_WIDTH
    : showRail
      ? SHELL_NAVBAR_RAIL_WIDTH
      : SHELL_NAVBAR_WIDTH;

  // On a phone the navbar is a drawer that takes no room, so the page never moves with it.
  useShellWidthTransition(navbarRef, mainRef, tier === 'mobile' ? 0 : navbarWidth, !reduceMotion);
  useRouteFade(pageRef);
  useMainScrollRestoration(mainRef);

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }

  return (
    <MantineAppShell
      header={{ height: headerHeight }}
      navbar={{
        width: navbarWidth,
        breakpoint: 'sm',
        collapsed: { mobile: !opened, desktop: isBillingPage && focusMode },
      }}
      padding={isBillingPage ? 0 : { base: 'md', sm: '3xl' }}
      transitionDuration={isBillingBoundaryChange ? 0 : 180}
      transitionTimingFunction="cubic-bezier(0.22, 1, 0.36, 1)"
    >
      <MantineAppShell.Header bg="var(--bg-sidebar)">
        <Header
          opened={opened}
          toggle={toggle}
          focusMode={focusMode}
          heroClockVisible={heroClockVisible}
          onToggleFocusMode={() => setFocusMode((prev) => !prev)}
          onOpenHeldDrawer={() => setHeldDrawerOpen(true)}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          onOpenCalculator={() => openCalculator()}
        />
      </MantineAppShell.Header>

      {(!isBillingPage || !focusMode) && (
        <MantineAppShell.Navbar ref={navbarRef} bg="var(--bg-sidebar)">
          <Sidebar
            closeMobile={close}
            isRail={tier !== 'mobile' && showRail}
            onToggleCollapse={canToggleSidebar ? () => setCollapsed((prev) => !prev) : undefined}
            drawerOpen={opened}
          />
        </MantineAppShell.Navbar>
      )}

      <MantineAppShell.Main
        ref={mainRef}
        style={{
          backgroundColor: 'var(--bg-app)',
          height: '100dvh',
          maxHeight: '100dvh',
          boxSizing: 'border-box',
          overflowY: isBillingPage ? 'hidden' : 'auto',
        }}
      >
        {/* The page content, which fades in on a page change (useRouteFade). */}
        <div ref={pageRef} style={{ height: '100%' }}>
          <Outlet
            context={{
              setHeldDrawerOpen,
              setShortcutsOpen,
              setCalculatorOpen: (open: boolean | ((prev: boolean) => boolean)) => {
                if (typeof open === 'function') {
                  toggleCalculator();
                } else if (open) {
                  openCalculator();
                } else {
                  closeCalculator();
                }
              },
              openCalculator,
              closeCalculator,
            }}
          />
        </div>
      </MantineAppShell.Main>

      <GlobalQuickSearchModal />
      <UpdateSpotlight />

      <Suspense fallback={null}>
        <LabelPrintOfferHost />
      </Suspense>

      <Suspense fallback={null}>
        {heldDrawerOpen && (
          <HeldSalesDrawer opened={heldDrawerOpen} onClose={() => setHeldDrawerOpen(false)} />
        )}
        {shortcutsOpen && (
          <KeyboardShortcutsModal opened={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
        )}
      </Suspense>
    </MantineAppShell>
  );
};
