/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { installDrawerTestEnv } from '@/shared/components/drawer/testEnv';
import { TestHarness } from '@/shared/components/drawer/TestHarness';
import { SpotlightModal } from '../SpotlightModal';
import { SpotlightFeatureList, SpotlightNextButton } from '../SpotlightParts';
import { SpotlightStage } from '../SpotlightStage';

installDrawerTestEnv();

describe('SpotlightModal', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onClose = vi.fn();
  const onClosed = vi.fn();

  const Host = () => {
    const [step, setStep] = useState(0);
    const [opened, setOpened] = useState(true);
    return (
      <SpotlightModal
        opened={opened}
        onClose={() => {
          onClose();
          setOpened(false);
        }}
        onClosed={onClosed}
        layout="stacked"
        steps={{ current: step, count: 2 }}
        stage={
          <SpotlightStage variant="fade" height={200} grid sparkles>
            <span>{`picture ${step}`}</span>
          </SpotlightStage>
        }
        eyebrow="New"
        title={step === 0 ? 'First title' : 'Second title'}
        description="What this is for."
        actions={<SpotlightNextButton onClick={() => setStep(1)}>Next</SpotlightNextButton>}
      >
        <SpotlightFeatureList items={[{ icon: <i />, title: 'A thing you get' }]} />
      </SpotlightModal>
    );
  };

  const text = () => document.body.textContent ?? '';
  const dots = () => [...document.querySelectorAll('[data-testid="spotlight-steps"] > *')];

  beforeEach(async () => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    onClose.mockReset();
    onClosed.mockReset();
    await act(async () =>
      root.render(
        <TestHarness role="admin">
          <Host />
        </TestHarness>
      )
    );
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('shows the picture, the words, the body and the buttons, labelled by its title', async () => {
    await vi.waitFor(() => expect(text()).toContain('First title'));
    expect(text()).toContain('picture 0');
    expect(text()).toContain('New');
    expect(text()).toContain('What this is for.');
    expect(text()).toContain('A thing you get');
    const dialog = document.querySelector('[role="dialog"]');
    const titleId = dialog?.getAttribute('aria-labelledby');
    expect(titleId).toBeTruthy();
    expect(document.getElementById(titleId as string)?.textContent).toBe('First title');
  });

  it('marks the current step and moves on', async () => {
    await vi.waitFor(() => expect(dots()).toHaveLength(2));
    expect(dots().map((dot) => dot.hasAttribute('data-active'))).toEqual([true, false]);
    const next = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Next');
    await act(async () => next?.click());
    await vi.waitFor(() => expect(text()).toContain('Second title'));
    expect(text()).toContain('picture 1');
    expect(dots().map((dot) => dot.hasAttribute('data-active'))).toEqual([false, true]);
  });

  it('closes from its round close button, staying on screen while it leaves', async () => {
    const close = await vi.waitFor(() => {
      const button = document.querySelector<HTMLButtonElement>('button[aria-label="Close"]');
      expect(button).not.toBeNull();
      return button as HTMLButtonElement;
    });
    await act(async () => close.click());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(onClosed).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(onClosed).toHaveBeenCalledTimes(1));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
});
