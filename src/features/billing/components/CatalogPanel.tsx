import { t } from '@/shared/i18n/t';
import { useState, useRef, useEffect, useMemo, memo } from 'react';
import {
  Stack,
  Paper,
  Group,
  Text,
  Badge,
  Card,
  ScrollArea,
  ActionIcon,
  Button,
  Box,
  Skeleton,
  Menu,
  Tooltip,
  rem,
} from '@mantine/core';
import {
  IconBarcode,
  IconLayoutGrid,
  IconShoppingCart,
  IconTools,
  IconPackages,
  IconPlus,
  IconX,
  IconArrowsSort,
  IconCheck,
  IconStack2,
} from '@tabler/icons-react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { SegmentedToggle } from '@/shared/components/SegmentedToggle';
import { SearchHistoryInput } from '@/shared/components/SearchHistoryInput';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { useEntitySearch } from '@/shared/hooks/useEntitySearch';
import { PRODUCT_SEARCH_FIELDS } from '@/shared/lib/searchFields';
import { getMatchRanges } from '@/shared/lib/search';

import { useAllProducts } from '@/features/inventory/hooks/useProducts';
import { isAtOrBelowAlert } from '@/features/inventory/lib/stockStatus';
import {
  useCategories,
  useCategoryIcons,
  useCategoryLookup,
} from '@/features/inventory/hooks/useCategories';
import { formatMoney } from '@/shared/lib/money';
import { useCartItems } from '../hooks/useCart';
import { useCatalogSort } from '../hooks/useCatalogSort';
import { useProductAdder } from '../hooks/useProductAdder';
import { useBillableJobs } from '../hooks/useBillableJobs';
import { CATALOG_SORTS, catalogSortParams } from '../lib/catalogSort';
import { toScreenPx, useUiScale } from '@/shared/ui-scale';
import { useCatalogColumns } from '../hooks/useCatalogColumns';
import { getCategoryIconInfo, buildCatalogCategoryFilters } from '../lib/categoryIcons';
import { useLayoutTier } from '@/shared/hooks/useResponsive';
import { useIsAdmin } from '@/shared/hooks/usePermissions';
import {
  shopCostRange,
  sellingPriceRange,
  availableTiers,
} from '@/features/inventory/lib/priceTiers';
import { BillableJobList } from './BillableJobList';
import { ScanMissNotice } from './ScanMissNotice';

// Matches the product card's own fixed height so the virtualizer's size estimate is exact rather
// than approximate.
export const CARD_HEIGHT = 168;
const ROW_GAP = 10; // theme spacing "xs"

const chunk = <T,>(items: T[], size: number): T[][] => {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
};

export type CatalogMode = 'goods' | 'jobs';

export interface CatalogPanelProps {
  mode: CatalogMode;
  onModeChange: (mode: CatalogMode) => void;
}

