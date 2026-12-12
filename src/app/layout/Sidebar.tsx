import { t } from '@/shared/i18n/t';
import { useLocation, useNavigate } from 'react-router-dom';
import { Stack, Divider, rem } from '@mantine/core';
import { useLocalStorage } from '@mantine/hooks';
import { LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { useCallback, useMemo, useState } from 'react';

import { SHELL_NAVBAR_RAIL_WIDTH } from './constants';
import { SidebarFooter } from './SidebarFooter';
import { SidebarSectionHeader } from './SidebarSectionHeader';
import { FullNavItem, RailNavItem } from './SidebarNavItem';
import { SIDEBAR_DENSITY_PRESETS, useSidebarDensity } from './sidebarDensity';
import { NAV_CATEGORIES, NAV_PINNED, type NavItemConfig } from '@/config/navigation';
import { ROUTES } from '@/constants/routes';
import { USER_ROLES } from '@/constants/roles';
import { STORAGE_KEYS } from '@/constants/storage';
import { useLowStockProducts } from '@/features/inventory/hooks/useProducts';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logout, selectUserPermissions, selectUserRole } from '@/store/slices/authSlice';

export interface SidebarProps {
  closeMobile?: () => void;
  isRail?: boolean;
  /** Collapses/expands the bar. Leave out where the width is not the user's to choose (Billing, tablet, phone). */
  onToggleCollapse?: () => void;
  /** Whether the mobile drawer is open; its items slide in each time it opens. */
  drawerOpen?: boolean;
}

