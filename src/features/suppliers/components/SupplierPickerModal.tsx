import { t } from '@/shared/i18n/t';
import { useState, useMemo } from 'react';
import {
  Modal,
  Stack,
  Group,
  Text,
  Badge,
  Paper,
  Button,
  ScrollArea,
  Center,
  ThemeIcon,
  ActionIcon,
  Skeleton,
} from '@mantine/core';
import {
  IconSearch,
  IconBuildingStore,
  IconUser,
  IconPhone,
  IconPlus,
  IconX,
} from '@tabler/icons-react';
import { useAllSuppliers } from '../hooks/useSuppliers';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { SearchHistoryInput } from '@/shared/components/SearchHistoryInput';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { useEntitySearch } from '@/shared/hooks/useEntitySearch';
import { SUPPLIER_SEARCH_FIELDS } from '@/shared/lib/searchFields';
import { formatPhone } from '@/shared/lib/phone';

/** How many rows the picker draws at once. Beyond this the user should keep typing. */
const VISIBLE_RESULT_LIMIT = 50;

export interface SupplierPickerModalProps {
  opened: boolean;
  onClose: () => void;
  onSelect: (supplierKey: string) => void;
  /** Supplier keys to exclude from the list (already linked). */
  excludeKeys?: string[];
  title?: string;
}

