import { t } from '@/shared/i18n/t';
import { IconBoxSeam, IconCoin, IconReceipt2, IconTrendingUp } from '@tabler/icons-react';
import { useIsAdmin } from '@/shared/hooks/usePermissions';
import { Figure, KpiStrip, KpiTile, RangeFigure } from '@/shared/components/drawer';
import { shopCostRange, shopLastDelivery, profitRange, sellingPriceRange } from '../lib/priceTiers';
import { stockStatus } from '../lib/stockStatus';
import type { Product } from '../types';

const STATUS_COLOR = { out: 'red', low: 'orange', ok: 'green' } as const;

const single = (cents: number) => ({ min: cents, max: cents });

/**
 * The four numbers that matter at a glance: stock, selling price, and for an Admin cost and profit.
 * Out of stock, the money figures are those of the last delivery and say so.
 */
export const ItemKpiStrip = ({ product }: { product: Product }) => {
  const isAdmin = useIsAdmin();
  const status = stockStatus(product.stockQuantity, product.minStockThreshold);
  const range = { singleHint: t('per unit'), emptyHint: t('No stock') };

  // A service has one price and nothing else to count: no stock, cost or profit.
  if (product.isService) {
    return (
      <KpiStrip>
        <KpiTile icon={<IconCoin size={16} />} color="blue" label={t('Selling')}>
          <RangeFigure range={sellingPriceRange(product)} color="blue" {...range} />
        </KpiTile>
      </KpiStrip>
    );
  }

  const last = isAdmin ? shopLastDelivery(product) : null;

  return (
    <KpiStrip>
      <KpiTile icon={<IconBoxSeam size={16} />} color={STATUS_COLOR[status]} label={t('Stock')}>
        <Figure
          value={`${product.stockQuantity} ${t('units')}`}
          hint={
            product.minStockThreshold === null
              ? t('No alert set')
              : `${t('Min Threshold:')} ${product.minStockThreshold}`
          }
          color={STATUS_COLOR[status]}
        />
      </KpiTile>
      <KpiTile icon={<IconCoin size={16} />} color="blue" label={t('Selling')}>
        <RangeFigure
          range={sellingPriceRange(product)}
          color="blue"
          {...range}
          singleHint={product.lastDelivery === null ? t('per unit') : t('Last price')}
        />
      </KpiTile>
      {isAdmin && (
        <KpiTile icon={<IconReceipt2 size={16} />} color="gray" label={t('Cost')}>
          <RangeFigure
            range={last === null ? shopCostRange(product) : single(last.unitCostCents)}
            color="gray"
            {...range}
            singleHint={last === null ? t('per unit') : t('Last cost')}
          />
        </KpiTile>
      )}
      {isAdmin && (
        <KpiTile icon={<IconTrendingUp size={16} />} color="teal" label={t('Profit per unit')}>
          <RangeFigure
            range={
              last === null
                ? profitRange(product)
                : single(last.sellingPriceCents - last.unitCostCents)
            }
            color="teal"
            {...range}
            singleHint={last === null ? t('per unit') : t('At last price')}
          />
        </KpiTile>
      )}
    </KpiStrip>
  );
};
