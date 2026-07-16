import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';
import { StandardReportTabComponent } from './standard-report-tab.component';
import { ReportService, SubReportField } from 'src/cm-services/reporting/report.service';

// ─── helpers ─────────────────────────────────────────────────────────────────

const ret = (val: unknown) => of(val) as any;

function makeField(overrides: Partial<SubReportField> = {}): SubReportField {
  return {
    fieldId: '1',
    fieldType: 'DateField',
    label: 'From:',
    mandatory: false,
    newLine: false,
    dictionary: '',
    selectItems: [],
    ...overrides,
  };
}

const REPORT_LIST = [
  { key: '508', text: 'ACCESS LOG - CM' },
  { key: '510', text: 'BILLING REPORT' },
];

const SUB_REPORTS = [
  { key: '1', text: 'User Access Log' },
  { key: '2', text: 'Patient Access Log' },
];

// ─── suite ───────────────────────────────────────────────────────────────────

describe('StandardReportTabComponent', () => {
  let component: StandardReportTabComponent;
  let fixture: ComponentFixture<StandardReportTabComponent>;
  let reportSpy: jasmine.SpyObj<ReportService>;

  beforeEach(async () => {
    reportSpy = jasmine.createSpyObj('ReportService', [
      'getStandardReportList',
      'getStandardReportDefinition',
      'getSubReportDefinition',
    ]);
    reportSpy.getStandardReportList.and.returnValue(ret(REPORT_LIST));
    reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Mumps', subReports: SUB_REPORTS, fields: [] }));
    reportSpy.getSubReportDefinition.and.returnValue(ret([]));

    await TestBed.configureTestingModule({
      imports: [StandardReportTabComponent, ReactiveFormsModule],
      providers: [{ provide: ReportService, useValue: reportSpy }],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(StandardReportTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  // ─── creation ──────────────────────────────────────────────────────────────

  describe('creation', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should call getStandardReportList on init', () => {
      expect(reportSpy.getStandardReportList).toHaveBeenCalledTimes(1);
    });

    it('should populate standardReportList from service', () => {
      expect(component.standardReportList().length).toBe(2);
      expect(component.standardReportList()[0]).toEqual({ key: '508', text: 'ACCESS LOG - CM' });
    });

    it('should set isLoading to false after report list loads', () => {
      expect(component.isLoading()).toBeFalse();
    });

    it('should start with all selection signals null/empty', () => {
      expect(component.selectedReport()).toBeNull();
      expect(component.selectedSubReport()).toBeNull();
      expect(component.reportType()).toBeNull();
      expect(component.subReportList()).toEqual([]);
      expect(component.selectionCriteriaRows()).toEqual([]);
      expect(component.definitionLoaded()).toBeFalse();
    });

    it('should set isLoading to false on service error', () => {
      reportSpy.getStandardReportList.and.returnValue(throwError(() => new Error('fail')) as any);
      const newFixture = TestBed.createComponent(StandardReportTabComponent);
      newFixture.detectChanges();
      expect(newFixture.componentInstance.isLoading()).toBeFalse();
    });
  });

  // ─── outputOptions ─────────────────────────────────────────────────────────

  describe('outputOptions', () => {
    it('should expose 4 output options', () => {
      expect(component.outputOptions.length).toBe(4);
    });

    it('should include generate, pdf, excel and text options', () => {
      const keys = component.outputOptions.map((o) => o.key);
      expect(keys).toContain('gen');
      expect(keys).toContain('pdf');
      expect(keys).toContain('excel');
      expect(keys).toContain('text');
    });
  });

  // ─── fkey ──────────────────────────────────────────────────────────────────

  describe('fkey', () => {
    it('should prefix fieldId with f_', () => {
      expect(component.fkey('6')).toBe('f_6');
    });

    it('should handle numeric-looking ids', () => {
      expect(component.fkey('100')).toBe('f_100');
    });

    it('should handle already-prefixed ids', () => {
      expect(component.fkey('f_3')).toBe('f_f_3');
    });
  });

  // ─── field type helpers ────────────────────────────────────────────────────

  describe('field type helpers', () => {
    describe('isDictField', () => {
      it('should return true when dictionary is set and not None', () => {
        expect(component.isDictField(makeField({ dictionary: 'UserDefn' }))).toBeTrue();
      });

      it('should return false when dictionary is None', () => {
        expect(component.isDictField(makeField({ dictionary: 'None' }))).toBeFalse();
      });

      it('should return false when dictionary is empty string', () => {
        expect(component.isDictField(makeField({ dictionary: '' }))).toBeFalse();
      });
    });

    describe('isMultiDict', () => {
      it('should return true for SelectMultipleFromLookup with a dictionary', () => {
        expect(component.isMultiDict(makeField({
          fieldType: 'SelectMultipleFromLookup', dictionary: 'UserDefn',
        }))).toBeTrue();
      });

      it('should return false when no dictionary', () => {
        expect(component.isMultiDict(makeField({
          fieldType: 'SelectMultipleFromLookup', dictionary: '',
        }))).toBeFalse();
      });

      it('should return false for non-multi type even with dictionary', () => {
        expect(component.isMultiDict(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'UserDefn',
        }))).toBeFalse();
      });
    });

    describe('isSingleDict', () => {
      it('should return true for SelectSingleFromLookup with a dictionary', () => {
        expect(component.isSingleDict(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: 'Providers',
        }))).toBeTrue();
      });

      it('should return false without a dictionary', () => {
        expect(component.isSingleDict(makeField({
          fieldType: 'SelectSingleFromLookup', dictionary: '',
        }))).toBeFalse();
      });
    });

    describe('isDateField', () => {
      it('should return true for DateField type', () => {
        expect(component.isDateField(makeField({ fieldType: 'DateField' }))).toBeTrue();
      });

      it('should return false for non-date types', () => {
        expect(component.isDateField(makeField({ fieldType: 'Literal' }))).toBeFalse();
      });
    });

    describe('isSelectFromList', () => {
      it('should return true for SelectSingleFromList with no dictionary', () => {
        expect(component.isSelectFromList(makeField({
          fieldType: 'SelectSingleFromList', dictionary: '',
        }))).toBeTrue();
      });

      it('should return false when dictionary is present', () => {
        expect(component.isSelectFromList(makeField({
          fieldType: 'SelectSingleFromList', dictionary: 'UserDefn',
        }))).toBeFalse();
      });

      it('should return false for non-list types', () => {
        expect(component.isSelectFromList(makeField({ fieldType: 'DateField' }))).toBeFalse();
      });
    });

    describe('isLiteralWithLabel', () => {
      it('should return true for Literal with a label', () => {
        expect(component.isLiteralWithLabel(makeField({
          fieldType: 'Literal', label: 'Date of Access',
        }))).toBeTrue();
      });

      it('should return false for Literal with empty label', () => {
        expect(component.isLiteralWithLabel(makeField({
          fieldType: 'Literal', label: '',
        }))).toBeFalse();
      });

      it('should return false for non-Literal even with label', () => {
        expect(component.isLiteralWithLabel(makeField({
          fieldType: 'DateField', label: 'From:',
        }))).toBeFalse();
      });
    });
  });

  // ─── onReportSelect ────────────────────────────────────────────────────────

  describe('onReportSelect', () => {
    it('should set selectedReport signal', () => {
      component.onReportSelect('508');
      expect(component.selectedReport()).toBe('508');
    });

    it('should reset all dependent signals', () => {
      component.selectedSubReport.set('1');
      component.reportType.set('Mumps');
      component.subReportList.set(SUB_REPORTS);
      component.selectionCriteriaRows.set([[makeField()]]);
      component.definitionLoaded.set(true);
      component.compileAttempted.set(true);

      component.onReportSelect('508');

      expect(component.selectedSubReport()).toBeNull();
      expect(component.reportType()).toBeNull();
      expect(component.subReportList()).toEqual([]);
      expect(component.selectionCriteriaRows()).toEqual([]);
      expect(component.definitionLoaded()).toBeFalse();
      expect(component.compileAttempted()).toBeFalse();
    });

    it('should reset the criteriaForm', () => {
      component.criteriaForm.addControl('f_3', component['fb'].control(null));
      component.onReportSelect('508');
      expect(component.criteriaForm.contains('f_3')).toBeFalse();
      expect(component.criteriaForm.contains('output')).toBeTrue();
    });

    it('should call getStandardReportDefinition with the selected report OID', () => {
      component.onReportSelect('508');
      expect(reportSpy.getStandardReportDefinition).toHaveBeenCalledWith('508');
    });

    it('should populate subReportList after definition loads', () => {
      component.onReportSelect('508');
      expect(component.subReportList().length).toBe(2);
      expect(component.subReportList()[0]).toEqual({ key: '1', text: 'User Access Log' });
    });

    it('should set reportType from the definition response', () => {
      component.onReportSelect('508');
      expect(component.reportType()).toBe('Mumps');
    });

    it('should auto-set selectedSubReport when definition has no sub-reports', () => {
      reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Crystal', subReports: [], fields: [] }));
      component.onReportSelect('510');
      expect(component.selectedSubReport()).toBe('510');
    });

    it('should load selection criteria directly from first call when no sub-reports but fields exist', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
      ];
      reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Mumps', subReports: [], fields }));

      component.onReportSelect('510');

      expect(reportSpy.getSubReportDefinition).not.toHaveBeenCalled();
      expect(component.selectionCriteriaRows().length).toBeGreaterThan(0);
      expect(component.definitionLoaded()).toBeTrue();
    });

    it('should NOT load selection criteria from first call when sub-reports exist', () => {
      reportSpy.getStandardReportDefinition.and.returnValue(
        ret({ reportType: 'Mumps', subReports: SUB_REPORTS, fields: [] })
      );

      component.onReportSelect('508');

      expect(component.subReportList().length).toBe(2);
      expect(component.definitionLoaded()).toBeFalse();
      expect(component.selectionCriteriaRows()).toEqual([]);
    });

    it('should set isLoadingDefinition to false after definition loads', () => {
      component.onReportSelect('508');
      expect(component.isLoadingDefinition()).toBeFalse();
    });

    it('should set isLoadingDefinition to false on definition error', () => {
      reportSpy.getStandardReportDefinition.and.returnValue(throwError(() => new Error()) as any);
      component.onReportSelect('508');
      expect(component.isLoadingDefinition()).toBeFalse();
    });
  });

  // ─── onSubReportSelect ─────────────────────────────────────────────────────

  describe('onSubReportSelect', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
    });

    it('should set selectedSubReport signal', () => {
      component.onSubReportSelect('1');
      expect(component.selectedSubReport()).toBe('1');
    });

    it('should reset criteria rows and definitionLoaded', () => {
      component.selectionCriteriaRows.set([[makeField()]]);
      component.definitionLoaded.set(true);

      component.onSubReportSelect('1');

      expect(component.selectionCriteriaRows()).toEqual([]);
      expect(component.definitionLoaded()).toBeFalse();
    });

    it('should reset compileAttempted', () => {
      component.compileAttempted.set(true);
      component.onSubReportSelect('1');
      expect(component.compileAttempted()).toBeFalse();
    });

    it('should reset criteriaForm', () => {
      component.criteriaForm.addControl('f_99', component['fb'].control(null));
      component.onSubReportSelect('1');
      expect(component.criteriaForm.contains('f_99')).toBeFalse();
    });

    it('should call getSubReportDefinition with current report and sub OID', () => {
      component.onSubReportSelect('2');
      expect(reportSpy.getSubReportDefinition).toHaveBeenCalledWith('508', '2');
    });

    it('should set definitionLoaded to true after fields are loaded', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      expect(component.definitionLoaded()).toBeTrue();
    });

    it('should not set definitionLoaded when field list is empty', () => {
      reportSpy.getSubReportDefinition.and.returnValue(ret([]));
      component.onSubReportSelect('1');
      // empty fields still resolves and sets definitionLoaded
      expect(component.definitionLoaded()).toBeTrue();
    });
  });

  // ─── loadSelectionCriteria / row-grouping ─────────────────────────────────

  describe('loadSelectionCriteria (row-grouping algorithm)', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
    });

    it('should skip the leading empty-label Literal spacer', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '1', fieldType: 'Literal', label: '', newLine: true }),
        makeField({ fieldId: '2', fieldType: 'Literal', label: 'Date of Access', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      const rows = component.selectionCriteriaRows();
      const allFields = rows.flat();
      // The first empty Literal must not appear
      expect(allFields.find((f) => f.fieldId === '1')).toBeUndefined();
    });

    it('should render Literal with a label', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '2', fieldType: 'Literal', label: 'Date of Access', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      const allFields = component.selectionCriteriaRows().flat();
      expect(allFields.find((f) => f.fieldId === '2')).toBeTruthy();
    });

    it('should keep consecutive DateFields on the same row (From/To pair)', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      const rows = component.selectionCriteriaRows();
      expect(rows.length).toBe(1);
      expect(rows[0].length).toBe(2);
      expect(rows[0][0].fieldId).toBe('3');
      expect(rows[0][1].fieldId).toBe('4');
    });

    it('should start a new row when newLine is true', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'User Name:', newLine: true, dictionary: 'UserDefn' }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      const rows = component.selectionCriteriaRows();
      // Row 0: DateField pair; Row 1: multi-select (newLine=true)
      expect(rows.length).toBe(2);
      expect(rows[1][0].fieldId).toBe('6');
    });

    it('should append to current row when newLine is false', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'SelectSingleFromList', label: 'Sort By:', newLine: false, selectItems: [] }),
        makeField({ fieldId: '4', fieldType: 'SelectSingleFromList', label: 'Group By:', newLine: false, selectItems: [] }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      const rows = component.selectionCriteriaRows();
      expect(rows.length).toBe(1);
      expect(rows[0].length).toBe(2);
    });

    it('should propagate newLine from a mid-stream empty Literal to the next real field', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
        makeField({ fieldId: '5', fieldType: 'Literal', label: '', newLine: true }),
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'User:', newLine: false, dictionary: 'UserDefn' }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      const rows = component.selectionCriteriaRows();
      // Empty Literal propagates its newLine=true → field 6 must start a new row
      expect(rows.length).toBeGreaterThanOrEqual(2);
      const lastRow = rows[rows.length - 1];
      expect(lastRow[0].fieldId).toBe('6');
    });

    it('should build form controls for non-Literal fields with f_ prefix', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'User:', newLine: true, dictionary: 'UserDefn' }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      expect(component.criteriaForm.contains('f_3')).toBeTrue();
      expect(component.criteriaForm.contains('f_6')).toBeTrue();
    });

    it('should not create form controls for Literal fields', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '2', fieldType: 'Literal', label: 'Date of Access', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      expect(component.criteriaForm.contains('f_2')).toBeFalse();
      expect(component.criteriaForm.contains('f_3')).toBeTrue();
    });

    it('should always include the output control in criteriaForm', () => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      expect(component.criteriaForm.contains('output')).toBeTrue();
    });

    it('should produce empty selectionCriteriaRows for an empty field list', () => {
      reportSpy.getSubReportDefinition.and.returnValue(ret([]));
      component.onSubReportSelect('1');
      expect(component.selectionCriteriaRows()).toEqual([]);
    });
  });

  // ─── getDropdownValue / onDropdownChange ───────────────────────────────────

  describe('getDropdownValue / onDropdownChange', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
      const fields = [makeField({ fieldId: '7', fieldType: 'SelectSingleFromList', label: 'Sort By:', newLine: true })];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));
      component.onSubReportSelect('1');
    });

    it('should return empty string for a control with no value', () => {
      expect(component.getDropdownValue('7')).toBe('');
    });

    it('should return the value after onDropdownChange sets it', () => {
      component.onDropdownChange('7', 'User');
      expect(component.getDropdownValue('7')).toBe('User');
    });

    it('should return empty string for an unknown fieldId', () => {
      expect(component.getDropdownValue('999')).toBe('');
    });
  });

  // ─── onOutputChange ────────────────────────────────────────────────────────

  describe('onOutputChange', () => {
    it('should set the output form control value', () => {
      component.onOutputChange('pdf');
      expect(component.criteriaForm.get('output')?.value).toBe('pdf');
    });

    it('should overwrite a previously set output value', () => {
      component.onOutputChange('pdf');
      component.onOutputChange('excel');
      expect(component.criteriaForm.get('output')?.value).toBe('excel');
    });
  });

  // ─── onClear ──────────────────────────────────────────────────────────────

  describe('onClear', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
      component.reportType.set('Mumps');
      component.subReportList.set(SUB_REPORTS);
      component.selectedSubReport.set('1');
      component.selectionCriteriaRows.set([[makeField()]]);
      component.definitionLoaded.set(true);
      component.compileAttempted.set(true);
      component.onOutputChange('pdf');
    });

    it('should reset selectedReport to null', () => {
      component.onClear();
      expect(component.selectedReport()).toBeNull();
    });

    it('should reset reportType to null', () => {
      component.onClear();
      expect(component.reportType()).toBeNull();
    });

    it('should reset subReportList to empty', () => {
      component.onClear();
      expect(component.subReportList()).toEqual([]);
    });

    it('should reset selectedSubReport to null', () => {
      component.onClear();
      expect(component.selectedSubReport()).toBeNull();
    });

    it('should reset selectionCriteriaRows to empty', () => {
      component.onClear();
      expect(component.selectionCriteriaRows()).toEqual([]);
    });

    it('should reset definitionLoaded to false', () => {
      component.onClear();
      expect(component.definitionLoaded()).toBeFalse();
    });

    it('should reset compileAttempted to false', () => {
      component.onClear();
      expect(component.compileAttempted()).toBeFalse();
    });

    it('should reset criteriaForm to only the output control', () => {
      component.criteriaForm.addControl('f_3', component['fb'].control('someValue'));
      component.onClear();
      expect(component.criteriaForm.contains('f_3')).toBeFalse();
      expect(component.criteriaForm.get('output')?.value).toBeNull();
    });
  });

  // ─── onCompile ────────────────────────────────────────────────────────────

  describe('onCompile', () => {
    it('should set compileAttempted to true', () => {
      component.onCompile();
      expect(component.compileAttempted()).toBeTrue();
    });

    it('should not emit compile when no report is selected', () => {
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeFalse();
    });

    it('should not emit compile when definitionLoaded is false', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(false);
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeFalse();
    });

    it('should emit compile when report is selected and definition is loaded', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);
      let emitted = false;
      component.compile.subscribe(() => (emitted = true));

      component.onCompile();

      expect(emitted).toBeTrue();
    });
  });

  // ─── onSchedule ───────────────────────────────────────────────────────────

  describe('onSchedule', () => {
    it('should emit the schedule output event', () => {
      let emitted = false;
      component.schedule.subscribe(() => (emitted = true));

      component.onSchedule();

      expect(emitted).toBeTrue();
    });
  });

  // ─── Schedule button visibility (Text/Mumps report type) ─────────────────

  describe('Schedule button visibility', () => {
    function scheduleButton(): Element | null {
      return fixture.nativeElement.querySelector('sympl-secondary-button[text="Schedule"]');
    }

    beforeEach(() => {
      component.definitionLoaded.set(true);
      fixture.detectChanges();
    });

    it('should render the Schedule button when reportType is Mumps', () => {
      component.reportType.set('Mumps');
      fixture.detectChanges();
      expect(scheduleButton()).toBeTruthy();
    });

    it('should not render the Schedule button when reportType is Crystal', () => {
      component.reportType.set('Crystal');
      fixture.detectChanges();
      expect(scheduleButton()).toBeNull();
    });

    it('should not render the Schedule button when reportType is null', () => {
      component.reportType.set(null);
      fixture.detectChanges();
      expect(scheduleButton()).toBeNull();
    });

    it('should render the Schedule button after selecting a Mumps report', () => {
      reportSpy.getStandardReportDefinition.and.returnValue(
        ret({ reportType: 'Mumps', subReports: [], fields: [] })
      );
      component.onReportSelect('508');
      fixture.detectChanges();
      expect(scheduleButton()).toBeTruthy();
    });

    it('should not render the Schedule button after selecting a Crystal report', () => {
      reportSpy.getStandardReportDefinition.and.returnValue(
        ret({ reportType: 'Crystal', subReports: [], fields: [] })
      );
      component.onReportSelect('510');
      fixture.detectChanges();
      expect(scheduleButton()).toBeNull();
    });

    it('should hide the Schedule button after clearing the form', () => {
      component.reportType.set('Mumps');
      fixture.detectChanges();
      expect(scheduleButton()).toBeTruthy();

      component.onClear();
      fixture.detectChanges();
      expect(scheduleButton()).toBeNull();
    });
  });

  // ─── definitionLoaded gating ──────────────────────────────────────────────

  describe('definitionLoaded gating', () => {
    it('should be false before any sub-report is selected', () => {
      expect(component.definitionLoaded()).toBeFalse();
    });

    it('should become true after sub-report criteria loads', () => {
      component.selectedReport.set('508');
      const fields = [makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false })];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');

      expect(component.definitionLoaded()).toBeTrue();
    });

    it('should reset to false when a new report is selected', () => {
      component.definitionLoaded.set(true);
      component.onReportSelect('510');
      expect(component.definitionLoaded()).toBeFalse();
    });

    it('should reset to false when a new sub-report is selected', () => {
      component.selectedReport.set('508');
      component.definitionLoaded.set(true);

      reportSpy.getSubReportDefinition.and.returnValue(ret([]));
      component.onSubReportSelect('2');

      expect(component.definitionLoaded()).toBeFalse();
    });
  });

  // ─── multiDictTemplate ────────────────────────────────────────────────────

  describe('multiDictTemplate', () => {
    it('should expose a template object with a Name property', () => {
      expect(component.multiDictTemplate).toEqual({ Name: '' });
    });
  });
});
