#!/usr/bin/env bash
# Print the working state of whatever version control the folder uses (Git
# and/or TFVC), every open item in whatever tracker applies (GitHub issues/PRs
# and/or Azure DevOps Boards work items), and last, every TODO file. The TODO
# files come last because they are the lowest-priority source: a tracker, when
# one exists, is the backlog of record.
# Output is plain text meant to be read by the agent; nothing is parsed downstream.
#
# Detection, per path:
#   Git     - `git rev-parse` succeeds in the folder.
#   GitHub  - the Git origin remote points at github.com and `gh` is authenticated.
#   TFVC    - a tf.exe on PATH, or TF.exe inside a Visual Studio install (found via
#             vswhere) exists, and `tf workfold` reports a workspace mapping for the
#             folder. Optional: your own PowerShell wrapper around tf.exe at
#             ~/.local/bin/tf.ps1 (one that supplies a PAT, say) is used first when
#             it exists, run under pwsh or Windows PowerShell 5.1, whichever exists.
#   Azure   - the Git origin is an Azure Repos URL (dev.azure.com/<org>/<project>/_git/
#             or <org>.visualstudio.com/<project>/_git/), OR TFVC reported a collection
#             URL (org derived from it; project from the mapped server path). The
#             `az devops configure -l` defaults only fill in what a TFVC folder's
#             mapping did not give: they are machine-wide and say nothing about the
#             folder, so a Git or plain folder is never given Boards because of them.
#             Reading work items needs `az` with the azure-devops extension logged in.
#
# Usage: bash collect.sh [extra-repo-path ...]
set -u

if ROOT=$(git rev-parse --show-toplevel 2>/dev/null); then :; else ROOT="$PWD"; fi
PATHS=("$ROOT" "$@")
# Due dates below are only meaningful against today's date.
echo "today: $(date +%F)"

# ---------- tool discovery (once) ----------
gh_ok=0
if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then gh_ok=1; fi

# TFVC: prefer a PowerShell wrapper around tf.exe at ~/.local/bin/tf.ps1 when the
# user keeps one (optional; one that supplies a PAT, say); else a bare TF.exe.
# Such a wrapper need not depend on PowerShell 7, so run it under whichever host exists:
# pwsh (PowerShell 7) if installed, else Windows PowerShell 5.1 (powershell.exe).
TF_WRAPPER="$HOME/.local/bin/tf.ps1"
tf_mode="none"
ps_host=""
if command -v pwsh >/dev/null 2>&1; then ps_host="pwsh"
elif command -v powershell >/dev/null 2>&1; then ps_host="powershell"
fi
TF_EXE=""
if [ -f "$TF_WRAPPER" ] && [ -n "$ps_host" ]; then
  tf_mode="wrapper"
  TF_WRAPPER_WIN=$(cygpath -m "$TF_WRAPPER" 2>/dev/null || echo "$TF_WRAPPER")
elif command -v tf.exe >/dev/null 2>&1; then
  tf_mode="exe"; TF_EXE="tf.exe"
else
  # Neither VS2022 nor VS2026 puts Team Explorer on PATH; look inside the VS installs
  # (newest first), via vswhere when available, else the conventional folders.
  # (The %ProgramFiles(x86)% variable cannot be expanded in bash because of the
  # parentheses in its name, so the installer path is spelled out.)
  vswhere="/c/Program Files (x86)/Microsoft Visual Studio/Installer/vswhere.exe"
  vs_roots=""
  if [ -x "$vswhere" ]; then
    # -sort = newest version first, so VS2026 (18.x) is tried before VS2022 (17.x).
    # No "-products *": the default product set is the Community/Professional/Enterprise
    # editions only, which keeps out SSMS (it ships a VS shell with its own TF.exe).
    vs_roots=$(MSYS2_ARG_CONV_EXCL="*" "$vswhere" -all -prerelease -sort -property installationPath 2>/dev/null | tr -d '\r')
  fi
  while IFS= read -r root; do
    [ -n "$root" ] || continue
    root_u=$(cygpath -u "$root" 2>/dev/null || echo "$root")
    cand="$root_u/Common7/IDE/CommonExtensions/Microsoft/TeamFoundation/Team Explorer/TF.exe"
    if [ -f "$cand" ]; then tf_mode="exe"; TF_EXE="$cand"; break; fi
  done <<EOF
