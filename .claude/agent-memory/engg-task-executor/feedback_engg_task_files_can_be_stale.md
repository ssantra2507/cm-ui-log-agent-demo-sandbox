---
name: feedback-engg-task-files-can-be-stale
description: On remediation passes, trust the branch code over the engg-task file, and never revert fixes the user already made by hand
metadata:
  type: feedback
---

On a targeted remediation/audit pass, the engg-task file in `engg-tasks/` is NOT authoritative — the code on
the feature branch is. The user will name which sections are untrusted (e.g. 7.9-QM-CriticalCare's Task 3
still described a design decision that was deliberately cut) and which of their own hand-fixes must not be
re-done or reverted.

**Why:** task files are generated before/while the feature is built and are not re-synced when a design
decision is reversed or when the user fixes something manually. "Fixing" the code to match a stale task file
undoes shipped, deliberate work.

**How to apply:** on any pass framed as "fix these findings, the feature is already built": re-read the
actual branch code for every claim, treat the task file only as background, ask before changing anything the
user did not list as a finding, and keep the scope to the named findings (report anything else as a
recommendation instead of implementing it).
