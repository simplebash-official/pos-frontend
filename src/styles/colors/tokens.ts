import { PAPER } from './palette';

/**
 * Surfaces, text, borders and the few pictures that change with the theme. `darkTokens` must hold
 * every key of `lightTokens`: a colour that exists in one theme only does not compile.
 */
export const lightTokens = {
  // Surfaces
  '--bg-app': '#F5F5F7',
  '--bg-sidebar': '#FAFAFA',
  '--bg-card': '#FFFFFF',
  '--bg-hover': '#F8F9FA',
  '--bg-active': '#F1F3F5',

  // Borders
  '--border': '#E5E5E8',
  '--border-strong': '#D4D4D8',

  // Text
  '--text-primary': '#18181B',
  '--text-secondary': '#6E6E73',
  '--text-muted': '#A1A1A6',

  // Matched text inside a search result.
  '--search-highlight-bg': 'var(--mantine-color-amber-2)',
  '--search-highlight-text': 'var(--text-primary)',

  // Brand panel of the sign-in / onboarding screens, styled as a shop counter:
  // till green (money, "sale complete") with receipt-amber price tags on top.
  '--brand-grad-from': '#064E3B',
  '--brand-grad-via': '#047857',
  '--brand-grad-to': '#10B981',
  '--brand-grid-line': 'rgba(255, 255, 255, 0.07)',
  '--brand-accent': '#FBBF24',
  '--brand-accent-on': '#1C1917',
  '--receipt-paper': '#FFFDF7',
  '--receipt-ink': '#292524',
  '--brand-chip-bg': 'rgba(12, 20, 18, 0.88)',
  '--brand-chip-border': 'transparent',
  '--auth-page-bg': 'var(--bg-card)',
  '--brand-panel-border': 'transparent',
  '--brand-on': '#FFFFFF',
  '--brand-on-muted': 'rgba(255, 255, 255, 0.78)',
  '--glass-bg': 'rgba(255, 255, 255, 0.16)',
  '--glass-border': 'rgba(255, 255, 255, 0.32)',
  '--glass-active-bg': '#FFFFFF',
  '--glass-active-text': '#18181B',

  // Dashboard: the hero's sky per part of the day, its text, and the soft colour blobs.
  '--dash-sky-morning': 'linear-gradient(135deg, #ffe1c4 0%, #ffc2cf 42%, #c8dcff 100%)',
  '--dash-ink-morning': '#2a1d3a',
  '--dash-ink-soft-morning': '#5b4a6b',
  '--dash-blob-morning-1': '#ff9a8b',
  '--dash-blob-morning-2': '#ffd36e',
  '--dash-blob-morning-3': '#9ec5ff',
  '--dash-sky-afternoon': 'linear-gradient(135deg, #a9d6ff 0%, #8fe3f0 50%, #c9f7e4 100%)',
  '--dash-ink-afternoon': '#0b2a44',
  '--dash-ink-soft-afternoon': '#2f5470',
  '--dash-blob-afternoon-1': '#5ab8ff',
  '--dash-blob-afternoon-2': '#7cf2d7',
  '--dash-blob-afternoon-3': '#ffffff',
  '--dash-sky-evening': 'linear-gradient(135deg, #3d2b8f 0%, #6a46c8 50%, #c56fb0 100%)',
  '--dash-ink-evening': '#ffffff',
  '--dash-ink-soft-evening': 'rgba(255, 255, 255, 0.78)',
  '--dash-blob-evening-1': '#ff8fb1',
  '--dash-blob-evening-2': '#7b6cff',
  '--dash-blob-evening-3': '#ffc58f',
  '--dash-glass': 'rgba(255, 255, 255, 0.35)',
  '--dash-glass-border': 'rgba(255, 255, 255, 0.55)',
  '--dash-accent-blue': '#1c7ed6',
  '--dash-accent-teal': '#0ca678',
  '--dash-accent-orange': '#f76707',
  '--dash-accent-violet': '#7048e8',
  '--dash-primary-tile': 'linear-gradient(135deg, #339af0, #4c6ef5)',
  '--dash-on-primary': '#ffffff',
  '--dash-on-primary-soft': 'rgba(255, 255, 255, 0.8)',
  '--dash-shadow': '0 1px 2px rgba(16, 24, 40, 0.04), 0 8px 24px -12px rgba(16, 24, 40, 0.12)',
  '--dash-shadow-lift':
    '0 2px 4px rgba(16, 24, 40, 0.06), 0 18px 36px -14px rgba(16, 24, 40, 0.22)',
  // Today's plan: calm tones by how soon a task wants doing (no alarm red).
  '--plan-now': '#e8590c',
  '--plan-now-bg': '#fff4e6',
  '--plan-soon': '#e67700',
  '--plan-soon-bg': '#fff9db',
  '--plan-later': '#1c7ed6',
  '--plan-later-bg': '#e7f5ff',
  // Billing screen: a cool grey page, lifted white cards and a navy total card.
  '--billing-canvas': '#EBEEF4',
  '--billing-shadow': '0 1px 2px rgba(16, 24, 40, 0.06), 0 6px 16px -8px rgba(16, 24, 40, 0.14)',
  '--billing-table-head': '#F3F5F9',
  '--billing-total-bg': '#101F3D',
  '--billing-total-pad': '12px 14px',
  '--billing-total-label': 'rgba(255, 255, 255, 0.72)',
  '--billing-total-ink': '#FFFFFF',
  '--billing-total-credit': '#FFD43B',
  '--billing-total-refund': '#FFA94D',
  // Calculator keys: number keys, the lighter top row, and the glassy light edge on all of them.
  '--calc-key': '#DDDDE3',
  '--calc-key-top': '#EDEDF1',
  '--calc-key-ink': 'var(--text-primary)',
  // The small round buttons around the number, quieter than the keys.
  '--calc-round': '#E6E6EB',
  '--calc-key-edge':
    'inset 0 1px 1px rgba(255, 255, 255, 0.55), inset 0 0 0 1px rgba(16, 24, 40, 0.05)',
  // Depth. Every raised thing uses one of these.
  '--shadow-sm': '0 1px 3px rgba(0, 0, 0, 0.08)',
  '--shadow-md': '0 6px 18px rgba(0, 0, 0, 0.06)',
  '--shadow-lg': '0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  '--shadow-color': 'rgba(0, 0, 0, 0.14)',
  '--glow-brand': 'rgba(34, 139, 230, 0.35)',
  '--glow-brand-soft': 'rgba(34, 139, 230, 0.15)',

  // Insets and selected rows. The row tints are solid: a sticky column must not show through.
  '--bg-inset': 'var(--bg-card)',
  '--bg-subtle': 'var(--bg-hover)',
  '--row-selected-bg': '#f7faff',
  '--row-selected-bg-alt': '#edf5fc',
  '--hero-gradient':
    'linear-gradient(145deg, var(--mantine-color-brand-8), var(--mantine-color-brand-5))',
  '--glow-logo': 'rgba(4, 120, 87, 0.3)',
  // Text and marks that sit on a filled colour, whatever the theme.
  '--splash-overlay':
    'linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(2, 44, 34, 0.25) 45%, rgba(2, 20, 16, 0.75) 100%)',
  '--splash-back-bg': 'rgba(15, 23, 42, 0.45)',
  '--splash-back-bg-active': 'rgba(15, 23, 42, 0.65)',
  '--on-accent': PAPER.sheet,
  // Behind white writing on a card that needs the person now; the same deep red in both themes.
  '--alarm-bg': 'var(--mantine-color-error-8)',
  // Text on a pale filled colour (lime, yellow, amber).
  '--on-accent-dark': '#141414',
  '--mask-solid': PAPER.ink,
  '--paper': PAPER.sheet,
  '--paper-ink': PAPER.ink,
};

