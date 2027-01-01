import { t } from '@/shared/i18n/t';
import React from 'react';
import { Group, Stack, Badge, Text, ActionIcon, Tooltip, rem } from '@mantine/core';
import { IconCopy } from '@tabler/icons-react';
import { formatPhone, plainPhone } from '@/shared/lib/phone';
import { notify } from '@/shared/notify';

export interface PhoneDisplayProps {
  primaryPhone: string;
  secondaryPhone?: string;
  layout?: 'stack' | 'row';
  badgeWidth?: number;
  secondaryLabel?: string;
}

export const PhoneDisplay = ({
  primaryPhone,
  secondaryPhone,
  layout = 'stack',
  badgeWidth = 84,
  secondaryLabel = 'Secondary',
}: PhoneDisplayProps) => {
  const handleCopyPhone = (e: React.MouseEvent, phone: string, label: string) => {
    e.stopPropagation();
    navigator.clipboard.writeText(plainPhone(phone));
    notify.success({
      title: 'Copied!',
      message: `${label} phone (${formatPhone(phone)}) copied to clipboard`,
    });
  };

  const primaryItem = (
    <Group gap={6} wrap="nowrap" align="center">
      <Badge
        size="xs"
        variant="light"
        color="ok"
        radius="var(--mantine-radius-default)"
        fw={700}
        w={badgeWidth}
        style={{ justifyContent: 'center', flexShrink: 0 }}
      >
        {t('Primary')}
      </Badge>
      <Group gap={4} wrap="nowrap" align="center">
        <Text size="xs" style={{ whiteSpace: 'nowrap' }}>
          {formatPhone(primaryPhone)}
        </Text>
        <Tooltip label={t('Copy Primary Phone')} withArrow position="top">
          <ActionIcon
            variant="subtle"
            color="idle"
            radius="xl"
            onClick={(e) => handleCopyPhone(e, primaryPhone, 'Primary')}
            style={{
              width: rem(14),
              height: rem(14),
              minWidth: rem(14),
              minHeight: rem(14),
              opacity: 0.6,
            }}
          >
            <IconCopy size={10} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Group>
  );

  const secondaryItem = secondaryPhone?.trim() ? (
    <Group gap={6} wrap="nowrap" align="center">
      <Badge
        size="xs"
        variant="light"
        color="warn"
        radius="var(--mantine-radius-default)"
        fw={700}
        w={badgeWidth}
        style={{ justifyContent: 'center', flexShrink: 0 }}
      >
        {secondaryLabel}
      </Badge>
      <Group gap={4} wrap="nowrap" align="center">
        <Text size="xs" fw={600} c="dimmed" style={{ whiteSpace: 'nowrap' }}>
          {formatPhone(secondaryPhone)}
        </Text>
        <Tooltip label={`Copy ${secondaryLabel} Phone`} withArrow position="top">
          <ActionIcon
            variant="subtle"
            color="idle"
            radius="xl"
            onClick={(e) => handleCopyPhone(e, secondaryPhone, secondaryLabel)}
            style={{
              width: rem(14),
              height: rem(14),
              minWidth: rem(14),
              minHeight: rem(14),
              opacity: 0.6,
            }}
          >
            <IconCopy size={10} />
          </ActionIcon>
        </Tooltip>
      </Group>
    </Group>
  ) : null;

  if (layout === 'row') {
    return (
      <Group gap="md">
        {primaryItem}
        {secondaryItem}
      </Group>
    );
  }

  return (
    <Stack gap={4} justify="center">
      {primaryItem}
      {secondaryItem}
    </Stack>
  );
};
