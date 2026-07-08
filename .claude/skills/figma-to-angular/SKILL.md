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

## CODEBASE PATTERN RULES (apply throughout all phases)

These rules govern every component and widget choice. **Figma is a design
reference, not the implementation authority.** The existing codebase is.

1. **Selector naming**: always `cm-app-{component-name}` (e.g.
   `cm-app-report-table`, `cm-app-patient-search`).

2. **Widget choice — codebase wins**: before adopting any component shown in
   Figma, grep the codebase for how that widget type is already used. Use the
   dominant existing pattern. Only introduce a new component if nothing similar
   exists. Auto-resolve Figma-vs-code widget differences without asking the user.

3. **Established patterns to always follow**:
   - Tables → `<p-table class="color-table">` inside `<div class="common-grid">` — never native `<table>`
   - Checkboxes → `<input type="checkbox" class="form-check-input">` in `<label class="form-check">` — not `<sympl-check-box>`
   - Date inputs → `<cm-date>` (CmCoreModule) — not Alloy date picker
   - Forms → Reactive Forms with CmCoreModule controls; ngx-formly for dynamic forms only
   - Tabs → `<tabset type="pills">` (ngx-bootstrap) for in-module section navigation; never generate footer pill code
   - Modals → `BsModalService` with components from `cm-core/modal/`
   - Pagination → `<sympl-paginator>` left-aligned below the table in `<div class="pt-2">`
   - Buttons → `<sympl-primary-button>`, `<sympl-secondary-button>`, `<sympl-tertiary-button>`
   - Icons → `<sympl-icon name="si-*">`

4. **Styling**: use `--sympl-*` CSS custom properties (e.g.
   `--sympl-color-primary`, `--sympl-spacing-*`). No hardcoded colours. BEM
   naming for local classes. Avoid `::ng-deep` unless unavoidable (comment why).

---

## PHASE 1 — Fetch Figma design context

Call `mcp__plugin_figma_figma__get_design_context` with the provided Figma URL.
Also call `mcp__plugin_figma_figma__get_metadata` to retrieve the file/frame name.

Extract and record:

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

**Apply codebase pattern rules** to auto-resolve widget-level differences
(see rules above) — mark those ✅ **Kept existing pattern**. Only ask the user
about differences that affect **functionality or layout** (missing fields, wrong
data, structural changes).

**Do NOT proceed to Phase 3 until all unresolved differences have user answers.**

---

## PHASE 3 — Map components

Call `mcp__symplr-alloy__analyze_layout_requirements` with the UI element list.

Build a **component mapping table** applying the codebase pattern rules:

| UI Element (Figma) | Component | Selector | Notes |
|--------------------|-----------|----------|-------|
| Data table | PrimeNG | `<p-table class="color-table">` | Inside `<div class="common-grid">` |
| Primary button | Alloy | `<sympl-primary-button>` | `text`, `disabled`, `icon` |
| Secondary button | Alloy | `<sympl-secondary-button>` | `text`, `size`, `icon` |
| Tertiary button | Alloy | `<sympl-tertiary-button>` | `text`, `size`, `icon` |
| Dropdown | Alloy | `<sympl-dropdown>` | `label`, `options`, `(symplvalue)` |
| Search box | Alloy | `<sympl-search-box>` | |
| Checkbox | Bootstrap | `<input type="checkbox" class="form-check-input">` | In `<label class="form-check">` |
| Icon | Alloy | `<sympl-icon name="si-*">` | `si-*` names |
| Paginator | Alloy | `<sympl-paginator>` | See pattern in Phase 7 |
| … | … | … | … |

---

## PHASE 4 — ANSI layout diagram

Render an ASCII box-art diagram of the screen. Label each region with the
component selector and its source module (`CmCoreModule`, `PrimeNG`,
`ngx-bootstrap`, etc.).

```
┌─────────────────────────────────────────────────────────────────┐
│  Page Title                 [sympl-secondary-button] + Add      │
├─────────────────────────────────────────────────────────────────┤
│  Filter: [sympl-search-box]  [sympl-dropdown]                   │
├─────────────────────────────────────────────────────────────────┤
│  [p-table class="color-table"] inside <div class="common-grid"> │
│  ┌────────────┬────────────┬──────────┬────────────┐            │
│  │ Col1 ↕     │ Col2 ↕     │ Type ↕   │ Actions    │            │
│  ├────────────┼────────────┼──────────┼────────────┤            │
│  │  …         │  …         │ <span>   │[sympl-     │            │
│  │            │            │ badge    │ tertiary]  │            │
│  └────────────┴────────────┴──────────┴────────────┘            │
│  [sympl-paginator]                              1–5 / 50        │
└─────────────────────────────────────────────────────────────────┘
```

---

## PHASE 5 — Implementation plan

### 5a — New component plan

1. **Module placement** — which `cm-{feature}` module, or create new
2. **File list**:
   - `cm-{feature}/{name}/{name}.component.ts`
   - `cm-{feature}/{name}/{name}.component.html`
   - `cm-{feature}/{name}/{name}.component.scss`
   - `cm-{feature}/{name}/{name}.component.spec.ts`
   - Route in `cm-{feature}-routing.module.ts`
   - Service in `cm-services/{domain}/{name}.service.ts` (if needed)
   - Model in `cm-model/{name}.ts` (if needed)
