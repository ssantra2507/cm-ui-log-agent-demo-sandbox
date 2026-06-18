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

## PHASE 0 — Load prerequisites

Before doing anything else, load **both** required skill resources:

1. Invoke skill `figma:figma-use` to load Figma MCP context.
2. Use `ToolSearch` to resolve schemas for:
   - `mcp__plugin_figma_figma__get_design_context`
   - `mcp__plugin_figma_figma__get_screenshot`
   - `mcp__plugin_figma_figma__get_metadata`
   - `mcp__symplr-alloy__get_alloy_component`
   - `mcp__symplr-alloy__find_components_for_pattern`
   - `mcp__symplr-alloy__search_alloy_docs`
   - `mcp__symplr-alloy__get_design_tokens`
   - `mcp__symplr-alloy__analyze_layout_requirements`

---

## PHASE 1 — Fetch Figma design context

Call `mcp__plugin_figma_figma__get_design_context` with the provided Figma URL.
Also call `mcp__plugin_figma_figma__get_metadata` to retrieve the file/frame name.

Extract and record:
- **Screen name** and frame hierarchy
- **UI regions**: header, sidebar, main content, footer, modals/drawers
- **UI elements** per region: tables, forms, cards, chips, buttons, icons,
  navigation, filters, pagination, badges, alerts, modals
- **Data patterns**: tabular data, master-detail, wizard steps, read-only vs
  editable forms
- **Interaction patterns**: sorting, filtering, row selection, inline editing,
  expand/collapse
- **Color tokens**: primary, secondary, neutral, semantic (success/warning/error)
- **Typography scale** in use
- **Spacing rhythm** (4 px / 8 px grid?)

---

## PHASE 2 — Identify existing component (or confirm new)

Search the codebase for any Angular component that renders the same screen.

```bash
# Find by screen/feature name extracted from Figma metadata
grep -ri "<feature-name>" src --include="*.ts" -l
grep -ri "<feature-name>" src --include="*.html" -l
```

Heuristics for **existing**:
- A `.component.ts` file whose selector or class name closely matches the Figma
  frame name
- A route in `app-routing.module.ts` pointing to that component
- A module in `cm-{feature}/` whose domain aligns with the screen purpose

Heuristics for **new**:
- No matching selector, route, or module found
- Screen appears in a Figma section labelled "New", "v2", or "Proposed"

State clearly: **EXISTING** or **NEW**, with the file path if existing.

---

## PHASE 2b — Figma vs Code diff review (EXISTING components only)

**This phase is MANDATORY when the component is EXISTING. Do NOT skip it.**

Read the existing component's `.html` template and `.ts` file, then compare
them side-by-side with the Figma design context extracted in Phase 1.

Build a **differences table** covering every UI element:

| Element | In Figma | In Code | Verdict |
|---------|----------|---------|---------|
| e.g. Load button | absent | present (`<sympl-primary-button>`) | ⚠️ Differs |
| e.g. Tab strip | `<sympl-tab>` | ngx-bootstrap `<tabset>` | ⚠️ Differs |
| e.g. Filter dropdown | `<sympl-dropdown>` | `<sympl-dropdown>` | ✅ Match |

Verdicts:
- ✅ **Match** — Figma and code agree; no change needed
- ⚠️ **Differs** — Figma and code disagree; needs clarification
- ➕ **In code only** — exists in code but absent from Figma
- ➖ **In Figma only** — exists in Figma but absent from code

**After building the table, STOP and present ALL differences to the user.**

For every ⚠️ / ➕ / ➖ row, ask the user explicitly:

> **Figma vs Code differences found — please clarify before proceeding:**
>
> For each discrepancy, present it as a question, e.g.:
> - The Figma does not show a **"Load reports" button**, but the code has one.
>   Should we **keep it** (requirement change not yet reflected in Figma) or
>   **remove it** to match Figma?
> - The Figma uses `<sympl-tab>` for tab navigation, but the code uses
>   ngx-bootstrap `<tabset>`. Should we **update to `<sympl-tab>`** or **keep
>   ngx-bootstrap**?
>
> Please answer each question before I build the implementation plan.

**Do NOT proceed to Phase 3 until the user has answered all clarification
questions.** Record the user's decisions and carry them forward into the plan.

