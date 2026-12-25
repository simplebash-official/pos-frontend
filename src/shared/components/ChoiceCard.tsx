import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Text, rem } from '@mantine/core';
import { IconLock } from '@tabler/icons-react';

export interface ChoiceGroupProps {
  /** Said by screen readers as the name of the group, e.g. "Kind of cash movement". */
  label: string;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * A "choose one" group. The arrow keys move between the options and choose the one they land
 * on, like any radio group; Tab enters and leaves the group once.
 */
export const ChoiceGroup = ({ label, children, className, style }: ChoiceGroupProps) => {
  const ref = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    const back = event.key === 'ArrowLeft' || event.key === 'ArrowUp';
    if (!forward && !back) return;
    const options = Array.from(
      ref.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)') ?? []
    );
    const at = options.indexOf(document.activeElement as HTMLButtonElement);
    if (at === -1) return;
    event.preventDefault();
    const next = options[(at + (forward ? 1 : -1) + options.length) % options.length];
    next.focus();
    next.click();
  };

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={className}
      style={style}
    >
      {children}
    </div>
  );
};

export interface ChoiceCardProps {
  label: string;
  /** One line saying what the option is for. Left out for short options such as a category. */
  hint?: string;
  icon?: ReactNode;
  selected: boolean;
  /** When false the option is shown but cannot be chosen, with a small lock. */
  allowed: boolean;
  onSelect: () => void;
  /** Extra content after the name, such as a "New" badge. */
  trailing?: ReactNode;
  /** A line under the card's text, read out as its description (what it does to profit). */
  footer?: ReactNode;
  /** Taller on a phone so a finger can hit it. */
  tall: boolean;
  /** A centred tile, the icon in a circle above the name, for a few options side by side. */
  stacked?: boolean;
  /** An extra style class for a variant of the card. */
  className?: string;
}

/**
 * One option of a `ChoiceGroup`. The blue border and tint show the chosen one; there is
 * deliberately no tick mark.
 */
export const ChoiceCard = ({
  label,
  hint,
  icon,
  selected,
  allowed,
  onSelect,
  trailing,
  footer,
  tall,
  stacked,
  className,
}: ChoiceCardProps) => {
  const footerId = useId();
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      aria-describedby={footer ? footerId : undefined}
      disabled={!allowed}
      className={['choice-card', stacked && 'choice-tile', className].filter(Boolean).join(' ')}
      style={{ minHeight: stacked ? rem(112) : tall ? rem(56) : rem(44) }}
      onClick={onSelect}
    >
      {icon && (
        <span aria-hidden className="choice-icon">
          {icon}
        </span>
      )}
      <span style={{ flex: stacked ? undefined : 1, minWidth: 0 }}>
        <Text size="sm" fw={600} component="span" style={{ display: 'block' }}>
          {label}
          {trailing}
        </Text>
        {hint && (
          <Text
            size="xs"
            c="dimmed"
            component="span"
            style={{ display: 'block', lineHeight: 1.35 }}
          >
            {hint}
          </Text>
        )}
        {footer && (
          <span id={footerId} style={{ display: 'block', marginTop: rem(4) }}>
            {footer}
          </span>
        )}
      </span>
      {!allowed && (
        <IconLock className="choice-lock" size={16} aria-hidden color="var(--text-muted)" />
      )}
    </button>
  );
};
