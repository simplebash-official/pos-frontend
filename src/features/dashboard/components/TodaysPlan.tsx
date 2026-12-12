import { useState } from 'react';
import { Box, Button, Chip, Group, Stack, Text, Title, UnstyledButton, rem } from '@mantine/core';
import {
  IconArrowRight,
  IconCash,
  IconChecklist,
  IconDeviceMobileCheck,
  IconFileInvoice,
  IconHourglassLow,
  IconPackage,
  IconPhone,
  IconShieldExclamation,
  IconSunHigh,
  IconTool,
} from '@tabler/icons-react';
import type { Icon } from '@tabler/icons-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { calc_shares } from '@/wasm';
import { t } from '@/shared/i18n/t';
import { MOVE_SPRING } from '@/shared/motion';
import type { UrgentActionItem, UrgentItemType } from '../types';
import {
  PLAN_TONE,
  TONE_LABEL,
  matchesFilter,
  type PlanFilter,
  type PlanView,
} from '../lib/todaysPlan';
import { DashboardSection } from './DashboardSection';

/** At most this many tasks show before "Show more": a short list gets done. */
const SHOWN = 3;

const ICON: Record<UrgentItemType, Icon> = {
  credit_overdue: IconCash,
  credit_due_soon: IconCash,
  pending_approval: IconPhone,
  overdue_repair: IconTool,
  due_soon_job: IconTool,
  uncollected: IconDeviceMobileCheck,
  stockout: IconPackage,
  quotation_stock_needed: IconFileInvoice,
  quotation_ready_to_fill: IconFileInvoice,
  warranty_claim_late: IconShieldExclamation,
  warranties_ending: IconHourglassLow,
};

const FILTERS: { value: PlanFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'credit', label: 'Payments' },
  { value: 'repairs', label: 'Repairs' },
  { value: 'stock', label: 'Stock' },
  { value: 'quotations', label: 'Quotations' },
  { value: 'warranties', label: 'Warranties' },
];

export interface TodaysPlanProps extends PlanView {
  putOffTask: (id: string) => void;
}

const DoneBar = ({ doneCount, total }: { doneCount: number; total: number }) => {
  const reduced = useReducedMotion();
  const share = calc_shares({
    parts: [{ key: 'done', cents: doneCount, wholeCents: total }],
  }).parts[0];
  return (
    <Group gap="sm" wrap="nowrap" style={{ minWidth: rem(220), flex: '0 1 320px' }}>
      <Box
        style={{
          flex: 1,
          height: rem(8),
          borderRadius: 999,
          overflow: 'hidden',
          background: 'var(--bg-active)',
        }}
      >
        <motion.div
          style={{
            height: '100%',
            borderRadius: 999,
            transformOrigin: 'left',
            background: 'linear-gradient(90deg, var(--dash-accent-teal), var(--dash-accent-blue))',
          }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: share.basisPoints / 10_000 }}
          transition={reduced ? { duration: 0 } : MOVE_SPRING}
        />
      </Box>
      <Text size="sm" fw={700} style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
        {doneCount} {t('of')} {total} {t('done today')}
      </Text>
    </Group>
  );
};

const TaskRow = ({
  item,
  onPutOff,
}: {
  item: UrgentActionItem;
  onPutOff: (id: string) => void;
}) => {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const tone = PLAN_TONE[item.severity];
  const TaskIcon = ICON[item.type];
  const toneColor = `var(--plan-${tone})`;
  const toneBg = `var(--plan-${tone}-bg)`;

  return (
    <motion.div
      layout={!reduced}
      initial={reduced ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 24 }}
      transition={reduced ? { duration: 0 } : MOVE_SPRING}
    >
      <Group
        gap="sm"
        wrap="wrap"
        p="sm"
        style={{
          border: '1px solid var(--border)',
          borderRadius: 'var(--mantine-radius-default)',
          background: 'var(--bg-card)',
        }}
      >
        <Group gap="sm" wrap="nowrap" style={{ flex: '1 1 260px', minWidth: 0 }}>
          <Box
            aria-hidden
            style={{
              width: rem(38),
              height: rem(38),
              flexShrink: 0,
              display: 'grid',
              placeItems: 'center',
              borderRadius: 'var(--mantine-radius-default)',
              color: toneColor,
              background: toneBg,
            }}
          >
            <TaskIcon size={20} stroke={1.8} />
          </Box>
          <Box style={{ minWidth: 0 }}>
            <Text fw={700} size="sm">
              {item.title}
              <Text
                span
                ml={8}
                px={8}
                py={1}
                size="xs"
                fw={700}
                style={{
                  borderRadius: 999,
                  color: toneColor,
                  background: toneBg,
                  whiteSpace: 'nowrap',
                }}
              >
                {t(TONE_LABEL[tone])}
              </Text>
            </Text>
            <Text size="sm" c="dimmed" mt={2} truncate="end">
              {item.subtitle}
            </Text>
          </Box>
        </Group>
        <Group gap="xs" wrap="nowrap" style={{ flex: '0 0 auto', marginLeft: 'auto' }}>
          <Button
            variant="subtle"
            color="gray"
            size="sm"
            mih={44}
            onClick={() => onPutOff(item.id)}
          >
            {t('Not today')}
          </Button>
          {item.linkTo !== undefined && (
            <Button
              size="sm"
              mih={44}
              rightSection={<IconArrowRight size={14} />}
              onClick={() => item.linkTo !== undefined && navigate(item.linkTo)}
              styles={{ root: { background: toneBg, color: toneColor } }}
            >
              {item.actionLabel}
            </Button>
          )}
        </Group>
      </Group>
    </motion.div>
  );
};

