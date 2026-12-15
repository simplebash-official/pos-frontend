import { useRef } from 'react';
import { NavLink as RouterNavLink } from 'react-router-dom';
import {
  ActionIcon,
  Avatar,
  Badge,
  Button,
  Center,
  Divider,
  Group,
  Popover,
  Stack,
  Text,
  Tooltip,
  UnstyledButton,
  useMantineColorScheme,
  rem,
} from '@mantine/core';
import {
  IconBriefcase,
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
  IconChevronsDown,
  IconChevronsUp,
  IconLogout,
  IconSettings,
  IconShieldCheck,
  IconUser,
} from '@tabler/icons-react';
import { motion, useReducedMotion, type TargetAndTransition, type Transition } from 'framer-motion';

import { ROUTES } from '@/constants/routes';
import { USER_ROLES, formatUserRole, type UserRole } from '@/constants/roles';
import { SegmentedToggle } from '@/shared/components/SegmentedToggle';
import { useColorSchemeReveal } from '@/shared/hooks/useColorSchemeReveal';
import { t } from '@/shared/i18n/t';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser, selectUserPermissions, selectUserRole } from '@/store/slices/authSlice';
import { canOpenSettings } from '@/features/settings/settingsSections';
import { NEXT_SCHEME, SCHEME_ICON, SCHEME_LABEL, type SchemeChoice } from './colorSchemeChoice';
import { USER_ROLE_COLOR } from '@/styles/colors';

/** The role pill under the name, so the role never reads as part of the name. */
const ROLE_LOOK: Record<UserRole, { color: string; Icon: typeof IconUser }> = {
  [USER_ROLES.ADMIN]: { color: USER_ROLE_COLOR.admin, Icon: IconShieldCheck },
  [USER_ROLES.MANAGER]: { color: USER_ROLE_COLOR.manager, Icon: IconBriefcase },
  [USER_ROLES.STAFF]: { color: USER_ROLE_COLOR.staff, Icon: IconUser },
};

/** How each theme icon arrives when its option is chosen: the sun spins, the moon swings, the
 *  screen pops up. Transform only. */
const SCHEME_ICON_ENTER: Record<SchemeChoice, TargetAndTransition> = {
  light: { rotate: -120, scale: 0.55 },
  dark: { rotate: -50, scale: 0.7 },
  auto: { y: 5, scale: 0.75 },
};
/** Livelier than the kit's SPRING, so the icon lands with a small bounce in about 0.4 s. */
const ICON_SPRING: Transition = { type: 'spring', stiffness: 320, damping: 16 };
/** The pill's glide to the chosen option: a slight overshoot, then it settles. */
const PILL_SPRING: Transition = { type: 'spring', stiffness: 420, damping: 30 };

export interface SidebarFooterProps {
  isRail: boolean;
  isMobile: boolean;
  onLogout: () => void;
  /** Closes the phone drawer after a link is followed. */
  onNavigate?: () => void;
  /** Leave out where the width is not the user's to choose. */
  onToggleCollapse?: () => void;
  /** Section folding; the rail has no section headers, so it ignores these. */
  allFolded: boolean;
  onToggleFoldAll: () => void;
}

/**
 * The pinned strip under the scrolling nav list. Every height here is fixed on purpose: a footer
 * that changed size with the sidebar density would change the list's height and make the density
 * hook oscillate (React #185).
 */
