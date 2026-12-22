import { Group, Stack, Text, TextInput, rem } from '@mantine/core';
import { IconCash, IconCreditCard, IconWorld } from '@tabler/icons-react';
import { ChoiceCard, ChoiceGroup } from '@/shared/components/ChoiceCard';
import { MoneyInput } from '@/shared/components/MoneyInput';
import { t } from '@/shared/i18n/t';
import { FadeIn } from '@/shared/motion';
import { ADVANCE_METHODS, methodLabel, type ReceiveForm } from '../lib/advanceView';
import type { AdvanceMethod } from '../types';

const METHOD_ICONS: Record<AdvanceMethod, typeof IconCash> = {
  cash: IconCash,
  card: IconCreditCard,
  online: IconWorld,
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
        data-autofocus={autoFocusAmount ? true : undefined}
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
            const Icon = METHOD_ICONS[method];
            return (
              <ChoiceCard
                key={method}
                label={methodLabel(method)}
                // Three buttons share the width; on a phone the name alone fits.
                icon={isMobile ? undefined : <Icon size={20} />}
                selected={form.method === method}
                allowed
                tall
                hideTick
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
