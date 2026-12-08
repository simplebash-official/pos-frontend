import { t } from '@/shared/i18n/t';
import { memo, useMemo } from 'react';
import { Paper, Table } from '@mantine/core';
import type { SearchTerm } from '@/shared/lib/search';
import { useSeesCost } from '@/shared/hooks/usePermissions';
import type { Product } from '../types';
import { ProductRow, ProductTableHead } from './ProductRow';
import { selectAllState, toggleAll, toggleOne } from '../lib/selection';

interface ProductListTableProps {
  products: readonly Product[];
  selectedProductIds: string[];
  onSelectionChange: (ids: string[]) => void;
  onOpenProduct: (product: Product) => void;
  searchTerms: readonly SearchTerm[];
}

/**
 * Every matching product in one table, in the chosen order, whatever its category. Memoized
 * for the same reason as `ProductCatalogTree`: typing in the search box must not re-render it.
 */
export const ProductListTable = memo(
  ({
    products,
    selectedProductIds,
    onSelectionChange,
    onOpenProduct,
    searchTerms,
  }: ProductListTableProps) => {
    const selectedIds = useMemo(() => new Set(selectedProductIds), [selectedProductIds]);
    const ids = useMemo(() => products.map((product) => product.id), [products]);
    const seesCost = useSeesCost();

    return (
      <Paper withBorder p={0} bg="var(--bg-card)" style={{ overflowX: 'auto' }}>
        <Table verticalSpacing="xs" horizontalSpacing="sm" highlightOnHover striped>
          <ProductTableHead
            seesCost={seesCost}
            showCategory
            selectAll={{
              ...selectAllState(selectedIds, ids),
              onChange: () => onSelectionChange(toggleAll(selectedProductIds, ids)),
              ariaLabel: t('Select every item in the list'),
            }}
          />
          <Table.Tbody>
            {products.map((product) => (
              <ProductRow
                key={product.id}
                product={product}
                selected={selectedIds.has(product.id)}
                onToggleSelected={(chosen) =>
                  onSelectionChange(toggleOne(selectedProductIds, chosen.id))
                }
                onOpen={onOpenProduct}
                searchTerms={searchTerms}
                seesCost={seesCost}
                showCategory
              />
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
    );
  }
);

ProductListTable.displayName = 'ProductListTable';
