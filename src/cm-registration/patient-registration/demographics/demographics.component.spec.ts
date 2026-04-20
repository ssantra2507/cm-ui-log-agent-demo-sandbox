import { NO_ERRORS_SCHEMA, SimpleChange, SimpleChanges } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick, waitForAsync } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormControl, UntypedFormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MidasFunctions } from 'projects/cm-midas-api';
import { RegistrationService } from 'src/cm-services/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { RGDemographicsComponent } from './demographics.component';

describe('RGDemographicsComponent', () => {
  let component: RGDemographicsComponent;
  let fixture: ComponentFixture<RGDemographicsComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  const customValidators = new CMValidators();

  const mockModalService = {
    show: jasmine.createSpy('show'),
  };

  const mockRegistrationService = {};

  const mockUIControlComponentService = {
    controlName: null,
    emitControlName: jasmine.createSpy('emitControlName'),
    clearUIControlList: jasmine.createSpy('clearUIControlList'),
  };

  const mockUtilities = {
    calculateAge: jasmine.createSpy('calculateAge').and.returnValue('25'),
  };

  /** Helper: build a PatientIDNumbers FormGroup row */
  function buildPatientIdRow(typeOID = 0, typeCode = '', typeName = '', idNumber = '', facilityOID = 0, facilityCode = '', facilityName = ''): UntypedFormGroup {
    return formBuilder.group({
      PatientIDType: [{ OID: typeOID, Code: typeCode, Name: typeName }],
      PatientIDNumber: [idNumber, [customValidators.conditionallyRequired(), customValidators.noInvalidCacheCharacters()]],
      Facility: [{ OID: facilityOID, Code: facilityCode, Name: facilityName }],
    });
  }

  /** Helper: set up theForm with PatientIDNumbers rows */
  function setupFormWithPatientIdRows(rows: UntypedFormGroup[]) {
    const fa = component.theForm.get('PatientIDNumbers') as UntypedFormArray;
    while (fa.length) { fa.removeAt(0); }
    rows.forEach(r => fa.push(r));
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [RGDemographicsComponent],
      imports: [ReactiveFormsModule, FormsModule],
      teardown: { destroyAfterEach: false },
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: BsModalService, useValue: mockModalService },
        { provide: Utilities, useValue: mockUtilities },
        { provide: RegistrationService, useValue: mockRegistrationService },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
      ],
    })
    .overrideTemplate(RGDemographicsComponent, '')
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(RGDemographicsComponent);
    component = fixture.componentInstance;
    component.theModel = {} as any;
    component.theForm = formBuilder.group({
      Name: ['', Validators.required],
      UNVID: ['', Validators.required],
      PatientIDNumbers: new UntypedFormArray([]),
      DOB: ['', [Validators.required, customValidators.noFutureDateValidator(), customValidators.dateSyntaxValidator()]],
      Age: '',
      Sex: ['', Validators.required],
      DateOfDeath: ['', [customValidators.noFutureDateValidator(), customValidators.dateSyntaxValidator(), customValidators.notBeforeOtherDateValidator('DOB')]],
      Hispanic: '',
      MaritalStatus: '',
      Language: '',
      Citizenship: '',
      Religion: '',
      Races: new UntypedFormArray([]),
      Physicians: new UntypedFormArray([]),
      AdvanceDirective: new UntypedFormArray([]),
      Address1: '', Address2: '', City: '', HomeCounty: '', State: '', ZIP: '', HomeCountry: '',
      HomePhoneNumber: '', HomeEmail: '',
      WorkAddress1: '', WorkAddress2: '', WorkCity: '', WorkCounty: '', WorkState: '', WorkZIP: '',
      WorkCountry: '', WorkPhoneNumber: '', WorkEmail: '',
      Organization: '', Occupation: '', VocationalEffort: '',
      Contacts: new UntypedFormArray([]),
      Payer: new UntypedFormArray([]),
      Facility: '',
    });
    component.hasFacility = [];
    component.patientIdValidation = [];

    // Add default empty patient ID rows
    const fa = component.theForm.get('PatientIDNumbers') as UntypedFormArray;
    for (let i = 0; i < 3; i++) {
      fa.push(buildPatientIdRow());
    }
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have correct default values for @Input and @Output bindings and properties', () => {
      expect(component.hasUNVID).toBeTrue();
      expect(component.hasFacility).toEqual([]);
      expect(component.isDemographicsTabBtnClicked).toBeUndefined();
      expect(component.viewMoreLessDemographicsBtnClicked).toBeDefined();
      expect(component.patientIdErrorMessage).toBe('');
      expect(component.birthDateError).toBe('');
      expect(component.dateOfDeathError).toBe('');
      expect(component.UNVIDError).toBe('');
      expect(component.nameError).toBe('');
      expect(component.intialNumofRows).toBe(3);
      expect(component.emptyDictEntry).toEqual({ OID: 0, Code: '', Name: '' });
    });
  });

  describe('ngOnChanges', () => {
    it('should not call nameValidationError when submittedInvalid is not in changes', () => {
      const spy = spyOn(component, 'nameValidationError');
      component.ngOnChanges({} as SimpleChanges);
      expect(spy).not.toHaveBeenCalled();
    });

    it('should call nameValidationError and errorCheck when submittedInvalid changes', () => {
      const nameSpy = spyOn(component, 'nameValidationError');
      const errorCheckSpy = spyOn(component, 'errorCheck');
      const changes: SimpleChanges = {
        submittedInvalid: new SimpleChange(false, true, false),
      };
      component.ngOnChanges(changes);
      expect(nameSpy).toHaveBeenCalled();
      expect(errorCheckSpy).toHaveBeenCalled();
    });
  });

  describe('setPatientIDReadOnly', () => {
    it('should return true when PatientIDType is SSN, PatientIDNumber is <Blocked>', () => {
      const item = formBuilder.group({
        PatientIDType: [{ Code: 'SSN' }],
        PatientIDNumber: ['<Blocked>'],
      });
      expect(component.setPatientIDReadOnly(item)).toBeTrue();
    });

    it('should return true when functionCode is REGI', () => {
      component.functionCode = MidasFunctions.REGI;
      const item = formBuilder.group({
        PatientIDType: [{ Code: 'MRN' }],
        PatientIDNumber: ['12345'],
      });
      expect(component.setPatientIDReadOnly(item)).toBeTrue();
    });

    it('should return false when not SSN/Blocked and not REGI', () => {
      component.functionCode = 'PTRS' as any;
      const item = formBuilder.group({
        PatientIDType: [{ Code: 'MRN' }],
        PatientIDNumber: ['12345'],
      });
      expect(component.setPatientIDReadOnly(item)).toBeFalse();
    });

    it('should return false when item has no PatientIDType value', () => {
      const item = formBuilder.group({
        PatientIDType: [null],
        PatientIDNumber: [''],
      });
      expect(component.setPatientIDReadOnly(item)).toBeFalse();
    });
  });

  describe('errorCheck', () => {
    let row: UntypedFormGroup;

    beforeEach(() => {
      row = (component.theForm.get('PatientIDNumbers') as UntypedFormArray).at(0) as UntypedFormGroup;
    });

    it('should disable Facility by default and set patientIdNumberGrid', () => {
      component.errorCheck(row, component.patientIdTemplate);
      expect(row.get('Facility').disabled).toBeTrue();
      expect(component.patientIdNumberGrid).toBe(3);
    });

    it('should add ssnValidator when PatientIDType is SSN', () => {
      row.get('PatientIDType').setValue({ OID: 1, Code: 'SSN', Name: 'SSN' });
      component.errorCheck(row, component.patientIdTemplate);
      // SSN validator is added — verify by setting invalid SSN and checking for error
      row.get('PatientIDNumber').setValue('invalid');
      row.get('PatientIDNumber').updateValueAndValidity();
      expect(row.get('PatientIDNumber').hasError('invalidSSN')).toBeTrue();
    });

    it('should not add ssnValidator when PatientIDType is not SSN', () => {
      row.get('PatientIDType').setValue({ OID: 2, Code: 'MRN', Name: 'MRN' });
      component.errorCheck(row, component.patientIdTemplate);
      row.get('PatientIDNumber').setValue('invalid');
      row.get('PatientIDNumber').updateValueAndValidity();
      expect(row.get('PatientIDNumber').hasError('invalidSSN')).toBeFalse();
    });

    it('should enable Facility when hasFacility has matching OID with YN true', () => {
      component.hasFacility = [{ OID: 5, YN: true } as any];
      row.get('PatientIDType').setValue({ OID: 5, Code: 'MRN', Name: 'MRN' });
      component.errorCheck(row, component.patientIdTemplate);
      expect(row.get('Facility').enabled).toBeTrue();
    });

    it('should not enable Facility when hasFacility has matching OID but YN is false', () => {
      component.hasFacility = [{ OID: 5, YN: false } as any];
      row.get('PatientIDType').setValue({ OID: 5, Code: 'MRN', Name: 'MRN' });
      component.errorCheck(row, component.patientIdTemplate);
      expect(row.get('Facility').disabled).toBeTrue();
    });

    it('should clear Facility value when Facility is disabled and not empty', () => {
      row.get('Facility').setValue({ OID: 1, Code: 'MGH', Name: 'Midas General' });
      row.get('PatientIDType').setValue({ OID: 0, Code: '', Name: '' });
      component.errorCheck(row, component.patientIdTemplate);
      expect(row.get('Facility').value).toEqual(component.emptyDictEntry);
    });

    it('should emit viewMoreLessDemographicsBtnClicked when isDemographicsTabBtnClicked and grid equals initial rows', () => {
      component.isDemographicsTabBtnClicked = true;
      const emitSpy = spyOn(component.viewMoreLessDemographicsBtnClicked, 'emit');
      component.errorCheck(row, component.patientIdTemplate);
      expect(component.isDemographicsTabBtnClicked).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);
    });

    it('should set patientIdErrorMessage for conditionallyRequired PatientIDType error', () => {
      component.submittedInvalid = true;
      const typeCtrl = row.get('PatientIDType');
      spyOn(typeCtrl, 'hasError').and.callFake((err: string) => err === 'conditionallyRequired');
      component.errorCheck(row, component.patientIdTemplate);
      expect(component.patientIdErrorMessage).toBe('Patient ID Type is required when the row has data.');
    });

    it('should set patientIdErrorMessage for conditionallyRequired PatientIDNumber error', () => {
      component.submittedInvalid = true;
      row.get('PatientIDType').setValue({ OID: 1, Code: 'MRN', Name: 'MRN' });
      const numCtrl = row.get('PatientIDNumber');
      spyOn(numCtrl, 'hasError').and.callFake((err: string) => err === 'conditionallyRequired');
      component.errorCheck(row, component.patientIdTemplate);
      expect(component.patientIdErrorMessage).toBe('Patient ID Number is required when the row has data.');
    });

    it('should set patientIdErrorMessage for invalidCacheCharacters error', () => {
      const numCtrl = row.get('PatientIDNumber');
      numCtrl.setErrors({ invalidCacheCharacters: '<>' });
      spyOn(numCtrl, 'hasError').and.callFake((err: string) => err === 'invalidCacheCharacters');
      spyOn(numCtrl, 'setValidators');
      spyOn(component as any, 'updateFormValidity');
      component.errorCheck(row, component.patientIdTemplate);
      expect(component.patientIdErrorMessage).toBe('Cannot contain  <>');
    });

    it('should set patientIdErrorMessage for invalidSSN error', () => {
      component.submittedInvalid = true;
      const numCtrl = row.get('PatientIDNumber');
      spyOn(numCtrl, 'hasError').and.callFake((err: string) => err === 'invalidSSN');
      component.errorCheck(row, component.patientIdTemplate);
      expect(component.patientIdErrorMessage).toBe('SSN must be valid. Please use the 123-45-6789 format.');
    });

    it('should set patientIdErrorMessage for duplicate PatientIDType error', () => {
      const typeCtrl = row.get('PatientIDType');
      spyOn(typeCtrl, 'hasError').and.callFake((err: string) => err === 'duplicate');
      component.errorCheck(row, component.patientIdTemplate);
      expect(component.patientIdErrorMessage).toBe('Each Type can only be associated with one Facility.');
    });

    it('should set patientIdErrorMessage for conditionallyRequired Facility error', () => {
      component.submittedInvalid = true;
      component.hasFacility = [{ OID: 1, YN: true } as any];
      row.get('PatientIDType').setValue({ OID: 1, Code: 'MRN', Name: 'MRN' });
      row.get('PatientIDNumber').setValue('12345');
      const facCtrl = row.get('Facility');
      spyOn(facCtrl, 'hasError').and.callFake((err: string) => err === 'conditionallyRequired');
      component.errorCheck(row, component.patientIdTemplate);
      expect(component.patientIdErrorMessage).toBe('Facility is required for certain ID Types.');
    });

    it('should set empty patientIdErrorMessage when no errors', () => {
      component.errorCheck(row, component.patientIdTemplate);
      expect(component.patientIdErrorMessage).toBe('');
    });
  });

  describe('dateOfDeathValidationError', () => {
    it('should set error for dateSyntax and return true', () => {
      component.theForm.get('DateOfDeath').setErrors({ dateSyntax: true });
      expect(component.dateOfDeathValidationError()).toBeTrue();
      expect(component.dateOfDeathError).toBe('Invalid Date of Death.');
    });

    it('should set error for dateBeforeEvent and return true', () => {
      component.theForm.get('DateOfDeath').setErrors({ dateBeforeEvent: true });
      expect(component.dateOfDeathValidationError()).toBeTrue();
      expect(component.dateOfDeathError).toBe('Cannot be before Birth Date.');
    });

    it('should set error for futureDate and return true', () => {
      component.theForm.get('DateOfDeath').setErrors({ futureDate: true });
      expect(component.dateOfDeathValidationError()).toBeTrue();
      expect(component.dateOfDeathError).toBe('Date of Death cannot be in the future.');
    });

    it('should clear error and return false when no errors', () => {
      component.theForm.get('DateOfDeath').setErrors(null);
      expect(component.dateOfDeathValidationError()).toBeFalse();
      expect(component.dateOfDeathError).toBe('');
    });
  });

  describe('onDateChange', () => {
    it('should do nothing when isInquiry is true', () => {
      mockUtilities.calculateAge.calls.reset();
      component.isInquiry = true;
      component.onDateChange();
      expect(mockUtilities.calculateAge).not.toHaveBeenCalled();
    });

    it('should call updateValueAndValidity on itemToUpdate when provided', () => {
      component.isInquiry = false;
      const control = component.theForm.get('DateOfDeath');
      const spy = spyOn(control, 'updateValueAndValidity');
      component.onDateChange(control);
      expect(spy).toHaveBeenCalled();
    });

    it('should set Age to empty when DOB is invalid', () => {
      component.isInquiry = false;
      component.theForm.get('DOB').setValue('');
      component.theForm.get('Age').setValue('30');
      component.onDateChange();
      expect(component.theForm.get('Age').value).toBe('');
    });

    it('should set Age to empty when DateOfDeath is invalid', () => {
      component.isInquiry = false;
      component.theForm.get('DOB').setErrors(null);
      component.theForm.get('DOB').setValue('01/01/2000');
      component.theForm.get('DateOfDeath').setErrors({ dateSyntax: true });
      component.onDateChange();
      expect(component.theForm.get('Age').value).toBe('');
    });

    it('should calculate and set Age when both DOB and DateOfDeath are valid', () => {
      component.isInquiry = false;
      component.theForm.get('DOB').setValue('01/01/2000');
      component.theForm.get('DOB').setErrors(null);
      component.theForm.get('DateOfDeath').setValue('');
      component.theForm.get('DateOfDeath').setErrors(null);
      mockUtilities.calculateAge.calls.reset();
      component.onDateChange();
      expect(mockUtilities.calculateAge).toHaveBeenCalledWith('01/01/2000', '');
      expect(component.theForm.get('Age').value).toBe('25');
    });
  });

  describe('checkDuplicateID', () => {
    it('should call isAlreadyExistingUNVID and universalIDValidationError after timeout', fakeAsync(() => {
      component.isAlreadyExistingUNVID = jasmine.createSpy('isAlreadyExistingUNVID');
      const univSpy = spyOn(component as any, 'universalIDValidationError');
      component.checkDuplicateID();
      expect(component.isAlreadyExistingUNVID).toHaveBeenCalled();
      tick(500);
      expect(univSpy).toHaveBeenCalledWith(component.theForm.get('UNVID'));
    }));
  });

  describe('universalIDValidationErrorMoved', () => {
    it('should set error for required UNVID when submittedInvalid and return true', () => {
      component.submittedInvalid = true;
      component.theForm.get('UNVID').setErrors({ required: true });
      expect(component.universalIDValidationErrorMoved()).toBeTrue();
      expect(component.UNVIDError).toBe('Universal ID is required.');
    });

    it('should set error for invalidUniversalID and return true', () => {
      component.theForm.get('UNVID').setErrors({ invalidUniversalID: true });
      expect(component.universalIDValidationErrorMoved()).toBeTrue();
      expect(component.UNVIDError).toBe('Enter U- only for auto assignment.');
    });

    it('should set error for duplicate UNVID and return true', () => {
      component.theForm.get('UNVID').setErrors({ duplicate: true });
      expect(component.universalIDValidationErrorMoved()).toBeTrue();
      expect(component.UNVIDError).toBe('This Universal ID already exists on another patient.');
    });

    it('should clear error and return false when no errors', () => {
      component.theForm.get('UNVID').setErrors(null);
      expect(component.universalIDValidationErrorMoved()).toBeFalse();
      expect(component.UNVIDError).toBe('');
    });

    it('should not match required error when submittedInvalid is false', () => {
      component.submittedInvalid = false;
      component.theForm.get('UNVID').setErrors({ required: true });
      // Falls through to else since required check requires submittedInvalid
      expect(component.universalIDValidationErrorMoved()).toBeFalse();
      expect(component.UNVIDError).toBe('');
    });
  });

  describe('nameValidationError', () => {
    it('should set error for required name when submittedInvalid and return true', () => {
      component.submittedInvalid = true;
      component.theForm.get('Name').setErrors({ required: true });
      expect(component.nameValidationError()).toBeTrue();
      expect(component.nameError).toBe('Name is required.');
    });

    it('should set error for invalidName and return true', () => {
      component.theForm.get('Name').setErrors({ invalidName: true });
      expect(component.nameValidationError()).toBeTrue();
      expect(component.nameError).toBe('Enter in LastName,FirstName format');
    });

    it('should clear error and return false when no errors', () => {
      component.theForm.get('Name').setValue('Doe,John');
      component.theForm.get('Name').setErrors(null);
      expect(component.nameValidationError()).toBeFalse();
      expect(component.nameError).toBe('');
    });

    it('should not match required error when submittedInvalid is false', () => {
      component.submittedInvalid = false;
      component.theForm.get('Name').setErrors({ required: true });
      expect(component.nameValidationError()).toBeFalse();
      expect(component.nameError).toBe('');
    });
  });

  describe('isInvalidPatientID', () => {
    beforeEach(() => {
      component.patientIdValidation = [
        { PatientIDNumber: 'd', PatientIDType: { OID: 30, Name: 'ARS', Code: '9' }, Valid: '' } as any,
        { Facility: { OID: 1, Name: 'Midas General Hospital', Code: 'MGH' }, PatientIDNumber: '4645', PatientIDType: { OID: 2, Name: 'MRN', Code: 'MRN' }, Valid: 'This is not a valid number for this ID Type.' } as any,
      ];
    });

    it('should return false when Valid is empty and true when Valid has content', () => {
      expect(component.isInvalidPatientID(0)).toBeFalse();
      expect(component.isInvalidPatientID(1)).toBeTrue();
    });

    it('should return false when patientIdValidation entry is undefined', () => {
      expect(component.isInvalidPatientID(5)).toBeFalsy();
    });
  });

  describe('toggleViewMoreViewLess (private)', () => {
    it('should toggle isDemographicsTabBtnClicked and emit the new value', () => {
      component.isDemographicsTabBtnClicked = false;
      const emitSpy = spyOn(component.viewMoreLessDemographicsBtnClicked, 'emit');
      component['toggleViewMoreViewLess']();
      expect(component.isDemographicsTabBtnClicked).toBeTrue();
      expect(emitSpy).toHaveBeenCalledWith(true);

      component['toggleViewMoreViewLess']();
      expect(component.isDemographicsTabBtnClicked).toBeFalse();
      expect(emitSpy).toHaveBeenCalledWith(false);
    });
  });
});
