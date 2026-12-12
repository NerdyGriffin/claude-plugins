# smoky-mountain-backdrop

A cozy pixel-art Tennessee mountain forest drawn behind the Claude app: layered blue ridges, pines, mist, and a little cabin with smoke from its chimney.

| Day | Night |
| --- | --- |
| ![Day scene](docs/day.png) | ![Night scene](docs/night.png) |

## What it does

- **Day and night by the clock.** Day from 6AM to 6PM by the computer's own time, night otherwise. It checks on each :00 and :30, so the switch lands at 6:00 sharp.
- **Keeps the app's colors.** Only the backdrop is set: no color theme and no light/dark override.
- **Light on the GPU.** The scene is a still vector image, and panels stay fully opaque in their own color with no blur. Frosted, blurred panels over a backdrop are what load an integrated GPU.
- **A little different each time.** Clouds, stars and fireflies land in new places whenever the mod loads.

## Install

```
/plugin install smoky-mountain-backdrop --marketplace NerdyGriffin/claude-plugins
```

See the [repository README](../../README.md#install) for the shell and desktop app routes.

## Tweaking it

Everything is in `hooks/`:

- `register.tsx`: `SUNRISE_HOUR` and `SUNSET_HOUR` set when day starts and ends (24-hour clock). The `glass` setting controls the panels: raise `blur` or lower `opacity` for a frosted look, at a GPU cost.
- `scene.js`: builds the two scenes on a 240×150 pixel grid. `CABIN` is the cabin's horizontal position; the `day` and `night` palettes hold every color.

## License

[MIT](../../LICENSE)
