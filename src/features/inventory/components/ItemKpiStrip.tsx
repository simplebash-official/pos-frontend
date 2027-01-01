import { t } from '@/shared/i18n/t';
import { IconBoxSeam, IconCoin, IconReceipt2, IconTrendingUp } from '@tabler/icons-react';
import { useIsAdmin } from '@/shared/hooks/usePermissions';
import { Figure, KpiStrip, KpiTile, RangeFigure } from '@/shared/components/drawer';
import { shopCostRange, shopLastDelivery, profitRange, sellingPriceRange } from '../lib/priceTiers';
import { stockStatus } from '../lib/stockStatus';
import type { Product } from '../types';

const STATUS_COLOR = { out: 'error', low: 'warn', ok: 'ok' } as const;

const single = (cents: number) => ({ min: cents, max: cents });

/**
 * The four numbers that matter at a glance: stock, selling price, and for an Admin cost and profit.
 * Out of stock, the money figures are those of the last delivery and say so.
 */
export const ItemKpiStrip = ({ product }: { product: Product }) => {
  const isAdmin = useIsAdmin();
  const status = stockStatus(product.stockQuantity, product.minStockThreshold);

  // A service has one price and nothing else to count: no stock, cost or profit.
  if (product.isService) {
    return (
      <KpiStrip>
        <KpiTile
          icon={<IconCoin size={16} />}
          color="brand"
          label={t('Selling')}
          info={t('What the customer pays for this service.')}
        >
          <RangeFigure range={sellingPriceRange(product)} color="brand" />
        </KpiTile>
      </KpiStrip>
    );
  }

  const isLastPrice = product.lastDelivery !== null;
  const last = isAdmin ? shopLastDelivery(product) : null;
  const lastInfo = t('Nothing is in stock now, so this is from the last delivery.');

  return (
    <KpiStrip>
      <KpiTile
        icon={<IconBoxSeam size={16} />}
        color={STATUS_COLOR[status]}
        label={t('Stock')}
        info={t(
          'How many are in the shop now. It turns orange when stock is low and red when there is none.'
        )}
      >
        <Figure value={`${product.stockQuantity} ${t('units')}`} color={STATUS_COLOR[status]} />
      </KpiTile>
      <KpiTile
        icon={<IconCoin size={16} />}
        color="brand"
        label={isLastPrice ? t('Last selling price') : t('Selling')}
        info={isLastPrice ? lastInfo : t('What the customer pays for one.')}
      >
        <RangeFigure range={sellingPriceRange(product)} color="brand" />
      </KpiTile>
      {isAdmin && (
        <KpiTile
          icon={<IconReceipt2 size={16} />}
          color="idle"
          label={last === null ? t('Cost') : t('Last cost')}
          info={last === null ? t('What the shop paid for one.') : lastInfo}
        >
          <RangeFigure
            range={last === null ? shopCostRange(product) : single(last.unitCostCents)}
            color="idle"
          />
        </KpiTile>
      )}
      {isAdmin && (
        <KpiTile
          icon={<IconTrendingUp size={16} />}
          color="ok"
          label={last === null ? t('Profit per unit') : t('Last profit per unit')}
          info={
            last === null
              ? t('What the shop earns on one: the selling price less the cost.')
              : lastInfo
          }
        >
          <RangeFigure
            range={
              last === null
                ? profitRange(product)
                : single(last.sellingPriceCents - last.unitCostCents)
            }
            color="ok"
          />
        </KpiTile>
      )}
    </KpiStrip>
  );
};
