import { t } from '@/shared/i18n/t';
import { SERVICE_CENTER_NAME } from '@/config/branding';
import {
  Group,
  Burger,
  Title,
  Button,
  Badge,
  ActionIcon,
  Tooltip,
  Text,
  Avatar,
  Indicator,
  Box,
  rem,
} from '@mantine/core';
import {
  IconShoppingCart,
  IconMaximize,
  IconMinimize,
  IconVolume,
  IconVolumeOff,
  IconHelpCircle,
  IconPlayerPause,
  IconCalculator,
} from '@tabler/icons-react';
import { useNavigate, useLocation } from 'react-router-dom';

import { useCartItems, useHeldCarts, useCartSound } from '@/features/billing/hooks/useCart';
import { NotificationCenter } from '@/features/notifications';
import { ROUTES } from '@/constants/routes';
import { formatUserRole } from '@/constants/roles';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { selectShopProfile } from '@/store/slices/settingsSlice';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { getActionShortcut } from '@/shared/lib/shortcuts';
import { ModernClock } from '@/shared/components/ModernClock';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { SyncBadge } from '@/features/sync-status';
import { HeaderUpdateIndicator } from './HeaderUpdateIndicator';
import { HeaderIcon } from '@/shared/components/HeaderIcon';
import { useCloudState } from '@/features/account';
import { RegisterSessionBadge } from '@/features/billing/components/sessions';

export interface HeaderProps {
  opened: boolean;
  toggle: () => void;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
  onOpenHeldDrawer?: () => void;
  onOpenShortcuts?: () => void;
  onOpenCalculator?: () => void;
}

