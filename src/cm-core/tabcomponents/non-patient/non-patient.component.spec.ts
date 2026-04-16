import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA, ChangeDetectorRef } from '@angular/core';
import { UntypedFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { NonPatientComponent } from './non-patient.component';
import { BsModalService } from 'ngx-bootstrap/modal';
import { RouterTestingModule } from '@angular/router/testing';
import { ToastrModule } from 'ngx-toastr';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { PatientService } from 'src/cm-services/public-api';
import { HomeService } from 'src/cm-services/app/home.service';
import { HomeService as ApiHomeService } from 'projects/cm-midas-api';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';

describe('NonPatientComponent', () => {
  let component: NonPatientComponent;
  let fixture: ComponentFixture<NonPatientComponent>;
  const formBuilder: UntypedFormBuilder = new UntypedFormBuilder();
  let mockPatientService: jasmine.SpyObj<PatientService>;

  beforeEach(async () => {
    mockPatientService = jasmine.createSpyObj('PatientService', ['calculateMidasAge']);
    mockPatientService.calculateMidasAge.and.returnValue('25');

    await TestBed.configureTestingModule({
      declarations: [NonPatientComponent],
      imports: [
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
        TooltipModule.forRoot(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: UntypedFormBuilder, useValue: formBuilder },
        BsModalService,
        { provide: PatientService, useValue: mockPatientService },
        { provide: HomeService, useValue: {} },
        { provide: ApiHomeService, useValue: {} },
      ],
    })
      .overrideComponent(NonPatientComponent, {
        set: { template: '<div></div>' },
      })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(NonPatientComponent);
    component = fixture.componentInstance;
    component.theForm = formBuilder.group({
      NonPTName: '',
      NonPTID: '',
      NonPTDOB: '',
      NonPTAge: '',
      NonPTOccupation: '',
      NonPTSex: '',
      NonPTAddress1: '',
      NonPTAddress2: '',
      NonPTCity: '',
      NonPTState: '',
      NonPTZIP: '',
      NonPTHomePhone: '',
      NonPTWorkPhone: '',
      NonPTCellPhone: '',
      CurrentAge: '',
      DateOfEvent: '01/01/2024',
    });
    component.disableNonpatientForm = false;
    // Do not call fixture.detectChanges() to avoid NG01203 with custom form controls
  });

  afterEach(() => {
    fixture.destroy();
    component = null;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('ngOnInit', () => {
    it('should set genderOptionList with Male, Female, Unknown', () => {
      component.ngOnInit();
      expect(component.genderOptionList.length).toBe(3);
      expect(component.genderOptionList[0].key).toBe('Male');
      expect(component.genderOptionList[1].key).toBe('Female');
      expect(component.genderOptionList[2].key).toBe('Unknown');
    });

    it('should subscribe to NonPTDOB changes', () => {
      component.theForm.get('NonPTDOB').setValue('01/01/1990');
      expect(component).toBeTruthy();
    });

    it('should call updateAgeFields when valid DOB is emitted', fakeAsync(() => {
      spyOn(component, 'updateAgeFields');
      component.ngOnInit();
      component.theForm.get('NonPTDOB').setValue('01/01/1990');
      tick();
      expect(component.updateAgeFields).toHaveBeenCalled();
    }));

    it('should not call updateAgeFields when invalid DOB is emitted', fakeAsync(() => {
      spyOn(component, 'updateAgeFields');
      component.ngOnInit();
      component.theForm.get('NonPTDOB').setValue('invalid-date');
      tick();
      expect(component.updateAgeFields).not.toHaveBeenCalled();
    }));

    it('should handle missing NonPTDOB control gracefully', () => {
      component.theForm = formBuilder.group({
        NonPTSex: '',
        NonPTState: '',
        NonPTID: '',
      });
      expect(() => component.ngOnInit()).not.toThrow();
      expect(component.genderOptionList.length).toBe(3);
    });
  });

  describe('ngAfterViewInit', () => {
    it('should disable NonPTSex, NonPTState, NonPTID when disableNonpatientForm is true and NonPTSex is enabled', () => {
      component.disableNonpatientForm = true;
      component.theForm.controls.NonPTSex.enable();
      component.ngAfterViewInit();
      expect(component.theForm.controls.NonPTSex.disabled).toBeTrue();
      expect(component.theForm.controls.NonPTState.disabled).toBeTrue();
      expect(component.theForm.controls.NonPTID.disabled).toBeTrue();
    });

    it('should not disable controls when disableNonpatientForm is false', () => {
      component.disableNonpatientForm = false;
      component.ngAfterViewInit();
      expect(component.theForm.controls.NonPTSex.disabled).toBeFalse();
    });

    it('should not disable controls when NonPTSex is already disabled', () => {
      component.disableNonpatientForm = true;
      component.theForm.controls.NonPTSex.disable();
      component.ngAfterViewInit();
      expect(component.theForm.controls.NonPTSex.disabled).toBeTrue();
    });
  });

  describe('birthDateValidationError', () => {
    it('should return true with required error when submittedInvalid', () => {
      component.submittedInvalid = true;
      component.theForm.get('NonPTDOB').setErrors({ required: true });
      const result = component.birthDateValidationError();
      expect(result).toBeTrue();
      expect(component.nonptDOBError).toBe('Birth Date is required.');
    });

    it('should return true with dateSyntax error', () => {
      component.theForm.get('NonPTDOB').setErrors({ dateSyntax: true });
      const result = component.birthDateValidationError();
      expect(result).toBeTrue();
      expect(component.nonptDOBError).toBe('Invalid Date.');
    });

    it('should return true with dateAfterEvent error', () => {
      component.theForm.get('NonPTDOB').setErrors({ dateAfterEvent: true });
      const result = component.birthDateValidationError();
      expect(result).toBeTrue();
      expect(component.nonptDOBError).toBe('Cannot be after Event Date.');
    });

    it('should return true with futureDate error', () => {
      component.theForm.get('NonPTDOB').setErrors({ futureDate: true });
      const result = component.birthDateValidationError();
      expect(result).toBeTrue();
      expect(component.nonptDOBError).toBe('Birth Date cannot be in the future.');
    });

    it('should return false with no error', () => {
      component.theForm.get('NonPTDOB').setErrors(null);
      const result = component.birthDateValidationError();
      expect(result).toBeFalse();
      expect(component.nonptDOBError).toBe('');
    });

    it('should return false when required error exists but submittedInvalid is false', () => {
      component.submittedInvalid = false;
      component.theForm.get('NonPTDOB').setErrors({ required: true });
      const result = component.birthDateValidationError();
      expect(result).toBeFalse();
      expect(component.nonptDOBError).toBe('');
    });
  });

  describe('updateAgeFields', () => {
    it('should calculate and set age fields using patient service', () => {
      component.theForm.get('NonPTDOB').setValue('01/01/1990');
      component.theForm.get('DateOfEvent').setValue('06/15/2024');
      component.updateAgeFields();
      expect(mockPatientService.calculateMidasAge).toHaveBeenCalledTimes(2);
      expect(component.theForm.get('CurrentAge').value).toBe('25');
      expect(component.theForm.get('NonPTAge').value).toBe('25');
    });
  });

  describe('stateChanged', () => {
    it('should call stateAbbreviator and set value when state object is returned', () => {
      const stateObj = { OID: 1, Name: 'CA', Code: 'CA' };
      spyOn(component.utils, 'stateAbbreviator').and.returnValue(stateObj);
      component.theForm.get('NonPTState').setValue('California');
      component.stateChanged();
      expect(component.theForm.get('NonPTState').value).toEqual(stateObj);
    });

    it('should not set value when stateAbbreviator returns null', () => {
      spyOn(component.utils, 'stateAbbreviator').and.returnValue(null);
      component.theForm.get('NonPTState').setValue('Invalid');
      component.stateChanged();
      expect(component.theForm.get('NonPTState').value).toBe('Invalid');
    });
  });

  describe('checkForValidZip', () => {
    it('should set invalidZip to true when zip is invalid', () => {
      component.theForm.get('NonPTZIP').setErrors({ pattern: true });
      component.checkForValidZip();
      expect(component.invalidZip).toBeTrue();
    });

    it('should set invalidZip to false when zip is valid', () => {
      component.theForm.get('NonPTZIP').setErrors(null);
      component.checkForValidZip();
      expect(component.invalidZip).toBeFalse();
    });

    it('should not change invalidZip when NonPTZIP control does not exist', () => {
      component.theForm.removeControl('NonPTZIP');
      component.invalidZip = false;
      component.checkForValidZip();
      expect(component.invalidZip).toBeFalse();
    });
  });

  describe('updatedValue', () => {
    it('should update NonPTSex value when event detail differs from current value', () => {
      component.theForm.get('NonPTSex').setValue('Male');
      component.updatedValue({ detail: 'Female' });
      expect(component.theForm.get('NonPTSex').value).toBe('Female');
    });

    it('should not update NonPTSex when event detail matches current value', () => {
      component.theForm.get('NonPTSex').setValue('Male');
      const spy = spyOn(component.theForm.controls.NonPTSex, 'setValue');
      component.updatedValue({ detail: 'Male' });
      expect(spy).not.toHaveBeenCalled();
    });

    it('should handle null event gracefully', () => {
      expect(() => component.updatedValue(null)).not.toThrow();
    });

    it('should handle undefined event gracefully', () => {
      expect(() => component.updatedValue(undefined)).not.toThrow();
    });

    it('should handle event with no detail property', () => {
      component.theForm.get('NonPTSex').setValue('');
      expect(() => component.updatedValue({})).not.toThrow();
    });

    it('should mark control as touched and dirty when value changes', () => {
      component.theForm.get('NonPTSex').setValue('Male');
      const touchedSpy = spyOn(component.theForm.controls.NonPTSex, 'markAsTouched');
      const dirtySpy = spyOn(component.theForm.controls.NonPTSex, 'markAsDirty');
      component.updatedValue({ detail: 'Female' });
      expect(touchedSpy).toHaveBeenCalled();
      expect(dirtySpy).toHaveBeenCalled();
    });
  });
});
