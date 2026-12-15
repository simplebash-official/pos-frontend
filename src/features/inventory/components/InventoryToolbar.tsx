import { useState } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  Group,
  Menu,
  Paper,
  Pill,
  Popover,
  ScrollArea,
  Stack,
  Text,
  TextInput,
  rem,
} from '@mantine/core';
import {
  IconAdjustmentsHorizontal,
  IconAlertTriangle,
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconArrowsSort,
  IconBellOff,
  IconCategory,
  IconCheck,
  IconChevronDown,
  IconCircleCheck,
  IconFilterOff,
  IconListDetails,
  IconPackageOff,
  IconSearch,
  IconSitemap,
  IconStack2,
} from '@tabler/icons-react';
import { FilterTabs, type FilterTab } from '@/shared/components/FilterTabs';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { SearchHistoryInput } from '@/shared/components/SearchHistoryInput';
import { SegmentedToggle } from '@/shared/components/SegmentedToggle';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import type { Category } from '../types';
import {
  ADDED_WITHIN,
  CHECK_LABELS,
  INVENTORY_LAYOUTS,
  INVENTORY_SORTS,
  ITEM_CHECKS,
  isFiltering,
  priceRangeReversed,
  SORT_LABELS,
  TYPE_FILTERS,
  TYPE_LABELS,
  clearedFilters,
  type AddedWithin,
  type FilterChip,
  type InventoryView,
  type StatusFilter,
} from '../lib/inventoryView';
import { ACCENT } from '@/styles/colors';

/** `push` adds a Back step; `replace` is for typing, where every key would add one. */
export type ViewHistory = 'push' | 'replace';
export type ViewChange = (patch: Partial<InventoryView>, history: ViewHistory) => void;

/** Expand / collapse every group of the category tree. */
export interface ExpandAllControl {
  expanded: boolean;
  onToggle: () => void;
}

interface InventoryToolbarProps {
  view: InventoryView;
  counts: Record<StatusFilter, number>;
  /** How many items the list shows now. */
  resultCount: number;
  searchText: string;
  onSearchText: (text: string) => void;
  onChange: ViewChange;
  categories: readonly Category[];
  chips: readonly FilterChip[];
  /** Shown only in the tree layout. */
  expandAll: ExpandAllControl | null;
}

/** Fits a dropdown on a phone. */
const DROPDOWN_WIDTH = 'min(320px, calc(100vw - 32px))';

const sectionLabel = (text: string) => (
  <Text size="xs" fw={700} c="dimmed" tt="uppercase" style={{ letterSpacing: '0.05em' }}>
    {t(text)}
  </Text>
);

/** A small count beside a button's label, only while something is chosen. */
const CountBadge = ({ count }: { count: number }) =>
  count === 0 ? null : (
    <Badge size="sm" variant="filled" circle>
      {count}
    </Badge>
  );

const addOrRemove = <V,>(list: readonly V[], value: V): V[] =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