export const Header = ({
  opened,
  toggle,
  focusMode = false,
  onToggleFocusMode,
  onOpenHeldDrawer,
  onOpenShortcuts,
  onOpenCalculator,
}: HeaderProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const isBillingPage = location.pathname === ROUTES.BILLING;
  const isMobile = useIsMobile();
  const reduceMotion = useReducedMotion();

  const user = useAppSelector(selectAuthUser);
  const userName = user?.name || user?.username || 'Operator';
  const initial = userName.charAt(0).toUpperCase();
  const roleLabel = user?.role ? formatUserRole(user.role) : '';
  const userLabel = roleLabel ? `${userName} (${roleLabel})` : userName;

  const shopProfile = useAppSelector(selectShopProfile);
  const { state: cloudState } = useCloudState();
  const shopName =
    shopProfile?.tradingName?.trim() ||
    shopProfile?.legalName?.trim() ||
    (cloudState.linked ? cloudState.shopName?.trim() : null);
  const headerTitle = shopName || SERVICE_CENTER_NAME;

  const { itemCount: cartItemsCount } = useCartItems();
  const { heldCarts } = useHeldCarts();
  const { soundEnabled, toggleSoundFeedback } = useCartSound();

  if (isBillingPage) {
    return (
      <Box h="100%" px="sm" className="shell-header" style={{ userSelect: 'none' }}>
        {/* Left: Brand */}
        <Group gap="xs" align="center" wrap="nowrap" style={{ minWidth: 0 }}>
          <Burger
            opened={opened}
            onClick={toggle}
            hiddenFrom="lg"
            size="xs"
            aria-label={t('Menu')}
          />
          <Title
            order={5}
            className="billing-header-title"
            style={{
              cursor: 'pointer',
              letterSpacing: '-0.3px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: isMobile ? rem(140) : rem(280),
              color: 'var(--text-secondary)',
              fontWeight: 600,
            }}
            onClick={() => navigate(ROUTES.DASHBOARD)}
            title={headerTitle}
          >
            {headerTitle}
          </Title>
        </Group>

        {/* Center: Styled Compact Clock */}
        <Box visibleFrom="sm" className="shell-header-clock">
          <ModernClock variant="compact" />
        </Box>

        {/* Right: Cashier, Held Sales, Sound, Focus Mode, Shortcuts */}
        <Group gap="xs" align="center" wrap="nowrap" className="shell-header-end">
          <RegisterSessionBadge />
          <AnimatePresence initial={false}>
            {heldCarts.length > 0 && (
              <motion.div
                key="held"
                initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.85 }}
                transition={{ duration: reduceMotion ? 0 : 0.15 }}
              >
                <Button
                  size="xs"
                  color="warn"
                  variant="filled"
                  leftSection={<IconPlayerPause size={14} />}
                  onClick={onOpenHeldDrawer}
                >
                  {t('Held (')}
                  {heldCarts.length})
                </Button>
              </motion.div>
            )}
          </AnimatePresence>

          <Tooltip label={`Sound Feedback: ${soundEnabled ? 'ON' : 'OFF'}`}>
            <ActionIcon
              variant={soundEnabled ? 'light' : 'subtle'}
              color={soundEnabled ? 'brand' : 'idle'}
              size="sm"
              onClick={toggleSoundFeedback}
            >
              <HeaderIcon move="wiggle" swapKey={soundEnabled ? 'on' : 'off'}>
                {soundEnabled ? <IconVolume size={16} /> : <IconVolumeOff size={16} />}
              </HeaderIcon>
            </ActionIcon>
          </Tooltip>

          {/* Focus mode is an F11 toggle and the shortcuts sheet only lists keys — neither is
              reachable on a touch device, so both drop away with the rest of the keyboard chrome. */}
          <Tooltip
            label={
              focusMode
                ? `${t('Exit Focus Mode')} (${getActionShortcut('focusMode').formattedPrimary})`
                : `${t('Focus Mode')} (${getActionShortcut('focusMode').formattedPrimary})`
            }
          >
            <ActionIcon
              variant={focusMode ? 'light' : 'subtle'}
              color={focusMode ? 'brand' : 'idle'}
              size="sm"
              visibleFrom="sm"
              onClick={onToggleFocusMode}
            >
              <HeaderIcon move="pulse" swapKey={focusMode ? 'on' : 'off'}>
                {focusMode ? <IconMinimize size={16} /> : <IconMaximize size={16} />}
              </HeaderIcon>
            </ActionIcon>
          </Tooltip>

          <Tooltip label={t('Keyboard Shortcuts (?)')}>
            <ActionIcon
              variant="subtle"
              color="idle"
              size="sm"
              visibleFrom="sm"
              onClick={onOpenShortcuts}
            >
              <HeaderIcon move="tilt">
                <IconHelpCircle size={16} />
              </HeaderIcon>
            </ActionIcon>
          </Tooltip>

          <Tooltip label={t('Calculator (Alt+C)')}>
            <ActionIcon
              variant="subtle"
              color="idle"
              size={isMobile ? 44 : 'sm'}
              onClick={onOpenCalculator}
              aria-label={t('Calculator')}
            >
              <HeaderIcon move="hop">
                <IconCalculator size={isMobile ? 20 : 16} />
              </HeaderIcon>
            </ActionIcon>
          </Tooltip>

          <HeaderUpdateIndicator />
          <SyncBadge />
          <NotificationCenter />

          <Tooltip label={`Cashier: ${userLabel}`}>
            <Group
              gap={6}
              style={{ cursor: 'default' }}
              wrap="nowrap"
              aria-label={`Cashier: ${userLabel}`}
            >
              <Avatar size={28} radius="xl" color="brand">
                {initial}
              </Avatar>
              <Text size="xs" fw={700} visibleFrom="xs">
                {userName}
              </Text>
            </Group>
          </Tooltip>
        </Group>
      </Box>
    );
  }

  // Non-billing standard header
  return (
    <Box h="100%" px="md" className="shell-header">
      <Group gap="sm" wrap="nowrap" style={{ minWidth: 0, overflow: 'hidden' }}>
        <Burger opened={opened} onClick={toggle} hiddenFrom="lg" size="sm" aria-label={t('Menu')} />
        <Title
          order={isMobile ? 5 : 3}
          style={{
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: isMobile ? rem(180) : rem(360),
          }}
          onClick={() => navigate(ROUTES.DASHBOARD)}
          title={headerTitle}
        >
          {headerTitle}
        </Title>
      </Group>

      <Box visibleFrom="sm" className="shell-header-clock">
        <Box visibleFrom="md">
          <ModernClock variant="header" />
        </Box>
        <Box hiddenFrom="md">
          <ModernClock variant="compact" />
        </Box>
      </Box>

      <Group gap="xs" wrap="nowrap" align="center" className="shell-header-end">
        <RegisterSessionBadge />
        <Tooltip label={t('Calculator (Alt+C)')}>
          <ActionIcon
            variant="subtle"
            color="idle"
            size={isMobile ? 44 : 32}
            onClick={onOpenCalculator}
            aria-label={t('Calculator')}
          >
            <IconCalculator size={isMobile ? 20 : 18} />
          </ActionIcon>
        </Tooltip>

        <HeaderUpdateIndicator />
        <SyncBadge />
        <NotificationCenter />

        {isMobile ? (
          <Tooltip label={t('Billing')}>
            <Indicator
              inline
              label={cartItemsCount}
              maxValue={99}
              size={18}
              color="error"
              disabled={cartItemsCount <= 0}
              withBorder
              offset={4}
              styles={{
                indicator: {
                  fontSize: rem(10),
                  fontWeight: 700,
                  padding: rem('0 4px'),
                  minWidth: rem(18),
                  height: rem(18),
                  lineHeight: rem('16px'),
                  borderColor: 'var(--mantine-color-body)',
                },
              }}
            >
              <ActionIcon
                variant="filled"
                color="brand"
                size={44}
                aria-label={t('Billing')}
                onClick={() => navigate(ROUTES.BILLING)}
              >
                <IconShoppingCart size={20} />
              </ActionIcon>
            </Indicator>
          </Tooltip>
        ) : (
          <Button
            leftSection={<IconShoppingCart size={18} />}
            variant="filled"
            color="brand"
            size="sm"
            onClick={() => navigate(ROUTES.BILLING)}
          >
            {t('Billing')}
            {cartItemsCount > 0 && (
              <Badge color="var(--on-accent)" c="brand" size="xs" ml="xs">
                {cartItemsCount}
              </Badge>
            )}
          </Button>
        )}
      </Group>
    </Box>
  );
};
