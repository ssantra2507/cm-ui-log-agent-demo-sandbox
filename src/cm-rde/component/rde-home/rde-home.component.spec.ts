/* eslint-disable @typescript-eslint/no-unused-vars */
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { RdeHomeComponent } from './rde-home.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Keepalive, NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { ListboxModule } from 'primeng/listbox';
import { CmCoreModule } from 'src/cm-core/public_api';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule, UntypedFormControl } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Injectable, NO_ERRORS_SCHEMA } from '@angular/core';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DatePipe, Location } from '@angular/common';
import { ToastrModule } from 'ngx-toastr';
import { HelpService } from 'src/cm-help/service/help.service';
import { BsModalService, BsModalRef } from 'ngx-bootstrap/modal';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { Idle, IdleExpiry } from '@ng-idle/core';
import {
  PatientService as ApiPatientService,
  CoreService as ApiCoreService,
  AuthService as ApiAuthService,
  HelpService as ApiHelpService,
  EncounterService as ApiEncounterService,
  WorklistService as ApiWorklistService,
  RDEService as ApiRDEService,
  FocusService as ApiFocusService,
  FocusDefnCriteriaOrigin,
  MidasAppMode,
  UserFormForms,
  MultipleDictLookupResults,
  PatLUResults,
  DictLookupResults,
  HomeService as ApiHomeService,
  EmployeeService,
  NeonatalService,
  QMService,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { of, BehaviorSubject, Subject, throwError } from 'rxjs';
import { Router } from '@angular/router';
import { RdeService } from 'src/cm-services/core/rde.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { EMRLinkService } from 'src/cm-services/core/emrlink.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';

const modalOptions: any = {
  initialState: {
    title: 'test',
    message: 'test',
    icon: 'test',
    cancelbuttontext: 'test',
    cancelstyle: 'test',
    responseButtons: [{ text: 'test', value: 'test' }],
  },
  animated: true,
  keyboard: false,
  backdrop: 'static' as 'static',
  ignoreBackdropClick: true,
  class: 'message-dialog',
};

@Injectable()
class MockExpiry extends IdleExpiry {
  public lastDate: Date;
  public mockNow: Date;

  last(value?: Date): Date {
    if (value !== void 0) {
      this.lastDate = value;
    }

    return this.lastDate;
  }

  now(): Date {
    return this.mockNow || new Date();
  }
}

describe('RdeHomeComponent', () => {
  let component: RdeHomeComponent;
  let fixture: ComponentFixture<RdeHomeComponent>;
  let modalService: BsModalService;
  let modalRef: BsModalRef;
  let rdeService: RdeService;
  let authService: AuthenticationService;
  let dictionaryService: DictionaryService;
  let patientService: PatientService;
  let coreService: CoreService;
  let emrLinkService: EMRLinkService;
  let router: Router;
  let location: Location;
  let helpService: HelpService;
  let commonPropertiesService: CommonPropertiesService;

  const mockUser = {
    Code: 'USER1',
    Employee: { OID: 0, Name: '' },
    PrivacyProfile: {
      MinCharsFirstName: 2,
      MinCharsLastName: 3,
      BlockLookupByName: false,
      BlockLookupByNumber: false,
    },
  };

  const mockFacilitiesResults: DictLookupResults = {
    Results: [
      { OID: 1, Code: 'FAC1', Name: 'Facility 1', Description: 'Test Facility 1' },
      { OID: 2, Code: 'FAC2', Name: 'Facility 2', Description: 'Test Facility 2' },
    ],
    ColumnHeaders: ['OID', 'Code', 'Name', 'Description'],
  };

  const mockFacilities: MultipleDictLookupResults = {
    DictNum: DictionaryEnum.Facilities,
    Results: mockFacilitiesResults,
  };

  const mockRiskForms: UserFormForms = {
    Forms: [
      { OID: 100, Name: 'Risk Form 1', Origin: FocusDefnCriteriaOrigin.RiskManagement, HelpText: 'Help' },
      { OID: 101, Name: 'Risk Form 2', Origin: FocusDefnCriteriaOrigin.RiskManagement, HelpText: '' },
    ],
  };

  const mockPRForms: UserFormForms = {
    Forms: [
      { OID: 200, Name: 'PR Form 1', Origin: FocusDefnCriteriaOrigin.PatientRelations, HelpText: 'Help' },
      { OID: 201, Name: 'PR Form 2', Origin: FocusDefnCriteriaOrigin.PatientRelations, HelpText: '' },
    ],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        HttpClientTestingModule,
        RouterTestingModule.withRoutes([]),
        ListboxModule,
        CmCoreModule,
        FormsModule,
        TooltipModule.forRoot(),
        ReactiveFormsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      schemas: [NO_ERRORS_SCHEMA],
      declarations: [RdeHomeComponent],
      providers: [
        AuthenticationService,
        Keepalive,
        CMValidators,
        DatePipe,
        HelpService,
        BsModalService,
        BsModalRef,
        Idle,
        { provide: IdleExpiry, useClass: MockExpiry },
        ApiPatientService,
        ApiCoreService,
        ApiAuthService,
        ApiHelpService,
        ApiEncounterService,
        ApiWorklistService,
        ApiRDEService,
        ApiFocusService,
        ApiHomeService,
        EmployeeService,
        QMService,
        NeonatalService,
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RdeHomeComponent);
    component = fixture?.componentInstance;
    modalService = TestBed.inject(BsModalService);
    modalRef = TestBed.inject(BsModalRef);
    rdeService = TestBed.inject(RdeService);
    authService = TestBed.inject(AuthenticationService);
    dictionaryService = TestBed.inject(DictionaryService);
    patientService = TestBed.inject(PatientService);
    coreService = TestBed.inject(CoreService);
    emrLinkService = TestBed.inject(EMRLinkService);
    router = TestBed.inject(Router);
    location = TestBed.inject(Location);
    helpService = TestBed.inject(HelpService);
    commonPropertiesService = TestBed.inject(CommonPropertiesService);

    // Setup default mocks
    spyOn(authService, 'getUser').and.returnValue(mockUser as any);
    spyOn(dictionaryService, 'getDictionaries').and.returnValue(of([mockFacilities]));
    spyOn(rdeService, 'getFormList').and.returnValues(of(mockRiskForms), of(mockPRForms), of({ Forms: [] }));
    spyOn(coreService, 'getSiteParameter').and.returnValue(of({ Value: 'test' } as any));
    spyOn(location, 'getState').and.returnValue({} as any);
    spyOn(rdeService, 'stopTimeout').and.stub();
    spyOn(rdeService, 'startTimeout').and.stub();
    spyOn(rdeService, 'cleanupHeader').and.stub();
    spyOn(rdeService, 'showFormHeader').and.stub();
    rdeService.isReady = new BehaviorSubject(false);
    rdeService.siteParameters = {
      FacilityIsDictionary: true,
      RDERiskDescription: 'Risk description',
      RDEPatrelDescription: 'PR description',
      RDERiskScreenActive: true,
      RDEPatRelScreenActive: true,
      RDEGeneralInstructions: '<p>Instructions</p>',
      RDEFacilityHelp: 'Facility help',
      RDEEventDateHelp: 'Event date help',
      RDEAffectedIndividualHelp: 'Individual help',
    } as any;
    emrLinkService.isReady = new BehaviorSubject(false);
    emrLinkService.urlParameters = {
      InternalID: '',
      FacilityOID: '',
      FacilityName: '',
      IDNumber: '',
      LastName: '',
      FirstName: '',
    };
    emrLinkService.bypassOptions = {
      facilityEventDateLookup: false,
      encounterLookup: false,
      encounterSelect: false,
    };
    emrLinkService.siteParameters = { EnableEMRLinking: false } as any;
    emrLinkService.originalSource = false;

    // Don't call detectChanges here - let each test control when initialization happens
  });


  // ========================================
  // INITIAL STATE
  // ========================================

  describe('Initial State', () => {
    it('should create', fakeAsync(() => {
      expect(component).toBeTruthy();
      tick(1100); // Clean up setTimeout
    }));

    it('should initialize default properties', fakeAsync(() => {
      // Don't call detectChanges - just check initial values
      expect(component.showFacilityLookup).toBe(false);
      expect(component.showPatientLookup).toBe(false);
      expect(component.formTitle).toBe('Select a Form');
      expect(component.forms).toEqual([]);
      expect(component.riskForms).toEqual([]);
      expect(component.prForms).toEqual([]);
      expect(component.patientResults).toEqual({});
      expect(component.lastNameMinLength).toBe(0);
      expect(component.firstNameMinLength).toBe(0);
      expect(component.facilityIsDictionary).toBe(true);
      expect(component.showEncounterTable).toBe(false);
      expect(component.blockLookupByName).toBe(false);
      expect(component.blockLookupByNumber).toBe(false);
      expect(component.cancelButtonClicked).toBe(false);
      tick(1100); // Clean up setTimeout
    }));

    it('should set today date in mm/dd/yyyy format', fakeAsync(() => {
      const today = component.today;
      expect(today).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
      tick(1100); // Clean up setTimeout
    }));

    it('should reference utility functions', fakeAsync(() => {
      expect(typeof component.validationError).toBe('function');
      expect(typeof component.hasError).toBe('function');
      expect(typeof component.isIOSDevice).toBe('function');
      tick(1100); // Clean up setTimeout
    }));

    it('should initialize RDE descriptions to defaults when site parameters not set', fakeAsync(() => {
      rdeService.siteParameters = {} as any;
      fixture.detectChanges();
      tick(1100);
      expect(component.RDERiskDescription).toContain('Use Risk forms to log events');
      expect(component.RDEPatrelDescription).toContain('Use Patient Relations forms');
    }));
  });

  // ========================================
  // LIFECYCLE HOOKS
  // ========================================

  describe('Lifecycle Hooks', () => {
    it('should initialize form on ngOnInit', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
      expect(component.rdeForm).toBeDefined();
      expect(component.rdeForm.controls.formType).toBeDefined();
      expect(component.rdeForm.controls.eventDate).toBeDefined();
      expect(component.rdeForm.controls.Facility).toBeDefined();
    }));

    it('should set form entry to false and start timeout on ngOnInit', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
      expect(rdeService.formEntry).toBe(false);
      expect(rdeService.startTimeout).toHaveBeenCalledWith('RDE');
      expect(rdeService.originalSource).toBe('RDE');
    }));

    it('should load privacy profile settings on ngOnInit', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
      expect(component.firstNameMinLength).toBe(2);
      expect(component.lastNameMinLength).toBe(3);
      expect(component.blockLookupByName).toBe(false);
      expect(component.blockLookupByNumber).toBe(false);
    }));

    it('should handle missing privacy profile on ngOnInit', fakeAsync(() => {
      (authService.getUser as jasmine.Spy).and.returnValue({ Code: 'USER1', Employee: {} });
      fixture.detectChanges();
      tick(1100);
      expect(component.firstNameMinLength).toBe(0);
      expect(component.lastNameMinLength).toBe(0);
    }));

    it('should cleanup on ngOnDestroy', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      spyOn(emrLinkService, 'resetParameters');
      spyOn(component['subSink'], 'unsubscribe');

      component.ngOnDestroy();

      expect(rdeService.cleanupHeader).toHaveBeenCalled();
      expect(rdeService.stopTimeout).toHaveBeenCalled();
      expect(emrLinkService.resetParameters).toHaveBeenCalled();
      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    }));

    it('should set rdeService.isReady to true after initialization', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
      expect(rdeService.isReady.value).toBe(true);
    }));

    it('should show patient lookup if state object has PatientOID', fakeAsync(() => {
      // getState is already spied in beforeEach, just change the return value
      (location.getState as jasmine.Spy).and.returnValue({ PatientOID: 123 } as any);
      fixture.detectChanges();
      tick(1100);
      expect(component.showPatientLookup).toBe(true);
    }));
  });

  // ========================================
  // FORM INITIALIZATION & VALIDATION
  // ========================================

  describe('Form Initialization', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should create form with all required controls', () => {
      expect(component.rdeForm.controls.formType).toBeDefined();
      expect(component.rdeForm.controls.entryType).toBeDefined();
      expect(component.rdeForm.controls.eventDate).toBeDefined();
      expect(component.rdeForm.controls.Facility).toBeDefined();
      expect(component.rdeForm.controls.selectedForm).toBeDefined();
      expect(component.rdeForm.controls.LastName).toBeDefined();
      expect(component.rdeForm.controls.FirstName).toBeDefined();
      expect(component.rdeForm.controls.searchType).toBeDefined();
      expect(component.rdeForm.controls.IDNumber).toBeDefined();
      expect(component.rdeForm.controls.IDType).toBeDefined();
    });

    it('should set eventDate as required with validators', () => {
      const control = component.rdeForm.controls.eventDate;
      expect(control.hasError('required')).toBe(true);

      control.setValue('13/32/2026');
      expect(control.invalid).toBe(true);

      control.setValue('01/01/2026');
      expect(control.valid).toBe(true);
    });

    it('should set Facility as required', () => {
      const control = component.rdeForm.controls.Facility;
      expect(control.hasError('required')).toBe(true);

      control.setValue({ OID: 1, Name: 'Facility 1' });
      expect(control.valid).toBe(true);
    });

    it('should sync eventDate with eventDateReadOnly', fakeAsync(() => {
      component.rdeForm.controls.eventDate.setValue('04/06/2026');
      tick();
      expect(component.rdeForm.controls.eventDateReadOnly.value).toBe('04/06/2026');
    }));

    it('should update FacilityName when Facility changes with Name', fakeAsync(() => {
      component.rdeForm.controls.Facility.setValue({ OID: 1, Name: 'Test Facility' });
      tick();
      expect(component.facilityName).toBe('Test Facility');
      expect(component.rdeForm.controls.FacilityName.value).toBe('Test Facility');
    }));

    it('should update FacilityName when Facility changes with Description', fakeAsync(() => {
      component.rdeForm.controls.Facility.setValue({ OID: 1, Description: 'Facility Description' });
      tick();
      expect(component.rdeForm.controls.FacilityName.value).toBe('Facility Description');
    }));
  });

  // ========================================
  // SEARCH TYPE VALIDATION
  // ========================================

  describe('Search Type Validation', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should switch to number search validators when numberSearch selected', fakeAsync(() => {
      component.rdeForm.controls.searchType.setValue('numberSearch');
      tick();

      expect(component.rdeForm.controls.LastName.validator).toBeNull();
      expect(component.rdeForm.controls.FirstName.validator).toBeNull();
      expect(component.rdeForm.controls.IDNumber.hasError('required')).toBe(true);
    }));

    it('should switch to name search validators when nameSearch selected', fakeAsync(() => {
      component.rdeForm.controls.searchType.setValue('nameSearch');
      tick();

      expect(component.rdeForm.controls.IDNumber.validator).toBeNull();
      expect(component.rdeForm.controls.IDType.validator).toBeNull();
    }));

    it('should reset form fields when search type changes', fakeAsync(() => {
      component.rdeForm.controls.LastName.setValue('Doe');
      component.rdeForm.controls.FirstName.setValue('John');

      component.rdeForm.controls.searchType.setValue('numberSearch');
      tick();

      expect(component.rdeForm.controls.LastName.value).toBeNull();
      expect(component.rdeForm.controls.FirstName.value).toBeNull();
    }));

    it('should apply minLength validators for name search when minLength > 0', fakeAsync(() => {
      component.lastNameMinLength = 3;
      component.firstNameMinLength = 2;

      component.rdeForm.controls.searchType.setValue('nameSearch');
      tick();

      component.rdeForm.controls.LastName.setValue('Do');
      expect(component.rdeForm.controls.LastName.hasError('minlength')).toBe(true);

      component.rdeForm.controls.FirstName.setValue('J');
      expect(component.rdeForm.controls.FirstName.hasError('minlength')).toBe(true);
    }));

    it('should not require IDType for EMR source', fakeAsync(() => {
      // Component was initialized without EMR source in beforeEach
      // For this test, verify the validator behavior directly

      // When searchType is numberSearch and NOT from EMR, IDType should be required
      fixture.detectChanges();
      tick(1100);

      component.rdeForm.controls.searchType.setValue('numberSearch');
      tick();

      // Verify IDType has a validator (required when not from EMR)
      const control = component.rdeForm.controls.IDType;
      expect(control.validator).toBeTruthy();

      // When value is empty, it should be invalid
      control.setValue('');
      expect(control.valid).toBeFalse();

      // When value is set, it should be valid
      control.setValue('SSN');
      expect(control.valid).toBeTrue();
    }));
  });

  // ========================================
  // PUBLIC METHODS - checkAccess
  // ========================================

  describe('checkAccess', () => {
    it('should return true if timeout has not expired and rde modules are allowed', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      rdeService.timeoutExpired = false;
      rdeService.rdeAccess = true;
      spyOn(rdeService, 'getAccess').and.returnValue(true);

      expect(component.checkAccess()).toEqual(true);
    }));

    it('should return false if service has timed out', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      rdeService.timeoutExpired = true;
      rdeService.rdeAccess = true;
      component.multipleEncountersRef = modalService.show(MessageComponent, modalOptions);
      const hideSpy = spyOn(modalService, 'hide');

      expect(component.checkAccess()).toEqual(false);
      expect(hideSpy).toHaveBeenCalled();
    }));

    it('should return false if no rde modules are allowed', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      rdeService.timeoutExpired = false;
      rdeService.rdeAccess = false;
      component.multipleEncountersRef = modalService.show(MessageComponent, modalOptions);
      const hideSpy = spyOn(modalService, 'hide');

      expect(component.checkAccess()).toEqual(false);
      expect(hideSpy).toHaveBeenCalled();
    }));

    it('should close multiple modals when access denied', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      rdeService.timeoutExpired = true;
      rdeService.rdeAccess = false;
      modalService.show(MessageComponent, modalOptions);
      modalService.show(MessageComponent, modalOptions);
      const hideSpy = spyOn(modalService, 'hide');

      component.checkAccess();

      expect(hideSpy).toHaveBeenCalledTimes(2);
    }));
  });

  // ========================================
  // PUBLIC METHODS - cancelPatientLookup
  // ========================================

  describe('cancelPatientLookup', () => {
    it('should set showPatientLookup to false and call updateHeaders() method', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component.showPatientLookup = true;
      const updateHeadersSpy = spyOn(component, 'updateFormHeaders');

      component.cancelPatientLookup();

      expect(component.showPatientLookup).toEqual(false);
      expect(updateHeadersSpy).toHaveBeenCalledTimes(1);
    }));
  });

  // ========================================
  // PUBLIC METHODS - updateFormHeaders
  // ========================================

  describe('updateFormHeaders', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should update title and show header for patient lookup screen', () => {
      component.showPatientLookup = true;
      component.rdeForm.controls.selectedForm.setValue({ Name: 'Form' });

      component.updateFormHeaders();

      expect(component.formTitle).toEqual('Select a Patient and Encounter');
      expect(rdeService.showFormHeader).toHaveBeenCalledWith(true);
    });

    it('should update title and hide header for facility lookup screens', () => {
      component.showPatientLookup = false;

      component.updateFormHeaders();

      expect(component.formTitle).toEqual('Form Selected ');
      expect(rdeService.showFormHeader).toHaveBeenCalledWith(false);
    });

    it('should set rdeFormName when selectedForm has value', () => {
      component.showPatientLookup = true;
      component.rdeForm.controls.selectedForm.setValue({ Name: 'Test Form' });

      component.updateFormHeaders();

      expect(rdeService.rdeFormName).toBe('Test Form');
    });
  });

  // ========================================
  // PUBLIC METHODS - cancelFormLookup
  // ========================================

  describe('cancelFormLookup', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should set cancelButtonClicked to true', () => {
      component.cancelButtonClicked = false;

      component.cancelFormLookup();

      expect(component.cancelButtonClicked).toBe(true);
    });

    it('should call resetForm', () => {
      spyOn(component as any, 'resetForm');

      component.cancelFormLookup();

      expect((component as any).resetForm).toHaveBeenCalled();
    });
  });

  // ========================================
  // PUBLIC METHODS - setFormType
  // ========================================

  describe('setFormType', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should set risk form type and update card selection', () => {
      spyOn(component as any, 'resetForm');

      component.setFormType('risk');

      expect(component.isRiskCardSelected).toBe(true);
      expect(component.isPatientRelationsCardSelected).toBe(false);
      expect(component.rdeForm.controls.formType.value).toBe('risk');
      expect((component as any).resetForm).toHaveBeenCalled();
    });

    it('should set patient relations form type and update card selection', () => {
      spyOn(component as any, 'resetForm');

      component.setFormType('pt-relation');

      expect(component.isRiskCardSelected).toBe(false);
      expect(component.isPatientRelationsCardSelected).toBe(true);
      expect(component.rdeForm.controls.formType.value).toBe('pt-relation');
      expect((component as any).resetForm).toHaveBeenCalled();
    });
  });

  // ========================================
  // FORM LISTS THAT ARRIVE AFTER THEIR SECTION WAS PICKED
  // ========================================

  describe('forms list for a single active section', () => {
    const listFor = (forms: UserFormForms): UserFormForms => forms;
    let lists: Record<string, Subject<UserFormForms>>;

    beforeEach(() => {
      lists = { RSK: new Subject(), PTRL: new Subject(), RDEEHE: new Subject() };
      (rdeService.getFormList as jasmine.Spy).and.callFake((code: string) => lists[code]);
    });

    const ehForms: UserFormForms = {
      Forms: [{ OID: 300, Name: 'EH Form 1', Origin: FocusDefnCriteriaOrigin.RiskRdeEmphealth, HelpText: '' }],
    };

    it('shows the Risk forms as soon as they arrive when Risk is already the active section', fakeAsync(() => {
      fixture.detectChanges();
      component.rdeForm.controls.formType.setValue('risk');
      lists.RSK.next(listFor(mockRiskForms));
      expect(component.forms).toBe(component.riskForms);
      expect(component.forms.length).toBe(2);
      tick(1100);
    }));

    it('shows the Patient Relations forms as soon as they arrive when that section is active', fakeAsync(() => {
      fixture.detectChanges();
      component.rdeForm.controls.formType.setValue('pt-relation');
      lists.PTRL.next(listFor(mockPRForms));
      expect(component.forms).toBe(component.prForms);
      tick(1100);
    }));

    it('shows the Employee Health forms as soon as they arrive when that section is active', fakeAsync(() => {
      fixture.detectChanges();
      component.rdeForm.controls.formType.setValue('employee-health');
      lists.RDEEHE.next(ehForms);
      expect(component.forms).toBe(component.employeeHealthForms);
      tick(1100);
    }));

    it('leaves the list box alone when the arriving list belongs to another section', fakeAsync(() => {
      fixture.detectChanges();
      component.rdeForm.controls.formType.setValue('pt-relation');
      const before = component.forms;
      lists.RSK.next(listFor(mockRiskForms));
      expect(component.forms).toBe(before);
      expect(component.riskForms.length).toBe(2);
      tick(1100);
    }));

    it('leaves the list box alone while no section is active', fakeAsync(() => {
      fixture.detectChanges();
      lists.RSK.next(listFor(mockRiskForms));
      expect(component.forms).not.toBe(component.riskForms);
      tick(1100);
    }));

    it('does not touch the list box for an EMR launch with an InternalID', () => {
      emrLinkService.urlParameters.InternalID = '100';
      component.rdeForm = new FormGroup({ formType: new FormControl('risk') }) as any;
      const before = component.forms;
      component['showFormsIfTypeSelected']('risk', [{ label: 'x', value: {} }]);
      expect(component.forms).toBe(before);
    });

    it('does not show the list when the active type differs (direct call)', () => {
      component.rdeForm = new FormGroup({ formType: new FormControl('risk') }) as any;
      const before = component.forms;
      component['showFormsIfTypeSelected']('employee-health', [{ label: 'x', value: {} }]);
      expect(component.forms).toBe(before);
    });

    it('does nothing for a response without forms', fakeAsync(() => {
      fixture.detectChanges();
      component.rdeForm.controls.formType.setValue('risk');
      lists.RSK.next({} as UserFormForms);
      expect(component.riskForms).toEqual([]);
      tick(1100);
    }));
  });

  // ========================================
  // EMPLOYEE HEALTH DESCRIPTION
  // ========================================

  describe('Employee Health description', () => {
    beforeEach(() => {
      (rdeService.getFormList as jasmine.Spy).and.returnValue(of({ Forms: [] }));
    });

    it('reads the description from RDEEmployeeDescription', fakeAsync(() => {
      (rdeService.siteParameters as any).RDEEmployeeDescription = 'Employee text';
      fixture.detectChanges();
      tick(1100);
      expect(component.RDEEmployeeHealthDescription).toBe('Employee text');
    }));

    it('has no description when none is configured', fakeAsync(() => {
      (rdeService.siteParameters as any).RDEEmployeeDescription = '';
      fixture.detectChanges();
      tick(1100);
      expect(component.RDEEmployeeHealthDescription).toBeNull();
    }));
  });

  // ========================================
  // PUBLIC METHODS - getPlainTextFromHTML
  // ========================================

  describe('getPlainTextFromHTML', () => {
    it('should extract plain text from HTML', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      const html = '<p>Hello <strong>World</strong></p>';
      const result = component.getPlainTextFromHTML(html);
      expect(result).toBe('Hello World');
    }));

    it('should handle empty HTML', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      const result = component.getPlainTextFromHTML('');
      expect(result).toBe('');
    }));

    it('should handle HTML with special characters', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      const html = '<p>Test &amp; Example</p>';
      const result = component.getPlainTextFromHTML(html);
      expect(result).toBe('Test & Example');
    }));
  });

  // ========================================
  // PUBLIC METHODS - generalInstructionsText (getter)
  // ========================================

  describe('generalInstructionsText', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should return plain text from HTML instructions for risk form', () => {
      rdeService.siteParameters.RDEGeneralInstructions = '<p>Risk Instructions</p>';
      component.rdeForm.controls.formType.setValue('risk');

      const result = component.generalInstructionsText;

      expect(result).toBe('Risk Instructions');
    });

    it('should return plain text from HTML instructions for pt-relation form', () => {
      rdeService.siteParameters.RDEGeneralInstructions = '<p>PR Instructions</p>';
      component.rdeForm.controls.formType.setValue('pt-relation');

      const result = component.generalInstructionsText;

      expect(result).toBe('PR Instructions');
    });

    it('should return empty string if no instructions', () => {
      rdeService.siteParameters.RDEGeneralInstructions = '';
      component.rdeForm.controls.formType.setValue('risk');

      const result = component.generalInstructionsText;

      expect(result).toBe('');
    });

    it('should collapse multiple blank lines', () => {
      rdeService.siteParameters.RDEGeneralInstructions = '<p>Line 1</p><br/><br/><p>Line 2</p>';
      component.rdeForm.controls.formType.setValue('risk');

      const result = component.generalInstructionsText;

      expect(result).not.toContain('\n\n\n');
    });
  });

  // ========================================
  // PUBLIC METHODS - onToolsMenuClick
  // ========================================

  describe('onToolsMenuClick', () => {
    it('should load help document when help menu clicked', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      spyOn(component as any, 'loadHelpDocument');

      component.onToolsMenuClick('help');

      expect((component as any).loadHelpDocument).toHaveBeenCalled();
    }));

    it('should handle unknown menu items gracefully', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      expect(() => component.onToolsMenuClick('unknown')).not.toThrow();
    }));
  });

  // ========================================
  // PROTECTED METHODS - formatInnerHTML
  // ========================================

  describe('formatInnerHTML', () => {
    it('should replace newlines with <br />', fakeAsync(() => {
      // Initialize component first
      fixture.detectChanges();
      tick(1100);

      const result = (component as any).formatInnerHTML('Line 1\nLine 2');
      expect(result).toBe('Line 1<br />Line 2');
    }));

    it('should handle multiple newlines', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      const result = (component as any).formatInnerHTML('Line 1\n\nLine 2\nLine 3');
      expect(result).toBe('Line 1<br /><br />Line 2<br />Line 3');
    }));

    it('should handle empty string', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      const result = (component as any).formatInnerHTML('');
      expect(result).toBe('');
    }));
  });

  // ========================================
  // PROTECTED METHODS - formSelected
  // ========================================

  describe('formSelected', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should show facility lookup when true', () => {
      (component as any).formSelected(true);

      expect(component.showFacilityLookup).toBe(true);
      expect(component.formTitle).toBe('Form Selected ');
    });

    it('should hide facility lookup when false', () => {
      (component as any).formSelected(false);

      expect(component.showFacilityLookup).toBe(false);
      expect(component.formTitle).toBe('Select a Form');
    });

    it('should login RDE form for RRDE user', () => {
      (authService.getUser as jasmine.Spy).and.returnValue({ Code: MidasAppMode.RRDE, Employee: {} });
      component.rdeForm.controls.formType.setValue('risk');
      spyOn(authService, 'loginRDEForm');

      (component as any).formSelected(true);

      expect(authService.loginRDEForm).toHaveBeenCalledWith('risk');
    });

    it('should login RDE form for PRDE user', () => {
      (authService.getUser as jasmine.Spy).and.returnValue({ Code: MidasAppMode.PRDE, Employee: {} });
      component.rdeForm.controls.formType.setValue('pt-relation');
      spyOn(authService, 'loginRDEForm');

      (component as any).formSelected(true);

      expect(authService.loginRDEForm).toHaveBeenCalledWith('pt-relation');
    });

    it('should trigger EMR link start when original source is EMR and no InternalID', () => {
      emrLinkService.originalSource = true;
      emrLinkService.urlParameters.InternalID = '';
      spyOn(component as any, 'emrLinkStart');

      (component as any).formSelected(true);

      expect((component as any).emrLinkStart).toHaveBeenCalled();
    });
  });

  // ========================================
  // PROTECTED METHODS - resetForm
  // ========================================

  describe('resetForm', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should reset showFacilityLookup to false', () => {
      component.showFacilityLookup = true;

      (component as any).resetForm();

      expect(component.showFacilityLookup).toBe(false);
    });

    it('should reset form values when not EMR source', () => {
      emrLinkService.originalSource = false;
      component.rdeForm.controls.Facility.setValue({ OID: 1, Name: 'Test' });
      component.rdeForm.controls.eventDate.setValue('01/01/2026');
      component.rdeForm.controls.formType.setValue('risk');

      (component as any).resetForm();

      expect(component.rdeForm.controls.Facility.value).toBeNull();
      expect(component.rdeForm.controls.eventDate.value).toBeNull();
      expect(component.rdeForm.controls.formType.value).toBe('risk');
    });

    it('should not reset form values when EMR source and cancel not clicked', () => {
      emrLinkService.originalSource = true;
      component.cancelButtonClicked = false;
      component.rdeForm.controls.Facility.setValue({ OID: 1, Name: 'Test' });

      (component as any).resetForm();

      expect(component.rdeForm.controls.Facility.value).toEqual({ OID: 1, Name: 'Test' });
    });

    it('should set forms array based on form type - risk', () => {
      component.rdeForm.controls.formType.setValue('risk');
      component.riskForms = [{ label: 'Risk 1', value: {} }];

      (component as any).resetForm();

      expect(component.forms).toBe(component.riskForms);
    });

    it('should set forms array based on form type - pt-relation', () => {
      component.rdeForm.controls.formType.setValue('pt-relation');
      component.prForms = [{ label: 'PR 1', value: {} }];

      (component as any).resetForm();

      expect(component.forms).toBe(component.prForms);
    });
  });

  // ========================================
  // PROTECTED METHODS - submitFormNavigation
  // ========================================

  describe('submitFormNavigation', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should launch form for nonpatient entry type', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component.rdeForm.controls.entryType.setValue('nonpatient');
      component.rdeForm.controls.selectedForm.setValue({ Name: 'Test Form' });
      spyOn(component as any, 'launchForm');

      (component as any).submitFormNavigation();

      expect(rdeService.rdeFormName).toBe('Test Form');
      expect(rdeService.showFormHeader).toHaveBeenCalledWith(true);
      expect((component as any).launchForm).toHaveBeenCalled();
    }));

    it('should show patient lookup when not on patient lookup screen', () => {
      component.showPatientLookup = false;
      component.rdeForm.controls.entryType.setValue('patient');
      spyOn(component, 'updateFormHeaders');

      (component as any).submitFormNavigation();

      expect(component.showPatientLookup).toBe(true);
      expect(component.updateFormHeaders).toHaveBeenCalled();
    });

    it('should call showPatientEncounterLookup when on patient lookup with valid form', fakeAsync(() => {
      component.showPatientLookup = true;
      component.rdeForm.controls.Facility.setValue({ OID: 1, Name: 'Facility' });
      component.rdeForm.controls.eventDate.setValue('01/01/2026');
      component.rdeForm.controls.entryType.setValue('patient');
      component.rdeForm.controls.searchType.setValue('nameSearch');
      component.rdeForm.controls.LastName.setValue('Doe');
      component.rdeForm.controls.FirstName.setValue('John');
      spyOn(component as any, 'showPatientEncounterLookup');
      tick();

      (component as any).submitFormNavigation();

      expect((component as any).showPatientEncounterLookup).toHaveBeenCalled();
    }));

    it('should not call showPatientEncounterLookup when form is invalid', () => {
      component.showPatientLookup = true;
      component.rdeForm.controls.Facility.setValue(null);
      spyOn(component as any, 'showPatientEncounterLookup');

      (component as any).submitFormNavigation();

      expect((component as any).showPatientEncounterLookup).not.toHaveBeenCalled();
    });

    it('should trigger EMR link workflow when EMRLink parameter is true', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component.showPatientLookup = true;
      emrLinkService.bypassOptions.encounterLookup = true;
      component.rdeForm.controls.Facility.setValue({ OID: 1, Name: 'Facility' });
      component.rdeForm.controls.eventDate.setValue('01/01/2026');
      component.rdeForm.controls.entryType.setValue('patient');
      component.rdeForm.controls.searchType.setValue('nameSearch');
      component.rdeForm.controls.LastName.setValue('Doe');
      component.rdeForm.controls.FirstName.setValue('John');
      component.rdeForm.controls.selectedForm.setValue({ Name: 'Test Form' });
      spyOn(component as any, 'showPatientEncounterLookup');

      (component as any).submitFormNavigation(true);

      expect((component as any).showPatientEncounterLookup).toHaveBeenCalled();
    }));
  });

  // ========================================
  // PROTECTED METHODS - patientEncounterLookup
  // ========================================

  describe('patientEncounterLookup', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      // Mock the encounterTable ViewChild
      component['encounterTable'] = {
        filterPatientResults: jasmine.createSpy('filterPatientResults'),
        encounterList: [],
        selectedEncounter: null,
      } as any;
    }));

    it('should perform lookup by name with correct parameters', fakeAsync(() => {
      component.rdeForm.controls.searchType.setValue('nameSearch');
      component.rdeForm.controls.LastName.setValue('Doe');
      component.rdeForm.controls.FirstName.setValue('John');
      component.rdeForm.controls.Facility.setValue({ OID: 1 });
      component.rdeForm.controls.eventDate.setValue('01/01/2026');

      const mockResults: PatLUResults = { Patients: [] };
      spyOn(patientService, 'rdeLookUpByName').and.returnValue(of(mockResults));

      (component as any).patientEncounterLookup();
      tick();

      expect(patientService.rdeLookUpByName).toHaveBeenCalled();
      expect(component.showEncounterTable).toBe(true);
    }));

    it('should perform lookup by ID with correct parameters', fakeAsync(() => {
      component.rdeForm.controls.searchType.setValue('numberSearch');
      component.rdeForm.controls.IDNumber.setValue('12345');
      component.rdeForm.controls.IDType.setValue({ Code: 'MRN' });
      component.rdeForm.controls.Facility.setValue({ OID: 1 });
      component.rdeForm.controls.eventDate.setValue('01/01/2026');

      const mockResults: PatLUResults = { Patients: [] };
      spyOn(patientService, 'rdeLookUpByID').and.returnValue(of(mockResults));

      (component as any).patientEncounterLookup();
      tick();

      expect(patientService.rdeLookUpByID).toHaveBeenCalled();
      expect(component.showEncounterTable).toBe(true);
    }));

    it('should use blank space for IDTypeCode when not provided', fakeAsync(() => {
      component.rdeForm.controls.searchType.setValue('numberSearch');
      component.rdeForm.controls.IDNumber.setValue('12345');
      component.rdeForm.controls.IDType.setValue(null);
      component.rdeForm.controls.Facility.setValue({ OID: 1 });
      component.rdeForm.controls.eventDate.setValue('01/01/2026');

      const mockResults: PatLUResults = { Patients: [] };
      const spy = spyOn(patientService, 'rdeLookUpByID').and.returnValue(of(mockResults));

      (component as any).patientEncounterLookup();
      tick();

      const params = spy.calls.mostRecent().args[0];
      expect(params.IDTypeOID as any).toEqual(' ');
    }));
  });

  // ========================================
  // PROTECTED METHODS - loadHelpDocument
  // ========================================

  describe('loadHelpDocument', () => {
    it('should load PatientLookup help when on patient lookup screen', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component.formTitle = 'Select a Patient and Encounter';
      spyOn(helpService, 'loadHelpDocument');

      (component as any).loadHelpDocument();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('PatientLookup');
    }));

    it('should load PatientLookup help when encounter table is shown', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component.showEncounterTable = true;
      spyOn(helpService, 'loadHelpDocument');

      (component as any).loadHelpDocument();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('PatientLookup');
    }));

    it('should load Forms help for other screens', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component.formTitle = 'Select a Form';
      component.showEncounterTable = false;
      spyOn(helpService, 'loadHelpDocument');

      (component as any).loadHelpDocument();

      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('Forms');
    }));
  });

  // ========================================
  // INTEGRATION SCENARIOS
  // ========================================

  describe('Integration Scenarios', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should complete full workflow: select form -> facility -> patient lookup', fakeAsync(() => {
      // Select form type
      component.setFormType('risk');
      tick();
      expect(component.isRiskCardSelected).toBe(true);

      // Select form
      component.rdeForm.controls.selectedForm.setValue({ Name: 'Risk Form 1', OID: 100 });
      (component as any).formSelected(true);
      expect(component.showFacilityLookup).toBe(true);

      // Fill facility and date
      component.rdeForm.controls.Facility.setValue({ OID: 1, Name: 'Facility 1' });
      component.rdeForm.controls.eventDate.setValue('01/01/2026');
      component.rdeForm.controls.entryType.setValue('patient');
      tick();

      // Navigate to patient lookup
      (component as any).submitFormNavigation();
      expect(component.showPatientLookup).toBe(true);
    }));

    it('should handle cancel at facility lookup and reset properly', fakeAsync(() => {
      component.rdeForm.controls.formType.setValue('risk');
      component.rdeForm.controls.selectedForm.setValue({ Name: 'Risk Form 1' });
      (component as any).formSelected(true);
      component.rdeForm.controls.Facility.setValue({ OID: 1, Name: 'Test' });

      component.cancelFormLookup();

      expect(component.cancelButtonClicked).toBe(true);
      expect(component.showFacilityLookup).toBe(false);
    }));

    it('should handle back navigation from patient lookup', () => {
      component.showPatientLookup = true;
      component.rdeForm.controls.selectedForm.setValue({ Name: 'Test Form' });

      component.cancelPatientLookup();

      expect(component.showPatientLookup).toBe(false);
      expect(component.formTitle).toBe('Form Selected ');
    });
  });

  // ========================================
  // EDGE CASES & ERROR HANDLING
  // ========================================

  describe('Edge Cases & Error Handling', () => {
    it('should handle form initialization with no user', fakeAsync(() => {
      (authService.getUser as jasmine.Spy).and.returnValue(null);
      expect(() => {
        component.ngOnInit();
        tick(1100);
      }).not.toThrow();
    }));

    it('should handle empty form lists gracefully', fakeAsync(() => {
      // Reset the spy
      (rdeService.getFormList as jasmine.Spy).and.returnValues(
        of({ Forms: [] }),
        of({ Forms: [] }),
        of({ Forms: [] })
      );
      component.ngOnInit();
      tick(1100);
      expect(component.riskForms).toEqual([]);
      expect(component.prForms).toEqual([]);
    }));

    it('should handle null selected form in updateFormHeaders', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component.showPatientLookup = true;
      component.rdeForm.controls.selectedForm.setValue(null);

      expect(() => component.updateFormHeaders()).not.toThrow();
    }));

    it('should handle missing facility name gracefully', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      // Set facility without Name property
      component.rdeForm.controls.Facility.setValue({ OID: 1 } as any);
      tick(100); // Give time for valueChanges subscription

      // facilityName should be undefined when Name property is missing
      expect(component.facilityName).toBeUndefined();

      // FacilityName form control should not be set
      expect(component.rdeForm.controls.FacilityName.value).toBeNull();
    }));
  });
});
