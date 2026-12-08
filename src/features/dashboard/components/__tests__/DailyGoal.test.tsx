/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MantineProvider } from '@mantine/core';
import { MemoryRouter } from 'react-router-dom';
import { MotionGlobalConfig } from 'framer-motion';
import { GoalRing } from '../GoalRing';
import { goalNudge } from '../../lib/goal';
import { GoalSetupCard } from '../GoalSetupCard';

const save = { mutate: vi.fn(), isPending: false };
vi.mock('@/features/settings', () => ({ useSaveDailyGoal: () => save }));

describe('goalNudge', () => {
  it('celebrates a reached goal, says "Only" once close, and the plain amount before that', () => {
    expect(goalNudge(10_000, 0)).toBe('Goal reached!');
    expect(goalNudge(15_000, 0)).toBe('Goal reached!');
    expect(goalNudge(8_000, 100_000)).toBe('Only Rs. 1,000.00 to go');
    expect(goalNudge(7_999, 100_100)).toBe('Rs. 1,001.00 to go');
    expect(goalNudge(0, 500_000)).toBe('Rs. 5,000.00 to go');
  });
});

describe('daily goal cards', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    MotionGlobalConfig.skipAnimations = true;
    save.mutate.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const render = async (ui: ReactNode) => {
    await act(async () => {
      root.render(
        <MantineProvider env="test">
          <MemoryRouter>{ui}</MemoryRouter>
        </MantineProvider>
      );
    });
  };
  const button = (text: string) =>
    [...document.querySelectorAll('button')].find((b) => b.textContent === text);

  it('shows the server progress and the change link only to whoever may change it', async () => {
    await render(
      <GoalRing
        todaySalesCents={400_000}
        goalCents={500_000}
        progressBasisPoints={8_000}
        remainingCents={100_000}
        canChange={false}
      />
    );
    const text = document.body.textContent;
    expect(text).toContain('80%');
    expect(text).toContain('Rs. 4,000.00 of Rs. 5,000.00');
    expect(text).toContain('Only Rs. 1,000.00 to go');
    expect(button('Change the goal')).toBeUndefined();

    await render(
      <GoalRing
        todaySalesCents={400_000}
        goalCents={500_000}
        progressBasisPoints={8_000}
        remainingCents={100_000}
        canChange
      />
    );
    expect(button('Change the goal')).toBeDefined();
  });

  it('saves the suggested goal in one tap', async () => {
    await render(<GoalSetupCard suggestedGoalCents={180_000} />);
    const use = button('Use Rs. 1,800.00');
    expect(use).toBeDefined();
    await act(async () => use?.click());
    expect(save.mutate).toHaveBeenCalledWith(180_000);
  });

  it('offers no suggestion when there is none, and no save until an amount is typed', async () => {
    await render(<GoalSetupCard suggestedGoalCents={null} />);
    expect(document.body.textContent).not.toContain('Use Rs.');
    expect(button('Save')?.disabled).toBe(true);
  });
});