export const CatalogPanel = memo(function CatalogPanel({ mode, onModeChange }: CatalogPanelProps) {
  const scanInputRef = useRef<HTMLInputElement>(null);
  const [scanQuery, setScanQuery] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [shakeError, setShakeError] = useState<string | null>(null);

  const { reservedQuantityByProductId, reservedQuantityByProductPrice, items, updateQty } =
    useCartItems();

  const tier = useLayoutTier();
  const isAdmin = useIsAdmin();
  const isMobile = tier === 'mobile';

  // On a phone the scan bar is a soft-keyboard trigger, not a barcode target — stealing focus would
  // bury half the catalog behind the keyboard on every load and every tap.
  const keepScanInputFocused = !isMobile;

  // An exact scan empties the box so the next scan isn't appended to this one; a plain search
  // keeps its text and list after an add.
  const clearScan = () => {
    setScanQuery('');
    setSearch('');
    setSelectedIndex(null);
  };

  const adder = useProductAdder({
    text: scanQuery,
    quickAddKeyActive: mode === 'goods',
    clear: clearScan,
    restore: (text) => {
      setScanQuery((current) => current || text);
      setSearch((current) => current || text);
    },
    dismissMiss: () => setShakeError(null),
  });

  // Inventory Products Query
  const [catalogSort, setCatalogSort] = useCatalogSort();
  const [sortMenuOpened, setSortMenuOpened] = useState(false);
  const activeSort = useMemo(
    () => CATALOG_SORTS.find((s) => s.id === catalogSort) ?? CATALOG_SORTS[0],
    [catalogSort]
  );
  const sortParams = useMemo(() => catalogSortParams(catalogSort), [catalogSort]);
  const { data: products, isLoading: loadingProducts } = useAllProducts({ sort: sortParams });
  const { data: categories, isLoading: loadingCategories } = useCategories();
  const { getCategory } = useCategoryLookup();
  const iconMap = useCategoryIcons();
  const catalogCategoryFilters = useMemo(
    () => buildCatalogCategoryFilters(categories, iconMap),
    [categories, iconMap]
  );

  // Category chips row can overflow horizontally; fade the edges (rather than a plain hard
  // clip) so it's visually obvious there's more to scroll to, without growing the row's height.
  const chipsViewportRef = useRef<HTMLDivElement>(null);
  const [chipScrollState, setChipScrollState] = useState({
    canScrollLeft: false,
    canScrollRight: false,
  });

  useEffect(() => {
    const el = chipsViewportRef.current;
    if (!el) return;

    const updateChipScrollState = () => {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      setChipScrollState({
        canScrollLeft: scrollLeft > 2,
        canScrollRight: scrollLeft + clientWidth < scrollWidth - 2,
      });
    };

    updateChipScrollState();
    el.addEventListener('scroll', updateChipScrollState, { passive: true });
    const resizeObserver = new ResizeObserver(updateChipScrollState);
    resizeObserver.observe(el);

    return () => {
      el.removeEventListener('scroll', updateChipScrollState);
      resizeObserver.disconnect();
    };
  }, [catalogCategoryFilters, loadingCategories]);

  const isJobsMode = mode === 'jobs';
  const { jobs: billableJobs } = useBillableJobs(isJobsMode);
  const activeJobsCount = billableJobs.length;

  // Permanently auto-focus scanner input
  useEffect(() => {
    if (!keepScanInputFocused) return;
    scanInputRef.current?.focus();
  }, [keepScanInputFocused]);

  const [showInStockOnly, setShowInStockOnly] = useState(false);

  // Category and stock filters first; the shared scorer then ranks what is left.
  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      const remainingStock = p.stockQuantity - (reservedQuantityByProductId.get(p.id) ?? 0);
      // A service never runs out, so it counts as in stock.
      if (showInStockOnly && !p.isService && remainingStock <= 0) return false;

      return selectedCategory === 'all' || p.categoryKey === selectedCategory;
    });
  }, [products, selectedCategory, showInStockOnly, reservedQuantityByProductId]);

  const { results: filteredProducts, terms: searchTerms } = useEntitySearch(
    visibleProducts,
    PRODUCT_SEARCH_FIELDS,
    search,
    null
  );

  // Virtualize by row rather than by card — @tanstack/react-virtual only needs to know row count
  // and estimated row height, so the existing card markup/grid layout stays untouched per row.
  const catalogViewportRef = useRef<HTMLDivElement>(null);
  // Product cards per row, from the catalog's measured width (its share of the screen varies a lot
  // inside one tier); the tier only seeds the first render.
  const scale = useUiScale();
  const columnsPerRow = useCatalogColumns(catalogViewportRef, mode, isMobile ? 2 : 3);
  const rows = useMemo(
    () => chunk(filteredProducts, columnsPerRow),
    [filteredProducts, columnsPerRow]
  );
  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => catalogViewportRef.current,
    estimateSize: () => toScreenPx(CARD_HEIGHT + ROW_GAP, scale),
    overscan: 4,
  });

  // Handle direct barcode or SKU scan
  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = scanQuery.trim();
    if (!term) return;
    const matched = await adder.submitScan(scanQuery, products, filteredProducts);
    // Nothing matched: shake, red flash and the "not found" helper.
    if (!matched) setShakeError(term);
  };

  // Grid arrow key navigation & selection, plus Arrow Up/Down quantity toggles when search is empty
  const handleKeyDownGrid = (e: React.KeyboardEvent) => {
    const isSearchEmpty = !scanQuery.trim();

    if (isSearchEmpty && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      if (items.length > 0) {
        e.preventDefault();
        const newest = items[0];
        const isService = newest.sourceType === 'repair' || newest.sourceType === 'print';
        const isSerialized = Boolean(newest.serialNumbers && newest.serialNumbers.length > 0);
        if (!isService && !isSerialized) {
          if (e.key === 'ArrowUp') {
            updateQty(newest.id, newest.quantity + 1);
          } else if (e.key === 'ArrowDown') {
            if (newest.quantity > 1) {
              updateQty(newest.id, newest.quantity - 1);
            }
          }
        }
      }
      return;
    }

    if (filteredProducts.length === 0) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev === null ? 0 : Math.min(filteredProducts.length - 1, prev + 1)
      );
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev === null ? 0 : Math.max(0, prev - 1)));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev === null ? 0 : Math.min(filteredProducts.length - 1, prev + columnsPerRow)
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev === null ? 0 : Math.max(0, prev - columnsPerRow)));
    } else if (e.key === 'Enter' && e.target !== scanInputRef.current) {
      e.preventDefault();
      if (selectedIndex !== null && filteredProducts[selectedIndex]) {
        adder.addProduct(filteredProducts[selectedIndex]);
      }
    }
  };

  // A virtualized list won't scroll a newly-selected (keyboard-navigated) card into view on its
  // own the way native DOM focus/scrollIntoView would.
  useEffect(() => {
    if (selectedIndex === null) return;
    rowVirtualizer.scrollToIndex(Math.floor(selectedIndex / columnsPerRow));
  }, [selectedIndex, columnsPerRow, rowVirtualizer]);
  return (
    <>
      <Stack gap="xs" style={{ height: '100%', overflow: 'hidden' }}>
        {/* 1. Catalog Mode Navigation: Goods & Inventory vs Service Jobs */}
        <SegmentedToggle
          fullWidth
          size="md"
          color="brand"
          value={mode}
          onChange={(val) => onModeChange(val as CatalogMode)}
          styles={{
            root: {
              flexShrink: 0,
              backgroundColor: 'var(--bg-active)',
              border: '1px solid var(--border-strong)',
            },
            label: {
              minHeight: isMobile ? rem(44) : rem(40),
              padding: isMobile ? rem('0 8px') : rem('0 16px'),
              fontSize: rem(14),
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            },
          }}
          data={[
            {
              value: 'goods',
              label: (
                <Group
                  gap={8}
                  wrap="nowrap"
                  justify="center"
                  align="center"
                  style={{ opacity: mode === 'goods' ? 1 : 0.9 }}
                >
                  <IconShoppingCart
                    size={18}
                    stroke={mode === 'goods' ? 2.2 : 1.8}
                    color="var(--text-primary)"
                  />
                  <Text
                    size="sm"
                    fw={mode === 'goods' ? 700 : 600}
                    c="var(--text-primary)"
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {isMobile ? t('Goods') : t('Goods & Inventory')}
                  </Text>
                </Group>
              ),
            },
            {
              value: 'jobs',
              label: (
                <Group
                  gap={8}
                  wrap="nowrap"
                  justify="center"
                  align="center"
                  style={{ opacity: mode === 'jobs' ? 1 : 0.9 }}
                >
                  <IconTools
                    size={18}
                    stroke={mode === 'jobs' ? 2.2 : 1.8}
                    color="var(--text-primary)"
                  />
                  <Text
                    size="sm"
                    fw={mode === 'jobs' ? 700 : 600}
                    c="var(--text-primary)"
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {isMobile ? t('Jobs') : t('Service Jobs')}
                  </Text>
                  {activeJobsCount > 0 && (
                    <Badge
                      size="sm"
                      variant="light"
                      color="brand"
                      radius="xl"
                      style={{
                        fontWeight: 800,
                        padding: rem('0 6px'),
                        height: rem(18),
                        minWidth: rem(18),
                        fontSize: rem(11),
                      }}
                    >
                      {activeJobsCount}
                    </Badge>
                  )}
                </Group>
              ),
            },
          ]}
        />

        {mode === 'goods' && (
          <>
            {/* 2. Barcode & Product Search Bar (permanently focused) */}
            <Paper
              className="billing-card"
              p="xs"
              withBorder
              style={{
                borderColor: shakeError ? 'var(--mantine-color-error-text)' : 'var(--border)',
                boxShadow: shakeError ? '0 0 0 2px var(--mantine-color-error-light)' : undefined,
                animation: shakeError ? 'shake 0.3s ease-in-out' : undefined,
                transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
              }}
            >
              <form onSubmit={(e) => void handleScanSubmit(e)}>
                <Group gap={8} justify="flex-end" align="center">
                  <Box style={{ flex: '1 1 200px', minWidth: 0 }}>
                    <SearchHistoryInput
                      data-barcode-scanner="true"
                      namespace="billing"
                      ref={scanInputRef}
                      trigger="button"
                      showHistoryButton
                      placeholder={
                        isMobile
                          ? t('Scan barcode or search product')
                          : `${t('Scan barcode or type SKU / product name / REP-1001')} (F1 / Esc)`
                      }
                      leftSection={<IconBarcode size={22} color="var(--text-secondary)" />}
                      rightSection={
                        scanQuery ? (
                          <ActionIcon
                            variant="subtle"
                            color="idle"
                            size={isMobile ? 44 : 'sm'}
                            aria-label={t('Clear scan search')}
                            onClick={() => {
                              setScanQuery('');
                              setSearch('');
                              setShakeError(null);
                              scanInputRef.current?.focus();
                            }}
                          >
                            <IconX size={14} />
                          </ActionIcon>
                        ) : undefined
                      }
                      value={scanQuery}
                      onChange={(e) => {
                        setScanQuery(e.currentTarget.value);
                        setSearch(e.currentTarget.value);
                        setShakeError(null);
                      }}
                      onSearchSubmit={(val) => {
                        setScanQuery(val);
                        setSearch(val);
                        setShakeError(null);
                      }}
                      onKeyDown={handleKeyDownGrid}
                      size="md"
                      styles={{
                        input: {
                          height: rem(44),
                          // iOS Safari zooms the whole page when a focused input is under 16px.
                          fontSize: isMobile ? rem(16) : rem(15),
                          fontWeight: 600,
                          border: 'none',
                          paddingRight: scanQuery ? rem(36) : undefined,
                          textOverflow: 'ellipsis',
                        },
                      }}
                    />
                  </Box>

                  {adder.canQuickAdd && (
                    <Tooltip
                      label={`${adder.canQuickAddItem ? t('Add a new item') : t('Add a new charge')}${isMobile ? '' : ' (Alt+N)'}`}
                    >
                      <Button
                        type="button"
                        variant="default"
                        leftSection={<IconPlus size={18} />}
                        aria-label={
                          adder.canQuickAddItem ? t('Add a new item') : t('Add a new charge')
                        }
                        data-log-id="billing.quick-add-open"
                        onMouseDown={(e) => {
                          // Prevent barcode scanner input blur on desktop
                          e.preventDefault();
                        }}
                        onClick={() => adder.openQuickAdd(scanQuery)}
                        style={{ flexShrink: 0, height: rem(44) }}
                      >
                        {isMobile
                          ? undefined
                          : adder.canQuickAddItem
                            ? t('New item')
                            : t('New charge')}
                      </Button>
                    </Tooltip>
                  )}

                  {adder.canUseBundles && (
                    <Tooltip label={t('Bundles')}>
                      <Button
                        type="button"
                        variant="default"
                        leftSection={<IconPackages size={18} />}
                        aria-label={t('Bundles')}
                        data-log-id="billing.bundles-open"
                        onMouseDown={(e) => {
                          // Prevent barcode scanner input blur on desktop
                          e.preventDefault();
                        }}
                        onClick={adder.openBundles}
                        style={{ flexShrink: 0, height: rem(44) }}
                      >
                        {isMobile ? undefined : t('Bundles')}
                      </Button>
                    </Tooltip>
                  )}

                  <Menu
                    position="bottom-end"
                    withinPortal
                    shadow="md"
                    opened={sortMenuOpened}
                    onChange={(opened) => {
                      setSortMenuOpened(opened);
                      if (!opened && keepScanInputFocused) {
                        setTimeout(() => scanInputRef.current?.focus(), 50);
                      }
                    }}
                  >
                    <Menu.Target>
                      <Tooltip label={`${t('Sort products')}: ${t(activeSort.label)}`}>
                        <ActionIcon
                          type="button"
                          variant={sortMenuOpened ? 'light' : 'default'}
                          color="brand"
                          size={44}
                          radius="var(--mantine-radius-default)"
                          aria-label={`${t('Sort products')}: ${t(activeSort.label)}`}
                          aria-expanded={sortMenuOpened}
                          aria-haspopup="menu"
                          onMouseDown={(e) => {
                            // Prevent barcode scanner input blur on desktop
                            e.preventDefault();
                          }}
                          style={{
                            flexShrink: 0,
                            minWidth: isMobile ? rem(44) : rem(36),
                            height: rem(44),
                            transition:
                              'background-color 150ms ease, border-color 150ms ease, color 150ms ease',
                          }}
                        >
                          <IconArrowsSort size={18} />
                        </ActionIcon>
                      </Tooltip>
                    </Menu.Target>
                    <Menu.Dropdown>
                      <Menu.Label>{t('Sort products')}</Menu.Label>
                      {CATALOG_SORTS.map((option) => (
                        <Menu.Item
                          key={option.id}
                          onClick={() => {
                            setCatalogSort(option.id);
                            if (keepScanInputFocused) {
                              setTimeout(() => scanInputRef.current?.focus(), 50);
                            }
                          }}
                          rightSection={
                            option.id === catalogSort ? <IconCheck size={14} /> : undefined
                          }
                        >
                          {t(option.label)}
                        </Menu.Item>
                      ))}
                    </Menu.Dropdown>
                  </Menu>
                </Group>
              </form>

              {shakeError && (
                <ScanMissNotice
                  term={shakeError}
                  quickAdd={
                    adder.canQuickAdd
                      ? { asItem: adder.canQuickAddItem, open: adder.openQuickAdd }
                      : null
                  }
                  onSearch={() => {
                    setSearch(shakeError);
                    setShakeError(null);
                  }}
                />
              )}
            </Paper>

            {/* 3. Category Chips / Filter Pills Row (single horizontal scroll ribbon across all tiers) */}
            <Box style={{ position: 'relative', width: '100%' }}>
              <ScrollArea
                viewportRef={chipsViewportRef}
                scrollbars="x"
                type="never"
                offsetScrollbars={false}
                styles={{
                  viewport: {
                    paddingTop: 2,
                    paddingBottom: 2,
                  },
                }}
              >
                {loadingCategories ? (
                  <Group gap={6} wrap="nowrap" py={2}>
                    <Skeleton height={28} width={60} radius="var(--mantine-radius-default)" />
                    <Skeleton height={28} width={90} radius="var(--mantine-radius-default)" />
                    <Skeleton height={28} width={80} radius="var(--mantine-radius-default)" />
                    <Skeleton height={28} width={100} radius="var(--mantine-radius-default)" />
                  </Group>
                ) : (
                  <Group gap={6} wrap="nowrap" py={2}>
                    <Button
                      size="xs"
                      variant={selectedCategory === 'all' ? 'filled' : 'light'}
                      color="brand"
                      leftSection={<IconLayoutGrid size={15} />}
                      onClick={() => setSelectedCategory('all')}
                      radius="var(--mantine-radius-default)"
                      style={{ flexShrink: 0 }}
                    >
                      {t('All')}
                    </Button>
                    {catalogCategoryFilters.map(({ key, label, Icon, color }) => (
                      <Button
                        key={key}
                        size="xs"
                        variant={selectedCategory === key ? 'filled' : 'light'}
                        color={color}
                        leftSection={<Icon size={15} />}
                        onClick={() => setSelectedCategory(key)}
                        radius="var(--mantine-radius-default)"
                        style={{ flexShrink: 0 }}
                      >
                        {label}
                      </Button>
                    ))}
                    <Button
                      size="xs"
                      variant={showInStockOnly ? 'filled' : 'outline'}
                      color={showInStockOnly ? 'ok' : 'idle'}
                      onClick={() => setShowInStockOnly(!showInStockOnly)}
                      radius="var(--mantine-radius-default)"
                      style={{ flexShrink: 0 }}
                    >
                      {t('In stock only')}
                    </Button>
                  </Group>
                )}
              </ScrollArea>

              {/* Edge fades hint there's more to scroll to — contained to this row's own box so they
          never bleed into the scan bar above or the product grid below. */}
              <Box
                aria-hidden
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  right: 0,
                  width: rem(24),
                  background: 'linear-gradient(to right, transparent, var(--bg-app))',
                  pointerEvents: 'none',
                  opacity: chipScrollState.canScrollRight ? 1 : 0,
                  transition: 'opacity 0.15s ease',
                }}
              />
              <Box
                aria-hidden
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: rem(24),
                  background: 'linear-gradient(to left, transparent, var(--bg-app))',
                  pointerEvents: 'none',
                  opacity: chipScrollState.canScrollLeft ? 1 : 0,
                  transition: 'opacity 0.15s ease',
                }}
              />
            </Box>

            {/* 3. Product Grid — virtualized by row so a large catalog only ever holds a bounded number of
          cards in the DOM, regardless of how many products match the current filter/search. */}
            <ScrollArea
              viewportRef={catalogViewportRef}
              style={{ flex: 1 }}
              offsetScrollbars
              styles={{ viewport: { padding: 0 } }}
            >
              {loadingProducts ? (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${columnsPerRow}, 1fr)`,
                    gap: rem(ROW_GAP),
                    paddingTop: rem(4),
                    paddingBottom: rem(4),
                    paddingLeft: rem(4),
                    paddingRight: rem(4),
                  }}
                >
                  {Array.from({ length: columnsPerRow * 3 }, (_, i) => (
                    <Card
                      key={`catalog-skel-${i}`}
                      p="xs"
                      withBorder
                      radius="var(--mantine-radius-default)"
                      style={{ height: rem(CARD_HEIGHT) }}
                    >
                      <Stack justify="space-between" h="100%" gap={4}>
                        <Skeleton height={18} width={110} />
                        <Skeleton height={32} width="90%" />
                        <Group justify="space-between" align="flex-end">
                          <Skeleton height={20} width={60} />
                          <Skeleton height={18} width={50} />
                        </Group>
                      </Stack>
                    </Card>
                  ))}
                </div>
              ) : (
                <div
                  style={{
                    height: rowVirtualizer.getTotalSize() + 8,
                    position: 'relative',
                    paddingLeft: rem(4),
                    paddingRight: rem(4),
                  }}
                >
                  {rowVirtualizer.getVirtualItems().map((virtualRow) => (
                    <div
                      key={virtualRow.key}
                      style={{
                        position: 'absolute',
                        top: rem(4),
                        left: rem(4),
                        right: rem(4),
                        transform: `translateY(${virtualRow.start}px)`,
                        display: 'grid',
                        gridTemplateColumns: `repeat(${columnsPerRow}, 1fr)`,
                        gap: rem(ROW_GAP),
                        paddingBottom: rem(ROW_GAP),
                      }}
                    >
                      {rows[virtualRow.index].map((p, colIndex) => {
                        const index = virtualRow.index * columnsPerRow + colIndex;
                        const remainingStock =
                          p.stockQuantity - (reservedQuantityByProductId.get(p.id) ?? 0);
                        const isZeroStock = !p.isService && remainingStock <= 0;
                        const isLowStock =
                          !p.isService &&
                          remainingStock > 0 &&
                          isAtOrBelowAlert(remainingStock, p.minStockThreshold);
                        const isSelected = selectedIndex !== null && index === selectedIndex;
                        const priceRange = sellingPriceRange(p);
                        // Same test the adder uses to open the price picker.
                        const priceCount = availableTiers(
                          p.priceTiers,
                          reservedQuantityByProductPrice.get(p.id) ?? new Map()
                        ).length;
                        const hasPriceChoice = priceCount > 1;
                        const costRange = isAdmin && !p.isService ? shopCostRange(p) : null;
                        const {
                          Icon: CatIcon,
                          color: catColor,
                          label: catLabel,
                        } = getCategoryIconInfo({
                          category: getCategory(p.categoryKey),
                          categoryLabel: p.category,
                          iconMap,
                        });

                        const priceNode = (
                          <Text
                            size="sm"
                            fw={800}
                            c="brand"
                            style={{
                              fontSize: rem(13),
                              fontFamily: 'monospace',
                              lineHeight: 1.25,
                              wordBreak: 'break-word',
                            }}
                          >
                            {priceRange === null ? (
                              t('No price yet')
                            ) : priceRange.min === priceRange.max ? (
                              formatMoney(priceRange.min)
                            ) : (
                              <span>
                                <span style={{ whiteSpace: 'nowrap' }}>
                                  {formatMoney(priceRange.min)}
                                </span>
                                {' – '}
                                <span style={{ whiteSpace: 'nowrap' }}>
                                  {formatMoney(priceRange.max)}
                                </span>
                              </span>
                            )}
                          </Text>
                        );
                        const costNode =
                          isAdmin && costRange !== null ? (
                            <Text
                              size="10px"
                              c="dimmed"
                              style={{
                                fontFamily: 'monospace',
                                lineHeight: 1.2,
                              }}
                            >
                              {t('Cost')}{' '}
                              {costRange.min === costRange.max ? (
                                <span style={{ whiteSpace: 'nowrap' }}>
                                  {formatMoney(costRange.min)}
                                </span>
                              ) : (
                                <span>
                                  <span style={{ whiteSpace: 'nowrap' }}>
                                    {formatMoney(costRange.min)}
                                  </span>
                                  {' – '}
                                  <span style={{ whiteSpace: 'nowrap' }}>
                                    {formatMoney(costRange.max)}
                                  </span>
                                </span>
                              )}
                            </Text>
                          ) : null;
                        const stockBadge = p.isService ? (
                          <Badge size="xs" color="brand" variant="light">
                            {t('Service')}
                          </Badge>
                        ) : isZeroStock ? (
                          <Badge size="xs" color="idle" variant="filled">
                            {t('Out of stock')}
                          </Badge>
                        ) : isLowStock ? (
                          <Badge size="xs" color="warn" variant="filled">
                            {remainingStock} {t('Left')}
                          </Badge>
                        ) : (
                          <Badge size="xs" color="idle" variant="light">
                            {remainingStock} {t('Left')}
                          </Badge>
                        );

                        return (
                          <Card
                            key={p.id}
                            p="xs"
                            withBorder
                            className={`product-catalog-card${hasPriceChoice ? ' product-catalog-card--multi-price' : ''}`}
                            radius="var(--mantine-radius-default)"
                            style={{
                              height: rem(CARD_HEIGHT),
                              opacity: isZeroStock ? 0.75 : 1,
                              cursor: 'pointer',
                              borderColor: isSelected
                                ? 'var(--mantine-color-brand-mark)'
                                : undefined,
                              boxShadow: isSelected
                                ? '0 0 0 2px var(--mantine-color-brand-border)'
                                : undefined,
                            }}
                            onClick={() => adder.addProduct(p)}
                          >
                            <Stack justify="space-between" h="100%" gap={4}>
                              {/* Top Row: Category Badge with Icon. It gets the whole line (SKU sits under the
                                  name) and wraps instead of clipping, so the full name stays readable. */}
                              <Box>
                                <Badge
                                  size="xs"
                                  color={catColor}
                                  variant="light"
                                  leftSection={<CatIcon size={13} />}
                                  title={catLabel}
                                  style={{
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    fontSize: rem(10),
                                    paddingLeft: rem(6),
                                    paddingRight: rem(8),
                                    maxWidth: '100%',
                                    height: 'auto',
                                    minHeight: rem(16),
                                  }}
                                  styles={{
                                    label: {
                                      whiteSpace: 'normal',
                                      display: '-webkit-box',
                                      WebkitLineClamp: 2,
                                      WebkitBoxOrient: 'vertical',
                                      lineHeight: 1.3,
                                    },
                                  }}
                                >
                                  {catLabel}
                                </Badge>
                              </Box>

                              {/* Middle Row: Full width Product Name */}
                              <Box style={{ flex: 1, display: 'flex', alignItems: 'flex-start' }}>
                                <div style={{ minWidth: 0 }}>
                                  <Text
                                    size="xs"
                                    fw={700}
                                    lineClamp={2}
                                    style={{ lineHeight: 1.3, fontSize: rem(12) }}
                                  >
                                    <SearchHighlight text={p.name} terms={searchTerms} />
                                  </Text>
                                  <Text
                                    size="10px"
                                    c="dimmed"
                                    lineClamp={1}
                                    style={{ fontFamily: 'monospace' }}
                                  >
                                    <SearchHighlight text={p.sku} terms={searchTerms} />
                                    {p.barcode &&
                                      getMatchRanges(p.barcode, searchTerms).length > 0 && (
                                        <>
                                          {' · '}
                                          <SearchHighlight text={p.barcode} terms={searchTerms} />
                                        </>
                                      )}
                                  </Text>
                                </div>
                              </Box>

                              {/* Bottom Row: Price & Stock Badge */}
                              {hasPriceChoice ? (
                                <Stack gap={0}>
                                  {priceNode}
                                  {costNode}
                                  <Group
                                    justify="space-between"
                                    align="center"
                                    wrap="nowrap"
                                    mt={4}
                                  >
                                    <Badge
                                      size="xs"
                                      color="warn"
                                      variant="filled"
                                      leftSection={<IconStack2 size={11} />}
                                      title={t(
                                        'This item came in at different prices. Pick the one you are selling.'
                                      )}
                                      style={{
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        fontSize: rem(10),
                                        flexShrink: 0,
                                      }}
                                    >
                                      {priceCount} {t('prices')}
                                    </Badge>
                                    {stockBadge}
                                  </Group>
                                </Stack>
                              ) : (
                                <Group
                                  justify="space-between"
                                  align="flex-end"
                                  wrap="nowrap"
                                  gap={4}
                                >
                                  <Stack gap={0} style={{ minWidth: 0, flex: 1 }}>
                                    {priceNode}
                                    {costNode}
                                  </Stack>
                                  <Box style={{ flexShrink: 0 }}>{stockBadge}</Box>
                                </Group>
                              )}
                            </Stack>
                          </Card>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </>
        )}

        {mode === 'jobs' && <BillableJobList autoFocusSearch={!isMobile} />}
      </Stack>

      {adder.modals}
    </>
  );
});
