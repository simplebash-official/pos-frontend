import { t } from '@/shared/i18n/t';
import { useMemo, useState } from 'react';
import { ActionIcon, Button, Group, Stack, Text, TextInput, Tooltip, rem } from '@mantine/core';
import { IconEdit, IconPlus, IconSearch, IconTrash } from '@tabler/icons-react';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { DataTable, type Column } from '@/shared/components/DataTable';
import { PageHeader } from '@/shared/components/PageHeader';
import { InventorySectionTabs } from '@/features/inventory';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { formatDate } from '@/shared/lib/date';
import { useAllBundles, useDeleteBundle } from '../hooks/useBundles';
import type { Bundle } from '../types';
import { BundleFormModal } from './BundleFormModal';

type Editing = { bundle: Bundle | null } | null;

/** Where Admin and Manager make, change and delete bundles. */
export const BundlesPage = () => {
  const isMobile = useIsMobile();
  const { data: bundles, isLoading } = useAllBundles();
  const remove = useDeleteBundle();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Editing>(null);
  const [deleting, setDeleting] = useState<Bundle | null>(null);

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    const all = bundles === undefined ? [] : bundles;
    return term === '' ? all : all.filter((b) => b.name.toLowerCase().includes(term));
  }, [bundles, search]);

  const actionSize = isMobile ? 44 : 32;
  const updatedColumn: Column<Bundle>[] = [
    {
      key: 'updated',
      header: t('Updated'),
      align: 'left',
      render: (b) => <Text size="sm">{formatDate(b.updatedAt)}</Text>,
    },
  ];
  const columns: Column<Bundle>[] = [
    {
      key: 'name',
      header: t('Name'),
      align: 'left',
      render: (b) => (
        <Text fw={600} size="sm">
          {b.name}
        </Text>
      ),
    },
    {
      key: 'items',
      header: t('Items'),
      align: 'right',
      render: (b) => <Text size="sm">{b.items.length}</Text>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (b) => (
        <Group gap={6} justify="flex-end" wrap="nowrap">
          <Tooltip label={t('Edit this bundle')}>
            <ActionIcon
              variant="light"
              color="blue"
              size={actionSize}
              aria-label={`${t('Edit this bundle')}: ${b.name}`}
              onClick={() => setEditing({ bundle: b })}
            >
              <IconEdit size={16} />
            </ActionIcon>
          </Tooltip>
          <Tooltip label={t('Delete this bundle')}>
            <ActionIcon
              variant="light"
              color="red"
              size={actionSize}
              aria-label={`${t('Delete this bundle')}: ${b.name}`}
              onClick={() => setDeleting(b)}
            >
              <IconTrash size={16} />
            </ActionIcon>
          </Tooltip>
        </Group>
      ),
    },
  ];
  if (!isMobile) columns.splice(2, 0, ...updatedColumn);

  return (
    <Stack gap="md">
      <PageHeader
        title={t('Items & Stock')}
        description={t('Save a list of items once, then add all of it to a bill in one tap.')}
        action={
          <Button
            leftSection={<IconPlus size={18} />}
            onClick={() => setEditing({ bundle: null })}
            style={{ height: isMobile ? rem(44) : undefined }}
          >
            {t('New bundle')}
          </Button>
        }
      />
      <InventorySectionTabs active="bundles" />
      <TextInput
        placeholder={t('Search bundles')}
        leftSection={<IconSearch size={16} />}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
        styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
      />
      <DataTable
        data={shown}
        selectable={false}
        columns={columns}
        keyExtractor={(b) => b.key}
        loading={isLoading}
        emptyText={t('No bundles yet. Make one to add many items to a bill at once.')}
      />
      {editing !== null && (
        <BundleFormModal
          opened
          bundle={editing.bundle}
          initialItems={[]}
          excluded={[]}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('Delete this bundle?')}
        confirmLabel={t('Yes, delete it')}
        cancelLabel={t('No, keep it')}
        loading={remove.isPending}
        onConfirm={() => {
          if (deleting === null) return;
          remove.mutate(deleting, { onSettled: () => setDeleting(null) });
        }}
      >
        {deleting === null
          ? ''
          : `${deleting.name} ${t('will be removed. Bills already made are not changed.')}`}
      </ConfirmDialog>
    </Stack>
  );
};
