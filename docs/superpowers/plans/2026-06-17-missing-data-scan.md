# Missing Data Scan Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Missing Data Scan" tab to HCM Maintenance with a single required numeric input (number of days) and a dedicated Scan button.

**Architecture:** Create a new standalone `MissingDataScanComponent` following the identical pattern of `CriticalEventScanComponent`. Wire it into the existing empty placeholder tab in `hcm-maintenance.component.html` and import it in `hcm-maintenance.component.ts`.

**Tech Stack:** Angular 21, Standalone Components, Reactive Forms (`FormBuilder`, `Validators`), Symplr Alloy (`sympl-card-header`, `sympl-secondary-button`), Bootstrap grid, Jasmine/Karma

---

## File Map

| Action | File |
|--------|------|
| Create | `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.ts` |
| Create | `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.html` |
| Create | `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.scss` |
| Create | `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.spec.ts` |
| Modify | `src/cm-hcm-maintenance/hcm-maintenance/hcm-maintenance.component.html` |
| Modify | `src/cm-hcm-maintenance/hcm-maintenance/hcm-maintenance.component.ts` |

---

## Task 1: Create the MissingDataScanComponent skeleton

**Files:**
- Create: `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.ts`
- Create: `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.html`
- Create: `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.scss`

- [ ] **Step 1: Write the failing unit test**

Create `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.spec.ts`:

```typescript
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MissingDataScanComponent } from './missing-data-scan.component';

describe('MissingDataScanComponent', () => {
  let component: MissingDataScanComponent;
  let fixture: ComponentFixture<MissingDataScanComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissingDataScanComponent, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MissingDataScanComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize theForm with numberOfDays control', () => {
    expect(component.theForm).toBeDefined();
    expect(component.theForm.get('numberOfDays')).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to confirm it fails**

```bash
npx ng test --include="**/missing-data-scan/**" --watch=false --browsers=ChromeHeadless
```

Expected: FAIL — `Cannot find module './missing-data-scan.component'`

- [ ] **Step 3: Create the SCSS file**

Create `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.scss`:

```scss
@use 'src/cm-app/variables' as *;
@use 'src/cm-app/commonmixins' as *;
```

- [ ] **Step 4: Create the TypeScript component**

Create `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.ts`:

```typescript
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-missing-data-scan',
  templateUrl: './missing-data-scan.component.html',
  styleUrls: ['./missing-data-scan.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
})
export class MissingDataScanComponent implements OnInit {
  theForm: FormGroup;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.theForm = this.fb.group({
      numberOfDays: [null, [Validators.required, Validators.min(1)]],
    });
  }

  runScan(): void {
    this.theForm.markAllAsTouched();
    if (this.theForm.invalid) {
      return;
    }
    const days = this.theForm.get('numberOfDays').value;
    console.log(`Running missing data scan for past ${days} days`);
  }
}
```

- [ ] **Step 5: Create a minimal HTML template** (enough for the test to compile)

Create `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.html`:

```html
<div class="container-fluid py-3">
</div>
```

- [ ] **Step 6: Run the test to confirm it passes**

```bash
npx ng test --include="**/missing-data-scan/**" --watch=false --browsers=ChromeHeadless
```

Expected: PASS — `should create`, `should initialize theForm with numberOfDays control`

- [ ] **Step 7: Commit**

```bash
git add src/cm-hcm-maintenance/missing-data-scan/
git commit -m "feat: add MissingDataScanComponent skeleton with form"
```

---

## Task 2: Write the full template with form, validation, and Scan button

**Files:**
- Modify: `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.html`
- Modify: `src/cm-hcm-maintenance/missing-data-scan/missing-data-scan.component.spec.ts`

- [ ] **Step 1: Write the failing tests for template behavior**

Add to `missing-data-scan.component.spec.ts` (inside the `describe` block, after the existing `it` blocks):

```typescript
  it('should mark form as invalid when numberOfDays is empty', () => {
    component.theForm.get('numberOfDays').setValue(null);
    component.theForm.get('numberOfDays').markAsTouched();
    expect(component.theForm.invalid).toBeTrue();
  });

  it('should mark form as invalid when numberOfDays is 0', () => {
    component.theForm.get('numberOfDays').setValue(0);
    component.theForm.get('numberOfDays').markAsTouched();
    expect(component.theForm.get('numberOfDays').hasError('min')).toBeTrue();
  });

  it('should mark form as valid when numberOfDays is 1 or more', () => {
    component.theForm.get('numberOfDays').setValue(7);
    expect(component.theForm.valid).toBeTrue();
  });

  it('runScan should not proceed when form is invalid', () => {
    spyOn(console, 'log');
    component.theForm.get('numberOfDays').setValue(null);
    component.runScan();
    expect(console.log).not.toHaveBeenCalled();
  });

  it('runScan should log when form is valid', () => {
    spyOn(console, 'log');
    component.theForm.get('numberOfDays').setValue(14);
    component.runScan();
    expect(console.log).toHaveBeenCalledWith('Running missing data scan for past 14 days');
  });
