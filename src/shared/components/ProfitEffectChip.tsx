import { Badge, Box, Stack, Text } from '@mantine/core';
import type { CashCategory, CashReportGroup } from '@/features/billing/types';
import { t } from '@/shared/i18n/t';

type ProfitEffect = 'lowers' | 'adds' | 'stock' | 'none';

/** What money filed under each report group does to the profit and loss report. */
const EFFECT_OF: Record<CashReportGroup, ProfitEffect> = {
  operating_expense: 'lowers',
  payroll: 'lowers',
  other_income: 'adds',
  purchases: 'stock',
  owner_equity: 'none',
  transfer: 'none',
  liabilities: 'none',
};

/** The status colour of each effect, from the theme's `--status-*` pairs. */
const TONE: Record<ProfitEffect, 'error' | 'ok' | 'busy' | 'idle'> = {
  lowers: 'error',
  adds: 'ok',
  stock: 'busy',
  none: 'idle',
};

const effectLabel = (effect: ProfitEffect): string => {
  switch (effect) {
    case 'lowers':
      return t('Lowers profit');
    case 'adds':
      return t('Adds to profit');
    case 'stock':
      return t('Stock not an expense');
    case 'none':
      return t('Not in profit');
  }
};

/**
 * Says beside a cash category what filing money under it does to profit. The words carry the
 * meaning; the colour only repeats it, so the text keeps the normal text colour for contrast.
 */
export const ProfitEffectChip = ({ reportGroup }: { reportGroup: CashReportGroup }) => {
  const effect = EFFECT_OF[reportGroup];
  const tone = TONE[effect];
  return (
    <Badge
      component="span"
      size="sm"
      tt="none"
      fw={600}
      data-effect={effect}
      leftSection={
        <Box
          component="span"
          aria-hidden
          w={6}
          h={6}
          style={{
            display: 'block',
            borderRadius: '50%',
            background: `var(--status-${tone})`,
          }}
        />
      }
      style={{
        background: `var(--status-${tone}-bg)`,
        border: `1px solid var(--status-${tone})`,
        color: 'var(--text-primary)',
        flexShrink: 0,
      }}
    >
      {effectLabel(effect)}
    </Badge>
  );
};

/** Why a stock category does not lower profit when the money is paid. */
export const StockCategoryNote = () => (
  <Text size="xs" c="dimmed">
    {t(
      'Only for stock you sell: it counts as a cost when sold. Things you use up, like ink, never count here; record them as a shop expense.'
    )}
  </Text>
);

/** Under a category field: what the chosen category does to profit. */
export const ChosenCategoryEffect = ({ category }: { category: CashCategory | undefined }) =>
  category === undefined ? null : (
    <Stack gap={4} align="flex-start">
      <ProfitEffectChip reportGroup={category.reportGroup} />
      {category.reportGroup === 'purchases' && <StockCategoryNote />}
    </Stack>
  );
