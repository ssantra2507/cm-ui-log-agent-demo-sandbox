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

| Element              | In Figma           | In Code                            | Verdict    |
| -------------------- | ------------------ | ---------------------------------- | ---------- |
| e.g. Load button     | absent             | present (`<sympl-primary-button>`) | ⚠️ Differs |
| e.g. Tab strip       | `<sympl-tab>`      | ngx-bootstrap `<tabset>`           | ⚠️ Differs |
| e.g. Filter dropdown | `<sympl-dropdown>` | `<sympl-dropdown>`                 | ✅ Match   |

Verdicts:

- ✅ **Match** — Figma and code agree; no change needed
- ⚠️ **Differs** — Figma and code disagree; needs clarification
- ➕ **In code only** — exists in code but absent from Figma
- ➖ **In Figma only** — exists in Figma but absent from code

**After building the table, apply this triage rule before asking the user:**

### Triage rule — codebase pattern wins over Figma for UI widgets

When Figma and code disagree on **which component/widget to use** for the same
element (e.g. Figma shows `<sympl-check-box>` but code uses a raw
`<input type="checkbox">`), **do NOT automatically follow Figma**. Instead:

1. **Search the codebase** for how that widget type is used elsewhere
   (e.g. `grep -r "type=\"checkbox\""` or `grep -r "sympl-check-box"`).
2. **Identify the dominant pattern** — whichever is used more widely is the
   project standard.
3. **Auto-resolve** the difference using the dominant pattern and mark it
   ✅ **Kept existing pattern** in the table. No need to ask the user.
4. Only surface the difference as a question if the existing pattern is
   inconsistent (multiple approaches used, no clear winner).

Examples of auto-resolved differences (keep existing):
- Figma: `<sympl-check-box>` → Code: `<input type="checkbox" class="form-check-input">` → **keep raw input** (Bootstrap form pattern used throughout app)
- Figma: `<sympl-tab>` → Code: `<tabset type="pills">` → **keep ngx-bootstrap tabset**
- Figma: Alloy date picker → Code: `<cm-date>` custom control → **keep `<cm-date>`**

Only ask the user about differences that affect **functionality or layout**
(missing fields, wrong data, structural changes) — not widget-level style choices
where the existing codebase has a clear established pattern.

**Do NOT proceed to Phase 3 until the user has answered all clarification
questions that remain after auto-resolution.** Record all decisions and carry
them forward into the plan.

---

## PHASE 3 — Map Alloy design-system components

Call `mcp__symplr-alloy__analyze_layout_requirements` with the list of UI
elements extracted in Phase 1.

Then for each major element, call `mcp__symplr-alloy__find_components_for_pattern`
to retrieve the canonical Alloy component name, selector, and key inputs.

Build a **component mapping table**:

| UI Element (Figma)  | Component                  | Selector                    | Notes                              |
| ------------------- | -------------------------- | --------------------------- | ---------------------------------- |
| Data table          | PrimeNG `p-table`          | `<p-table>`                 | Inside `<div class="common-grid">` |
| Primary button      | Alloy                      | `<sympl-primary-button>`    | `text`, `disabled`, `icon` attrs   |
| Secondary button    | Alloy                      | `<sympl-secondary-button>`  | `text`, `size`, `icon` attrs       |
| Tertiary/link btn   | Alloy                      | `<sympl-tertiary-button>`   | `text`, `size`, `icon` attrs       |
| Dropdown/select     | Alloy                      | `<sympl-dropdown>`          | `label`, `options`, `(symplvalue)` |
| Search box          | Alloy                      | `<sympl-search-box>`        |                                    |
| Checkbox            | Bootstrap (existing pattern) | `<input type="checkbox" class="form-check-input">` | Wrapped in `<label class="form-check">` |
| Icon                | Alloy                      | `<sympl-icon name="si-*">` | Use `si-*` icon names              |
| Paginator           | Alloy                      | `<sympl-paginator>`         | See pagination pattern below       |
| …                   | …                          | …                           | …                                  |

Cross-check against existing app patterns:

**IMPORTANT — codebase pattern wins.** Before mapping any Figma element to an
Alloy component, check how similar elements are implemented in the existing
codebase. Use the existing pattern for consistency, even if Figma shows a
different component. Only use a new Alloy component if there is no existing
codebase pattern for that element type.

Common established patterns to follow:
- Tables → **always `<p-table>` inside `<div class="common-grid">`** — never a
  native `<table>`. Global styles apply column dividers, hover, and Alloy tokens
  only to `.p-datatable`. Use `class="color-table"` for standard styling.
- Checkboxes → `<input type="checkbox" class="form-check-input">` wrapped in
  `<label class="form-check">` (Bootstrap pattern) — NOT `<sympl-check-box>`
  unless already used in the same feature module
- Date inputs → `<cm-date>` custom control (from `CmCoreModule`) — NOT Alloy
  date picker
- Forms → Reactive Forms (`FormGroup`/`FormControl`) with `CmCoreModule` controls
  for custom fields; ngx-formly only for dynamic form definitions
