import { t } from '@/shared/i18n/t';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  rem,
} from '@mantine/core';
import {
  IconCircleCheck,
  IconClock,
  IconGitBranch,
  IconInfoCircle,
  IconRefresh,
  IconServer,
  IconSparkles,
  IconWorld,
} from '@tabler/icons-react';
import { env } from '@/config/env';
import { formatDateTime } from '@/shared/lib/date';
import { isTauri, platformInfo } from '@/shared/lib/runtime';
import { useAppUpdate, useDesktopUpdateCheck } from '@/app/update/AppUpdateContext';
import { useSetupStatus } from '@/features/onboarding';
import type { SectionProps } from './ShopProfileSection';
import { ACCENT } from '@/styles/colors';

// ============================================================================
// Shared chrome — matches SectionShell's Paper/header without the Save bar
// (nothing here is an editable form).
// ============================================================================

const AboutShell = ({ description, children }: { description: string; children: ReactNode }) => (
  <Paper
    p="lg"
    withBorder
    style={{
      backgroundColor: 'var(--bg-card)',
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0,
      overflow: 'hidden',
    }}
  >
    <div style={{ flexShrink: 0 }}>
      <Text fw={700} size="lg">
        {t('About')}
      </Text>
      <Text size="sm" c="dimmed" mt={2}>
        {description}
      </Text>
    </div>
    <Divider my="md" style={{ flexShrink: 0 }} />
    <Box style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>{children}</Box>
  </Paper>
);

const getOsLabel = (): string => {
  if (platformInfo.isMac) return 'macOS';
  if (platformInfo.isWindows) return 'Windows';
  if (platformInfo.isLinux) return 'Linux';
  if (platformInfo.isMobileOS) return 'Mobile';
  return 'Desktop';
};

const getRuntimeLabel = (): string => {
  const os = getOsLabel();
  if (isTauri()) return `Desktop App (${os})`;
  return `Web Browser (${os})`;
};

const InfoCard = ({
  icon,
  label,
  value,
  secondary,
  badge,
  badgeColor = 'brand',
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  secondary?: string;
  badge?: ReactNode;
  badgeColor?: string;
}) => (
  <Paper
    withBorder
    p="sm"
    style={{
      backgroundColor: 'var(--bg-app)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      minHeight: rem(88),
    }}
  >
    <Group justify="space-between" align="center" wrap="nowrap" mb={4}>
      <Group gap={6} wrap="nowrap">
        <ThemeIcon size="xs" variant="transparent" color="dimmed">
          {icon}
        </ThemeIcon>
        <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.04em' }}>
          {label}
        </Text>
      </Group>
      {badge && (
        <Badge size="xs" variant="light" color={badgeColor} tt="none">
          {badge}
        </Badge>
      )}
    </Group>
    <div>
      <Text fw={700} size="sm" style={{ wordBreak: 'break-word' }}>
        {value}
      </Text>
      {secondary && (
        <Text size="xs" c="dimmed" mt={2}>
          {secondary}
        </Text>
      )}
    </div>
  </Paper>
);

// ============================================================================
// Web — displays version, commit, timestamp and environment info.
// The web POS updates automatically via the browser and cloud deployments;
// cashiers do not need a manual "Check for updates" button.
// ============================================================================

const WebAbout = () => {
  const { update, spotlight } = useAppUpdate();
  const { data: setupStatus } = useSetupStatus();

  return (
    <AboutShell description={t('Application version, build information, and system details.')}>
      <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
        <InfoCard
          icon={<IconInfoCircle size={15} />}
          label={t('Application Version')}
          value={env.appVersion ? `v${env.appVersion}` : t('Unknown')}
          badge={env.commit ? env.commit.slice(0, 7) : undefined}
          secondary={env.appName || 'SimpleBash POS'}
        />
        <InfoCard
          icon={<IconClock size={15} />}
          label={t('Last Updated')}
          value={env.buildTime ? formatDateTime(env.buildTime) : t('Unknown')}
          secondary={t('Build timestamp')}
        />
        <InfoCard
          icon={<IconCircleCheck size={15} />}
          label={t('System Status')}
          value={t('Running latest release')}
          badge={t('Active')}
          badgeColor="ok"
        />
        <InfoCard
          icon={<IconServer size={15} />}
          label={t('Environment')}
          value={env.isProd ? t('Production') : t('Development')}
          badge={env.isProd ? 'Live' : 'Dev'}
          badgeColor={env.isProd ? 'ok' : 'warn'}
        />
        <InfoCard
          icon={<IconWorld size={15} />}
          label={t('Client Platform')}
          value={getRuntimeLabel()}
          badge="Web Client"
          badgeColor="brand"
        />
        <InfoCard
          icon={<IconGitBranch size={15} />}
          label={t('Deployment Mode')}
          value={env.multiTenant ? t('Multi-Tenant Cloud') : t('Cloud Web Client')}
        />
      </SimpleGrid>

      {setupStatus && (
        <Group gap="xs" wrap="wrap" mt="xs">
          <Badge variant="outline" color="idle" size="sm">
            {t('Workstation ID')}: {setupStatus.installation_id.slice(0, 8).toUpperCase()}
          </Badge>
          {setupStatus.installed_at && (
            <Badge variant="outline" color="idle" size="sm">
              {t('Installed')}: {new Date(setupStatus.installed_at).toLocaleDateString()}
            </Badge>
          )}
          <Badge
            variant="light"
            color={setupStatus.sample_data_loaded ? ACCENT.system : 'ok'}
            size="sm"
          >
            {setupStatus.sample_data_loaded ? t('Demo Data Mode') : t('Clean Production Mode')}
          </Badge>
        </Group>
      )}

      {update.phase === 'ready' && (
        <>
          <Divider my="sm" />
          <Paper withBorder p="md" style={{ backgroundColor: 'var(--mantine-color-brand-light)' }}>
            <Group justify="space-between" wrap="wrap">
              <div>
                <Text fw={700} size="sm" c="brand">
                  {t('An update is ready in the background')}
                </Text>
                <Text size="xs" c="dimmed">
                  {t('Finish any sale you have started, then reload to switch to the new version.')}
                </Text>
              </div>
              <Button
                color="brand"
                size="xs"
                leftSection={<IconRefresh size={14} />}
                onClick={spotlight.open}
              >
                {t('Reload to update')}
              </Button>
            </Group>
          </Paper>
        </>
      )}
    </AboutShell>
  );
};

