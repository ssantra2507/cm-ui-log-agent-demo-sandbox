---
name: pdm-record-delete-execution
description: Why Patient Data Management work happens on the pat_delete branch rather than develop, and that the user commits mid-flight
metadata:
  type: project
---

Patient Data Management work (Move Encounter, Merge Patient/Encounter, Record Delete) is being done on a
local **`pat_delete`** branch in *both* `grc-cm-ui-angular` and `grc-cm-service-webapi`, cut from
`origin/EncPat_Merge_Del_Base`, not from `develop` — and it is well behind `develop` on purpose. That base
is the only one carrying the PDM shell and the shipped Move Encounter tab that new tabs extend.

The user has directed: **no branch switch, no new branch, no rebase, no merge, no pull.** Commit onto
`pat_delete`.

**Why:** `develop` lacks the shell, so branching from it would leave the new tab with nothing to attach to.
The freeze on git operations is the user's, and the project CLAUDE.md independently forbids switching
branches without explicit approval.

**How to apply:** check `git log`/`git status` before committing — the user sometimes **commits the work
themselves mid-task** (it happened here: "Base patient delete" / "Delete record base" appeared while edits
were still in flight), so most files may already be committed and only the newest edits remain. Also leave
these pre-existing dirty files alone: Angular `package-lock.json`, `src/cm-app/distribution.development.js`,
untracked `.claude/settings.json`; WebAPI `Midas.WebAPI/Midas Web API.csproj`,
`Midas.WebAPI/appsettings.Development.json`, untracked `Midas.WebAPI/.github/`. See
[[live-verification-needs-credentials]].
