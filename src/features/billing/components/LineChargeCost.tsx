import { useState } from 'react';
import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import { IconPencil } from '@tabler/icons-react';
import { t } from '@/shared/i18n/t';
import { formatMoney, toCents } from '@/shared/lib/money';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { useAppDispatch } from '@/store/hooks';
import { setLineChargeCost, type CartItem } from '@/store/slices/cartSlice';
import { paidFromText } from '../lib/chargePaidFrom';
import {
  buildChargeCost,
  emptyCostDraft,
  validateChargeCost,
  type ChargeCostDraft,
  type ChargeErrors,
} from '../lib/quickAddCharge';
import { ChargeCostInput, ChargePaymentFields } from './ChargeCostFields';

const draftOf = (item: CartItem): ChargeCostDraft =>
  item.chargeCost === undefined
    ? emptyCostDraft
    : {
        costPrice: item.chargeCost.unitCostCents / 100,
        paidFrom: item.chargeCost.paidFrom,
        dueDate: item.chargeCost.dueDate === undefined ? '' : item.chargeCost.dueDate,
      };

const ChargeCostForm = ({ item, onClose }: { item: CartItem; onClose: () => void }) => {
  const dispatch = useAppDispatch();
  const isMobile = useIsMobile();
  const [draft, setDraft] = useState(() => draftOf(item));
  const [errors, setErrors] = useState<ChargeErrors>({});

  const patch = (changes: Partial<ChargeCostDraft>) => {
    setDraft((prev) => ({ ...prev, ...changes }));
    setErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateChargeCost(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    dispatch(setLineChargeCost({ id: item.id, cost: buildChargeCost(draft) }));
    onClose();
  };

  const totalCostCents = draft.costPrice === '' ? 0 : toCents(draft.costPrice) * item.quantity;

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack gap="sm">
        <ChargeCostInput
          value={draft.costPrice}
          onChange={(costPrice) => patch({ costPrice })}
          error={errors.costPrice}
          autoFocus={!isMobile}
        />
        {totalCostCents > 0 && (
          <ChargePaymentFields
            draft={draft}
            totalCostCents={totalCostCents}
            onChange={patch}
            error={errors.paidFrom}
            isMobile={isMobile}
          />
        )}
        <Group justify="flex-end" gap="sm">
          <Button variant="default" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit">{t('Save')}</Button>
        </Group>
      </Stack>
    </form>
  );
};

/** A charge line's cost and how it was paid; `locked` once the sale is completed. */
export const LineChargeCost = ({ item, locked }: { item: CartItem; locked: boolean }) => {
  const [opened, setOpened] = useState(false);
  const isMobile = useIsMobile();
  if (item.sourceType !== 'charge') return null;
  const cost = item.chargeCost;

  return (
    <>
      {cost === undefined ? (
        <Button
          size={isMobile ? 'sm' : 'xs'}
          h={isMobile ? 44 : undefined}
          color="orange"
          variant="light"
          onClick={() => setOpened(true)}
        >
          {t('Add cost price')}
        </Button>
      ) : (
        <Group gap="sm" wrap="wrap">
          <Text size="sm" c="dimmed">
            {`${t('Cost')} ${formatMoney(cost.unitCostCents)}`}
            {cost.paidFrom === null ? '' : ` · ${paidFromText(cost.paidFrom)}`}
          </Text>
          {!locked && (
            <Button
              size={isMobile ? 'sm' : 'xs'}
              h={isMobile ? 44 : undefined}
              variant="light"
              leftSection={<IconPencil size={14} />}
              onClick={() => setOpened(true)}
            >
              {t('Edit cost')}
            </Button>
          )}
        </Group>
      )}
      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title={
          <Text fw={700} size="lg">
            {item.name}
          </Text>
        }
        size="lg"
        centered
      >
        {opened && <ChargeCostForm item={item} onClose={() => setOpened(false)} />}
      </Modal>
    </>
  );
};