// ============================================================================
// Desktop (Tauri) — the update itself (GitHub check, download, restart) lives in
// `src/app/update/desktopUpdater.ts`; this page checks on request and opens the window.
// ============================================================================

const DesktopAbout = () => {
  const [currentVersion, setCurrentVersion] = useState('');
  const { update, spotlight } = useAppUpdate();
  const { check, checking, lastResult } = useDesktopUpdateCheck();
  const { data: setupStatus } = useSetupStatus();

  useEffect(() => {
    let cancelled = false;
    void import('@tauri-apps/api/app')
      .then(({ getVersion }) => getVersion())
      .then((v) => {
        if (!cancelled) setCurrentVersion(v);
      })
      .catch(() => {
        /* leave blank — the version line degrades gracefully */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const effectiveVersion = currentVersion || env.appVersion;

  return (
    <AboutShell
      description={t(
        'Application version, build details and software updates. Your sales and settings stay on this computer and are not affected.'
      )}
    >
      <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
        <InfoCard
          icon={<IconInfoCircle size={15} />}
          label={t('Application Version')}
          value={effectiveVersion ? `v${effectiveVersion}` : t('Unknown')}
          badge={env.commit ? env.commit.slice(0, 7) : undefined}
          secondary={env.appName || 'SimpleBash POS'}
        />
        <InfoCard
          icon={<IconClock size={15} />}
          label={t('Last Updated')}
          value={env.buildTime ? formatDateTime(env.buildTime) : t('Unknown')}
          secondary={t('Build timestamp')}
        />
        <InfoCard
          icon={<IconCircleCheck size={15} />}
          label={t('System Status')}
          value={t('Running latest release')}
          badge={t('Active')}
          badgeColor="ok"
        />
        <InfoCard
          icon={<IconServer size={15} />}
          label={t('Environment')}
          value={env.isProd ? t('Production') : t('Development')}
          badge={env.isProd ? 'Live' : 'Dev'}
          badgeColor={env.isProd ? 'ok' : 'warn'}
        />
        <InfoCard
          icon={<IconWorld size={15} />}
          label={t('Client Platform')}
          value={getRuntimeLabel()}
          badge="Native Shell"
          badgeColor="brand"
        />
        <InfoCard
          icon={<IconGitBranch size={15} />}
          label={t('Deployment Mode')}
          value={env.multiTenant ? t('Multi-Tenant Cloud') : t('Desktop POS')}
        />
      </SimpleGrid>

      {setupStatus && (
        <Group gap="xs" wrap="wrap" mt="xs">
          <Badge variant="outline" color="idle" size="sm">
            {t('Workstation ID')}: {setupStatus.installation_id.slice(0, 8).toUpperCase()}
          </Badge>
          {setupStatus.installed_at && (
            <Badge variant="outline" color="idle" size="sm">
              {t('Installed')}: {new Date(setupStatus.installed_at).toLocaleDateString()}
            </Badge>
          )}
          <Badge
            variant="light"
            color={setupStatus.sample_data_loaded ? ACCENT.system : 'ok'}
            size="sm"
          >
            {setupStatus.sample_data_loaded ? t('Demo Data Mode') : t('Clean Production Mode')}
          </Badge>
        </Group>
      )}

      <Divider label={t('Software Updates')} labelPosition="left" mt="xs" />

      {update.phase === 'idle' ? (
        <Stack gap="xs" align="flex-start">
          {lastResult === 'uptodate' && (
            <Group gap={6} c="ok">
              <IconCircleCheck size={18} />
              <Text size="sm">{t('You are on the latest version.')}</Text>
            </Group>
          )}
          <Button
            variant="default"
            leftSection={<IconRefresh size={16} />}
            loading={checking}
            onClick={() => void check()}
          >
            {lastResult === 'uptodate' ? t('Check again') : t('Check for updates')}
          </Button>
        </Stack>
      ) : (
        <Group justify="space-between" wrap="wrap" gap="sm">
          <Text size="sm">
            {update.phase === 'available'
              ? `${t('New version')} ${update.version}`
              : update.phase === 'downloading'
                ? t('Downloading the update…')
                : t('The update is ready to install.')}
          </Text>
          <Button color="brand" leftSection={<IconSparkles size={16} />} onClick={spotlight.open}>
            {t('See the update')}
          </Button>
        </Group>
      )}
    </AboutShell>
  );
};

// ============================================================================

export const AboutSection = ({ onDirtyChange }: SectionProps) => {
  // Nothing here is an editable form, so the section is never "dirty".
  useEffect(() => {
    onDirtyChange(false);
  }, [onDirtyChange]);

  return isTauri() ? <DesktopAbout /> : <WebAbout />;
};

/**
 * Backward compatibility alias for any existing imports or references.
 */
export const UpdatesSection = AboutSection;
