import { t } from '@/shared/i18n/t';
import { ActionIcon, Badge, Checkbox, Table, Text, Tooltip, rem } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import type { SearchTerm } from '@/shared/lib/search';
import { formatDateTime } from '@/shared/lib/date';
import type { Product } from '../types';
import { priceText, shopCostText } from '../lib/priceTiers';
import { stockStatus } from '../lib/stockStatus';
import type { SelectAllBox } from '../lib/selection';

interface ProductTableHeadProps {
  seesCost: boolean;
  /** The flat list mixes categories, so it names each row's; the tree groups by it instead. */
  showCategory: boolean;
  selectAll: SelectAllBox;
}

/** The header row shared by the category tree's tables and the flat list. */
export const ProductTableHead = ({ seesCost, showCategory, selectAll }: ProductTableHeadProps) => (
  <Table.Thead>
    <Table.Tr>
      <Table.Th style={{ width: rem(40), textAlign: 'center' }}>
        <Checkbox
          size="xs"
          aria-label={selectAll.ariaLabel}
          checked={selectAll.checked}
          indeterminate={selectAll.indeterminate}
          onChange={selectAll.onChange}
        />
      </Table.Th>
      <Table.Th style={{ width: rem(160) }}>{t('SKU')}</Table.Th>
      <Table.Th>{t('Product / Material Name')}</Table.Th>
      {showCategory && <Table.Th style={{ width: rem(220) }}>{t('Category')}</Table.Th>}
      {seesCost && <Table.Th style={{ width: rem(130) }}>{t('Cost Price')}</Table.Th>}
      <Table.Th style={{ width: rem(130) }}>{t('Selling Price')}</Table.Th>
      <Table.Th style={{ textAlign: 'center', width: rem(150) }}>{t('Stock Level')}</Table.Th>
      <Table.Th style={{ width: rem(170) }}>{t('Updated At')}</Table.Th>
      <Table.Th style={{ width: rem(40), textAlign: 'right' }} aria-label={t('View Details')} />
    </Table.Tr>
  </Table.Thead>
);

/** The stock cell: a service has none, a stocked item shows its count in its status colour. */
const StockBadge = ({ product }: { product: Product }) => {
  if (product.isService) {
    return (
      <Badge color="blue" variant="light" size="sm">
        {t('Service')}
      </Badge>
    );
  }
  switch (stockStatus(product.stockQuantity, product.minStockThreshold)) {
    case 'out':
      return (
        <Badge color="red" variant="light" size="sm">
          {t('Out of stock')}
        </Badge>
      );
    case 'low':
      return (
        <Badge color="orange" variant="light" size="sm">
          {product.stockQuantity} {t('units')} · {t('Low')}
        </Badge>
      );
    case 'ok':
      return (
        <Badge color="green" variant="light" size="sm">
          {product.stockQuantity} {t('units')}
        </Badge>
      );
  }
};

interface ProductRowProps {
  product: Product;
  selected: boolean;
  onToggleSelected: (product: Product) => void;
  onOpen: (product: Product) => void;
  searchTerms: readonly SearchTerm[];
  seesCost: boolean;
  showCategory: boolean;
}

/** One product in a table; clicking it opens the item's details. */
export const ProductRow = ({
  product,
  selected,
  onToggleSelected,
  onOpen,
  searchTerms,
  seesCost,
  showCategory,
}: ProductRowProps) => (
  <Table.Tr
    className="data-table-row"
    bg={selected ? 'var(--mantine-color-blue-light)' : undefined}
    onClick={() => onOpen(product)}
    style={{ cursor: 'pointer' }}
  >
    <Table.Td style={{ textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
      <Checkbox
        size="xs"
        aria-label={`${t('Select')} ${product.name}`}
        checked={selected}
        onChange={() => onToggleSelected(product)}
      />
    </Table.Td>
    <Table.Td>
      {product.sku ? (
        <Text size="xs" fw={700} c="blue">
          <SearchHighlight text={product.sku} terms={searchTerms} />
        </Text>
      ) : (
        // Created on this device; the server assigns the SKU when it syncs.
        <Tooltip label={t('Waiting to sync — the SKU is assigned by the server')}>
          <Badge size="xs" color="orange" variant="light">
            {t('Pending')}
          </Badge>
        </Tooltip>
      )}
    </Table.Td>
    <Table.Td>
      <Text size="sm" fw={600}>
        <SearchHighlight text={product.name} terms={searchTerms} />
      </Text>
      {product.barcode && (
        <Text size="10px" c="dimmed" ff="monospace">
          <SearchHighlight text={product.barcode} terms={searchTerms} />
        </Text>
      )}
    </Table.Td>
    {showCategory && (
      <Table.Td>
        <Text size="xs" c="dimmed">
          {product.category} › {product.subcategory}
        </Text>
      </Table.Td>
    )}
    {seesCost && (
      <Table.Td>
        <Text size="sm" c="dimmed">
          {product.isService ? '—' : shopCostText(product)}
        </Text>
      </Table.Td>
    )}
    <Table.Td>
      <Text size="sm" fw={700}>
        {priceText(product)}
      </Text>
    </Table.Td>
    <Table.Td style={{ textAlign: 'center' }}>
      <StockBadge product={product} />
    </Table.Td>
    <Table.Td>
      <Text size="xs" c="dimmed">
        {product.updatedAt === undefined ? '—' : formatDateTime(product.updatedAt)}
      </Text>
    </Table.Td>
    <Table.Td style={{ width: rem(40), textAlign: 'right', verticalAlign: 'middle' }}>
      <ActionIcon
        variant="subtle"
        color="gray"
        size="sm"
        aria-label={t('View product details')}
        className="data-table-row-chevron"
        tabIndex={-1}
        style={{ opacity: 0.45, marginInlineStart: 'auto' }}
      >
        <IconChevronRight size={16} />
      </ActionIcon>
    </Table.Td>
  </Table.Tr>
);
