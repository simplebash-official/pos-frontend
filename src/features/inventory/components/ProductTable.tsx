import { t } from '@/shared/i18n/t';
import { useState, useMemo, useCallback, useEffect, useRef, lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/shared/components/PageHeader';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { EmptyState } from '@/shared/components/EmptyState';
import { BackToTop } from '@/shared/components/BackToTop';
import { useEntitySearch } from '@/shared/hooks/useEntitySearch';
import { PRODUCT_SEARCH_FIELDS } from '@/shared/lib/searchFields';
import { queryKeys } from '@/api/queryKeys';
import { Button, Badge, Group, Paper, Stack, Skeleton, rem } from '@mantine/core';
import {
  IconPlus,
  IconRefresh,
  IconTrash,
  IconCategory,
  IconFileSpreadsheet,
  IconTags,
  IconFilterOff,
  IconPackage,
} from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { notify } from '@/shared/notify';
import { Product, CreateProductInput, UpdateProductInput } from '../types';
import {
  useAllProducts,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProducts,
} from '../hooks/useProducts';
import { useCategories, useCategoryIcons, useCategoryLookup } from '../hooks/useCategories';
import { PERMISSIONS } from '@/constants/permissions';
import { ItemDetailDrawer } from './ItemDetailDrawer';
import { useHasPermission, useIsAdmin } from '@/shared/hooks/usePermissions';
import type { DataImportModalProps } from '@/features/imports';
import { inventoryImportConfig } from '../config/inventoryImportConfig';
import { ProductCatalogTree, type ProductHierarchy } from './ProductCatalogTree';
import { ProductListTable } from './ProductListTable';
import { InventoryToolbar, type ViewChange } from './InventoryToolbar';
import { InventorySectionTabs } from './InventorySectionTabs';
import {
  activeFilterChips,
  clearedFilters,
  inventoryViewParams,
  isFiltering,
  matchesStatus,
  matchesView,
  parseInventoryView,
  sortProducts,
  statusCounts,
  type CategoryNames,
} from '../lib/inventoryView';
import { newRow, offerLabelPrint, type LabelRow } from '@/features/labels';

const ProductFormModal = lazy(() =>
  import('./ProductFormModal').then((m) => ({ default: m.ProductFormModal }))
);
const CategoryManagerModal = lazy(() =>
  import('./CategoryManagerModal').then((m) => ({ default: m.CategoryManagerModal }))
);
const DataImportModal = lazy<React.ComponentType<DataImportModalProps>>(() =>
  import('@/features/imports').then((m) => ({ default: m.DataImportModal }))
);
const LabelPrintModal = lazy(() =>
  import('@/features/labels').then((m) => ({ default: m.LabelPrintModal }))
);

/**
 * Above this many matches, a search opens the category groups but leaves their
 * rows folded. See the auto-expand latch below.
 */
const AUTO_EXPAND_ROW_LIMIT = 300;

/** The address follows the search box once typing pauses. */
const SEARCH_DELAY_MS = 300;

export const ProductTable = () => {
  const queryClient = useQueryClient();
  const isAdmin = useIsAdmin();
  const canWriteInventory = useHasPermission(PERMISSIONS.INVENTORY_WRITE);
  const canImport = isAdmin || canWriteInventory;

  const { data: products, isLoading, isFetching } = useAllProducts();
  const { data: categories, isSuccess: categoriesLoaded } = useCategories();
  const { getCategory } = useCategoryLookup();
  const iconMap = useCategoryIcons();

  const [params, setParams] = useSearchParams();
  const { view, invalid } = useMemo(() => parseInventoryView(params), [params]);
  // The router applies an address change in a transition, so a second change made before the
  // page re-renders (Low, then List) would build on the old view and undo the first. Each change
  // builds on the last address written instead; the effect follows Back, Forward and the drops.
  const latestParams = useRef(params);
  useEffect(() => {
    latestParams.current = params;
  }, [params]);
  const change: ViewChange = useCallback(
    (patch, history) => {
      const next = inventoryViewParams({
        ...parseInventoryView(latestParams.current).view,
        ...patch,
      });
      latestParams.current = next;
      setParams(next, { replace: history === 'replace' });
    },
    [setParams]
  );

  // The search box types freely and filters at once; the address follows once typing pauses.
  const [searchText, setSearchText] = useState(view.search);
  useEffect(() => {
    if (searchText === view.search) return undefined;
    const timer = window.setTimeout(
      () => change({ search: searchText }, 'replace'),
      SEARCH_DELAY_MS
    );
    return () => window.clearTimeout(timer);
  }, [searchText, view.search, change]);
  useEffect(() => {
    // The address changed from outside (Clear all, the back button): the box follows it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSearchText(view.search);
  }, [view.search]);

  // Parameters that cannot be read are dropped, never guessed at.
  useEffect(() => {
    if (invalid.length === 0) return;
    const next = new URLSearchParams(params);
    for (const name of invalid) next.delete(name);
    setParams(next, { replace: true });
  }, [invalid, params, setParams]);

  // Category keys the shop no longer has (a deleted category, an old link) are dropped too.
  const knownKeys = useMemo(
    () =>
      categoriesLoaded
        ? {
            categories: new Map(categories.map((category) => [category.key, category.name])),
            subcategories: new Map(
              categories.flatMap((category) =>
                category.subcategories.map((sub) => [sub.key, sub.name] as const)
              )
            ),
          }
        : null,
    [categories, categoriesLoaded]
  );
  const keysSettled =
    knownKeys !== null &&
    view.categoryKeys.every((key) => knownKeys.categories.has(key)) &&
    view.subcategoryKeys.every((key) => knownKeys.subcategories.has(key));
  useEffect(() => {
    if (knownKeys === null || keysSettled) return;
    change(
      {
        categoryKeys: view.categoryKeys.filter((key) => knownKeys.categories.has(key)),
        subcategoryKeys: view.subcategoryKeys.filter((key) => knownKeys.subcategories.has(key)),
      },
      'replace'
    );
  }, [knownKeys, keysSettled, view.categoryKeys, view.subcategoryKeys, change]);

  const chips = useMemo(() => {
    if (knownKeys === null || !keysSettled) return [];
    const nameIn = (names: Map<string, string>) => (key: string) => {
      const name = names.get(key);
      if (name === undefined) throw new Error(`No category name for ${key}`);
      return name;
    };
    const names: CategoryNames = {
      category: nameIn(knownKeys.categories),
      subcategory: nameIn(knownKeys.subcategories),
    };
    return activeFilterChips(view, names);
  }, [view, knownKeys, keysSettled]);

  // "Added in the last N days" counts back from when the page was opened.
  const [openedAtMs] = useState(() => Date.now());
  const inView = useMemo(
    () => products.filter((product) => matchesView(product, view, openedAtMs)),
    [products, view, openedAtMs]
  );
  const counts = useMemo(() => statusCounts(inView), [inView]);
  const inStatus = useMemo(
    () => inView.filter((product) => matchesStatus(product, view.status)),
    [inView, view.status]
  );
  const { results: searched, terms: searchTerms } = useEntitySearch(
    inStatus,
    PRODUCT_SEARCH_FIELDS,
    searchText,
    null
  );
  // A search lists the best matches first; otherwise the chosen order applies.
  const visibleProducts = useMemo(
    () => (searchText.trim() === '' ? sortProducts(searched, view.sort) : searched),
    [searched, searchText, view.sort]
  );

  const [importModalOpen, setImportModalOpen] = useState(false);

  // Multi-selection state & delete modal
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const deleteBatchMutation = useDeleteProducts();
  const handleConfirmBatchDelete = () => {
    deleteBatchMutation.mutate(
      { productKeys: selectedProductIds },
      {
        onSuccess: () => {
          notify.error({
            title: 'Products Deleted',
            message: 'Selected inventory items removed successfully',
          });
          setSelectedProductIds([]);
          setConfirmDeleteOpen(false);
        },
      }
    );
  };

  // Selected item for Right-Side Drawer
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // The items whose labels are being printed (null while the window is closed).
  const [labelRows, setLabelRows] = useState<LabelRow[] | null>(null);
  const printLabelsFor = (products: Product[]) =>
    setLabelRows(products.map((product) => newRow(product, 1)));
  const handlePrintSelectedLabels = () => {
    const selected = new Set(selectedProductIds);
    printLabelsFor(products.filter((product) => selected.has(product.id)));
  };

  // Product create/edit form modal
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);

  const createProductMutation = useCreateProduct();
  const updateProductMutation = useUpdateProduct();

  const handleOpenAddProduct = () => {
    setProductToEdit(null);
    setProductFormOpen(true);
  };

  const handleOpenEditProduct = (product: Product) => {
    setProductToEdit(product);
    setProductFormOpen(true);
  };

  const handleProductFormSubmit = async (values: CreateProductInput | UpdateProductInput) => {
    if (productToEdit) {
      const updated = await updateProductMutation.mutateAsync({
        productKey: productToEdit.id,
        updates: values as UpdateProductInput,
      });
      setSelectedProduct(updated);
      notify.success({
        title: 'Product Updated',
        message: `Saved changes to ${updated.name}`,
      });
    } else {
      const input = values as CreateProductInput;
      const created = await createProductMutation.mutateAsync(input);
      notify.success({
        title: 'Product Created',
        message: `${created.name} added to the catalog`,
      });
      if (created.stockQuantity > 0) {
        offerLabelPrint({
          productKey: created.key,
          copies: null,
          priceCents: null,
          serialNumbers: null,
        });
      }
    }
  };

  // Subcategory expanded state map (key format: `${categoryKey}::${subcategoryKey}`)
  const [expandedSubcategories, setExpandedSubcategories] = useState<Record<string, boolean>>({});

  // Stable identity: it is a prop of the memoized ProductCatalogTree, and a new
  // function each render would defeat the memo on every keystroke.
  const toggleSubcategory = useCallback((subKey: string) => {
    setExpandedSubcategories((prev) => ({
      ...prev,
      [subKey]: !prev[subKey],
    }));
  }, []);

  // Group products hierarchically: categoryKey -> subcategoryKey -> Product[]
  const hierarchy = useMemo(() => {
    const map: ProductHierarchy = new Map();

    visibleProducts.forEach((prod) => {
      const cat = prod.categoryKey;
      const sub = prod.subcategoryKey;

      if (!map.has(cat)) {
        map.set(cat, new Map());
      }
      const catMap = map.get(cat)!;
      if (!catMap.has(sub)) {
        catMap.set(sub, []);
      }
      catMap.get(sub)!.push(prod);
    });

    return map;
  }, [visibleProducts]);

  const categoryKeys = useMemo(() => Array.from(hierarchy.keys()), [hierarchy]);
  const [expandedCategories, setExpandedCategories] = useState<string[]>([]);

  // Open every matching group while a filter is active, and close everything
  // again when it clears.
  const isFilterActive = isFiltering({ ...view, search: searchText });
  const [prevHierarchy, setPrevHierarchy] = useState<ProductHierarchy | null>(null);
  const [prevFilterActive, setPrevFilterActive] = useState(false);

  if (prevHierarchy !== hierarchy || prevFilterActive !== isFilterActive) {
    const wasFilterActive = prevFilterActive;
    setPrevHierarchy(hierarchy);
    setPrevFilterActive(isFilterActive);

    if (isFilterActive) {
      setExpandedCategories(Array.from(hierarchy.keys()));

      // Opening a subcategory mounts every row in it. On a broad query that is
      // thousands of rows in a single commit — the slowest thing this screen
      // does, and a wall of results is no use anyway. Past the limit the
      // groups still open, so the user sees where their matches are and can
      // narrow down, but the rows stay folded.
      const allSubKeys: Record<string, boolean> = {};
      if (visibleProducts.length <= AUTO_EXPAND_ROW_LIMIT) {
        hierarchy.forEach((subMap, cat) => {
          subMap.forEach((_, sub) => {
            allSubKeys[`${cat}::${sub}`] = true;
          });
        });
      }
      setExpandedSubcategories(allSubKeys);
    } else if (wasFilterActive) {
      setExpandedCategories([]);
      setExpandedSubcategories({});
    }
  }

  const allCategoriesCount = categoryKeys.length;
  const isAllCategoriesExpanded =
    allCategoriesCount > 0 && expandedCategories.length === allCategoriesCount;

  const handleToggleExpandAll = () => {
    if (isAllCategoriesExpanded) {
      setExpandedCategories([]);
      setExpandedSubcategories({});
    } else {
      setExpandedCategories(categoryKeys);
      const allSubKeys: Record<string, boolean> = {};
      hierarchy.forEach((subMap, cat) => {
        subMap.forEach((_, sub) => {
          allSubKeys[`${cat}::${sub}`] = true;
        });
      });
      setExpandedSubcategories(allSubKeys);
    }
  };

  return (
    <Stack gap="lg">
      <PageHeader
        title={t('Items & Stock')}
        description={t('Catalog across every stocked category and subcategory')}
        action={
          <Group gap="sm">
            <Button
              size="xs"
              variant="light"
              leftSection={<IconRefresh size={14} />}
              loading={isFetching}
              onClick={() =>
                void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all })
              }
            >
              {t('Refresh List')}
            </Button>
            {isAdmin && (
              <Button
                variant="light"
                color="idle"
                leftSection={<IconCategory size={16} />}
                onClick={() => setCategoryManagerOpen(true)}
              >
                {t('Manage Categories')}
              </Button>
            )}
            {canImport && (
              <Button
                variant="light"
                color="brand"
                leftSection={<IconFileSpreadsheet size={16} />}
                onClick={() => setImportModalOpen(true)}
              >
                {t('Import Products')}
              </Button>
            )}
            <Button
              leftSection={<IconPlus size={16} />}
              color="brand"
              onClick={handleOpenAddProduct}
            >
              {t('Add Product / Material')}
            </Button>
          </Group>
        }
      />

      <InventorySectionTabs active="items" />

      <InventoryToolbar
        view={view}
        counts={counts}
        resultCount={visibleProducts.length}
        searchText={searchText}
        onSearchText={setSearchText}
        onChange={change}
        categories={categories}
        chips={chips}
        expandAll={
          view.layout === 'tree'
            ? { expanded: isAllCategoriesExpanded, onToggle: handleToggleExpandAll }
            : null
        }
      />

      {/* Batch Action Bar when items are selected */}
      {selectedProductIds.length > 0 && (
        <Paper p="xs" px="md" bg="var(--mantine-color-brand-light)" withBorder>
          <Group justify="space-between" align="center">
            <Group gap="sm">
              <Badge color="brand" size="md" variant="filled">
                {selectedProductIds.length} {t('items selected')}
              </Badge>
              <Button
                variant="subtle"
                size="xs"
                color="idle"
                onClick={() => setSelectedProductIds([])}
              >
                {t('Deselect All')}
              </Button>
            </Group>

            <Group gap="xs">
              {canWriteInventory && (
                <Button
                  variant="default"
                  size="xs"
                  leftSection={<IconTags size={14} />}
                  onClick={handlePrintSelectedLabels}
                >
                  {t('Print Labels (')}
                  {selectedProductIds.length})
                </Button>
              )}
              <Button
                color="error"
                size="xs"
                leftSection={<IconTrash size={14} />}
                onClick={() => setConfirmDeleteOpen(true)}
              >
                {t('Delete Selected (')}
                {selectedProductIds.length})
              </Button>
            </Group>
          </Group>
        </Paper>
      )}

      {visibleProducts.length === 0 ? (
        isLoading ? (
          <Paper p="xl" withBorder>
            <Stack gap="sm">
              <Skeleton height={36} />
              <Skeleton height={24} width="85%" style={{ marginLeft: rem(16) }} />
              <Skeleton height={24} width="70%" style={{ marginLeft: rem(16) }} />
              <Skeleton height={36} mt="sm" />
              <Skeleton height={24} width="60%" style={{ marginLeft: rem(16) }} />
            </Stack>
          </Paper>
        ) : isFilterActive ? (
          <Paper withBorder>
            <EmptyState
              icon={<IconFilterOff size={28} />}
              title={t('No items match these filters')}
              description={t('Try another word, or clear the filters to see every item.')}
              actionLabel={t('Clear all filters')}
              onAction={() => change(clearedFilters(view), 'push')}
            />
          </Paper>
        ) : (
          <Paper withBorder>
            <EmptyState
              icon={<IconPackage size={28} />}
              title={t('No items yet')}
              description={t('Add your first product, or import a spreadsheet of them.')}
              actionLabel={t('Add Product / Material')}
              onAction={handleOpenAddProduct}
            />
          </Paper>
        )
      ) : view.layout === 'tree' ? (
        <ProductCatalogTree
          hierarchy={hierarchy}
          expandedCategories={expandedCategories}
          onExpandedCategoriesChange={setExpandedCategories}
          expandedSubcategories={expandedSubcategories}
          onToggleSubcategory={toggleSubcategory}
          selectedProductIds={selectedProductIds}
          onSelectionChange={setSelectedProductIds}
          onOpenProduct={setSelectedProduct}
          getCategory={getCategory}
          iconMap={iconMap}
          searchTerms={searchTerms}
        />
      ) : (
        <ProductListTable
          products={visibleProducts}
          selectedProductIds={selectedProductIds}
          onSelectionChange={setSelectedProductIds}
          onOpenProduct={setSelectedProduct}
          searchTerms={searchTerms}
        />
      )}

      <ConfirmDialog
        opened={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleConfirmBatchDelete}
        title={t('Delete Selected Products')}
        confirmLabel={`Delete ${selectedProductIds.length} Products`}
        confirmColor="error"
        loading={deleteBatchMutation.isPending}
      >
        {t('Are you sure you want to delete')} <strong>{selectedProductIds.length}</strong>{' '}
        {t('selected\n                      product(s)? This action cannot be undone.')}
      </ConfirmDialog>

      {/* Right-Side Item Details Drawer */}
      <ItemDetailDrawer
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onProductChange={setSelectedProduct}
        onEdit={handleOpenEditProduct}
        onPrintLabel={canWriteInventory ? (product) => printLabelsFor([product]) : null}
      />

      <Suspense fallback={null}>
        {productFormOpen && (
          <ProductFormModal
            opened={productFormOpen}
            onClose={() => setProductFormOpen(false)}
            onSubmit={handleProductFormSubmit}
            productToEdit={productToEdit}
            loading={createProductMutation.isPending || updateProductMutation.isPending}
          />
        )}

        {labelRows !== null && labelRows.length > 0 && (
          <LabelPrintModal opened onClose={() => setLabelRows(null)} rows={labelRows} />
        )}

        {isAdmin && categoryManagerOpen && (
          <CategoryManagerModal
            opened={categoryManagerOpen}
            onClose={() => setCategoryManagerOpen(false)}
          />
        )}

        {canImport && importModalOpen && (
          <DataImportModal
            opened={importModalOpen}
            onClose={() => setImportModalOpen(false)}
            config={inventoryImportConfig}
            onSuccess={() => {
              void queryClient.invalidateQueries({ queryKey: queryKeys.inventory.all });
            }}
          />
        )}
      </Suspense>
      <BackToTop />
    </Stack>
  );
};
