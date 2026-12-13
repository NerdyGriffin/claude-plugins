# claude-plugins

Mods and plugins for [Claude Code](https://claude.com/claude-code), by NerdyGriffin. This repository is a plugin marketplace: add it once, then install whichever ones you want.

## What's here

| Plugin | What it does |
| --- | --- |
| [smoky-mountain-backdrop](plugins/smoky-mountain-backdrop/) | A cozy pixel-art Tennessee mountain forest behind the app. The sun and moon follow the clock, with sunrise and sunset colors, real moon phases and the four seasons. App colors untouched. |

![The backdrop at sunset](plugins/smoky-mountain-backdrop/docs/sunset.png)

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install smoky-mountain-backdrop --marketplace NerdyGriffin/claude-plugins
```

Answer `y` to add the marketplace, then pick a scope (user scope loads it in every session).

From a shell:

```
claude plugin install smoky-mountain-backdrop --marketplace NerdyGriffin/claude-plugins
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `NerdyGriffin/claude-plugins`, then **Add plugin**.

## Scenes

[`scenes/smoky-mountain`](scenes/smoky-mountain) is the picture behind smoky-mountain-backdrop as one self-contained file, for showing the same scene in other places, such as a desktop wallpaper.

## License

[MIT](LICENSE)