$vs_roots
/c/Program Files/Microsoft Visual Studio/18/Community
/c/Program Files/Microsoft Visual Studio/18/Professional
/c/Program Files/Microsoft Visual Studio/18/Enterprise
/c/Program Files/Microsoft Visual Studio/2022/Community
/c/Program Files/Microsoft Visual Studio/2022/Professional
/c/Program Files/Microsoft Visual Studio/2022/Enterprise
EOF
fi
tf() {
  case "$tf_mode" in
    wrapper) MSYS2_ARG_CONV_EXCL="*" "$ps_host" -NoProfile -File "$TF_WRAPPER_WIN" "$@" ;;
    exe)     MSYS2_ARG_CONV_EXCL="*" "$TF_EXE" "$@" ;;
    *)       return 127 ;;
  esac
}

# Azure CLI: on PATH, or the standard Windows install dir.
for d in "/c/Program Files/Microsoft SDKs/Azure/CLI2/wbin" "/c/Program Files (x86)/Microsoft SDKs/Azure/CLI2/wbin"; do
  [ -d "$d" ] && PATH="$PATH:$d"
done
az_ok=0
if command -v az >/dev/null 2>&1; then az_ok=1; fi
# Optional: a TLS-inspecting antivirus needs a merged CA bundle for the Python-based
# az. One saved as ~/.azure/ca-bundle.pem is used unless REQUESTS_CA_BUNDLE is set.
if [ -z "${REQUESTS_CA_BUNDLE:-}" ] && [ -f "$HOME/.azure/ca-bundle.pem" ]; then
  REQUESTS_CA_BUNDLE=$(cygpath -m "$HOME/.azure/ca-bundle.pem" 2>/dev/null || echo "$HOME/.azure/ca-bundle.pem")
  export REQUESTS_CA_BUNDLE
fi
az_org=""; az_project=""
if [ "$az_ok" -eq 1 ] && az extension show --name azure-devops >/dev/null 2>&1; then
  cfg=$(az devops configure -l 2>/dev/null | tr -d '\r')
  az_org=$(printf '%s\n' "$cfg" | sed -nE 's/^organization *= *(.*)$/\1/p')
  az_project=$(printf '%s\n' "$cfg" | sed -nE 's/^project *= *(.*)$/\1/p')
else
  az_ok=0
fi

strip_html() {
  sed -E 's/<br *\/?>/\n/g; s/<\/(p|div|li|h[1-6])>/\n/g; s/<[^>]+>//g; s/&quot;/"/g; s/&amp;/\&/g; s/&lt;/</g; s/&gt;/>/g; s/&nbsp;/ /g'
}