---

## PHASE 3 — Map Alloy design-system components

Call `mcp__symplr-alloy__analyze_layout_requirements` with the list of UI
elements extracted in Phase 1.

Then for each major element, call `mcp__symplr-alloy__find_components_for_pattern`
to retrieve the canonical Alloy component name, selector, and key inputs.

Build a **component mapping table**:

| UI Element (Figma) | Alloy Component | Selector | Notes |
|--------------------|-----------------|----------|-------|
| Data table         | `AlDataTable` / PrimeNG `p-table` | `<p-table>` | Use inside `<div class="grid-container">` |
| Action button      | `AlButton`      | `<al-button>` | variant, size props |
| Filter chip        | `AlChip`        | `<al-chip>` | |
| Status badge       | `AlBadge`       | `<al-badge>` | |
| … | … | … | … |

Cross-check against existing app patterns:
- Tables → `<p-table>` wrapped in a `<div class="grid-wrapper">`, using
  `[scrollable]="true"` and `scrollHeight` for sticky headers
- Forms → Reactive Forms with ngx-formly or typed `FormControl<T>`
- Modals → `BsModalService` with components from `cm-core/modal/`
- Pills/tabs → `<tabset type="pills">` from ngx-bootstrap
- Pagination → `<al-pagination>` or PrimeNG `<p-paginator>`

---

## PHASE 4 — ANSI layout diagram

Render an ASCII/ANSI box-art representation of the screen layout.
Show each UI region and label the Alloy component that fills it.
Use box-drawing characters and column alignment to communicate hierarchy and
relative proportion.

Example style (adapt to actual Figma layout):

```
┌─────────────────────────────────────────────────────────────────┐
│  [al-page-header]  Screen Title            [al-button] + Add    │
├──────────┬──────────────────────────────────────────────────────┤
│ [al-side │  [al-toolbar]  Filter: [al-input] [al-chip×3]        │
│  -nav]   ├──────────────────────────────────────────────────────┤
│          │  [p-table scrollable]                                 │
│  Nav     │  ┌──────┬────────────┬──────────┬─────────┐         │
│  Item 1  │  │ Col1 │ Col2       │ Status   │ Actions │         │
│  Item 2  │  ├──────┼────────────┼──────────┼─────────┤         │
│  Item 3  │  │  …   │  …         │[al-badge]│[al-btn] │         │
│          │  └──────┴────────────┴──────────┴─────────┘         │
│          │  [al-paginator]                           1-20/240   │
└──────────┴──────────────────────────────────────────────────────┘
```

Annotate each box with:
- Alloy component name in `[brackets]`
- Angular module where it lives (`CmCoreModule`, `PrimeNG`, `ngx-bootstrap`, etc.)

---

## PHASE 5 — Implementation plan

### 5a — New component plan

If **NEW**, produce a numbered plan:

1. **Module placement** — which `cm-{feature}` module to add to, or create new
2. **File list** to create:
   - `cm-{feature}/{name}/{name}.component.ts`
   - `cm-{feature}/{name}/{name}.component.html`
   - `cm-{feature}/{name}/{name}.component.scss`
   - `cm-{feature}/{name}/{name}.component.spec.ts`
   - Route addition in `cm-{feature}-routing.module.ts`
   - Service addition in `cm-services/{domain}/{name}.service.ts` (if needed)
   - Model addition in `cm-model/{name}.ts` (if needed)
3. **Angular 21 patterns** to apply:
   - Standalone component (`standalone: true`)
   - `OnPush` change detection
   - Signal-based state (`signal()`, `computed()`)
   - `inject()` for DI, `DestroyRef` for cleanup
   - `@if`, `@for` control flow
   - `@defer (on viewport)` for below-fold sections
4. **Alloy tokens to use** — list specific CSS custom properties from
   `mcp__symplr-alloy__get_design_tokens`
5. **Mock data shape** — TypeScript interface + inline `const MOCK_DATA` if the
   real API is not yet wired
6. **Unit test outline** — key interactions to cover

### 5b — Existing component update plan

If **EXISTING**, produce a diff-style plan:

1. **File(s) to change** with line ranges
2. **Template changes** — which sections to add/remove/restructure
3. **Style changes** — class names, token overrides
4. **Logic changes** — new inputs, computed signals, service calls
5. **Test updates** — new cases to add / existing assertions to change

