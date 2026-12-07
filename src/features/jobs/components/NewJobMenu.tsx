import { useState } from 'react';
import { Button, Menu, Text, ThemeIcon } from '@mantine/core';
import { IconChevronDown, IconPlus } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { JOB_KINDS } from '../lib/jobKinds';
import type { JobKind } from '../types';

interface NewJobMenuProps {
  /** The kinds this person may make; none hides the button. */
  kinds: readonly JobKind[];
  onNew: (kind: JobKind) => void;
}

/**
 * The one "new job" button. With a single kind allowed it starts that job at once; with several
 * it asks which kind first.
 */
export const NewJobMenu = ({ kinds, onNew }: NewJobMenuProps) => {
  const [opened, setOpened] = useState(false);
  if (kinds.length === 0) return null;
  if (kinds.length === 1) {
    const only = kinds[0];
    return (
      <Button leftSection={<IconPlus size={16} />} onClick={() => onNew(only)}>
        {t(JOB_KINDS[only].newLabel)}
      </Button>
    );
  }
  return (
    <Menu
      position="bottom-end"
      width={300}
      radius="md"
      shadow="md"
      withinPortal
      onChange={setOpened}
      transitionProps={{ transition: 'pop-top-right', duration: 120 }}
    >
      <Menu.Target>
        <Button
          leftSection={<IconPlus size={16} />}
          rightSection={
            <IconChevronDown
              size={14}
              style={{
                transition: 'transform 150ms ease',
                transform: opened ? 'rotate(180deg)' : 'none',
              }}
            />
          }
          aria-haspopup="menu"
        >
          {t('New job')}
        </Button>
      </Menu.Target>
      <Menu.Dropdown p={6}>
        <Menu.Label>{t('Start a new job')}</Menu.Label>
        {kinds.map((kind) => {
          const spec = JOB_KINDS[kind];
          const Icon = spec.icon;
          return (
            <Menu.Item
              key={kind}
              onClick={() => onNew(kind)}
              py={8}
              px={10}
              style={{ borderRadius: 'var(--mantine-radius-md)' }}
              leftSection={
                <ThemeIcon color={spec.color} variant="light" size={36} radius="md">
                  <Icon size={20} />
                </ThemeIcon>
              }
            >
              <Text size="sm" fw={600}>
                {t(spec.newLabel)}
              </Text>
              <Text size="xs" c="dimmed">
                {t(spec.newHint)}
              </Text>
            </Menu.Item>
          );
        })}
      </Menu.Dropdown>
    </Menu>
  );
};