# ---------- Azure Boards dump ----------
boards_dump() {
  local org="$1" project="$2"
  echo "-- Azure Boards open work items in $org / $project:"
  local where="FROM WorkItems WHERE [System.TeamProject]='$project' AND [System.State] NOT IN ('Done','Closed','Removed','Completed','Resolved') AND [System.WorkItemType] <> 'Test Case' ORDER BY [System.ChangedDate] DESC"
  local wiql="SELECT [System.Id],[System.WorkItemType],[System.State],[System.IterationPath],[System.Tags],[System.ChangedDate],[System.Title] $where"
  # Importance and urgency fields. Not every process template defines all of them, and
  # WIQL rejects a query that names an unknown field, so try the full set first and fall
  # back to the plain query (with "None" placeholders) when it is refused.
  local wiql_rank="SELECT [System.Id],[System.WorkItemType],[System.State],[System.IterationPath],[System.Tags],[System.ChangedDate],[Microsoft.VSTS.Common.Priority],[Microsoft.VSTS.Common.Severity],[Microsoft.VSTS.Scheduling.DueDate],[Microsoft.VSTS.Scheduling.TargetDate],[System.Title] $where"
  local rows
  if rows=$(az boards query --wiql "$wiql_rank" --organization "$org" --project "$project" --detect false --only-show-errors \
        --query '[].[id, fields."System.WorkItemType", fields."System.State", fields."System.IterationPath", fields."System.Tags", fields."System.ChangedDate", fields."Microsoft.VSTS.Common.Priority", fields."Microsoft.VSTS.Common.Severity", fields."Microsoft.VSTS.Scheduling.DueDate", fields."Microsoft.VSTS.Scheduling.TargetDate", fields."System.Title"]' -o tsv 2>/dev/null); then
    :
  elif rows=$(az boards query --wiql "$wiql" --organization "$org" --project "$project" --detect false --only-show-errors \
        --query "[].[id, fields.\"System.WorkItemType\", fields.\"System.State\", fields.\"System.IterationPath\", fields.\"System.Tags\", fields.\"System.ChangedDate\", 'None', 'None', 'None', 'None', fields.\"System.Title\"]" -o tsv 2>&1); then
    echo "   (priority, severity and due dates could NOT be read: the query naming those fields was refused)"
  else
    echo "   (az boards query failed; work items NOT read. Log in with: az devops login --organization $org, which asks for a PAT, or set AZURE_DEVOPS_EXT_PAT)"
    printf '%s\n' "$rows" | head -5 | sed 's/^/   /'
    return
  fi
  rows=$(printf '%s\n' "$rows" | tr -d '\r')
  if [ -z "$rows" ]; then echo "   none"; return; fi
  local n=0
  while IFS=$'\t' read -r id type state iter tags changed prio sev due target title; do
    [ -z "$id" ] && continue
    n=$((n+1))
    [ "$tags" = "None" ] && tags=""
    # Only the fields that are set, so an item with none of them reads "priority: not set".
    local rank=""
    [ -n "$prio" ] && [ "$prio" != "None" ] && rank="priority $prio"
    [ -n "$sev" ] && [ "$sev" != "None" ] && rank="${rank:+$rank, }severity $sev"
    [ -n "$due" ] && [ "$due" != "None" ] && rank="${rank:+$rank, }due ${due%%T*}"
    [ -n "$target" ] && [ "$target" != "None" ] && rank="${rank:+$rank, }target ${target%%T*}"
    echo "#$id [$type] $state  (${rank:-priority: not set}; $iter; tags: ${tags:-none}; changed ${changed%%T*})"
    echo "   $title"
    if [ "$n" -le 40 ]; then
      # One JSON string per field; pretty JSON puts each on its own line with \n escaped,
      # so embedded newlines survive and can be unescaped afterwards. An escaped backslash
      # is set aside first (as \x01), so that C:\\temp is not read as a tab.
      # A work item with no links has no relations, and a link can lack a name: default
      # both, since join() fails on null and the whole query, description included, with it.
      local detail
      detail=$(az boards work-item show --id "$id" --organization "$org" --detect false --only-show-errors \
        --query "[join('', ['Description: ', fields.\"System.Description\" || '']), join('', ['Repro: ', (fields.\"Microsoft.VSTS.TCM.ReproSteps\" != \`null\` && fields.\"Microsoft.VSTS.TCM.ReproSteps\" == fields.\"System.Description\") && '(same as Description)' || fields.\"Microsoft.VSTS.TCM.ReproSteps\" || '']), join('', ['Acceptance: ', fields.\"Microsoft.VSTS.Common.AcceptanceCriteria\" || '']), join('', ['Links: ', join(', ', (relations || \`[]\`)[].join(' ', [attributes.name || rel, url]))])]" -o json 2>/dev/null) \
        || { echo "   (details of #$id could NOT be read: az boards work-item show failed)"; echo; continue; }
      printf '%s\n' "$detail" \
        | tr -d '\r' \
        | sed -nE 's/^  "(.*)",?$/\1/p' \
        | grep -vE '^(Description|Repro|Acceptance|Links): *$' \
        | sed -E 's/\\\\/\x01/g; s/\\n/\n/g; s/\\t/  /g; s/\\"/"/g; s/\x01/\\/g' \
        | strip_html \
        | sed -E 's#https?://[^ ]*/_apis/wit/workItems/([0-9]+)#work item \1#g; s#vstfs:///VersionControl/Changeset/([0-9]+)#changeset \1#g' \
        | grep -v '^[[:space:]]*$' \
        | fold -s -w 110 | sed 's/^/   /'
    fi
    echo
  done <<< "$rows"
  [ "$n" -gt 40 ] && echo "   (descriptions shown for the 40 most recently changed of $n items)"
  # az boards query returns the first 1000 work items of a result and says so only at
  # info level, which --only-show-errors hides.
  [ "$n" -ge 1000 ] && echo "   (az boards query stops at 1000 items; more may be open than the $n listed)"
  echo "-- Azure Boards items in an in-progress state (for the in-flight check):"
  local inprog
  if inprog=$(az boards query --wiql "SELECT [System.Id],[System.State],[System.Title] FROM WorkItems WHERE [System.TeamProject]='$project' AND [System.State] IN ('Active','Committed','In Progress','Approved','Doing')" \
    --organization "$org" --project "$project" --detect false --only-show-errors \
    --query "[].join(' | ', [to_string(id), fields.\"System.State\", fields.\"System.Title\"])" -o tsv 2>/dev/null); then
    printf '%s\n' "$inprog" | tr -d '\r' | sed 's/^/   #/' | grep '#.' || echo "   none"
    [ "$(printf '%s\n' "$inprog" | grep -c .)" -ge 1000 ] && echo "   (az boards query stops at 1000 items; more may be in progress than listed)"
  else
    echo "   (az boards query failed; in-progress items NOT read)"
  fi
}