3. **Mock data** — typed `const MOCK_DATA` + `useMockData` flag if API not yet wired
4. **Unit test outline** — key interactions to cover

### 5b — Existing component update plan

1. **File(s) to change** with line ranges
2. **Template changes** — sections to add/remove/restructure
3. **Style changes** — class names, token overrides
4. **Logic changes** — new inputs, computed signals, service calls
5. **Test updates** — new cases / changed assertions

---

## PHASE 6 — User approval gate

Present the component mapping table (Phase 3), ANSI diagram (Phase 4), and
plan (Phase 5), then ask:

> **Ready to generate code?**
> - **yes** — proceed with full implementation
> - **plan only** — stop and save plan as markdown
> - **no / feedback** — revise the plan

**Do NOT write any Angular files until the user approves.**

---

## PHASE 7 — Code generation (after approval)

Follow all CLAUDE.md conventions strictly.

### Component scaffold (new)

```typescript
// cm-{feature}/{name}/{name}.component.ts
import { Component, OnInit, inject, signal, DestroyRef,
         CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  standalone: true,
  selector: 'cm-app-{name}',
  templateUrl: './{name}.component.html',
  styleUrl: './{name}.component.scss',
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class {Name}Component implements OnInit {
  private destroyRef = inject(DestroyRef);

  data = signal<{Model}[]>([]);
  loading = signal(false);

  ngOnInit(): void { this.loadData(); }
  private loadData(): void { /* service call */ }
}
```

### Template rules

- Control flow: `@if` / `@for` / `@switch` — never `*ngIf` / `*ngFor`
- Tables — always `p-table`, never native `<table>`:
  ```html
  <div class="common-grid">
    <p-table class="color-table" [value]="data()"
             [customSort]="true" (sortFunction)="customSort($event)">
      <ng-template pTemplate="header">
        <tr>
          <th pSortableColumn="fieldName"
              class="border-gap position-relative col-field-name">
            Column Label
            <i class="si-sm float-end" [ngClass]="{
              'si-arrow-up-down': sortField !== 'fieldName',
              'si-arrow-up':      sortField === 'fieldName' && sortOrder === 1,
              'si-arrow-down':    sortField === 'fieldName' && sortOrder === -1
            }"></i>
            <span class="border-space-between"></span>
          </th>
        </tr>
      </ng-template>
      <ng-template pTemplate="body" let-row>
        <tr>
          <td class="col-field-name">{{ row.fieldName }}</td>
        </tr>
      </ng-template>
    </p-table>
  </div>
  ```
  Sort TS pattern:
  ```typescript
  sortField = '';
  sortOrder = 1;
  customSort(event?: { field: string; order: number }): void {
    if (event) { this.sortField = event.field; this.sortOrder = event.order; }
    // client-side: re-sort array / server-side: re-fetch with sort params
  }
  ```
- Pagination — left-aligned below table, only render after data loads:
  ```html
  @if (pageCount() > 0) {
    <div class="pt-2">
      <sympl-paginator
        compact=""
        [current]="currentPage()"
        [pageSize]="pageSize()"
        [total]="totalCount()"
        (paginate)="onPageChange($event)"
      ></sympl-paginator>
    </div>
  }
  ```
  Handler TS:
  ```typescript
  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    const page = event.detail.page;
    if (page !== this.currentPage()) this.loadPage(page);
  }
  ```
- Tabs: `<tabset type="pills">` (ngx-bootstrap) for in-module navigation
- Checkboxes: `<input type="checkbox" class="form-check-input">` in
  `<label class="form-check">`
- Date fields: `<cm-date formControlName="...">` (CmCoreModule)
- Modals: `BsModalService.show(ModalComponent, { initialState })`

### Styling rules

- Use `--sympl-*` CSS custom properties (e.g. `--sympl-color-primary`,
  `--sympl-spacing-100`). No hardcoded colours.
- BEM naming for local classes
- Avoid `::ng-deep` unless unavoidable (comment why)
- **No inline `style="width:..."` on `<th>` or `<td>`** — define column widths
  as CSS classes in the component SCSS and apply the same class to both the
  `<th>` and its corresponding `<td>`:
  ```scss
  .col-report-name   { width: 22%; }
  .col-source-report { width: 18%; }
  .col-actions       { width: 10%; }
  ```

### After code generation

1. Run `npm run lint`
2. Fix any errors (`npm run lint -- --fix`) and re-run
3. Report lint result to user
4. If approved: offer to raise a PR via `pr-raise` skill

---

## GUARDRAILS

- **Never assume Figma is the source of truth.** Apply codebase pattern rules.
- **Never skip Phase 2b** for existing components.
- **Never proceed past Phase 2b** with unresolved functional/layout differences.
- **Never skip the Phase 6 approval gate** before writing files.
- **Never use `*ngIf` / `*ngFor`** — always Angular 21 control flow.
- **Never use NgRx/Redux** — use signal-based service pattern.
- **Never use native `<table>`** — always `p-table`.
- **Selector must be `cm-app-{name}`** — never `app-{name}`.
- **Always add `AuthenticationGuard`** to new routes.
- **If mock data is needed**: add `useMockData = true` flag to the service with
  a typed `const MOCK_DATA` array; set to `false` when real API is wired.
- **Keep bundle impact in mind** — `@defer` for heavy sections, lazy-load new
  modules via `loadComponent` / `loadChildren`.
