import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Text, rem } from '@mantine/core';
import { IconCheck, IconLock } from '@tabler/icons-react';
import { motion } from 'framer-motion';
import { useMotionPresets } from '@/shared/motion';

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
  /** Leave out the corner tick; the blue border and tint still show the chosen card. */
  hideTick?: boolean;
  /** A centred tile, the icon in a circle above the name, for a few options side by side. */
  stacked?: boolean;
}

/** One option of a `ChoiceGroup`. The tick pops in when it is chosen. */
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
  hideTick,
  stacked,
}: ChoiceCardProps) => {
  const { pop, transition } = useMotionPresets();
  const footerId = useId();
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      aria-describedby={footer ? footerId : undefined}
      disabled={!allowed}
      className={stacked ? 'choice-card choice-tile' : 'choice-card'}
      // A footer lifts the name to the top of the card, beside the tick, so room is kept for it.
      style={{
        minHeight: stacked ? rem(112) : tall ? rem(56) : rem(44),
        paddingRight: footer && !hideTick ? rem(28) : undefined,
      }}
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
      {/* The tick sits in the corner, outside the text's room, so choosing a card never changes how
          its text wraps and the card does not need a column of its own for it. */}
      <span
        aria-hidden
        style={{
          position: 'absolute',
          top: rem(6),
          right: rem(6),
          display: 'flex',
          color: 'var(--mantine-primary-color-filled)',
        }}
      >
        {selected && !hideTick && (
          <motion.span
            initial={pop.initial}
            animate={pop.animate}
            transition={transition}
            style={{ display: 'flex' }}
          >
            <IconCheck size={16} />
          </motion.span>
        )}
      </span>
    </button>
  );
};
