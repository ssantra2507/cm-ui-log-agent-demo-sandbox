# Prototype → Angular — Calibration Notes

> **Read by `prototype-to-angular` during the resolution cascade.** This file
> accumulates learned React-shape → Angular-pattern mappings discovered during
> calibration runs (see the skill's Calibration phase). Each entry raises
> confidence and reduces what the approval gate has to surface, moving accuracy
> from ~75% toward ~85%+ over time.
>
> Append a row whenever a calibration diff reveals a mapping the cascade got
> wrong or resolved with low confidence. Keep entries specific to *this* repo.

## Learned mappings

| React shape (tag / prop / class / field-name cue) | Correct Angular target | Source Signal | Confidence after learning | Notes |
|----------------------------------------------------|------------------------|---------------|---------------------------|-------|
| _(seed — replace with real findings)_ `<input type="date">` or placeholder `MM/DD/YYYY` | `<cm-date formControlName="…">` | Codebase | HIGH | Never Alloy date picker |
| _(seed)_ `<table>` with `.map()` rows | `<p-table class="color-table">` in `<div class="common-grid">` | Codebase | HIGH | Never native `<table>` |
| _(seed)_ `<input type="checkbox">` | `<input type="checkbox" class="form-check-input">` in `<label class="form-check">` | Codebase | HIGH | Never `<sympl-check-box>` |
| Row-level action icons (Open / Duplicate / Delete buttons per row) | `<sympl-quick-menu [items] [target] (selected)>` in a frozen right `<td>` | Codebase | HIGH | 16 files use quick-menu for row actions; do NOT emit loose `sympl-icon-button`s per row |
| Page "Help" button / bespoke help/tools menu in page header | `<sympl-tertiary-button icon="si-help-circle" text="Help">` in a `d-flex justify-content-between align-items-center` header row | Codebase | HIGH | Do NOT rely on `main-title-container`/`title-container` for layout — they are NOT global; build the flex row explicitly |
| Page `<h1>` title in landing header | `<h1 class="page-title mt-0">` inside an explicit `col-lg-12 d-flex justify-content-between` row | Codebase | HIGH | `.page-title` IS global (styles.scss). `.main-title-container` is NOT — verify before using |
| Status pill (Active/Inactive) or category pill (badge-style span) | styled `<span>` badge with `border-radius: 80px` + `--alloy-*` tokens | Codebase | HIGH | Do not use `sympl-text-badge` (rare, 1 file); a token-styled span matches the app |
| Primary "Create/New" CTA that opens a menu of sub-types | **solid `<sympl-primary-button icon="si-chevron-down">` + `<sympl-contextual-menu [target]=#btn [items] [visible] (selected)>`** | Codebase | HIGH | Resolved 2026-09-18: NOT `sympl-split-button` — that renders a 2-segment secondary control with no primary variant. Matches form-definition's button+contextual-menu idiom |
| Contextual/quick-menu option items | `ISymplContextualMenuItem` = `{ key, text, icon?, disabled? }`; icon is a `si-*` name | Alloy | HIGH | Resolved 2026-09-18: options MUST use `key`/`text` (NOT `label`/`value`); `(selected)` payload is `$event.detail.key`. Carry per-item `icon` from the prototype's icon imports |
| Filter dropdown (single-select status/type) | `<sympl-dropdown [options] (symplvalue)>` with options `{ key, text }` (`ISymplDropdownOption`) | Codebase | HIGH | 13 files. Prototype `<select>` → dropdown, NOT radios. `(symplvalue)` payload is `$event.detail` |
| Radio group inside a filter popover | prefer `<sympl-dropdown>` for single-select filters; `<sympl-radio-group>` only if the prototype shows discrete always-visible radios | Alloy | MEDIUM | A prototype `<select>` is a dropdown even if styled as a popover; don't downgrade to radios |
| Removable filter chips row ("Active filters: … ✕ / Clear all") | **shared `cm-filter-chip` control** (`cm-core/controls/filter-chip/`) — pill styled to match `recipient-multiselect`'s `.no-email-badge` (rounded 80px, `--alloy-*` tokens) + `.si si-x remove-icon` (hover→danger) | Codebase | HIGH | Resolved 2026-09-17: built as a reusable common component, not a one-off span. Reuse for any future filter-chip row |
| Typeahead/autocomplete suggestion dropdown under a search box | **reuse `cm-dictionary`** (has built-in typeahead + deep-search modal) with a local term source | Codebase | HIGH | Resolved 2026-09-17: do NOT build a custom suggestion popover; `cm-dictionary` is the app's typeahead. See `recipient-multiselect` for the pattern |
| Search box backed by CLIENT-SIDE / mock data (no dictionary API) | **`cm-dictionarylocal`** with `[forceLocalLookup]="true"` + `[searchFields]="['Code','Name']"` + `[dictdata]` | Codebase | HIGH | Resolved 2026-09-18: `cm-dictionary` calls the dictionary backend; for local/mock term lists use `cm-dictionarylocal`. `dictdata` shape = `{ Results: { NumResults, ColumnHeaders:['Name','Code'], Results:{ Dict:[{OID,Name,Code}] } } }` (`DictLookupAndLookupResults`); `(changed)` emits a `DictTermItem`. Both live in `CmCoreModule` (selector `cm-dictionarylocal`) |
| Removable filter-chip remove "✕" | `<i class="si si-x remove-icon">` (hover→danger) inside a token-styled span | Codebase | HIGH | Confirmed 2026-09-18 against `recipient-multiselect`; `.si si-x` is the app's inline-icon idiom (NOT `<sympl-icon>` for chip close) |
| A docked `SidePanel`/side-drawer whose single `footer` prop renders BOTH an exit action (Cancel/Close) AND the panel's mutating action together | **Split, never 1:1** — the mutating action alone in the panel's own `.sidebar-footer` (copy `move-encounter-sidebar.component.html:163-173`); the exit action moves to the shell's page-level `cm-form-footer`, which already exists for every tab in a shell like this | Codebase | HIGH | Resolved 2026-09-27 (18.28 Change Encounter Facility): Move Encounter's own sidebar footer has "exactly one button" by design — a duplicate Cancel inside the panel is a second exit trigger for the same screen. The prototype's single-footer `SidePanel` coupling (Cancel + primary action together) is the export tool's own convenience, not evidence of the target's split |

## Alloy component lookup

Resolve Alloy tags/props against the installed manifest, **not** the MCP:
`node_modules/@symplr-ux/alloy-components/docs/docs.json` (`components` array).
Rank choices by real in-app usage:
`grep -rhoE "<sympl-[a-z0-9-]+" src --include=*.html | sed 's/<//' | sort | uniq -c | sort -rn`.

## Root-cause lessons (why the first pass missed things) — MUST apply every run

Retrospective from the 2026-09-17/18 run. Every miss traced to one of these
three gaps. Fold these checks into Phases 1–2 so they don't recur:

1. **Do not discard the prototype's styling tokens or icon imports.** The React
   prototype named `--alloy-comp-color-action-*primarycta*` on the Create button
   and lucide icons (`Hash`, `Calculator`, `TrendingUp`, `Target`,
   `ClipboardList`) on every menu option. Those encode *primary-vs-secondary
   intent* and *per-item icons*. Phase-1 inventory MUST capture, per element:
   the CSS/token classes (esp. `*primarycta*` → solid primary) and any icon
   imports/usages, and carry them into the mapping. Map lucide → `si-*`
   (Hash→si-hash, Calculator→si-calculator, TrendingUp→si-trending-up,
   Target→si-target, ClipboardList→si-clipboard-list; verify in
   `node_modules/@symplr-ux/alloy-icons/dist/icons.css`).

2. **Verify the component CONTRACT, not just that the tag exists.** A tag-name
   match is NOT HIGH confidence. Before finalizing any Alloy mapping, open its
   manifest entry AND its `.d.ts` model and confirm: (a) what it *renders*
   (e.g. split-button = 2-segment secondary, has NO primary variant — wrong for
   a solid CTA); (b) the exact option/item interface (`{key,text,icon}` via
   `ISymplContextualMenuItem`/`ISymplDropdownOption`, NOT `{label,value}`);
   (c) the event payload shape (`$event.detail.key` / `$event.detail`). Getting
   these wrong renders empty menus or unstyled controls.

3. **Never rely on a CSS class without confirming it is global.** `padding-content`
   and `main-title-container` were copied from `focus-study-landing` assuming
   they were shared — they are defined LOCALLY per component. Before reusing any
   layout class, grep `src/**/*.scss` (and `styles.scss`): if it's only in one
   component's scss, copy the rule into the new component's scss or build the
   layout explicitly. Confirmed-global: `.page-title`, `.common-grid`,
   `.color-table`, `.form-check`. Confirmed-LOCAL (must redefine):
   `.padding-content` (`padding: 0 3.5rem !important`), `.main-title-container`.

4. **The mapping was never rendered before hand-off.** Visual deltas (styling,
   spacing, missing icons) only surfaced when the user ran the app. Where
   possible, build + visually check (or at least re-read the generated template
   against the prototype screenshot) before declaring done, rather than trusting
   the confidence score.

## Known gaps / manual-pass items

Things a React prototype cannot convey, so the skill should stub and flag rather
than guess:

- Validation rules and error messaging (not in prototype)
- API/service wiring (out of scope by default — handlers stay stubbed)
- Complex interactions: drag-drop, custom charts, virtualised scroll
- Pixel-exact spacing — use `--sympl-spacing-*`, expect a manual visual pass

## Confirmed global vs local CSS classes (grep before reuse)

- **Global** (safe to use): `.page-title`, `.common-grid`, `.color-table`,
  `.border-gap`, `.border-space-between`, `.form-check`, `.form-check-input`.
- **Local — must redefine in the new component's scss**: `.padding-content`
  (`padding-left/right: 3.5rem !important`), `.main-title-container`,
  `.title-container`.

## Calibration log

| Date | Prototype used | Existing Angular equivalent | Misses folded in |
|------|----------------|-----------------------------|------------------|
| 2026-09-17 | MCM-AWS-Proto-2026-06 / IndicatorDefinitionLandingPage.tsx | avoidable-denied/grid, focus-study-landing (widget-level; no same-feature grid exists) | row-actions→quick-menu; Help→tertiary-button; badges→MEDIUM; filter-chips→Fallback; typeahead-suggestions→Fallback; split-button/dropdown/radio-group confirmed |
| 2026-09-18 | (same) — post-render feedback corrections | live app run | Create CTA: split-button→primary-button+contextual-menu; menu items need key/text (not label/value) + `si-*` icons; Status: radios→sympl-dropdown; header layout not global; `.padding-content` is local (3.5rem). Added 4 root-cause process lessons above |
| 2026-09-18 | IndicatorDefinitionLandingPage.tsx (full conversion) | new `cm-reporting/indicator-definition/indicator-definition-landing` | Client-side search box → `cm-dictionarylocal` + `forceLocalLookup` (not `cm-dictionary`, which hits the API); chip remove ✕ → `<i class="si si-x">`; page gutters set explicitly (`.padding-content` local); `pFrozenColumn` needs `scrollable` p-table — dropped for a plain landing grid. Editor page (4057 lines) deferred to a follow-up run |
