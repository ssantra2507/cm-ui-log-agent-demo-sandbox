import { DatePipe, Location } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { TypeaheadModule } from 'ngx-bootstrap/typeahead';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule } from 'ngx-toastr';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  EncounterService as ApiEncounterService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  RegistrationService as ApiRegistrationService,
  RiskService as ApiRiskService,
} from 'projects/cm-midas-api';
import {
  AccessLogService,
  AuthenticationService,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
  RegistrationService,
} from 'src/cm-services/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { EmergencyRoomComponent } from './emergency-room.component';

describe('EmergencyRoomComponent', () => {
  let component: EmergencyRoomComponent;
  let fixture: ComponentFixture<EmergencyRoomComponent>;

  const pillCloseEvent = new Subject<any>();

  const openItemsServiceMock = {
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(false),
    pillCloseEvent,
    setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue(false),
    getItem: jasmine.createSpy('getItem').and.returnValue({ componentKey: '', route: '' }),
    cmItemList: { OpenItems: [{ route: '', componentKey: '' }] },
    cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false),
  };

  const emergencyRoomResponse = {
    Data: {
      OID: 1,
      EncounterOID: 1,
      PatientOID: 1,
      StartDate: '01/01/2026',
      StartTime: '10:00',
      EndDate: '',
      EndTime: '',
      ElapsedTime: '',
      DischargeDiagnosis: [],
      LockID: 0,
      LockMessage: '',
      ExtScreenID: '',
    },
    ExtScreenData: {},
    SaveOnly: 1,
  };

  const encounterServiceMock = {
    getEmergencyRoom: jasmine.createSpy('getEmergencyRoom').and.returnValue(of(emergencyRoomResponse)),
    setEmergencyRoom: jasmine.createSpy('setEmergencyRoom').and.returnValue(of(5)),
  };

  const dictionaryServiceMock = {
    getDictionaries: jasmine.createSpy('getDictionaries').and.returnValue(of([])),
    getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of({ Results: { Dict: [] } })),
  };

  const authenticationServiceMock = {
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(false),
    cmFunctions: { getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('ERE') },
    getAuthUser: jasmine.createSpy('getAuthUser').and.returnValue({ UserOID: 1 }),
    authUser: { UserOID: 1 },
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(false),
  };

  const patientServiceMock = {
    clearPatient: jasmine.createSpy('clearPatient'),
    setPatient: jasmine.createSpy('setPatient'),
    expanded: false,
  };

  const coreServiceMock = {
    setCommonCodes: jasmine.createSpy('setCommonCodes'),
    countOfDocument: { set: jasmine.createSpy('set') },
    listOfDocument: { set: jasmine.createSpy('set') },
  };

  const registrationServiceMock = {
    getPatientRegistration: jasmine.createSpy('getPatientRegistration').and.returnValue(of({ Data: null })),
  };

  const spinnerMock = { show: jasmine.createSpy('show'), hide: jasmine.createSpy('hide') };
  const lockingServiceMock = { removeLock: jasmine.createSpy('removeLock'), lockRecord: jasmine.createSpy('lockRecord').and.returnValue(of(null)) };
  const accessLogServiceMock = { addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of({})), setAccessLogAction: jasmine.createSpy('setAccessLogAction') };
  const helpServiceMock = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };

  const rulesServiceMock = {
    setValidationDisplayStatus: jasmine.createSpy('setValidationDisplayStatus'),
    setclikedsaveformStatus: jasmine.createSpy('setclikedsaveformStatus'),
    hasMandatoryField: jasmine.createSpy('hasMandatoryField').and.returnValue(false),
    getInterQualValue: jasmine.createSpy('getInterQualValue').and.returnValue(of()),
  };

  const fieldRulesServiceMock = { getFieldRules: jasmine.createSpy('getFieldRules').and.returnValue(of([])), userFieldLoaded$: new BehaviorSubject<boolean>(false), showRules$: new BehaviorSubject<boolean>(false) };
  const loaderServiceMock = { isLoading: new BehaviorSubject<boolean>(false) };
  const toastServiceMock = { successToast: jasmine.createSpy('successToast'), ErrorToast: jasmine.createSpy('ErrorToast'), genericToast: jasmine.createSpy('genericToast') };

  const uiControlComponentServiceMock = {
    GenericUF: new Subject<boolean>(),
    UIControlValueChanges: new Subject<[string, unknown]>(),
    saveOrTabDeferGeneric: new Subject<boolean>(),
    formPatchCompleted: { set: jasmine.createSpy('set') },
    clearUIControlList: jasmine.createSpy('clearUIControlList'),
  };

  const commonPropertiesServiceMock = { getModuleCPTCopyrightNotice: jasmine.createSpy('getModuleCPTCopyrightNotice').and.returnValue(of('')) };

  const sidebarCommentServiceMock = {
    setCommentSidebarStatus: jasmine.createSpy('setCommentSidebarStatus'),
    setDocumentSidebarStatus: jasmine.createSpy('setDocumentSidebarStatus'),
    getCommentSidebarStatus: jasmine.createSpy('getCommentSidebarStatus').and.returnValue(new BehaviorSubject<boolean>(false)),
    getDocumentSidebarStatus: jasmine.createSpy('getDocumentSidebarStatus').and.returnValue(new BehaviorSubject<boolean>(false)),
    setCommentDetails: jasmine.createSpy('setCommentDetails'),
    setDocumentDetails: jasmine.createSpy('setDocumentDetails'),
    getCommentDetails: jasmine.createSpy('getCommentDetails').and.returnValue(new BehaviorSubject<any>(null)),
  };

  const documentServiceMock = {
    documentCount: jasmine.createSpy('documentCount').and.returnValue(of(0)),
    documentGenerateList: jasmine.createSpy('documentGenerateList').and.returnValue(of({ Items: [] })),
  };

  const locationMock = { go: jasmine.createSpy('go') };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    routeReuseStrategy: { shouldReuseRoute: null as any },
    url: '#/encounter/emergencyroom/ERE/1/1',
    events: of(),
  };

  const cdMock = { markForCheck: jasmine.createSpy('markForCheck'), detectChanges: jasmine.createSpy('detectChanges') };

  beforeEach(async () => {
    // Reset shared module-level spy history so call assertions don't leak across tests/files.
    encounterServiceMock.getEmergencyRoom.calls.reset();
    encounterServiceMock.setEmergencyRoom.calls.reset();
    encounterServiceMock.getEmergencyRoom.and.returnValue(of(emergencyRoomResponse));
    encounterServiceMock.setEmergencyRoom.and.returnValue(of(5));

    await TestBed.overrideComponent(EmergencyRoomComponent, {
      set: { template: '<div></div>' },
    }).configureTestingModule({
      imports: [
        EmergencyRoomComponent,
        ReactiveFormsModule, FormsModule, HttpClientTestingModule, RouterTestingModule,
        ToastrModule.forRoot({ positionClass: 'toast-bottom-center', preventDuplicates: true, timeOut: 4000, closeButton: true, tapToDismiss: true }),
        NgIdleKeepaliveModule.forRoot(), TypeaheadModule.forRoot(), TooltipModule.forRoot(),
      ],
      providers: [
        UntypedFormBuilder, CMValidators, BsModalService, BsModalRef, DatePipe, Utilities,
        ApiRegistrationService, ApiPatientService, ApiCoreService, ApiAuthService, ApiHelpService, ApiEncounterService, ApiRiskService,
        { provide: OpenitemsService, useValue: openItemsServiceMock },
        { provide: EncounterService, useValue: encounterServiceMock },
        { provide: DictionaryService, useValue: dictionaryServiceMock },
        { provide: AuthenticationService, useValue: authenticationServiceMock },
        { provide: PatientService, useValue: patientServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: RegistrationService, useValue: registrationServiceMock },
        { provide: NgxSpinnerService, useValue: spinnerMock },
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: AccessLogService, useValue: accessLogServiceMock },
        { provide: HelpService, useValue: helpServiceMock },
        { provide: RulesService, useValue: rulesServiceMock },
        { provide: FieldRulesService, useValue: fieldRulesServiceMock },
        { provide: LoaderService, useValue: loaderServiceMock },
        { provide: UIControlComponentService, useValue: uiControlComponentServiceMock },
        { provide: CommonPropertiesService, useValue: commonPropertiesServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
        { provide: SidebarCommentsService, useValue: sidebarCommentServiceMock },
        { provide: DocumentService, useValue: documentServiceMock },
        { provide: Location, useValue: locationMock },
        { provide: Router, useValue: routerMock },
        { provide: ChangeDetectorRef, useValue: cdMock },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ FunctionCode: 'ERE', PatientOID: '1', EncounterOID: '1', EpisodeOID: '0', UserOID: '1' }) } },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(EmergencyRoomComponent);
    component = fixture.componentInstance;

    // Base ngOnDestroy touches lots of infra — stub it to keep unit tests isolated.
    spyOn(component, 'ngOnDestroy').and.callFake(() => {});
  });

  describe('INITIAL STATE', () => {
    // Verifies the component instantiates and the parent FormGroup was built by getReactiveForm().
    it('should create with the single form group holding both tab sub-groups', () => {
      expect(component).toBeTruthy();
      expect(component.theForm.get('GeneralTab')).toBeTruthy();
      expect(component.theForm.get('DischargeDiagnosesTab')).toBeTruthy();
    });

    // Verifies default flag values.
    it('should have default flag values', () => {
      expect(component.loadedUserFields).toBeFalse();
      expect(component.renderedUF).toBeFalse();
      expect(component.hasMandatory).toBeFalse();
      expect(component.isInvalidUF).toBeFalse();
      expect(component.saveClicked).toBeFalse();
    });

    // Verifies the General sub-group carries the expected controls incl. the disabled ElapsedTime.
    it('should build the GeneralTab with all expected controls', () => {
      const g = component.theForm.get('GeneralTab');
      ['StartDate', 'StartTime', 'EndDate', 'EndTime', 'ElapsedTime', 'AttendingPhysician',
        'TreatingPhysician', 'Disposition', 'AdmissionAcuity', 'DischargeAcuity', 'CodeArrest',
        'AdmittingDiagnosis'].forEach((ctrl) => expect(g.get(ctrl)).toBeTruthy());
      expect(g.get('ElapsedTime').disabled).toBeTrue();
    });

    // Verifies StartDate is mandatory (Validators.required) per the spec.
    it('should make StartDate required', () => {
      const startDate = component.theForm.get('GeneralTab.StartDate');
      startDate.setValue('');
      expect(startDate.valid).toBeFalse();
      startDate.setValue('01/01/2026');
      expect(startDate.valid).toBeTrue();
    });

    // Verifies the DischargeDiagnosis FormArray starts with a single blank row.
    it('should seed the DischargeDiagnosis FormArray with one row', () => {
      const fa = component.theForm.get('DischargeDiagnosesTab.DischargeDiagnosis') as UntypedFormArray;
      expect(fa.length).toBe(1);
    });
  });

  describe('getTabReferences', () => {
    // Verifies the tab reference maps General and DischargeDiagnoses fields to their tabs.
    it('should return the EmergencyRoom tab reference mapping', () => {
      const ref = component['getTabReferences']();
      expect(ref.ByField.StartDate).toBeDefined();
      expect(ref.ByField.DischargeDiagnosis).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    beforeEach(() => {
      spyOn(component as any, 'beforeOnInit').and.returnValue(Promise.resolve());
    });

    // Verifies init triggers the generic UF flow, shows spinner, and resets rules state.
    it('should show spinner, emit GenericUF, and reset rules state', async () => {
      const genericUFSpy = spyOn(uiControlComponentServiceMock.GenericUF, 'next');
      await component.ngOnInit();
      expect(genericUFSpy).toHaveBeenCalledWith(true);
      expect(spinnerMock.show).toHaveBeenCalled();
      expect(rulesServiceMock.setclikedsaveformStatus).toHaveBeenCalledWith(false);
      expect((component as any).beforeOnInit).toHaveBeenCalled();
    });
  });

  describe('recomputeElapsedTime / elapsedTime computed', () => {
    // Verifies blank string when StartDate is missing.
    it('should return blank string when StartDate is missing', () => {
      component.theForm.get('GeneralTab.StartDate').setValue('');
      component.theForm.get('GeneralTab.StartTime').setValue('10:00');
      component.theForm.get('GeneralTab.EndDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.EndTime').setValue('12:00');
      component.recomputeElapsedTime();
      expect(component.elapsedTime()).toBe('');
    });

    // Verifies blank string when StartTime is missing.
    it('should return blank string when StartTime is missing', () => {
      component.theForm.get('GeneralTab.StartDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.StartTime').setValue('');
      component.theForm.get('GeneralTab.EndDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.EndTime').setValue('12:00');
      component.recomputeElapsedTime();
      expect(component.elapsedTime()).toBe('');
    });

    // Verifies blank string when EndDate is missing.
    it('should return blank string when EndDate is missing', () => {
      component.theForm.get('GeneralTab.StartDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.StartTime').setValue('10:00');
      component.theForm.get('GeneralTab.EndDate').setValue('');
      component.theForm.get('GeneralTab.EndTime').setValue('12:00');
      component.recomputeElapsedTime();
      expect(component.elapsedTime()).toBe('');
    });

    // Verifies blank string when EndTime is missing.
    it('should return blank string when EndTime is missing', () => {
      component.theForm.get('GeneralTab.StartDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.StartTime').setValue('10:00');
      component.theForm.get('GeneralTab.EndDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.EndTime').setValue('');
      component.recomputeElapsedTime();
      expect(component.elapsedTime()).toBe('');
    });

    // Verifies H:MM computation when all four fields are present.
    it('should compute H:MM when all four date/time fields are present', () => {
      component.theForm.get('GeneralTab.StartDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.StartTime').setValue('10:00 AM');
      component.theForm.get('GeneralTab.EndDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.EndTime').setValue('12:30 PM');
      component.recomputeElapsedTime();
      expect(component.elapsedTime()).toBe('2:30');
    });

    // Verifies negative elapsed (end before start) clamps to 0:00.
    it('should clamp a negative elapsed span to 0:00', () => {
      component.theForm.get('GeneralTab.StartDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.StartTime').setValue('12:00 PM');
      component.theForm.get('GeneralTab.EndDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.EndTime').setValue('10:00 AM');
      component.recomputeElapsedTime();
      expect(component.elapsedTime()).toBe('0:00');
    });

    // Verifies blank string when dates are unparseable.
    it('should return blank string when the date/time is not parseable', () => {
      component.theForm.get('GeneralTab.StartDate').setValue('not-a-date');
      component.theForm.get('GeneralTab.StartTime').setValue('nonsense');
      component.theForm.get('GeneralTab.EndDate').setValue('not-a-date');
      component.theForm.get('GeneralTab.EndTime').setValue('nonsense');
      component.recomputeElapsedTime();
      expect(component.elapsedTime()).toBe('');
    });
  });

  describe('loadTheData', () => {
    beforeEach(() => {
      spyOn(component, 'assignFields').and.callFake(() => {});
    });

    // Verifies loaded data is stored and assignFields is invoked.
    it('should store the response data and call assignFields', () => {
      component.encounterOID = 1;
      component.patientOID = 1;
      component['loadTheData']();
      expect(encounterServiceMock.getEmergencyRoom).toHaveBeenCalled();
      expect(component['theData'].OID).toBe(1);
      expect(component.assignFields).toHaveBeenCalledWith(false);
    });

    // Verifies EncounterOID/PatientOID fall back to the route values when the server returns 0/undefined.
    it('should default EncounterOID and PatientOID from the component when response has 0', () => {
      encounterServiceMock.getEmergencyRoom.and.returnValue(of({
        Data: { OID: 0, EncounterOID: 0, PatientOID: 0, DischargeDiagnosis: [], LockID: 0, ExtScreenID: '' },
        ExtScreenData: {},
      }));
      component.encounterOID = 42;
      component.patientOID = 7;
      component['loadTheData']();
      expect(component['theData'].EncounterOID).toBe(42);
      expect(component['theData'].PatientOID).toBe(7);
    });

    // Verifies loadedUserFields flips true only when ExtScreenData has a RootField.
    it('should set loadedUserFields when ExtScreenData has a RootField', () => {
      encounterServiceMock.getEmergencyRoom.and.returnValue(of({
        Data: { OID: 2, EncounterOID: 1, PatientOID: 1, DischargeDiagnosis: [], LockID: 0, ExtScreenID: '19057' },
        ExtScreenData: { RootField: { Fields: [] } },
      }));
      component['loadTheData']();
      expect(component.loadedUserFields).toBeTrue();
    });
  });

  describe('onAssignedField', () => {
    beforeEach(() => {
      spyOn(component as any, 'setInquiryMode').and.callFake(() => {});
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      component['theData'] = { OID: 1, DischargeDiagnosis: [{ DischargeDiagnosis: { OID: 5, Code: '250.00', Name: 'Diabetes' } }] } as any;
    });

    // Verifies diagnoses rows are built, inquiry mode is set and access log is written for an existing record.
    it('should build diagnosis rows, set inquiry mode, and log access for an existing record', () => {
      component['onAssignedField'](false);
      const fa = component.theForm.get('DischargeDiagnosesTab.DischargeDiagnosis') as UntypedFormArray;
      // one populated + one trailing blank
      expect(fa.length).toBe(2);
      expect((component as any).setInquiryMode).toHaveBeenCalled();
      expect((component as any).accessLogAdd).toHaveBeenCalled();
    });

    // Verifies no access log is written when loading from storage.
    it('should not log access when fromStorage is true', () => {
      component['onAssignedField'](true);
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });

    // Verifies no access log for a brand-new record (OID 0).
    it('should not log access for a new record (OID 0)', () => {
      component['theData'] = { OID: 0, DischargeDiagnosis: [] } as any;
      component['onAssignedField'](false);
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });
  });

  describe('getDataToStore', () => {
    // Verifies the storage entity carries the expected keys.
    it('should return a storage entity with function/encounter/patient context', () => {
      component['functionCode'] = 'ERE' as any;
      component.encounterOID = 3;
      component.patientOID = 9;
      component['theData'] = { OID: 1, DischargeDiagnosis: [] } as any;
      const result = component.getDataToStore() as any;
      expect(result.functionCode).toBe('ERE');
      expect(result.encounterOID).toBe(3);
      expect(result.patientOID).toBe(9);
      expect(result.theData).toBeDefined();
      expect(result.userfieldsClicked).toBe(component.renderedUF);
    });

    // Verifies child user-fields data is pulled when a UF child exists.
    it('should pull user-fields data from the child when present', () => {
      const childMock = { userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ fields: [] }) };
      (component as any).child = childMock;
      component['theData'] = { OID: 1, DischargeDiagnosis: [] } as any;
      component.getDataToStore();
      expect(childMock.userFieldsData).toHaveBeenCalled();
    });
  });

  describe('assignDataFromStorage', () => {
    // Verifies stored state is restored onto the component.
    it('should restore theData, extScreenData and UF flags from storage', () => {
      const stored = {
        theData: { OID: 8, DischargeDiagnosis: [] },
        extScreenData: { RootField: { Fields: [] } },
        patient: { Info: { Name: 'Doe' } },
        userfieldsClicked: true,
        hasMandatoryField: true,
        isInvalidUf: false,
        hasMandatoryUserFieldsRules: true,
      } as any;
      component['assignDataFromStorage'](stored);
      expect(component['theData'].OID).toBe(8);
      expect(component.renderedUF).toBeTrue();
      expect(component.hasMandatory).toBeTrue();
      expect(component.loadedUserFields).toBeTrue();
    });

    // Verifies it is safe with no stored data.
    it('should hide spinner and not throw when storedData is falsy', () => {
      expect(() => component['assignDataFromStorage'](null)).not.toThrow();
      expect(spinnerMock.hide).toHaveBeenCalled();
    });
  });

  describe('saveForm', () => {
    beforeEach(() => {
      spyOn(component as any, 'beforeSave').and.callFake(() => {});
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      spyOn(component as any, 'afterSuccessfulSave').and.callFake(() => {});
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      component['theData'] = { OID: 1, DischargeDiagnosis: [] } as any;
      component.theForm.get('GeneralTab.StartDate').setValue('01/01/2026');
    });

    // Verifies a same-date start-after-end time is a hard stop that blocks the save.
    it('should block save and show error when start time is after end time on the same date', async () => {
      component.theForm.get('GeneralTab.StartDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.EndDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.StartTime').setValue('14:00');
      component.theForm.get('GeneralTab.EndTime').setValue('10:00');
      await component.saveForm(false);
      expect(toastServiceMock.genericToast).toHaveBeenCalled();
      expect(encounterServiceMock.setEmergencyRoom).not.toHaveBeenCalled();
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });

    // Verifies a valid form saves via the wrapper service.
    it('should call setEmergencyRoom when the form is valid', async () => {
      component.theForm.get('GeneralTab.StartTime').setValue('10:00');
      await component.saveForm(false);
      expect(encounterServiceMock.setEmergencyRoom).toHaveBeenCalled();
    });

    // Verifies an invalid form routes through processInvalidSave rather than saving.
    it('should call processInvalidSave when the form is invalid', async () => {
      component.theForm.get('GeneralTab.StartDate').setValue(''); // required -> invalid
      await component.saveForm(false);
      expect((component as any).processInvalidSave).toHaveBeenCalled();
      expect(encounterServiceMock.setEmergencyRoom).not.toHaveBeenCalled();
    });
  });

  describe('saveData (via saveForm) - response branches', () => {
    beforeEach(() => {
      spyOn(component as any, 'beforeSave').and.callFake(() => {});
      spyOn(component as any, 'afterSuccessfulSave').and.callFake(() => {});
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      component.theForm.get('GeneralTab.StartDate').setValue('01/01/2026');
      component.theForm.get('GeneralTab.StartTime').setValue('10:00');
    });

    // Verifies a successful save on an existing record logs a Modify access entry.
    it('should log Modify and call afterSuccessfulSave on a successful existing-record save', async () => {
      component['theData'] = { OID: 1, DischargeDiagnosis: [] } as any;
      encounterServiceMock.setEmergencyRoom.and.returnValue(of(1));
      await component.saveForm(false);
      expect((component as any).accessLogAdd).toHaveBeenCalled();
      expect((component as any).afterSuccessfulSave).toHaveBeenCalled();
    });

    // Verifies a new record (OID 0) still saves and logs Create through accessLogAdd.
    it('should log Create for a new record (OID 0)', async () => {
      component['theData'] = { OID: 0, DischargeDiagnosis: [] } as any;
      encounterServiceMock.setEmergencyRoom.and.returnValue(of(10));
      await component.saveForm(false);
      expect((component as any).accessLogAdd).toHaveBeenCalled();
      expect(component['theData'].OID).toBe(10);
    });

    // Verifies a -1 response surfaces an error toast and clears the in-flight flag.
    it('should show an error toast when the server returns -1', async () => {
      component['theData'] = { OID: 1, DischargeDiagnosis: [] } as any;
      encounterServiceMock.setEmergencyRoom.and.returnValue(of(-1));
      await component.saveForm(false);
      expect(toastServiceMock.ErrorToast).toHaveBeenCalled();
      expect(component.saveClicked).toBeFalse();
    });
  });

  describe('loadUFOnSelect', () => {
    // Verifies the UF tab is marked rendered on first selection.
    it('should set renderedUF true when an event is passed and it was not yet rendered', () => {
      const deferSpy = spyOn(uiControlComponentServiceMock.saveOrTabDeferGeneric, 'next');
      component.renderedUF = false;
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect(component.renderedUF).toBeTrue();
      expect(deferSpy).toHaveBeenCalledWith(false);
    });

    // Verifies nothing happens without an event (falsy guard).
    it('should not set renderedUF when no event is passed', () => {
      component.renderedUF = false;
      component.loadUFOnSelect(null);
      expect(component.renderedUF).toBeFalse();
    });

    // Verifies it does not re-trigger once already rendered.
    it('should not re-trigger when renderedUF is already true', () => {
      const deferSpy = spyOn(uiControlComponentServiceMock.saveOrTabDeferGeneric, 'next');
      component.renderedUF = true;
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect(deferSpy).not.toHaveBeenCalled();
    });
  });
});