export const SidebarFooter = ({
  isRail,
  isMobile,
  onLogout,
  onNavigate,
  onToggleCollapse,
  allFolded,
  onToggleFoldAll,
}: SidebarFooterProps) => {
  const { colorScheme } = useMantineColorScheme();
  const scheme = colorScheme as SchemeChoice;
  const revealColorScheme = useColorSchemeReveal();
  const reduceMotion = useReducedMotion();
  const schemeToggleRef = useRef<HTMLDivElement>(null);
  const user = useAppSelector(selectAuthUser);
  const role = useAppSelector(selectUserRole);
  const canSettings = canOpenSettings({
    isAdmin: role === USER_ROLES.ADMIN,
    permissions: useAppSelector(selectUserPermissions),
  });

  const name = user?.name || user?.username || 'Operator';
  const firstName = name.trim().split(/\s+/)[0];
  const roleLabel = user?.role ? formatUserRole(user.role) : '';
  const roleLook = user?.role ? ROLE_LOOK[user.role as UserRole] : undefined;
  const tap = isMobile ? 44 : 34;

  const foldAllLabel = allFolded ? t('Expand All') : t('Collapse All');
  const collapseLabel = isRail ? t('Expand sidebar') : t('Collapse sidebar');
  const collapseButton = onToggleCollapse && (
    <Tooltip label={collapseLabel} position="right" withArrow>
      <ActionIcon
        size={tap}
        variant="subtle"
        color="idle"
        aria-label={collapseLabel}
        aria-expanded={!isRail}
        onClick={onToggleCollapse}
      >
        {isRail ? (
          <IconChevronRight size={20} stroke={1.5} />
        ) : (
          <IconChevronLeft size={20} stroke={1.5} />
        )}
      </ActionIcon>
    </Tooltip>
  );

  const signOut = (
    <Tooltip label={t('Sign Out')} position={isRail ? 'right' : 'top'} withArrow>
      <ActionIcon
        size={isRail || isMobile ? tap : 28}
        variant="subtle"
        color="error"
        aria-label={t('Sign Out')}
        onClick={onLogout}
        className="sidebar-footer-signout"
      >
        <IconLogout size={20} stroke={1.5} />
      </ActionIcon>
    </Tooltip>
  );

  const avatar = (
    <Avatar size={isRail ? 34 : 30} radius="xl" color="brand">
      {name.charAt(0).toUpperCase()}
    </Avatar>
  );

  if (isRail) {
    const SchemeIcon = SCHEME_ICON[scheme];
    const schemeLabel = t(SCHEME_LABEL[scheme]);
    return (
      <Stack gap="xs" align="center" py="xs" style={{ flexShrink: 0 }}>
        <Tooltip label={roleLabel ? `${name} · ${roleLabel}` : name} position="right" withArrow>
          {canSettings ? (
            <UnstyledButton
              component={RouterNavLink}
              to={ROUTES.SETTINGS}
              aria-label={t('Settings')}
              onClick={onNavigate}
            >
              {avatar}
            </UnstyledButton>
          ) : (
            <div>{avatar}</div>
          )}
        </Tooltip>
        <Tooltip label={schemeLabel} position="right" withArrow>
          <ActionIcon
            size={tap}
            variant="subtle"
            color="idle"
            aria-label={schemeLabel}
            onClick={(event) => revealColorScheme(NEXT_SCHEME[scheme], event.currentTarget)}
          >
            <SchemeIcon size={20} stroke={1.5} />
          </ActionIcon>
        </Tooltip>
        {signOut}
        {collapseButton}
      </Stack>
    );
  }

  const settingsButton = canSettings ? (
    <Tooltip label={t('Settings')} position="top" withArrow>
      <ActionIcon
        component={RouterNavLink}
        to={ROUTES.SETTINGS}
        size={isMobile ? tap : 30}
        variant="subtle"
        color="idle"
        aria-label={t('Settings')}
        onClick={(event) => {
          event.stopPropagation();
          onNavigate?.();
        }}
        className="sidebar-footer-settings"
      >
        <IconSettings size={18} stroke={1.5} />
      </ActionIcon>
    </Tooltip>
  ) : null;

  return (
    <Stack gap="xs" p="xs" style={{ flexShrink: 0 }}>
      <Popover position="top" offset={8} shadow="lg" radius="md" width="target" withinPortal>
        <Popover.Target>
          <div
            className="sidebar-footer-card"
            data-clickable="true"
            title={name}
            style={{ height: isMobile ? rem(64) : rem(58) }}
          >
            <Group wrap="nowrap" gap={6} p={6} style={{ height: '100%', width: '100%' }}>
              <UnstyledButton
                className="sidebar-footer-identity"
                aria-label={t('User profile menu')}
                style={{ flex: 1, minWidth: 0, height: '100%' }}
              >
                <Group gap={8} wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
                  <div className="sidebar-footer-avatar-wrapper">{avatar}</div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <Text fz={13} fw={600} lh={1.2} lineClamp={1}>
                      {firstName}
                    </Text>
                    {roleLook && (
                      <Badge
                        size="xs"
                        variant="light"
                        color={roleLook.color}
                        tt="none"
                        mt={2}
                        leftSection={<roleLook.Icon size={11} stroke={2} />}
                        className="sidebar-footer-role"
                      >
                        {roleLabel}
                      </Badge>
                    )}
                  </div>
                  <IconChevronUp size={14} stroke={1.75} className="sidebar-footer-chevron" />
                </Group>
              </UnstyledButton>
              {settingsButton}
            </Group>
          </div>
        </Popover.Target>

        <Popover.Dropdown p={8} className="sidebar-footer-popover-dropdown">
          <div className="sidebar-footer-menu-header">
            <Group gap={10} wrap="nowrap">
              {avatar}
              <div style={{ minWidth: 0, flex: 1 }}>
                <Text fz={13} fw={600} lh={1.3} style={{ wordBreak: 'break-word' }}>
                  {name}
                </Text>
                {user?.username && (
                  <Text fz={11} c="dimmed" truncate>
                    @{user.username}
                  </Text>
                )}
              </div>
            </Group>
          </div>
          <Divider my={6} />
          <Button
            variant="subtle"
            color="error"
            fullWidth
            justify="flex-start"
            leftSection={<IconLogout size={16} stroke={1.5} />}
            onClick={onLogout}
            className="sidebar-footer-signout-item"
          >
            {t('Sign Out')}
          </Button>
        </Popover.Dropdown>
      </Popover>

      <Group gap="xs" wrap="nowrap">
        <SegmentedToggle
          style={{ flex: 1 }}
          size={isMobile ? 'md' : 'xs'}
          ref={schemeToggleRef}
          className="theme-scheme-toggle"
          // Mantine's own indicator snaps during the theme's view transition, so a framer-motion
          // pill glides instead (`.theme-scheme-*` in global.css).
          classNames={{
            indicator: 'theme-scheme-native-indicator',
            control: 'theme-scheme-control',
            innerLabel: 'theme-scheme-inner',
          }}
          value={scheme}
          onChange={(value) => revealColorScheme(value as SchemeChoice, schemeToggleRef.current!)}
          data={(Object.keys(SCHEME_ICON) as SchemeChoice[]).map((value) => {
            const Icon = SCHEME_ICON[value];
            const chosen = value === scheme;
            return {
              value,
              label: (
                <Center aria-label={t(SCHEME_LABEL[value])} title={t(SCHEME_LABEL[value])}>
                  {chosen && (
                    <motion.span
                      layoutId="theme-scheme-pill"
                      className="segmented-toggle-indicator theme-scheme-pill"
                      transition={reduceMotion ? { duration: 0 } : PILL_SPRING}
                    />
                  )}
                  {/* Keyed on being chosen, so the icon replays its entrance each time it is picked. */}
                  <motion.span
                    key={chosen ? `${value}-on` : value}
                    className="theme-scheme-icon"
                    initial={chosen && !reduceMotion ? SCHEME_ICON_ENTER[value] : false}
                    animate={{ rotate: 0, scale: 1, y: 0 }}
                    transition={ICON_SPRING}
                  >
                    <Icon size={16} stroke={1.5} />
                  </motion.span>
                </Center>
              ),
            };
          })}
        />
        <Tooltip label={foldAllLabel} position="top" withArrow>
          <ActionIcon
            size={tap}
            variant="subtle"
            color="idle"
            aria-label={foldAllLabel}
            onClick={onToggleFoldAll}
          >
            {allFolded ? (
              <IconChevronsDown size={20} stroke={1.5} />
            ) : (
              <IconChevronsUp size={20} stroke={1.5} />
            )}
          </ActionIcon>
        </Tooltip>
        {collapseButton}
      </Group>
    </Stack>
  );
};