---

## PHASE 6 — User approval gate

Present to the user:
- The component mapping table (Phase 3)
- The ANSI diagram (Phase 4)
- The full plan (Phase 5)

Then ask:

> **Ready to generate code?**
> - Type **yes** (or **y**) to proceed with full implementation.
> - Type **plan only** to stop here and save the plan as a markdown file.
> - Type **no** or provide feedback to revise the plan.

**Do NOT write any Angular files until the user approves.**

---

## PHASE 7 — Code generation (after approval)

Follow all CLAUDE.md conventions strictly.

### Component scaffold (new)

```typescript
// cm-{feature}/{name}/{name}.component.ts
import { Component, OnInit, inject, signal, computed, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
// Alloy + PrimeNG imports...

@Component({
  standalone: true,
  selector: 'app-{name}',
  templateUrl: './{name}.component.html',
  styleUrls: ['./{name}.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, /* Alloy modules, PrimeNG modules */],
})
export class {Name}Component implements OnInit {
  private destroyRef = inject(DestroyRef);

  // signals
  data = signal<{Model}[]>([]);
  loading = signal(false);
  selectedRow = signal<{Model} | null>(null);

  ngOnInit() { this.loadData(); }

  private loadData() { /* service call */ }
}
```

### Template rules

- Use `@if` / `@for` / `@switch` — never `*ngIf` / `*ngFor`
- Tables: `<p-table [value]="data()" [scrollable]="true" scrollHeight="flex">`
  wrapped in `<div class="table-container">`
- Paginator: `<p-paginator>` or `<al-paginator>` below the table
- Action buttons: `<al-button variant="primary">` / `<al-button variant="ghost">`
- Status columns: `<al-badge [status]="row.status">`
- Filter bar: `<al-input>` + `<al-chip>` components in a flex toolbar row
- Modals: open via `BsModalService.show(ModalComponent, { initialState })`

### Styling rules

- Use Alloy CSS custom properties (`--al-color-primary`, `--al-spacing-*`)
- No hardcoded px colors — use tokens
- Use BEM naming for local classes
- Avoid `::ng-deep` unless unavoidable (comment why)

### After code generation

1. Run `npm run lint`
2. If lint errors: fix automatically (`npm run lint -- --fix`) then re-run
3. Report lint result to user
4. If approved by user: offer to raise a PR via `pr-raise` skill

---

## OUTPUT FORMAT SUMMARY

### Phase 1 output — Design context summary
List of extracted UI elements per region.

### Phase 2 output — Component identification
`EXISTING: src/cm-{feature}/...` or `NEW: suggested path`

### Phase 3 output — Alloy component mapping table
Markdown table as described.

### Phase 4 output — ANSI layout diagram
Box-art diagram with labelled Alloy components.

### Phase 5 output — Implementation plan
Numbered steps, file list, Angular 21 patterns to apply.

### Phase 6 output — Approval prompt
(Wait for user response before continuing.)

### Phase 7 output — Generated files
Full file contents, then lint result, then PR offer.

---

## GUARDRAILS

- **Never assume Figma is the source of truth for existing components.** Figma
  may be out of date. Always surface every Figma-vs-code difference to the user
  as an explicit question (Phase 2b) and wait for answers before planning.
- **Never proceed past Phase 2b with unresolved differences.** Every ⚠️ / ➕ / ➖
  row must have a user decision before Phase 3 begins.
- **Never skip the approval gate** (Phase 6) before writing files.
- **Never use `*ngIf` / `*ngFor`** — always Angular 21 control flow.
- **Never use NgRx/Redux** — use signal-based service pattern.
- **Always use `OnPush`** change detection on new components.
- **Always wrap `p-table`** in a scrollable container div per existing patterns.
- **Always prefer Alloy components** over raw HTML equivalents.
- **Always add `AuthenticationGuard`** to new routes.
- **If mock data is needed**, define a typed `const MOCK_DATA` array; do not
  reach out to real APIs unless the service already exists.
- **Keep bundle impact in mind** — use `@defer` for heavy sections and lazy-load
  the new module via `loadComponent` or `loadChildren`.