export const SupplierPickerModal = ({
  opened,
  onClose,
  onSelect,
  excludeKeys = [],
  title = 'Link a Supplier',
}: SupplierPickerModalProps) => {
  const { data: suppliers, isLoading } = useAllSuppliers({ enabled: opened });
  const isMobile = useIsMobile();

  const [search, setSearch] = useState('');

  // Memoized on a signature rather than the array itself: `excludeKeys` defaults
  // to a fresh `[]` each render, which would otherwise rebuild the search index
  // on every keystroke.
  const excludeSignature = excludeKeys.join('|');
  const available = useMemo(() => {
    const excludeSet = new Set(excludeSignature ? excludeSignature.split('|') : []);
    return suppliers.filter((s) => !excludeSet.has(s.key));
  }, [suppliers, excludeSignature]);

  const { results: filtered, terms: searchTerms } = useEntitySearch(
    available,
    SUPPLIER_SEARCH_FIELDS,
    search,
    null
  );

  const visible = useMemo(() => filtered.slice(0, VISIBLE_RESULT_LIMIT), [filtered]);

  const handleSelect = (supplierKey: string) => {
    onSelect(supplierKey);
    setSearch('');
    onClose();
  };

  return (
    <Modal
      opened={opened}
      onClose={() => {
        setSearch('');
        onClose();
      }}
      title={
        <Text fw={700} size="lg">
          {title}
        </Text>
      }
      size="lg"
      centered
      fullScreen={isMobile}
      padding="lg"
    >
      <Stack gap="md">
        {/* Search Bar */}
        <SearchHistoryInput
          namespace="suppliers_picker"
          placeholder={t('Search by vendor name, contact person, or category…')}
          leftSection={<IconSearch size={16} />}
          rightSection={
            search ? (
              <ActionIcon variant="subtle" size="sm" onClick={() => setSearch('')}>
                <IconX size={14} />
              </ActionIcon>
            ) : (
              <Badge size="xs" variant="light" color="brand">
                {filtered.length}
              </Badge>
            )
          }
          value={search}
          onValueChange={setSearch}
          autoFocus={!isMobile}
        />

        {/* Supplier List */}
        <ScrollArea.Autosize mah={440} offsetScrollbars>
          <Stack gap="xs" pt={6} pb={6} px={4}>
            {isLoading ? (
              Array.from({ length: 4 }, (_, i) => (
                <Paper
                  key={`sup-skel-${i}`}
                  p="md"
                  radius="var(--mantine-radius-default)"
                  withBorder
                >
                  <Group justify="space-between" align="center">
                    <Group gap="md">
                      <Skeleton height={36} width={36} />
                      <div>
                        <Skeleton height={16} width={120} mb={4} />
                        <Skeleton height={12} width={80} />
                      </div>
                    </Group>
                    <Skeleton height={20} width={60} />
                  </Group>
                </Paper>
              ))
            ) : filtered.length === 0 ? (
              <Paper
                p="xl"
                withBorder
                radius="var(--mantine-radius-default)"
                bg="var(--mantine-color-body)"
              >
                <Center>
                  <Stack gap={6} align="center">
                    <IconBuildingStore size={32} style={{ opacity: 0.3 }} />
                    <Text c="dimmed" size="sm" ta="center">
                      {suppliers.length === excludeKeys.length
                        ? 'All available suppliers are already linked.'
                        : 'No suppliers match your search criteria.'}
                    </Text>
                  </Stack>
                </Center>
              </Paper>
            ) : (
              visible.map((s) => (
                <Paper
                  key={s.key}
                  p="md"
                  radius="var(--mantine-radius-default)"
                  className="picker-card"
                  onClick={() => handleSelect(s.key)}
                >
                  <Group justify="space-between" align="center" wrap="nowrap" gap="md">
                    {/* Left Icon & Info */}
                    <Group
                      gap="md"
                      wrap="nowrap"
                      style={{ minWidth: 0, flex: 1 }}
                      align="flex-start"
                    >
                      <ThemeIcon
                        color="brand"
                        variant="light"
                        size="xl"
                        radius="var(--mantine-radius-default)"
                        style={{ flexShrink: 0, marginTop: 2 }}
                      >
                        <IconBuildingStore size={22} />
                      </ThemeIcon>

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <Text size="sm" fw={700} lineClamp={1}>
                          <SearchHighlight text={s.name} terms={searchTerms} />
                        </Text>

                        <Group gap="xs" mt={4} wrap="wrap">
                          <Group gap={4}>
                            <IconUser size={13} style={{ opacity: 0.6 }} />
                            <Text size="xs" fw={600} c="dimmed">
                              {s.contactPerson}
                            </Text>
                          </Group>

                          <Text size="xs" c="dimmed">
                            ·
                          </Text>

                          <Group gap={4}>
                            <IconPhone size={13} style={{ opacity: 0.6 }} />
                            <Text size="xs" fw={600} c="dimmed">
                              {formatPhone(s.primaryPhone)}
                            </Text>
                          </Group>
                        </Group>

                        <Group gap={4} mt={6} wrap="wrap">
                          {s.suppliedCategories.slice(0, 3).map((cat) => (
                            <Badge
                              key={cat}
                              size="xs"
                              variant="light"
                              color="brand"
                              radius="var(--mantine-radius-default)"
                            >
                              {cat}
                            </Badge>
                          ))}
                          {s.suppliedCategories.length > 3 && (
                            <Badge
                              size="xs"
                              variant="light"
                              color="idle"
                              radius="var(--mantine-radius-default)"
                            >
                              +{s.suppliedCategories.length - 3}
                            </Badge>
                          )}
                        </Group>
                      </div>
                    </Group>

                    {/* Right Link Action */}
                    <Button
                      size="xs"
                      variant="light"
                      color="brand"
                      leftSection={<IconPlus size={14} />}
                      radius="var(--mantine-radius-default)"
                      style={{ flexShrink: 0 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSelect(s.key);
                      }}
                    >
                      {t('Link')}
                    </Button>
                  </Group>
                </Paper>
              ))
            )}
          </Stack>
        </ScrollArea.Autosize>

        {/* Footer */}
        <Group
          justify="space-between"
          align="center"
          pt="xs"
          style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}
        >
          <Text size="xs" c="dimmed" fw={500}>
            {filtered.length > visible.length
              ? `Showing the closest ${visible.length} of ${filtered.length} matches — keep typing to narrow it down`
              : `Showing ${filtered.length} of ${available.length} available suppliers`}
          </Text>

          <Button
            variant="default"
            size="xs"
            onClick={() => {
              setSearch('');
              onClose();
            }}
            radius="var(--mantine-radius-default)"
          >
            {t('Cancel')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
