import { t } from '@/shared/i18n/t';
import { useState, useRef, useEffect, useMemo } from 'react';
import {
  Stack,
  Paper,
  Group,
  Text,
  Badge,
  ScrollArea,
  ActionIcon,
  Button,
  Box,
  Skeleton,
  ThemeIcon,
  Center,
  rem,
} from '@mantine/core';
import {
  IconLayoutGrid,
  IconTools,
  IconTool,
  IconPrinter,
  IconSearch,
  IconPlus,
  IconX,
} from '@tabler/icons-react';
import { SearchHistoryInput } from '@/shared/components/SearchHistoryInput';
import { SearchHighlight } from '@/shared/components/SearchHighlight';
import { useEntitySearch } from '@/shared/hooks/useEntitySearch';
import type { SearchField } from '@/shared/lib/search';
import { formatMoney } from '@/shared/lib/money';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { formatPhone } from '@/shared/lib/phone';
import { useCartItems, useCartSound } from '../hooks/useCart';
import { useBillableJobs, type CombinedServiceJob } from '../hooks/useBillableJobs';
import { playScanSuccessSound } from '../lib/audio';
import { getCategoryIconInfo } from '../lib/categoryIcons';

/**
 * Repairs and print jobs are merged into one shape here, so this config lives with the list
 * rather than in the shared `searchFields.ts`.
 */
const SERVICE_JOB_SEARCH_FIELDS: readonly SearchField<CombinedServiceJob>[] = [
  { get: (j) => j.ticketNumber, weight: 3, kind: 'text' },
  { get: (j) => j.customerName, weight: 3, kind: 'text' },
  { get: (j) => j.customerPhone, weight: 2, kind: 'phone' },
  { get: (j) => j.title, weight: 2, kind: 'text' },
  { get: (j) => j.description, weight: 1, kind: 'text' },
];

export interface BillableJobListProps {
  /** Put the cursor in the job search on open and after each job is billed (never on a phone). */
  autoFocusSearch: boolean;
}

