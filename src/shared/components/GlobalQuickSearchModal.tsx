import { t } from '@/shared/i18n/t';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Stack,
  Group,
  Text,
  Paper,
  Badge,
  ScrollArea,
  Center,
  ThemeIcon,
} from '@mantine/core';
import {
  IconSearch,
  IconPackage,
  IconUser,
  IconHammer,
  IconPrinter,
  IconArrowRight,
  IconShieldCheck,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useDebouncedValue } from '@mantine/hooks';
import { useWarrantyLookup } from '@/features/warranties/hooks/useWarranties';
import { validUntil } from '@/features/warranties/lib/warrantyView';
import { PERMISSIONS } from '@/constants/permissions';
import { useHasPermission } from '@/shared/hooks/usePermissions';
import { SearchHistoryInput } from './SearchHistoryInput';
import { SearchHighlight } from './SearchHighlight';

import { queryKeys } from '@/api/queryKeys';
import { useAllProducts } from '@/features/inventory/hooks/useProducts';
import { useAllCustomers } from '@/features/customers/hooks/useCustomers';
import { fetchRepairs } from '@/features/repairs/api/repairsApi';
import { fetchPrintJobs } from '@/features/print-jobs/api/printJobsApi';
import { printJobTypeName } from '@/features/print-jobs/lib/jobTypeLabels';
import { formatMoney } from '@/shared/lib/money';
import { customerLink } from '@/features/customers/lib/customerLink';
import { ROUTES } from '@/constants/routes';
import { jobLink } from '@/features/jobs/lib/jobsView';
import { useAppShortcuts } from '@/shared/hooks/useShortcuts';
import { useEntitySearch } from '@/shared/hooks/useEntitySearch';
import { priceText } from '@/features/inventory/lib/priceTiers';
import type { SearchTerm } from '@/shared/lib/search';
import {
  CUSTOMER_SEARCH_FIELDS,
  PRINT_JOB_SEARCH_FIELDS,
  PRODUCT_SEARCH_FIELDS,
  REPAIR_JOB_SEARCH_FIELDS,
} from '@/shared/lib/searchFields';
import { ACCENT } from '@/styles/colors';
import { formatPhone } from '@/shared/lib/phone';

/** Most rows the palette ever shows. */
const MAX_RESULTS = 15;
/** Rows every matching category is guaranteed, before anything competes for the rest. */
const GUARANTEED_PER_CATEGORY = 3;

interface QuickSearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: 'Product' | 'Customer' | 'Repair' | 'Print Job' | 'Warranty';
  icon: React.ElementType;
  color: string;
  route: string;
}

/**
 * Combines the per-category result lists into one list.
 *
 * Every category that matched gets its top few rows before any category takes a
 * second helping. Without that, a query matching plenty of products filled the
 * whole list and the customer or ticket the user was actually looking for never
 * appeared.
 *
 * Rows are not re-sorted across categories: a product's score and a customer's
 * score are computed over different fields and are not comparable, so ordering
 * by them would only look meaningful.
 */
function mergeByCategory(groups: readonly QuickSearchResult[][]): QuickSearchResult[] {
  const merged: QuickSearchResult[] = [];
  const taken = groups.map(() => 0);

  groups.forEach((group, i) => {
    const share = group.slice(0, GUARANTEED_PER_CATEGORY);
    merged.push(...share);
    taken[i] = share.length;
  });

  for (let i = 0; i < groups.length && merged.length < MAX_RESULTS; i += 1) {
    const remaining = MAX_RESULTS - merged.length;
    merged.push(...groups[i].slice(taken[i], taken[i] + remaining));
  }

  return merged.slice(0, MAX_RESULTS);
}

