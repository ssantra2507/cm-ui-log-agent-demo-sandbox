# Angular Code Generation — Shared Reference

> **Shared by `figma-to-angular` and `prototype-to-angular`.**
> A skill's front-end (ingestion + identification) differs per design source
> (Figma nodes vs React prototype). Everything from **component mapping onward
> is identical** and lives here. Both skills Read this file, then execute the
> phases below using the *normalized UI inventory* their front-end produced.
>
> Throughout this file, **"the source"** means whatever design artifact the
> calling skill parsed (a Figma frame or a React prototype). **The source is a
> design reference, not the implementation authority. The existing codebase is.**

---

## CODEBASE PATTERN RULES (apply throughout every phase)

These rules govern every component and widget choice.

1. **Selector naming**: always `cm-app-{component-name}` (e.g.
   `cm-app-report-table`, `cm-app-patient-search`).

2. **Widget choice — codebase wins**: before adopting any component shown in
   the source, grep the codebase for how that widget type is already used. Use
   the dominant existing pattern. Only introduce a new component if nothing
   similar exists. Auto-resolve source-vs-code widget differences without asking
   the user.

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

## ALLOY SOURCE OF TRUTH — local manifest, not the MCP

Resolve every Alloy component against the **installed package manifest**, not the
`symplr-alloy` MCP. The MCP is unreliable here: it is on a private registry, is
frequently not loaded in the session, and `.mcp.json` may pin a different
version than the app actually uses. The manifest is offline, greppable, and
exact for the installed version.

- **Manifest**: `node_modules/@symplr-ux/alloy-components/docs/docs.json`
  — top-level `components` array (106 entries at `1.47.0`); each entry has
  `tag`, `props`, `events`, `slots`, `usage`, `dependencies`. Read a component's
  entry to get its exact tag, inputs, and outputs before using it.
- **Real-usage ranking** (how the app actually uses Alloy — highest signal for
  which component to pick):
  ```bash
  grep -rhoE "<sympl-[a-z0-9-]+" src --include=*.html | sed 's/<//' \
    | sort | uniq -c | sort -rn | head -40
  ```
  Dominant in-app components: `sympl-icon`, `sympl-{tertiary,secondary,primary}-button`,
  `sympl-tooltip`, `sympl-tab`/`sympl-tabs`, `sympl-icon-button`, `sympl-dropdown`,
  `sympl-text-field`, `sympl-paginator`, `sympl-search-box`, `sympl-modal`.
- **Codebase-vs-Alloy divergences to respect** (codebase wins):
  - Dates → `<cm-date>` (CmCoreModule), **not** `sympl-datepicker` (exists in
    Alloy, effectively unused in the app).
  - Checkboxes → the rule prefers bootstrap `form-check-input`; note
    `sympl-check-box` *does* appear in the app, so treat a checkbox as a
    MEDIUM-confidence item worth confirming rather than a silent HIGH.
- If the manifest is ever missing (fresh clone, no install), fall back to the
  MCP tools **only if they are actually loaded** (`ToolSearch` for
  `mcp__symplr-alloy__*`); otherwise ask the user to `npm install`.

---

## PHASE — Map components

Resolve each element against the Alloy manifest + real-usage ranking above
(not the MCP). Build a **component mapping table** applying the codebase pattern
rules. The two
right-most columns are **required** — they record *why* each mapping was chosen
and *how confident* the resolution is (used by the approval gate to decide what
to surface):

| UI Element | Component | Selector | Source Signal | Confidence | Notes |
|------------|-----------|----------|---------------|------------|-------|
| Data table | PrimeNG | `<p-table class="color-table">` | Codebase | HIGH | Inside `<div class="common-grid">` |
| Primary button | Alloy | `<sympl-primary-button>` | Codebase | HIGH | `text`, `disabled`, `icon` |
| Secondary button | Alloy | `<sympl-secondary-button>` | Codebase | HIGH | `text`, `size`, `icon` |
| Tertiary button | Alloy | `<sympl-tertiary-button>` | Codebase | HIGH | `text`, `size`, `icon` |
| Dropdown | Alloy | `<sympl-dropdown>` | Alloy | MEDIUM | `label`, `options`, `(symplvalue)` |
| Search box | Alloy | `<sympl-search-box>` | Alloy | MEDIUM | |
| Checkbox | Bootstrap | `<input type="checkbox" class="form-check-input">` | Codebase | HIGH | In `<label class="form-check">` |
| Date field | CmCore | `<cm-date>` | Codebase | HIGH | `formControlName` |
| Icon | Alloy | `<sympl-icon name="si-*">` | Codebase | HIGH | `si-*` names |
| Paginator | Alloy | `<sympl-paginator>` | Codebase | HIGH | See pattern below |
| … | … | … | … | … | … |

