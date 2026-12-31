---
name: "pick-next-task"
description: Read every open item in whatever tracker the project uses (GitHub issues/PRs, Azure DevOps Boards work items), the working state of whatever version control it uses (Git, TFVC), and, as the last-priority source, any TODO.md, all auto-detected, then recommend exactly one item to work on next, favouring the items that matter most or are most pressing (priority, severity, due dates, what is broken for whom), with the reasoning and a concrete first step. Use this whenever the user asks what to work on, what's next, what to pick up, what's on the backlog, what's outstanding, "what should we do today", or wants help choosing between open items — even if they don't say "TODO", "issue", "work item", or "Boards". Also use it when they ask to review or triage the TODO list, issues, or backlog.
---

# Pick the next task

The goal is a decision, not a catalogue. The user already knows the backlog exists; what
they want is one well-argued pick so they can start working instead of re-reading lists.

## 1. Collect the candidates

Run the bundled collector (Git Bash on Windows) from the project root:

```bash
bash "${CLAUDE_SKILL_DIR}/scripts/collect.sh" [extra-repo-path ...]
```

With no arguments it covers the current folder (the Git top level if there is one). If the
user mentions related repos (a shared library, a sibling service) and their local clones
exist, pass their paths as arguments.

For each path the script detects what applies and prints only those sections:

