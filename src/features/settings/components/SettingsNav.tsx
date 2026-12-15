import { t } from '@/shared/i18n/t';
import { Badge, Box, NavLink, Paper, Stack, Tabs, Text, ThemeIcon, rem } from '@mantine/core';
import { useVisibleSettingsSections } from '../hooks/useVisibleSettingsSections';
import type { SettingsSectionId } from '../settingsSections';

interface SettingsNavProps {
  active: SettingsSectionId;
  onChange: (section: SettingsSectionId) => void;
}

/** Desktop: a persistent vertical list of sections, styled identically to the left sidebar NavLink. */
export const SettingsNavList = ({ active, onChange }: SettingsNavProps) => {
  const sections = useVisibleSettingsSections();
  return (
    <Paper
      withBorder
      p="xs"
      style={{
        backgroundColor: 'var(--bg-card)',
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      <Text
        size="xs"
        fw={700}
        c="dimmed"
        tt="uppercase"
        style={{ letterSpacing: '0.05em', flexShrink: 0 }}
        px="xs"
        pt={4}
        pb="xs"
      >
        {t('Menu')}
      </Text>
      <Stack gap={2} style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        {sections.map((section) => {
          const isActive = active === section.id;
          const isDisabled = section.disabled || section.comingSoon;
          const Icon = section.icon;

          return (
            <NavLink
              key={section.id}
              className="settings-nav-item"
              active={isActive}
              data-disabled={isDisabled ? true : undefined}
              color="brand"
              variant="light"
              label={t(section.label)}
              leftSection={<Icon size={18} stroke={1.5} />}
              rightSection={
                section.comingSoon ? (
                  <Badge
                    size="xs"
                    variant="light"
                    color="idle"
                    tt="none"
                    style={{
                      flexShrink: 0,
                      fontSize: rem(10),
                      height: rem(18),
                      paddingLeft: rem(6),
                      paddingRight: rem(6),
                      pointerEvents: 'none',
                    }}
                  >
                    {t('Coming Soon')}
                  </Badge>
                ) : undefined
              }
              onClick={() => {
                if (!isDisabled) {
                  onChange(section.id);
                }
              }}
              styles={{
                root: {
                  height: rem(40),
                  minHeight: rem(40),
                  maxHeight: rem(40),
                  boxSizing: 'border-box',
                  borderRadius: 'var(--mantine-radius-default)',
                  paddingLeft: rem(10),
                  paddingRight: rem(8),
                  cursor: isDisabled ? 'not-allowed' : 'pointer',
                  opacity: isDisabled ? 0.6 : 1,
                },
                body: {
                  overflow: 'hidden',
                  minWidth: 0,
                },
                label: {
                  fontWeight: isActive ? 600 : 500,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  lineHeight: 1.2,
                },
              }}
            />
          );
        })}
      </Stack>
    </Paper>
  );
};

/** Tablet: a top tab strip standing in for the sidebar. */
export const SettingsNavTabs = ({ active, onChange }: SettingsNavProps) => {
  const sections = useVisibleSettingsSections();
  return (
    <Tabs
      value={active}
      onChange={(value) => value && onChange(value as SettingsSectionId)}
      variant="outline"
    >
      <Tabs.List style={{ flexWrap: 'wrap' }}>
        {sections.map((section) => {
          const isDisabled = section.disabled || section.comingSoon;
          return (
            <Tabs.Tab
              key={section.id}
              value={section.id}
              disabled={isDisabled}
              leftSection={<section.icon size={16} />}
              rightSection={
                section.comingSoon ? (
                  <Badge
                    size="xs"
                    variant="light"
                    color="idle"
                    tt="none"
                    style={{ marginLeft: rem(4) }}
                  >
                    {t('Coming Soon')}
                  </Badge>
                ) : undefined
              }
              style={{ minHeight: rem(44), opacity: isDisabled ? 0.6 : 1 }}
            >
              {t(section.shortLabel)}
            </Tabs.Tab>
          );
        })}
      </Tabs.List>
    </Tabs>
  );
};

/** Mobile: a full-screen drill-down list — the section list itself, one row per section. */
export const SettingsNavDrillDownList = ({ active, onChange }: SettingsNavProps) => {
  const sections = useVisibleSettingsSections();
  return (
    <Stack gap="xs">
      <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.05em' }}>
        {t('Menu')}
      </Text>
      {sections.map((section) => {
        const isActive = active === section.id;
        const isDisabled = section.disabled || section.comingSoon;
        return (
          <Box
            key={section.id}
            onClick={() => {
              if (!isDisabled) {
                onChange(section.id);
              }
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: rem(12),
              minHeight: rem(56),
              padding: rem('10px 14px'),
              borderRadius: 'var(--mantine-radius-default)',
              border: `1px solid ${isActive ? 'var(--mantine-color-brand-light-hover)' : 'var(--border)'}`,
              backgroundColor: isActive ? 'var(--mantine-color-brand-light)' : 'var(--bg-card)',
              cursor: isDisabled ? 'not-allowed' : 'pointer',
              opacity: isDisabled ? 0.6 : 1,
              transition: 'background-color 150ms ease, border-color 150ms ease',
            }}
          >
            <ThemeIcon
              color={isActive ? 'brand' : isDisabled ? 'idle' : 'brand'}
              variant={isActive ? 'filled' : 'light'}
              size="lg"
              radius="var(--mantine-radius-default)"
            >
              <section.icon size={20} />
            </ThemeIcon>
            <Box style={{ flex: 1, minWidth: 0 }}>
              <Box
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: rem(8),
                }}
              >
                <Text fw={isActive ? 700 : 600} size="sm" c={isActive ? 'brand' : undefined}>
                  {t(section.label)}
                </Text>
                {section.comingSoon && (
                  <Badge size="xs" variant="light" color="idle" tt="none" style={{ flexShrink: 0 }}>
                    {t('Coming Soon')}
                  </Badge>
                )}
              </Box>
              <Text size="xs" c="dimmed" truncate>
                {t(section.description)}
              </Text>
            </Box>
          </Box>
        );
      })}
    </Stack>
  );
};
