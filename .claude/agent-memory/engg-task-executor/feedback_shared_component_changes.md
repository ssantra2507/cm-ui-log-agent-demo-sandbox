---
name: feedback-shared-component-changes
description: Shared cross-module components (cm-app-grid, the app sidebar) may only be changed additively/opt-in; prefer the consumer, and say which side each change landed on
metadata:
  type: feedback
---

When a fix could live in a cross-module shared component (`cm-app-grid` in
`src/cm-case-management/avoidable-denied/grid/`, the app sidebar comment sheet in `src/cm-app/app/ui/sidebar/`)
or in the consuming form, put it in the consumer. If it genuinely must be shared, make it **opt-in** (a new
optional `pTableParameters` / `CommentsObj` flag that is undefined for every existing consumer) and report
explicitly which changes landed shared vs. consumer-local, plus the re-verification for each existing
consumer.

**Why:** the user reviews blast radius per change and will stop an item rather than have a reference form
(Avoidable/Denied Days, Blood Bank) silently regress. They also want to be told when something was
deliberately NOT done, rather than silently skipped.

**How to apply:** grep the selector/field for the current consumer set before editing shared code; state the
tradeoff in the report; if the blast radius is too large to take unilaterally, stop on that item and report it
as a recommendation instead of forcing it through.
