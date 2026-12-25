import { RuntimeLoader } from '@rive-app/react-canvas';
// `@rive-app/react-canvas` pins the exact `@rive-app/canvas` it was built for, so this always matches.
import wasmUrl from '@rive-app/canvas/rive.wasm?url';

// Rive downloads its player, and a second one if that fails, from a public website. Import `useRive`
// from this file, never from the package, so the only player ever used is the app's own copy.
RuntimeLoader.setWasmUrl(wasmUrl);
RuntimeLoader.setWasmFallbackUrl(null);

export { useRive, type ViewModelInstance } from '@rive-app/react-canvas';