export const darkTokens: Record<keyof typeof lightTokens, string> = {
  // Surfaces
  '--bg-app': 'var(--mantine-color-body)',
  '--bg-sidebar': 'var(--mantine-color-dark-8)',
  '--bg-card': 'var(--mantine-color-default)',
  '--bg-hover': 'var(--mantine-color-default-hover)',
  '--bg-active': 'var(--mantine-color-dark-5)',

  // Borders
  '--border': 'var(--mantine-color-default-border)',
  '--border-strong': 'var(--mantine-color-dark-4)',

  // Text
  '--text-primary': 'var(--mantine-color-text)',
  '--text-secondary': 'var(--mantine-color-dimmed)',
  '--text-muted': 'var(--mantine-color-placeholder)',

  // A translucent amber wash rather than a solid one: a filled amber block is
  // far too bright against a dark surface, and light text on it fails contrast.
  '--search-highlight-bg': 'rgba(250, 196, 25, 0.18)',
  '--search-highlight-text': 'var(--mantine-color-amber-3)',

  // A deep, muted forest green: still the brand's green, but dark and low in saturation
  // like the app's charcoal surfaces, so it sits calmly next to them.
  '--brand-grad-from': '#0F1F1A',
  '--brand-grad-via': '#132C24',
  '--brand-grad-to': '#1A4234',
  '--brand-grid-line': 'rgba(255, 255, 255, 0.045)',
  '--brand-panel-border': 'rgba(255, 255, 255, 0.07)',
  '--brand-accent': '#F59E0B',
  '--brand-accent-on': '#1C1917',
  '--receipt-paper': '#ECE8DF',
  '--receipt-ink': '#1C1917',
  // Frosted glass: a dark slip would vanish on the dark panel.
  '--brand-chip-bg': 'rgba(255, 255, 255, 0.08)',
  '--brand-chip-border': 'rgba(255, 255, 255, 0.14)',
  // The app's own dark page colour, so the inputs and text look as they do everywhere else.
  '--auth-page-bg': 'var(--bg-app)',
  '--brand-on': '#FFFFFF',
  '--brand-on-muted': 'rgba(255, 255, 255, 0.72)',
  '--glass-bg': 'rgba(255, 255, 255, 0.08)',
  '--glass-border': 'rgba(255, 255, 255, 0.16)',
  '--glass-active-bg': 'var(--mantine-color-dark-6)',
  '--glass-active-text': 'var(--mantine-color-text)',

  '--dash-sky-morning': 'linear-gradient(135deg, #4a2638 0%, #3a2c5a 50%, #1b3358 100%)',
  '--dash-ink-morning': '#fff4ec',
  '--dash-ink-soft-morning': 'rgba(255, 244, 236, 0.75)',
  '--dash-blob-morning-1': '#ff7a6b',
  '--dash-blob-morning-2': '#ffb84d',
  '--dash-blob-morning-3': '#5b8cff',
  '--dash-sky-afternoon': 'linear-gradient(135deg, #0b3a66 0%, #0d5368 55%, #0f4a46 100%)',
  '--dash-ink-afternoon': '#eaf7ff',
  '--dash-ink-soft-afternoon': 'rgba(234, 247, 255, 0.75)',
  '--dash-blob-afternoon-1': '#2f9bff',
  '--dash-blob-afternoon-2': '#2fe0c0',
  '--dash-blob-afternoon-3': '#8fd3ff',
  '--dash-sky-evening': 'linear-gradient(135deg, #140e3a 0%, #2b1760 55%, #4a1d55 100%)',
  '--dash-ink-evening': '#ffffff',
  '--dash-ink-soft-evening': 'rgba(255, 255, 255, 0.72)',
  '--dash-blob-evening-1': '#c04dff',
  '--dash-blob-evening-2': '#5a4dff',
  '--dash-blob-evening-3': '#ff6fa0',
  '--dash-glass': 'rgba(255, 255, 255, 0.08)',
  '--dash-glass-border': 'rgba(255, 255, 255, 0.14)',
  '--dash-accent-blue': '#4dabf7',
  '--dash-accent-teal': '#38d9a9',
  '--dash-accent-orange': '#ffa94d',
  '--dash-accent-violet': '#9775fa',
  '--dash-primary-tile': 'linear-gradient(135deg, #1c7ed6, #4263eb)',
  '--dash-on-primary': '#ffffff',
  '--dash-on-primary-soft': 'rgba(255, 255, 255, 0.8)',
  '--dash-shadow': '0 1px 2px rgba(0, 0, 0, 0.3), 0 8px 24px -12px rgba(0, 0, 0, 0.5)',
  '--dash-shadow-lift': '0 2px 4px rgba(0, 0, 0, 0.35), 0 18px 36px -14px rgba(0, 0, 0, 0.7)',
  '--plan-now': '#ffa94d',
  '--plan-now-bg': 'rgba(255, 169, 77, 0.12)',
  '--plan-soon': '#ffd43b',
  '--plan-soon-bg': 'rgba(255, 212, 59, 0.1)',
  '--plan-later': '#74c0fc',
  '--plan-later-bg': 'rgba(116, 192, 252, 0.1)',
  '--billing-canvas': 'var(--bg-app)',
  '--billing-shadow': 'none',
  '--billing-table-head': 'var(--bg-hover)',
  '--billing-total-bg': 'transparent',
  '--billing-total-pad': '2px 0',
  '--billing-total-label': 'var(--text-secondary)',
  '--billing-total-ink': 'var(--mantine-color-blue-6)',
  '--billing-total-credit': 'var(--mantine-color-amber-7)',
  '--billing-total-refund': 'var(--mantine-color-orange-8)',

  '--calc-key': '#55565B',
  '--calc-key-top': '#717277',
  '--calc-key-ink': '#FFFFFF',
  '--calc-round': '#3B3C40',
  '--calc-key-edge':
    'inset 0 1px 1px rgba(255, 255, 255, 0.22), inset 0 0 0 1px rgba(255, 255, 255, 0.05)',

  '--shadow-sm': '0 1px 3px rgba(0, 0, 0, 0.4)',
  '--shadow-md': '0 6px 18px rgba(0, 0, 0, 0.45)',
  '--shadow-lg': '0 20px 25px -5px rgba(0, 0, 0, 0.55), 0 10px 10px -5px rgba(0, 0, 0, 0.3)',
  '--shadow-color': 'rgba(0, 0, 0, 0.45)',
  '--glow-brand': 'rgba(34, 139, 230, 0.45)',
  '--glow-brand-soft': 'rgba(34, 139, 230, 0.2)',

  '--bg-inset': 'var(--mantine-color-dark-7)',
  '--bg-subtle': 'var(--mantine-color-dark-6)',
  '--row-selected-bg': 'var(--mantine-color-dark-6)',
  '--row-selected-bg-alt': 'var(--mantine-color-dark-5)',
  '--hero-gradient':
    'linear-gradient(145deg, var(--mantine-color-brand-8), var(--mantine-color-brand-5))',
  '--glow-logo': 'rgba(4, 120, 87, 0.3)',
  '--splash-overlay':
    'linear-gradient(180deg, rgba(0, 0, 0, 0.3) 0%, rgba(2, 20, 16, 0.55) 45%, rgba(0, 0, 0, 0.9) 100%)',
  '--splash-back-bg': 'rgba(0, 0, 0, 0.55)',
  '--splash-back-bg-active': 'rgba(0, 0, 0, 0.55)',
  '--on-accent': PAPER.sheet,
  '--alarm-bg': 'var(--mantine-color-error-8)',
  '--on-accent-dark': '#141414',
  '--mask-solid': PAPER.ink,
  '--paper': PAPER.sheet,
  '--paper-ink': PAPER.ink,
};

/** The set-up log window is a terminal: dark in both themes. */
export const consoleInk = {
  '--console-bg': '#0a0f1d',
  '--console-bar': '#131b2e',
  '--console-border': 'rgba(255, 255, 255, 0.12)',
  '--console-line': 'rgba(255, 255, 255, 0.08)',
  '--console-chip': 'rgba(255, 255, 255, 0.05)',
  '--console-text': '#e2e8f0',
  '--console-text-bright': '#f1f5f9',
  '--console-title': '#cbd5e1',
  '--console-muted': '#94a3b8',
  '--console-dim': '#64748b',
  '--console-info': '#38bdf8',
  '--console-ok': '#2dd4bf',
  '--console-error': '#f87171',
  '--console-dot-close': '#ff5f56',
  '--console-dot-min': '#ffbd2e',
  '--console-dot-max': '#27c93f',
};
