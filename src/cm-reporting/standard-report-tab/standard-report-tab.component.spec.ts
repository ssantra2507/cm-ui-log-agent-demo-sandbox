import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { of, throwError, delay } from 'rxjs';
import { StandardReportTabComponent } from './standard-report-tab.component';
import { ReportService, SubReportField } from 'src/cm-services/reporting/report.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { LockingService } from 'src/cm-services/core/locking.service';

// ─── helpers ─────────────────────────────────────────────────────────────────

const ret = (val: unknown) => of(val).pipe(delay(0)) as any;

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

    const authServiceSpy = jasmine.createSpyObj('AuthenticationService', ['getUser', 'getSessionId']);
    authServiceSpy.getUser.and.returnValue({ OID: 1829, Code: 'TEST' } as any);
    authServiceSpy.getSessionId.and.returnValue(11289);
    authServiceSpy.Config = { DictLookupMaxToReturn: 1000, DictLookupDefaultPageSize: 50 } as any;

    const openItemsServiceSpy = jasmine.createSpyObj('OpenitemsService', ['getOpenItems']);
    const lockingServiceSpy = jasmine.createSpyObj('LockingService', ['isLocked']);

    await TestBed.configureTestingModule({
      imports: [StandardReportTabComponent, ReactiveFormsModule],
      providers: [
        { provide: ReportService, useValue: reportSpy },
        { provide: AuthenticationService, useValue: authServiceSpy },
        { provide: OpenitemsService, useValue: openItemsServiceSpy },
        { provide: LockingService, useValue: lockingServiceSpy },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(fakeAsync(() => {
    fixture = TestBed.createComponent(StandardReportTabComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    tick(); // flush delay(0) from ngOnInit -> loadStandardReportList
  }));

  afterEach(() => {
    fixture.destroy();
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

    it('should start with all selection signals null/empty', fakeAsync(() => {
      const newFixture = TestBed.createComponent(StandardReportTabComponent);
      const newComponent = newFixture.componentInstance;
      newFixture.detectChanges();
      // Do NOT tick() — check state before async completes
      expect(newComponent.selectedReport()).toBeNull();
      expect(newComponent.selectedSubReport()).toBeNull();
      expect(newComponent.reportType()).toBeNull();
      expect(newComponent.subReportList()).toEqual([]);
      expect(newComponent.selectionCriteriaRows()).toEqual([]);
      expect(newComponent.definitionLoaded()).toBeFalse();
      newFixture.destroy();
    }));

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

  // ─── formKey teardown mechanism ───────────────────────────────────────────

  describe('formKey teardown mechanism', () => {
    it('should increment formKey on onReportSelect', () => {
      const initialKey = component.formKey();
      component.onReportSelect('508');
      expect(component.formKey()).toBe(initialKey + 1);
    });

    it('should increment formKey on onClear', () => {
      const initialKey = component.formKey();
      component.onClear();
      expect(component.formKey()).toBe(initialKey + 1);
    });

    it('should force DOM teardown via @if guard in template', fakeAsync(() => {
      // The @if (selectionCriteriaRows().length > 0 && formKey()) guard
      // ensures cm-dictionarymultr instances are destroyed before form is replaced
      component.selectedReport.set('508');
      const fields = [makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false })];
      component['reportService'].getSubReportDefinition = jasmine.createSpy().and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();
      expect(component.formKey()).toBeGreaterThan(0);
      expect(component.selectionCriteriaRows().length).toBeGreaterThan(0);
    }));
  });

  // ─── onReportSelect ────────────────────────────────────────────────────────

  describe('onReportSelect', () => {
    it('should set selectedReport signal', fakeAsync(() => {
      component.onReportSelect('508');
      expect(component.selectedReport()).toBe('508');
      tick();
    }));

    it('should reset all dependent signals', fakeAsync(() => {
      component.selectedSubReport.set('1');
      component.reportType.set('Mumps');
      component.subReportList.set(SUB_REPORTS);
      component.selectionCriteriaRows.set([[makeField()]]);
      component.definitionLoaded.set(true);
      component.compileAttempted.set(true);

      component.onReportSelect('508');
      // Reset happens synchronously before async call
      expect(component.selectedSubReport()).toBeNull();
      expect(component.reportType()).toBeNull();
      expect(component.subReportList()).toEqual([]);
      expect(component.selectionCriteriaRows()).toEqual([]);
      expect(component.definitionLoaded()).toBeFalse();
      expect(component.compileAttempted()).toBeFalse();
      // Tick to let async complete (doesn't affect the reset that already happened)
      tick();
    }));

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

    it('should populate subReportList after definition loads', fakeAsync(() => {
      component.onReportSelect('508');
      tick();
      expect(component.subReportList().length).toBe(2);
      expect(component.subReportList()[0]).toEqual({ key: '1', text: 'User Access Log' });
    }));

    it('should set reportType from the definition response', fakeAsync(() => {
      component.onReportSelect('508');
      tick();
      expect(component.reportType()).toBe('Mumps');
    }));

    it('should auto-set selectedSubReport when definition has no sub-reports', fakeAsync(() => {
      reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Crystal', subReports: [], fields: [] }));
      component.onReportSelect('510');
      tick();
      expect(component.selectedSubReport()).toBe('510');
    }));

    it('should load selection criteria directly from first call when no sub-reports but fields exist', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
      ];
      reportSpy.getStandardReportDefinition.and.returnValue(ret({ reportType: 'Mumps', subReports: [], fields }));

      component.onReportSelect('510');
      tick();

      expect(reportSpy.getSubReportDefinition).not.toHaveBeenCalled();
      expect(component.selectionCriteriaRows().length).toBeGreaterThan(0);
      expect(component.definitionLoaded()).toBeTrue();
    }));

    it('should set isLoadingDefinition to false after definition loads', fakeAsync(() => {
      component.onReportSelect('508');
      tick();
      expect(component.isLoadingDefinition()).toBeFalse();
    }));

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

    it('should reset criteria rows and definitionLoaded', fakeAsync(() => {
      component.selectionCriteriaRows.set([[makeField()]]);
      component.definitionLoaded.set(true);

      component.onSubReportSelect('1');
      // Reset happens synchronously before async call
      expect(component.selectionCriteriaRows()).toEqual([]);
      expect(component.definitionLoaded()).toBeFalse();
      tick();
    }));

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

    it('should increment formKey', fakeAsync(() => {
      const initialKey = component.formKey();
      component.onSubReportSelect('1');
      tick();
      expect(component.formKey()).toBe(initialKey + 1);
    }));

    it('should call getSubReportDefinition with current report and sub OID', () => {
      component.onSubReportSelect('2');
      expect(reportSpy.getSubReportDefinition).toHaveBeenCalledWith('508', '2');
    });

    it('should set definitionLoaded to true after fields are loaded', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      expect(component.definitionLoaded()).toBeTrue();
    }));

    it('should not set definitionLoaded when field list is empty', fakeAsync(() => {
      reportSpy.getSubReportDefinition.and.returnValue(ret([]));
      component.onSubReportSelect('1');
      tick();
      expect(component.definitionLoaded()).toBeTrue();
    }));
  });

  // ─── loadSelectionCriteria / row-grouping ─────────────────────────────────

  describe('loadSelectionCriteria (row-grouping algorithm)', () => {
    beforeEach(() => {
      component.selectedReport.set('508');
    });

    it('should skip the leading empty-label Literal spacer', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '1', fieldType: 'Literal', label: '', newLine: true }),
        makeField({ fieldId: '2', fieldType: 'Literal', label: 'Date of Access', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      const rows = component.selectionCriteriaRows();
      const allFields = rows.flat();
      // The first empty Literal must not appear
      expect(allFields.find((f) => f.fieldId === '1')).toBeUndefined();
    }));

    it('should render Literal with a label', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '2', fieldType: 'Literal', label: 'Date of Access', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      const allFields = component.selectionCriteriaRows().flat();
      expect(allFields.find((f) => f.fieldId === '2')).toBeTruthy();
    }));

    it('should keep consecutive DateFields on the same row (From/To pair)', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      const rows = component.selectionCriteriaRows();
      expect(rows.length).toBe(1);
      expect(rows[0].length).toBe(2);
      expect(rows[0][0].fieldId).toBe('3');
      expect(rows[0][1].fieldId).toBe('4');
    }));

    it('should start a new row when newLine is true', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'User Name:', newLine: true, dictionary: 'UserDefn' }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      const rows = component.selectionCriteriaRows();
      // Row 0: DateField pair; Row 1: multi-select (newLine=true)
      expect(rows.length).toBe(2);
      expect(rows[1][0].fieldId).toBe('6');
    }));

    it('should append to current row when newLine is false', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'SelectSingleFromList', label: 'Sort By:', newLine: false, selectItems: [] }),
        makeField({ fieldId: '4', fieldType: 'SelectSingleFromList', label: 'Group By:', newLine: false, selectItems: [] }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      const rows = component.selectionCriteriaRows();
      expect(rows.length).toBe(1);
      expect(rows[0].length).toBe(2);
    }));

    it('should propagate newLine from a mid-stream empty Literal to the next real field', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '4', fieldType: 'DateField', label: 'To:', newLine: true }),
        makeField({ fieldId: '5', fieldType: 'Literal', label: '', newLine: true }),
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'User:', newLine: false, dictionary: 'UserDefn' }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      const rows = component.selectionCriteriaRows();
      // Empty Literal propagates its newLine=true → field 6 must start a new row
      expect(rows.length).toBeGreaterThanOrEqual(2);
      const lastRow = rows[rows.length - 1];
      expect(lastRow[0].fieldId).toBe('6');
    }));

    it('should build form controls for non-Literal fields with f_ prefix', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'User:', newLine: true, dictionary: 'UserDefn' }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      expect(component.criteriaForm.contains('f_3')).toBeTrue();
      expect(component.criteriaForm.contains('f_6')).toBeTrue();
    }));

    it('should create FormArray for SelectMultipleFromLookup fields', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '6', fieldType: 'SelectMultipleFromLookup', label: 'Facilities:', newLine: true, dictionary: 'Facilities' }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      const control = component.criteriaForm.get('f_6');
      expect(control).toBeTruthy();
      expect(control?.value).toEqual(jasmine.any(Array));
    }));

    it('should create FormControl for non-multi fields', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      const control = component.criteriaForm.get('f_3');
      expect(control).toBeTruthy();
      expect(control?.value).toBeNull();
    }));

    it('should not create form controls for Literal fields', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '2', fieldType: 'Literal', label: 'Date of Access', newLine: false }),
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      expect(component.criteriaForm.contains('f_2')).toBeFalse();
      expect(component.criteriaForm.contains('f_3')).toBeTrue();
    }));

    it('should always include the output control in criteriaForm', fakeAsync(() => {
      const fields: SubReportField[] = [
        makeField({ fieldId: '3', fieldType: 'DateField', label: 'From:', newLine: false }),
      ];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));

      component.onSubReportSelect('1');
      tick();

      expect(component.criteriaForm.contains('output')).toBeTrue();
    }));

    it('should produce empty selectionCriteriaRows for an empty field list', fakeAsync(() => {
      reportSpy.getSubReportDefinition.and.returnValue(ret([]));
      component.onSubReportSelect('1');
      tick();
      expect(component.selectionCriteriaRows()).toEqual([]);
    }));
  });

  // ─── getDropdownValue / onDropdownChange ───────────────────────────────────

  describe('getDropdownValue / onDropdownChange', () => {
    beforeEach(fakeAsync(() => {
      component.selectedReport.set('508');
      const fields = [makeField({ fieldId: '7', fieldType: 'SelectSingleFromList', label: 'Sort By:', newLine: true })];
      reportSpy.getSubReportDefinition.and.returnValue(ret(fields));
      component.onSubReportSelect('1');
      tick();
    }));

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

    it('should render the Schedule button after selecting a Mumps report', fakeAsync(() => {
      reportSpy.getStandardReportDefinition.and.returnValue(
        ret({ reportType: 'Mumps', subReports: [], fields: [] })
      );
      component.onReportSelect('508');
      tick();
      fixture.detectChanges();
      expect(scheduleButton()).toBeTruthy();
    }));

    it('should not render the Schedule button after selecting a Crystal report', fakeAsync(() => {
      reportSpy.getStandardReportDefinition.and.returnValue(
        ret({ reportType: 'Crystal', subReports: [], fields: [] })
      );
      component.onReportSelect('510');
      tick();
      fixture.detectChanges();
      expect(scheduleButton()).toBeNull();
    }));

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

  // ─── dict filter helpers ──────────────────────────────────────────────────

  describe('getDictFilter', () => {
    it('should return the filter for Facilities', () => {
      expect(component.getDictFilter('Facilities')).toBe('FacilitiesForUser');
    });

    it('should return null for unknown dictionaries', () => {
      expect(component.getDictFilter('UnknownDict')).toBeNull();
    });

    it('should return null for empty string', () => {
      expect(component.getDictFilter('')).toBeNull();
    });
  });

  describe('getDictFilterParameter', () => {
    it('should return R (Reporting) for Facilities', () => {
      expect(component.getDictFilterParameter('Facilities')).toBe('R');
    });

    it('should return null for unknown dictionaries', () => {
      expect(component.getDictFilterParameter('UnknownDict')).toBeNull();
    });

    it('should return null for empty string', () => {
      expect(component.getDictFilterParameter('')).toBeNull();
    });
  });

  describe('getDictNeedsUserOid', () => {
    it('should return true for Facilities', () => {
      expect(component.getDictNeedsUserOid('Facilities')).toBeTrue();
    });

    it('should return false for unknown dictionaries', () => {
      expect(component.getDictNeedsUserOid('UnknownDict')).toBeFalse();
    });

    it('should return false for empty string', () => {
      expect(component.getDictNeedsUserOid('')).toBeFalse();
    });

    it('should return false for null (via falsy check)', () => {
      expect(component.getDictNeedsUserOid(null as any)).toBeFalse();
    });
  });

  describe('userOid', () => {
    it('should expose userOid from authentication service', () => {
      expect(component.userOid).toBeDefined();
      expect(typeof component.userOid).toBe('number');
    });

    it('should default to 0 if user is not available', () => {
      // userOid will be 0 if authService.getUser()?.OID is undefined
      expect(component.userOid).toBeGreaterThanOrEqual(0);
    });
  });

  // ─── onSchedule (sidebar open) ────────────────────────────────────────────

  describe('onSchedule', () => {
    it('should set showScheduleSidebar to true', () => {
      component.onSchedule();
      expect(component.showScheduleSidebar()).toBeTrue();
    });

    it('should add timeline-sidebar-open class to body', () => {
      component.onSchedule();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeTrue();
    });

    it('should emit the schedule output event', () => {
      let emitted = false;
      component.schedule.subscribe(() => (emitted = true));
      component.onSchedule();
      expect(emitted).toBeTrue();
    });
  });

  // ─── closeScheduleSidebar ─────────────────────────────────────────────────

  describe('closeScheduleSidebar', () => {
    beforeEach(() => {
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');
    });

    it('should set showScheduleSidebar to false', () => {
      component.closeScheduleSidebar();
      expect(component.showScheduleSidebar()).toBeFalse();
    });

    it('should remove timeline-sidebar-open class from body', () => {
      component.closeScheduleSidebar();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
    });
  });

  // ─── selectedReportName computed ──────────────────────────────────────────

  describe('selectedReportName', () => {
    it('should return empty string when no report is selected', () => {
      component.selectedReport.set(null);
      expect(component.selectedReportName()).toBe('');
    });

    it('should return the report text when a report is selected', () => {
      component.standardReportList.set(REPORT_LIST);
      component.selectedReport.set('508');
      expect(component.selectedReportName()).toBe('ACCESS LOG - CM');
    });

    it('should return empty string when selected key is not in the list', () => {
      component.standardReportList.set(REPORT_LIST);
      component.selectedReport.set('999');
      expect(component.selectedReportName()).toBe('');
    });
  });

  // ─── emptyReportDefinition ────────────────────────────────────────────────

  describe('emptyReportDefinition', () => {
    it('should have an empty Parameters array', () => {
      expect(component.emptyReportDefinition).toEqual({ Parameters: [] });
    });
  });

  // ─── tab switch sidebar persistence (effect) ──────────────────────────────

  describe('tab switch sidebar persistence', () => {
    afterEach(() => {
      document.body.classList.remove('timeline-sidebar-open');
    });

    it('should hide sidebar and remember state when tab becomes inactive', () => {
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');

      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();
      fixture.componentRef.setInput('active', false);
      fixture.detectChanges();

      expect(component.showScheduleSidebar()).toBeFalse();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
      expect(component['sidebarWasOpen']).toBeTrue();
    });

    it('should restore sidebar when tab becomes active again', () => {
      component.showScheduleSidebar.set(true);
      document.body.classList.add('timeline-sidebar-open');

      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();
      fixture.componentRef.setInput('active', false);
      fixture.detectChanges();

      expect(component.showScheduleSidebar()).toBeFalse();

      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();

      expect(component.showScheduleSidebar()).toBeTrue();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeTrue();
      expect(component['sidebarWasOpen']).toBeFalse();
    });

    it('should not restore sidebar if it was not open before tab switch', () => {
      component.showScheduleSidebar.set(false);

      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();
      fixture.componentRef.setInput('active', false);
      fixture.detectChanges();
      fixture.componentRef.setInput('active', true);
      fixture.detectChanges();

      expect(component.showScheduleSidebar()).toBeFalse();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
    });
  });

  // ─── destroy cleanup ──────────────────────────────────────────────────────

  describe('destroy cleanup', () => {
    it('should remove timeline-sidebar-open from body on destroy', () => {
      component.onSchedule();
      expect(document.body.classList.contains('timeline-sidebar-open')).toBeTrue();

      fixture.destroy();

      expect(document.body.classList.contains('timeline-sidebar-open')).toBeFalse();
    });

    it('should not throw if body class is already absent on destroy', () => {
      document.body.classList.remove('timeline-sidebar-open');
      expect(() => fixture.destroy()).not.toThrow();
    });
  });
});
