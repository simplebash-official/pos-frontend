import { useRef } from 'react';
import { Box, Collapse, Group, Stack, Text, TextInput, ThemeIcon, rem } from '@mantine/core';
import { IconCheck, IconStack2 } from '@tabler/icons-react';
import { motion, useReducedMotion } from 'framer-motion';

import { InfoHint } from '@/shared/components/InfoHint';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { t } from '@/shared/i18n/t';
import { useMotionPresets } from '@/shared/motion';
import { ItemWarrantyButton } from './ItemWarrantyButton';
import { ONE_LINE_NAME_MAX_LENGTH, oneLineProblem, type OneLineDraft } from './jobOneLine';
import { NO_COVER } from './warranty';

export interface JobOneLineFieldProps {
  value: OneLineDraft;
  onChange: (value: OneLineDraft) => void;
  /** Say what is missing, once a save has been tried. */
  showProblem: boolean;
}

/** The "Print as one line" toggle button on a job: one name and one warranty instead of its items. */
export const JobOneLineField = ({ value, onChange, showProblem }: JobOneLineFieldProps) => {
  const isMobile = useIsMobile();
  const reduceMotion = useReducedMotion();
  const { pop, transition } = useMotionPresets();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const problem = showProblem ? oneLineProblem(value) : null;
  const on = value !== null;

  const toggle = () => {
    onChange(on ? null : { name: '', warranty: NO_COVER });
    if (on) return;
    // After the reveal, so the whole control is scrolled into view.
    setTimeout(() => {
      if (!isMobile) inputRef.current?.focus({ preventScroll: true });
      rootRef.current?.scrollIntoView({ block: 'nearest' });
    }, 200);
  };

  return (
    <Box
      ref={rootRef}
      pt="sm"
      // The margin brings the Save button under it into view as well.
      style={{ borderTop: '1px solid var(--border)', scrollMarginBottom: 80 }}
    >
      <Box pos="relative">
        {/* `.choice-card` brings the hover, the blue "on" look, the focus ring and the press. */}
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={t('Print as one line')}
          className="choice-card"
          style={{ padding: rem(12), justifyContent: 'space-between' }}
          onClick={toggle}
        >
          <ThemeIcon size={40} variant={on ? 'filled' : 'default'}>
            <IconStack2 size={22} />
          </ThemeIcon>
          <span
            aria-hidden
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: rem(22),
              height: rem(22),
              flexShrink: 0,
              borderRadius: '50%',
              border: `2px solid ${on ? 'var(--mantine-primary-color-filled)' : 'var(--border-strong)'}`,
              background: on ? 'var(--mantine-primary-color-filled)' : 'transparent',
              color: 'var(--on-accent)',
            }}
          >
            {on && (
              <motion.span
                initial={pop.initial}
                animate={pop.animate}
                transition={transition}
                style={{ display: 'flex' }}
              >
                <IconCheck size={14} stroke={3} />
              </motion.span>
            )}
          </span>
        </button>
        {/* On top of the button, not in it: a button cannot hold the "i", which is one too. A click
            on the title still reaches the switch underneath. */}
        <Group
          gap={6}
          wrap="nowrap"
          style={{
            position: 'absolute',
            insetBlock: 0,
            left: `calc(${rem(52)} + var(--mantine-spacing-sm))`,
            right: `calc(${rem(34)} + var(--mantine-spacing-sm))`,
            pointerEvents: 'none',
          }}
        >
          <Text size="sm" fw={700} style={{ minWidth: 0 }}>
            {t('Print as one line')}
          </Text>
          <span style={{ display: 'flex', pointerEvents: 'auto' }}>
            <InfoHint
              label={t('Print as one line')}
              text={t(
                'One name and one warranty on the bill and job slip. Stock and profit keep every item.'
              )}
            />
          </span>
        </Group>
      </Box>

      <Collapse expanded={on} transitionDuration={reduceMotion ? 0 : 150}>
        {value !== null && (
          <Stack gap="sm" pt="sm">
            <TextInput
              ref={inputRef}
              label={t('Name on the bill')}
              required
              placeholder={t('What the customer will see')}
              maxLength={ONE_LINE_NAME_MAX_LENGTH}
              value={value.name}
              onChange={(event) => onChange({ ...value, name: event.currentTarget.value })}
              // Inside the ticket form, Enter must not save the whole ticket.
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault();
              }}
              styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
            />
            <ItemWarrantyButton
              value={value.warranty}
              onChange={(warranty) => onChange({ ...value, warranty })}
              readOnly={false}
            />
            {problem !== null && (
              <Text size="sm" c="error" role="alert">
                {problem}
              </Text>
            )}
          </Stack>
        )}
      </Collapse>
    </Box>
  );
};