export const GlobalQuickSearchModal = () => {
  const [opened, setOpened] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  // Ctrl+K (Cmd+K on Mac, handled by the engine treating 'ctrl' as ctrlKey||metaKey)
  useAppShortcuts([
    { key: ['Mod+K', 'Ctrl+K'], ignoreInput: true, handler: () => setOpened((prev) => !prev) },
  ]);

  // Products and customers come from the Dexie mirror, so the palette works
  // offline and refreshes itself when a sync pull or another tab changes a row.
  const { data: products } = useAllProducts({ enabled: opened });
  const { data: customers } = useAllCustomers({ enabled: opened });

  const { data: repairs = [] } = useQuery({
    queryKey: queryKeys.repairs.all,
    queryFn: () => fetchRepairs(),
    enabled: opened,
    placeholderData: (prev) => prev,
  });

  const { data: printJobs = [] } = useQuery({
    queryKey: queryKeys.printJobs.all,
    queryFn: () => fetchPrintJobs(),
    enabled: opened,
    placeholderData: (prev) => prev,
  });

  const activeProducts = opened ? products : [];
  const activeCustomers = opened ? customers : [];
  const activeRepairs = opened ? repairs : [];
  const activePrintJobs = opened ? printJobs : [];
  const activeQuery = opened ? query : '';

  const productHits = useEntitySearch(
    activeProducts,
    PRODUCT_SEARCH_FIELDS,
    activeQuery,
    MAX_RESULTS
  );
  const customerHits = useEntitySearch(
    activeCustomers,
    CUSTOMER_SEARCH_FIELDS,
    activeQuery,
    MAX_RESULTS
  );
  const repairHits = useEntitySearch(
    activeRepairs,
    REPAIR_JOB_SEARCH_FIELDS,
    activeQuery,
    MAX_RESULTS
  );
  const printJobHits = useEntitySearch(
    activePrintJobs,
    PRINT_JOB_SEARCH_FIELDS,
    activeQuery,
    MAX_RESULTS
  );

  // Warranties are found by the server (serial, invoice, warranty number or phone), so the
  // palette asks it after a short pause, and only people who may see warranties.
  const canViewWarranties = useHasPermission(PERMISSIONS.WARRANTIES_VIEW);
  const [warrantyQuery] = useDebouncedValue(canViewWarranties ? activeQuery : '', 300);
  const warrantyLookup = useWarrantyLookup(warrantyQuery);

  // Every list is searched with the same query, so any one of them carries the
  // terms the highlighter needs.
  const terms: readonly SearchTerm[] = productHits.terms;

  const results = useMemo(() => {
    if (terms.length === 0) return [];

    const productRows: QuickSearchResult[] = productHits.results.map((p) => ({
      id: p.id,
      title: p.name,
      subtitle: `${p.sku}${p.barcode ? ` · ${p.barcode}` : ''} · ${priceText(p)} · ${p.isService ? t('Service') : `Stock: ${p.stockQuantity}`}`,
      category: 'Product',
      icon: IconPackage,
      color: ACCENT.employee,
      route: ROUTES.INVENTORY,
    }));

    const customerRows: QuickSearchResult[] = customerHits.results.map((c) => ({
      id: c.id,
      title: c.name,
      subtitle: `${formatPhone(c.primaryPhone)}${c.email ? ` · ${c.email}` : ''}`,
      category: 'Customer',
      icon: IconUser,
      color: ACCENT.units,
      route: customerLink(c.key),
    }));

    const repairRows: QuickSearchResult[] = repairHits.results.map((r) => ({
      id: r.id,
      title: `${r.ticketNumber}: ${r.deviceModel}`,
      subtitle: `${r.customerName} · ${formatPhone(r.customerPhone)} · ${r.items.length > 0 ? formatMoney(r.priceCents) : t('Pending diagnosis')}`,
      category: 'Repair',
      icon: IconHammer,
      color: 'warn',
      route: jobLink(r.id),
    }));

    const printJobRows: QuickSearchResult[] = printJobHits.results.map((p) => ({
      id: p.id,
      title: `${p.ticketNumber}: ${printJobTypeName(p.jobType)} (${p.quantity} units)`,
      subtitle: `${p.customerName} · ${formatPhone(p.customerPhone)} · ${p.items.length > 0 ? formatMoney(p.priceCents) : t('Not priced yet')}`,
      category: 'Print Job',
      icon: IconPrinter,
      color: 'ok',
      route: jobLink(p.id),
    }));

    const warrantyRows: QuickSearchResult[] =
      warrantyLookup.data === undefined || warrantyQuery.trim() !== activeQuery.trim()
        ? []
        : warrantyLookup.data.groups.flatMap((group) =>
            group.warranties.map((w) => ({
              id: w.key,
              title: `${w.warrantyNumber}: ${w.itemName}`,
              subtitle: `${w.serialNumber === undefined ? w.invoiceNumber : w.serialNumber} · ${validUntil(w)}`,
              category: 'Warranty' as const,
              icon: IconShieldCheck,
              color: 'ok',
              route: `${ROUTES.WARRANTIES}?key=${w.key}`,
            }))
          );

    return mergeByCategory([productRows, customerRows, repairRows, printJobRows, warrantyRows]);
  }, [
    terms,
    productHits.results,
    customerHits.results,
    repairHits.results,
    printJobHits.results,
    warrantyLookup.data,
    warrantyQuery,
    activeQuery,
  ]);

  return (
    <Modal
      opened={opened}
      onClose={() => setOpened(false)}
      title={
        <Text fw={700} size="lg">
          {t('Quick Search Palette')}
        </Text>
      }
      size="lg"
      centered
    >
      <Stack gap="md">
        <SearchHistoryInput
          namespace="global"
          placeholder={t('Search products, customers, repairs, or tickets...')}
          leftSection={<IconSearch size={18} />}
          value={query}
          onValueChange={setQuery}
          autoFocus
          size="md"
        />

        <ScrollArea.Autosize mah={400}>
          <Stack gap="xs">
            {!query.trim() ? (
              <Center py="xl">
                <Text size="sm" c="dimmed">
                  {t('Type to search across Products, Customers, Repairs, and Print Jobs...')}
                </Text>
              </Center>
            ) : results.length === 0 ? (
              <Center py="xl">
                <Text size="sm" c="dimmed">
                  {t('No matching results found.')}
                </Text>
              </Center>
            ) : (
              results.map((res) => {
                const Icon = res.icon;
                return (
                  <Paper
                    key={`${res.category}-${res.id}`}
                    p="xs"
                    withBorder
                    radius="var(--mantine-radius-default)"
                    style={{ cursor: 'pointer' }}
                    onClick={() => {
                      navigate(res.route);
                      setOpened(false);
                    }}
                  >
                    <Group justify="space-between" wrap="nowrap">
                      <Group gap="sm" wrap="nowrap">
                        <ThemeIcon color={res.color} variant="light" size="md">
                          <Icon size={18} />
                        </ThemeIcon>
                        <div>
                          <Group gap="xs">
                            <Text size="sm" fw={700}>
                              <SearchHighlight text={res.title} terms={terms} />
                            </Text>
                            <Badge size="xs" color={res.color} variant="light">
                              {res.category}
                            </Badge>
                          </Group>
                          <Text size="xs" c="dimmed">
                            <SearchHighlight text={res.subtitle} terms={terms} />
                          </Text>
                        </div>
                      </Group>
                      <IconArrowRight size={16} style={{ opacity: 0.5 }} />
                    </Group>
                  </Paper>
                );
              })
            )}
          </Stack>
        </ScrollArea.Autosize>
      </Stack>
    </Modal>
  );
};