export const Sidebar = ({
  closeMobile,
  isRail = false,
  onToggleCollapse,
  drawerOpen = false,
}: SidebarProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const role = useAppSelector(selectUserRole);
  const isAdmin = role === USER_ROLES.ADMIN;
  const permissions = useAppSelector(selectUserPermissions);

  const { data: lowStockProducts } = useLowStockProducts();
  const lowStockCount = lowStockProducts.length;
  const isMobile = useIsMobile();

  const isVisible = useCallback(
    (item: { adminOnly?: boolean; requiredPermissions?: string[] }) => {
      if (item.adminOnly && !isAdmin) return false;
      if (
        item.requiredPermissions &&
        !item.requiredPermissions.some((permission) => permissions.includes(permission))
      ) {
        return false;
      }
      return true;
    },
    [isAdmin, permissions]
  );

  const visiblePinned = useMemo(() => NAV_PINNED.filter(isVisible), [isVisible]);

  const visibleCategories = useMemo(
    () =>
      NAV_CATEGORIES.map((category) => ({
        ...category,
        items: category.items.filter(isVisible),
      })).filter((category) => category.items.length > 0),
    [isVisible]
  );

  // Switching between the rail and the full list fades the new one in (reduced motion: at once).
  // Fade only — an exit would keep two sidebars in the DOM.
  const reduceMotion = useReducedMotion();
  const fadeIn = !reduceMotion;
  const renderLayout = (layout: 'rail' | 'full', content: React.ReactNode) => (
    <motion.div
      key={layout}
      initial={fadeIn ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.14 }}
      // The rail keeps its own width: while the bar is held wider for the closing wipe, its icons
      // must not re-centre and then jump back.
      style={{
        height: '100%',
        width: layout === 'rail' ? rem(SHELL_NAVBAR_RAIL_WIDTH) : undefined,
      }}
    >
      <LayoutGroup id="sidebar">{content}</LayoutGroup>
    </motion.div>
  );

  // Sections the user folded shut (any of them, including the one holding the open page).
  const [folded, setFolded] = useLocalStorage<string[]>({
    key: STORAGE_KEYS.SIDEBAR_FOLDED,
    defaultValue: [],
  });
  const [justOpened, setJustOpened] = useState<string | null>(null);

  const contentKey = `${isRail ? 'rail' : 'full'}:${visibleCategories.length}:${folded.length}:${folded.join(',')}:${lowStockCount}`;
  const { ref: densityRef, density } = useSidebarDensity(!isMobile, contentKey);
  const preset = SIDEBAR_DENSITY_PRESETS[density];
  const railTight = density !== 'comfortable';
  const navLinkStyles = useMemo(
    () => ({ root: { paddingTop: rem(preset.navlinkPy), paddingBottom: rem(preset.navlinkPy) } }),
    [preset.navlinkPy]
  );
  const toggleFold = (id: string) => {
    setJustOpened(folded.includes(id) ? id : null);
    setFolded((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allFolded = visibleCategories.every((c) => folded.includes(c.id));
  const toggleFoldAll = () => setFolded(allFolded ? [] : visibleCategories.map((c) => c.id));

  const handleLogout = () => {
    dispatch(logout());
    if (closeMobile) closeMobile();
    navigate(ROUTES.LOGIN);
  };

  const footer = (
    <SidebarFooter
      isRail={isRail}
      isMobile={isMobile}
      onLogout={handleLogout}
      onNavigate={closeMobile}
      onToggleCollapse={onToggleCollapse}
      allFolded={allFolded}
      onToggleFoldAll={toggleFoldAll}
    />
  );

  const railItem = (item: NavItemConfig, label: string) => (
    <RailNavItem
      key={item.to}
      to={item.to}
      label={label}
      Icon={item.icon}
      color={item.color}
      isActive={location.pathname.startsWith(item.to)}
      badgeCount={item.to === ROUTES.INVENTORY ? lowStockCount : 0}
      onClick={closeMobile}
    />
  );

  if (isRail) {
    return renderLayout(
      'rail',
      <Stack h="100%" gap={0} style={{ minHeight: 0 }}>
        <Stack
          ref={densityRef}
          component="nav"
          aria-label={t('Main menu')}
          className="sidebar-scroll"
          align="center"
          gap={railTight ? 'xs' : 'md'}
          py={railTight ? 0 : 'xs'}
          px={4}
          style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', width: '100%' }}
        >
          <Stack gap={railTight ? 4 : 'xs'} align="center" style={{ width: '100%' }}>
            {visiblePinned.map((item) => railItem(item, t(item.label)))}
          </Stack>
          {visibleCategories.map((category) => (
            <Stack
              key={category.id}
              gap={railTight ? 4 : 'xs'}
              align="center"
              style={{ width: '100%' }}
            >
              <Divider style={{ width: '60%' }} />
              {category.items.map((item) =>
                railItem(item, `${t(category.title)} · ${t(item.label)}`)
              )}
            </Stack>
          ))}
        </Stack>

        <Divider />
        {footer}
      </Stack>
    );
  }

  let enterIndex = 0;
  const fullItem = (item: NavItemConfig) => (
    <FullNavItem
      key={`${item.to}-${drawerOpen}`}
      to={item.to}
      label={t(item.label)}
      Icon={item.icon}
      color={item.color}
      isActive={location.pathname.startsWith(item.to)}
      badgeCount={item.to === ROUTES.INVENTORY ? lowStockCount : 0}
      onClick={closeMobile}
      linkStyles={navLinkStyles}
      minHeight={isMobile ? 44 : undefined}
      enterIndex={isMobile && drawerOpen ? enterIndex++ : undefined}
    />
  );

  return renderLayout(
    'full',
    <Stack h="100%" gap={0} style={{ minHeight: 0 }}>
      <Stack
        ref={densityRef}
        component="nav"
        aria-label={t('Main menu')}
        className="sidebar-scroll"
        data-density={density}
        p={isMobile ? 'md' : preset.rootPad}
        gap={preset.groupGap}
        style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto' }}
      >
        <Stack gap={preset.itemGap}>{visiblePinned.map(fullItem)}</Stack>
        {visibleCategories.map((category) => {
          const isOpen = !folded.includes(category.id);
          return (
            <Stack key={category.id} gap={preset.itemGap}>
              <SidebarSectionHeader
                title={t(category.title)}
                Icon={category.icon}
                color={category.color}
                count={category.items.length}
                isOpen={isOpen}
                holdsActive={category.items.some((item) => location.pathname.startsWith(item.to))}
                controlsId={`sidebar-section-${category.id}`}
                isMobile={isMobile}
                onToggle={() => toggleFold(category.id)}
              />
              {isOpen && (
                <motion.div
                  id={`sidebar-section-${category.id}`}
                  className="sidebar-section-items"
                  // Rises in only when the user opens it, never on first paint or a layout swap.
                  initial={fadeIn && justOpened === category.id ? { opacity: 0, y: 4 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.14 }}
                >
                  <Stack gap={preset.itemGap}>{category.items.map(fullItem)}</Stack>
                </motion.div>
              )}
            </Stack>
          );
        })}
      </Stack>

      <Divider />
      {footer}
    </Stack>
  );
};
