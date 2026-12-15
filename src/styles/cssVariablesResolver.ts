import { CSSVariablesResolver } from '@mantine/core';

import { SPRING_EASE, SPRING_EASE_BOUNCE } from '@/shared/motion';
import { consoleInk, darkTokens, helperInk, lightTokens, tintVariables } from '@/styles/colors';

/**
 * Publishes the colours of `styles/colors` as CSS variables, so switching color scheme only flips
 * values and no component changes.
 *
 * The Mantine semantic vars are re-pointed at the same tokens so built-in
 * Mantine components (Paper, Table, Input, …) pick up the palette too.
 */
/** Mantine's scheme-adaptive semantic vars, expressed in terms of the tokens above. */
const semanticVars: Record<string, string> = {
  '--mantine-color-body': 'var(--bg-app)',
  '--mantine-color-default': 'var(--bg-card)',
  '--mantine-color-default-hover': 'var(--bg-hover)',
  '--mantine-color-default-border': 'var(--border)',
  '--mantine-color-text': 'var(--text-primary)',
  '--mantine-color-default-color': 'var(--text-primary)',
  '--mantine-color-dimmed': 'var(--text-secondary)',
  '--mantine-color-placeholder': 'var(--text-muted)',
  '--mantine-color-table-hover-color': 'var(--bg-hover)',
  '--table-hover-color': 'var(--bg-hover)',
  '--mantine-color-table-striped-color': 'var(--bg-hover)',
  '--table-striped-color': 'var(--bg-hover)',
};

/** Input errors use the same red as every other error, in both themes. */
const inputErrorVar = { '--mantine-color-error': 'var(--mantine-color-error-text)' };

export const mantineCssVariableResolver: CSSVariablesResolver = () => ({
  variables: {
    //  variables that do not depend on color scheme
    ...helperInk,
    ...consoleInk,
    // Spring easings for CSS transitions that move something (see shared/motion/springEasing.ts).
    '--ease-spring': SPRING_EASE,
    '--ease-spring-bounce': SPRING_EASE_BOUNCE,
  },
  light: {
    ...lightTokens,
    ...tintVariables('light'),
    ...inputErrorVar,
    ...semanticVars,
  },
  dark: {
    ...darkTokens,
    ...tintVariables('dark'),
    ...inputErrorVar,
  },
});
