import { t } from '@/shared/i18n/t';
import { useMemo, useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Group,
  Kbd,
  Paper,
  Text,
  TextInput,
  ThemeIcon,
  rem,
} from '@mantine/core';
import {
  IconBarcode,
  IconListNumbers,
  IconPackages,
  IconPlus,
  IconSearch,
  IconStack2,
  IconTools,
} from '@tabler/icons-react';
import { AnimatePresence, motion } from 'framer-motion';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { useEntitySearch } from '@/shared/hooks/useEntitySearch';
import { PRODUCT_SEARCH_FIELDS } from '@/shared/lib/searchFields';
import { formatMoney } from '@/shared/lib/money';
import { HIGHLIGHT_SPRING, useMotionPresets } from '@/shared/motion';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useAllProducts } from '@/features/inventory/hooks/useProducts';
import { useCategoryIcons, useCategoryLookup } from '@/features/inventory/hooks/useCategories';
import { isAtOrBelowAlert } from '@/features/inventory/lib/stockStatus';
import { availableTiers, sellingPriceRange } from '@/features/inventory/lib/priceTiers';
import type { Product } from '@/features/inventory/types';
import { useCartItems } from '../../hooks/useCart';
import { useProductAdder } from '../../hooks/useProductAdder';
import { getCategoryIconInfo } from '../../lib/categoryIcons';
import { ScanMissNotice } from '../ScanMissNotice';

/** How many matches the drop-down lists; a scan bar is for picking, the rest is a longer search. */
const MAX_SUGGESTIONS = 8;
const LISTBOX_ID = 'counter-scan-results';
const optionId = (index: number) => `counter-scan-option-${index}`;

export interface CounterScanBarProps {
  /** ↑ / ↓ on an empty box change the newest line's quantity by one. */
  onNudgeNewestQty: (delta: 1 | -1) => void;
  onOpenJobs: () => void;
}

/**
 * The Counter layout's scan box: a scanner's Enter goes straight to exact matching (ticket, SKU,
 * barcode, serial), and typing shows a short list of matches to pick with ↑ / ↓ and Enter.
 */
