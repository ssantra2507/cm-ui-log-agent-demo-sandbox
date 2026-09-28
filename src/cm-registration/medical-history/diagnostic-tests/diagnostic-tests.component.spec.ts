import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MedicalHistoryDiagnosticTestsComponent } from './diagnostic-tests.component';

describe('MedicalHistoryDiagnosticTestsComponent', () => {
  let component: MedicalHistoryDiagnosticTestsComponent;
  let fixture: ComponentFixture<MedicalHistoryDiagnosticTestsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MedicalHistoryDiagnosticTestsComponent, CommonModule, CmCoreModule, GridComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MedicalHistoryDiagnosticTestsComponent);
    component = fixture.componentInstance;
    // theForm is bound to the DiagnosticTests FormArray - one row FormGroup per persisted row
    component.theForm = new FormArray([
      new FormGroup({
        FieldID: new FormControl(0),
        DiagnosticTest: new FormControl(''),
        DateOfTest: new FormControl(''),
        TestResult: new FormControl(''),
      }),
    ]) as unknown as FormGroup;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // tableData drives the collapsed row - three columns per the legacy grdTests grid
    it('should initialize tableData with 3 columns', () => {
      expect(component.tableData.length).toBe(3);
      expect(component.tableData[0].formControl).toBe('DiagnosticTest');
      expect(component.tableData[1].formControl).toBe('DateOfTest');
      expect(component.tableData[2].formControl).toBe('TestResult');
    });

    // tableParam.id must equal both the FormArray name and the host's row-factory method name
    it('should initialize tableParam with id DiagnosticTests', () => {
      expect(component.tableParam.id).toBe('DiagnosticTests');
      expect(component.tableParam.dataKey).toBe('value.FieldID');
      expect(component.tableParam.emptyGridMessage).toBe('No diagnostic tests have been added.');
    });

    // isInquiry has no default value assigned on the class
    it('should have isInquiry undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });
  });

  describe('INPUT / OUTPUT BINDINGS', () => {
    // diagnosticTestDict @Input carries the DiagnosticTest_511 dictionary the host resolves
    it('should accept diagnosticTestDict input', () => {
      const dict = { DictNum: 511 } as any;
      component.diagnosticTestDict = dict;
      expect(component.diagnosticTestDict).toBe(dict);
    });

    // expandedRowIndexChange is emitted so the host can persist row-expansion state for pill restore
    it('should emit expandedRowIndexChange via setExpandedRowFromStore', () => {
      const emitSpy = spyOn(component.expandedRowIndexChange, 'emit');
      component.setExpandedRowFromStore({ ID: 1, Status: true });
      expect(emitSpy).toHaveBeenCalledWith({ ID: 1, Status: true });
    });

    // blockedRowErrors @Output surfaces the CF-021 blocked-row explanation
    it('should have blockedRowErrors output emitter', () => {
      const spy = jasmine.createSpy('blockedRowErrors');
      component.blockedRowErrors.subscribe(spy);
      component.blockedRowErrors.emit('row invalid');
      expect(spy).toHaveBeenCalledWith('row invalid');
    });
  });

  describe('validationError', () => {
    // validationError delegates to the shared Utilities helper for the error message
    it('should delegate to Utilities.validationError', () => {
      spyOn(Utilities, 'validationError').and.returnValue('Field is required');
      const control = new FormControl('');
      const result = component.validationError(control);
      expect(Utilities.validationError).toHaveBeenCalledWith(control);
      expect(result).toBe('Field is required');
    });

    // false result means the control is valid - no message to surface
    it('should return false when field is valid', () => {
      spyOn(Utilities, 'validationError').and.returnValue(false);
      const control = new FormControl('valid');
      const result = component.validationError(control);
      expect(result).toBe(false);
    });
  });

  describe('ngOnChanges', () => {
    // PMHI inquiry mode disables the whole FormArray - matches certifications-tab / entries convention
    it('should disable theForm when isInquiry is true', () => {
      component.isInquiry = true;
      component.ngOnChanges();
      expect(component.theForm.disabled).toBeTrue();
    });

    // PMHE entry mode keeps the FormArray enabled
    it('should enable theForm when isInquiry is false', () => {
      component.theForm.disable();
      component.isInquiry = false;
      component.ngOnChanges();
      expect(component.theForm.enabled).toBeTrue();
    });

    // guards against a not-yet-bound theForm (e.g. before the host assigns the FormArray)
    it('should not throw when theForm is undefined', () => {
      component.theForm = undefined;
      component.isInquiry = true;
      expect(() => component.ngOnChanges()).not.toThrow();
    });
  });
});
