import { Group, Stack, Text, TextInput, rem } from '@mantine/core';
import { IconCash, IconCreditCard, IconWorld } from '@tabler/icons-react';
import { ChoiceCard, ChoiceGroup } from '@/shared/components/ChoiceCard';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { t } from '@/shared/i18n/t';
import { FadeIn } from '@/shared/motion';
import { ADVANCE_METHODS, methodLabel, type ReceiveForm } from '../lib/advanceView';
import type { AdvanceMethod } from '../types';

const METHOD_TILES: Record<
  AdvanceMethod,
  { Icon: typeof IconCash; hint: () => string; allowed: boolean }
> = {
  cash: { Icon: IconCash, hint: () => t('Into the drawer'), allowed: true },
  card: { Icon: IconCreditCard, hint: () => t('Card machine'), allowed: true },
  // Online advances are switched off for now.
  online: { Icon: IconWorld, hint: () => t('Coming soon'), allowed: false },
};

export interface AdvancePaymentFieldsProps {
  form: ReceiveForm;
  onChange: (changes: Partial<ReceiveForm>) => void;
  isMobile: boolean;
  autoFocusAmount: boolean;
}

/** How much the customer pays now and how, the same wherever an advance is taken. */
export const AdvancePaymentFields = ({
  form,
  onChange,
  isMobile,
  autoFocusAmount,
}: AdvancePaymentFieldsProps) => {
  const fieldStyles = { input: { fontSize: isMobile ? rem(16) : rem(14) } };

  return (
    <>
      <MoneyInput
        label={t('How much is the customer paying now?')}
        valueCents={form.amountCents}
        onChangeCents={(amountCents) => onChange({ amountCents })}
        // `data-autofocus` serves a window that traps focus, `autoFocus` a form that does not.
        data-autofocus={autoFocusAmount ? true : undefined}
        autoFocus={autoFocusAmount}
        hideControls
        styles={{
          label: { marginBottom: rem(8) },
          input: {
            height: rem(72),
            fontSize: rem(32),
            fontWeight: 700,
            textAlign: 'center',
            fontVariantNumeric: 'tabular-nums',
          },
        }}
      />

      <Stack gap="xs">
        <Text size="sm" fw={500}>
          {t('How did the customer pay?')}
        </Text>
        <ChoiceGroup
          label={t('How did the customer pay?')}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 'var(--mantine-spacing-xs)',
          }}
        >
          {ADVANCE_METHODS.map((method) => {
            const { Icon, hint, allowed } = METHOD_TILES[method];
            return (
              <ChoiceCard
                key={method}
                label={methodLabel(method)}
                hint={hint()}
                icon={<Icon size={22} />}
                selected={form.method === method}
                allowed={allowed}
                tall
                stacked
                onSelect={() => onChange({ method })}
              />
            );
          })}
        </ChoiceGroup>
      </Stack>

      {form.method === 'card' && (
        <FadeIn key="card">
          <Group grow align="flex-start">
            <TextInput
              label={t('Last 4 numbers of the card')}
              value={form.cardLast4}
              onChange={(e) =>
                onChange({ cardLast4: e.currentTarget.value.replace(/\D/g, '').slice(0, 4) })
              }
              inputMode="numeric"
              maxLength={4}
              styles={fieldStyles}
            />
            <TextInput
              label={t('Slip number (optional)')}
              value={form.reference}
              onChange={(e) => onChange({ reference: e.currentTarget.value })}
              maxLength={60}
              styles={fieldStyles}
            />
          </Group>
        </FadeIn>
      )}
      {form.method === 'online' && (
        <FadeIn key="online">
          <TextInput
            label={t('Reference number of the online payment')}
            value={form.reference}
            onChange={(e) => onChange({ reference: e.currentTarget.value })}
            maxLength={60}
            styles={fieldStyles}
          />
        </FadeIn>
      )}

      <TextInput
        label={t('Note (optional)')}
        value={form.note}
        onChange={(e) => onChange({ note: e.currentTarget.value })}
        maxLength={200}
        styles={fieldStyles}
      />
    </>
  );
};