| Detected when | Prints |
| --- | --- |
| **Git**: `git rev-parse` succeeds | branch, `git status`, last 15 commits, unmerged local branches, stashes |
| **GitHub**: origin is github.com and `gh` is authenticated | the count of open issues, then up to 300 of them, newest first, with labels, milestone (and its due date), assignees, and bodies (a note says so when more are open), open PRs |
| **TFVC**: `tf workfold .` reports a mapping (uses a `~/.local/bin/tf.ps1` wrapper if the user keeps one, else `tf.exe`) | workspace + collection, pending changes, last 15 changesets, the user's shelvesets, the branch hierarchy at this server path |
| **Azure DevOps Boards**: origin is an Azure Repos URL, or TFVC gave a collection URL (`az devops configure -l` defaults only fill in what a TFVC folder's mapping did not give; they never bring Boards to a Git or plain folder); needs `az` + `azure-devops` extension logged in | open work items (not Done/Closed/Removed/Completed/Resolved) with type, state, Priority, Severity, Due Date and Target Date where set, iteration, tags, Description, Repro Steps, Acceptance Criteria, links (Related items, "Fixed in Changeset"); plus a separate list of items in an in-progress state (Active/Committed/In Progress/Approved/Doing) |
| always, printed last | contents of any `TODO.md` / `todo.txt` / `BACKLOG.md` up to three levels deep |

The first line of the output is today's date, so due dates can be read as overdue, this
week, or far off.

A folder can be both Git and TFVC, or have both GitHub and Boards; every applicable
section is printed. The script never fails silently: a missing file, a non-GitHub remote,
an unmapped folder, or a `gh`/`az` auth failure is printed as such, so you can tell "no
TODO.md" apart from "couldn't read it". If a tracker could not be read, say so in the
answer ("Boards work items were not read: az not logged in").

**TODO files are the last-priority source.** A tracker, when the project has one and it
could be read, is the backlog of record; many projects keep no TODO file at all, and that
is normal, not a gap to report up front. So:

- Tracker items outrank TODO-file items. Recommend a TODO-file item only when no tracker
  item can be acted on now, or when it is the item the in-flight work belongs to (step 2).
- When a TODO-file item and a tracker item describe the same work, the tracker item is
  the candidate; name it, and mention the TODO entry under "Scanned" as a duplicate.
- When no tracker exists or none could be read, the TODO files are the backlog and their
  items rank normally.

Read each TODO file entirely; it may use headings, checkboxes, or free prose. Items under
a "done" heading, struck through, or marked `[x]` are not candidates. Also look for a
project `CLAUDE.md` / `AGENTS.md` that defines priorities or constraints for the backlog.

If the collector finds nothing at all, say so plainly in the first line, then fall back to
searching the source for `TODO`, `FIXME`, and `XXX` markers (skip build output, vendored
code, and generated files) and treat those as the candidate list. Only if that is empty
too should the answer be "there is no recorded backlog", followed by an offer to start
one.

## 2. Check what can be acted on now

A recommendation that cannot be acted on right now is useless, so before ranking look at
the working state the collector printed:

- **Uncommitted changes or a feature branch (Git)**, or **pending changes, a shelveset,
  or a feature branch with unmerged changes (TFVC)** mean work is in flight. The item it
  belongs to is usually the pick, unless the user is clearly asking for something else
  or a clearly more important or urgent item is open (step 3).
  For a TFVC feature branch, `tf merge /candidates <branch> <target> /recursive` shows
  whether anything is still unmerged; a branch whose last changeset is already merged
  into Main is finished, not in flight.
- **A work item already in an in-progress state** (Boards: Committed / Active / In
  Progress; GitHub: assigned, or a linked open PR) is work someone started. Match it to
  the pending changes and recent changesets or commits: if the code is done but the item
  is still open, the pick may be "finish and close it" (deploy, verify, mark Done)
  rather than new work.
- **An open PR** may be waiting on review or CI; check `gh pr checks <n>` for the most
  relevant one. A red PR is often a better next task than anything new.
- **Environment needs.** Items that need hardware, a machine, credentials, a service
  (a report server, a database), or another person that are not available from this
  session drop down the ranking. Work item descriptions often name these.

## 3. Rank

The pick should be the item that matters most among those that can be acted on now. A
safe, tidy, easily verified task is a poor recommendation while something important or
pressing sits open: the user ends the day with the real problem still there. So first
drop what cannot be picked, then rank by importance and urgency, and use the remaining
criteria to choose between items of similar weight.

**Not candidates** (mention them under "Scanned", do not recommend them):

- **Blocked items.** Waiting on a decision, an upstream release, external data, or
  another task. On Boards, a Predecessor/Successor or Related link to an open item is a
  hint, not proof; read the description. When the blocked item is the most important
  thing on the list, the pick is often whatever unblocks it; say so.
- **Items that cannot be acted on from this session** (step 2).
- **Items already finished but never closed.** A changeset comment that names the item,
  or a "Fixed in Changeset" link while the state is still New, is a reason to check, not
  proof: work is often checked in under an item that is not done yet. Read what the item
  and those changesets say is still owed (a deploy, a review, a branch not merged, a
  follow-up). Only when nothing is, list it as stale so the user can close it; otherwise
  it stays a candidate, and usually one that is already half done.

**Importance and urgency: the main ranking.** Read both from what the tracker records
and from what the item says.

- *Importance*: how much it matters if this is never done. Signals: Boards Priority
  (1 is highest) and Severity (1 - Critical is highest); GitHub labels such as
  `priority:high`, `P0`/`P1`, `critical`, `security`, `regression`, `bug`; a `!`, "P1",
  or "important" marker or a "High priority" heading in a TODO file; priorities stated
  in `CLAUDE.md` / `AGENTS.md`. And the content itself, which counts even with no field
  set: data loss or wrong results, a security hole, a crash or outage in something
  people use, a broken build or failing scheduled job, work that several other items
  wait on. A cosmetic fix, a refactor, or a nice-to-have is low importance whatever its
  label says about type.
- *Urgency*: how soon it stops being useful or starts costing more. Signals: a Due Date
  or Target Date, or a GitHub milestone due date, that is overdue or close to the
  collector's "today"; an item in the current iteration when the iteration is about to
  end; "urgent" / "ASAP" / "blocker" wording; a deadline or event named in the text
  ("before the audit", "customer demo Friday"); a problem that is getting worse or
  hitting users right now.

An item high on both comes first. Between one that is important but not urgent and one
that is urgent but minor, prefer the important one unless the deadline is real and near
(missing it has a consequence someone named). Judge the level from the strongest
evidence, not from the count of signals, and do not manufacture urgency: an item with no
priority, no date, and nothing at stake in its text is ordinary, however long it has sat
there. Age alone is not urgency, and neither is iteration path or stack rank alone; an
overdue date is.

When the tracker sets no priorities at all (every Boards item "priority: not set", no
priority labels), rank on content alone and say under "Scanned" that no priority fields
were set, so the user knows the ranking is a reading of the text and can correct it.

**Between items of similar importance and urgency**, weigh these:

- **Is it already half done?** Recent commits or changesets, an unfinished branch,
  pending changes, or a shelveset that touch the same area make an item the natural
  continuation; finishing beats starting. In-flight work loses only to something clearly
  more important or urgent (an outage, a deadline this week); when it does, the first
  step includes parking it safely (commit to the branch, stash, or shelve) so nothing
  is lost.
- **Payoff.** A fix that unblocks other items, or removes a recurring annoyance, outranks
  an isolated one of similar size.
- **Can it be verified today?** Prefer work with a clear success test (a failing test to
  make pass, a command whose output changes, a report that renders) over open-ended
  tuning or research.
- **Safety and blast radius.** Does it touch data migrations, public APIs, generated code,
  or anything shared across projects? Between equals, prefer the one confined to one
  module, tests, or docs. Risk does not push an important item down the list; it changes
  how to start it (a smaller first step, a backup, a review), and the recommendation
  should say so.

For the top pick, **check that its references still exist.** Backlog entries point at
files, classes, and paths that move. A missing reference belongs in the recommendation
so the user is not surprised at step one.

Source is a ranking input too: with a readable tracker, a TODO-file item ranks below
every tracker item that can be acted on now (step 1).

## 4. Answer

Keep it under about 250 words. Use this shape:

```text
**Recommendation:** <one item, named the way the source names it> (<where it came from: repo#issue, Boards <Type> <id>, or TODO.md section>)

<Two to four sentences: why this one now. Lead with what makes it the most important or urgent (Priority 1, Severity, due date, what is broken for whom). Mention working state (branch, dirty tree, pending changes, shelveset, red PR, item already Committed) if it affected the pick, and any risk that shapes how to start.>

**First step:** <the single concrete action to begin with, e.g. the file to open or the command to run>

**Runners-up:**
- <item> — <one clause on why not first, e.g. lower priority, later due date>
- <item> — <one clause on why not first>

**Scanned:** <which VCS and tracker were detected; how many open issues/PRs or work items per repo; which TODO files existed, if any; anything that could not be read; whether priority/due fields were set or the ranking was read from content; items that look stale, finished-but-open, or blocked>
```

Name Boards items as the source does ("Bug 41", "PBI 45"); the user's TFVC check-in
comments use that form too. The "Scanned" line matters: when the recommendation comes
from a thin backlog the user should see that it was thin, not assume a rich list was
weighed. Include blocked items there too, in one line, so they are not forgotten.

Then stop. Do not start the work; the user will say "go" or pick something else.
Starting unasked turns a recommendation into a commitment the user did not make.

## Examples

**Input:** `/pick-next-task`, with `TODO.md` listing "add retry to the API client",
"document the CLI flags", and "migrate the config format", no open issues, and an
uncommitted change in the API client.

**Output:** recommends finishing the API-client retry (work already in flight in the
working tree), names the CLI docs as the runner-up (cheap, no risk), and flags the config
migration as needing a design decision before any edit.

**Input:** "what should we work on next?", no `TODO.md` anywhere, one open issue about a
crash on empty input.

**Output:** recommends the issue and suggests writing a failing test that reproduces the
crash as the first step. The missing `TODO.md` is noted only under "Scanned": the tracker
is the backlog, so its absence is not a headline.

**Input:** "what's next?", with twelve open GitHub issues, one of them a failing nightly
job, and a `TODO.md` that lists "tidy the README" and "try the new linter".

**Output:** recommends the failing-job issue. The two `TODO.md` entries appear under
"Scanned" as the last-priority source, not as runners-up, because actionable tracker
items exist.

**Input:** "what's next?" in a TFVC workspace with no TODO.md, six open Boards items,
Bug 41 in state Committed with a pending edit to the report it names, and Bug 42 whose
description says the fix needs access to the report server.

**Output:** recommends finishing Bug 41 (pending change already matches it; first step:
check in, then deploy and verify the report), lists Bug 42 under Scanned as blocked on
server access, and notes in Scanned that the tracker was Boards (TFVC, no GitHub).

**Input:** "what should I pick up?" with five open Boards items: PBI 50 (priority 3, a
menu tidy-up, half done on a feature branch), Bug 52 (priority 1, severity 2 - High, due
in three days, invoices print the wrong total), and three items with no priority set.

**Output:** recommends Bug 52, leading with the priority, the due date, and the wrong
totals reaching customers. First step: commit the PBI 50 work to its branch so it is
parked, then reproduce the wrong total. PBI 50 is the first runner-up ("in flight, but
priority 3 and no date").

**Input:** "what's next?" with eight GitHub issues, none labelled or in a milestone: six
feature ideas, one typo in the docs, and one reporting that the importer silently drops
rows longer than 255 characters.

**Output:** recommends the importer issue because silent data loss outweighs everything
else on the list, even though the typo is quicker and safer. "Scanned" notes that no
priority labels or milestones were set, so the ranking was read from the issue text.
