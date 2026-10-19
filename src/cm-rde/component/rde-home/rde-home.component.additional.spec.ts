/* eslint-disable @typescript-eslint/no-unused-vars */
/**
 * Additional comprehensive tests for RdeHomeComponent targeting maximum coverage
 * These tests cover previously untested methods and branches
 */
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { RdeHomeComponent } from './rde-home.component';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { Keepalive } from '@ng-idle/keepalive';
import { ListboxModule } from 'primeng/listbox';
import { Listbox } from 'primeng/listbox';
import { CmCoreModule } from 'src/cm-core/public_api';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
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
  UserFormForm,
  EmployeeService,
  NeonatalService,
  QMService,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { of, BehaviorSubject, throwError, Subject } from 'rxjs';
import { Router } from '@angular/router';
import { RdeService, RdeFormStateParameters } from 'src/cm-services/core/rde.service';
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

describe('RdeHomeComponent - Additional Coverage Tests', () => {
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
  });

  // ========================================
  // PRIVATE METHOD - addEmployeeToSession
  // ========================================

  describe('addEmployeeToSession', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should set Risk RDE employee for risk form type', () => {
      component.rdeForm.controls.formType.setValue('risk');
      const user = { ...mockUser, Employee: { OID: 123, Name: 'Test' } };
      (authService.getUser as jasmine.Spy).and.returnValue(user);
      spyOn(commonPropertiesService, 'setMidasUser');

      (component as any).addEmployeeToSession();

      expect(user.Employee.OID).toBe(0);
      expect(user.Employee.Name).toBe('Risk,RDE');
      expect(commonPropertiesService.setMidasUser).toHaveBeenCalledWith(jasmine.any(Object));
    });

    it('should set PTREL RDE employee for pt-relation form type', () => {
      component.rdeForm.controls.formType.setValue('pt-relation');
      const user = { ...mockUser, Employee: { OID: 456, Name: 'Test' } };
      (authService.getUser as jasmine.Spy).and.returnValue(user);
      spyOn(commonPropertiesService, 'setMidasUser');

      (component as any).addEmployeeToSession();

      expect(user.Employee.OID).toBe(0);
      expect(user.Employee.Name).toBe('PTREL,RDE');
      expect(commonPropertiesService.setMidasUser).toHaveBeenCalledWith(jasmine.any(Object));
    });
  });

  // ========================================
  // PRIVATE METHOD - getRdeFormParameters
  // ========================================

  describe('getRdeFormParameters', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should build RdeFormStateParameters with all fields', () => {
      component.rdeForm.controls.selectedForm.setValue({
        Name: 'Test Form',
        Origin: FocusDefnCriteriaOrigin.RiskManagement,
      });
      component.rdeForm.controls.searchType.setValue('nameSearch');
      component.rdeForm.controls.LastName.setValue('Doe');
      component.rdeForm.controls.FirstName.setValue('John');
      component.rdeForm.controls.IDNumber.setValue('');
      component.rdeForm.controls.IDType.setValue('');
      component.prForms = [{ label: 'PR1', value: {} }];
      component.riskForms = [{ label: 'Risk1', value: {} }];

      const result = (component as any).getRdeFormParameters(123, 456, '01/01/2026', 1, 789, 999);

      expect(result.PatientOID).toBe(123);
      expect(result.EncOID).toBe(456);
      expect(result.EventDate).toBe('01/01/2026');
      expect(result.FacilityOID).toBe(1);
      expect(result.FormName).toBe('Test Form');
      expect(result.FormOrigin).toBe(FocusDefnCriteriaOrigin.RiskManagement);
      expect(result.WorkOID).toBe(999);
      expect(result.SearchType).toBe('nameSearch');
      expect(result.LastNameSearch).toBe('Doe');
      expect(result.FirstNameSearch).toBe('John');
      expect(result.IDNumberSearch).toBe('');
      expect(result.IDTypeSearch).toBe('');
      expect(result.LockID).toBe(789);
      expect(result.PRForms).toBe(component.prForms);
      expect(result.RiskForms).toBe(component.riskForms);
    });

    it('should handle missing form controls gracefully', () => {
      component.rdeForm.controls.selectedForm.setValue({ Name: 'Form', Origin: 1 });
      // Don't set optional fields - after ngOnInit they're all truthy or empty string

      const result = (component as any).getRdeFormParameters(100, 200, '02/02/2026', 2, 0, 300);

      // All fields return their control values (empty string for unset)
      expect(result.SearchType).toBeFalsy(); // Could be null or ''
      expect(result.LastNameSearch).toBeFalsy();
      expect(result.FirstNameSearch).toBeFalsy();
      expect(result.IDNumberSearch).toBeFalsy();
      expect(result.IDTypeSearch).toBeFalsy();
    });
  });

  // ========================================
  // PRIVATE METHOD - navigateToFormEntry
  // ========================================

  describe('navigateToFormEntry', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should navigate to form when no lock message', fakeAsync(() => {
      component.rdeForm.controls.selectedForm.setValue({ OID: 100, Name: 'Test Form' });
      const initResponse: UserFormForm = {
        LockMessage: null,
        LockID: 123,
        WorkID: 456,
      } as any;
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(initResponse));
      spyOn(router, 'navigate');
      spyOn(rdeService, 'setFormStateParams');

      (component as any).navigateToFormEntry(100, 1, '01/01/2026', 200, 300);
      tick();

      expect(coreService.requestUserFormInit).toHaveBeenCalled();
      expect(rdeService.setFormStateParams).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/rde/forms', 100], { replaceUrl: true });
    }));

    it('should show modal when lock message exists', fakeAsync(() => {
      component.rdeForm.controls.selectedForm.setValue({ OID: 100, Name: 'Test Form' });
      const initResponse: UserFormForm = {
        LockMessage: 'Record is locked by another user',
        LockID: 0,
        WorkID: 0,
      } as any;
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(initResponse));
      spyOn(modalService, 'show').and.returnValue({ content: {} } as any);
      spyOn(router, 'navigate');

      (component as any).navigateToFormEntry(100, 1, '01/01/2026', 200, 300);
      tick();

      expect(modalService.show).toHaveBeenCalledWith(MessageComponent, jasmine.any(Object));
      expect(router.navigate).not.toHaveBeenCalled();
    }));

    it('should call requestUserFormInit with correct parameters', fakeAsync(() => {
      component.rdeForm.controls.selectedForm.setValue({ OID: 100, Name: 'Test Form' });
      const initResponse: UserFormForm = { LockMessage: null, LockID: 1, WorkID: 2 } as any;
      const spy = spyOn(coreService, 'requestUserFormInit').and.returnValue(of(initResponse));
      spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
      spyOn(rdeService, 'setFormStateParams');

      (component as any).navigateToFormEntry(100, 5, '03/03/2026', 10, 20);
      tick();

      const params = spy.calls.mostRecent().args[0];
      expect(params.PatientOID).toBe(10);
      expect(params.EncounterOID).toBe(20);
      expect(params.FormOID).toBe(100);
      expect(params.FacilityOID).toBe(5);
      expect(params.EventDate).toBe('03/03/2026');
      expect(params.EpisodeOID).toBe(0);
      expect(params.ProviderOID).toBe(0);
      expect(params.OrganizationOID).toBe(0);
      expect(params.WorkID).toBe(0);
    }));

    it('should handle null patient and encounter OIDs', fakeAsync(() => {
      component.rdeForm.controls.selectedForm.setValue({ OID: 100, Name: 'Test Form' });
      const initResponse: UserFormForm = { LockMessage: null, LockID: 1, WorkID: 2 } as any;
      spyOn(coreService, 'requestUserFormInit').and.returnValue(of(initResponse));
      spyOn(router, 'navigate');

      (component as any).navigateToFormEntry(100, 1, '01/01/2026', null, null);
      tick();

      expect(router.navigate).toHaveBeenCalled();
    }));
  });

  // ========================================
  // PROTECTED METHOD - launchForm
  // ========================================

  describe('launchForm', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      // Mock encounterTable
      component['encounterTable'] = {
        selectedEncounter: {
          PatOID: 100,
          EncOID: 200,
          Name: 'Patient Name',
          StartDate: '01/01/2026',
        },
        encounterList: [
          { PatOID: 100, EncOID: 200, Name: 'Patient Name', StartDate: '01/01/2026' },
        ],
      } as any;

      component.rdeForm.controls.selectedForm.setValue({ OID: 10, Name: 'Form' });
      component.rdeForm.controls.Facility.setValue({ OID: 1 });
      component.rdeForm.controls.eventDate.setValue('01/01/2026');
    }));

    it('should navigate directly for nonpatient entry type', fakeAsync(() => {
      component.rdeForm.controls.entryType.setValue('nonpatient');
      component['encounterTable'] = undefined;
      spyOn(component as any, 'navigateToFormEntry');

      (component as any).launchForm();
      tick();

      expect((component as any).navigateToFormEntry).toHaveBeenCalledWith(10, 1, '01/01/2026');
    }));

    it('should navigate directly when only one encounter for patient', fakeAsync(() => {
      component.rdeForm.controls.entryType.setValue('patient');
      spyOn(component as any, 'navigateToFormEntry');

      (component as any).launchForm();
      tick();

      expect((component as any).navigateToFormEntry).toHaveBeenCalledWith(10, 1, '01/01/2026', 100, 200);
    }));

    it('should show confirmation modal when multiple encounters for same patient', fakeAsync(() => {
      component.rdeForm.controls.entryType.setValue('patient');
      component['encounterTable'].encounterList = [
        { PatOID: 100, EncOID: 200, Name: 'Patient Name', StartDate: '01/01/2026' },
        { PatOID: 100, EncOID: 300, Name: 'Patient Name', StartDate: '02/01/2026' },
      ];
      spyOn(modalService, 'show').and.returnValue({ content: {} } as BsModalRef);

      (component as any).launchForm();

      expect(modalService.show).toHaveBeenCalledWith(MessageComponent, jasmine.any(Object));
    }));

    it('should navigate after user confirms multiple encounter selection', fakeAsync(() => {
      component.rdeForm.controls.entryType.setValue('patient');
      component['encounterTable'].encounterList = [
        { PatOID: 100, EncOID: 200, Name: 'Patient Name', StartDate: '01/01/2026' },
        { PatOID: 100, EncOID: 300, Name: 'Patient Name', StartDate: '02/01/2026' },
      ];

      const modalRef = {
        content: { formsaved: true, value: 'yes' },
      };
      spyOn(modalService, 'show').and.returnValue(modalRef as any);

      const onHiddenSubject = new Subject<any>();
      Object.defineProperty(modalService, 'onHidden', {
        get: () => onHiddenSubject,
        configurable: true,
      });

      spyOn(component as any, 'navigateToFormEntry');

      (component as any).launchForm();

      component.multipleEncountersRef = modalRef as any;
      onHiddenSubject.next(null);
      tick();

      expect((component as any).navigateToFormEntry).toHaveBeenCalledWith(10, 1, '01/01/2026', 100, 200);
    }));

    it('should not navigate when user cancels multiple encounter selection', fakeAsync(() => {
      component.rdeForm.controls.entryType.setValue('patient');
      component['encounterTable'].encounterList = [
        { PatOID: 100, EncOID: 200, Name: 'Patient Name', StartDate: '01/01/2026' },
        { PatOID: 100, EncOID: 300, Name: 'Patient Name', StartDate: '02/01/2026' },
      ];

      const modalRef = {
        content: { formsaved: true, value: 'no' },
      };
      spyOn(modalService, 'show').and.returnValue(modalRef as any);

      const onHiddenSubject = new Subject<any>();
      Object.defineProperty(modalService, 'onHidden', {
        get: () => onHiddenSubject,
        configurable: true,
      });

      spyOn(component as any, 'navigateToFormEntry');

      (component as any).launchForm();

      component.multipleEncountersRef = modalRef as any;
      onHiddenSubject.next(null);
      tick();

      expect((component as any).navigateToFormEntry).not.toHaveBeenCalled();
    }));

    it('should not navigate when modal is dismissed without saving', fakeAsync(() => {
      component.rdeForm.controls.entryType.setValue('patient');
      component['encounterTable'].encounterList = [
        { PatOID: 100, EncOID: 200, Name: 'Patient Name', StartDate: '01/01/2026' },
        { PatOID: 100, EncOID: 300, Name: 'Patient Name', StartDate: '02/01/2026' },
      ];

      const modalRef = {
        content: { formsaved: false, value: 'yes' },
      };
      spyOn(modalService, 'show').and.returnValue(modalRef as any);

      const onHiddenSubject = new Subject<any>();
      Object.defineProperty(modalService, 'onHidden', {
        get: () => onHiddenSubject,
        configurable: true,
      });

      spyOn(component as any, 'navigateToFormEntry');

      (component as any).launchForm();

      component.multipleEncountersRef = modalRef as any;
      onHiddenSubject.next(null);
      tick();

      expect((component as any).navigateToFormEntry).not.toHaveBeenCalled();
    }));
  });

  // ========================================
  // PRIVATE METHOD - handlePersistedForm
  // ========================================

  describe('handlePersistedForm', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should not process when state object has no FacilityOID', () => {
      const stateObject = { EventDate: '01/01/2026' } as any;
      spyOn(component as any, 'submitFormNavigation');

      (component as any).handlePersistedForm(stateObject);

      expect((component as any).submitFormNavigation).not.toHaveBeenCalled();
    });

    it('should not process when state object has no EventDate', () => {
      const stateObject = { FacilityOID: 1 } as any;
      spyOn(component as any, 'submitFormNavigation');

      (component as any).handlePersistedForm(stateObject);

      expect((component as any).submitFormNavigation).not.toHaveBeenCalled();
    });

    it('should restore risk form type from persisted state', () => {
      const stateObject: RdeFormStateParameters = {
        FacilityOID: 1,
        EventDate: '01/01/2026',
        FormOrigin: FocusDefnCriteriaOrigin.RiskManagement,
        FormOID: 100,
        RiskForms: mockRiskForms.Forms.map((f) => ({ label: f.Name, value: f })),
        PRForms: [],
      } as any;

      component.riskForms = mockRiskForms.Forms.map((f) => ({ label: f.Name, value: f }));
      component.prForms = [];

      (component as any).handlePersistedForm(stateObject);

      expect(component.formTypeName).toBe('risk');
      expect(component.rdeForm.controls.formType.value).toBe('risk');
      expect(component.forms).toBe(component.riskForms);
    });

    it('should restore pt-relation form type from persisted state', () => {
      const stateObject: RdeFormStateParameters = {
        FacilityOID: 2,
        EventDate: '02/02/2026',
        FormOrigin: FocusDefnCriteriaOrigin.PatientRelations,
        FormOID: 200,
        RiskForms: [],
        PRForms: mockPRForms.Forms.map((f) => ({ label: f.Name, value: f })),
      } as any;

      component.riskForms = [];
      component.prForms = mockPRForms.Forms.map((f) => ({ label: f.Name, value: f }));

      (component as any).handlePersistedForm(stateObject);

      expect(component.formTypeName).toBe('pt-relation');
      expect(component.rdeForm.controls.formType.value).toBe('pt-relation');
      expect(component.forms).toBe(component.prForms);
    });

    it('should restore patient lookup state when PatientOID exists', () => {
      const stateObject: RdeFormStateParameters = {
        FacilityOID: 1,
        EventDate: '01/01/2026',
        FormOrigin: FocusDefnCriteriaOrigin.RiskManagement,
        FormOID: 100,
        PatientOID: 500,
        SearchType: 'nameSearch',
        LastNameSearch: 'Smith',
        FirstNameSearch: 'Jane',
        RiskForms: component.riskForms,
        PRForms: component.prForms,
      } as any;

      component.riskForms = mockRiskForms.Forms.map((f) => ({ label: f.Name, value: f }));
      spyOn(component as any, 'submitFormNavigation');
      spyOn(component as any, 'showPatientEncounterLookup');

      (component as any).handlePersistedForm(stateObject);

      expect(component.rdeForm.controls.entryType.value).toBe('patient');
      expect((component as any).submitFormNavigation).toHaveBeenCalled();
      expect(component.rdeForm.controls.searchType.value).toBe('nameSearch');
      expect(component.rdeForm.controls.LastName.value).toBe('Smith');
      expect(component.rdeForm.controls.FirstName.value).toBe('Jane');
      expect((component as any).showPatientEncounterLookup).toHaveBeenCalled();
    });

    it('should restore number search state', () => {
      const stateObject: RdeFormStateParameters = {
        FacilityOID: 1,
        EventDate: '01/01/2026',
        FormOrigin: FocusDefnCriteriaOrigin.RiskManagement,
        FormOID: 100,
        PatientOID: 500,
        SearchType: 'numberSearch',
        IDNumberSearch: '12345',
        IDTypeSearch: { Code: 'MRN' } as any,
        RiskForms: component.riskForms,
        PRForms: component.prForms,
      } as any;

      component.riskForms = mockRiskForms.Forms.map((f) => ({ label: f.Name, value: f }));
      spyOn(component as any, 'showPatientEncounterLookup');

      (component as any).handlePersistedForm(stateObject);

      expect(component.rdeForm.controls.searchType.value).toBe('numberSearch');
      expect(component.rdeForm.controls.IDNumber.value).toBe('12345');
      expect(component.rdeForm.controls.IDType.value).toEqual({ Code: 'MRN' });
    });

    it('should restore nonpatient entry type when no PatientOID', () => {
      const stateObject: RdeFormStateParameters = {
        FacilityOID: 1,
        EventDate: '01/01/2026',
        FormOrigin: FocusDefnCriteriaOrigin.RiskManagement,
        FormOID: 100,
        RiskForms: component.riskForms,
        PRForms: component.prForms,
      } as any;

      component.riskForms = mockRiskForms.Forms.map((f) => ({ label: f.Name, value: f }));

      (component as any).handlePersistedForm(stateObject);

      expect(component.rdeForm.controls.entryType.value).toBe('nonpatient');
    });

    it('should restore selected form', () => {
      const stateObject: RdeFormStateParameters = {
        FacilityOID: 1,
        EventDate: '01/01/2026',
        FormOrigin: FocusDefnCriteriaOrigin.RiskManagement,
        FormOID: 100,
        RiskForms: mockRiskForms.Forms.map((f) => ({ label: f.Name, value: f })),
        PRForms: [],
      } as any;

      component.riskForms = mockRiskForms.Forms.map((f) => ({ label: f.Name, value: f }));
      spyOn(component as any, 'formSelected');

      (component as any).handlePersistedForm(stateObject);

      expect(component.rdeForm.controls.selectedForm.value).toEqual(mockRiskForms.Forms[0]);
      expect((component as any).formSelected).toHaveBeenCalledWith(true);
    });

    it('should use state forms when component forms are empty', () => {
      const stateForms = [{ label: 'State Form', value: { OID: 999, Name: 'State Form' } }];
      const stateObject: RdeFormStateParameters = {
        FacilityOID: 1,
        EventDate: '01/01/2026',
        FormOrigin: FocusDefnCriteriaOrigin.PatientRelations,
        FormOID: 999,
        RiskForms: [],
        PRForms: stateForms,
      } as any;

      component.riskForms = [];
      component.prForms = [];

      (component as any).handlePersistedForm(stateObject);

      expect(component.forms).toBe(stateForms);
    });
  });

  // ========================================
  // PRIVATE METHOD - autoCompleteForm
  // ========================================

  describe('autoCompleteForm', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should auto-fill facility from URL parameters', () => {
      emrLinkService.urlParameters.FacilityOID = '1';
      spyOn(component as any, 'emrLinkStart');

      (component as any).autoCompleteForm();

      expect(component.rdeForm.controls.Facility.value).toEqual(component.parsedFacilities[0]);
      expect(component.rdeForm.controls.FacilityName.value).toBe('Facility 1');
    });

    it('should set event date and entry type when facility found', () => {
      emrLinkService.urlParameters.FacilityOID = '2';
      component.today = '04/06/2026';
      spyOn(component as any, 'emrLinkStart');

      (component as any).autoCompleteForm();

      expect(component.rdeForm.controls.eventDate.value).toBe('04/06/2026');
      expect(component.rdeForm.controls.entryType.value).toBe('patient');
    });

    it('should not set event date when facility not found', () => {
      emrLinkService.urlParameters.FacilityOID = '999';
      spyOn(component as any, 'emrLinkStart');

      (component as any).autoCompleteForm();

      // Form controls are initialized to empty string, not null
      expect(component.rdeForm.controls.eventDate.value).toBeFalsy();
      expect(component.rdeForm.controls.entryType.value).toBeFalsy();
    });

    it('should auto-fill last name and first name from URL', () => {
      emrLinkService.urlParameters.FacilityOID = '1';
      emrLinkService.urlParameters.LastName = 'Doe';
      emrLinkService.urlParameters.FirstName = 'John';
      spyOn(component as any, 'emrLinkStart');

      (component as any).autoCompleteForm();

      expect(component.rdeForm.controls.searchType.value).toBe('nameSearch');
      expect(component.rdeForm.controls.LastName.value).toBe('Doe');
      expect(component.rdeForm.controls.FirstName.value).toBe('John');
    });

    it('should auto-fill ID number from URL', () => {
      emrLinkService.urlParameters.FacilityOID = '1';
      emrLinkService.urlParameters.IDNumber = '12345';
      spyOn(component as any, 'emrLinkStart');

      (component as any).autoCompleteForm();

      expect(component.rdeForm.controls.searchType.value).toBe('numberSearch');
      expect(component.rdeForm.controls.IDNumber.value).toBe('12345');
    });

    it('should call emrLinkStart after auto-completion', () => {
      emrLinkService.urlParameters.FacilityOID = '1';
      spyOn(component as any, 'emrLinkStart');

      (component as any).autoCompleteForm();

      expect((component as any).emrLinkStart).toHaveBeenCalled();
    });
  });

  // ========================================
  // PRIVATE METHOD - emrLinkStart
  // ========================================

  describe('emrLinkStart', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should bypass facility lookup when conditions met', () => {
      component.showFacilityLookup = true;
      component.rdeForm.controls.Facility.setValue({ OID: 1, Name: 'Facility' });
      emrLinkService.bypassOptions.facilityEventDateLookup = true;
      spyOn(component as any, 'submitFormNavigation');

      (component as any).emrLinkStart();

      expect(component.showPatientLookup).toBe(true);
      expect((component as any).submitFormNavigation).toHaveBeenCalledWith(true);
    });

    it('should not bypass when showFacilityLookup is false', () => {
      component.showFacilityLookup = false;
      emrLinkService.bypassOptions.facilityEventDateLookup = true;
      spyOn(component as any, 'submitFormNavigation');

      (component as any).emrLinkStart();

      expect(component.showPatientLookup).toBe(false);
      expect((component as any).submitFormNavigation).not.toHaveBeenCalled();
    });

    it('should not bypass when facility has errors', () => {
      component.showFacilityLookup = true;
      component.rdeForm.controls.Facility.setValue(null);
      emrLinkService.bypassOptions.facilityEventDateLookup = true;
      spyOn(component as any, 'submitFormNavigation');

      (component as any).emrLinkStart();

      expect(component.showPatientLookup).toBe(false);
      expect((component as any).submitFormNavigation).not.toHaveBeenCalled();
    });

    it('should not bypass when bypass option is false', () => {
      component.showFacilityLookup = true;
      component.rdeForm.controls.Facility.setValue({ OID: 1, Name: 'Facility' });
      emrLinkService.bypassOptions.facilityEventDateLookup = false;
      spyOn(component as any, 'submitFormNavigation');

      (component as any).emrLinkStart();

      expect(component.showPatientLookup).toBe(false);
      expect((component as any).submitFormNavigation).not.toHaveBeenCalled();
    });
  });

  // ========================================
  // PROTECTED METHOD - showPatientEncounterLookup
  // ========================================

  describe('showPatientEncounterLookup', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component['encounterTable'] = {
        encounterList: [],
        selectedEncounter: null,
      } as any;
    }));

    it('should call patientEncounterLookup', () => {
      spyOn(component as any, 'patientEncounterLookup');

      (component as any).showPatientEncounterLookup();

      expect((component as any).patientEncounterLookup).toHaveBeenCalled();
    });

    it('should auto-select when one encounter and bypass enabled', fakeAsync(() => {
      emrLinkService.bypassOptions.encounterSelect = true;
      component['encounterTable'].encounterList = [
        { PatOID: 100, EncOID: 200, Name: 'Patient', StartDate: '01/01/2026' },
      ];
      spyOn(component as any, 'patientEncounterLookup');
      spyOn(component as any, 'launchForm');

      (component as any).showPatientEncounterLookup();
      tick(1000);

      expect(component['encounterTable'].selectedEncounter).toEqual(component['encounterTable'].encounterList[0]);
      expect((component as any).launchForm).toHaveBeenCalled();
    }));

    it('should not auto-select when multiple encounters', fakeAsync(() => {
      emrLinkService.bypassOptions.encounterSelect = true;
      component['encounterTable'].encounterList = [
        { PatOID: 100, EncOID: 200, Name: 'Patient', StartDate: '01/01/2026' },
        { PatOID: 100, EncOID: 300, Name: 'Patient', StartDate: '02/01/2026' },
      ];
      spyOn(component as any, 'patientEncounterLookup');
      spyOn(component as any, 'launchForm');

      (component as any).showPatientEncounterLookup();
      tick(1000);

      expect((component as any).launchForm).not.toHaveBeenCalled();
    }));

    it('should not auto-select when bypass disabled', fakeAsync(() => {
      emrLinkService.bypassOptions.encounterSelect = false;
      component['encounterTable'].encounterList = [
        { PatOID: 100, EncOID: 200, Name: 'Patient', StartDate: '01/01/2026' },
      ];
      spyOn(component as any, 'patientEncounterLookup');
      spyOn(component as any, 'launchForm');

      (component as any).showPatientEncounterLookup();
      tick(1000);

      expect((component as any).launchForm).not.toHaveBeenCalled();
    }));
  });

  // ========================================
  // FORM SUBSCRIPTIONS & INITIALIZATION
  // ========================================

  describe('Form Subscriptions & ngOnInit Details', () => {
    it('should load and parse facilities from dictionary', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      expect(component.facilities).toBeDefined();
      expect(component.parsedFacilities).toBeDefined();
      expect(component.facilityDropdown).toBeDefined();
      expect(component.facilityDropdown.length).toBe(2);
      expect(component.facilityDropdown[0].key).toBe(1);
      expect(component.facilityDropdown[0].text).toBe('Facility 1');
    }));

    it('should pre-select form when InternalID matches Risk form OID', fakeAsync(() => {
      emrLinkService.urlParameters.InternalID = '100';
      spyOn(component as any, 'formSelected');

      fixture.detectChanges();
      tick(1100);

      expect(component.rdeForm.controls.selectedForm.value).toEqual(mockRiskForms.Forms[0]);
      expect(component.rdeForm.controls.formType.value).toBe('risk');
      expect((component as any).formSelected).toHaveBeenCalledWith(true);
    }));

    it('should pre-select form when InternalID matches PR form OID', fakeAsync(() => {
      emrLinkService.urlParameters.InternalID = '200';
      spyOn(component as any, 'formSelected');

      fixture.detectChanges();
      tick(1100);

      expect(component.rdeForm.controls.selectedForm.value).toEqual(mockPRForms.Forms[0]);
      expect(component.rdeForm.controls.formType.value).toBe('pt-relation');
      expect((component as any).formSelected).toHaveBeenCalledWith(true);
    }));

    it('should handle form list errors gracefully', fakeAsync(() => {
      (rdeService.getFormList as jasmine.Spy).and.returnValues(
        throwError({ error: 'error' }),
        of(mockPRForms),
        of({ Forms: [] })
      );
      spyOn(console, 'log');

      fixture.detectChanges();
      tick(1100);

      expect(console.log).toHaveBeenCalledWith({ error: 'error' });
    }));

    it('should set singleFormType and reset form when only one module available', fakeAsync(() => {
      rdeService.singleFormType = 'risk';
      emrLinkService.urlParameters.InternalID = '';
      spyOn(component as any, 'resetForm');

      fixture.detectChanges();
      tick(1100);

      expect(component.rdeForm.controls.formType.value).toBe('risk');
      expect((component as any).resetForm).toHaveBeenCalled();
    }));

    it('should not reset form when InternalID exists and singleFormType set', fakeAsync(() => {
      rdeService.singleFormType = 'risk';
      emrLinkService.urlParameters.InternalID = '100';
      spyOn(component as any, 'resetForm');

      fixture.detectChanges();
      tick(1100);

      expect((component as any).resetForm).not.toHaveBeenCalled();
    }));

    it('should enable EMR linking when isReady fires and EnableEMRLinking is true', fakeAsync(() => {
      emrLinkService.siteParameters.EnableEMRLinking = true;
      emrLinkService.originalSource = true;
      spyOn(component as any, 'autoCompleteForm');

      fixture.detectChanges();
      tick(500);

      emrLinkService.isReady.next(true);
      tick(600);

      expect((component as any).autoCompleteForm).toHaveBeenCalled();
    }));

    it('should override privacy profile for RRDE with URL params', fakeAsync(() => {
      emrLinkService.siteParameters.EnableEMRLinking = true;
      emrLinkService.urlParameters.IDNumber = '123';
      (authService.getUser as jasmine.Spy).and.returnValue({
        Code: 'RRDE',
        Employee: {},
        PrivacyProfile: {
          BlockLookupByName: true,
          BlockLookupByNumber: true,
        },
      });

      fixture.detectChanges();
      tick(500);

      emrLinkService.isReady.next(true);
      tick(600);

      expect(component.blockLookupByName).toBe(false);
      expect(component.blockLookupByNumber).toBe(false);
    }));

    it('should set originalSource to EMR when emrLinkingService has originalSource', fakeAsync(() => {
      emrLinkService.siteParameters.EnableEMRLinking = true;
      emrLinkService.originalSource = true;

      fixture.detectChanges();
      tick(500);

      emrLinkService.isReady.next(true);
      tick(600);

      expect(rdeService.originalSource).toBe('EMR');
    }));

    it('should remove IDType validators for EMR source', fakeAsync(() => {
      emrLinkService.siteParameters.EnableEMRLinking = true;
      emrLinkService.originalSource = true;

      fixture.detectChanges();
      tick(500);

      emrLinkService.isReady.next(true);
      tick(600);

      expect(component.rdeForm.controls.IDType.validator).toBeNull();
      expect(component.rdeForm.controls.IDType.errors).toBeNull();
    }));

    it('should set card selection based on site parameters', fakeAsync(() => {
      rdeService.siteParameters.RDERiskScreenActive = true;
      rdeService.siteParameters.RDEPatRelScreenActive = false;

      fixture.detectChanges();
      tick(1100);

      expect(component.isRiskCardSelected).toBe(true);
      expect(component.isPatientRelationsCardSelected).toBe(false);
    }));

    it('should set both cards unselected when both active', fakeAsync(() => {
      rdeService.siteParameters.RDERiskScreenActive = true;
      rdeService.siteParameters.RDEPatRelScreenActive = true;

      fixture.detectChanges();
      tick(1100);

      expect(component.isRiskCardSelected).toBe(false);
      expect(component.isPatientRelationsCardSelected).toBe(false);
    }));

    it('should set PatRel card selected when only PatRel active', fakeAsync(() => {
      rdeService.siteParameters.RDERiskScreenActive = false;
      rdeService.siteParameters.RDEPatRelScreenActive = true;

      fixture.detectChanges();
      tick(1100);

      expect(component.isRiskCardSelected).toBe(false);
      expect(component.isPatientRelationsCardSelected).toBe(true);
    }));
  });

  // ========================================
  // RESETFORM WITH LISTBOX
  // ========================================

  describe('resetForm with listbox', () => {
    beforeEach(fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);
    }));

    it('should reset listbox when it exists', () => {
      const mockListbox = jasmine.createSpyObj('Listbox', ['resetFilter', 'writeValue']);
      component.rdeListbox = mockListbox;
      component.rdeForm.controls.formType.setValue('risk');

      (component as any).resetForm();

      expect(mockListbox.resetFilter).toHaveBeenCalled();
      expect(mockListbox.writeValue).toHaveBeenCalledWith(null);
    });

    it('should not error when listbox is undefined', () => {
      component.rdeListbox = undefined;
      component.rdeForm.controls.formType.setValue('risk');

      expect(() => (component as any).resetForm()).not.toThrow();
    });

    it('should reset form when cancel button clicked with EMR source', () => {
      emrLinkService.originalSource = true;
      component.cancelButtonClicked = true;
      component.rdeForm.controls.Facility.setValue({ OID: 1, Name: 'Test' });
      component.rdeForm.controls.formType.setValue('risk');

      (component as any).resetForm();

      expect(component.rdeForm.controls.Facility.value).toBeNull();
    });
  });

  // ========================================
  // EDGE CASES
  // ========================================

  describe('Additional Edge Cases', () => {
    it('should handle undefined selected facility in handlePersistedForm', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      const stateObject: RdeFormStateParameters = {
        FacilityOID: 9999, // Non-existent facility
        EventDate: '01/01/2026',
        FormOrigin: FocusDefnCriteriaOrigin.RiskManagement,
        FormOID: 100,
        RiskForms: [],
        PRForms: [],
      } as any;

      expect(() => (component as any).handlePersistedForm(stateObject)).not.toThrow();
    }));

    it('should handle undefined selected form in handlePersistedForm', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      const stateObject: RdeFormStateParameters = {
        FacilityOID: 1,
        EventDate: '01/01/2026',
        FormOrigin: FocusDefnCriteriaOrigin.RiskManagement,
        FormOID: 9999, // Non-existent form
        RiskForms: [],
        PRForms: [],
      } as any;

      component.riskForms = mockRiskForms.Forms.map((f) => ({ label: f.Name, value: f }));

      expect(() => (component as any).handlePersistedForm(stateObject)).not.toThrow();
      expect(component.rdeForm.controls.selectedForm.value).toBeUndefined();
    }));

    it('should handle HTTP error in navigateToFormEntry', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component.rdeForm.controls.selectedForm.setValue({ OID: 100, Name: 'Test Form' });
      spyOn(coreService, 'requestUserFormInit').and.returnValue(throwError(() => ({ error: 'Server error' })));
      spyOn(router, 'navigate');

      // HTTP errors in observables don't throw immediately - they need error handling
      (component as any).navigateToFormEntry(100, 1, '01/01/2026', 200, 300);

      // The error will be unhandled, but it won't throw synchronously
      expect(() => tick()).toThrow();
    }));

    it('should handle missing encounter table in launchForm for nonpatient', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component.rdeForm.controls.entryType.setValue('nonpatient');
      component.rdeForm.controls.selectedForm.setValue({ OID: 10, Name: 'Form' });
      component.rdeForm.controls.Facility.setValue({ OID: 1 });
      component.rdeForm.controls.eventDate.setValue('01/01/2026');
      component['encounterTable'] = undefined;
      spyOn(component as any, 'navigateToFormEntry');

      // For nonpatient, encounterTable is not checked
      (component as any).launchForm();
      tick();

      expect((component as any).navigateToFormEntry).toHaveBeenCalledWith(10, 1, '01/01/2026');
    }));

    it('should handle empty generalInstructionsText when formType is not set', fakeAsync(() => {
      fixture.detectChanges();
      tick(1100);

      component.rdeForm.controls.formType.setValue(null);

      const result = component.generalInstructionsText;

      expect(result).toBe('');
    }));
  });
});
