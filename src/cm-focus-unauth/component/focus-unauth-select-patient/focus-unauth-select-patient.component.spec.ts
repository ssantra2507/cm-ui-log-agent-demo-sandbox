import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of, throwError } from 'rxjs';

import { FocusUnauthSelectPatientComponent } from './focus-unauth-select-patient.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/public-api';
import { RdeService } from 'src/cm-services/core/rde.service';
import { CMValidators } from 'src/cm-core/classes/validators';

describe('FocusUnauthSelectPatientComponent', () => {
  let component: FocusUnauthSelectPatientComponent;
  let fixture: ComponentFixture<FocusUnauthSelectPatientComponent>;

  const mockAuthService = {
    getUser: jasmine.createSpy('getUser'),
  };

  const mockPatientService = {
    lookUp: jasmine.createSpy('lookUp').and.returnValue(of({ Patients: [{ OID: 1, Name: 'Test' }] })),
    lookUpPrevious: jasmine.createSpy('lookUpPrevious').and.returnValue(of({ Patients: [{ OID: 2 }], PreviousExists: true })),
    lookUpNext: jasmine.createSpy('lookUpNext').and.returnValue(of({ Patients: [{ OID: 3 }], NextExists: true })),
    getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({ OID: 1, Name: 'Demo Patient' })),
  };

  const mockRdeService = {
    selectedPatient: null,
    removeSelectedPatient: jasmine.createSpy('removeSelectedPatient'),
  };

  const mockValidators = {
    noFutureDateValidator: jasmine.createSpy('noFutureDateValidator').and.returnValue(() => null),
    dateSyntaxValidator: jasmine.createSpy('dateSyntaxValidator').and.returnValue(() => null),
  };

  beforeEach(async () => {
    mockAuthService.getUser.and.returnValue({
      PrivacyProfile: {
        MinCharsFirstName: 2,
        MinCharsLastName: 3,
        BlockLookupByName: false,
        BlockLookupByNumber: false,
      },
    });

    await TestBed.configureTestingModule({
      imports: [FormsModule, ReactiveFormsModule],
      declarations: [FocusUnauthSelectPatientComponent],
      providers: [
        UntypedFormBuilder,
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: RdeService, useValue: mockRdeService },
        { provide: CMValidators, useValue: mockValidators },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(FocusUnauthSelectPatientComponent, {
        set: { template: '' },
      })
      .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(FocusUnauthSelectPatientComponent);
    component = fixture.componentInstance;
    // Prevent real change detection from ngOnInit
    spyOn(component['cdRef'], 'detectChanges');
    // Reset spies and restore default return values
    mockPatientService.lookUp.calls.reset();
    mockPatientService.lookUp.and.returnValue(of({ Patients: [{ OID: 1, Name: 'Test' }] }));
    mockPatientService.lookUpPrevious.calls.reset();
    mockPatientService.lookUpPrevious.and.returnValue(of({ Patients: [{ OID: 2 }], PreviousExists: true }));
    mockPatientService.lookUpNext.calls.reset();
    mockPatientService.lookUpNext.and.returnValue(of({ Patients: [{ OID: 3 }], NextExists: true }));
    mockPatientService.getPatDemo.calls.reset();
    mockPatientService.getPatDemo.and.returnValue(of({ OID: 1, Name: 'Demo Patient' }));
    mockRdeService.selectedPatient = null;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ──────────────────────────────────────────────────
  // INITIAL STATE
  // ──────────────────────────────────────────────────
  describe('INITIAL STATE', () => {
    it('should have correct default property values', () => {
      expect(component.searchByName).toBeFalse();
      expect(component.lastNameMinLength).toBe(0);
      expect(component.firstNameMinLength).toBe(0);
      expect(component.blockLookupByName).toBeFalse();
      expect(component.blockLookupByNumber).toBeFalse();
      expect(component.showPatientTable).toBeFalse();
      expect(component.tableHeader).toBe('');
    });

    it('should have PatientColumnHeaders and searchOptionList defined', () => {
      expect(component.PatientColumnHeaders).toEqual(['Patient Name', 'Birth Date', 'SSN', 'Universal ID']);
      expect(component.searchOptionList.length).toBe(2);
      expect(component.searchOptionList[0].key).toBe('Name');
      expect(component.searchOptionList[1].key).toBe('Number');
    });

    it('should have trackByFn, validationError, hasError, and fieldMarkupText assigned', () => {
      expect(component.trackByFn).toBeDefined();
      expect(component.validationError).toBeDefined();
      expect(component.hasError).toBeDefined();
      expect(component.fieldMarkupText).toBeDefined();
    });
  });

  // ──────────────────────────────────────────────────
  // ngOnInit
  // ──────────────────────────────────────────────────
  describe('ngOnInit', () => {
    it('should set privacy profile values and build focusForm when user has PrivacyProfile', () => {
      component.ngOnInit();

      expect(component.firstNameMinLength).toBe(2);
      expect(component.lastNameMinLength).toBe(3);
      expect(component.blockLookupByName).toBeFalse();
      expect(component.blockLookupByNumber).toBeFalse();
      expect(component.focusForm).toBeDefined();
      expect(component.focusForm.controls.searchBy.value).toBe('Name');
      expect(component['cdRef'].detectChanges).toHaveBeenCalled();
    });

    it('should handle PrivacyProfile without MinCharsFirstName or MinCharsLastName', () => {
      mockAuthService.getUser.and.returnValue({
        PrivacyProfile: {
          BlockLookupByName: true,
          BlockLookupByNumber: true,
        },
      });

      component.ngOnInit();

      expect(component.firstNameMinLength).toBe(0);
      expect(component.lastNameMinLength).toBe(0);
      expect(component.blockLookupByName).toBeTrue();
      expect(component.blockLookupByNumber).toBeTrue();
    });

    it('should handle user without PrivacyProfile', () => {
      mockAuthService.getUser.and.returnValue({});

      component.ngOnInit();

      expect(component.firstNameMinLength).toBe(0);
      expect(component.lastNameMinLength).toBe(0);
      expect(component.focusForm).toBeDefined();
    });

    it('should handle null user', () => {
      mockAuthService.getUser.and.returnValue(null);

      component.ngOnInit();

      expect(component.focusForm).toBeDefined();
      expect(component.firstNameMinLength).toBe(0);
    });

    it('should subscribe to searchBy valueChanges and call toggleLookup on change', () => {
      component.ngOnInit();
      const toggleSpy = spyOn(component, 'toggleLookup');

      component.focusForm.controls.searchBy.setValue('Number');

      expect(toggleSpy).toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────
  // toggleLookup
  // ──────────────────────────────────────────────────
  describe('toggleLookup', () => {
    beforeEach(() => component.ngOnInit());

    it('should flip searchByName and call setFormValidators', () => {
      component.searchByName = false;
      const setFormSpy = spyOn(component, 'setFormValidators');

      component.toggleLookup();

      expect(component.searchByName).toBeTrue();
      expect(setFormSpy).toHaveBeenCalled();
    });

    it('should flip searchByName from true to false', () => {
      component.searchByName = true;

      component.toggleLookup();

      expect(component.searchByName).toBeFalse();
    });
  });

  // ──────────────────────────────────────────────────
  // setFormValidators
  // ──────────────────────────────────────────────────
  describe('setFormValidators', () => {
    beforeEach(() => component.ngOnInit());

    it('should set Name validators and clear IDNumber validators when searchBy is Name', () => {
      component.focusForm.controls.searchBy.setValue('Name', { emitEvent: false });

      component.setFormValidators();

      // LastName should be required
      component.focusForm.controls.LastName.setValue('');
      component.focusForm.controls.LastName.updateValueAndValidity();
      expect(component.focusForm.controls.LastName.hasError('required')).toBeTrue();

      // IDNumber should have no validators
      component.focusForm.controls.IDNumber.setValue('');
      component.focusForm.controls.IDNumber.updateValueAndValidity();
      expect(component.focusForm.controls.IDNumber.valid).toBeTrue();
    });

    it('should set IDNumber required and clear Name validators when searchBy is Number', () => {
      component.focusForm.controls.searchBy.setValue('Number', { emitEvent: false });

      component.setFormValidators();

      // IDNumber should be required
      component.focusForm.controls.IDNumber.setValue('');
      component.focusForm.controls.IDNumber.updateValueAndValidity();
      expect(component.focusForm.controls.IDNumber.hasError('required')).toBeTrue();

      // LastName should have no validators
      component.focusForm.controls.LastName.setValue('');
      component.focusForm.controls.LastName.updateValueAndValidity();
      expect(component.focusForm.controls.LastName.valid).toBeTrue();

      // FirstName and DOB should also be cleared
      expect(component.focusForm.controls.FirstName.errors).toBeNull();
      expect(component.focusForm.controls.DOB.errors).toBeNull();
    });
  });

  // ──────────────────────────────────────────────────
  // showPatientLookup
  // ──────────────────────────────────────────────────
  describe('showPatientLookup', () => {
    beforeEach(() => component.ngOnInit());

    it('should set tableHeader from LastName, reset selectedPatient, and call patientLookup when searchBy is Name', () => {
      component.focusForm.controls.searchBy.setValue('Name', { emitEvent: false });
      component.focusForm.controls.LastName.setValue('Smith');
      const lookupSpy = spyOn(component, 'patientLookup');

      component.showPatientLookup();

      expect(component.tableHeader).toBe("Results for 'Smith'");
      expect(mockRdeService.selectedPatient).toBeNull();
      expect(lookupSpy).toHaveBeenCalled();
    });

    it('should set tableHeader from IDNumber when searchBy is Number', () => {
      component.focusForm.controls.searchBy.setValue('Number', { emitEvent: false });
      component.focusForm.controls.IDNumber.setValue('12345');

      spyOn(component, 'patientLookup');
      component.showPatientLookup();

      expect(component.tableHeader).toBe("Results for '12345'");
    });
  });

  // ──────────────────────────────────────────────────
  // patientLookup
  // ──────────────────────────────────────────────────
  describe('patientLookup', () => {
    beforeEach(() => component.ngOnInit());

    it('should call patientService.lookUp with Name params and set results when searchBy is Name', () => {
      component.focusForm.controls.searchBy.setValue('Name', { emitEvent: false });
      component.focusForm.controls.LastName.setValue('Doe');
      component.focusForm.controls.FirstName.setValue('John');
      component.focusForm.controls.DOB.setValue('01/01/2000');
      component.focusForm.controls.IDType.setValue({ OID: 5 });
      component.focusForm.controls.Facility.setValue({ OID: 10 });

      component.patientLookup();

      const args = mockPatientService.lookUp.calls.mostRecent().args[0];
      expect(args.LastName).toBe('Doe');
      expect(args.FirstName).toBe('John');
      expect(args.IDNumber).toBe('');
      expect(args.IDTypeOID).toBe(0);
      expect(args.FacilityOID).toBe(0);
      expect(component.results.Patients).toBeDefined();
      expect(component.showPatientTable).toBeTrue();
    });

    it('should call patientService.lookUp with Number params and clear Name fields when searchBy is Number', () => {
      component.focusForm.controls.searchBy.setValue('Number', { emitEvent: false });
      component.focusForm.controls.IDNumber.setValue('ABC-123');
      component.focusForm.controls.IDType.setValue({ OID: 7 });
      component.focusForm.controls.Facility.setValue({ OID: 20 });
      component.focusForm.controls.LastName.setValue('ShouldBeCleared');

      component.patientLookup();

      const args = mockPatientService.lookUp.calls.mostRecent().args[0];
      expect(args.IDNumber).toBe('ABC-123');
      expect(args.IDTypeOID).toBe(7);
      expect(args.FacilityOID).toBe(20);
      expect(args.LastName).toBe('');
      expect(args.FirstName).toBe('');
      expect(args.BirthDate).toBe('');
    });

    it('should set results.Patients to null when response is falsy', () => {
      mockPatientService.lookUp.and.returnValue(of(null));

      component.patientLookup();

      expect(component.results.Patients).toBeNull();
      expect(component.showPatientTable).toBeTrue();
    });

    it('should use fallback defaults when form values are empty or missing OID', () => {
      component.focusForm.controls.LastName.setValue('');
      component.focusForm.controls.FirstName.setValue('');
      component.focusForm.controls.IDNumber.setValue('');
      component.focusForm.controls.IDType.setValue('');
      component.focusForm.controls.Facility.setValue('');
      component.focusForm.controls.DOB.setValue('');

      mockPatientService.lookUp.and.returnValue(of({ Patients: [] }));
      component.patientLookup();

      const args = mockPatientService.lookUp.calls.mostRecent().args[0];
      expect(args.IDTypeOID).toBe(0);
      expect(args.FacilityOID).toBe(0);
      expect(args.MaxToReturn).toBe(50);
      expect(args.ExistingDataOnly).toBeFalse();
      expect(args.IsReportFunction).toBeFalse();
      expect(args.IncorrectEncounterOID).toBe(0);
    });
  });

  // ──────────────────────────────────────────────────
  // loadPreviousPatient
  // ──────────────────────────────────────────────────
  describe('loadPreviousPatient', () => {
    let mockTable: any;

    beforeEach(() => {
      component.ngOnInit();
      mockTable = {
        containerViewChild: {
          nativeElement: {
            getElementsByClassName: jasmine.createSpy('getElementsByClassName').and.returnValue([{ scrollTop: 100 }]),
          },
        },
      };
    });

    it('should return false when results is falsy', () => {
      component.results = null;
      expect(component.loadPreviousPatient(mockTable)).toBeFalse();
    });

    it('should return false when PreviousExists is false', () => {
      component.results = { PreviousExists: false };
      expect(component.loadPreviousPatient(mockTable)).toBeFalse();
    });

    it('should call lookUpPrevious, reset selectedPatient, update results and scroll to top', () => {
      component.results = { PreviousExists: true };

      component.loadPreviousPatient(mockTable);

      expect(mockRdeService.selectedPatient).toBeNull();
      expect(mockPatientService.lookUpPrevious).toHaveBeenCalled();
      expect(component.results.Patients).toBeDefined();
    });

    it('should log error on lookUpPrevious failure', () => {
      component.results = { PreviousExists: true };
      mockPatientService.lookUpPrevious.and.returnValue(throwError(() => new Error('fail')));
      const consoleSpy = spyOn(console, 'log');

      component.loadPreviousPatient(mockTable);

      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────
  // loadNextPatient
  // ──────────────────────────────────────────────────
  describe('loadNextPatient', () => {
    let mockTable: any;

    beforeEach(() => {
      component.ngOnInit();
      mockTable = {
        containerViewChild: {
          nativeElement: {
            getElementsByClassName: jasmine.createSpy('getElementsByClassName').and.returnValue([{ scrollTop: 100 }]),
          },
        },
      };
    });

    it('should return false when results is falsy', () => {
      component.results = null;
      expect(component.loadNextPatient(mockTable)).toBeFalse();
    });

    it('should return false when NextExists is false', () => {
      component.results = { NextExists: false };
      expect(component.loadNextPatient(mockTable)).toBeFalse();
    });

    it('should call lookUpNext, reset selectedPatient, update results and scroll to top', () => {
      component.results = { NextExists: true };

      component.loadNextPatient(mockTable);

      expect(mockRdeService.selectedPatient).toBeNull();
      expect(mockPatientService.lookUpNext).toHaveBeenCalled();
      expect(component.results.Patients).toBeDefined();
    });

    it('should log error on lookUpNext failure', () => {
      component.results = { NextExists: true };
      mockPatientService.lookUpNext.and.returnValue(throwError(() => new Error('fail')));
      const consoleSpy = spyOn(console, 'log');

      component.loadNextPatient(mockTable);

      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────
  // scrollToTop (private)
  // ──────────────────────────────────────────────────
  describe('scrollToTop (private)', () => {
    beforeEach(() => component.ngOnInit());

    it('should set scrollTop to 0 when scrollable body element exists', () => {
      const scrollBody = { scrollTop: 500 };
      const mockTable = {
        containerViewChild: {
          nativeElement: {
            getElementsByClassName: jasmine.createSpy('getElementsByClassName').and.returnValue([scrollBody]),
          },
        },
      } as any;

      component['scrollToTop'](mockTable);

      expect(scrollBody.scrollTop).toBe(0);
    });

    it('should not throw when containerViewChild is null', () => {
      const mockTable = { containerViewChild: null } as any;
      expect(() => component['scrollToTop'](mockTable)).not.toThrow();
    });

    it('should not throw when getElementsByClassName returns empty array', () => {
      const mockTable = {
        containerViewChild: {
          nativeElement: {
            getElementsByClassName: jasmine.createSpy('getElementsByClassName').and.returnValue([]),
          },
        },
      } as any;

      expect(() => component['scrollToTop'](mockTable)).not.toThrow();
    });

    it('should not throw when table is null', () => {
      expect(() => component['scrollToTop'](null)).not.toThrow();
    });
  });

  // ──────────────────────────────────────────────────
  // setPatient
  // ──────────────────────────────────────────────────
  describe('setPatient', () => {
    beforeEach(() => component.ngOnInit());

    it('should call getPatDemo and set selectedPatient on success', () => {
      const event = { data: { OID: 42 } };

      component.setPatient(event);

      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(42, 0);
      expect(mockRdeService.selectedPatient).toEqual({ OID: 1, Name: 'Demo Patient' });
    });

    it('should log error on getPatDemo failure', () => {
      mockPatientService.getPatDemo.and.returnValue(throwError(() => new Error('fail')));
      const consoleSpy = spyOn(console, 'log');

      component.setPatient({ data: { OID: 1 } });

      expect(consoleSpy).toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────────────
  // updatedValue
  // ──────────────────────────────────────────────────
  describe('updatedValue', () => {
    beforeEach(() => component.ngOnInit());

    it('should set searchBy form control value from event detail', () => {
      component.updatedValue({ detail: 'Number' });
      expect(component.focusForm.controls.searchBy.value).toBe('Number');
    });

    it('should handle null event without throwing', () => {
      expect(() => component.updatedValue(null)).not.toThrow();
    });
  });

  // ──────────────────────────────────────────────────
  // ngOnDestroy (inherited from CleanUpComponent)
  // ──────────────────────────────────────────────────
  describe('ngOnDestroy', () => {
    it('should unsubscribe via subSink', () => {
      component.ngOnInit();
      const unsubSpy = spyOn(component['subSink'], 'unsubscribe');

      component.ngOnDestroy();

      expect(unsubSpy).toHaveBeenCalled();
    });
  });
});
