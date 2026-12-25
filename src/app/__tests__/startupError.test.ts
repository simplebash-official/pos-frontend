// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { showStartupError } from '../startupError';

describe('showStartupError', () => {
  afterEach(() => document.body.replaceChildren());

  it('replaces the blank page with what happened and a Reload button', () => {
    const container = document.createElement('div');
    document.body.appendChild(container);

    showStartupError(container);

    expect(container.getAttribute('role')).toBe('alert');
    expect(container.textContent).toContain('The app could not start');
    expect(container.querySelector('button')?.textContent).toBe('Reload');
  });
});
