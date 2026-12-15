import { t } from '@/shared/i18n/t';
import { memo, useMemo } from 'react';
import {
  Accordion,
  ActionIcon,
  Badge,
  Box,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  ThemeIcon,
} from '@mantine/core';
import { IconChevronDown, IconChevronRight, IconPackage } from '@tabler/icons-react';
import type { SearchTerm } from '@/shared/lib/search';
import type { TablerIconMap } from '@/shared/lib/tablerIcons';
import { useSeesCost } from '@/shared/hooks/usePermissions';
import { resolveCategoryIcon } from '../constants';
import type { Category, Product } from '../types';
import { matchesStatus } from '../lib/inventoryView';
import { ProductRow, ProductTableHead } from './ProductRow';
import { selectAllState, toggleAll, toggleOne } from '../lib/selection';

/** categoryKey -> subcategoryKey -> the products in it. */
export type ProductHierarchy = Map<string, Map<string, Product[]>>;

export interface ProductCatalogTreeProps {
  hierarchy: ProductHierarchy;
  expandedCategories: string[];
  onExpandedCategoriesChange: (value: string[]) => void;
  expandedSubcategories: Record<string, boolean>;
  onToggleSubcategory: (subKey: string) => void;
  selectedProductIds: string[];
  onSelectionChange: (ids: string[]) => void;
  onOpenProduct: (product: Product) => void;
  getCategory: (key: string) => Category | undefined;
  iconMap: TablerIconMap | null;
  searchTerms: readonly SearchTerm[];
}

/** How many of these items are low and how many are out, as small coloured badges. */
const StockAlertBadges = ({ items }: { items: readonly Product[] }) => {
  const low = items.filter((item) => matchesStatus(item, 'low')).length;
  const out = items.filter((item) => matchesStatus(item, 'out')).length;
  return (
    <>
      {low > 0 && (
        <Badge color="warn" variant="light" size="sm">
          {low} {t('low')}
        </Badge>
      )}
      {out > 0 && (
        <Badge color="error" variant="light" size="sm">
          {out} {t('out of stock')}
        </Badge>
      )}
    </>
  );
};

/**
 * The inventory accordion tree, split out of `ProductTable` and memoized.
 *
 * This is a performance boundary, not a tidiness one. `search` lives in the
 * parent, so every keystroke re-renders it — and while the tree was inline JSX
 * there, that meant re-creating and reconciling an element for every category,
 * subcategory and product row on each key, however little had actually changed.
 *
 * With the tree behind `memo` and its results arriving through
 * `useDeferredValue`, typing does not touch it at all until the results settle,
 * and then it renders once. Every prop must therefore stay referentially
 * stable between keystrokes — the parent's handlers are `useCallback`ed for
 * exactly that reason.
 */
export const ProductCatalogTree = memo(
  ({
    hierarchy,
    expandedCategories,
    onExpandedCategoriesChange,
    expandedSubcategories,
    onToggleSubcategory,
    selectedProductIds,
    onSelectionChange,
    onOpenProduct,
    getCategory,
    iconMap,
    searchTerms,
  }: ProductCatalogTreeProps) => {
    // A Set, not the array: `array.includes` per row turned selection checks
    // into O(rows²), which is felt long before the catalog gets large.
    const selectedIds = useMemo(() => new Set(selectedProductIds), [selectedProductIds]);
    const seesCost = useSeesCost();
    const toggleProduct = (product: Product) =>
      onSelectionChange(toggleOne(selectedProductIds, product.id));

    return (
      <Accordion
        multiple
        value={expandedCategories}
        onChange={onExpandedCategoriesChange}
        variant="separated"
      >
        {Array.from(hierarchy.entries()).map(([categoryKey, subcategoriesMap]) => {
          const categoryItems = Array.from(subcategoriesMap.values()).flat();
          const categoryMeta = getCategory(categoryKey);
          const CatIcon = categoryMeta
            ? resolveCategoryIcon(iconMap, categoryMeta.icon)
            : IconPackage;
          const catColor = categoryMeta === undefined ? 'brand' : categoryMeta.color;

          return (
            <Accordion.Item key={categoryKey} value={categoryKey}>
              <Accordion.Control>
                <Group justify="space-between" wrap="nowrap" pr="md">
                  <Group gap="sm" wrap="nowrap">
                    <ThemeIcon color={catColor} variant="light" size="lg">
                      <CatIcon size={20} />
                    </ThemeIcon>
                    <div>
                      <Text fw={700} size="md">
                        {categoryItems[0].category}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {subcategoriesMap.size} {t('Subcategories •')} {categoryItems.length}{' '}
                        {t('Items')}
                      </Text>
                    </div>
                  </Group>
                  <Group gap="xs" wrap="nowrap">
                    <StockAlertBadges items={categoryItems} />
                  </Group>
                </Group>
              </Accordion.Control>

              <Accordion.Panel>
                <Stack gap="md" pt="xs">
                  {Array.from(subcategoriesMap.entries()).map(([subcategoryKey, items]) => {
                    const subKey = `${categoryKey}::${subcategoryKey}`;
                    const isSubExpanded = expandedSubcategories[subKey] === true;
                    const subItemIds = items.map((item) => item.id);

                    return (
                      <Paper key={subcategoryKey} withBorder p="sm" bg="var(--bg-card)">
                        {/* Subcategory Collapsible Header Bar */}
                        <Group
                          justify="space-between"
                          px="xs"
                          py="4px"
                          onClick={() => onToggleSubcategory(subKey)}
                          style={{ cursor: 'pointer', userSelect: 'none' }}
                        >
                          <Group gap="xs">
                            <ActionIcon
                              variant="subtle"
                              color="idle"
                              size="sm"
                              aria-label={t('Toggle subcategory items')}
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleSubcategory(subKey);
                              }}
                            >
                              {isSubExpanded ? (
                                <IconChevronDown size={16} />
                              ) : (
                                <IconChevronRight size={16} />
                              )}
                            </ActionIcon>

                            <Text fw={700} size="sm">
                              {items[0].subcategory}
                            </Text>

                            <Badge color="idle" variant="light" size="xs">
                              {items.length} {items.length === 1 ? t('item') : t('items')}
                            </Badge>
                          </Group>

                          <Group gap="xs">
                            <StockAlertBadges items={items} />
                          </Group>
                        </Group>

                        {/* Collapsible Subcategory Table */}
                        {isSubExpanded && (
                          <Box pt="xs" style={{ overflowX: 'auto' }}>
                            <Table
                              verticalSpacing="xs"
                              horizontalSpacing="sm"
                              highlightOnHover
                              striped
                            >
                              <ProductTableHead
                                seesCost={seesCost}
                                showCategory={false}
                                selectAll={{
                                  ...selectAllState(selectedIds, subItemIds),
                                  onChange: () =>
                                    onSelectionChange(toggleAll(selectedProductIds, subItemIds)),
                                  ariaLabel: t('Select all subcategory items'),
                                }}
                              />
                              <Table.Tbody>
                                {items.map((product) => (
                                  <ProductRow
                                    key={product.id}
                                    product={product}
                                    selected={selectedIds.has(product.id)}
                                    onToggleSelected={toggleProduct}
                                    onOpen={onOpenProduct}
                                    searchTerms={searchTerms}
                                    seesCost={seesCost}
                                    showCategory={false}
                                  />
                                ))}
                              </Table.Tbody>
                            </Table>
                          </Box>
                        )}
                      </Paper>
                    );
                  })}
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          );
        })}
      </Accordion>
    );
  }
);

ProductCatalogTree.displayName = 'ProductCatalogTree';
