import { useState } from 'react';
import { NumberInput, NumberInputProps } from '@mantine/core';
import { CURRENCY } from '@/constants';
import { t } from '@/shared/i18n/t';
import { freePriceHint } from '@/shared/lib/billAmount';
import { fromCents, toCents } from '@/shared/lib/money';

export interface PriceInputProps extends Omit<NumberInputProps, 'value' | 'onChange'> {
  /** `null` while the box is empty; 0 is a price, and means free. */
  valueCents: number | null;
  onChangeCents: (cents: number | null) => void;
}

const textToCents = (text: number | string): number | null =>
  text === '' || Number.isNaN(Number(text)) ? null : toCents(Number(text));

const centsToText = (cents: number | null): number | string =>
  cents === null ? '' : fromCents(cents);

/**
 * A selling price in integer cents, where an empty box and a price of 0 are different things.
 * For payments and discounts, where 0 means nothing entered, use `MoneyInput`.
 */
export const PriceInput = ({
  valueCents,
  onChangeCents,
  prefix = `${CURRENCY.symbol} `,
  placeholder = t('Enter the price'),
  ...props
}: PriceInputProps) => {
  // The typed text is kept so "0." can be typed on the way to "0.50"; it only follows the
  // parent when the parent sets a price the text does not already show.
  const [text, setText] = useState<number | string>(centsToText(valueCents));
  if (textToCents(text) !== valueCents) setText(centsToText(valueCents));

  const handleChange = (val: number | string) => {
    setText(val);
    onChangeCents(textToCents(val));
  };

  return (
    <NumberInput
      description={freePriceHint(valueCents)}
      inputWrapperOrder={['label', 'input', 'description', 'error']}
      {...props}
      value={text}
      placeholder={placeholder}
      onChange={handleChange}
      prefix={prefix}
      decimalScale={CURRENCY.decimals}
      fixedDecimalScale={text !== ''}
      min={0}
      allowNegative={false}
      step={1}
    />
  );
};
