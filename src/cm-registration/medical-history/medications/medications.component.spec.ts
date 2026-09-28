import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MedicalHistoryMedicationsComponent } from './medications.component';

describe('MedicalHistoryMedicationsComponent', () => {
  let component: MedicalHistoryMedicationsComponent;
  let fixture: ComponentFixture<MedicalHistoryMedicationsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MedicalHistoryMedicationsComponent, CommonModule, CmCoreModule, GridComponent],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(MedicalHistoryMedicationsComponent);
    component = fixture.componentInstance;
    // theForm is bound to the Medications FormArray - one row FormGroup per persisted row
    component.theForm = new FormArray([
      new FormGroup({
        FieldID: new FormControl(0),
        Medications: new FormControl(''),
        Dose: new FormControl(''),
        Frequency: new FormControl(''),
        Route: new FormControl(''),
        DateOfMedStart: new FormControl(''),
        DateOfMedStop: new FormControl(''),
        OrderingPhysician: new FormControl(''),
      }),
    ]) as unknown as FormGroup;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    // tableData drives the collapsed row - seven columns per the legacy grdMedications grid
    it('should initialize tableData with 7 columns', () => {
      expect(component.tableData.length).toBe(7);
      expect(component.tableData[0].formControl).toBe('Medications');
      expect(component.tableData[1].formControl).toBe('Dose');
      expect(component.tableData[2].formControl).toBe('Frequency');
      expect(component.tableData[3].formControl).toBe('Route');
      expect(component.tableData[4].formControl).toBe('DateOfMedStart');
      expect(component.tableData[5].formControl).toBe('DateOfMedStop');
      expect(component.tableData[6].formControl).toBe('OrderingPhysician');
    });

    // tableParam.id must equal both the FormArray name and the host's row-factory method name
    it('should initialize tableParam with id Medications', () => {
      expect(component.tableParam.id).toBe('Medications');
      expect(component.tableParam.dataKey).toBe('value.FieldID');
      expect(component.tableParam.emptyGridMessage).toBe('No medications have been added.');
    });

    // physicianSearchIndex mirrors legacy's `SearchIndices = CodeOtherNosName` on the Physician column
    it('should default physicianSearchIndex to CodeOtherNosName', () => {
      expect(component.physicianSearchIndex).toBe('CodeOtherNosName' as any);
    });

    // isInquiry has no default value assigned on the class
    it('should have isInquiry undefined by default', () => {
      expect(component.isInquiry).toBeUndefined();
    });
  });

  describe('INPUT / OUTPUT BINDINGS', () => {
    // medicationDict @Input carries the Formulary_47 dictionary the host resolves
    it('should accept medicationDict input', () => {
      const dict = { DictNum: 47 } as any;
      component.medicationDict = dict;
      expect(component.medicationDict).toBe(dict);
    });

    // frequencyDict @Input carries the MedicationFrequency_49 dictionary the host resolves
    it('should accept frequencyDict input', () => {
      const dict = { DictNum: 49 } as any;
      component.frequencyDict = dict;
      expect(component.frequencyDict).toBe(dict);
    });

    // routeDict @Input carries the mode-based Route vocabulary resolved by the host (CF-015)
    it('should accept routeDict input', () => {
      const dict = { DictNum: 509 } as any;
      component.routeDict = dict;
      expect(component.routeDict).toBe(dict);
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

  describe('revalidateDatePair', () => {
    // editing one end of the Start/End date pair must re-run the other's validator, so a now-valid
    // pair clears the sibling's error without the user touching that field directly
    it('should re-run validity on both date controls', () => {
      const grid = new FormGroup({
        DateOfMedStart: new FormControl('1/1/2025'),
        DateOfMedStop: new FormControl('1/2/2025'),
      });
      const startSpy = spyOn(grid.get('DateOfMedStart'), 'updateValueAndValidity').and.callThrough();
      const stopSpy = spyOn(grid.get('DateOfMedStop'), 'updateValueAndValidity').and.callThrough();

      component.revalidateDatePair(grid);

      expect(startSpy).toHaveBeenCalledWith({ emitEvent: false });
      expect(stopSpy).toHaveBeenCalledWith({ emitEvent: false });
    });

    // an invalid sibling is marked touched so its inline error (gated on invalid && touched) becomes
    // visible even if the user never directly interacted with that control
    it('should mark an invalid control as touched', () => {
      const alwaysInvalid = () => ({ notBeforeOtherDate: true });
      const grid = new FormGroup({
        DateOfMedStart: new FormControl('1/5/2025'),
        DateOfMedStop: new FormControl('1/1/2025', alwaysInvalid),
      });

      component.revalidateDatePair(grid);

      expect(grid.get('DateOfMedStop').touched).toBeTrue();
    });

    // a valid control is left untouched - marking it would prematurely redden a field the user hasn't
    // reached, per the class comment on revalidateDatePair
    it('should not mark a valid control as touched', () => {
      const grid = new FormGroup({
        DateOfMedStart: new FormControl('1/1/2025'),
        DateOfMedStop: new FormControl('1/2/2025'),
      });

      component.revalidateDatePair(grid);

      expect(grid.get('DateOfMedStart').touched).toBeFalse();
      expect(grid.get('DateOfMedStop').touched).toBeFalse();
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
