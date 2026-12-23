# The dashboard bulb

`scene.rml` is the source: drawing, skeleton, inputs and every movement. The app plays the published
copy, `src/assets/rive/bulb.riv`. Edit `scene.rml` by hand (see `AGENTS.md`), never the `.riv`.

## Publish

```bash
npm run rive:bulb
```

Needs the Rive CLI (`~/.rive/bin`) on your PATH and signed in. On the Free plan the file carries the
Rive splash screen and each publish uses one of 50 a month. After upgrading, run it again: the
splash is gone and no code changes.

## Inputs (view model `Bulb`)

| Input            | Meaning                                             |
| ---------------- | --------------------------------------------------- |
| `mood`           | idle, morning, evening, done, goal                  |
| `eyes`, `joyful` | open, happy or sleep; smile or laugh                |
| `cheering`       | hop and burst hearts, once                          |
| `carrying`       | catch a box and hold it while idle                  |
| `dancing`        | leg dance, over and over, while idle                |
| `egyptian`       | Egyptian dance with gold bands, while idle          |
| `calm`           | reduced motion: stand still                         |
| `lookX`, `lookY` | where the face turns (-6 to 6, -5 to 5)             |
| `walkIn`         | walk in and point; read once, when the scene starts |
| `pet`, `point`   | one-off actions                                     |

While idle it also yawns, hops, waves shyly or looks around by itself: each idle loop ends in one of
these about half the time, picked by Rive (`randomWeight` on the transitions). The triggers `yawn`,
`hop`, `shy` and `lookAround` play one on demand, only while it is idle.

## Add a movement

1. Copy the `Stand` timeline and change the values you need. Keep every property it lists: a missing
   one keeps the last movement's value and the bulb gets stuck in a pose.
2. Add an `AnimationState` for it in the `Body` layer, a way in from `Hub` or `AnyState`, and a way
   back to `Hub`.
3. Add its input to the view model, and set it in `BulbHelper.tsx`.
4. Look at it: `rive . --screenshot=x.png --advance=30 --data=carrying=true`, then
   `rive . --verify`.