/** Jobs ready to bill: a search box, a type filter and the list; a tap puts the job on the bill. */
export function BillableJobList({ autoFocusSearch }: BillableJobListProps) {
  const isMobile = useIsMobile();
  const { add } = useCartItems();
  const { soundEnabled } = useCartSound();
  const {
    jobs: combinedJobs,
    repairCount: repairJobsCount,
    printCount: printJobsCount,
    isLoading: isLoadingJobs,
  } = useBillableJobs(true);
  const activeJobsCount = combinedJobs.length;

  const jobSearchInputRef = useRef<HTMLInputElement>(null);
  const [jobFilterType, setJobFilterType] = useState<'all' | 'repair' | 'print'>('all');
  const [jobSearch, setJobSearch] = useState('');

  useEffect(() => {
    if (autoFocusSearch) jobSearchInputRef.current?.focus();
  }, [autoFocusSearch]);

  const typeFilteredJobs = useMemo(() => {
    if (jobFilterType === 'all') return combinedJobs;
    return combinedJobs.filter((job) => job.type === jobFilterType);
  }, [combinedJobs, jobFilterType]);

  const { results: filteredJobs, terms: jobSearchTerms } = useEntitySearch(
    typeFilteredJobs,
    SERVICE_JOB_SEARCH_FIELDS,
    jobSearch,
    null
  );

  const handleBillJob = (job: CombinedServiceJob) => {
    add(job.line);
    playScanSuccessSound(soundEnabled);
    if (autoFocusSearch) {
      setTimeout(() => jobSearchInputRef.current?.focus(), 50);
    }
  };

  return (
    <>
      {/* 2. Jobs Search Bar — filters by ticket #, customer name, or device. Mirrors the
      Goods & Inventory ordering: mode toggle, then search, then filter chips, then list. */}
      <Paper p="xs" withBorder>
        <SearchHistoryInput
          namespace="service_jobs"
          ref={jobSearchInputRef}
          // Inside a window, Mantine's focus trap gives focus to this field instead of the close button.
          data-autofocus={autoFocusSearch ? true : undefined}
          trigger="button"
          showHistoryButton
          placeholder={t('Search ticket #, customer name, phone, device…')}
          leftSection={<IconSearch size={18} color="var(--text-secondary)" />}
          rightSection={
            jobSearch ? (
              <ActionIcon
                variant="subtle"
                size={isMobile ? 'lg' : 'sm'}
                color="idle"
                aria-label={t('Clear job search')}
                onClick={() => {
                  setJobSearch('');
                  jobSearchInputRef.current?.focus();
                }}
              >
                <IconX size={14} />
              </ActionIcon>
            ) : undefined
          }
          value={jobSearch}
          onValueChange={setJobSearch}
          size="md"
          styles={{
            input: {
              height: rem(44),
              fontSize: isMobile ? rem(16) : rem(15),
              fontWeight: 600,
              border: 'none',
              paddingRight: jobSearch ? rem(36) : undefined,
              textOverflow: 'ellipsis',
            },
          }}
        />
      </Paper>

      {/* 3. Jobs Type Sub-filter (All jobs / Repairs / Print jobs) — same filter-pill
      style as the Goods & Inventory category chips above, so both catalog modes read
      as one visual family. */}
      <Group gap={6} grow>
        <Button
          size="xs"
          variant={jobFilterType === 'all' ? 'filled' : 'light'}
          color="brand"
          leftSection={<IconLayoutGrid size={15} />}
          onClick={() => setJobFilterType('all')}
          className="billing-wrap-btn"
          styles={{ root: { ['--wrap-btn-h' as string]: isMobile ? '44px' : '30px' } }}
          radius="var(--mantine-radius-default)"
          style={{ height: isMobile ? rem(44) : undefined }}
        >
          {t('All Jobs (')}
          {activeJobsCount})
        </Button>
        <Button
          size="xs"
          variant={jobFilterType === 'repair' ? 'filled' : 'light'}
          color="warn"
          leftSection={<IconTools size={15} />}
          onClick={() => setJobFilterType('repair')}
          className="billing-wrap-btn"
          styles={{ root: { ['--wrap-btn-h' as string]: isMobile ? '44px' : '30px' } }}
          radius="var(--mantine-radius-default)"
          style={{ height: isMobile ? rem(44) : undefined }}
        >
          {t('Repairs (')}
          {repairJobsCount})
        </Button>
        <Button
          size="xs"
          variant={jobFilterType === 'print' ? 'filled' : 'light'}
          color="ok"
          leftSection={<IconPrinter size={15} />}
          onClick={() => setJobFilterType('print')}
          className="billing-wrap-btn"
          styles={{ root: { ['--wrap-btn-h' as string]: isMobile ? '44px' : '30px' } }}
          radius="var(--mantine-radius-default)"
          style={{ height: isMobile ? rem(44) : undefined }}
        >
          {t('Print Jobs (')}
          {printJobsCount})
        </Button>
      </Group>

      {/* 4. Jobs List */}
      <ScrollArea style={{ flex: 1 }} offsetScrollbars styles={{ viewport: { padding: 0 } }}>
        <Stack gap="xs" pt={4} pb={4} px={2}>
          {isLoadingJobs ? (
            Array.from({ length: 4 }, (_, i) => (
              <Paper key={`job-skel-${i}`} p="md" radius="var(--mantine-radius-default)" withBorder>
                <Group justify="space-between" align="center">
                  <Group gap="md">
                    <Skeleton height={36} width={36} />
                    <div>
                      <Skeleton height={16} width={140} mb={4} />
                      <Skeleton height={12} width={90} />
                    </div>
                  </Group>
                  <Skeleton height={20} width={60} />
                </Group>
              </Paper>
            ))
          ) : filteredJobs.length === 0 ? (
            <Paper
              p="xl"
              withBorder
              radius="var(--mantine-radius-default)"
              bg="var(--mantine-color-body)"
            >
              <Center>
                <Stack gap="xs" align="center">
                  <IconTool size={32} style={{ opacity: 0.3 }} />
                  <Text c="dimmed" size="sm" ta="center">
                    {typeFilteredJobs.length === 0
                      ? t(
                          'No jobs are ready to bill. A job shows here once it is marked ready for pickup.'
                        )
                      : t('No ready jobs match your search.')}
                  </Text>
                </Stack>
              </Center>
            </Paper>
          ) : (
            filteredJobs.map((job) => {
              const iconInfo = getCategoryIconInfo({ sourceType: job.type });
              const JobIcon = iconInfo.Icon;
              const isRepair = job.type === 'repair';
              const jobColor = isRepair ? 'warn' : 'ok';

              const metaText = [job.description, job.customerName, formatPhone(job.customerPhone)]
                .filter(Boolean)
                .join(' · ');

              return (
                <Paper
                  key={`${job.type}-${job.id}`}
                  p="md"
                  radius="var(--mantine-radius-default)"
                  className="picker-card"
                  style={{ backgroundColor: 'var(--bg-card)' }}
                  onClick={() => handleBillJob(job)}
                >
                  <Group justify="space-between" align="center" gap="md">
                    {/* Left Icon & Info */}
                    <Group
                      gap="md"
                      wrap="nowrap"
                      style={{ minWidth: 0, flex: '1 1 200px' }}
                      align="flex-start"
                    >
                      <ThemeIcon
                        color={jobColor}
                        variant="light"
                        size="xl"
                        radius="var(--mantine-radius-default)"
                        style={{ flexShrink: 0, marginTop: 2 }}
                      >
                        <JobIcon size={22} />
                      </ThemeIcon>

                      <div style={{ minWidth: 0 }}>
                        <Group gap={6} align="center" wrap="wrap">
                          <Badge
                            size="xs"
                            variant="filled"
                            color="brand"
                            radius="var(--mantine-radius-default)"
                          >
                            <SearchHighlight text={job.ticketNumber} terms={jobSearchTerms} />
                          </Badge>
                        </Group>

                        <Text size="sm" fw={700} lineClamp={1} mt={4}>
                          <SearchHighlight text={job.title} terms={jobSearchTerms} />
                        </Text>

                        {metaText && (
                          <Text size="xs" c="dimmed" lineClamp={1} mt={2}>
                            <SearchHighlight text={metaText} terms={jobSearchTerms} />
                          </Text>
                        )}

                        {job.assignedEmployeeName && (
                          <Text size="xs" c="dimmed" mt={2}>
                            {t('Tech:')} {job.assignedEmployeeName}
                          </Text>
                        )}
                      </div>
                    </Group>

                    {/* Right: Cost & Bill Action */}
                    <Group gap="md" wrap="nowrap" ml="auto" align="center">
                      <Box style={{ textAlign: 'right' }}>
                        <Text size="10px" c="dimmed" tt="uppercase" fw={700}>
                          {t('Estimated Total')}
                        </Text>
                        <Text size="sm" fw={800} c="brand" style={{ fontFamily: 'monospace' }}>
                          {formatMoney(job.costCents)}
                        </Text>
                      </Box>

                      <Button
                        size="xs"
                        variant="light"
                        color="brand"
                        leftSection={<IconPlus size={14} />}
                        radius="var(--mantine-radius-default)"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBillJob(job);
                        }}
                      >
                        {t('Bill ticket')}
                      </Button>
                    </Group>
                  </Group>
                </Paper>
              );
            })
          )}
        </Stack>
      </ScrollArea>
    </>
  );
}
