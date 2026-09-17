---
name: prototype-to-angular
description: >
  Turn a React prototype (UX-shared, no design-system metadata) into production
  Angular for this repo. Parses the React source into a normalized UI inventory,
  resolves each element to an Angular widget via a 3-signal cascade
  (codebase pattern → Alloy manifest → semantic fallback) with confidence scoring,
  renders an ANSI layout diagram, and — after a confidence-filtered approval
  gate — generates code following all project conventions.
---

## INPUTS

- React source path — `$ARGUMENTS` (required): a `.jsx`/`.tsx` file or a folder
  of them representing the prototype screen(s).

---

# React Prototype → Angular Implementation Skill

The React prototype has **no Alloy/design-system references** — unlike a Figma
node. This skill's value is reconstructing that mapping **by inference**. The
back half (mapping → diagram → plan → gate → codegen) is shared with
`figma-to-angular` and lives in a reference file; only Phases 0–2 are unique here.

## PHASE 0 — Load prerequisites

1. **Read `.claude/references/angular-codegen.md`** — the shared component
   mapping, ANSI diagram, plan, approval-gate, code-generation phases,
   guardrails, and codebase pattern rules. Every phase after Phase 2 executes
   from that file.
2. **Read `.claude/references/prototype-calibration.md`** — learned
   React-shape → Angular-pattern mappings for this repo. Apply these first in
   the cascade (Phase 2).
3. Confirm the **Alloy source of truth** (see the shared reference's "ALLOY
   SOURCE OF TRUTH" section): the local manifest at
   `node_modules/@symplr-ux/alloy-components/docs/docs.json` (106 components with
   `tag`/`props`/`events`/`slots`/`usage`), **not** the `symplr-alloy` MCP. Do
   not depend on the MCP — it is private-registry, often unloaded, and may be
   version-mismatched with the app. Verify the manifest exists; if missing, ask
   the user to `npm install`.

**The React prototype is a design reference, not the implementation authority.
The existing codebase is.** (Same principle as the shared reference.)

---

## PHASE 1 — Parse React → normalized UI inventory

Read the React source at `$ARGUMENTS` (Glob the folder if a directory). For
**each rendered element**, extract a structured record:

| Field | Read from React | Purpose |
|-------|-----------------|---------|
| tag | `<input>`, `<table>`, `<button>`, `<select>` | coarse type |
| props / attrs | `type="date"`, `variant="primary"`, `disabled`, `multiple` | refine type |
| CSS classes | `btn-primary`, `data-grid`, `card` | visual intent |
| **field label / name** | `<label>` text, `name=`, `placeholder`, `aria-label` | **strongest signal — drives codebase lookup** |
| structure role | `.map()` over rows → table/list; `<form>` wrapper; conditional render → modal/drawer | layout & data pattern |
| state binding | `useState`, `value={}`, `checked={}`, `onChange` | → `signal()` + handler scaffold |
| events | `onClick`, `onSubmit`, `onChange` | → stubbed handler methods |

Produce two artifacts:
- **Flat inventory list** — one record per element.
- **Region tree** — header / sidebar / main content / footer / modals & drawers.

Record data patterns (tabular, master-detail, wizard, read-only vs editable) and
interaction patterns (sort, filter, row-select, inline-edit, expand/collapse) —
the shared mapping phase needs them.

---

## PHASE 2 — 3-signal resolution cascade (the core of this skill)

For **every** inventory element, resolve to an Angular widget **with a
confidence score**, in strict precedence order. Stop at the first hit:

1. **Calibration notes** — check `prototype-calibration.md` for a learned
   mapping of this React shape. If found → use it at its recorded confidence.
2. **Codebase pattern (authority)** — grep `src/` for how this *field name* or
   *widget type* is already rendered:
   ```bash
   grep -rin "admit date"  src --include=*.html
   grep -rin "diagnosis"   src --include=*.html --include=*.ts
   grep -rin "p-table"     src --include=*.html   # confirm dominant table pattern
   ```
   Field-name matches are the highest-value signal — an existing screen that
   already renders "Diagnosis Code" tells you the exact control to reuse. A
   dominant existing pattern → **HIGH** confidence. Codebase always wins over
   whatever the React prototype used.
3. **Alloy manifest** — for elements the codebase doesn't dictate, resolve
   against `node_modules/@symplr-ux/alloy-components/docs/docs.json`: grep the
   `components` array for a matching `tag`, then read that entry's `props` /
   `events` / `slots` to wire it. Prefer components that rank high in the
   real-usage grep (shared reference). Clean match → **MEDIUM–HIGH**.
4. **Semantic HTML fallback** — no calibration/codebase/Alloy match → semantic
   HTML + `--sympl-*` tokens. **LOW** confidence — must be surfaced at the gate.

Feed the resolved element list into the shared mapping phase next. Every mapping
row carries its **Source Signal** (Calibration / Codebase / Alloy / Fallback)
and **Confidence** (HIGH / MEDIUM / LOW).

---

## PHASES 3–7 — Execute from the shared reference

From here, follow **`.claude/references/angular-codegen.md`** exactly, in order:

- **Map components** — build the mapping table (Source Signal + Confidence columns).
- **ANSI layout diagram**.
- **Implementation plan** — new-component plan **including the State-mapping
  sub-section** (React `useState` → `signal()`, handlers → stubbed methods,
  `MOCK_DATA` + `useMockData`). Do not invent validation/business rules the
  prototype doesn't specify.
- **Approval gate (confidence-filtered)** — auto-accept HIGH silently; surface
  only LOW/Fallback mappings, ambiguous field→control matches, and
  structural/functional ambiguity. Wait for user approval.
- **Code generation** — all p-table / paginator / checkbox / `@if`-`@for` /
  `--sympl-*` / `cm-app-{name}` / standalone / `takeUntilDestroyed()` rules,
  then lint-and-fix and offer `pr-raise`.

Apply the shared **GUARDRAILS** section throughout.

---

## CALIBRATION phase (run on demand, not every conversion)

Invoke when the user says "calibrate" or before first real use, to lift accuracy
from ~75% toward ~85%+:

1. Pick a React prototype whose **Angular equivalent already exists** in `src/`.
2. Run Phases 1–2 to produce the mapping (stop before codegen).
3. Diff the inferred mapping against the real existing component's `.html`/`.ts`.
4. For every miss or LOW-confidence-but-actually-obvious case, **append a row to
   `.claude/references/prototype-calibration.md`** (learned mapping) and log the
   run in its Calibration log table.
5. Re-run to confirm the previously-missed elements now resolve HIGH.

This is the cheapest lever on accuracy — one calibration pass typically removes
the most common repeated misses for this repo's field vocabulary.

---

## NON-GOALS / EXPECTATIONS

- **~85% on layout + control selection**; lower on behaviour. Business logic,
  validation, and API/service wiring are **not** derivable from a prototype —
  handlers are scaffolded and stubbed, flagged for the developer.
- Complex interactions (drag-drop, custom charts, virtualised scroll) and
  pixel-exact spacing need a manual pass — see the Known gaps list in
  `prototype-calibration.md`.