for path in "${PATHS[@]}"; do
  echo "=================================================================="
  echo "REPO: $path"
  echo "=================================================================="

  if [ ! -d "$path" ]; then
    echo "-- path not present"
    echo
    continue
  fi

  is_git=0; is_tfvc=0; ado_org=""; ado_project=""; gh_slug=""; url=""

  # ---------- Git ----------
  if git -C "$path" rev-parse --git-dir >/dev/null 2>&1; then
    is_git=1
    echo "-- VCS: git"
    echo "-- branch: $(git -C "$path" branch --show-current 2>/dev/null)"
    echo "-- git status:"
    git -C "$path" status --short 2>&1 | head -40
    echo "-- recent commits:"
    git -C "$path" log --oneline -15 2>&1
    echo "-- local branches not merged into HEAD:"
    git -C "$path" branch --no-merged 2>/dev/null || echo "   (none)"
    echo "-- stashes:"
    git -C "$path" stash list 2>/dev/null | head -10
    echo

    url=$(git -C "$path" remote get-url origin 2>/dev/null) || url=""
    gh_slug=$(printf '%s' "$url" | sed -nE 's#.*github\.com[:/]([^/]+/[^/]+)$#\1#p' | sed 's/\.git$//')
    if [ -z "$gh_slug" ]; then
      # Azure Repos remotes:
      #   https://[org@]dev.azure.com/org/project/_git/repo   git@ssh.dev.azure.com:v3/org/project/repo
      #   https://org.visualstudio.com/[DefaultCollection/]project/_git/repo
      m=$(printf '%s' "$url" | sed -nE 's#.*dev\.azure\.com/([^/]+)/([^/]+)/_git/.*#\1 \2#p; s#.*ssh\.dev\.azure\.com:v3/([^/]+)/([^/]+)/.*#\1 \2#p')
      [ -z "$m" ] && m=$(printf '%s' "$url" | sed -nE 's#https?://([^./@]+)\.visualstudio\.com/(DefaultCollection/)?([^/]+)/_git/.*#\1 \3#p')
      if [ -n "$m" ]; then
        ado_org="https://dev.azure.com/${m%% *}"; ado_project="${m#* }"
        # The URL spells a space in a project name as %20; Boards wants the name itself.
        ado_project=$(printf '%b' "${ado_project//%/\\x}")
        echo "-- origin is Azure Repos: $ado_org project $ado_project"
      fi
    fi
  fi

  # ---------- TFVC ----------
  if [ "$tf_mode" != "none" ]; then
    # `tf workfold .` reports the mapping for THIS folder ($/server/path: local path),
    # or "There is no working folder mapping" (exit 100) when the folder is not in a workspace.
    wf=$(cd "$path" && tf workfold . 2>&1 | tr -d '\r')
    if printf '%s\n' "$wf" | grep -q '^Collection:'; then
      is_tfvc=1
      coll=$(printf '%s\n' "$wf" | sed -nE 's/^Collection: *//p' | head -1)
      echo "-- VCS: TFVC (tf via $tf_mode)"
      printf '%s\n' "$wf" | grep -E '^(Workspace|Collection| *\$/)' | sed 's/^/   /'
      echo "-- tf status (pending changes):"
      (cd "$path" && tf status . /recursive /format:brief 2>&1) | tr -d '\r' | head -40 | sed 's/^/   /'
      echo "-- recent changesets:"
      (cd "$path" && tf history . /recursive /stopafter:15 /format:brief /noprompt 2>&1) | tr -d '\r' | sed 's/^/   /'
      echo "-- my shelvesets (parked work):"
      (cd "$path" && tf shelvesets /format:brief /noprompt 2>&1) | tr -d '\r' | sed 's/^/   /'
      # Server path of this folder, straight from the mapping line.
      here=$(printf '%s\n' "$wf" | sed -nE 's/^ *(\$\/[^:]*): .*$/\1/p' | head -1)
      if [ -n "$here" ]; then
        echo "-- branch hierarchy at $here (feature branches may hold unmerged work; check with tf merge /candidates):"
        br=$(cd "$path" && tf branches "$here" /noprompt 2>&1 | tr -d '\r')
        if printf '%s' "$br" | grep -q 'TF10101'; then
          echo "   (not part of a branch tree)"
        else
          printf '%s\n' "$br" | sed 's/^/   /'
        fi
      fi
      echo
      if [ -z "$ado_org" ]; then
        o=$(printf '%s' "$coll" | sed -nE 's#https?://([^./]+)\.visualstudio\.com/?.*#\1#p; s#https?://dev\.azure\.com/([^/]+)/?.*#\1#p')
        [ -n "$o" ] && ado_org="https://dev.azure.com/$o"
      fi
      # The first folder of a TFVC server path ($/Project/...) is the team project. Take
      # it from there, so that an az default project is not read for a folder of another.
      if [ -z "$ado_project" ] && [ -n "$here" ]; then
        tp="${here#\$/}"; ado_project="${tp%%/*}"
      fi
    else
      echo "-- TFVC: no workspace mapping for this folder ($(printf '%s' "$wf" | head -1))"
    fi
  else
    echo "-- TFVC: no tf found (need tf.exe on PATH, a Visual Studio Team Explorer install, or a wrapper at ~/.local/bin/tf.ps1 + pwsh or powershell); TFVC not checked"
  fi
  [ "$is_git" -eq 0 ] && [ "$is_tfvc" -eq 0 ] && echo "-- not under git or TFVC"

  # ---------- Tracker: GitHub ----------
  if [ -n "$gh_slug" ]; then
    if [ "$gh_ok" -eq 1 ]; then
      # Count first, so that a truncated list is never mistaken for the whole backlog.
      n_issues=$(gh issue list --repo "$gh_slug" --state open --limit 1001 --json number --jq length 2>/dev/null || echo "?")
      # The count stops at 1001, so that many means "more than 1000", not 1001.
      if [ "$n_issues" != "?" ] && [ "$n_issues" -gt 1000 ]; then n_issues="more than 1000"; fi
      echo "-- open issues on $gh_slug ($n_issues open):"
      if [ "$n_issues" = "more than 1000" ] || { [ "$n_issues" != "?" ] && [ "$n_issues" -gt 300 ]; }; then
        echo "   (only the 300 most recently created are listed below; $n_issues are open)"
      fi
      gh issue list --repo "$gh_slug" --state open --limit 300 \
        --json number,title,labels,updatedAt,body,milestone,assignees \
        --template '{{if not .}}   none{{"\n"}}{{end}}{{range .}}#{{.number}} {{.title}} [{{range .labels}}{{.name}} {{end}}]{{if .milestone}} milestone: {{.milestone.title}}{{if .milestone.dueOn}} (due {{.milestone.dueOn}}){{end}}{{end}}{{if .assignees}} assigned: {{range .assignees}}{{.login}} {{end}}{{end}} updated {{.updatedAt}}{{"\n"}}{{.body}}{{"\n\n"}}{{end}}' \
        || echo "   (gh failed; see above)"
      echo "-- open PRs on $gh_slug:"
      gh pr list --repo "$gh_slug" --state open --limit 30 \
        --json number,title,headRefName,isDraft \
        --template '{{if not .}}   none{{"\n"}}{{end}}{{range .}}#{{.number}} {{.title}} ({{.headRefName}}{{if .isDraft}}, draft{{end}}){{"\n"}}{{end}}' \
        || echo "   (gh failed; see above)"
    else
      echo "-- open issues on $gh_slug: (gh not installed or not authenticated; issues NOT read)"
    fi
  elif [ "$is_git" -eq 1 ] && [ -z "$ado_org" ]; then
    echo "-- tracker: origin is not GitHub or Azure Repos (${url:-<no origin>}); no remote issues read"
  fi

  # ---------- Tracker: Azure DevOps Boards ----------
  # org/project: derived from the remote or TFVC collection first. The az defaults are a
  # fallback for a TFVC folder only (see the header), and for a project still unknown.
  if [ -z "$ado_org" ] && [ -n "$az_org" ] && [ "$is_tfvc" -eq 1 ]; then ado_org="$az_org"; fi
  if [ -n "$ado_org" ] && [ -z "$ado_project" ]; then
    if [ -n "$az_project" ] && { [ -z "$az_org" ] || [ "${ado_org%/}" = "${az_org%/}" ]; }; then
      ado_project="$az_project"
    fi
  fi
  if [ -n "$ado_org" ]; then
    if [ "$az_ok" -eq 0 ]; then
      echo "-- Azure DevOps detected ($ado_org) but az CLI with the azure-devops extension is not available; work items NOT read"
    elif [ -z "$ado_project" ]; then
      echo "-- Azure DevOps org $ado_org detected but no project known (set: az devops configure --defaults project=<name>); work items NOT read"
    else
      boards_dump "$ado_org" "$ado_project"
    fi
  fi

  # ---------- TODO files (last: the lowest-priority source) ----------
  # A tracker is the backlog of record when one exists. A TODO file is read
  # last, so that its items rank below the tracker items printed above.
  todo_list=$(find "$path" -maxdepth 3 -type f \
    \( -iname 'todo.md' -o -iname 'todo.txt' -o -iname 'backlog.md' \) \
    -not -path '*/.git/*' -not -path '*/$tf/*' -not -path '*/node_modules/*' \
    -not -path '*/bin/*' -not -path '*/obj/*' -not -path '*/packages/*' 2>/dev/null) \
    || echo "-- TODO files: the search could NOT read every folder; the list below may be incomplete"
  todos=()
  [ -n "$todo_list" ] && mapfile -t todos <<< "$todo_list"
  if [ "${#todos[@]}" -eq 0 ]; then
    echo "-- TODO files (lowest-priority source): none found"
  else
    for f in "${todos[@]}"; do
      echo "-- TODO file (lowest-priority source): $f"
      cat "$f"
      echo
    done
  fi
  echo
done
