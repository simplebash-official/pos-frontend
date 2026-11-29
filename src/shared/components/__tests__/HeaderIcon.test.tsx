/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionGlobalConfig } from 'framer-motion';
import { HeaderIcon } from '../HeaderIcon';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;

let mockReduceMotion = false;
vi.mock('framer-motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('framer-motion')>()),
  useReducedMotion: () => mockReduceMotion,
}));

let root: Root;
const host = document.createElement('div');
const render = (ui: React.ReactNode) => act(() => root.render(ui));

afterEach(() => {
  act(() => root.unmount());
  mockReduceMotion = false;
});

describe('HeaderIcon', () => {
  it('fills the button with a motion layer that names its gesture', () => {
    root = createRoot(host);
    render(
      <HeaderIcon move="hop">
        <svg data-testid="glyph" />
      </HeaderIcon>
    );
    const layer = host.querySelector('.header-icon-motion');
    expect(layer?.getAttribute('data-move')).toBe('hop');
    expect(layer?.querySelector('.header-icon-glyph [data-testid="glyph"]')).not.toBeNull();
  });

  it('shows only the new icon after the state flips', () => {
    root = createRoot(host);
    render(
      <HeaderIcon move="wiggle" swapKey="on">
        <svg data-testid="on" />
      </HeaderIcon>
    );
    render(
      <HeaderIcon move="wiggle" swapKey="off">
        <svg data-testid="off" />
      </HeaderIcon>
    );
    expect(host.querySelector('[data-testid="off"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="on"]')).toBeNull();
  });
});
