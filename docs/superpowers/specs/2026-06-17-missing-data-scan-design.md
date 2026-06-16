# Missing Data Scan — Design Spec

**Date:** 2026-06-17  
**Feature:** New "Missing Data Scan" tab in HCM Maintenance  
**Branch:** HCM-code-changes

---

## Overview

Add a **Missing Data Scan** tab to the existing HCM Maintenance page (`cm-hcm-maintenance`). The tab contains a single numeric input — the number of past days to scan — and a dedicated **Scan** button that triggers the scan action. The tab follows the exact same component pattern, layout, and styling as the existing **Critical Event Scan** tab.

---

## Component

| Property | Value |
|---|---|
| Selector | `cm-missing-data-scan` |
| Type | Standalone component |
| Directory | `src/cm-hcm-maintenance/missing-data-scan/` |
| Files | `missing-data-scan.component.ts`, `.html`, `.scss` |

---

## Template (`missing-data-scan.component.html`)

- `<sympl-card-header>` with title **"Scan for Missing Data"**
- Required-fields asterisk notice (`<p class="required pt-3 pb-3 pl-2 asterisk-text">`)
- One form row (Bootstrap grid):
  - Label: **"Scan for all inpatients discharged within the past"**
  - Numeric `<input>` bound to `numberOfDays` form control
  - Inline suffix text: **"days"**
- Validation error message shown beneath the field when the control is touched and invalid
- `<sympl-secondary-button>` with text **"Scan"**:
  - Disabled when form is invalid
  - On click calls `runScan()`

---

## TypeScript (`missing-data-scan.component.ts`)

```
imports: [CommonModule, ReactiveFormsModule, CmCoreModule]
schemas: [CUSTOM_ELEMENTS_SCHEMA]
standalone: true
```

**Form:**
```
theForm = fb.group({
  numberOfDays: [null, [Validators.required, Validators.min(1)]]
})
```

**`runScan()` method:**
1. Mark all controls as touched (triggers validation display)
2. If form invalid → return early
3. If valid → execute scan action (stubbed as no-op / console.log; backend wiring is out of scope)

---

## Styles (`missing-data-scan.component.scss`)

```scss
@use 'src/cm-app/variables' as *;
@use 'src/cm-app/commonmixins' as *;
```

No additional custom rules needed. Layout uses Bootstrap grid classes consistent with the rest of the module.

---

## Parent Wiring (`hcm-maintenance.component`)

**HTML** — replace the empty placeholder div inside `<sympl-tab name="Missing Data">`:
```html
<!-- Before -->
<sympl-tab name="Missing Data" icon="si-file-search_v4">
  <div class="container-fluid py-3">
    <!-- Missing Data content goes here -->
  </div>
</sympl-tab>

<!-- After -->
<sympl-tab name="Missing Data Scan" icon="si-file-search_v4">
  <cm-missing-data-scan></cm-missing-data-scan>
</sympl-tab>
```

**TypeScript** — add to `imports` array:
```ts
import { MissingDataScanComponent } from '../missing-data-scan/missing-data-scan.component';
// add MissingDataScanComponent to the imports array
```

---

## Validation Rules

| Field | Rules |
|---|---|
| `numberOfDays` | Required; minimum value 1; integer |

Error message shown only after the field is touched (blur or attempted submit).

---

## Out of Scope

- Backend API call for the scan — `runScan()` is stubbed
- Persistence of the `numberOfDays` value between sessions
- Result display after scan completes

---

## File Checklist

- [ ] `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.ts`
- [ ] `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.html`
- [ ] `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.scss`
- [ ] `src/cm-hcm-maintenance/hcm-maintenance/hcm-maintenance.component.html` (replace placeholder)
- [ ] `src/cm-hcm-maintenance/hcm-maintenance/hcm-maintenance.component.ts` (add import)
