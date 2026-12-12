# claude-plugins

Mods and plugins for [Claude Code](https://claude.com/claude-code), by NerdyGriffin. This repository is a plugin marketplace: add it once, then install whichever ones you want.

## What's here

| Plugin | What it does |
| --- | --- |
| [smoky-mountain-backdrop](plugins/smoky-mountain-backdrop/) | A cozy pixel-art Tennessee mountain forest behind the app: day from 6AM to 6PM, night otherwise. App colors untouched. |

![The backdrop by day](plugins/smoky-mountain-backdrop/docs/day.png)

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

## License

[MIT](LICENSE)