```

- [ ] **Step 2: Run tests to confirm the new ones pass** (they are pure TS tests, not DOM-dependent)

```bash
npx ng test --include="**/missing-data-scan/**" --watch=false --browsers=ChromeHeadless
```

Expected: all 7 tests PASS

- [ ] **Step 3: Replace the minimal HTML with the full template**

Replace the entire contents of `missing-data-scan.component.html`:

```html
<div class="container-fluid py-3">
  <sympl-card-header>Scan for Missing Data</sympl-card-header>
  <p class="required pt-3 pb-3 pl-2 asterisk-text"> Asterisks indicate required fields. </p>
  <form [formGroup]="theForm" autocomplete="off" class="mt-3">
    <div class="row mb-2 align-items-center">
      <div class="col-lg-4 col-md-12">
        <label for="inpNumberOfDays" class="required">
          Scan for all inpatients discharged within the past
        </label>
      </div>
      <div class="col-lg-2 col-md-12">
        <input
          id="inpNumberOfDays"
          type="number"
          formControlName="numberOfDays"
          class="form-control"
          min="1"
        />
        @if (theForm.get('numberOfDays').invalid && theForm.get('numberOfDays').touched) {
          <div class="text-danger small mt-1">
            @if (theForm.get('numberOfDays').hasError('required')) {
              Number of days is required.
            } @else if (theForm.get('numberOfDays').hasError('min')) {
              Value must be at least 1.
            }
          </div>
        }
      </div>
      <div class="col-lg-1 col-md-12">
        <span class="ms-1">days</span>
      </div>
    </div>
    <div class="row mt-3">
      <div class="col-lg-12">
        <sympl-secondary-button
          type="button"
          text="Scan"
          [disabled]="theForm.invalid"
          (click)="runScan()"
        ></sympl-secondary-button>
      </div>
    </div>
  </form>
</div>
```

- [ ] **Step 4: Run all tests to confirm nothing broke**

```bash
npx ng test --include="**/missing-data-scan/**" --watch=false --browsers=ChromeHeadless
```

Expected: all 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/cm-hcm-maintenance/missing-data-scan/
git commit -m "feat: complete MissingDataScan template with validation and Scan button"
```

---

## Task 3: Wire MissingDataScanComponent into HcmMaintenanceComponent

**Files:**
- Modify: `src/cm-hcm-maintenance/hcm-maintenance/hcm-maintenance.component.ts`
- Modify: `src/cm-hcm-maintenance/hcm-maintenance/hcm-maintenance.component.html`

- [ ] **Step 1: Add the import to hcm-maintenance.component.ts**

In `src/cm-hcm-maintenance/hcm-maintenance/hcm-maintenance.component.ts`, add the import statement after the existing component imports (around line 15):

```typescript
import { MissingDataScanComponent } from '../missing-data-scan/missing-data-scan.component';
```

Then add `MissingDataScanComponent` to the `imports` array in the `@Component` decorator. The full updated `imports` array should be:

```typescript
imports: [CommonModule, AlloyFormsModule, CriticalEventScanComponent, CommentsTemplateDefinitionComponent, ConcurrentReviewStaffAssignmentComponent, MissingDataScanComponent],
```

- [ ] **Step 2: Replace the placeholder tab content in hcm-maintenance.component.html**

Find and replace this block (lines 23–27):

```html
            <sympl-tab name="Missing Data" icon="si-file-search_v4">
              <div class="container-fluid py-3">
                <!-- Missing Data content goes here -->
              </div>
            </sympl-tab>
```

Replace with:

```html
            <sympl-tab name="Missing Data Scan" icon="si-file-search_v4">
              <cm-missing-data-scan></cm-missing-data-scan>
            </sympl-tab>
```

- [ ] **Step 3: Verify the app compiles**

```bash
npx ng build --configuration=ngdev 2>&1 | tail -20
```

Expected: `Build at: ... - Hash: ... - Time: ...ms` with no errors.

- [ ] **Step 4: Run all hcm-maintenance related tests**

```bash
npx ng test --include="**/missing-data-scan/**" --watch=false --browsers=ChromeHeadless
```

Expected: all 7 tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/cm-hcm-maintenance/hcm-maintenance/hcm-maintenance.component.ts
git add src/cm-hcm-maintenance/hcm-maintenance/hcm-maintenance.component.html
git commit -m "feat: wire MissingDataScan into HCM Maintenance tab"
```

---

## Spec Coverage Check

| Spec requirement | Task |
|---|---|
| New standalone `MissingDataScanComponent` | Task 1 |
| Selector `cm-missing-data-scan` | Task 1 |
| `sympl-card-header` title "Scan for Missing Data" | Task 2 |
| Required asterisk notice | Task 2 |
| Label "Scan for all inpatients discharged within the past" | Task 2 |
| Numeric input bound to `numberOfDays` | Task 1 + Task 2 |
| Inline "days" suffix | Task 2 |
| `Validators.required` + `Validators.min(1)` | Task 1 |
| Validation error message on touch | Task 2 |
| `sympl-secondary-button` text "Scan", disabled when invalid | Task 2 |
| `runScan()` — marks touched, guards on invalid, stubs action | Task 1 |
| SCSS imports `variables` + `commonmixins` | Task 1 |
| Replace placeholder in parent HTML | Task 3 |
| Add to parent `imports` array | Task 3 |
