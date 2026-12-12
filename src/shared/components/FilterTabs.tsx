import { useEffect, useRef, type ComponentPropsWithRef, type CSSProperties } from 'react';
import type { Icon } from '@tabler/icons-react';
import { motion } from 'framer-motion';
import { useMotionPresets } from '@/shared/motion';
import { toneText } from '@/shared/lib/tone';

/** One choice in a `FilterTabs` strip. */
export interface FilterTab<V extends string> {
  value: V;
  label: string;
  /** Shown as a pill beside the label; `undefined` shows none. */
  count: number | undefined;
  icon: Icon;
  /** The choice's own Mantine colour: its icon, its count and the highlight behind it. */
  tone: string;
}

/** Hands a tab's colour to `.filter-tab` in global.css. */
const toneVars = (tone: string) =>
  ({
    '--tab': `var(--mantine-color-${tone}-filled)`,
    '--tab-soft': `var(--mantine-color-${tone}-light)`,
    '--tab-text': toneText(tone),
  }) as CSSProperties;

/** The coloured highlight behind the chosen tab; it glides from tab to tab. */
const TabHighlight = ({ layoutId }: { layoutId: string }) => {
  const { transition } = useMotionPresets();
  return (
    <motion.span
      layoutId={layoutId}
      className="filter-tab-highlight"
      // framer keeps the corners true while it stretches only when the radius is set here.
      style={{ borderRadius: 'var(--mantine-radius-default)' }}
      transition={transition}
    />
  );
};

type FilterTabButtonProps = Omit<ComponentPropsWithRef<'button'>, 'type' | 'style'> & {
  active: boolean;
  tone: string;
  /** The strip's `layoutId`, so the highlight glides onto this button too. */
  layoutId: string;
};

/**
 * One tab of the strip. Exported for a tab the strip's owner builds itself, such as a
 * menu target placed in `FilterTabs`' children; it forwards the ref and props a menu sets.
 */
export const FilterTabButton = ({
  active,
  tone,
  layoutId,
  children,
  ...props
}: FilterTabButtonProps) => (
  <button
    {...props}
    type="button"
    className="filter-tab"
    style={toneVars(tone)}
    aria-pressed={active}
  >
    {active && <TabHighlight layoutId={layoutId} />}
    {children}
  </button>
);

interface FilterTabsProps<V extends string> {
  tabs: readonly FilterTab<V>[];
  /** The chosen value. It may be one that a child (such as a "More" menu) offers instead. */
  value: string;
  onChange: (value: V) => void;
  ariaLabel: string;
  /** Unique per screen, so two strips never trade highlights. */
  layoutId: string;
  /** Draws a line under the strip because something else sits below it in the same card. */
  divider: boolean;
  /** Extra tabs at the end of the strip, built with `FilterTabButton`. */
  children?: React.ReactNode;
}

/**
 * A recessed strip of filter choices, each in its own colour, with one tinted highlight that
 * glides behind the chosen one. On a narrow screen it scrolls sideways and keeps the chosen tab
 * in view.
 */
export const FilterTabs = <V extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
  layoutId,
  divider,
  children,
}: FilterTabsProps<V>) => {
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chosen = stripRef.current?.querySelector('[aria-pressed="true"]');
    // jsdom has no scrollIntoView.
    chosen?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [value]);

  return (
    // `layoutScroll` keeps the gliding highlight right when this row is scrolled.
    <motion.div
      layoutScroll
      ref={stripRef}
      className="filter-tabs"
      data-divider={divider || undefined}
      role="group"
      aria-label={ariaLabel}
    >
      {tabs.map((tab) => (
        <FilterTabButton
          key={tab.value}
          tone={tab.tone}
          layoutId={layoutId}
          active={tab.value === value}
          onClick={() => onChange(tab.value)}
        >
          <tab.icon size={18} className="filter-tab-icon" />
          <span>{tab.label}</span>
          {tab.count !== undefined && (
            <span className="filter-tab-count" data-empty={tab.count === 0 || undefined}>
              {tab.count}
            </span>
          )}
        </FilterTabButton>
      ))}
      {children}
    </motion.div>
  );
};
