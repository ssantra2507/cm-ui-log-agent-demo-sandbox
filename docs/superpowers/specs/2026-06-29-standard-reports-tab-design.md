---
name: standard-reports-tab
description: Add a "Standard Reports" tab to the Reports section, mirroring the User Reports dropdown pattern
metadata:
  type: project
---

# Standard Reports Tab — Design Spec

## Overview

Add a third tab, **Standard Reports**, to the existing Reports screen (`UserReportProcessComponent`). The tab displays a dropdown list of standard reports fetched from `GET /api/ReporTrack/standardreports`. No selection criteria section is included in this phase. The implementation follows the same pattern as the existing `ScheduledReportTabComponent`.

## Architecture

### New Component

**Path:** `src/cm-reporting/standard-report-tab/standard-report-tab.component.ts`

- Standalone component, `OnPush` change detection
- Signals:
  - `standardReportList = signal<{ key: string; text: string }[]>([])`
  - `selectedReport = signal<string | null>(null)`
  - `isLoading = signal<boolean>(false)`
- `ngOnInit` calls `loadStandardReportList()`
- Template: `sympl-select` bound to `standardReportList`, with loading state while fetching
- Uses `DestroyRef` / `SubSink` for subscription cleanup

### Service Method

**File:** `src/cm-services/reporting/report.service.ts`

Add method:
```typescript
getStandardReportList(): Observable<{ key: string; text: string }[]>
```

- Calls `GET /api/ReporTrack/standardreports`
- Returns mapped `{ key, text }` array matching the shape used by User Reports
- **Mocked for now** using `of(mockStandardReports)` until the endpoint is available
- Swap: replace `of(mockStandardReports)` with the real HTTP call when endpoint is ready

Mock data (~5 entries):
```typescript
const mockStandardReports = [
  { key: '1', text: 'Monthly Case Summary' },
  { key: '2', text: 'Quarterly Risk Report' },
  { key: '3', text: 'Annual Quality Metrics' },
  { key: '4', text: 'Patient Encounter Overview' },
  { key: '5', text: 'Worklist Activity Report' },
];
```

### Parent Component Changes

**File:** `src/cm-reporting/user-report-processing/user-report-processing.component.ts`

1. Add access signal:
   ```typescript
   public hasStandardReportsAccess = signal<boolean>(true);
   ```

2. Add `<sympl-tab>` in template:
   ```html
   @if (hasStandardReportsAccess()) {
     <sympl-tab name="Standard reports" icon="si-file-bar-chart-2" [selected]="activeTab() === 'Standard reports'">
       <cm-standard-report-tab></cm-standard-report-tab>
     </sympl-tab>
   }
   ```

3. Update `onTabSelect()` to handle `'Standard reports'`:
   - Sets pill name: `displayName + ' - Standard reports'`
   - Rewrites URL with function code `'SR'`

## Function Code

- Standard Reports function code: **`SR`**

## Out of Scope (This Phase)

- Selection criteria / parameters section
- Report execution / compilation
- Real API integration (endpoint not yet available)

## Files Changed

| File | Change |
|------|--------|
| `src/cm-reporting/standard-report-tab/standard-report-tab.component.ts` | **New** |
| `src/cm-reporting/standard-report-tab/standard-report-tab.component.html` | **New** |
| `src/cm-services/reporting/report.service.ts` | Add `getStandardReportList()` |
| `src/cm-reporting/user-report-processing/user-report-processing.component.ts` | Add tab + signal + `onTabSelect` handler |
| `src/cm-reporting/user-report-processing/user-report-processing.component.html` | Add `<sympl-tab>` block |
