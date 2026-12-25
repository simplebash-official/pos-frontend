import { useState } from 'react';
import { motion } from 'framer-motion';
import { Box, Button, Group, Modal, Stack, Text, ThemeIcon, rem } from '@mantine/core';
import { IconClipboardList, IconPlus, IconPrinter, IconTools } from '@tabler/icons-react';
import { useCustomerJobs } from '@/features/customer-jobs/hooks/useCustomerJobs';
import type { CustomerJob } from '@/features/customer-jobs/types';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { formatMoney } from '@/shared/lib/money';
import { staggerDelay, useMotionPresets } from '@/shared/motion';
import { useCartCustomer, useCartItems } from '../hooks/useCart';
import { focusBarcodeScanner } from '../lib/focusScanner';
import { isTicketLine } from '../lib/handover';

/** A job that can join this bill now, or could once it is priced and ready. */
const isOffered = (job: CustomerJob) =>
  job.isOpen && (job.blocker === null || job.blocker === 'no_work' || job.blocker === 'not_ready');

/**
 * The customer's other open jobs: a button beside their name opens them in a window, so the bill
 * keeps the room. The ones ready for pickup can be added, all at once or one by one; the others are
 * listed so none is forgotten.
 */
export const OtherCustomerJobs = () => {
  const isMobile = useIsMobile();
  const motionPresets = useMotionPresets();
  const { customerId, customerName } = useCartCustomer();
  const { items, completedSale, isSending, add } = useCartItems();
  const { jobs, isError, retry } = useCustomerJobs(completedSale ? null : customerId);
  const [opened, setOpened] = useState(false);

  if (completedSale || isSending || customerId === null) return null;
  if (isError) {
    return (
      <Group justify="space-between" gap="xs" wrap="nowrap" role="alert">
        <Text size="xs" c="dimmed">
          {t('Could not load this customer’s other jobs.')}
        </Text>
        <Button size={isMobile ? 'sm' : 'compact-xs'} variant="light" onClick={retry}>
          {t('Retry')}
        </Button>
      </Group>
    );
  }

  if (jobs === undefined) return null;

  const onBill = new Set(items.filter(isTicketLine).map((item) => item.productId));
  const offered = jobs.filter((job) => isOffered(job) && !onBill.has(job.id));
  if (offered.length === 0) return null;
  const ready = offered.filter((job) => job.blocker === null);
  const one = offered.length === 1;
  const noun =
    onBill.size === 0
      ? t(one ? 'open job for' : 'open jobs for')
      : t(one ? 'more open job for' : 'more open jobs for');
  const summary = `${offered.length} ${noun} ${customerName}`;
  const readiness =
    ready.length === 0
      ? t('None ready for pickup yet')
      : `${t('Ready for pickup')}: ${ready.length} / ${offered.length}`;

  // With nothing left to offer this unmounts, so close first or it reopens for the next customer.
  const addJobs = (adding: typeof ready) => {
    if (adding.length === offered.length) {
      setOpened(false);
      focusBarcodeScanner(true);
    }
    adding.forEach((job) => add(job.line));
  };

  return (
    <Box data-testid="other-customer-jobs">
      <Button
        variant="light"
        color={ready.length > 0 ? 'ok' : 'brand'}
        size={isMobile ? 'sm' : 'xs'}
        leftSection={<IconClipboardList size={16} />}
        onClick={() => setOpened(true)}
        aria-haspopup="dialog"
        title={`${summary} · ${readiness}`}
        data-log-id="billing.show-customer-jobs"
        style={{ minHeight: isMobile ? rem(44) : undefined }}
      >
        {`${t('Open jobs')} (${offered.length})`}
        {ready.length > 0 && ` · ${t('Ready')} ${ready.length}`}
      </Button>

      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title={summary}
        size="lg"
        fullScreen={isMobile}
        returnFocus={false}
        onExitTransitionEnd={() => focusBarcodeScanner(true)}
      >
        <Stack gap="xs">
          <Group justify="space-between" gap="xs" wrap="nowrap">
            <Text size="sm" c="dimmed">
              {readiness}
            </Text>
            {ready.length > 0 && (
              <Button
                size={isMobile ? 'sm' : 'compact-sm'}
                variant="light"
                leftSection={<IconPlus size={14} />}
                onClick={() => addJobs(ready)}
                data-log-id="billing.add-ready-jobs"
                style={{ flexShrink: 0, minHeight: isMobile ? rem(44) : undefined }}
              >
                {`${t('Add ready')} (${ready.length})`}
              </Button>
            )}
          </Group>
          {ready.length < offered.length && (
            <Text size="xs" c="dimmed">
              {t('Only jobs marked ready for pickup can be added.')}
            </Text>
          )}
          <Stack gap={4}>
            {offered.map((job, index) => (
              <motion.div
                key={job.id}
                {...motionPresets.fadeUp}
                transition={{ ...motionPresets.transition, delay: staggerDelay(index) }}
              >
                <JobRow job={job} isMobile={isMobile} onAdd={() => addJobs([job])} />
              </motion.div>
            ))}
          </Stack>
        </Stack>
      </Modal>
    </Box>
  );
};

interface JobRowProps {
  job: CustomerJob;
  isMobile: boolean;
  onAdd: () => void;
}

/** One job: what it is, how far along, its price, and Add once it is ready for pickup. */
function JobRow({ job, isMobile, onAdd }: JobRowProps) {
  const JobIcon = job.kind === 'repair' ? IconTools : IconPrinter;
  const isReady = job.blocker === null;
  return (
    <Group
      gap="sm"
      px={6}
      py={6}
      wrap="nowrap"
      style={{
        borderRadius: 'var(--mantine-radius-default)',
        backgroundColor: isReady ? 'var(--mantine-color-ok-light)' : 'var(--bg-hover)',
      }}
    >
      <ThemeIcon size={28} variant="default" style={{ flexShrink: 0 }}>
        <JobIcon size={15} />
      </ThemeIcon>
      <Box style={{ minWidth: 0, flex: 1 }}>
        <Text size="sm" fw={600} truncate>
          {job.title}
        </Text>
        <Group gap={8} wrap="wrap" style={{ rowGap: 0 }}>
          <Text size="xs" c="dimmed" ff="monospace" style={{ whiteSpace: 'nowrap' }}>
            {job.ticketNumber}
          </Text>
          <Group gap={4} wrap="nowrap">
            <Box
              w={7}
              h={7}
              style={{
                borderRadius: '50%',
                flexShrink: 0,
                backgroundColor: isReady ? 'var(--mantine-color-ok-text)' : 'var(--text-muted)',
              }}
            />
            <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
              {job.statusLabel}
            </Text>
          </Group>
        </Group>
      </Box>
      <Text
        size="sm"
        fw={600}
        c={job.priceCents === undefined ? 'dimmed' : undefined}
        style={{ whiteSpace: 'nowrap' }}
      >
        {job.priceCents === undefined ? t('Not priced yet') : formatMoney(job.priceCents)}
      </Text>
      {/* The same room on every row, so the prices line up whether or not it can be added yet. */}
      <Box
        w={isMobile ? 72 : 56}
        style={{ flexShrink: 0, display: 'flex', justifyContent: 'flex-end' }}
      >
        {isReady && (
          <Button
            size={isMobile ? 'sm' : 'compact-sm'}
            variant="filled"
            aria-label={`${t('Add')} ${job.ticketNumber}`}
            onClick={onAdd}
            style={{ minHeight: isMobile ? rem(44) : undefined }}
          >
            {t('Add')}
          </Button>
        )}
      </Box>
    </Group>
  );
}
