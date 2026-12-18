# smoky-mountain-backdrop

A cozy pixel-art Tennessee mountain forest drawn behind the Claude app: layered blue ridges, pines and broadleaf trees, mist, and a little cabin with smoke from its chimney. The sky follows the clock.

![Eight days: each season, and the turn from one to the next, with the sun and moon crossing the sky](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/seasons-cycle.gif)

| Sunrise (6:00) | Noon (12:00) |
| --- | --- |
| ![Sunrise](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/sunrise.png) | ![Noon](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/noon.png) |

| Sunset (17:50) | Midnight (0:00) |
| --- | --- |
| ![Sunset](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/sunset.png) | ![Midnight](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/midnight.png) |

## What it does

- **The sun and moon follow the clock.** The sun rises above the cabin on the left at 6:00, stands top center at 12:00 and sets on the right at 18:00. The moon takes the same path through the night, top center at 0:00. Each rises from behind the far ridge and sinks behind it over 45 minutes, so around 6:00 and 18:00 one is setting on the right while the other comes up on the left. Around midday and midnight they pass behind the chat column.
- **Real moon phases.** The moon is drawn in tonight's phase, worked out from the date with no network access: new, crescent, quarter, gibbous, full and back, as seen from the northern hemisphere. A new moon still shows as a faint disc.

  ![The eight moon phases](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/moon-phases.png)

- **Seasons.** The land follows the calendar: blossom and wildflowers in spring, deep green in summer, red and gold hills in autumn, with the color carrying back through the haze to the farther ridges, snow on the ground, the roof and the pines in winter. The broadleaf trees among the pines leaf out pale green in spring, turn gold, red and orange in autumn, and stand bare and twiggy in winter, with snow along their limbs and clinging to their trunks. Seasons start on 1 March, June, September and December (northern hemisphere) and blend in over two weeks, one week either side. Sunrise and sunset stay at 6:00 and 18:00 all year.

  ![Spring, summer, autumn and winter](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/seasons.png)

- **Placed to stay in view.** The app's sidebars cover the picture's edges and the chat column covers its middle, so the cabin and the rising sun and moon sit about a fifth of the way into a 16:10 window from the left, the strip that shows whichever sidebars are open.
- **Wide screens.** The scene is drawn 32:9. A 16:10 window shows its middle, and wider windows show more forest and ridges to each side, up to all of it on a 32:9 screen.

  ![The whole scene at 32:9](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/wide.png)

- **Sunrise and sunset colors.** The sky, ridges and clouds blend from night through twilight, pink and orange, and golden hour to full day, and back again in the evening. Stars, fireflies and the cabin's lamp fade in as it gets dark.
- **Updates every minute**, on the minute, by the computer's local time. Each update is one cheap redraw of a still picture.
- **Moves a little each minute.** Nothing is animated between updates, but each minute's picture differs from the last: clouds drift across, the far ones at half the pace; mist slides along the hollows; the stars turn about the sky together with the moon, and a few twinkle fainter; chimney smoke rises; fireflies come and go; the cabin window flickers; snow falls in winter, and a few leaves in autumn or petals in spring drop from the broadleaf trees. Now and then on a dark night there is a shooting star, for one minute.

  ![Fifty minutes in each season, one frame a minute](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/minute-by-minute.gif)

- **Keeps the app's colors.** Only the backdrop is set: no color theme and no light/dark override.
- **Light on the GPU.** Each picture is a still vector image, and panels keep their own color at 85% opacity with no blur, so the scene shows through faintly. Frosted, blurred panels over a backdrop are what load an integrated GPU. The app blurs the scene behind its two sidebars by itself, whatever the mod asks for (seen in Claude Desktop 19.39161.1 on Windows; later versions may differ), so only the chat area shows it sharp. The mod has no setting for that.
- **A little different each time.** Clouds, stars and fireflies land in new places whenever the mod loads.

## Install

```
/plugin install smoky-mountain-backdrop --marketplace NerdyGriffin/claude-plugins
```

See the [repository README](../../README.md#install) for the shell and desktop app routes.

## Tweaking it

Everything is in `hooks/`:

- Two settings, in the app's config menu under this mod: **Seconds between redraws** (60 by default; measured on an integrated GPU, every second roughly doubles GPU use and takes about half a processor core) and **Motion** (real speed, or one step per redraw).
- `register.tsx`: the `glass` setting controls the panels: raise `blur` or lower `opacity` for a frosted look, at a GPU cost.
- `scene/scene.mjs`: builds the picture on a 640×180 pixel grid (32:9) for a time of day. The `scene` folder is a git submodule, [smoky-mountain-scene](https://github.com/NerdyGriffin/smoky-mountain-scene), which other hosts use too: edit it there, and Dependabot opens a pull request here with the new version. The pictures on this page come from that repository too, and always show its newest scene. Installing needs Claude Code 2.1.295 or later, which fetches the submodule. The mod has no `version` in its `plugin.json` on purpose: its version is then the commit, so a merged scene update reaches installed copies on their next plugin update without a version bump. `CORE` is the middle stretch a 16:10 window shows, and `OFF` is where it starts.
  - `TIMELINE` lists which look is reached at which minute of the day; `SUNRISE_MIN` and `SUNSET_MIN` are when the sun and moon trade places.
  - `NIGHT`, `TWILIGHT`, `SUNRISE`, `GOLDEN` and `DAY` hold every color.
  - `SEASON_STARTS` and `BLEND_DAYS` set when each season starts and how long it takes to blend in; `LANDS` and `BARE` hold the seasons' land colors. For the southern hemisphere, shift the seasons in `SEASON_STARTS` by two.
  - `HARDWOODS` lists the broadleaf trees (position, size and autumn color); `SPOTS` lists the pines.
  - `moonPhase` works out the phase from the date; `moon` draws it. For a southern-hemisphere view, make the scene with `create({ hemisphere: 'south' })`.
  - What moves each minute: `CLOUD_LOOP` and the `nearDx`, `farDx` and `mistDx` lines in `scene()` set the cloud and mist pace; `STARS` and `STAR_REACH` the star field, and `TWINKLE` how faint a twinkling star goes; `smokeAt` the smoke; `FLAKES` and `DRIFTERS` the snow, leaves and petals; `pick` is the per-minute dice for twinkles, fireflies, the window and shooting stars.
  - `CABIN` is the cabin's horizontal position, and `ARC` is how far either side of center the sun and moon rise and set.

## License

[MIT](../../LICENSE)
