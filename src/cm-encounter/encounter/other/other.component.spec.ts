import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { CMEncounterOtherComponent } from './other.component';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder, UntypedFormGroup, UntypedFormArray, Validators } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { EncounterModel } from '../../classes/encounter-model';
import { PatientService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { of } from 'rxjs';

describe('CMEncounterOtherComponent', () => {
  let component: CMEncounterOtherComponent;
  let fixture: ComponentFixture<CMEncounterOtherComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  const mockModalService = {
    show: jasmine.createSpy('show').and.returnValue({ content: {} }),
    onHide: of({}),
    onHidden: of({}),
  };

  const mockPatientService = {
    getPatient: jasmine.createSpy('getPatient').and.returnValue({
      Info: { PatientOID: 123 },
    }),
  };

  const mockUIControlComponentService = {
    addUIControlNameToList: jasmine.createSpy('addUIControlNameToList'),
    clearUIControlList: jasmine.createSpy('clearUIControlList'),
    onUIControlValueChange: jasmine.createSpy('onUIControlValueChange'),
  };

  const emptyDictEntry = { OID: 0, Code: '', Name: '' };

  function buildForm(): UntypedFormGroup {
    return formBuilder.group({
      OID: ['', Validators.required],
      PatientOID: ['', Validators.required],
      EncounterOID: ['', Validators.required],
      Facility: ['', [Validators.required, customValidators.dictionaryRequiredValidator()]],
      EncounterTypeCurrent: ['', Validators.required],
      AdmittingSource: emptyDictEntry,
      ReferralSource: emptyDictEntry,
      MedicalGroup: emptyDictEntry,
      AdmittingSpecialty: emptyDictEntry,
      Location: emptyDictEntry,
      PrincipalPayer: emptyDictEntry,
      SecondaryPayer: emptyDictEntry,
      Room: ['', customValidators.noInvalidCacheCharacters()],
      AccommodationType: emptyDictEntry,
      Complaints: formBuilder.array([
        formBuilder.group({
          Complaint: ['', customValidators.noInvalidCacheCharacters()],
        }),
      ]),
      EncounterComments: ['', customValidators.noInvalidCacheCharacters()],
    });
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [CMEncounterOtherComponent],
      imports: [FormsModule, ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
      ],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(CMEncounterOtherComponent);
    component = fixture.componentInstance;
    component.theModel = new EncounterModel();
    component.theForm = buildForm();
  });

  describe('INITIAL STATE', () => {
    it('should create the component with correct default values', () => {
      expect(component).toBeTruthy();
      expect(component.complaintError).toBe('');
      expect(component.payermodal).toBeUndefined();
      expect(component.onKeyPress).toBe(Utilities.onKeyPress);
    });

    it('should have complaintTemplate with Complaint key and validator function', () => {
      expect(component.complaintTemplate).toBeDefined();
      expect(component.complaintTemplate.Complaint).toBeDefined();
      expect(component.complaintTemplate.Complaint[0]).toBe('');
      expect(typeof component.complaintTemplate.Complaint[1]).toBe('function');
    });
  });

  describe('INPUT / OUTPUT BINDINGS', () => {
    it('should accept theForm, theModel, isInquiry and submittedInvalid inputs', () => {
      const newForm = formBuilder.group({ test: [''] });
      component.theForm = newForm;
      expect(component.theForm).toBe(newForm);

      const model = new EncounterModel();
      component.theModel = model;
      expect(component.theModel).toBe(model);

      component.isInquiry = true;
      expect(component.isInquiry).toBeTrue();

      component.submittedInvalid = true;
      expect(component.submittedInvalid).toBeTrue();
    });
  });

  describe('ngOnInit', () => {
    it('should be callable without error', () => {
      expect(() => component.ngOnInit()).not.toThrow();
    });
  });

  describe('getComplaintError', () => {
    it('should return true and set complaintError when FormArray itself has the error', () => {
      const fa = component.theForm.get('Complaints') as UntypedFormArray;
      fa.setErrors({ invalidCacheCharacters: '^ ~' });

      expect(component.getComplaintError('invalidCacheCharacters')).toBeTrue();
      expect(component.complaintError).toBe('^ ~');
    });

    it('should return true when a control in the array has the error', () => {
      const fa = component.theForm.get('Complaints') as UntypedFormArray;
      fa.setErrors(null);
      fa.controls[0].setErrors({ invalidCacheCharacters: '~' });

      expect(component.getComplaintError('invalidCacheCharacters')).toBeTrue();
    });

    it('should return true when inner Complaint field has errors', () => {
      const fa = component.theForm.get('Complaints') as UntypedFormArray;
      fa.setErrors(null);
      fa.controls[0].setErrors(null);
      const fg = fa.controls[0] as UntypedFormGroup;
      fg.controls['Complaint'].setErrors({ invalidCacheCharacters: '^' });

      expect(component.getComplaintError('invalidCacheCharacters')).toBeTrue();
    });

    it('should return false and have falsy complaintError when no errors exist', () => {
      const fa = component.theForm.get('Complaints') as UntypedFormArray;
      fa.setErrors(null);
      fa.controls[0].setErrors(null);
      (fa.controls[0] as UntypedFormGroup).controls['Complaint'].setErrors(null);

      expect(component.getComplaintError('invalidCacheCharacters')).toBeFalse();
      expect(component.complaintError).toBeFalsy();
    });

    describe('with multiple controls in the array', () => {
      beforeEach(() => {
        const fa = component.theForm.get('Complaints') as UntypedFormArray;
        fa.push(
          formBuilder.group({
            Complaint: ['', customValidators.noInvalidCacheCharacters()],
          })
        );
      });

      it('should return false when no control has error across all controls', () => {
        const fa = component.theForm.get('Complaints') as UntypedFormArray;
        fa.setErrors(null);
        fa.controls.forEach((ctrl) => {
          ctrl.setErrors(null);
          (ctrl as UntypedFormGroup).controls['Complaint'].setErrors(null);
        });

        expect(component.getComplaintError('invalidCacheCharacters')).toBeFalse();
      });

      it('should return true when second control has error on Complaint field or control itself', () => {
        const fa = component.theForm.get('Complaints') as UntypedFormArray;
        fa.setErrors(null);
        fa.controls[0].setErrors(null);
        (fa.controls[0] as UntypedFormGroup).controls['Complaint'].setErrors(null);
        fa.controls[1].setErrors(null);
        (fa.controls[1] as UntypedFormGroup).controls['Complaint'].setErrors({
          invalidCacheCharacters: '~ ^',
        });

        expect(component.getComplaintError('invalidCacheCharacters')).toBeTrue();

        // Reset and test control-level error on second control
        (fa.controls[1] as UntypedFormGroup).controls['Complaint'].setErrors(null);
        fa.controls[1].setErrors({ invalidCacheCharacters: '^' });

        expect(component.getComplaintError('invalidCacheCharacters')).toBeTrue();
      });
    });

    it('should handle different error names correctly', () => {
      const fa = component.theForm.get('Complaints') as UntypedFormArray;
      fa.setErrors(null);
      fa.controls[0].setErrors(null);
      (fa.controls[0] as UntypedFormGroup).controls['Complaint'].setErrors(null);
      expect(component.getComplaintError('required')).toBeFalse();

      fa.setErrors({ required: true });
      expect(component.getComplaintError('required')).toBeTrue();
      expect(component.complaintError).toBeTrue();
    });

    it('should return false when array has no controls and no error', () => {
      const fa = component.theForm.get('Complaints') as UntypedFormArray;
      while (fa.length > 0) {
        fa.removeAt(0);
      }
      fa.setErrors(null);

      expect(component.getComplaintError('invalidCacheCharacters')).toBeFalse();
    });
  });

  describe('INHERITED METHODS (from MidasTabComponent)', () => {
    it('should delegate onUIControlValueChange to uiControlComponentService', () => {
      component.onUIControlValueChange('Complaints', 'testValue');
      expect(mockUIControlComponentService.onUIControlValueChange).toHaveBeenCalledWith('Complaints', 'testValue');
    });

    it('should have hasValue defined as a function', () => {
      expect(typeof component.hasValue).toBe('function');
    });

    it('should return correct isInvalid state based on field validity', () => {
      component.submittedInvalid = true;
      expect(component.isInvalid('OID')).toBeTrue();

      component.theForm.get('OID').setValue('123');
      expect(component.isInvalid('OID')).toBeFalse();
    });

    it('should return correct isGridInvalid state', () => {
      const fa = component.theForm.get('Complaints') as UntypedFormArray;
      fa.setErrors({ required: true });
      expect(component.isGridInvalid('Complaints')).toBeTrue();

      fa.setErrors(null);
      (fa.controls[0] as UntypedFormGroup).controls['Complaint'].setErrors(null);
      fa.controls[0].setErrors(null);
      expect(component.isGridInvalid('Complaints')).toBeFalsy();
    });

    it('should return correct getGridRowCount and reflect added items', () => {
      expect(component.getGridRowCount('Complaints')).toBe(1);

      const fa = component.theForm.get('Complaints') as UntypedFormArray;
      fa.push(formBuilder.group({ Complaint: [''] }));
      expect(component.getGridRowCount('Complaints')).toBe(2);
    });

    it('should set/get current row for named grids and default to 0 for unknown grids', () => {
      component.setCurrentRow(3, 'TestGrid');
      expect(component.getCurrentRow('TestGrid')).toBe(3);
      expect(component.getCurrentRow('UnknownGrid')).toBe(0);
    });

    it('should set and get currentRow using default grid name', () => {
      component.currentRow = 5;
      expect(component.currentRow).toBe(5);
    });

    it('should handle onDateChange with and without control', () => {
      const control = component.theForm.get('OID');
      spyOn(control, 'updateValueAndValidity');
      component.onDateChange(control);
      expect(control.updateValueAndValidity).toHaveBeenCalled();

      expect(() => component.onDateChange()).not.toThrow();
    });

    it('should return correct isClipboardEmpty state', () => {
      expect(component.isClipboardEmpty('SomeItem')).toBeTrue();

      component.clipboard['SomeItem'] = { value: 'test' };
      expect(component.isClipboardEmpty('SomeItem')).toBeFalse();
    });

    it('should return controls for valid field and undefined for missing field or null form', () => {
      const controls = component.getControls(component.theForm, 'Complaints');
      expect(controls).toBeDefined();
      expect(controls.length).toBe(1);

      expect(component.getControls(component.theForm, 'NonExistent')).toBeUndefined();
      expect(component.getControls(null, 'Complaints')).toBeUndefined();
    });
  });
});