- Modals → `BsModalService` with components from `cm-core/modal/`
- Tabs (in-module section navigation) → `<tabset type="pills">` from
  ngx-bootstrap. Do NOT confuse with footer pills — those are a separate system
  managed by `OpenitemsService`; never generate footer pill code from a Figma screen.
- Pagination → `<sympl-paginator>` — see pattern below

---

## PHASE 4 — ANSI layout diagram

Render an ASCII/ANSI box-art representation of the screen layout.
Show each UI region and label the Alloy component that fills it.
Use box-drawing characters and column alignment to communicate hierarchy and
relative proportion.

Example style (adapt to actual Figma layout):

```
┌─────────────────────────────────────────────────────────────────┐
│  Page Title                    [sympl-secondary-button] + Add   │
├──────────┬──────────────────────────────────────────────────────┤
│          │  Filter: [sympl-search-box] [sympl-dropdown]         │
│          ├──────────────────────────────────────────────────────┤
│          │  [p-table class="color-table"] common-grid wrapper   │
│  Nav     │  ┌──────┬────────────┬──────────┬─────────┐         │
│  Item 1  │  │ Col1 │ Col2       │ Type     │ Actions │         │
│  Item 2  │  ├──────┼────────────┼──────────┼─────────┤         │
│  Item 3  │  │  …   │  …         │ badge    │[sympl-  │         │
│          │  │      │            │ span     │tertiary]│         │
│          │  └──────┴────────────┴──────────┴─────────┘         │
│          │  [sympl-paginator]                        1-20/240   │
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
>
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
- Tables: **always use `p-table` (PrimeNG) — never a native `<table>`**. The
  global `styles.scss` applies column header dividers, row hover, and Alloy
  table tokens only to `.p-datatable` elements; a native table misses all of
  them. Pattern:
  ```html
  <div class="common-grid">
    <p-table
      class="color-table"
      [value]="data()"
      [scrollable]="true"
      scrollHeight="flex"
      [lazy]="true"
      (onSort)="customSort($event)"
    >
      <ng-template pTemplate="header">
        <tr>
          <th [pSortableColumn]="'fieldName'" class="border-gap position-relative">
            Column Label
            <i class="si-sm float-end" [ngClass]="{
              'si-arrow-up-down': sortField !== 'fieldName' || sortOrder === null,
              'si-arrow-up':      sortField === 'fieldName' && sortOrder === 1,
              'si-arrow-down':    sortField === 'fieldName' && sortOrder === -1
            }"></i>
            <span class="border-space-between"></span>
          </th>
        </tr>
      </ng-template>
      <ng-template pTemplate="body" let-row>
        <tr>
          <td>{{ row.fieldName }}</td>
        </tr>
      </ng-template>
    </p-table>
  </div>
  ```
- Tabs (in-module section navigation): `<tabset type="pills">` from
  ngx-bootstrap. Never generate footer pill code — that is a separate system.
- Pagination: always `<sympl-paginator>` (Alloy web component). Place it
  **directly below the table, left-aligned** (no centering wrapper) unless the
  Figma explicitly positions it differently (e.g. centered or right-aligned).
  Wrap in a `<div class="pt-2">` to add top spacing:
  ```html
  <div class="pt-2">
    <sympl-paginator
      compact="true"
      [current]="currentPage()"
      [page-size]="pageSize()"
      [total]="totalCount()"
      (paginate)="onPageChange($event)"
    ></sympl-paginator>
  </div>
  ```
  Handler in TS:
  ```typescript
  onPageChange(event: { detail?: { page?: number } }): void {
    const page = event.detail?.page ?? 1;
    if (page !== this.currentPage()) this.loadPage(page);
  }
  ```
- Sortable columns: included in the `p-table` pattern above. Component TS:
  ```typescript
  sortField = '';
  sortOrder: number = 1;

  customSort(event?: { field: string; order: number }): void {
    if (event) {
      this.sortField = event.field;
      this.sortOrder = event.order;
    }
    // client-side: sort local array  /  server-side: re-fetch with sort params
  }
  ```
- Action buttons: `<sympl-primary-button>`, `<sympl-secondary-button>`,
  `<sympl-tertiary-button>` — match variant to Figma design
- Status/type columns: use a styled `<span>` with a CSS class for badge pills
  (e.g. `<span class="report-type-badge">{{ row.type }}</span>`) — check the
  existing codebase for the badge pattern before introducing a new component
- Filter bar: `<sympl-search-box>` or `<sympl-dropdown>` + chips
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
- **Always prefer the existing codebase pattern** over Figma's component choice.
  Search the codebase before adopting any Alloy component shown in Figma —
  if the app uses a different widget for that element type, use the app's widget.
- **Always add `AuthenticationGuard`** to new routes.
- **If mock data is needed**, define a typed `const MOCK_DATA` array; do not
  reach out to real APIs unless the service already exists.
- **Keep bundle impact in mind** — use `@defer` for heavy sections and lazy-load
  the new module via `loadComponent` or `loadChildren`.