const CategoryFilter = ({
  view,
  categories,
  onChange,
  height,
  isMobile,
}: {
  view: InventoryView;
  categories: readonly Category[];
  onChange: ViewChange;
  height: number;
  isMobile: boolean;
}) => {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const has = (text: string) => text.toLowerCase().includes(needle);
  const shown = categories
    .map((category) => ({
      category,
      subcategories:
        needle === '' || has(category.name)
          ? category.subcategories
          : category.subcategories.filter((subcategory) => has(subcategory.name)),
    }))
    .filter(
      ({ category, subcategories }) =>
        needle === '' || has(category.name) || subcategories.length > 0
    );

  return (
    <Popover position="bottom-start" shadow="md" width={DROPDOWN_WIDTH} trapFocus>
      <Popover.Target>
        <Button
          variant="default"
          leftSection={<IconCategory size={16} />}
          rightSection={
            <CountBadge count={view.categoryKeys.length + view.subcategoryKeys.length} />
          }
          style={
            isMobile
              ? { height: rem(height), flex: '1 1 0%', minWidth: 0 }
              : { height: rem(height), flexShrink: 0 }
          }
        >
          {t('Categories')}
        </Button>
      </Popover.Target>
      <Popover.Dropdown p="sm">
        <Stack gap="xs">
          <TextInput
            placeholder={t('Find a category')}
            leftSection={<IconSearch size={14} />}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
            data-autofocus={isMobile ? undefined : true}
            styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
          />
          <ScrollArea.Autosize mah="50dvh" type="auto">
            <Stack gap={6}>
              {shown.length === 0 && (
                <Text size="sm" c="dimmed">
                  {t('No category matches that name.')}
                </Text>
              )}
              {shown.map(({ category, subcategories }) => (
                <Stack key={category.key} gap={6}>
                  <Checkbox
                    label={
                      <Text fw={600} size="sm">
                        {category.name}
                      </Text>
                    }
                    checked={view.categoryKeys.includes(category.key)}
                    onChange={() =>
                      onChange(
                        { categoryKeys: addOrRemove(view.categoryKeys, category.key) },
                        'push'
                      )
                    }
                  />
                  {subcategories.map((subcategory) => (
                    <Checkbox
                      key={subcategory.key}
                      ml="lg"
                      size="sm"
                      label={subcategory.name}
                      checked={view.subcategoryKeys.includes(subcategory.key)}
                      onChange={() =>
                        onChange(
                          { subcategoryKeys: addOrRemove(view.subcategoryKeys, subcategory.key) },
                          'push'
                        )
                      }
                    />
                  ))}
                </Stack>
              ))}
            </Stack>
          </ScrollArea.Autosize>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
};

const ADDED_CHOICES: readonly { value: AddedWithin | null; label: string }[] = [
  { value: null, label: 'Any time' },
  ...ADDED_WITHIN.map((days) => ({ value: days, label: `${days} days` })),
];

const MoreFilters = ({
  view,
  onChange,
  height,
  isMobile,
}: {
  view: InventoryView;
  onChange: ViewChange;
  height: number;
  isMobile: boolean;
}) => {
  const count =
    view.checks.length +
    (view.priceMinCents !== null || view.priceMaxCents !== null ? 1 : 0) +
    (view.addedWithinDays !== null ? 1 : 0);
  const moneyStyles = { input: { fontSize: isMobile ? rem(16) : undefined } };

  return (
    <Popover position="bottom-end" shadow="md" width={DROPDOWN_WIDTH}>
      <Popover.Target>
        <Button
          variant="default"
          leftSection={<IconAdjustmentsHorizontal size={16} />}
          rightSection={<CountBadge count={count} />}
          style={
            isMobile
              ? { height: rem(height), flex: '1 1 0%', minWidth: 0 }
              : { height: rem(height), flexShrink: 0 }
          }
        >
          {t('Filters')}
        </Button>
      </Popover.Target>
      <Popover.Dropdown p="md">
        <Stack gap="md">
          <Stack gap="xs">
            {sectionLabel('Show only items with')}
            {ITEM_CHECKS.map((check) => (
              <Checkbox
                key={check}
                label={t(CHECK_LABELS[check])}
                checked={view.checks.includes(check)}
                onChange={() => onChange({ checks: addOrRemove(view.checks, check) }, 'push')}
              />
            ))}
          </Stack>

          <Stack gap="xs">
            {sectionLabel('Selling price')}
            <Group gap="xs" grow wrap="nowrap">
              <MoneyInput
                aria-label={t('Lowest price')}
                label={t('From')}
                valueCents={view.priceMinCents === null ? 0 : view.priceMinCents}
                onChangeCents={(cents) =>
                  onChange({ priceMinCents: cents === 0 ? null : cents }, 'replace')
                }
                styles={moneyStyles}
              />
              <MoneyInput
                aria-label={t('Highest price')}
                label={t('Up to')}
                valueCents={view.priceMaxCents === null ? 0 : view.priceMaxCents}
                onChangeCents={(cents) =>
                  onChange({ priceMaxCents: cents === 0 ? null : cents }, 'replace')
                }
                styles={moneyStyles}
              />
            </Group>
            {priceRangeReversed(view) && (
              <Text size="xs" c="error">
                {t('"Up to" should be more than "From".')}
              </Text>
            )}
          </Stack>

          <Stack gap="xs">
            {sectionLabel('Added to the shop in the last')}
            <Button.Group>
              {ADDED_CHOICES.map((choice) => (
                <Button
                  key={choice.label}
                  flex={1}
                  h={isMobile ? 44 : 32}
                  variant={view.addedWithinDays === choice.value ? 'light' : 'default'}
                  aria-pressed={view.addedWithinDays === choice.value}
                  onClick={() => onChange({ addedWithinDays: choice.value }, 'push')}
                >
                  {t(choice.label)}
                </Button>
              ))}
            </Button.Group>
          </Stack>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
};

const SortMenu = ({
  view,
  onChange,
  height,
  isMobile,
}: {
  view: InventoryView;
  onChange: ViewChange;
  height: number;
  isMobile: boolean;
}) => (
  <Menu position="bottom-end" shadow="md" width={230}>
    <Menu.Target>
      <Button
        variant="default"
        leftSection={<IconArrowsSort size={16} />}
        rightSection={<IconChevronDown size={14} style={{ opacity: 0.6 }} />}
        justify="space-between"
        aria-label={`${t('Sort')}: ${t(SORT_LABELS[view.sort])}`}
        style={{
          height: rem(height),
          width: isMobile ? undefined : rem(230),
          flex: isMobile ? '1 1 100%' : undefined,
          flexShrink: 0,
        }}
      >
        {t(SORT_LABELS[view.sort])}
      </Button>
    </Menu.Target>
    <Menu.Dropdown>
      <Menu.Label>{t('Sort by')}</Menu.Label>
      {INVENTORY_SORTS.map((sort) => (
        <Menu.Item
          key={sort}
          aria-current={sort === view.sort ? 'true' : undefined}
          rightSection={sort === view.sort ? <IconCheck size={14} /> : null}
          onClick={() => onChange({ sort }, 'push')}
        >
          {t(SORT_LABELS[sort])}
        </Menu.Item>
      ))}
    </Menu.Dropdown>
  </Menu>
);

const LayoutLabel = ({ icon: LayoutIcon, text }: { icon: typeof IconSitemap; text: string }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: rem(6) }}>
    <LayoutIcon size={16} />
    {text}
  </span>
);