export function CounterScanBar({ onNudgeNewestQty, onOpenJobs }: CounterScanBarProps) {
  // A phone has no keyboard to hint at.
  const isMobile = useIsMobile();
  const [query, setQuery] = useState('');
  // Nothing is highlighted until ↓ is pressed, so a scanner's Enter never adds a fuzzy match.
  const [highlight, setHighlight] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const [miss, setMiss] = useState<string | null>(null);
  const motionPresets = useMotionPresets();

  const { data: products } = useAllProducts();
  const { reservedQuantityByProductId, reservedQuantityByProductPrice } = useCartItems();
  const { getCategory } = useCategoryLookup();
  const iconMap = useCategoryIcons();
  const { results, terms } = useEntitySearch(products, PRODUCT_SEARCH_FIELDS, query, null);
  const hasQuery = query.trim() !== '';
  const suggestions = useMemo(
    () => (hasQuery ? results.slice(0, MAX_SUGGESTIONS) : []),
    [hasQuery, results]
  );

  const clear = () => {
    setQuery('');
    setHighlight(null);
  };

  const adder = useProductAdder({
    text: query,
    quickAddKeyActive: true,
    clear,
    restore: (text) => setQuery((current) => current || text),
    dismissMiss: () => setMiss(null),
  });

  const addSuggestion = (product: Product) => {
    adder.addProduct(product);
    clear();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (highlight !== null && suggestions[highlight] !== undefined) {
      addSuggestion(suggestions[highlight]);
      return;
    }
    const term = query.trim();
    if (!term) return;
    const matched = await adder.submitScan(query, products, results);
    if (!matched) setMiss(term);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') {
      if (e.key === 'Escape') clear();
      return;
    }
    e.preventDefault();
    if (!hasQuery) {
      onNudgeNewestQty(e.key === 'ArrowUp' ? 1 : -1);
      return;
    }
    if (suggestions.length === 0) return;
    const last = suggestions.length - 1;
    if (e.key === 'ArrowDown') {
      setHighlight((current) => (current === null ? 0 : Math.min(last, current + 1)));
    } else {
      setHighlight((current) => (current === null || current === 0 ? null : current - 1));
    }
  };

  const open = focused && hasQuery && miss === null;

  return (
    <Box className="counter-scan" style={{ position: 'relative', flexShrink: 0 }}>
      <Paper
        className="billing-card"
        p={6}
        withBorder
        style={{
          borderColor: miss ? 'var(--status-error)' : 'var(--border)',
          boxShadow: miss ? '0 0 0 2px var(--status-error-bg)' : undefined,
          animation: miss ? 'shake 0.3s ease-in-out' : undefined,
          transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
        }}
      >
        <form onSubmit={(e) => void handleSubmit(e)}>
          <Group gap={8} justify="flex-end" align="center">
            <TextInput
              data-barcode-scanner="true"
              role="combobox"
              aria-label={t('Scan or search for an item')}
              aria-expanded={open}
              aria-controls={LISTBOX_ID}
              aria-autocomplete="list"
              aria-activedescendant={open && highlight !== null ? optionId(highlight) : undefined}
              autoComplete="off"
              placeholder={
                isMobile
                  ? t('Scan or search for an item')
                  : `${t('Scan a barcode, or type a name, SKU or ticket number')} (F1)`
              }
              value={query}
              onChange={(e) => {
                setQuery(e.currentTarget.value);
                setHighlight(null);
                setMiss(null);
              }}
              onKeyDown={handleKeyDown}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              leftSection={
                <ThemeIcon variant="light" color="blue" size={34}>
                  <IconBarcode size={20} />
                </ThemeIcon>
              }
              leftSectionWidth={48}
              style={{ flex: '1 1 200px', minWidth: 0 }}
              styles={{
                input: {
                  height: rem(48),
                  fontSize: rem(16),
                  fontWeight: 600,
                  border: 'none',
                  background: 'transparent',
                  textOverflow: 'ellipsis',
                },
              }}
            />
            <Group gap={8} wrap="nowrap" className="counter-scan-actions">
              {adder.canQuickAdd && (
                <Button
                  type="button"
                  variant="default"
                  leftSection={<IconPlus size={18} />}
                  data-log-id="billing.quick-add-open"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => adder.openQuickAdd(query)}
                  style={{ flexShrink: 0, height: rem(44) }}
                >
                  {adder.canQuickAddItem ? t('New item') : t('New charge')}
                  {!isMobile && <span className="counter-kbd">&nbsp;(Alt+N)</span>}
                </Button>
              )}
              {adder.canUseBundles && (
                <Button
                  type="button"
                  variant="default"
                  leftSection={<IconPackages size={18} />}
                  data-log-id="billing.bundles-open"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={adder.openBundles}
                  style={{ flexShrink: 0, height: rem(44) }}
                >
                  {t('Bundles')}
                </Button>
              )}
              <Button
                type="button"
                variant="default"
                leftSection={<IconTools size={18} />}
                data-log-id="billing.jobs-open"
                onClick={onOpenJobs}
                style={{ flexShrink: 0, height: rem(44) }}
              >
                {t('Jobs')}
                {!isMobile && <span className="counter-kbd">&nbsp;(F4)</span>}
              </Button>
            </Group>
          </Group>
        </form>
        {miss !== null && (
          <ScanMissNotice
            term={miss}
            quickAdd={
              adder.canQuickAdd ? { asItem: adder.canQuickAddItem, open: adder.openQuickAdd } : null
            }
            onSearch={() => setMiss(null)}
          />
        )}
      </Paper>

      <AnimatePresence>
        {open && (
          <motion.div
            key="counter-scan-dropdown"
            initial={motionPresets.reduced ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={motionPresets.reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={motionPresets.transition}
            style={{
              position: 'absolute',
              top: `calc(100% + ${rem(6)})`,
              left: 0,
              right: 0,
              zIndex: 20,
            }}
          >
            <Paper withBorder shadow="lg" p={6}>
              <Box id={LISTBOX_ID} role="listbox" aria-label={t('Matching items')}>
                {suggestions.length === 0 ? (
                  <Group gap="xs" p="sm" wrap="nowrap">
                    <IconSearch size={16} color="var(--text-muted)" />
                    <Text size="sm" c="dimmed">
                      {t(
                        'No item name matches. Press Enter to look it up as a barcode, serial number or ticket.'
                      )}
                    </Text>
                  </Group>
                ) : (
                  suggestions.map((product, index) => {
                    const reserved = reservedQuantityByProductId.get(product.id) ?? 0;
                    const remaining = product.stockQuantity - reserved;
                    const priceCount = availableTiers(
                      product.priceTiers,
                      reservedQuantityByProductPrice.get(product.id) ?? new Map()
                    ).length;
                    const prices = sellingPriceRange(product);
                    const { Icon, color } = getCategoryIconInfo({
                      category: getCategory(product.categoryKey),
                      categoryLabel: product.category,
                      iconMap,
                    });
                    const isHighlighted = highlight === index;
                    const outOfStock = !product.isService && remaining <= 0;
                    return (
                      <Box
                        key={product.id}
                        data-out-of-stock={outOfStock || undefined}
                        id={optionId(index)}
                        role="option"
                        aria-selected={isHighlighted}
                        onMouseDown={(e) => e.preventDefault()}
                        onMouseEnter={() => setHighlight(index)}
                        onClick={() => addSuggestion(product)}
                        className="counter-suggestion"
                        style={{
                          position: 'relative',
                          padding: rem('8px 10px'),
                          cursor: 'pointer',
                          borderRadius: 'var(--mantine-radius-default)',
                          background: outOfStock
                            ? 'light-dark(var(--mantine-color-red-2), rgba(239, 68, 68, 0.3))'
                            : undefined,
                          borderLeft: `3px solid ${outOfStock ? 'var(--status-error)' : 'transparent'}`,
                        }}
                      >
                        {isHighlighted && (
                          <motion.div
                            layoutId="counter-scan-highlight"
                            transition={motionPresets.reduced ? { duration: 0 } : HIGHLIGHT_SPRING}
                            style={{
                              position: 'absolute',
                              inset: 0,
                              borderRadius: 'var(--mantine-radius-default)',
                              background: outOfStock
                                ? 'color-mix(in srgb, var(--mantine-primary-color-light), light-dark(var(--mantine-color-red-3), rgba(239, 68, 68, 0.3)))'
                                : 'var(--mantine-primary-color-light)',
                              boxShadow: 'inset 0 0 0 1px var(--mantine-primary-color-filled)',
                            }}
                          />
                        )}
                        <ThemeIcon
                          variant="light"
                          color={outOfStock ? 'gray' : color}
                          size={36}
                          style={{ gridArea: 'icon', zIndex: 1 }}
                        >
                          <Icon size={18} />
                        </ThemeIcon>
                        <Box style={{ gridArea: 'name', minWidth: 0, zIndex: 1 }}>
                          <Text size="sm" fw={700} truncate>
                            <SearchHighlight text={product.name} terms={terms} />
                          </Text>
                          <Text size="xs" c="dimmed" ff="monospace" truncate>
                            <SearchHighlight text={product.sku} terms={terms} />
                          </Text>
                        </Box>
                        <Group gap={4} wrap="nowrap" style={{ gridArea: 'badges', zIndex: 1 }}>
                          {product.isSerialized && (
                            <Badge
                              size="xs"
                              variant="light"
                              color="violet"
                              leftSection={<IconListNumbers size={11} />}
                              tt="none"
                            >
                              {t('Serial')}
                            </Badge>
                          )}
                          {priceCount > 1 && (
                            <Badge
                              size="xs"
                              variant="filled"
                              color="orange"
                              leftSection={<IconStack2 size={11} />}
                              tt="none"
                            >
                              {priceCount} {t('prices')}
                            </Badge>
                          )}
                          {product.isService ? (
                            <Badge size="xs" variant="light" color="blue" tt="none">
                              {t('Service')}
                            </Badge>
                          ) : outOfStock ? (
                            <Badge size="xs" variant="filled" color="red" tt="none">
                              {t('Out of stock')}
                            </Badge>
                          ) : (
                            <Badge
                              size="xs"
                              variant={
                                isAtOrBelowAlert(remaining, product.minStockThreshold)
                                  ? 'filled'
                                  : 'light'
                              }
                              color={
                                isAtOrBelowAlert(remaining, product.minStockThreshold)
                                  ? 'yellow'
                                  : 'gray'
                              }
                              tt="none"
                            >
                              {remaining} {t('Left')}
                            </Badge>
                          )}
                        </Group>
                        <Text
                          size="sm"
                          fw={800}
                          ff="monospace"
                          ta="right"
                          c={outOfStock ? 'dimmed' : 'blue.7'}
                          style={{ gridArea: 'price', zIndex: 1 }}
                        >
                          {prices === null
                            ? t('No price yet')
                            : prices.min === prices.max
                              ? formatMoney(prices.min)
                              : `${formatMoney(prices.min)} +`}
                        </Text>
                      </Box>
                    );
                  })
                )}
              </Box>
              {!isMobile && (
                <Group
                  gap="md"
                  px="sm"
                  pt={6}
                  mt={4}
                  style={{ borderTop: '1px solid var(--border)' }}
                >
                  <Text size="xs" c="dimmed">
                    <Kbd size="xs">↑</Kbd> <Kbd size="xs">↓</Kbd> {t('to choose')}
                  </Text>
                  <Text size="xs" c="dimmed">
                    <Kbd size="xs">Enter</Kbd> {t('to add')}
                  </Text>
                  <Text size="xs" c="dimmed">
                    <Kbd size="xs">Esc</Kbd> {t('to clear')}
                  </Text>
                </Group>
              )}
            </Paper>
          </motion.div>
        )}
      </AnimatePresence>
      {adder.modals}
    </Box>
  );
}
