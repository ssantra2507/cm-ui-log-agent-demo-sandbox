---
name: figma-to-angular
description: >
  Analyse a Figma screen URL, determine if it maps to an existing Angular
  component or requires new implementation, cross-reference Alloy design-system
  components, render an ANSI layout diagram, and — after user approval — generate
  production-ready Angular code following all project conventions.
---

## INPUTS

- Figma URL — `$ARGUMENTS` (required, e.g. `https://www.figma.com/design/…`)

---

# Figma → Angular Implementation Skill

Figma nodes carry explicit Alloy/design-system references, so identification is
largely a lookup. This skill's unique work is Phases 0–2b (fetch Figma, identify
existing vs new, diff). Everything from component mapping onward is shared with
`prototype-to-angular` and lives in a reference file.

## PHASE 0 — Load prerequisites

1. Invoke skill `figma:figma-use` to load Figma MCP context.
2. **Read `.claude/references/angular-codegen.md`** — the shared component
   mapping, ANSI diagram, plan, approval-gate, code-generation phases,
   guardrails, and codebase pattern rules. Every phase after Phase 2b executes
   from that file.
3. Use `ToolSearch` to resolve Figma schemas:
   - `mcp__plugin_figma_figma__get_design_context`
   - `mcp__plugin_figma_figma__get_screenshot`
   - `mcp__plugin_figma_figma__get_metadata`
4. Confirm the **Alloy source of truth** — the local manifest at
   `node_modules/@symplr-ux/alloy-components/docs/docs.json` (see the shared
   reference's "ALLOY SOURCE OF TRUTH" section), **not** the `symplr-alloy` MCP.
   Even though Figma nodes name Alloy components, verify each named component's
   exact tag/props/events against the manifest for the installed version.

**Figma is a design reference, not the implementation authority. The existing
codebase is.** (See the codebase pattern rules in the shared reference.)

---

## PHASE 1 — Fetch Figma design context

Call `mcp__plugin_figma_figma__get_design_context` with the provided Figma URL.
Also call `mcp__plugin_figma_figma__get_metadata` to retrieve the file/frame name.

Extract and record (this is the **normalized UI inventory** the shared phases
consume):

- **Screen name** and frame hierarchy
- **UI regions**: header, sidebar, main content, footer, modals/drawers
- **UI elements** per region: tables, forms, cards, buttons, icons, filters,
  pagination, alerts, modals
- **Data patterns**: tabular data, master-detail, wizard steps, read-only vs
  editable forms
- **Interaction patterns**: sorting, filtering, row selection, inline editing,
  expand/collapse
- **Color tokens** and **spacing rhythm** in use

---

## PHASE 2 — Identify existing component (or confirm new)

Search the codebase for any Angular component that renders the same screen.

```bash
grep -ri "<feature-name>" src --include="*.ts" -l
grep -ri "<feature-name>" src --include="*.html" -l
```

Heuristics for **existing**: matching selector/class name, route in
`app-routing.module.ts`, or feature module aligned to the screen purpose.

Heuristics for **new**: no matching selector/route/module, or Figma section
labelled "New", "v2", or "Proposed".

State clearly: **EXISTING** or **NEW**, with the file path if existing.

---

## PHASE 2b — Figma vs Code diff review (EXISTING components only)

**Mandatory for EXISTING. Do NOT skip.**

Read the existing `.html` and `.ts`, compare with Phase 1 context. Build a
differences table:

| Element | In Figma | In Code | Verdict |
|---------|----------|---------|---------|
| e.g. Filter dropdown | `<sympl-dropdown>` | `<sympl-dropdown>` | ✅ Match |
| e.g. Load button | absent | present | ⚠️ Differs |

Verdicts: ✅ Match · ⚠️ Differs · ➕ In code only · ➖ In Figma only

**Apply codebase pattern rules** (shared reference) to auto-resolve widget-level
differences — mark those ✅ **Kept existing pattern**. Only ask the user about
differences that affect **functionality or layout** (missing fields, wrong data,
structural changes).

**Do NOT proceed until all unresolved differences have user answers.**

---

## PHASES 3–7 — Execute from the shared reference

From here, follow **`.claude/references/angular-codegen.md`** exactly, in order:

- **Map components** — resolve against the Alloy manifest + real-usage grep,
  build the mapping table with **Source Signal** (Codebase / Alloy / Fallback)
  and **Confidence** columns.
- **ANSI layout diagram**.
- **Implementation plan** — new-component plan (5a) or existing-component update
  plan (5b, for EXISTING screens from Phase 2b).
- **Approval gate (confidence-filtered)** — auto-accept HIGH silently; surface
  only LOW/Fallback mappings and functional/layout ambiguity. Wait for approval.
- **Code generation** — all p-table / paginator / checkbox / `@if`-`@for` /
  `--sympl-*` / `cm-app-{name}` / standalone / `takeUntilDestroyed()` rules,
  then lint-and-fix and offer `pr-raise`.

Apply the shared **GUARDRAILS** section throughout. **Never skip Phase 2b** for
existing components, and **never proceed past it** with unresolved
functional/layout differences.
