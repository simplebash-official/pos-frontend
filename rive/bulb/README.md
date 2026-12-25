# The dashboard bulb

Everything about the bulb is in this folder:

- `scene.rml` is the source: drawing, skeleton, inputs and every movement. Edit it by hand (see
  `AGENTS.md`).
- `bulb.riv` is the published copy, the only file the app plays. Never edit it.
- `check.html` plays every movement. Run `npm run dev`, then open `/rive/bulb/check.html`. It uses the
  same `bulb.riv` and player as the app, and is not part of the built app.
- `build/` is temporary output.

## Publish

```bash
npm run rive:bulb
```

Needs the Rive CLI (`~/.rive/bin`) on your PATH and signed in. On the Free plan the file carries the
Rive splash screen and each publish uses one of 50 a month. After upgrading, run it again: the
splash is gone and no code changes.

## Inputs (view model `Bulb`)

| Input               | Meaning                                                           |
| ------------------- | ----------------------------------------------------------------- |
| `mood`              | idle, evening (dozing), done (nods at a finished task)            |
| `eyes`, `joyful`    | open, happy or sleep; smile or laugh                              |
| `carrying`          | catch a box and hold it while idle                                |
| `calm`              | reduced motion: stand still                                       |
| `lookX`, `lookY`    | where the face turns (-6 to 6, -5 to 5)                           |
| `walkIn`, `stretch` | walk in and point; then stretch. Set them before the scene starts |
| `pet`, `cheer`      | triggers: wriggle; four hops with hearts. Both stop anything else |
| `point`             | trigger: point at the greeting                                    |

While idle it also sways, yawns, hops, waves shyly, looks around, or does the leg dance or the
Egyptian dance by itself: a little over half the idle loops end in one of these, picked by Rive
(`randomWeight` on the transitions; the sway is the most common, the dances the rarest). The triggers
`sway`, `yawn`, `hop`, `shy`, `lookAround`, `legDance` and `egyptianDance` play one on demand, only
while it is idle.

## Add a movement

1. Copy the `Stand` timeline and change the values you need. Keep every property it lists: a missing
   one keeps the last movement's value and the bulb gets stuck in a pose.
2. Add an `AnimationState` for it in the `Body` layer, a way in from `Hub` or `AnyState`, and a way
   back to `Hub`. Give every blend `enableEarlyExit="true"`, or a pet or cheer that lands during it is
   lost.
3. Add its input to the view model, and set it in `BulbHelper.tsx`.
4. Look at it: `rive . --screenshot=x.png --advance=30 --data=carrying=true`, then
   `rive . --verify`.
