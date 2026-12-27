import { Tooltip } from '@mantine/core';
import type { Icon } from '@tabler/icons-react';
import { ChoiceCard, ChoiceGroup } from './ChoiceCard';

export interface PaymentMethodOption<Method extends string> {
  value: Method;
  label: string;
  icon: Icon;
  /** A short line under the name. */
  hint?: string;
  disabled?: boolean;
  /** Says why a method is switched off. */
  tooltip?: string;
}

export interface PaymentMethodPickerProps<Method extends string> {
  /** Said by screen readers as the name of the group. */
  label: string;
  value: string | null;
  options: readonly PaymentMethodOption<Method>[];
  onChange: (method: Method) => void;
  /** `tiles` stacks icon over name in one row; `compact` puts them side by side, two to a row. */
  layout: 'tiles' | 'compact';
  isMobile: boolean;
}

/** How money is paid. Every screen that asks uses this, so they all look and work the same. */
export const PaymentMethodPicker = <Method extends string>({
  label,
  value,
  options,
  onChange,
  layout,
  isMobile,
}: PaymentMethodPickerProps<Method>) => {
  const tiles = layout === 'tiles';
  return (
    <ChoiceGroup
      label={label}
      className={tiles ? undefined : 'choice-methods-compact'}
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${tiles ? options.length : 2}, minmax(0, 1fr))`,
        gap: 'var(--mantine-spacing-xs)',
      }}
    >
      {options.map(({ value: method, label: name, icon: MethodIcon, hint, disabled, tooltip }) => {
        const card = (
          <ChoiceCard
            key={method}
            label={name}
            hint={hint}
            icon={<MethodIcon size={tiles ? 22 : 17} />}
            selected={value === method}
            allowed={!disabled}
            tall={isMobile}
            stacked={tiles}
            className={tiles ? undefined : 'choice-compact'}
            onSelect={() => onChange(method)}
          />
        );
        // A disabled button gets no pointer events, so the tooltip hangs on a box around it.
        return tooltip ? (
          <Tooltip key={method} label={tooltip} position="top">
            <div style={{ display: 'flex' }}>{card}</div>
          </Tooltip>
        ) : (
          card
        );
      })}
    </ChoiceGroup>
  );
};