const AllClear = () => {
  const reduced = useReducedMotion();
  return (
    <Stack align="center" gap={6} py="lg" ta="center">
      <motion.div
        initial={reduced ? false : { scale: 0.4, rotate: -20, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 14 }}
        style={{ color: 'var(--plan-soon)' }}
      >
        <IconSunHigh size={48} stroke={1.6} />
      </motion.div>
      <Title order={3} fz="xl">
        {t('All clear!')}
      </Title>
      <Text c="dimmed" maw={420}>
        {t(
          'Nothing is waiting for you. A good time to tidy the shelves or call a regular customer.'
        )}
      </Text>
    </Stack>
  );
};

/**
 * What needs doing today, most important first: three at a time, a calm tone instead of an
 * alarm colour, "Not today" to put one off, and a bar of what got done since the day began.
 */
export const TodaysPlan = ({ open, doneCount, total, putOffTask }: TodaysPlanProps) => {
  const [filter, setFilter] = useState<PlanFilter>('all');
  const [showAll, setShowAll] = useState(false);

  if (open.length === 0) {
    return (
      <DashboardSection
        title={t("Today's plan")}
        description={t('What needs you today, the most important first')}
        icon={IconChecklist}
        accent="--plan-later"
        aside={total > 0 && <DoneBar doneCount={doneCount} total={total} />}
      >
        <AllClear />
      </DashboardSection>
    );
  }

  const visible = open.filter((item) => matchesFilter(item, filter));
  const shown = showAll ? visible : visible.slice(0, SHOWN);

  return (
    <DashboardSection
      title={t("Today's plan")}
      description={`${open.length} ${t(open.length === 1 ? 'thing to look at' : 'things to look at')} · ${t('the most important first')}`}
      icon={IconChecklist}
      accent="--plan-later"
      aside={<DoneBar doneCount={doneCount} total={total} />}
    >
      <Chip.Group
        multiple={false}
        value={filter}
        onChange={(value) => {
          setFilter(value as PlanFilter);
          setShowAll(false);
        }}
      >
        <Group gap={6} mb="sm">
          {FILTERS.map((f) => {
            const count = open.filter((item) => matchesFilter(item, f.value)).length;
            if (f.value !== 'all' && count === 0) return null;
            return (
              <Chip key={f.value} value={f.value} size="sm" variant="light">
                {t(f.label)} {count}
              </Chip>
            );
          })}
        </Group>
      </Chip.Group>
      {visible.length === 0 && (
        <Text size="sm" c="dimmed" py="sm">
          {t('Nothing left in this group.')}
        </Text>
      )}
      <Stack gap={8}>
        <AnimatePresence initial={false} mode="popLayout">
          {shown.map((item) => (
            <TaskRow key={item.id} item={item} onPutOff={putOffTask} />
          ))}
        </AnimatePresence>
      </Stack>
      {visible.length > SHOWN && (
        <UnstyledButton
          mt="sm"
          w="100%"
          mih={44}
          onClick={() => setShowAll((all) => !all)}
          style={{
            textAlign: 'center',
            border: '1px dashed var(--border-strong)',
            borderRadius: 'var(--mantine-radius-default)',
            color: 'var(--text-secondary)',
            fontWeight: 600,
            fontSize: 'var(--mantine-font-size-sm)',
          }}
        >
          {showAll ? t('Show fewer') : `${t('Show')} ${visible.length - SHOWN} ${t('more')}`}
        </UnstyledButton>
      )}
    </DashboardSection>
  );
};
