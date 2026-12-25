import { expect, it, vi } from 'vitest';

const loader = vi.hoisted(() => ({ setWasmUrl: vi.fn(), setWasmFallbackUrl: vi.fn() }));
vi.mock('@rive-app/react-canvas', () => ({ RuntimeLoader: loader, useRive: vi.fn() }));

it('loads the Rive player from this app only, never from a public website', async () => {
  await import('../riveRuntime');
  expect(loader.setWasmUrl).toHaveBeenCalledOnce();
  expect(loader.setWasmUrl.mock.calls[0][0]).toMatch(/^\/(?!\/).*rive\.wasm/);
  expect(loader.setWasmFallbackUrl).toHaveBeenCalledExactlyOnceWith(null);
});
