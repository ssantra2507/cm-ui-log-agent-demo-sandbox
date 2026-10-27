---
name: prototype-to-angular
description: >
  Turn a React prototype (UX-shared, no design-system metadata) into production
  Angular for this repo. Takes either a git repo URL + module name (clones and
  scopes to that module) or a local path. Parses the React source into a
  normalized UI inventory,
  resolves each element to an Angular widget via a 3-signal cascade
  (codebase pattern → Alloy manifest → semantic fallback) with confidence scoring,
  renders an ANSI layout diagram, and — after a confidence-filtered approval
  gate — generates code following all project conventions.
---

## INPUTS

`$ARGUMENTS` carries the prototype location. It may be given in either form:

1. **Git repo + module** (preferred) — a git repo URL (`https://…` or
   `git@…`) **and** a module name / sub-path inside that repo identifying the
   prototype screen(s) to convert, e.g.
   `https://github.com/org/ux-prototypes.git case-worklist` or
   `git@github.com:org/ux-prototypes.git src/screens/worklist`. An optional
   `#<branch-or-ref>` may follow the URL (`…prototypes.git#main`).
2. **Local path** (fallback) — a `.jsx`/`.tsx` file or a folder of them already
   on disk representing the prototype screen(s). This also covers an
   **already-cloned repo on disk**: pass the local repo path **and** a module
   name to scope into it, e.g. `C:/work/ux-prototypes case-worklist`.

An optional **clone destination** may also be supplied for the git-repo form,
e.g. `--into C:/work/prototypes` — clone there (reusable across runs) instead of
a throwaway scratch dir.

Parse `$ARGUMENTS` into `{ repoUrl?, ref?, modulePath, localPath?, cloneDest? }`:
- A **git URL** → the **module name** is required — it scopes which
  folder/screen inside the repo to parse (never convert an entire prototype repo
  blindly). `cloneDest` is optional.
- A **local path** → treat it as `localPath`; if a module name follows, it is a
  local repo/folder root and the module scopes into it (`localPath/modulePath`).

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
   the cascade (Phase 2). **Read its "Root-cause lessons" and "Confirmed global
   vs local CSS classes" sections in full — they are mandatory checks, not
   background.**
