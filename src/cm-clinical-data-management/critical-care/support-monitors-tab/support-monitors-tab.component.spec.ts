import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { expandRowDetail } from 'src/cm-case-management/cm-case-management';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { buildMonitorRow, buildSupportRow } from '../critical-care-row-builders';

import { SupportMonitorsTabComponent } from './support-monitors-tab.component';

// NOTE ON RENDERING: the template is two cm-app-grid instances plus cm-* controls, which cannot be
// rendered without the whole application DI graph (see the General tab spec's note). All of this
// component's logic is in TypeScript and is covered directly below.
describe('SupportMonitorsTabComponent (Critical Care — Tab 3)', () => {
  let component: SupportMonitorsTabComponent;
  let fixture: ComponentFixture<SupportMonitorsTabComponent>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockCaseService: jasmine.SpyObj<CmCaseManagementService>;
  let mockUIControlService: jasmine.SpyObj<UIControlComponentService>;
  let newRow$: Subject<{ length: number; pTableId: string }>;
  let fb: UntypedFormBuilder;
  let cv: CMValidators;

  /** The parent's two grid FormArrays. */
  const buildForm = (): UntypedFormGroup =>
    fb.group({
      Supports: fb.array([]),
      Monitors: fb.array([]),
    });

  /** A fully valid Supports row, so row-level validity can be steered on purpose. */
  const validSupportRow = (): UntypedFormGroup => {
    const row = buildSupportRow(fb, cv);
    row.get('Support').setValue({ OID: 15, Code: 'VENT', Name: 'Ventilator' });
    row.get('SupportStartDate').setValue('01/10/2026');
    row.get('SupportEndDate').setValue('01/20/2026');
    return row;
  };

  /** A fully valid Monitors row. */
  const validMonitorRow = (): UntypedFormGroup => {
    const row = buildMonitorRow(fb, cv);
    row.get('Monitor').setValue({ OID: 14, Code: 'ECG', Name: 'Cardiac Monitor' });
    row.get('MonitorStartDate').setValue('02/01/2026');
    row.get('MonitorEndDate').setValue('02/15/2026');
    return row;
  };

  /**
   * A blank (therefore invalid) row whose controls are TOUCHED, i.e. one that was already on screen when
   * a Save attempt ran `theForm.markAllAsTouched()`.
   *
   * The overridden `hasError()` suppresses a LONE `required` error while a control is still untouched and
   * pristine, so that a row added AFTER a failed save does not show red instantly. That suppression is
   * intentional, which means the invalid-row hint / Add gate only counts rows the user (or a Save) has
   * actually touched — these helpers produce exactly that state.
   */
  const touchedInvalidSupportRow = (): UntypedFormGroup => {
    const row = buildSupportRow(fb, cv);
    row.markAllAsTouched();
    return row;
  };

  const touchedInvalidMonitorRow = (): UntypedFormGroup => {
    const row = buildMonitorRow(fb, cv);
    row.markAllAsTouched();
    return row;
  };

  beforeEach(async () => {
    fb = new UntypedFormBuilder();
    cv = new CMValidators();
    newRow$ = new Subject<{ length: number; pTableId: string }>();

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockCaseService = jasmine.createSpyObj('CmCaseManagementService', ['getNewRow']);
    mockCaseService.getNewRow.and.returnValue(newRow$.asObservable());
    mockUIControlService = jasmine.createSpyObj('UIControlComponentService', ['setTemplateParams']);

    await TestBed.configureTestingModule({
      imports: [SupportMonitorsTabComponent],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        { provide: BsModalService, useValue: mockModalService },
        { provide: CmCaseManagementService, useValue: mockCaseService },
        { provide: UIControlComponentService, useValue: mockUIControlService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(SupportMonitorsTabComponent);
    component = fixture.componentInstance;
    component.theForm = buildForm();
    // OnPush component: detectChanges() would run real change detection over an unrendered template.
    spyOn(component, 'detectChanges');
  });

  // ===========================================================================
  // INITIAL STATE
  // ===========================================================================
  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should start both selected-row indices at 0', () => {
      expect(component.selectedSupportIndex).toBe(0);
      expect(component.selectedMonitorIndex).toBe(0);
    });

    // CF-021: [expandedRowIndex] MUST be bound, and Status false keeps a row from auto-expanding on load.
    it('should seed both expanded-row bindings to { ID: 0, Status: false } so nothing auto-expands', () => {
      expect(component.supportsExpandedRow).toEqual({ ID: 0, Status: false });
      expect(component.monitorsExpandedRow).toEqual({ ID: 0, Status: false });
    });

    // The user-acted flags keep the "Unresolved errors" modal off the programmatic restore path.
    it('should start both user-acted flags false', () => {
      expect(component.supportsUserActed).toBeFalse();
      expect(component.monitorsUserActed).toBeFalse();
    });

    it('should start with empty grid configs before ngOnInit', () => {
      expect(component.supportsTableData).toEqual([]);
      expect(component.monitorsTableData).toEqual([]);
      expect(component.supportsTableParam).toBeUndefined();
      expect(component.monitorsTableParam).toBeUndefined();
    });

    it('should start focusInvalidInEntry false', () => {
      expect(component.focusInvalidInEntry).toBeFalse();
    });

    it('should expose the four outputs the parent listens to', () => {
      expect(component.supportsCollapseAttempted).toBeTruthy();
      expect(component.monitorsCollapseAttempted).toBeTruthy();
      expect(component.supportRowSelected).toBeTruthy();
      expect(component.monitorRowSelected).toBeTruthy();
    });
  });

  // ===========================================================================
  // ngOnInit
  // ===========================================================================
  describe('ngOnInit', () => {
    it('should build both grid configs', () => {
      component.ngOnInit();
      expect(component.supportsTableData.length).toBe(4);
      expect(component.monitorsTableData.length).toBe(4);
      expect(component.supportsTableParam).toBeTruthy();
      expect(component.monitorsTableParam).toBeTruthy();
    });

    // The shared cm-app-grid raises setNewRow on '+ Add entry' — ONE stream for every grid in the app.
    it('should subscribe to the shared add-row stream', () => {
      component.ngOnInit();
      expect(mockCaseService.getNewRow).toHaveBeenCalledTimes(1);
    });

    it('should add a Supports row when the shared stream emits the Supports table id', () => {
      component.ngOnInit();
      newRow$.next({ length: 0, pTableId: 'CriticalCareSupports' });
      expect(component.supports.length).toBe(1);
      expect(component.monitors.length).toBe(0);
    });

    // Optional-chaining on the emitted value — a malformed emission must not throw.
    it('should not throw when the shared stream emits null', () => {
      component.ngOnInit();
      expect(() => newRow$.next(null)).not.toThrow();
      expect(component.supports.length).toBe(0);
      expect(component.monitors.length).toBe(0);
    });

    it('should not throw when the shared stream emits undefined', () => {
      component.ngOnInit();
      expect(() => newRow$.next(undefined)).not.toThrow();
    });
  });

  // ===========================================================================
  // initGridConfigs — CF-017 / CF-019 / CF-021 / CF-022 contract
  // ===========================================================================
  describe('initGridConfigs', () => {
    beforeEach(() => component.ngOnInit());

    // CF-019 / collapsed-column contract: the collapsed set is ALL FOUR columns.
    it('should declare all four Supports columns in legacy order', () => {
      expect(component.supportsTableData.map((c) => c.formControl)).toEqual([
        'Support',
        'SupportStartDate',
        'SupportEndDate',
        'SupportTotalDays',
      ]);
    });

    it('should declare all four Monitors columns in legacy order', () => {
      expect(component.monitorsTableData.map((c) => c.formControl)).toEqual([
        'Monitor',
        'MonitorStartDate',
        'MonitorEndDate',
        'MonitorTotalDays',
      ]);
    });

    it('should use the design header captions for the Supports grid', () => {
      expect(component.supportsTableData.map((c) => c.tableHeader.headerName)).toEqual([
        'Support System',
        'Start Date',
        'End Date',
        'Total Days',
      ]);
    });

    // D-11: the design's column header is plural 'Monitors'; legacy's caption is singular 'Monitor'.
    it('should use the design plural "Monitors" header rather than legacy singular "Monitor" (D-11)', () => {
      expect(component.monitorsTableData[0].tableHeader.headerName).toBe('Monitors');
    });

    // No column carries an asterisk-blocking `isMandatory` flag ("support system issue fix" removed
    // it): containment rests on the Close/Duplicate [disabled] state plus the reactive "Unresolved
    // errors" modal instead (see onSupportsCollapseAttempted / invalidRowHint).
    it('should not mark any Supports column mandatory', () => {
      component.supportsTableData.forEach((c) => expect(c.tableHeader.isMandatory).toBeFalsy());
    });

    it('should not mark any Monitors column mandatory', () => {
      component.monitorsTableData.forEach((c) => expect(c.tableHeader.isMandatory).toBeFalsy());
    });

    it('should give the Supports column widths that sum to 12', () => {
      const widths = component.supportsTableData.map((c) =>
        Number(c.tableHeader.headerCssClass.replace('col-', ''))
      );
      expect(widths.reduce((a, b) => a + b, 0)).toBe(12);
    });

    it('should give the Monitors column widths that sum to 12', () => {
      const widths = component.monitorsTableData.map((c) =>
        Number(c.tableHeader.headerCssClass.replace('col-', ''))
      );
      expect(widths.reduce((a, b) => a + b, 0)).toBe(12);
    });

    // CF-017 — a shared id would add a row to BOTH grids at once on the shared stream.
    it('should give the two grids DISTINCT pTable ids (CF-017)', () => {
      expect(component.supportsTableParam.id).toBe('CriticalCareSupports');
      expect(component.monitorsTableParam.id).toBe('CriticalCareMonitors');
      expect(component.supportsTableParam.id).not.toBe(component.monitorsTableParam.id);
    });

    // A fresh row is invalid the instant it is added (three mandatory columns), so `true` would
    // permanently disable Add after the first row.
    it('should leave disableAddOnInvalid false on both grids', () => {
      expect(component.supportsTableParam.disableAddOnInvalid).toBeFalse();
      expect(component.monitorsTableParam.disableAddOnInvalid).toBeFalse();
    });

    // An already-invalid row RE-EXPANDS rather than hiding its error behind a summary row.
    it('should set isExpandInError on both grids', () => {
      expect(component.supportsTableParam.isExpandInError).toBeTrue();
      expect(component.monitorsTableParam.isExpandInError).toBeTrue();
    });

    // `highlightInvalidRows` is deliberately unset ("support system issue fix"): it painted a
    // collapsed row red purely from `grid?.invalid` with no touched/submitted gate, so a brand-new
    // row — invalid from construction — showed red for the ~150ms window before its own rowExpand()
    // opened it, and on every auto-collapse PrimeNG's `rowExpandMode="single"` triggers on Add.
    it('should leave highlightInvalidRows unset on both grids', () => {
      expect(component.supportsTableParam.highlightInvalidRows).toBeFalsy();
      expect(component.monitorsTableParam.highlightInvalidRows).toBeFalsy();
    });

    // CF-022 — support/monitor terms exceed the rendered column width.
    it('should enable tooltips on both grids (CF-022)', () => {
      expect(component.supportsTableParam.tooltipEnable).toBeTrue();
      expect(component.monitorsTableParam.tooltipEnable).toBeTrue();
    });

    it('should key both grids on value.FieldID for expand/collapse tracking', () => {
      expect(component.supportsTableParam.dataKey).toBe('value.FieldID');
      expect(component.monitorsTableParam.dataKey).toBe('value.FieldID');
    });

    it('should use the design empty-state messages, distinct per grid', () => {
      expect(component.supportsTableParam.emptyGridMessage).toBe('No support systems have been added.');
      expect(component.monitorsTableParam.emptyGridMessage).toBe('No monitors have been added.');
    });

    it('should use the per-grid delete wording', () => {
      expect(component.supportsTableParam.deleteText).toBe('support system');
      expect(component.supportsTableParam.deleteTitle).toBe('support system?');
      expect(component.monitorsTableParam.deleteText).toBe('monitor');
      expect(component.monitorsTableParam.deleteTitle).toBe('monitor?');
    });

    it('should share the common chrome settings across both grids', () => {
      [component.supportsTableParam, component.monitorsTableParam].forEach((param) => {
        expect(param.cssClass).toBe('color-table');
        expect(param.lazy).toBeTrue();
        expect(param.actionsRowFrozen).toBeFalse();
        expect(param.addText).toBe('Add entry');
        expect(param.editText).toBe('Edit entry');
        expect(param.SelectionRequired).toBeTrue();
      });
    });
  });

  // ===========================================================================
  // FormArray accessors
  // ===========================================================================
  describe('FormArray accessors', () => {
    it('should return the Supports and Monitors FormArrays', () => {
      expect(component.supports).toBe(component.theForm.get('Supports') as UntypedFormArray);
      expect(component.monitors).toBe(component.theForm.get('Monitors') as UntypedFormArray);
    });

    it('should resolve the two accessors to different arrays (CF-017)', () => {
      expect(component.supports).not.toBe(component.monitors);
    });

    it('should return undefined rather than throwing when theForm is null', () => {
      component.theForm = null;
      expect(component.supports).toBeUndefined();
      expect(component.monitors).toBeUndefined();
    });

    it('should return the row at the selected Supports index', () => {
      component.supports.push(validSupportRow());
      component.supports.push(validSupportRow());
      component.selectedSupportIndex = 1;
      expect(component.currentSupportRow).toBe(component.supports.at(1) as UntypedFormGroup);
    });

    it('should return the row at the selected Monitors index', () => {
      component.monitors.push(validMonitorRow());
      component.monitors.push(validMonitorRow());
      component.selectedMonitorIndex = 1;
      expect(component.currentMonitorRow).toBe(component.monitors.at(1) as UntypedFormGroup);
    });

    // FormArray.at() returns undefined (not null) for an out-of-range index, so the template's
    // consumers must tolerate undefined — the getter deliberately does not coerce.
    it('should return undefined for currentSupportRow when the index is out of range', () => {
      component.selectedSupportIndex = 5;
      expect(component.currentSupportRow).toBeUndefined();
    });

    it('should return undefined for currentMonitorRow when the index is out of range', () => {
      component.selectedMonitorIndex = 5;
      expect(component.currentMonitorRow).toBeUndefined();
    });

    it('should return undefined for both current-row getters when theForm is null', () => {
      component.theForm = null;
      expect(component.currentSupportRow).toBeUndefined();
      expect(component.currentMonitorRow).toBeUndefined();
    });
  });

  // ===========================================================================
  // Row selection
  // ===========================================================================
  describe('onSupportRowSelected', () => {
    // Deliberately does NOT touch supportsExpandedRow: this also runs on the grid's own
    // lifecycle-restore emission, and writing the expanded row here would clobber the value the parent
    // just restored from the pill. onSupportExpansionChanged owns that field.
    it('should store the index, emit and repaint without touching the expanded row', () => {
      const spy = jasmine.createSpy('supportRowSelected');
      component.supportRowSelected.subscribe(spy);
      const originalRow = component.supportsExpandedRow;
      component.onSupportRowSelected(3);
      expect(component.selectedSupportIndex).toBe(3);
      expect(component.supportsExpandedRow).toBe(originalRow);
      expect(spy).toHaveBeenCalledWith(3);
      expect(component.detectChanges).toHaveBeenCalled();
    });

    // `index ?? 0` — index 0 is falsy but VALID, so it must survive rather than being coerced.
    it('should keep a genuine index of 0', () => {
      const spy = jasmine.createSpy('supportRowSelected');
      component.supportRowSelected.subscribe(spy);
      component.onSupportRowSelected(0);
      expect(component.selectedSupportIndex).toBe(0);
      expect(spy).toHaveBeenCalledWith(0);
    });

    it('should fall back to 0 when the index is null', () => {
      component.onSupportRowSelected(null);
      expect(component.selectedSupportIndex).toBe(0);
      expect(component.supportsExpandedRow.ID).toBe(0);
    });

    it('should fall back to 0 when the index is undefined', () => {
      component.onSupportRowSelected(undefined);
      expect(component.selectedSupportIndex).toBe(0);
    });

    // CF-017 — selecting in one grid must not move the other grid's selection.
    it('should not touch the Monitors selection (CF-017)', () => {
      component.onSupportRowSelected(2);
      expect(component.selectedMonitorIndex).toBe(0);
      expect(component.monitorsExpandedRow.ID).toBe(0);
    });

    // The pending-add tracking mechanism was removed when row selection was simplified. Row expansion
    // state is now managed through onSupportExpansionChanged, which receives status directly from the
    // grid and reports it to the parent for persistence — no intermediate tracking needed.
  });

  describe('onMonitorRowSelected', () => {
    it('should store the index, emit and repaint without touching the expanded row', () => {
      const spy = jasmine.createSpy('monitorRowSelected');
      component.monitorRowSelected.subscribe(spy);
      const originalRow = component.monitorsExpandedRow;
      component.onMonitorRowSelected(2);
      expect(component.selectedMonitorIndex).toBe(2);
      expect(component.monitorsExpandedRow).toBe(originalRow);
      expect(spy).toHaveBeenCalledWith(2);
      expect(component.detectChanges).toHaveBeenCalled();
    });

    it('should keep a genuine index of 0', () => {
      component.onMonitorRowSelected(0);
      expect(component.selectedMonitorIndex).toBe(0);
    });

    it('should fall back to 0 when the index is null', () => {
      component.onMonitorRowSelected(null);
      expect(component.selectedMonitorIndex).toBe(0);
    });

    it('should not touch the Supports selection (CF-017)', () => {
      component.onMonitorRowSelected(2);
      expect(component.selectedSupportIndex).toBe(0);
      expect(component.supportsExpandedRow.ID).toBe(0);
    });

    it('should not touch the expanded row (managed by onMonitorExpansionChanged)', () => {
      const originalStatus = component.monitorsExpandedRow.Status;
      component.onMonitorRowSelected(1);
      expect(component.monitorsExpandedRow.Status).toBe(originalStatus);
    });
  });

  // ===========================================================================
  // Expansion changes — the report-to-parent contract (CF-021)
  //
  // The bound object is REPLACED, not mutated in place, and the new value is emitted upward: the parent
  // owns supports/monitorsExpandedRow and persists it to the pill (AB#1738914). Mutating in place left
  // the parent with nothing to persist, so a pill switch always rebuilt the grid collapsed.
  // ===========================================================================
  describe('onSupportExpansionChanged', () => {
    it('should record Status and index from the detail', () => {
      component.onSupportExpansionChanged({ ID: 2, Status: true } as expandRowDetail);
      expect(component.supportsExpandedRow.Status).toBeTrue();
      expect(component.supportsExpandedRow.ID).toBe(2);
      expect(component.selectedSupportIndex).toBe(2);
    });

    it('should record a collapse (Status false)', () => {
      component.onSupportExpansionChanged({ ID: 1, Status: false } as expandRowDetail);
      expect(component.supportsExpandedRow.Status).toBeFalse();
      expect(component.supportsExpandedRow.ID).toBe(1);
    });

    // `detail?.Status ?? false` — a missing detail must not leave a row marked expanded.
    it('should default Status to false and the index to 0 when the detail is undefined', () => {
      component.supportsExpandedRow.Status = true;
      component.onSupportExpansionChanged(undefined);
      expect(component.supportsExpandedRow.Status).toBeFalse();
      expect(component.supportsExpandedRow.ID).toBe(0);
    });

    it('should default Status to false when the detail is null', () => {
      component.supportsExpandedRow.Status = true;
      component.onSupportExpansionChanged(null);
      expect(component.supportsExpandedRow.Status).toBeFalse();
    });

    it('should default Status to false when the detail omits Status', () => {
      component.supportsExpandedRow.Status = true;
      component.onSupportExpansionChanged({ ID: 3 } as expandRowDetail);
      expect(component.supportsExpandedRow.Status).toBeFalse();
      expect(component.supportsExpandedRow.ID).toBe(3);
    });

    // The reference is replaced and reported upward, so the parent can persist it. The new reference is
    // safe: the grid's ngOnChanges restore path calls rowExpand(index, true, Status) and only toggles
    // when the row's current state differs from Status, so re-emitting the row it just reported is a
    // no-op rather than a collapse behind the user's back.
    it('should REPLACE the bound object and report it to the parent (AB#1738914)', () => {
      const originalRef = component.supportsExpandedRow;
      const spy = jasmine.createSpy('supportsExpandedRowChanged');
      component.supportsExpandedRowChanged.subscribe(spy);
      component.onSupportExpansionChanged({ ID: 4, Status: true } as expandRowDetail);
      expect(component.supportsExpandedRow).not.toBe(originalRef);
      expect(spy).toHaveBeenCalledWith({ ID: 4, Status: true });
    });
  });

  describe('onMonitorExpansionChanged', () => {
    it('should record Status and index from the detail', () => {
      component.onMonitorExpansionChanged({ ID: 3, Status: true } as expandRowDetail);
      expect(component.monitorsExpandedRow.Status).toBeTrue();
      expect(component.monitorsExpandedRow.ID).toBe(3);
      expect(component.selectedMonitorIndex).toBe(3);
    });

    it('should default Status to false and the index to 0 when the detail is undefined', () => {
      component.monitorsExpandedRow.Status = true;
      component.onMonitorExpansionChanged(undefined);
      expect(component.monitorsExpandedRow.Status).toBeFalse();
      expect(component.monitorsExpandedRow.ID).toBe(0);
    });

    it('should REPLACE the bound object and report it to the parent (AB#1738914)', () => {
      const originalRef = component.monitorsExpandedRow;
      const spy = jasmine.createSpy('monitorsExpandedRowChanged');
      component.monitorsExpandedRowChanged.subscribe(spy);
      component.onMonitorExpansionChanged({ ID: 1, Status: true } as expandRowDetail);
      expect(component.monitorsExpandedRow).not.toBe(originalRef);
      expect(spy).toHaveBeenCalledWith({ ID: 1, Status: true });
    });
  });

  // ===========================================================================
  // hasError — the lone-required suppression, and why a RESTORED row must escape it
  //
  // The override hides a control whose ONLY error is `required` while it is still untouched and
  // pristine, so a row added after a failed Save doesn't go red the instant it appears. A row that was
  // already on screen at that failed Save is touched, so it stays red — but a pill restore rebuilds
  // every row untouched (growGridArrays), which is why the parent re-applies the stored per-row
  // `touched` flags (restoreRowTouchedState). These cases pin both halves of that contract.
  // ===========================================================================
  describe('hasError (lone-required suppression)', () => {
    beforeEach(() => (component.submittedInvalid = true));

    it('should suppress a lone required error on a brand-new untouched, pristine row', () => {
      const row = buildSupportRow(fb, cv);
      expect(component.hasError(row.get('Support'))).toBeFalsy();
      expect(component.hasError(row.get('SupportStartDate'))).toBeFalsy();
      expect(component.hasError(row.get('SupportEndDate'))).toBeFalsy();
    });

    // The restore case: the parent has re-applied the stored `touched` flag, so the red state the failed
    // Save put on screen comes back on EVERY blank field, not just the dictionary one.
    it('should show a lone required error on a restored row whose touched state was re-applied', () => {
      const row = buildSupportRow(fb, cv);
      row.markAllAsTouched(); // exactly what restoreRowTouchedState() does for a flagged row
      expect(component.hasError(row.get('Support'))).toBeTrue();
      expect(component.hasError(row.get('SupportStartDate'))).toBeTrue();
      expect(component.hasError(row.get('SupportEndDate'))).toBeTrue();
    });

    it('should show a lone required error once the control is merely dirty', () => {
      const row = buildSupportRow(fb, cv);
      row.get('Support').markAsDirty();
      expect(component.hasError(row.get('Support'))).toBeTrue();
    });

    it('should work the same way on a Monitors row', () => {
      const row = buildMonitorRow(fb, cv);
      expect(component.hasError(row.get('MonitorStartDate'))).toBeFalsy();
      row.markAllAsTouched();
      expect(component.hasError(row.get('MonitorStartDate'))).toBeTrue();
    });

    // Only a LONE required error is suppressed — any other error shows immediately, touched or not.
    it('should never suppress a non-required error', () => {
      const row = buildSupportRow(fb, cv);
      row.get('SupportStartDate').setErrors({ dateAfterEvent: true });
      expect(component.hasError(row.get('SupportStartDate'))).toBeTrue();
    });

    it('should never suppress a required error that arrives alongside another error', () => {
      const row = buildSupportRow(fb, cv);
      row.get('SupportStartDate').setErrors({ required: true, dateAfterEvent: true });
      expect(component.hasError(row.get('SupportStartDate'))).toBeTrue();
    });

    it('should return false for a valid control and for a null control', () => {
      expect(component.hasError(validSupportRow().get('Support'))).toBeFalsy();
      expect(component.hasError(null)).toBeFalsy();
    });
  });

  // ===========================================================================
  // invalidRowNumbers / invalidRowHint — the CF-021 containment surface
  //
  // This replaced a hasError(<FormArray>) title indicator that was DEAD: Utilities.hasError
  // short-circuits on !field.errors, and a FormArray whose ROWS are invalid carries no errors itself.
  //
  // Per-control `hasError()` (not raw `row.invalid`) hides a LONE `required` error until
  // `submittedInvalid` is set — otherwise a freshly-added, untouched row would be flagged the instant
  // it's added. `submittedInvalid` is set below to exercise the "after a failed save" surfaced state.
  // ===========================================================================
  describe('invalidRowNumbers', () => {
    beforeEach(() => (component.submittedInvalid = true));

    it('should return an empty array for an empty FormArray', () => {
      expect(component.invalidRowNumbers(component.supports)).toEqual([]);
    });

    it('should return an empty array when every row is valid', () => {
      component.supports.push(validSupportRow());
      component.supports.push(validSupportRow());
      expect(component.invalidRowNumbers(component.supports)).toEqual([]);
    });

    // 1-BASED, because the numbers are shown to the user.
    it('should return 1-based row numbers for invalid rows', () => {
      component.supports.push(touchedInvalidSupportRow());
      expect(component.invalidRowNumbers(component.supports)).toEqual([1]);
    });

    it('should list only the invalid rows out of a mixed set, in order', () => {
      component.supports.push(touchedInvalidSupportRow()); // invalid -> 1
      component.supports.push(validSupportRow()); //          valid   -> -
      component.supports.push(touchedInvalidSupportRow()); // invalid -> 3
      expect(component.invalidRowNumbers(component.supports)).toEqual([1, 3]);
    });

    it('should list every row when all are invalid', () => {
      component.supports.push(touchedInvalidSupportRow());
      component.supports.push(touchedInvalidSupportRow());
      expect(component.invalidRowNumbers(component.supports)).toEqual([1, 2]);
    });

    // `array?.controls ?? []` guard.
    it('should return an empty array when the FormArray is null', () => {
      expect(component.invalidRowNumbers(null)).toEqual([]);
    });

    it('should return an empty array when the FormArray is undefined', () => {
      expect(component.invalidRowNumbers(undefined)).toEqual([]);
    });

    it('should work on the Monitors array too', () => {
      component.monitors.push(touchedInvalidMonitorRow());
      component.monitors.push(validMonitorRow());
      expect(component.invalidRowNumbers(component.monitors)).toEqual([1]);
    });

    // `rowGroup?.controls ?? {}` — a row that is not a FormGroup (e.g. a plain FormControl) has no
    // `.controls`, so the fallback must kick in rather than throwing on Object.values(undefined).
    it('should not throw when a row in the array is not a FormGroup', () => {
      component.supports.push(fb.control('not a group'));
      expect(() => component.invalidRowNumbers(component.supports)).not.toThrow();
      expect(component.invalidRowNumbers(component.supports)).toEqual([]);
    });

    // Before a save attempt, a freshly-added row's lone `required` errors aren't yet "visible", so it
    // must not be flagged — that's the whole reason this walks `hasError()` and not raw `row.invalid`.
    it('should not flag a brand-new row before submittedInvalid is set', () => {
      component.submittedInvalid = false;
      component.supports.push(buildSupportRow(fb, cv));
      expect(component.invalidRowNumbers(component.supports)).toEqual([]);
    });
  });

  // canAddRow/blockingRowIndex back the Add-click guard in onAddRow (see that describe block below) —
  // NOT `[enableAddBtn]`. Binding either straight into `[enableAddBtn]` was tried and reverted: cm-app-
  // grid's own `ngOnChanges` reruns its 100ms-delayed `rowExpand()` restore dance on ANY input change,
  // so a boolean that flips the instant a mandatory field empties/fills re-triggered that dance and
  // collapsed the row mid-edit. NOT `invalidRowNumbers`/`hasError` either: those hide a lone `required`
  // error until the field is touched or a Save attempt fails — too late to stop the user stacking
  // several blank rows. `canAddRow`/`blockingRowIndex` use the row's RAW validity, scoped to rows
  // flagged `isNew`, so they catch the instant a mandatory field is empty without permanently locking
  // out a pre-existing row whose data predates D-9.
  describe('canAddRow / blockingRowIndex', () => {
    it('should keep Add enabled with no rows', () => {
      expect(component.canAddRow(component.supports)).toBeTrue();
      expect(Utilities.blockingRowIndex(component.supports)).toBe(-1);
    });

    it('should disable Add for a brand-new, unsubmitted, untouched invalid row', () => {
      component.supports.push(buildSupportRow(fb, cv));
      expect(component.canAddRow(component.supports)).toBeFalse();
      expect(Utilities.blockingRowIndex(component.supports)).toBe(0);
    });

    it('should disable Add once a row has surfaced, unresolved errors', () => {
      component.submittedInvalid = true;
      component.supports.push(touchedInvalidSupportRow());
      expect(component.invalidRowNumbers(component.supports).length).toBeGreaterThan(0);
    });

    it('should re-enable Add once the offending row is fixed', () => {
      component.submittedInvalid = true;
      component.supports.push(validSupportRow());
      expect(component.canAddRow(component.supports)).toBeTrue();
    });

    it('should not lock Add out over a pre-existing (non-isNew) invalid row', () => {
      const legacyRow = buildSupportRow(fb, cv);
      legacyRow.get('isNew').setValue(false);
      component.supports.push(legacyRow);
      expect(component.canAddRow(component.supports)).toBeTrue();
    });

    it('should gate the Monitors grid independently of Supports', () => {
      component.submittedInvalid = true;
      component.supports.push(validSupportRow());
      component.monitors.push(touchedInvalidMonitorRow());
      expect(component.invalidRowNumbers(component.supports).length).toBe(0);
      expect(component.invalidRowNumbers(component.monitors).length).toBeGreaterThan(0);
    });
  });

  describe('invalidRowHint', () => {
    beforeEach(() => (component.submittedInvalid = true));

    it('should return an empty string when no row is invalid', () => {
      component.supports.push(validSupportRow());
      expect(component.invalidRowHint(component.supports)).toBe('');
    });

    it('should return an empty string for an empty array', () => {
      expect(component.invalidRowHint(component.supports)).toBe('');
    });

    it('should return an empty string for a null array', () => {
      expect(component.invalidRowHint(null)).toBe('');
    });

    // Singular wording for exactly one offending row.
    it('should use singular wording for a single invalid row', () => {
      component.supports.push(validSupportRow());
      component.supports.push(touchedInvalidSupportRow());
      expect(component.invalidRowHint(component.supports)).toBe('Entry 2 has unresolved errors');
    });

    // Plural wording, comma-joined — names the rows so a COLLAPSED invalid row still has a stated cause.
    it('should use plural wording and list every offending row', () => {
      component.supports.push(touchedInvalidSupportRow());
      component.supports.push(validSupportRow());
      component.supports.push(touchedInvalidSupportRow());
      expect(component.invalidRowHint(component.supports)).toBe('Entries 1, 3 have unresolved errors');
    });

    it('should use plural wording for two adjacent invalid rows', () => {
      component.supports.push(touchedInvalidSupportRow());
      component.supports.push(touchedInvalidSupportRow());
      expect(component.invalidRowHint(component.supports)).toBe('Entries 1, 2 have unresolved errors');
    });

    it('should work on the Monitors array too', () => {
      component.monitors.push(touchedInvalidMonitorRow());
      expect(component.invalidRowHint(component.monitors)).toBe('Entry 1 has unresolved errors');
    });
  });

  // ===========================================================================
  // onAddRow — the shared-stream switch (CF-017)
  // ===========================================================================
  describe('onAddRow (via the shared add-row stream)', () => {
    beforeEach(() => component.ngOnInit());

    it('should push a Supports row, select it and emit, on the Supports id', () => {
      const spy = jasmine.createSpy('supportRowSelected');
      component.supportRowSelected.subscribe(spy);
      newRow$.next({ length: 0, pTableId: 'CriticalCareSupports' });
      expect(component.supports.length).toBe(1);
      expect(component.selectedSupportIndex).toBe(0);
      expect(spy).toHaveBeenCalledWith(0);
      expect(component.detectChanges).toHaveBeenCalled();
    });

    it('should push a Monitors row, select it and emit, on the Monitors id', () => {
      const spy = jasmine.createSpy('monitorRowSelected');
      component.monitorRowSelected.subscribe(spy);
      newRow$.next({ length: 0, pTableId: 'CriticalCareMonitors' });
      expect(component.monitors.length).toBe(1);
      expect(component.selectedMonitorIndex).toBe(0);
      expect(spy).toHaveBeenCalledWith(0);
    });

    // CF-017 — the whole reason the two ids are distinct.
    it('should add to the Supports grid ONLY, never both (CF-017)', () => {
      newRow$.next({ length: 0, pTableId: 'CriticalCareSupports' });
      expect(component.supports.length).toBe(1);
      expect(component.monitors.length).toBe(0);
    });

    it('should add to the Monitors grid ONLY, never both (CF-017)', () => {
      newRow$.next({ length: 0, pTableId: 'CriticalCareMonitors' });
      expect(component.monitors.length).toBe(1);
      expect(component.supports.length).toBe(0);
    });

    // The switch's implicit default arm: another grid's id must be ignored entirely.
    it('should ignore an unrelated grid id (switch default)', () => {
      newRow$.next({ length: 0, pTableId: 'AvoidableDeniedDays' });
      expect(component.supports.length).toBe(0);
      expect(component.monitors.length).toBe(0);
    });

    it('should ignore a null pTableId', () => {
      newRow$.next({ length: 0, pTableId: null });
      expect(component.supports.length).toBe(0);
      expect(component.monitors.length).toBe(0);
    });

    it('should ignore an empty-string pTableId', () => {
      newRow$.next({ length: 0, pTableId: '' });
      expect(component.supports.length).toBe(0);
    });

    // The emitted length becomes the new row's FieldID (the grid's dataKey).
    it('should use the emitted length as the new row FieldID', () => {
      newRow$.next({ length: 4, pTableId: 'CriticalCareSupports' });
      expect(component.supports.at(0).get('FieldID').value).toBe(4);
    });

    it('should mark the new row isNew so cm-app-grid can read it', () => {
      newRow$.next({ length: 0, pTableId: 'CriticalCareSupports' });
      expect(component.supports.at(0).get('isNew').value).toBeTrue();
    });

    it('should select the LAST row when adding onto an existing set', () => {
      component.supports.push(validSupportRow());
      component.supports.push(validSupportRow());
      newRow$.next({ length: 2, pTableId: 'CriticalCareSupports' });
      expect(component.supports.length).toBe(3);
      expect(component.selectedSupportIndex).toBe(2);
    });

    it('should select the LAST Monitors row when adding onto an existing set', () => {
      component.monitors.push(validMonitorRow());
      newRow$.next({ length: 1, pTableId: 'CriticalCareMonitors' });
      expect(component.monitors.length).toBe(2);
      expect(component.selectedMonitorIndex).toBe(1);
    });

    it('should add a brand-new INVALID row, which is why disableAddOnInvalid must stay false', () => {
      newRow$.next({ length: 0, pTableId: 'CriticalCareSupports' });
      expect(component.supports.at(0).invalid).toBeTrue();
      expect(component.supportsTableParam.disableAddOnInvalid).toBeFalse();
    });
  });

  // The `blockingIndex > -1` branch of onAddRow: a pre-existing invalid, unsubmitted, untouched
  // `isNew` row must block the Add click and reveal itself instead of stacking another blank row.
  describe('onAddRow — blocked by an existing invalid row', () => {
    beforeEach(() => component.ngOnInit());

    it('should reveal the blocking Supports row instead of pushing a new one', fakeAsync(() => {
      const blockingRow = buildSupportRow(fb, cv);
      component.supports.push(blockingRow);
      spyOn(document, 'querySelector').and.returnValue(null);

      newRow$.next({ length: 1, pTableId: 'CriticalCareSupports' });
      tick(250);

      expect(component.supports.length).toBe(1); // no row pushed — the click was blocked
      expect(blockingRow.touched).toBeTrue(); // markAllAsTouched() ran
      expect(component.detectChanges).toHaveBeenCalled();
    }));

    it('should reveal the blocking Monitors row instead of pushing a new one', fakeAsync(() => {
      const blockingRow = buildMonitorRow(fb, cv);
      component.monitors.push(blockingRow);
      spyOn(document, 'querySelector').and.returnValue(null);

      newRow$.next({ length: 1, pTableId: 'CriticalCareMonitors' });
      tick(250);

      expect(component.monitors.length).toBe(1);
      expect(blockingRow.touched).toBeTrue();
      expect(component.detectChanges).toHaveBeenCalled();
    }));
  });

  // ===========================================================================
  // revealNewRow — scroll + focus the freshly added row
  //
  // cm-app-grid only does this on its `else if` branch: because the row builders attach mandatory
  // validators at construction, a new row is already INVALID, so rowExpand() takes the isExpandInError
  // branch, which opens the row but never calls setFocus().
  // ===========================================================================
  describe('revealNewRow', () => {
    beforeEach(() => component.ngOnInit());

    it('should scroll the new row into view and focus its input after the expand delay', fakeAsync(() => {
      const input = document.createElement('input');
      const host = document.createElement('div');
      host.appendChild(input);
      const scrollSpy = spyOn(host, 'scrollIntoView');
      const focusSpy = spyOn(input, 'focus');
      spyOn(document, 'querySelector').and.returnValue(host);

      component['revealNewRow']('#cm_Support0');
      tick(250);

      expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
      expect(focusSpy).toHaveBeenCalled();
    }));

    it('should not act before the 250ms delay elapses', fakeAsync(() => {
      const host = document.createElement('div');
      const scrollSpy = spyOn(host, 'scrollIntoView');
      spyOn(document, 'querySelector').and.returnValue(host);

      component['revealNewRow']('#cm_Support0');
      tick(249);
      expect(scrollSpy).not.toHaveBeenCalled();
      tick(1);
      expect(scrollSpy).toHaveBeenCalled();
    }));

    // `(host?.querySelector('input') ?? host)` — falls back to focusing the host itself.
    it('should focus the host itself when it contains no input', fakeAsync(() => {
      const host = document.createElement('div');
      const focusSpy = spyOn(host, 'focus');
      spyOn(document, 'querySelector').and.returnValue(host);

      component['revealNewRow']('#cm_Support0');
      tick(250);

      expect(focusSpy).toHaveBeenCalled();
    }));

    // `host?.` guards — the row may not be in the DOM yet.
    it('should complete without throwing when the host is not found', fakeAsync(() => {
      spyOn(document, 'querySelector').and.returnValue(null);
      expect(() => {
        component['revealNewRow']('#cm_Missing');
        tick(250);
      }).not.toThrow();
    }));

    it('should target the Supports selector on a Supports add', fakeAsync(() => {
      const querySpy = spyOn(document, 'querySelector').and.returnValue(null);
      newRow$.next({ length: 0, pTableId: 'CriticalCareSupports' });
      tick(250);
      expect(querySpy).toHaveBeenCalledWith('#cm_Support0');
    }));

    it('should target the Monitors selector on a Monitors add', fakeAsync(() => {
      const querySpy = spyOn(document, 'querySelector').and.returnValue(null);
      newRow$.next({ length: 0, pTableId: 'CriticalCareMonitors' });
      tick(250);
      expect(querySpy).toHaveBeenCalledWith('#cm_Monitor0');
    }));
  });

  // ===========================================================================
  // Date change -> Total Days recompute (CF-018) + sibling re-validation
  // ===========================================================================
  describe('onSupportDateChanged', () => {
    it('should recompute the persisted SupportTotalDays', () => {
      const row = buildSupportRow(fb, cv);
      row.get('SupportStartDate').setValue('01/10/2026');
      row.get('SupportEndDate').setValue('01/20/2026');
      component.onSupportDateChanged(row);
      expect(row.getRawValue().SupportTotalDays).toBe('10');
    });

    it('should blank SupportTotalDays when the Start Date is empty', () => {
      const row = buildSupportRow(fb, cv);
      row.get('SupportEndDate').setValue('01/20/2026');
      component.onSupportDateChanged(row);
      expect(row.getRawValue().SupportTotalDays).toBe('');
    });

    // The sibling re-validation half: the ordering rules are CONTROL-level validators, which only re-run
    // when their OWN control changes. Fixing End Date would otherwise leave a resolved
    // "cannot be after End Date" error stuck on Start Date.
    it('should clear a stale ordering error off the SIBLING date once the conflict is resolved', () => {
      const row = buildSupportRow(fb, cv);
      row.get('SupportEndDate').setValue('01/10/2026');
      row.get('SupportStartDate').setValue('01/20/2026');
      expect(row.get('SupportStartDate').hasError('dateAfterEvent')).toBeTrue();

      // Resolve the conflict by moving End Date out past Start Date. Without the cross-revalidate the
      // error would remain on Start Date, which never itself changed.
      row.get('SupportEndDate').setValue('01/25/2026');
      component.onSupportDateChanged(row);
      expect(row.get('SupportStartDate').hasError('dateAfterEvent')).toBeFalse();
    });

    it('should re-validate BOTH date controls', () => {
      const row = buildSupportRow(fb, cv);
      const startSpy = spyOn(row.get('SupportStartDate'), 'updateValueAndValidity');
      const endSpy = spyOn(row.get('SupportEndDate'), 'updateValueAndValidity');
      component.onSupportDateChanged(row);
      expect(startSpy).toHaveBeenCalledWith({ emitEvent: false });
      expect(endSpy).toHaveBeenCalledWith({ emitEvent: false });
    });

    it('should repaint the OnPush view', () => {
      component.onSupportDateChanged(buildSupportRow(fb, cv));
      expect(component.detectChanges).toHaveBeenCalled();
    });

    it('should not throw when the row is null', () => {
      expect(() => component.onSupportDateChanged(null)).not.toThrow();
      expect(component.detectChanges).toHaveBeenCalled();
    });

    it('should not throw when the row is undefined', () => {
      expect(() => component.onSupportDateChanged(undefined)).not.toThrow();
    });
  });

  describe('onMonitorDateChanged', () => {
    it('should recompute the persisted MonitorTotalDays', () => {
      const row = buildMonitorRow(fb, cv);
      row.get('MonitorStartDate').setValue('02/01/2026');
      row.get('MonitorEndDate').setValue('02/15/2026');
      component.onMonitorDateChanged(row);
      expect(row.getRawValue().MonitorTotalDays).toBe('14');
    });

    it('should blank MonitorTotalDays when the Start Date is empty', () => {
      const row = buildMonitorRow(fb, cv);
      row.get('MonitorEndDate').setValue('02/15/2026');
      component.onMonitorDateChanged(row);
      expect(row.getRawValue().MonitorTotalDays).toBe('');
    });

    it('should clear a stale ordering error off the SIBLING date once the conflict is resolved', () => {
      const row = buildMonitorRow(fb, cv);
      row.get('MonitorEndDate').setValue('02/01/2026');
      row.get('MonitorStartDate').setValue('02/15/2026');
      expect(row.get('MonitorStartDate').hasError('dateAfterEvent')).toBeTrue();

      row.get('MonitorEndDate').setValue('02/20/2026');
      component.onMonitorDateChanged(row);
      expect(row.get('MonitorStartDate').hasError('dateAfterEvent')).toBeFalse();
    });

    it('should re-validate BOTH date controls', () => {
      const row = buildMonitorRow(fb, cv);
      const startSpy = spyOn(row.get('MonitorStartDate'), 'updateValueAndValidity');
      const endSpy = spyOn(row.get('MonitorEndDate'), 'updateValueAndValidity');
      component.onMonitorDateChanged(row);
      expect(startSpy).toHaveBeenCalledWith({ emitEvent: false });
      expect(endSpy).toHaveBeenCalledWith({ emitEvent: false });
    });

    it('should repaint the OnPush view', () => {
      component.onMonitorDateChanged(buildMonitorRow(fb, cv));
      expect(component.detectChanges).toHaveBeenCalled();
    });

    it('should not throw when the row is null', () => {
      expect(() => component.onMonitorDateChanged(null)).not.toThrow();
    });
  });

  // ===========================================================================
  // Collapse block, per grid (CF-021)
  //
  // collapseAttempted is emitted by the shared chrome on its programmatic restore path AND on a
  // SUCCESSFUL collapse, so a raw pass-through would announce "unresolved errors" for a record the user
  // has not touched. The user-acted flag keeps the modal on user-driven paths only.
  // ===========================================================================
  describe('onSupportsCollapseAttempted', () => {
    it('should stay silent when the user has not interacted with the grid yet', () => {
      const spy = jasmine.createSpy('supportsCollapseAttempted');
      component.supportsCollapseAttempted.subscribe(spy);
      component.supportsUserActed = false;
      component.onSupportsCollapseAttempted();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should emit once the user has interacted with the grid', () => {
      const spy = jasmine.createSpy('supportsCollapseAttempted');
      component.supportsCollapseAttempted.subscribe(spy);
      component.supportsUserActed = true;
      component.onSupportsCollapseAttempted();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    // CF-017 — the Monitors flag must not unlock the Supports announcement.
    it('should not be unlocked by the OTHER grid user-acted flag (CF-017)', () => {
      const spy = jasmine.createSpy('supportsCollapseAttempted');
      component.supportsCollapseAttempted.subscribe(spy);
      component.monitorsUserActed = true;
      component.supportsUserActed = false;
      component.onSupportsCollapseAttempted();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('onMonitorsCollapseAttempted', () => {
    it('should stay silent when the user has not interacted with the grid yet', () => {
      const spy = jasmine.createSpy('monitorsCollapseAttempted');
      component.monitorsCollapseAttempted.subscribe(spy);
      component.monitorsUserActed = false;
      component.onMonitorsCollapseAttempted();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should emit once the user has interacted with the grid', () => {
      const spy = jasmine.createSpy('monitorsCollapseAttempted');
      component.monitorsCollapseAttempted.subscribe(spy);
      component.monitorsUserActed = true;
      component.onMonitorsCollapseAttempted();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should not be unlocked by the OTHER grid user-acted flag (CF-017)', () => {
      const spy = jasmine.createSpy('monitorsCollapseAttempted');
      component.monitorsCollapseAttempted.subscribe(spy);
      component.supportsUserActed = true;
      component.monitorsUserActed = false;
      component.onMonitorsCollapseAttempted();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // asGroup — template cast helper
  // ===========================================================================
  describe('asGroup', () => {
    it('should return the same control, typed as a FormGroup', () => {
      const row = validSupportRow();
      expect(component.asGroup(row)).toBe(row);
    });

    it('should pass null through without throwing', () => {
      expect(component.asGroup(null)).toBeNull();
    });
  });
});
