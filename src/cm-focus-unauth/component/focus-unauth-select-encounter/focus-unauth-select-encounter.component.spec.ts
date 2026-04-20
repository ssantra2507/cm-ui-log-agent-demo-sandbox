import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, throwError } from 'rxjs';

import { FocusUnauthSelectEncounterComponent } from './focus-unauth-select-encounter.component';
import { AuthenticationService, PatientService } from 'src/cm-services/public-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Table } from 'primeng/table';

describe('FocusUnauthSelectEncounterComponent', () => {
  let component: FocusUnauthSelectEncounterComponent;
  let fixture: ComponentFixture<FocusUnauthSelectEncounterComponent>;

  const mockAuthService = {
    getUser: jasmine.createSpy('getUser').and.returnValue(null),
  };

  const mockPatientService = {
    rdeLookUpByName: jasmine.createSpy('rdeLookUpByName').and.returnValue(of({ Patients: [] })),
    rdeLookUpByID: jasmine.createSpy('rdeLookUpByID').and.returnValue(of({ Patients: [] })),
    lookUpPrevious: jasmine.createSpy('lookUpPrevious').and.returnValue(of({ Patients: [] })),
    lookUpNext: jasmine.createSpy('lookUpNext').and.returnValue(of({ Patients: [] })),
    getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({ Name: 'Test Patient' })),
  };

  const mockRdeService = {
    selectedPatient: null as any,
    removeSelectedPatient: jasmine.createSpy('removeSelectedPatient'),
  };

  const mockRouter = {
    navigate: jasmine.createSpy('navigate'),
  };

  const mockModalService = {};

  const mockValidators = {
    dictionaryRequiredValidator: jasmine.createSpy('dictionaryRequiredValidator').and.returnValue(() => null),
    noFutureDateValidator: jasmine.createSpy('noFutureDateValidator').and.returnValue(() => null),
    dateSyntaxValidator: jasmine.createSpy('dateSyntaxValidator').and.returnValue(() => null),
  };

  const resetSpies = () => {
    mockAuthService.getUser.calls.reset();
    mockPatientService.rdeLookUpByName.calls.reset();
    mockPatientService.rdeLookUpByID.calls.reset();
    mockPatientService.lookUpPrevious.calls.reset();
    mockPatientService.lookUpNext.calls.reset();
    mockPatientService.getPatDemo.calls.reset();
    mockRdeService.selectedPatient = null;
    mockRdeService.removeSelectedPatient.calls.reset();
    mockRouter.navigate.calls.reset();
    mockValidators.dictionaryRequiredValidator.calls.reset();
    mockValidators.noFutureDateValidator.calls.reset();
    mockValidators.dateSyntaxValidator.calls.reset();

    // Reset return values to defaults
    mockPatientService.rdeLookUpByName.and.returnValue(of({ Patients: [] }));
    mockPatientService.rdeLookUpByID.and.returnValue(of({ Patients: [] }));
    mockPatientService.lookUpPrevious.and.returnValue(of({ Patients: [] }));
    mockPatientService.lookUpNext.and.returnValue(of({ Patients: [] }));
    mockPatientService.getPatDemo.and.returnValue(of({ Name: 'Test Patient' }));
    mockAuthService.getUser.and.returnValue(null);
  };

  beforeEach(async () => {
    resetSpies();
    await TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, FormsModule],
      declarations: [FocusUnauthSelectEncounterComponent],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: RdeService, useValue: mockRdeService },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: {} },
        { provide: BsModalService, useValue: mockModalService },
        { provide: CMValidators, useValue: mockValidators },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FocusUnauthSelectEncounterComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create the component with correct default values', () => {
      expect(component).toBeTruthy();
      expect(component.searchByName).toBeFalse();
      expect(component.lastNameMinLength).toBe(0);
      expect(component.firstNameMinLength).toBe(0);
      expect(component.blockLookupByName).toBeFalse();
      expect(component.blockLookupByNumber).toBeFalse();
      expect(component.showEncounterTable).toBeFalse();
      expect(component.tableHeader).toBe('');
    });

    it('should have correct EncounterColumnHeaders and searchOptionList', () => {
      expect(component.EncounterColumnHeaders).toEqual([
        'Patient Name', 'Birth Date', 'Encounter Type', 'Enc. Start Date', 'Discharge Date', 'Location',
      ]);
      expect(component.searchOptionList).toEqual([
        { key: 'Name', text: 'Name' },
        { key: 'Number', text: 'Number' },
      ]);
    });

    it('should have validationError, hasError, and fieldMarkupText assigned', () => {
      expect(component.validationError).toBeDefined();
      expect(component.hasError).toBeDefined();
      expect(component.fieldMarkupText).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    it('should build focusForm with correct controls and default searchBy "Name"', () => {
      component.ngOnInit();
      const controls = component.focusForm.controls;
      expect(controls.searchBy.value).toBe('Name');
      expect(controls.Facility.value).toBe('');
      expect(controls.StartDate.value).toBe('');
      expect(controls.LastName.value).toBe('');
      expect(controls.FirstName.value).toBe('');
      expect(controls.IDNumber.value).toBe('');
      expect(controls.IDType.value).toBe('');
    });

    describe('with PrivacyProfile', () => {
      it('should set min lengths and block flags from PrivacyProfile', () => {
        mockAuthService.getUser.and.returnValue({
          PrivacyProfile: {
            MinCharsFirstName: 3,
            MinCharsLastName: 2,
            BlockLookupByName: true,
            BlockLookupByNumber: false,
          },
        });
        component.ngOnInit();

        expect(component.firstNameMinLength).toBe(3);
        expect(component.lastNameMinLength).toBe(2);
        expect(component.blockLookupByName).toBeTrue();
        expect(component.blockLookupByNumber).toBeFalse();
      });

      it('should not set min lengths when MinChars properties are falsy (0 or undefined)', () => {
        mockAuthService.getUser.and.returnValue({
          PrivacyProfile: {
            MinCharsFirstName: 0,
            MinCharsLastName: 0,
            BlockLookupByName: false,
            BlockLookupByNumber: true,
          },
        });
        component.ngOnInit();

        expect(component.firstNameMinLength).toBe(0);
        expect(component.lastNameMinLength).toBe(0);
        expect(component.blockLookupByNumber).toBeTrue();
      });
    });

    describe('without PrivacyProfile', () => {
      it('should skip PrivacyProfile setup when getUser returns null', () => {
        mockAuthService.getUser.and.returnValue(null);
        component.ngOnInit();
        expect(component.firstNameMinLength).toBe(0);
        expect(component.lastNameMinLength).toBe(0);
        expect(component.blockLookupByName).toBeFalse();
        expect(component.blockLookupByNumber).toBeFalse();
      });

      it('should skip PrivacyProfile setup when user has no PrivacyProfile', () => {
        mockAuthService.getUser.and.returnValue({});
        component.ngOnInit();
        expect(component.firstNameMinLength).toBe(0);
        expect(component.lastNameMinLength).toBe(0);
      });
    });

    it('should subscribe to searchBy valueChanges and call toggleLookup on change', () => {
      component.ngOnInit();
      const toggleSpy = spyOn(component, 'toggleLookup');
      component.focusForm.controls.searchBy.setValue('Number');
      expect(toggleSpy).toHaveBeenCalled();
    });
  });

  describe('toggleLookup', () => {
    beforeEach(() => component.ngOnInit());

    it('should toggle searchByName and call setFormValidators', () => {
      const setValidatorsSpy = spyOn(component, 'setFormValidators');
      component.searchByName = false;
      component.toggleLookup();
      expect(component.searchByName).toBeTrue();
      expect(setValidatorsSpy).toHaveBeenCalled();
    });

    it('should toggle back from true to false', () => {
      component.searchByName = true;
      component.toggleLookup();
      expect(component.searchByName).toBeFalse();
    });
  });

  describe('setFormValidators', () => {
    beforeEach(() => component.ngOnInit());

    it('should set Facility and StartDate validators with custom validators', () => {
      component.setFormValidators();
      expect(mockValidators.dictionaryRequiredValidator).toHaveBeenCalled();
      expect(mockValidators.noFutureDateValidator).toHaveBeenCalled();
      expect(mockValidators.dateSyntaxValidator).toHaveBeenCalled();
    });

    describe('when searchBy is "Name"', () => {
      it('should set LastName/FirstName validators and clear IDNumber/IDType validators and errors', () => {
        component.focusForm.controls.searchBy.setValue('Name', { emitEvent: false });
        component.focusForm.controls.IDNumber.setErrors({ required: true });
        component.focusForm.controls.IDType.setErrors({ required: true });

        component.setFormValidators();

        expect(component.focusForm.controls.IDNumber.errors).toBeNull();
        expect(component.focusForm.controls.IDType.errors).toBeNull();
        // LastName should have required validator
        component.focusForm.controls.LastName.setValue('');
        component.focusForm.controls.LastName.updateValueAndValidity();
        expect(component.focusForm.controls.LastName.hasError('required')).toBeTrue();
      });
    });

    describe('when searchBy is "Number"', () => {
      it('should set IDNumber required validator and clear LastName/FirstName validators and errors', () => {
        component.focusForm.controls.searchBy.setValue('Number', { emitEvent: false });
        component.focusForm.controls.LastName.setErrors({ required: true });
        component.focusForm.controls.FirstName.setErrors({ minlength: true });

        component.setFormValidators();

        expect(component.focusForm.controls.LastName.errors).toBeNull();
        expect(component.focusForm.controls.FirstName.errors).toBeNull();
        // IDNumber should have required validator
        component.focusForm.controls.IDNumber.setValue('');
        component.focusForm.controls.IDNumber.updateValueAndValidity();
        expect(component.focusForm.controls.IDNumber.hasError('required')).toBeTrue();
      });
    });
  });

  describe('showEncounterLookup', () => {
    beforeEach(() => component.ngOnInit());

    it('should set tableHeader from LastName when searchBy is "Name", clear selectedPatient, and call encounterLookup', () => {
      const encounterLookupSpy = spyOn(component, 'encounterLookup');
      component.focusForm.controls.searchBy.setValue('Name', { emitEvent: false });
      component.focusForm.controls.LastName.setValue('Baker');

      component.showEncounterLookup();

      expect(component.tableHeader).toBe("Results for 'Baker'");
      expect(mockRdeService.selectedPatient).toBeNull();
      expect(encounterLookupSpy).toHaveBeenCalled();
    });

    it('should set tableHeader from IDNumber when searchBy is "Number"', () => {
      spyOn(component, 'encounterLookup');
      component.focusForm.controls.searchBy.setValue('Number', { emitEvent: false });
      component.focusForm.controls.IDNumber.setValue('867-5309');

      component.showEncounterLookup();

      expect(component.tableHeader).toBe("Results for '867-5309'");
    });
  });

  describe('encounterLookup', () => {
    beforeEach(() => component.ngOnInit());

    it('should call rdeLookUpByName when searchBy is "Name" with cleared ID params', () => {
      component.focusForm.controls.searchBy.setValue('Name', { emitEvent: false });
      component.focusForm.controls.LastName.setValue('Smith');
      component.focusForm.controls.FirstName.setValue('John');
      component.focusForm.controls.Facility.setValue({ OID: 5 });
      component.focusForm.controls.StartDate.setValue('01/01/2025');

      component.encounterLookup();

      expect(mockPatientService.rdeLookUpByName).toHaveBeenCalled();
      const callArgs = mockPatientService.rdeLookUpByName.calls.mostRecent().args;
      expect(callArgs[0].LastName).toBe('Smith');
      expect(callArgs[0].FirstName).toBe('John');
      expect(callArgs[0].IDNumber).toBe('');
      expect(callArgs[0].IDTypeOID).toBe(0);
      expect(callArgs[0].FacilityOID).toBe(5);
      expect(callArgs[1]).toBe('01/01/2025');
      expect(component.showEncounterTable).toBeTrue();
    });

    it('should call rdeLookUpByID when searchBy is "Number" with cleared name params', () => {
      component.focusForm.controls.searchBy.setValue('Number', { emitEvent: false });
      component.focusForm.controls.IDNumber.setValue('12345');
      component.focusForm.controls.IDType.setValue({ Code: 'MRN' });
      component.focusForm.controls.Facility.setValue({ OID: 10 });
      component.focusForm.controls.StartDate.setValue('02/15/2025');

      component.encounterLookup();

      expect(mockPatientService.rdeLookUpByID).toHaveBeenCalled();
      const callArgs = mockPatientService.rdeLookUpByID.calls.mostRecent().args;
      expect(callArgs[0].LastName).toBe('');
      expect(callArgs[0].FirstName).toBe('');
      expect(callArgs[0].IDNumber).toBe('12345');
      expect(callArgs[0].IDTypeOID).toBe('MRN');
      expect(callArgs[1]).toBe('02/15/2025');
      expect(component.showEncounterTable).toBeTrue();
    });

    it('should set results.Patients to null when response is falsy', () => {
      mockPatientService.rdeLookUpByName.and.returnValue(of(undefined));
      component.focusForm.controls.searchBy.setValue('Name', { emitEvent: false });
      component.focusForm.controls.Facility.setValue({ OID: 1 });

      component.encounterLookup();

      expect(component.results.Patients).toBeNull();
      expect(component.showEncounterTable).toBeTrue();
    });

    it('should use fallback values when form fields are empty', () => {
      component.focusForm.controls.searchBy.setValue('Name', { emitEvent: false });
      component.focusForm.controls.LastName.setValue('');
      component.focusForm.controls.FirstName.setValue('');
      component.focusForm.controls.Facility.setValue('');
      component.focusForm.controls.StartDate.setValue('');

      component.encounterLookup();

      const callArgs = mockPatientService.rdeLookUpByName.calls.mostRecent().args;
      expect(callArgs[0].LastName).toBe('');
      expect(callArgs[0].FirstName).toBe('');
      expect(callArgs[0].FacilityOID).toBe(0);
      expect(callArgs[0].MaxToReturn).toBe(50);
      expect(callArgs[0].ExistingDataOnly).toBeFalse();
    });
  });

  describe('loadPreviousPatient', () => {
    const mockTable = {} as Table;

    it('should return false when results is falsy', () => {
      component.results = null;
      expect(component.loadPreviousPatient(mockTable)).toBeFalse();
    });

    it('should return false when PreviousExists is false', () => {
      component.results = { PreviousExists: false };
      expect(component.loadPreviousPatient(mockTable)).toBeFalse();
      expect(mockRdeService.removeSelectedPatient).not.toHaveBeenCalled();
    });

    it('should call removeSelectedPatient, lookUpPrevious, and update results when PreviousExists is true', () => {
      const responseData = { Patients: [{ Name: 'Prev Patient' }] };
      mockPatientService.lookUpPrevious.and.returnValue(of(responseData));
      component.results = { PreviousExists: true };

      component.loadPreviousPatient(mockTable);

      expect(mockRdeService.removeSelectedPatient).toHaveBeenCalled();
      expect(mockPatientService.lookUpPrevious).toHaveBeenCalled();
      expect(component.results).toEqual(responseData as any);
    });

    it('should handle lookUpPrevious error gracefully', () => {
      mockPatientService.lookUpPrevious.and.returnValue(throwError(() => new Error('fail')));
      component.results = { PreviousExists: true };
      const consoleSpy = spyOn(console, 'log');

      component.loadPreviousPatient(mockTable);

      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe('loadNextPatient', () => {
    const mockTable = {} as Table;

    it('should return false when results is falsy', () => {
      component.results = null;
      expect(component.loadNextPatient(mockTable)).toBeFalse();
    });

    it('should return false when NextExists is false', () => {
      component.results = { NextExists: false };
      expect(component.loadNextPatient(mockTable)).toBeFalse();
      expect(mockRdeService.removeSelectedPatient).not.toHaveBeenCalled();
    });

    it('should call removeSelectedPatient, lookUpNext, and update results when NextExists is true', () => {
      const responseData = { Patients: [{ Name: 'Next Patient' }] };
      mockPatientService.lookUpNext.and.returnValue(of(responseData));
      component.results = { NextExists: true };

      component.loadNextPatient(mockTable);

      expect(mockRdeService.removeSelectedPatient).toHaveBeenCalled();
      expect(mockPatientService.lookUpNext).toHaveBeenCalled();
      expect(component.results).toEqual(responseData as any);
    });

    it('should handle lookUpNext error gracefully', () => {
      mockPatientService.lookUpNext.and.returnValue(throwError(() => new Error('fail')));
      component.results = { NextExists: true };
      const consoleSpy = spyOn(console, 'log');

      component.loadNextPatient(mockTable);

      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe('setPatient', () => {
    it('should call getPatDemo with PatOID and EncOID and set selectedPatient on success', () => {
      component.ngOnInit();
      const patientData = { Name: 'Demo Patient' };
      mockPatientService.getPatDemo.and.returnValue(of(patientData));

      component.setPatient({ data: { PatOID: '123', EncOID: '456' } });

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(123, 456);
      expect(mockRdeService.selectedPatient).toEqual(patientData as any);
    });

    it('should handle getPatDemo error gracefully', () => {
      component.ngOnInit();
      mockPatientService.getPatDemo.and.returnValue(throwError(() => new Error('fail')));
      const consoleSpy = spyOn(console, 'log');

      component.setPatient({ data: { PatOID: '1', EncOID: '2' } });

      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  describe('scrollToTop (private)', () => {
    beforeEach(() => component.ngOnInit());

    it('should scroll to top when table has scrollable body element', () => {
      const mockBody = { scrollTop: 100 };
      const mockTable = {
        containerViewChild: {
          nativeElement: {
            getElementsByClassName: jasmine.createSpy('getElementsByClassName').and.returnValue([mockBody]),
          },
        },
      } as any;

      // Trigger scrollToTop via loadNextPatient
      const responseData = { Patients: [] };
      mockPatientService.lookUpNext.and.returnValue(of(responseData));
      component.results = { NextExists: true };

      component.loadNextPatient(mockTable);

      expect(mockBody.scrollTop).toBe(0);
    });

    it('should not throw when table has no scrollable body elements', () => {
      const mockTable = {
        containerViewChild: {
          nativeElement: {
            getElementsByClassName: jasmine.createSpy('getElementsByClassName').and.returnValue([]),
          },
        },
      } as any;

      mockPatientService.lookUpNext.and.returnValue(of({ Patients: [] }));
      component.results = { NextExists: true };

      expect(() => component.loadNextPatient(mockTable)).not.toThrow();
    });

    it('should not throw when containerViewChild is null', () => {
      const mockTable = { containerViewChild: null } as any;
      mockPatientService.lookUpNext.and.returnValue(of({ Patients: [] }));
      component.results = { NextExists: true };

      expect(() => component.loadNextPatient(mockTable)).not.toThrow();
    });
  });

  describe('updatedValue', () => {
    beforeEach(() => component.ngOnInit());

    it('should set searchBy form control value from event.detail', () => {
      component.updatedValue({ detail: 'Number' });
      expect(component.focusForm.controls.searchBy.value).toBe('Number');
    });

    it('should handle undefined event detail', () => {
      component.updatedValue({ detail: undefined });
      expect(component.focusForm.controls.searchBy.value).toBeUndefined();
    });
  });
});
