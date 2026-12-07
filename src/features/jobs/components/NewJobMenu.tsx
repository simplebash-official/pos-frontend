import { Button, Menu } from '@mantine/core';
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
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <Button
          leftSection={<IconPlus size={16} />}
          rightSection={<IconChevronDown size={14} />}
          aria-haspopup="menu"
        >
          {t('New job')}
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        {kinds.map((kind) => {
          const spec = JOB_KINDS[kind];
          const Icon = spec.icon;
          return (
            <Menu.Item
              key={kind}
              leftSection={<Icon size={16} />}
              color={spec.color}
              onClick={() => onNew(kind)}
              style={{ minHeight: 40 }}
            >
              {t(spec.newLabel)}
            </Menu.Item>
          );
        })}
      </Menu.Dropdown>
    </Menu>
  );
};
