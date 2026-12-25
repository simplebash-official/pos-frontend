// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { router } from '../router';
import { ROUTES } from '@/constants/routes';

describe('router', () => {
  it('gives every page of the signed-in app its own error screen inside the menu', () => {
    const shell = router.routes.find((route) => route.path === ROUTES.HOME);
    expect(shell?.children).toHaveLength(1);
    const pages = shell?.children?.[0];
    expect(pages?.path).toBeUndefined();
    expect(pages?.hasErrorBoundary).toBe(true);
    expect(pages?.children?.map((route) => route.path)).toContain('billing');
  });
});
