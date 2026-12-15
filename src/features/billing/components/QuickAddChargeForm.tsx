import { useEffect, useState } from 'react';
import { Box, Button, Grid, Group, NumberInput, Stack, Text, TextInput } from '@mantine/core';
import { t } from '@/shared/i18n/t';
import { formatBillAmount, freePriceHint } from '@/shared/lib/billAmount';
import { formatMoney, toCents } from '@/shared/lib/money';
import { CURRENCY } from '@/constants';
import { marginOf } from '@/features/inventory/lib/quickAddItem';
import { ChargeCostInput, ChargePaymentFields } from './ChargeCostFields';
import {
  buildChargeLine,
  chargeTotalCents,
  emptyCostDraft,
  validateCharge,
  type ChargeDraft,
  type ChargeErrors,
  type ChargeLine,
} from '../lib/quickAddCharge';

/** Whole-number or two-decimal amount, or the empty string while the box is empty. */
const asAmount = (value: number | string): number | '' => (typeof value === 'number' ? value : '');

export interface QuickAddChargeFormProps {
  /** The name and prices already typed in the other mode, so switching loses nothing. */
  initialName: string;
  initialPrice: number | '';
  initialCost: number | '';
  /** Keeps the shared name and prices in step while typing. */
  onBasics: (basics: { name: string; price: number | ''; cost: number | '' }) => void;
  onClose: () => void;
  /** Called with the validated charge, to put it in the cart. */
  onAdd: (charge: ChargeLine) => void;
  isMobile: boolean;
}

export const QuickAddChargeForm = ({
  initialName,
  initialPrice,
  initialCost,
  onBasics,
  onClose,
  onAdd,
  isMobile,
}: QuickAddChargeFormProps) => {
  const [draft, setDraft] = useState<ChargeDraft>({
    ...emptyCostDraft,
    costPrice: initialCost,
    name: initialName,
    unitPrice: initialPrice,
    quantity: 1,
  });
  const [errors, setErrors] = useState<ChargeErrors>({});

  useEffect(() => {
    onBasics({ name: draft.name, price: draft.unitPrice, cost: draft.costPrice });
  }, [draft.name, draft.unitPrice, draft.costPrice, onBasics]);

  const patch = (changes: Partial<ChargeDraft>, cleared: (keyof ChargeDraft)[]) => {
    setDraft((prev) => ({ ...prev, ...changes }));
    setErrors((prev) => {
      const next = { ...prev };
      cleared.forEach((field) => delete next[field]);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateCharge(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    onAdd(buildChargeLine(draft));
  };

  const total = chargeTotalCents(draft);
  const nameIsEmpty = draft.name.trim() === '';
  const margin = marginOf(draft.costPrice, draft.unitPrice);
  const totalCostCents =
    draft.costPrice === '' || draft.quantity === '' ? 0 : toCents(draft.costPrice) * draft.quantity;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack gap="lg">
        <Stack gap="sm">
          <TextInput
            label={t('What is the charge for?')}
            maxLength={100}
            placeholder={t('For example: Delivery, Setup, Cable fitting')}
            value={draft.name}
            onChange={(e) => patch({ name: e.currentTarget.value }, ['name'])}
            error={errors.name}
            required
            data-autofocus={!isMobile && nameIsEmpty ? true : undefined}
          />
          <Grid gap="xs" align="flex-start">
            <Grid.Col span={{ base: 6, sm: 4 }}>
              <ChargeCostInput
                value={draft.costPrice}
                onChange={(costPrice) => patch({ costPrice }, ['costPrice', 'paidFrom'])}
                error={errors.costPrice}
                autoFocus={!isMobile && !nameIsEmpty}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 6, sm: 4 }}>
              <NumberInput
                label={t('Selling price each')}
                placeholder={t('Enter the price')}
                description={freePriceHint(draft.unitPrice)}
                inputWrapperOrder={['label', 'input', 'description', 'error']}
                min={0}
                allowNegative={false}
                decimalScale={2}
                value={draft.unitPrice}
                onChange={(value) => patch({ unitPrice: asAmount(value) }, ['unitPrice'])}
                error={errors.unitPrice}
                inputMode="decimal"
                leftSection={
                  <Text size="xs" fw={700} c="dimmed">
                    {CURRENCY.symbol}
                  </Text>
                }
                required
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 4 }}>
              <NumberInput
                label={t('How many?')}
                min={1}
                allowDecimal={false}
                value={draft.quantity}
                onChange={(value) => patch({ quantity: asAmount(value) }, ['quantity'])}
                error={errors.quantity}
                inputMode="numeric"
                required
              />
            </Grid.Col>
          </Grid>
          <Box aria-live="polite" mih={20}>
            {margin !== null && (
              <Text
                size="sm"
                fw={600}
                c={margin.profit >= 0 ? 'ok' : 'error'}
                data-testid="quick-add-charge-margin"
              >
                {margin.profit >= 0
                  ? `${t('You earn')} ${formatMoney(toCents(margin.profit))} ${t('on each one')} · ${margin.marginPct.toFixed(1)}%`
                  : `${t('You lose')} ${formatMoney(toCents(-margin.profit))} ${t('on each one. The selling price is below the cost.')}`}
              </Text>
            )}
          </Box>
          {totalCostCents > 0 && (
            <ChargePaymentFields
              draft={draft}
              totalCostCents={totalCostCents}
              onChange={(changes) => patch(changes, ['paidFrom'])}
              error={errors.paidFrom}
              isMobile={isMobile}
            />
          )}
          <Box aria-live="polite" mih={44}>
            {total !== null && (
              <Group justify="space-between" align="baseline" data-testid="quick-add-charge-total">
                <Text size="sm" c="dimmed">
                  {t('Charge total')}
                </Text>
                <Text size="xl" fw={700} style={{ fontFamily: 'monospace' }}>
                  {formatBillAmount(total)}
                </Text>
              </Group>
            )}
          </Box>
        </Stack>

        <Group
          justify="flex-end"
          gap="sm"
          style={
            isMobile
              ? {
                  position: 'sticky',
                  bottom: 0,
                  background: 'var(--mantine-color-body)',
                  paddingBlock: 'var(--mantine-spacing-sm)',
                  borderTop: '1px solid var(--border)',
                }
              : undefined
          }
        >
          <Button variant="default" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button
            type="submit"
            color="brand"
            data-log-id="billing.quick-add-charge-save"
            size={isMobile ? 'md' : 'sm'}
          >
            {t('Add to cart')}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};
