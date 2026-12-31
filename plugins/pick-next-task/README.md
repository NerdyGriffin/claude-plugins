# pick-next-task

A skill that answers "what should I work on next?" with a decision, not a catalogue: it reads the project's backlog and working state, then recommends exactly one item, with the reasoning, a concrete first step and two runners-up.

## What it does

- **Reads whatever the project uses**, detected per folder with nothing to configure:
  - **Git**: branch, status, recent commits, unmerged local branches and stashes.
  - **GitHub**: open issues with labels, milestones, due dates and assignees, and open pull requests. Needs `gh`, signed in.
  - **TFVC**: workspace, pending changes, recent changesets, shelvesets and the branch hierarchy. Needs `tf.exe` on `PATH` or a Visual Studio Team Explorer install.
  - **Azure DevOps Boards**: open work items with priority, severity, due and target dates, descriptions and links. Needs `az` with the `azure-devops` extension, signed in.
  - **TODO files**: any `TODO.md`, `todo.txt` or `BACKLOG.md` up to three levels deep, as the last-priority source. A tracker, when there is one, is the backlog of record.
- **Ranks by importance and urgency**, among the items that can be acted on now: priority and severity fields, labels, due dates, and what the item itself says is broken for whom. Blocked items and ones already finished but never closed are listed, not recommended.
- **Looks at work in flight.** Uncommitted changes, a feature branch, a shelveset or a red pull request usually point at the item to finish first.
- **Says what it could not read.** A tracker that is missing, or that it could not sign in to, is named in the answer, so a thin backlog is not mistaken for a full one.
- **Stops at the recommendation.** It does not start the work.

## Install

```
/plugin install pick-next-task --marketplace NerdyGriffin/claude-plugins
```

From a shell:

```
claude plugin install pick-next-task --marketplace NerdyGriffin/claude-plugins
```

See the [repository README](../../README.md#install) for the desktop app route.

## Using it

Ask "what should I work on next?", "what's on the backlog?" or anything like it, or run `/pick-next-task:pick-next-task`. To cover related repositories too (a shared library, a sibling service), mention them, and their local clones are read as well.

The collector is a bash script, `skills/pick-next-task/scripts/collect.sh`; on Windows it runs under Git Bash.

## Optional extras

Both are used only when the file exists:

- `~/.local/bin/tf.ps1`: your own PowerShell wrapper around `tf.exe`, one that supplies a PAT, say. It is used in place of a bare `tf.exe`.
- `~/.azure/ca-bundle.pem`: a merged CA bundle for `az`, for a machine whose antivirus inspects TLS. It is used unless `REQUESTS_CA_BUNDLE` is already set.

## License

[MIT](../../LICENSE)
