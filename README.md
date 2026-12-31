# claude-plugins

Mods and plugins for [Claude Code](https://claude.com/claude-code), by NerdyGriffin. This repository is a plugin marketplace: add it once, then install whichever ones you want.

## What's here

| Plugin | What it does |
| --- | --- |
| [smoky-mountain-backdrop](plugins/smoky-mountain-backdrop/) | A cozy pixel-art Tennessee mountain forest behind the app. The sun and moon follow the clock, with sunrise and sunset colors, real moon phases and the four seasons. App colors untouched. |
| [pick-next-task](plugins/pick-next-task/) | A skill that reads the project's open issues, pull requests or work items, its working state and any TODO file, then recommends exactly one item to work on next, with the reasoning and a first step. |

![The backdrop at sunset](https://raw.githubusercontent.com/NerdyGriffin/smoky-mountain-scene/pictures/sunset.png)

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

The picture behind smoky-mountain-backdrop is one self-contained file in its own repository, [smoky-mountain-scene](https://github.com/NerdyGriffin/smoky-mountain-scene), for showing the same scene in other places, such as a [KDE Plasma wallpaper](https://github.com/NerdyGriffin/smoky-mountain-wallpaper). This repository carries a copy of it, kept current by a workflow that opens a pull request for each new version. The pictures in the READMEs here are rendered there.

## License

[MIT](LICENSE)