/** The status tabs, search and every other way to narrow and order the inventory list. */
export const InventoryToolbar = ({
  view,
  counts,
  resultCount,
  searchText,
  onSearchText,
  onChange,
  categories,
  chips,
  expandAll,
}: InventoryToolbarProps) => {
  const isMobile = useIsMobile();
  const height = isMobile ? 44 : 36;
  const segmentedStyles = {
    root: { height: rem(height), width: isMobile ? '100%' : undefined },
    // The track has 4px of padding above and below the segments.
    label: {
      height: rem(height - 8),
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      // A phone gives each of the four kinds about 80px: a long name goes onto two lines.
      ...(isMobile ? { whiteSpace: 'normal', lineHeight: 1.1, paddingInline: 4 } : {}),
    },
  };

  const tabs: FilterTab<StatusFilter>[] = [
    {
      value: 'all',
      label: t('All items'),
      count: counts.all,
      icon: IconStack2,
      tone: ACCENT.everything,
    },
    { value: 'in', label: t('In stock'), count: counts.in, icon: IconCircleCheck, tone: 'ok' },
    { value: 'low', label: t('Low'), count: counts.low, icon: IconAlertTriangle, tone: 'warn' },
    {
      value: 'out',
      label: t('Out of stock'),
      count: counts.out,
      icon: IconPackageOff,
      tone: 'error',
    },
    {
      value: 'noAlert',
      label: t('No alert set'),
      count: counts.noAlert,
      icon: IconBellOff,
      tone: 'idle',
    },
  ];

  return (
    <Paper p={0} withBorder style={{ backgroundColor: 'var(--bg-card)', overflow: 'hidden' }}>
      <FilterTabs
        tabs={tabs}
        value={view.status}
        onChange={(status) => onChange({ status }, 'push')}
        ariaLabel={t('Stock')}
        layoutId="inventory-status-highlight"
        divider
      />

      <Group gap="sm" wrap="wrap" align="center" p="sm">
        <SearchHistoryInput
          namespace="inventory"
          placeholder={t('Search by product name, SKU, or barcode...')}
          leftSection={<IconSearch size={16} />}
          value={searchText}
          onValueChange={onSearchText}
          wrapperStyle={isMobile ? { width: '100%' } : { flex: 1, minWidth: rem(260) }}
          styles={{
            input: {
              height: rem(height),
              minHeight: rem(height),
              fontSize: isMobile ? rem(16) : undefined,
              background: 'var(--bg-app)',
            },
          }}
        />
        <SegmentedToggle
          size="sm"
          fullWidth={isMobile}
          aria-label={t('Kind of item')}
          value={view.type}
          onChange={(value) => {
            const type = TYPE_FILTERS.find((option) => option === value);
            if (type !== undefined) onChange({ type }, 'push');
          }}
          data={TYPE_FILTERS.map((type) => ({ value: type, label: t(TYPE_LABELS[type]) }))}
          styles={segmentedStyles}
        />
        <Group
          gap="sm"
          // On a phone the sort menu drops to its own row under Categories and Filters.
          wrap={isMobile ? 'wrap' : 'nowrap'}
          style={isMobile ? { width: '100%' } : undefined}
        >
          <CategoryFilter
            view={view}
            categories={categories}
            onChange={onChange}
            height={height}
            isMobile={isMobile}
          />
          <MoreFilters view={view} onChange={onChange} height={height} isMobile={isMobile} />
          <SortMenu view={view} onChange={onChange} height={height} isMobile={isMobile} />
        </Group>
        <Group gap="sm" wrap="nowrap" style={isMobile ? { width: '100%' } : undefined}>
          <SegmentedToggle
            size="sm"
            fullWidth={isMobile}
            aria-label={t('Show as')}
            value={view.layout}
            onChange={(value) => {
              const layout = INVENTORY_LAYOUTS.find((option) => option === value);
              if (layout !== undefined) onChange({ layout }, 'push');
            }}
            data={[
              { value: 'tree', label: <LayoutLabel icon={IconSitemap} text={t('By category')} /> },
              { value: 'list', label: <LayoutLabel icon={IconListDetails} text={t('List')} /> },
            ]}
            styles={segmentedStyles}
          />
          {expandAll !== null && (
            <Button
              variant="subtle"
              color="idle"
              onClick={expandAll.onToggle}
              leftSection={
                expandAll.expanded ? (
                  <IconArrowsMinimize size={16} />
                ) : (
                  <IconArrowsMaximize size={16} />
                )
              }
              style={{ height: rem(height), width: rem(140), flexShrink: 0 }}
            >
              {expandAll.expanded ? t('Collapse All') : t('Expand All')}
            </Button>
          )}
        </Group>
      </Group>

      {isFiltering(view) && (
        <Group
          gap="xs"
          wrap="wrap"
          align="center"
          px="sm"
          py={8}
          style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-app)' }}
        >
          <Text
            size="sm"
            fw={600}
            aria-live="polite"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {resultCount} {resultCount === 1 ? t('item') : t('items')}
          </Text>
          {chips.map((chip) => (
            <Pill
              key={chip.key}
              size={isMobile ? 'lg' : 'md'}
              withRemoveButton
              removeButtonProps={{ 'aria-label': `${t('Remove filter')} ${chip.label}` }}
              onRemove={() => onChange(chip.remove, 'push')}
            >
              {chip.label}
            </Pill>
          ))}
          <Button
            variant="subtle"
            color="idle"
            size="compact-sm"
            h={isMobile ? 44 : undefined}
            ml="auto"
            leftSection={<IconFilterOff size={14} />}
            onClick={() => onChange(clearedFilters(view), 'push')}
          >
            {t('Clear all')}
          </Button>
        </Group>
      )}
    </Paper>
  );
};