3. Confirm the **Alloy source of truth** (see the shared reference's "ALLOY
   SOURCE OF TRUTH" section): the local manifest at
   `node_modules/@symplr-ux/alloy-components/docs/docs.json` (106 components with
   `tag`/`props`/`events`/`slots`/`usage`), **not** the `symplr-alloy` MCP. Do
   not depend on the MCP — it is private-registry, often unloaded, and may be
   version-mismatched with the app. Verify the manifest exists; if missing, ask
   the user to `npm install`.

**The React prototype is a design reference, not the implementation authority.
The existing codebase is.** (Same principle as the shared reference.)

4. **Resolve the prototype source** from the parsed `$ARGUMENTS` (see INPUTS):
   - **Git repo + module** — clone the repo, then resolve the module path within
     the clone. Use `cloneDest` if supplied (reusable — pull if it already
     exists); otherwise a scratch dir **outside** this Angular repo tree (never
     inside `src/`, never commit it):
     ```bash
     DEST="${cloneDest:-$(mktemp -d)/proto}"
     if [ -d "$DEST/.git" ]; then
       git -C "$DEST" fetch --depth 1 origin "${ref:-HEAD}" && git -C "$DEST" checkout "${ref:-HEAD}"
     else
       git clone --depth 1 ${ref:+--branch "$ref"} "$repoUrl" "$DEST"
     fi
     # module source = "$DEST/$modulePath"
     ```
     Only delete the scratch dir after codegen when `cloneDest` was **not**
     supplied (leave a user-chosen dir in place for reuse).
   - **Local path + module** — an already-cloned repo/folder on disk; module
     source = `"$localPath/$modulePath"`.
   - **Local path only** — use `localPath` directly, as before.

   Verify the resolved module source exists and contains `.jsx`/`.tsx` files; if
   the module name is missing, ambiguous, or matches nothing, **stop and ask the
   user** to confirm the module path (list the repo's top-level folders to help).

   The resolved directory/file is the **prototype source path** used in Phase 1.

---

## PHASE 1 — Parse React → normalized UI inventory

Read the React source at the **resolved prototype source path** from Phase 0
(Glob the folder if a directory — scope strictly to the requested module,
don't parse sibling modules in the same repo). For **each rendered element**,
extract a structured record:

| Field | Read from React | Purpose |
|-------|-----------------|---------|
| tag | `<input>`, `<table>`, `<button>`, `<select>` | coarse type |
| props / attrs | `type="date"`, `variant="primary"`, `disabled`, `multiple` | refine type |
| CSS classes | `btn-primary`, `data-grid`, `card` | visual intent |
| **style tokens** | `--alloy-*` / `--sympl-*` custom props in `className`/`style` — esp. `*primarycta*`, `*status-success*`, `*warning*` | **visual intent the tag alone hides**: `*primarycta*` → SOLID PRIMARY button (not secondary/split); status tokens → badge colour |
| **icons** | lucide imports & `<Icon>` usages (`Hash`, `Calculator`, `TrendingUp`, `Target`, `ClipboardList`, `Search`, `X`, `ChevronDown`…), incl. **per menu-option / per-row icons** | must map lucide → `si-*` and carry onto the control AND each menu item / row action |
| **field label / name** | `<label>` text, `name=`, `placeholder`, `aria-label` | **strongest signal — drives codebase lookup** |
| structure role | `.map()` over rows → table/list; `<form>` wrapper; conditional render → modal/drawer | layout & data pattern |
| state binding | `useState`, `value={}`, `checked={}`, `onChange` | → `signal()` + handler scaffold |
| events | `onClick`, `onSubmit`, `onChange` | → stubbed handler methods |

**Do NOT drop the `style tokens` and `icons` columns** — the first run failed
because they were treated as noise. A prototype that names `*primarycta*` is
telling you it's a solid primary CTA; a menu whose options each carry a lucide
icon needs `si-*` icons on every Angular menu item. Map lucide → `si-*` by
kebab-casing the name (Hash→`si-hash`, TrendingUp→`si-trending-up`,
ClipboardList→`si-clipboard-list`) and **verify each in
`node_modules/@symplr-ux/alloy-icons/dist/icons.css`**.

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

### MANDATORY contract verification (before any Alloy mapping is HIGH)

A tag-name match is **NOT** sufficient confidence — the first run marked
`sympl-split-button` HIGH and it was the wrong component. Before finalizing each
Alloy mapping, confirm all three from the manifest **and** the model `.d.ts`
(`node_modules/@symplr-ux/alloy-components/dist/types/model/*.d.ts`):

- **Render model** — does the component actually look like the prototype? (e.g.
  `sympl-split-button` renders a 2-segment *secondary* control with no primary
  variant → wrong for a solid CTA; a solid CTA that opens a menu =
  `sympl-primary-button` + `sympl-contextual-menu`). Cross-check the prototype's
  `style tokens` from Phase 1.
- **Option/item interface** — e.g. `ISymplContextualMenuItem` /
  `ISymplDropdownOption` = `{ key, text, icon?, disabled? }`. **NEVER**
  `{ label, value }`. Carry the Phase-1 `si-*` icon onto each item.
- **Event payload** — `(selected)` → `$event.detail.key`; `(symplvalue)` →
  `$event.detail`. Wire handlers to the real payload shape.

A mapping may only be **HIGH** once render model + item shape + event payload are
all confirmed; otherwise cap at MEDIUM and surface at the gate.

### MANDATORY CSS-class globality check

Before reusing ANY layout/styling CSS class seen in another component, grep to
confirm it is global — the first run copied `padding-content` and
`main-title-container` assuming they were shared when they are defined *locally*:
```bash
grep -rl "\.<class-name>" src --include=*.scss   # 1 file = LOCAL, must redefine
```
If the class lives only in one component's `.scss`, either copy its rule into the
new component's `.scss` or build the layout explicitly. See the calibration
file's "Confirmed global vs local CSS classes" list.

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

## PHASE 8 — Self-verify against the prototype BEFORE hand-off

The first run's visual defects (wrong button styling, radios-not-dropdown,
missing icons, missing page padding, misplaced header) all surfaced only when the
**user** ran the app — because the mapping was never checked against the
prototype after generation. Before declaring done, walk the generated template
element-by-element against the prototype and confirm each:

- [ ] Every Phase-1 **style token** honoured — `*primarycta*` → a solid primary
      button, status tokens → correctly coloured badge, etc.
- [ ] Every Phase-1 **icon** present — on the control AND on each menu option /
      row action (`si-*` verified in `alloy-icons`).
- [ ] Each Alloy control's **option shape + event payload** match the verified
      contract (no `{label,value}`, no `.detail.value` where it's `.detail.key`).
- [ ] A prototype `<select>` rendered as a **dropdown**, not radios.
- [ ] Every reused CSS class confirmed **global**, else redefined locally
      (esp. page gutters — `.padding-content` is local, `0 3.5rem`).
- [ ] Header/toolbar layout built with explicit flex, not assumed layout classes.

Then type-check (`npx tsc -p tsconfig.app.json --noEmit`). If any check fails,
fix before hand-off. **Do not rely on the confidence score alone as proof of a
faithful render.** Any newly-discovered miss → append to
`prototype-calibration.md` (learned mapping + log row).

---

## CALIBRATION phase (run on demand, not every conversion)

Invoke when the user says "calibrate" or before first real use, to lift accuracy
from ~75% toward ~85%+:

1. Pick a React prototype whose **Angular equivalent already exists** in `src/`.
2. Run Phases 1–2 to produce the mapping (stop before codegen).
3. Diff the inferred mapping against the real existing component's `.html`/`.ts`
   — **at the control-contract level, not just widget selection.** For each
   control compare: chosen component, option/item shape, event payload, icons,
   and styling tokens. (The first calibration diffed only widget choice against a
   *different* screen and so missed the contract errors.)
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