**Source Signal** is one of: `Codebase` (matched an existing pattern — always
wins), `Alloy` (resolved via the local Alloy manifest), `Fallback` (semantic HTML + tokens, no
codebase/Alloy match). **Confidence** is HIGH / MEDIUM / LOW.

**Contract verification (required before any Alloy mapping is HIGH).** A tag-name
match is not enough. For each Alloy component confirm — from the manifest AND the
model `.d.ts` (`node_modules/@symplr-ux/alloy-components/dist/types/model/*.d.ts`):
- **Render model** matches the design's visual intent (e.g. `sympl-split-button`
  is a 2-segment *secondary* control with no primary variant — a solid CTA that
  opens a menu is `sympl-primary-button` + `sympl-contextual-menu`).
- **Option/item interface** — `{ key, text, icon?, disabled? }`
  (`ISymplContextualMenuItem` / `ISymplDropdownOption`), **never** `{label,value}`.
- **Event payload** — `(selected)` → `$event.detail.key`; `(symplvalue)` →
  `$event.detail`.
- **Icons** carried onto the control AND each menu option / row action, as `si-*`
  (verify in `node_modules/@symplr-ux/alloy-icons/dist/icons.css`).

**CSS-class globality (required before reusing a layout class).** Grep
`grep -rl "\.<class>" src --include=*.scss` — if it appears in only one
component's scss it is LOCAL; redefine the rule in the new component's scss or
build the layout explicitly. Known-local: `.padding-content` (`0 3.5rem`),
`.main-title-container`. Known-global: `.page-title`, `.common-grid`,
`.color-table`, `.form-check`.

---

## PHASE — ANSI layout diagram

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

## PHASE — Implementation plan

### New component plan

1. **Module placement** — which `cm-{feature}` module, or create new
2. **File list**:
   - `cm-{feature}/{name}/{name}.component.ts`
   - `cm-{feature}/{name}/{name}.component.html`
   - `cm-{feature}/{name}/{name}.component.scss`
   - `cm-{feature}/{name}/{name}.component.spec.ts`
   - Route in `cm-{feature}-routing.module.ts`
   - Service in `cm-services/{domain}/{name}.service.ts` (if needed)
   - Model in `cm-model/{name}.ts` (if needed)
3. **State mapping** (when the source carries client-side state, e.g. a React
   prototype): React `useState` → Angular `signal()`; derived values →
   `computed()`; `onClick`/`onChange`/`onSubmit` → stubbed handler methods with
   a `// TODO: wire behaviour` marker. Do **not** invent business/validation
   rules the source doesn't specify — leave the handler stubbed.
4. **Mock data** — typed `const MOCK_DATA` + `useMockData` flag if API not yet wired
5. **Unit test outline** — key interactions to cover

### Existing component update plan

1. **File(s) to change** with line ranges
2. **Template changes** — sections to add/remove/restructure
3. **Style changes** — class names, token overrides
4. **Logic changes** — new inputs, computed signals, service calls
5. **Test updates** — new cases / changed assertions

---

## PHASE — User approval gate (confidence-filtered)

Present the component mapping table, ANSI diagram, and plan. **Auto-accept all
HIGH-confidence mappings silently** — do not ask about them. Surface for review
**only**:

- Any mapping with **LOW** confidence or `Fallback` source signal
- Ambiguous field → control matches (more than one plausible codebase pattern)
- Structural/functional ambiguity (is a section a modal or inline? wizard steps?
  master-detail? missing fields?)

Then ask:

> **Ready to generate code?**
> - **yes** — proceed with full implementation
> - **plan only** — stop and save plan as markdown
> - **no / feedback** — revise the plan

**Do NOT write any Angular files until the user approves.**

---

## PHASE — Code generation (after approval)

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

- **Never assume the source is the source of truth.** Apply codebase pattern rules.
- **Never skip the approval gate** before writing files.
- **Never use `*ngIf` / `*ngFor`** — always Angular 21 control flow.
- **Never use NgRx/Redux** — use signal-based service pattern.
- **Never use native `<table>`** — always `p-table`.
- **Selector must be `cm-app-{name}`** — never `app-{name}`.
- **Always add `AuthenticationGuard`** to new routes.
- **Every new component MUST be `standalone: true`** and clean up subscriptions
  with `takeUntilDestroyed()` — never `SubSink`, never add to an NgModule's
  `declarations`.
- **If mock data is needed**: add `useMockData = true` flag to the service with
  a typed `const MOCK_DATA` array; set to `false` when real API is wired.
- **Keep bundle impact in mind** — `@defer` for heavy sections, lazy-load new
  modules via `loadComponent` / `loadChildren`.
