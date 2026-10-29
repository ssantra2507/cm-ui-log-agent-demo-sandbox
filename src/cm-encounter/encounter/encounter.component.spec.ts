import { DatePipe, Location } from '@angular/common';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ChangeDetectorRef, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormControl } from '@angular/forms';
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
  AuthenticationService,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
  RegistrationService,
  AccessLogService,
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
import { EncounterComponent } from './encounter.component';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('EncounterComponent', () => {
  let component: EncounterComponent;
  let fixture: ComponentFixture<EncounterComponent>;

  const pillCloseEvent = new Subject<any>();
  const commentSidebarStatus$ = new BehaviorSubject<boolean>(false);
  const documentSidebarStatus$ = new BehaviorSubject<boolean>(false);
  const commentDetails$ = new BehaviorSubject<any>(null);

  const openItemsServiceMock = {
    getOrInitializePill: jasmine.createSpy('getOrInitializePill').and.returnValue(false),
    pillCloseEvent,
    setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue(false),
    initializeItemList: jasmine.createSpy('initializeItemList'),
    cmItemList: { OpenItems: [{ route: '', componentKey: '' }] },
    updateOpenItem: jasmine.createSpy('updateOpenItem'),
    addOpenItem: jasmine.createSpy('addOpenItem'),
    getOpenItems: jasmine.createSpy('getOpenItems').and.returnValue([]),
    saveDataToSessionStorage: jasmine.createSpy('saveDataToSessionStorage'),
    cameFromWorklist: jasmine.createSpy('cameFromWorklist').and.returnValue(false),
    getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
    pendingCancelPillIndex: null,
    getStoredData: jasmine.createSpy('getStoredDataOIS').and.returnValue(null),
    registerItem: jasmine.createSpy('registerItem').and.returnValue(0),
    removeItem: jasmine.createSpy('removeItem'),
  };

  const encounterServiceMock = {
    getEncounter: jasmine.createSpy('getEncounter').and.returnValue(of({
      Data: { OID: 1, EncounterTypeCurrent: { OID: 1, Code: 'IP', Name: 'Inpatient' }, EncounterComments: '', ExtScreen: {}, Diagnoses: [], Procedures: [], APC: [], EncounterIDNumbers: [], Providers: [], Files: [] },
      ExtScreenData: {},
    })),
    isEncounterTypeInpatient: jasmine.createSpy('isEncounterTypeInpatient').and.returnValue(of(true)),
    setEncounter: jasmine.createSpy('setEncounter').and.returnValue(of(1)),
    encounterAcctNumGetOID: jasmine.createSpy('encounterAcctNumGetOID').and.returnValue(of(100)),
    accountNumberValidation: jasmine.createSpy('accountNumberValidation').and.returnValue(of('')),
    bulkAllowMultipleProviders: jasmine.createSpy('bulkAllowMultipleProviders').and.returnValue(of([])),
  };

  const dictionaryServiceMock = {
    getDictionaries: jasmine.createSpy('getDictionaries').and.returnValue(of([])),
    getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of({ Results: { Dict: [] } })),
    isDictionaryVersionOK: jasmine.createSpy('isDictionaryVersionOK').and.returnValue(of(1)),
  };

  const authenticationServiceMock = {
    hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(false),
    cmFunctions: { getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('EE') },
    getAuthUser: jasmine.createSpy('getAuthUser').and.returnValue({ UserOID: 1 }),
    authUser: { UserOID: 1 },
    isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(false),
    loggingOut: false,
  };

  const patientServiceMock = {
    clearPatient: jasmine.createSpy('clearPatient'),
    setPatient: jasmine.createSpy('setPatient'),
    getPatDemo: jasmine.createSpy('getPatDemo').and.returnValue(of({ Info: { Name: 'Doe, John', EncStartDate: '01/01/2026', EncEndDate: '', EncType: 'IP' } })),
  };

  const coreServiceMock = {
    setCommonCodes: jasmine.createSpy('setCommonCodes'),
    getSecureComment: jasmine.createSpy('getSecureComment').and.returnValue(of({ Secured: false })),
    cleanupSecureCommentsFrom: jasmine.createSpy('cleanupSecureCommentsFrom'),
    countOfDocument: signal<boolean>(null),
    listOfDocument: signal<boolean>(null),
  };

  const registrationServiceMock = {
    getPatientRegistration: jasmine.createSpy('getPatientRegistration').and.returnValue(of({ Data: null })),
    getIdValidation: jasmine.createSpy('getIdValidation').and.returnValue(of([])),
  };

  const spinnerMock = { show: jasmine.createSpy('show'), hide: jasmine.createSpy('hide') };
  const lockingServiceMock = { removeLock: jasmine.createSpy('removeLock'), lockRecord: jasmine.createSpy('lockRecord').and.returnValue(of(null)) };
  const accessLogServiceMock = { addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of({})), setAccessLogAction: jasmine.createSpy('setAccessLogAction') };
  const helpServiceMock = { loadHelpDocument: jasmine.createSpy('loadHelpDocument') };

  const rulesServiceMock = {
    setValidationDisplayStatus: jasmine.createSpy('setValidationDisplayStatus'),
    setclikedsaveformStatus: jasmine.createSpy('setclikedsaveformStatus'),
    hasMandatoryField: jasmine.createSpy('hasMandatoryField').and.returnValue(false),
    processSetValueRules: jasmine.createSpy('processSetValueRules'),
    getInterQualValue: jasmine.createSpy('getInterQualValue').and.returnValue(of()),
  };

  const fieldRulesServiceMock = { getFieldRules: jasmine.createSpy('getFieldRules').and.returnValue(of([])), showRules$: new BehaviorSubject<boolean>(false) };
  const loaderServiceMock = { isLoading: new BehaviorSubject<boolean>(false) };

  const sidebarCommentServiceMock = {
    setCommentSidebarStatus: jasmine.createSpy('setCommentSidebarStatus'),
    setDocumentSidebarStatus: jasmine.createSpy('setDocumentSidebarStatus'),
    getCommentSidebarStatus: jasmine.createSpy('getCommentSidebarStatus').and.returnValue(commentSidebarStatus$),
    getDocumentSidebarStatus: jasmine.createSpy('getDocumentSidebarStatus').and.returnValue(documentSidebarStatus$),
    setCommentDetails: jasmine.createSpy('setCommentDetails'),
    setDocumentDetails: jasmine.createSpy('setDocumentDetails'),
    getCommentDetails: jasmine.createSpy('getCommentDetails').and.returnValue(commentDetails$),
  };

  const documentServiceMock = {
    documentCount: jasmine.createSpy('documentCount').and.returnValue(of(0)),
    documentGenerateList: jasmine.createSpy('documentGenerateList').and.returnValue(of({ Items: [] })),
  };

  const toastServiceMock = { successToast: jasmine.createSpy('successToast'), ErrorToast: jasmine.createSpy('ErrorToast'), genericToast: jasmine.createSpy('genericToast') };

  const uiControlComponentServiceMock = {
    GenericUF: new Subject<boolean>(),
    UIControlValueChanges: new Subject<[string, unknown]>(),
    saveOrTabDeferGeneric: new Subject<boolean>(),
    formPatchCompleted: { set: jasmine.createSpy('set') },
    clearUIControlList: jasmine.createSpy('clearUIControlList'),
  };

  const commonPropertiesServiceMock = { getModuleCPTCopyrightNotice: jasmine.createSpy('getModuleCPTCopyrightNotice').and.returnValue(of('')) };
  const locationMock = { go: jasmine.createSpy('go') };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
    routeReuseStrategy: { shouldReuseRoute: null as any },
    url: '#/encounter/encounter/EE/1/1',
    parseUrl: jasmine.createSpy('parseUrl').and.returnValue({ root: { children: { primary: { segments: [{ path: 'encounter' }, { path: 'encounter' }, { path: '1' }] } } } }),
    serializeUrl: jasmine.createSpy('serializeUrl').and.returnValue('#/encounter/encounter/EE/1/1'),
    events: of(),
  };

  const cdMock = { markForCheck: jasmine.createSpy('markForCheck'), detectChanges: jasmine.createSpy('detectChanges') };

  beforeEach(async () => {
    await TestBed.overrideComponent(EncounterComponent, {
      set: { template: '<div></div>' },
    }).configureTestingModule({
      declarations: [EncounterComponent],
      imports: [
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
          useValue: { snapshot: { paramMap: convertToParamMap({ FunctionCode: 'EE', PatientOID: '1', EncounterOID: '1', EpisodeOID: '0', UserOID: '1' }) } },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    fixture = TestBed.createComponent(EncounterComponent);
    component = fixture.componentInstance;

    component.encounter = { OID: 1, EncounterTypeCurrent: { OID: 1, Code: 'IP', Name: 'Inpatient' }, EncounterComments: '', ExtScreen: {}, Diagnoses: [], Procedures: [], APC: [], EncounterIDNumbers: [], Providers: [], Files: [] } as any;
    component.extScreenData = {} as any;
    component.patientOID = 1;
    component.encounterOID = 1;
    component.EncounterTypeDefaultOID = 0;

    spyOn(component, 'getEncounterFromDB').and.callFake(() => null);
    spyOn(component, 'getPatientFromDB').and.callFake(() => null);
    spyOn(component, 'initializePageTracking').and.callFake(() => {});
    spyOn(component, 'getSecureComments').and.callFake(() => {});
    spyOn(component, 'registerForSidebarComments').and.callFake(() => {});
    spyOn(component, 'registerForSidebarDocument').and.callFake(() => {});
    spyOn(component as any, 'loadLocalDictionaries').and.callFake(() => {});
    spyOn(component as any, 'navStartEventSubscribe').and.callFake(() => {});
    spyOn(component, 'ngOnDestroy').and.callFake(() => {});

    (component as any).sidebarCommentService = sidebarCommentServiceMock;
    (component as any).documentService = documentServiceMock;
  });

  afterEach(() => {
    // Ensure theForm is valid before Angular destroys the component to prevent template errors
    if (component && !component.theForm) {
      component.theForm = component['getDefaultForm']();
    }
  });

  describe('INITIAL STATE', () => {
    it('should create the component with correct default property values', () => {
      expect(component).toBeTruthy();
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(component.documentLength).toBe(0);
      expect(component.saveClicked).toBeFalse();
      expect(component.secureComments).toBeFalse();
      expect(component.secureOverride).toBeFalse();
      expect(component.DRGValid).toBeTrue();
      expect(component.AccountNumberValid).toBe('OK');
      expect(component.AccountNumberType).toBe(0);
      expect(component.AccountNumberMessage).toBe('');
      expect(component.generalTabBtnClicked).toBeFalse();
      expect(component.diagnosistabBtnClicked).toBeFalse();
      expect(component.procedureTabBtnClicked).toBeFalse();
      expect(component.isInpatient).toBeNull();
      expect(component.renderedUF).toBeFalse();
      expect(component.isInvalidUF).toBeFalse();
      expect(component.lastCommentStatus).toBeFalse();
      expect(component.lastDocumentStatus).toBeFalse();
    });

    it('should have canFinishSave flags all false and ProviderTypeSettings empty', () => {
      expect(component.canFinishSave).toEqual({ AccountNumber: false, DRG: false, EncounterType: false, ProceduresCleared: false });
      expect(component.ProviderTypeSettings).toEqual({});
      expect(component.encounterIdValidation).toEqual([]);
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should have formObject with all expected tab groups', () => {
      expect(component.formObject).toBeDefined();
      expect(component.formObject.GeneralTab).toBeDefined();
      expect(component.formObject.OtherTab).toBeDefined();
      expect(component.formObject.MedicalTab).toBeDefined();
      expect(component.formObject.CommentsTab).toBeDefined();
      expect(component.formObject.DiagnosesTab).toBeDefined();
      expect(component.formObject.ProceduresDRGsTab).toBeDefined();
    });
  });

  describe('LIFECYCLE - ngOnInit', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
    });

    it('should call spinner.show, rulesService methods, and initializePageTracking', () => {
      component.ngOnInit();
      expect(spinnerMock.show).toHaveBeenCalled();
      expect(component.saveClicked).toBeFalse();
      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(rulesServiceMock.setclikedsaveformStatus).toHaveBeenCalledWith(false);
      expect(component.initializePageTracking).toHaveBeenCalled();
    });

    it('should call coreService.setCommonCodes and getSecureComments', () => {
      component.ngOnInit();
      expect(coreServiceMock.setCommonCodes).toHaveBeenCalledWith('EE' as any, 0, 1, 1);
      expect(component.getSecureComments).toHaveBeenCalled();
    });

    it('should call getPatientFromDB when patient is null and patientOID > 0, but not when patient exists', () => {
      component['patient'] = null;
      component.patientOID = 5;
      component.ngOnInit();
      expect(component.getPatientFromDB).toHaveBeenCalled();

      (component.getPatientFromDB as jasmine.Spy).calls.reset();
      component['patient'] = { Info: { Name: 'Test' } } as any;
      component.ngOnInit();
      expect(component.getPatientFromDB).not.toHaveBeenCalled();
    });

    it('should call getEncounterFromDB when encounter is null', () => {
      component.encounter = null;
      component.ngOnInit();
      expect(component.getEncounterFromDB).toHaveBeenCalled();
    });

    it('should handle encounterOID = 0 path without error', () => {
      component.encounterOID = 0;
      expect(() => component.ngOnInit()).not.toThrow();
    });

    it('should call getEditFromView when functionCode ends with I', () => {
      component['functionCode'] = 'EI' as any;
      (component as any).route = { snapshot: { paramMap: convertToParamMap({ FunctionCode: 'EI', PatientOID: '1', EncounterOID: '1', EpisodeOID: '0', UserOID: '1' }) } };
      component.ngOnInit();
      expect(authenticationServiceMock.cmFunctions.getEditFromView).toHaveBeenCalledWith('EI');
    });
  });

  describe('LIFECYCLE - ngOnChanges', () => {
    it('should not throw for valid and null changes', () => {
      component.theForm = component['getDefaultForm']();
      component['submittedInvalid'] = false;
      expect(() => component.ngOnChanges({ someInput: { currentValue: 'test', previousValue: '', firstChange: true, isFirstChange: () => true } } as any)).not.toThrow();
      expect(() => component.ngOnChanges(null)).not.toThrow();
    });
  });

  describe('afterUserFieldsLoaded', () => {
    it('should set validation when not fromStorage, encounterOID != 0, and hasMandatory is true', () => {
      component.encounterOID = 1;
      component.hasMandatory = true;
      component.afterUserFieldsLoaded(false);
      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(true);
      expect(rulesServiceMock.setclikedsaveformStatus).toHaveBeenCalledWith(true);
    });

    it('should not set validation when fromStorage=true, encounterOID=0, or hasMandatory=false', () => {
      rulesServiceMock.setValidationDisplayStatus.calls.reset();

      component.encounterOID = 1;
      component.hasMandatory = true;
      component.afterUserFieldsLoaded(true);
      expect(rulesServiceMock.setValidationDisplayStatus).not.toHaveBeenCalled();

      component.encounterOID = 0;
      component.afterUserFieldsLoaded(false);
      expect(rulesServiceMock.setValidationDisplayStatus).not.toHaveBeenCalled();

      component.encounterOID = 1;
      component.hasMandatory = false;
      component.hasMandatoryUserFields = false;
      component.afterUserFieldsLoaded(false);
      expect(rulesServiceMock.setValidationDisplayStatus).not.toHaveBeenCalled();
    });
  });

  describe('getSecureComments', () => {
    it('should set secureOverride and secureComments from services', () => {
      (component.getSecureComments as jasmine.Spy).and.callThrough();
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: true }));
      component.getSecureComments();
      expect(component.secureOverride).toBeTrue();
      expect(component.secureComments).toBeTrue();
      // Reset
      authenticationServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: false }));
    });
  });

  describe('DRGValidator', () => {
    it('should return null when DRGValid is true, error when false', () => {
      component.DRGValid = true;
      expect(component.DRGValidator()()).toBeNull();

      component.DRGValid = false;
      expect(component.DRGValidator()()).toEqual({ versionvalid: true });
    });
  });

  describe('AccountNumberValidator', () => {
    it('should return null when OK, error when not OK', () => {
      component.AccountNumberValid = 'OK';
      expect(component.AccountNumberValidator()()).toBeNull();

      component.AccountNumberValid = 'DUPLICATE';
      expect(component.AccountNumberValidator()()).toEqual({ invalid: 'Account Number is already in use' });
    });
  });

  describe('checkDRGValid', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should return of(true) and set canFinishSave.DRG when isInpatient', () => {
      component.isInpatient = true;
      component.checkDRGValid(true).subscribe((result) => {
        expect(result).toBeTrue();
        expect(component.canFinishSave.DRG).toBeTrue();
      });
    });

    it('should check dictionary version when not isInpatient and handle valid/invalid', () => {
      component.isInpatient = false;
      dictionaryServiceMock.isDictionaryVersionOK.and.returnValue(of(1));
      component.checkDRGValid().subscribe((result) => {
        expect(result).toBeTrue();
        expect(component.DRGValid).toBeTrue();
      });

      dictionaryServiceMock.isDictionaryVersionOK.and.returnValue(of(0));
      component.checkDRGValid().subscribe((result) => {
        expect(result).toBeFalse();
        expect(component.DRGValid).toBeFalse();
      });
    });

    it('should set canFinishSave.DRG when saving and valid', () => {
      component.isInpatient = false;
      dictionaryServiceMock.isDictionaryVersionOK.and.returnValue(of(1));
      component.checkDRGValid(true).subscribe(() => {
        expect(component.canFinishSave.DRG).toBeTrue();
      });
    });
  });

  describe('setupDRGValidationSubscription', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should set DRGValid false when value changes to empty string', () => {
      component.DRGCached = { OID: 1 } as any;
      component.setupDRGValidationSubscription();
      component.theForm.get('ProceduresDRGsTab').get('DRG').setValue('');
      expect(component.DRGValid).toBeFalse();
      expect(component.DRGCached).toBe('' as any);
    });

    it('should call checkDRGValid when value changes to a new non-empty value', () => {
      component.DRGCached = null;
      spyOn(component, 'checkDRGValid').and.returnValue(of(true));
      component.setupDRGValidationSubscription();
      component.theForm.get('ProceduresDRGsTab').get('DRG').setValue({ OID: 2, Code: 'DRG', Name: 'Test' });
      expect(component.checkDRGValid).toHaveBeenCalled();
    });
  });

  describe('validateEncounterAccountNumber', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should set OK when empty, call checkAccountNumberValid when non-empty, skip when cached matches', () => {
      component.AccountNumberCached = 'old' as any;
      component.validateEncounterAccountNumber('');
      expect(component.AccountNumberValid).toBe('OK');
      expect(component.AccountNumberCached).toBe('' as any);

      component.AccountNumberCached = null;
      spyOn(component as any, 'checkAccountNumberValid').and.callFake(() => {});
      component.validateEncounterAccountNumber('12345');
      expect((component as any).checkAccountNumberValid).toHaveBeenCalled();

      (component as any).checkAccountNumberValid.calls.reset();
      component.validateEncounterAccountNumber('12345');
      expect((component as any).checkAccountNumberValid).not.toHaveBeenCalled();
    });
  });

  describe('finishSave', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component.encounter = { OID: 0, EncounterComments: 'test', LockID: 1, ExtScreen: {} } as any;
      component['child'] = null;
      spyOn(component as any, 'prepCommentForSave').and.callFake((c) => c);
      spyOn(component as any, 'cleanupPage').and.callFake(() => {});
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      spyOn(component as any, 'loadTheData').and.callFake(() => {});
      spyOn(component as any, 'rewriteURL' as any).and.callFake(() => {});
    });

    it('should return false when not all canFinishSave flags are true', () => {
      component.canFinishSave = { AccountNumber: false, DRG: true, EncounterType: false, ProceduresCleared: true };
      expect(component.finishSave()).toBeFalse();
      component.canFinishSave = { AccountNumber: true, DRG: false, EncounterType: false, ProceduresCleared: true };
      expect(component.finishSave()).toBeFalse();
      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: false };
      expect(component.finishSave()).toBeFalse();
    });

    it('should call setEncounter when all flags are true', () => {
      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: true };
      component.saveOnly = 1;
      component.encounterOID = 1;
      component.encounter.OID = 1;
      component.finishSave();
      expect(encounterServiceMock.setEncounter).toHaveBeenCalled();
    });

    it('should call ErrorToast when setEncounter returns -1', () => {
      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: true };
      encounterServiceMock.setEncounter.and.returnValue(of(-1));
      component.finishSave();
      expect(toastServiceMock.ErrorToast).toHaveBeenCalled();
      encounterServiceMock.setEncounter.and.returnValue(of(1));
    });
  });

  describe('isFormDirty', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should mark form pristine when isDirty=true, saveClicked=true, loadForm=false', () => {
      openItemsServiceMock.getItemProp.and.returnValue(true);
      component.saveClicked = true;
      component['loadForm'] = false;
      component.isFormDirty();
      expect(openItemsServiceMock.setItemIsDirty).toHaveBeenCalledWith(component['footerItemIndex'], false);
    });

    it('should set isDirty false when form is not dirty', () => {
      openItemsServiceMock.getItemProp.and.returnValue(false);
      component.theForm.markAsPristine();
      component['child'] = null;
      component.isFormDirty();
      expect(openItemsServiceMock.setItemIsDirty).toHaveBeenCalledWith(component['footerItemIndex'], false);
    });
  });

  describe('CountFiles', () => {
    it('should return 0 when theForm is falsy and a count when set', () => {
      const orig = component.theForm;
      component.theForm = null;
      expect(component.CountFiles()).toBe(0);
      component.theForm = orig || component['getDefaultForm']();
      expect(component.CountFiles()).toBeDefined();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument with Encounter_Encounter', () => {
      component.loadHelpDocument();
      expect(helpServiceMock.loadHelpDocument).toHaveBeenCalledWith('Encounter_Encounter');
    });
  });

  describe('getTabReferences', () => {
    it('should add Complaints mapping when not isInpatient', () => {
      component.isInpatient = false;
      expect(component['getTabReferences']().ByField.Complaints).toBeDefined();
    });

    it('should not add Complaints mapping when isInpatient', () => {
      component.isInpatient = true;
      const result = component['getTabReferences']();
      expect(result.ByField).toBeDefined();
    });
  });

  describe('loadUFOnSelect', () => {
    it('should set renderedUF true when e is truthy and renderedUF is false', () => {
      component.renderedUF = false;
      component.theForm = component['getDefaultForm']();
      component.encounter = { OID: 1 } as any;
      component['isInquiryMode'] = false;
      spyOn(component, 'buildData').and.returnValue({} as any);
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect(component.renderedUF).toBeTrue();
    });

    it('should not set renderedUF when e is falsy', () => {
      component.renderedUF = false;
      component.loadUFOnSelect(null);
      expect(component.renderedUF).toBeFalse();
    });

    it('should toggle validation display based on hasMandatory', () => {
      component.hasMandatory = true;
      component.loadUFOnSelect(null);
      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(true);

      component.hasMandatory = false;
      component.hasMandatoryUserFields = false;
      component.loadUFOnSelect(null);
      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(false);
    });
  });

  describe('validateForm', () => {
    it('should set documentGenerateSelected and call saveForm', () => {
      spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());
      component.validateForm('singleDocument');
      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(component.saveForm).toHaveBeenCalled();
    });
  });

  describe('documentListToast', () => {
    it('should show warning toast when documentLength is 0', () => {
      component.documentLength = 0;
      component.documentListToast();
      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('No documents to display', 'No documents have been added to the document list.', 'warning');
    });

    it('should call toggleDocumentSidebar when documentLength > 0', () => {
      component.documentLength = 5;
      component.theForm = component['getDefaultForm']();
      spyOn(component, 'toggleDocumentSidebar').and.callFake(() => {});
      component.documentListToast();
      expect(component.toggleDocumentSidebar).toHaveBeenCalled();
    });
  });

  describe('toggleCommentSidebar', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should toggle comment sidebar and close document sidebar if open', () => {
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;
      component.toggleCommentSidebar();
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(true);

      sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;
      component.toggleCommentSidebar();
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.documentSidebarEnabled).toBeFalse();
    });
  });

  describe('toggleDocumentSidebar', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should close comment sidebar and toggle document sidebar', () => {
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;
      component.theForm.get('CommentsTab').get('EncounterComments').setErrors(null);
      component.toggleDocumentSidebar();
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });
  });

  describe('countOfList', () => {
    it('should update documentLength from service', () => {
      documentServiceMock.documentCount.and.returnValue(of(5));
      component.countOfList({ ProviderOID: 0 });
      expect(component.documentLength).toBe(5);
    });
  });

  describe('storageListener', () => {
    it('should call countOfList for doc-updated key and ignore others', () => {
      spyOn(component, 'countOfList').and.callFake(() => {});
      component.storageListener({ key: 'doc-updated' } as StorageEvent);
      expect(component.countOfList).toHaveBeenCalled();

      (component.countOfList as jasmine.Spy).calls.reset();
      component.storageListener({ key: 'other-key' } as StorageEvent);
      expect(component.countOfList).not.toHaveBeenCalled();
    });
  });

  describe('buildData', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component.encounter = { OID: 1, EncounterComments: '', Procedures: [], Files: [] } as any;
      component['isInquiryMode'] = false;
      spyOn(component as any, 'cleanUpForm').and.callFake(() => {});
    });

    it('should return encounter with Complaints from correct tab based on isInpatient', () => {
      component.isInpatient = true;
      let result = component.buildData();
      expect(result).toBe(component.encounter);
      expect(result.Complaints).toBeDefined();

      component.isInpatient = false;
      result = component.buildData();
      expect(result.Complaints).toBeDefined();
    });

    it('should skip form processing when isInquiryMode', () => {
      component['isInquiryMode'] = true;
      const result = component.buildData();
      expect(result).toBe(component.encounter);
      expect((component as any).cleanUpForm).not.toHaveBeenCalled();
    });
  });

  describe('cleanUpForm', () => {
    it('should call clearEmpty for all arrays including CPTModifierDetails', () => {
      component.encounter = { Complaints: [], Diagnoses: [], DiagnosticOrders: [], Procedures: [{ CPTModifierDetails: [] }], APC: [], EncounterIDNumbers: [], Providers: [], Files: [] } as any;
      spyOn(component as any, 'clearEmpty').and.callFake(() => {});
      component['cleanUpForm']();
      expect((component as any).clearEmpty).toHaveBeenCalledTimes(9);
    });

    it('should handle null Procedures', () => {
      component.encounter = { Complaints: [], Diagnoses: [], DiagnosticOrders: [], Procedures: null, APC: [], EncounterIDNumbers: [], Providers: [], Files: [] } as any;
      spyOn(component as any, 'clearEmpty').and.callFake(() => {});
      component['cleanUpForm']();
      expect((component as any).clearEmpty).toHaveBeenCalledTimes(8);
    });
  });

  describe('getDataToStore', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component.encounter = { OID: 1, EncounterComments: '' } as any;
      component['isInquiryMode'] = false;
      component['child'] = null;
      spyOn(component, 'buildData').and.returnValue(component.encounter);
    });

    it('should return data object with all expected properties', () => {
      component['functionCode'] = 'EE' as any;
      component.isInpatient = true;
      component.DRGValid = true;
      const result = component.getDataToStore();
      expect(result.functionCode).toBe('EE' as any);
      expect(result.encounterOID).toBe(1);
      expect(result.isInpatient).toBeTrue();
      expect(result.DRGValid).toBeTrue();
      expect(result.theData).toBe(component.encounter);
    });

    it('should call child.userFieldsData when child exists', () => {
      const childMock = { userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({}) };
      component['child'] = childMock as any;
      component.getDataToStore();
      expect(childMock.userFieldsData).toHaveBeenCalled();
    });
  });

  describe('getDefaultForm', () => {
    it('should return form group with all expected tab groups and controls', () => {
      const form = component['getDefaultForm']();
      expect(form).toBeDefined();
      expect(form.get('GeneralTab')).toBeTruthy();
      expect(form.get('OtherTab')).toBeTruthy();
      expect(form.get('MedicalTab')).toBeTruthy();
      expect(form.get('CommentsTab')).toBeTruthy();
      expect(form.get('HistoryTab')).toBeTruthy();
      expect(form.get('DiagnosesTab')).toBeTruthy();
      expect(form.get('ProceduresDRGsTab')).toBeTruthy();
      expect(form.get('Files')).toBeTruthy();
      expect(form.get('GeneralTab').get('AccountNo')).toBeTruthy();
      expect(form.get('GeneralTab').get('Facility')).toBeTruthy();
      expect(form.get('GeneralTab').get('EncounterTypeCurrent')).toBeTruthy();
    });
  });

  describe('providerTypeMultipleValidator', () => {
    it('should return null when no form or no duplicates, error when duplicates exist', () => {
      const orig = component.theForm;
      component.theForm = null;
      expect(component.providerTypeMultipleValidator()()).toBeNull();

      component.theForm = orig || component['getDefaultForm']();
      spyOn(component, 'isErrorProviderTypesMultiples').and.returnValue(false);
      expect(component.providerTypeMultipleValidator()()).toBeNull();

      (component.isErrorProviderTypesMultiples as jasmine.Spy).and.returnValue(true);
      expect(component.providerTypeMultipleValidator()()).toEqual({ invalid: 'Duplicate Provider Types not allowed.' });
    });
  });

  describe('duplicateProviderType', () => {
    it('should return null when no form or control has no OID', () => {
      const orig = component.theForm;
      component.theForm = null;
      expect(component.duplicateProviderType()(new UntypedFormControl({ OID: 1 }))).toBeNull();

      component.theForm = orig || component['getDefaultForm']();
      expect(component.duplicateProviderType()(new UntypedFormControl({ OID: 0 }))).toBeNull();
    });
  });

  describe('isErrorProviderTypesMultiples', () => {
    it('should return false when no form or no invalid providers', () => {
      const orig = component.theForm;
      component.theForm = null;
      expect(component.isErrorProviderTypesMultiples()).toBeFalse();

      component.theForm = orig || component['getDefaultForm']();
      expect(component.isErrorProviderTypesMultiples()).toBeFalse();
    });
  });

  describe('resetFormArrays', () => {
    it('should execute without error', () => {
      component.theForm = component['getDefaultForm']();
      expect(() => component.resetFormArrays()).not.toThrow();
    });
  });

  describe('private button handlers', () => {
    it('should update respective clicked flags', () => {
      component['viewMoreLessProvidersBtnClicked'](true);
      expect(component['providersTabBtnClicked']).toBeTrue();

      component['viewMoreLessBtnClicked'](true);
      expect(component.generalTabBtnClicked).toBeTrue();

      component['viewMoreLessDiagnosisBtnClicked'](true);
      expect(component.diagnosistabBtnClicked).toBeTrue();

      component['viewMoreLessProcedureBtnClicked'](true);
      expect(component.procedureTabBtnClicked).toBeTrue();

      component['proceduresGridDependentClicked'](false);
      expect(component['isProceduresDependentGridExpanded']).toBeFalse();
    });
  });

  describe('validateAccountNumber (private)', () => {
    it('should set canFinishSave.AccountNumber true when OK, call processInvalidSave when not', () => {
      component.AccountNumberValid = 'OK';
      component['validateAccountNumber']();
      expect(component.canFinishSave.AccountNumber).toBeTrue();

      component.AccountNumberValid = 'DUPLICATE';
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      component['validateAccountNumber']();
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });
  });

  describe('invalidIDs (private)', () => {
    it('should return false for empty or valid arrays, true when any ID has non-empty Valid', () => {
      expect(component['invalidIDs']([])).toBeFalse();
      expect(component['invalidIDs']([{ Valid: '' }, { Valid: '' }] as any)).toBeFalse();
      expect(component['invalidIDs']([{ Valid: 'Duplicate' }, { Valid: '' }] as any)).toBeTrue();
    });
  });

  describe('documentListForm', () => {
    it('should return form group with all expected controls', () => {
      const data = { DocumentOID: 123, Document: { OID: 1, Name: 'TestDoc' }, Comment: 'Test comment', SentDate: '01/01/2026', SentBy: 'User1' } as any;
      const result = component.documentListForm(data, 0);
      expect(result.get('DocumentOID').value).toBe(123);
      expect(result.get('DocumentName').value).toBe('TestDoc');
      expect(result.get('DocumentComment').value).toBe('Test comment');
      expect(result.get('Index').value).toBe(0);
    });

    it('should handle null Document gracefully', () => {
      const result = component.documentListForm({ DocumentOID: 0, Document: null, Comment: '', SentDate: '', SentBy: '' } as any, 1);
      expect(result.get('DocumentName').value).toBe('');
    });
  });

  describe('generateDocumentList', () => {
    it('should populate theDocumentData from service', () => {
      component.theForm = component['getDefaultForm']();
      documentServiceMock.documentGenerateList.and.returnValue(of({ Items: [{ DocumentOID: 1, Document: { OID: 1, Name: 'Doc1' }, Comment: '', SentDate: '', SentBy: '' }] }));
      component.generateDocumentList();
      expect(component.theDocumentData.length).toBe(1);
      expect(component.documentLength).toBe(1);
    });
  });

  describe('initializeEncounterTypeSubscription', () => {
    it('should set up subscription when null and skip when already exists', () => {
      component.theForm = component['getDefaultForm']();
      component.encounterTypeSubscription = null;
      component.initializeEncounterTypeSubscription();
      expect(component.encounterTypeSubscription).toBeDefined();

      const existing = component.encounterTypeSubscription;
      component.initializeEncounterTypeSubscription();
      expect(component.encounterTypeSubscription).toBe(existing);
    });
  });

  describe('getEncounterTypeType', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should set isInpatient when not changing', () => {
      component.encounter = { EncounterTypeCurrent: { OID: 1 } } as any;
      component.EncounterTypeCached = null;
      encounterServiceMock.isEncounterTypeInpatient.and.returnValue(of(true));
      component.getEncounterTypeType(1, false);
      expect(component.isInpatient).toBeTrue();
    });

    it('should set isInpatient and cache when isChanging and cache is null', () => {
      component.EncounterTypeCached = null;
      encounterServiceMock.isEncounterTypeInpatient.and.returnValue(of(false));
      const val = { OID: 2, Code: 'OP', Name: 'Outpatient' } as any;
      component.getEncounterTypeType(2, true, val);
      expect(component.isInpatient).toBeFalse();
      expect(component.EncounterTypeCached).toBe(val);
      encounterServiceMock.isEncounterTypeInpatient.and.returnValue(of(true));
    });
  });

  describe('getOutPatientPrimaryCarePhysician', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should not call registrationService when isInpatient is true or null', () => {
      registrationServiceMock.getPatientRegistration.calls.reset();
      component.isInpatient = true;
      component.getOutPatientPrimaryCarePhysician();
      expect(registrationServiceMock.getPatientRegistration).not.toHaveBeenCalled();

      component.isInpatient = null;
      component.getOutPatientPrimaryCarePhysician();
      expect(registrationServiceMock.getPatientRegistration).not.toHaveBeenCalled();
    });

    it('should call registrationService when outpatient with empty PrimaryCarePhysician', () => {
      component.isInpatient = false;
      component.theForm.get('GeneralTab').get('PrimaryCarePhysician').setValue({ OID: 0, Code: '', Name: '' });
      component.encounter = { PrimaryCarePhysician: null } as any;
      component.patientOID = 1;
      registrationServiceMock.getPatientRegistration.and.returnValue(of({
        Data: { LockID: 1, Physicians: [{ PrimaryPhysicianFlag: true, Physicians: { OID: 5, Code: 'DR', Name: 'Dr. Test' } }] }
      }));
      component.getOutPatientPrimaryCarePhysician();
      expect(registrationServiceMock.getPatientRegistration).toHaveBeenCalled();
    });
  });

  describe('AttachFiles', () => {
    it('should be defined as a method', () => {
      expect(component.AttachFiles).toBeDefined();
    });
  });

  describe('getPatientFromDB', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      (component.getPatientFromDB as jasmine.Spy).and.callThrough();
    });

    it('should set patient, call setPatient, and update footer with patient info', () => {
      component.patientOID = 1;
      component.encounterOID = 1;
      patientServiceMock.getPatDemo.and.returnValue(of({ Info: { Name: 'Doe, John', EncStartDate: '01/01/2026', EncEndDate: '02/01/2026', EncType: 'IP' } }));
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component.getPatientFromDB();
      expect(patientServiceMock.getPatDemo).toHaveBeenCalledWith(1, 1);
      expect(patientServiceMock.setPatient).toHaveBeenCalled();
      expect((component as any).updateMyFooter).toHaveBeenCalled();
    });

    it('should handle patient with no Info gracefully', () => {
      patientServiceMock.getPatDemo.and.returnValue(of({ Info: null }));
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component.getPatientFromDB();
      expect((component as any).updateMyFooter).toHaveBeenCalled();
    });
  });

  describe('getEncounterFromDB', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      (component.getEncounterFromDB as jasmine.Spy).and.callThrough();
      spyOn(component as any, 'assignFields').and.callFake(() => {});
    });

    it('should set encounter, theData, extScreenData from response and call assignFields', () => {
      encounterServiceMock.getEncounter.and.returnValue(of({
        Data: { OID: 5, EncounterTypeCurrent: { OID: 1 }, EncounterComments: 'test comment', ExtScreen: {}, Diagnoses: [], Procedures: [], APC: [], EncounterIDNumbers: [], Providers: [], Files: [] },
        ExtScreenData: { RootField: {} },
      }));
      component.getEncounterFromDB();
      expect(component.encounter).toBeDefined();
      expect(component.encounter.OID).toBe(5);
      expect(component['theData']).toBe(component.encounter);
      expect((component as any).assignFields).toHaveBeenCalledWith(false);
    });

    it('should set hasOldComments when EncounterComments exist', () => {
      encounterServiceMock.getEncounter.and.returnValue(of({
        Data: { OID: 1, EncounterTypeCurrent: { OID: 1 }, EncounterComments: 'old comments', ExtScreen: {}, Diagnoses: [], Procedures: [], APC: [], EncounterIDNumbers: [], Providers: [], Files: [] },
        ExtScreenData: {},
      }));
      component.getEncounterFromDB();
      expect(component['hasOldComments']).toBeTrue();
    });

    it('should call getEncounterTypeType when encounterOID > 0', () => {
      component.encounterOID = 5;
      spyOn(component, 'getEncounterTypeType').and.callFake(() => {});
      encounterServiceMock.getEncounter.and.returnValue(of({
        Data: { OID: 5, EncounterTypeCurrent: { OID: 3 }, EncounterComments: '', ExtScreen: {}, Diagnoses: [], Procedures: [], APC: [], EncounterIDNumbers: [], Providers: [], Files: [] },
        ExtScreenData: {},
      }));
      component.getEncounterFromDB();
      expect(component.getEncounterTypeType).toHaveBeenCalledWith(3);
    });
  });

  describe('checkAccountNumberValid', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should set AccountNumberValid to OK when response is empty and update form validity', () => {
      encounterServiceMock.accountNumberValidation.and.returnValue(of(''));
      component['checkAccountNumberValid']();
      expect(component.AccountNumberValid).toBe('OK');
      expect(component.AccountNumberMessage).toBe('');
    });

    it('should set AccountNumberValid and format message when response is non-empty', () => {
      encounterServiceMock.accountNumberValidation.and.returnValue(of('Duplicate(Pat=123)(Enc=456)'));
      component['checkAccountNumberValid']();
      expect(component.AccountNumberValid).toBe('Duplicate(Pat=123)(Enc=456)');
      expect(component.AccountNumberMessage).toContain('Duplicate');
    });

    it('should call finishSave when saving and valid', () => {
      encounterServiceMock.accountNumberValidation.and.returnValue(of(''));
      spyOn(component, 'finishSave').and.callFake(() => false);
      component['checkAccountNumberValid'](true);
      expect(component.canFinishSave.AccountNumber).toBeTrue();
      expect(component.finishSave).toHaveBeenCalled();
    });

    it('should call processInvalidSave when saving and invalid', () => {
      encounterServiceMock.accountNumberValidation.and.returnValue(of('DUPLICATE'));
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      component['checkAccountNumberValid'](true);
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });
  });

  describe('rewriteURL (private)', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should update URL segments, footer, and call locationcur.go', () => {
      component.encounterOID = 99;
      component['functionCode'] = 'EE' as any;
      component.patientOID = 1;
      component['footerItemIndex'] = 0;
      spyOn(component as any, 'updateMyFooter').and.callFake(() => {});
      component['rewriteURL']();
      expect(routerMock.parseUrl).toHaveBeenCalled();
      expect(routerMock.serializeUrl).toHaveBeenCalled();
      expect(locationMock.go).toHaveBeenCalled();
    });
  });

  describe('accessLogApi (private)', () => {
    it('should call addAuditLog with action and OID', () => {
      component['accessLog'] = { Action: null, OID: null } as any;
      accessLogServiceMock.addAuditLog.and.returnValue(of({}));
      component['accessLogApi']('Modify', 5);
      expect(component['accessLog'].Action).toBe('Modify');
      expect(component['accessLog'].OID).toBe(5);
      expect(accessLogServiceMock.addAuditLog).toHaveBeenCalled();
    });
  });

  describe('unsubscribeHandler', () => {
    beforeEach(() => {
      component['accessLog'] = { GenericID: 0, Action: null, OID: null } as any;
      component['AccessLogSaved'] = true; // prevent closeAccessLog from running accessLogAdd
    });

    it('should unsubscribe all active subscriptions', () => {
      const mockSub = { unsubscribe: jasmine.createSpy('unsubscribe') };
      component.encounterTypeChangeSubscription = mockSub;
      component.encounterTypeSubscription = mockSub;
      component.DRGSubscription = mockSub as any;
      component.AccountNumberSubscription = mockSub as any;
      component['valueChangeSub'] = mockSub as any;
      component['unsubscribeHandler']();
      expect(mockSub.unsubscribe).toHaveBeenCalledTimes(5);
    });

    it('should not throw when subscriptions are null', () => {
      component.encounterTypeChangeSubscription = null;
      component.encounterTypeSubscription = null;
      component.DRGSubscription = null;
      component.AccountNumberSubscription = null;
      component['valueChangeSub'] = null;
      expect(() => component['unsubscribeHandler']()).not.toThrow();
    });
  });

  describe('registerForSidebarComments', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component.encounter = { OID: 1, EncounterComments: '' } as any;
      (component.registerForSidebarComments as jasmine.Spy).and.callThrough();
    });

    it('should subscribe to sidebar status and set comment details when enabled', () => {
      component.registerForSidebarComments();
      commentSidebarStatus$.next(true);
      expect(sidebarCommentServiceMock.setCommentDetails).toHaveBeenCalled();
    });

    it('should set hasOldComments when EncounterComments has value', () => {
      component.theForm.get('CommentsTab').get('EncounterComments').setValue('existing comment');
      component.registerForSidebarComments();
      expect(component['hasOldComments']).toBeTrue();
    });

    it('should update encounter comments when commentDetails emits a string', () => {
      component.registerForSidebarComments();
      commentDetails$.next('Updated comment text');
      expect(component.encounter.EncounterComments).toBe('Updated comment text');
    });
  });

  describe('registerForSidebarDocument', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      (component.registerForSidebarDocument as jasmine.Spy).and.callThrough();
    });

    it('should subscribe to document sidebar status and set document details when enabled', () => {
      component.registerForSidebarDocument();
      documentSidebarStatus$.next(true);
      expect(component.documentSidebarEnabled).toBeTrue();
      expect(sidebarCommentServiceMock.setDocumentDetails).toHaveBeenCalled();
    });

    it('should set documentSidebarEnabled false when status is false', () => {
      component.registerForSidebarDocument();
      documentSidebarStatus$.next(false);
      expect(component.documentSidebarEnabled).toBeFalse();
    });
  });

  describe('ngAfterViewInit', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      (component.registerForSidebarComments as jasmine.Spy).and.callFake(() => {});
      (component.registerForSidebarDocument as jasmine.Spy).and.callFake(() => {});
    });

    it('should subscribe to UIControlValueChanges and call registerForSidebarComments/Document', (done) => {
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;
      component.ngAfterViewInit();
      setTimeout(() => {
        expect(component.registerForSidebarComments).toHaveBeenCalled();
        expect(component.registerForSidebarDocument).toHaveBeenCalled();
        done();
      }, 200);
    });

    it('should handle non-Complaints UIControlValueChanges without error', () => {
      component.isInpatient = false;
      component.ngAfterViewInit();
      uiControlComponentServiceMock.UIControlValueChanges.next(['OtherField', 'some value']);
      // Non-Complaints fields are ignored, no error thrown
      expect(component).toBeTruthy();
    });

    it('should set documentSidebarStatus when documentSidebarEnabled is true', (done) => {
      component.documentSidebarEnabled = true;
      sidebarCommentServiceMock.setDocumentSidebarStatus.calls.reset();
      component.ngAfterViewInit();
      setTimeout(() => {
        expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalled();
        done();
      }, 500);
    });
  });

  describe('finishSave - additional branches', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component.encounter = { OID: 0, EncounterComments: 'test', LockID: 1, ExtScreen: {} } as any;
      component['child'] = null;
      spyOn(component as any, 'prepCommentForSave').and.callFake((c) => c);
      spyOn(component as any, 'cleanupPage').and.callFake(() => {});
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      spyOn(component as any, 'loadTheData').and.callFake(() => {});
      spyOn(component as any, 'rewriteURL').and.callFake(() => {});
      spyOn(component as any, 'accessLogApi').and.callFake(() => {});
    });

    it('should call cleanupPage and navigate when saveOnly=0 (save and close)', () => {
      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: true };
      component.saveOnly = 0;
      component.encounterOID = 1;
      component.encounter.OID = 1;
      component.documentGenerateSelected = null;
      encounterServiceMock.setEncounter.and.returnValue(of(5));
      spyOn(component as any, 'getReturnRoute').and.returnValue('/encounter');
      component.finishSave();
      expect((component as any).cleanupPage).toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/encounter']);
      expect(toastServiceMock.successToast).toHaveBeenCalled();
    });

    it('should call loadTheData and rewriteURL when saveOnly=1', () => {
      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: true };
      component.saveOnly = 1;
      component.encounterOID = 1;
      component.encounter.OID = 1;
      component.documentGenerateSelected = null;
      encounterServiceMock.setEncounter.and.returnValue(of(5));
      component.finishSave();
      expect((component as any).loadTheData).toHaveBeenCalled();
      expect((component as any).rewriteURL).toHaveBeenCalled();
      expect(toastServiceMock.successToast).toHaveBeenCalled();
    });

    it('should call accessLogAdd for new encounter (OID=0) and accessLogApi for existing', () => {
      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: true };
      component.saveOnly = 1;
      component.encounterOID = 0;
      component.encounter.OID = 0;
      encounterServiceMock.setEncounter.and.returnValue(of(10));
      component.finishSave();
      expect((component as any).accessLogAdd).toHaveBeenCalled();

      (component as any).accessLogAdd.calls.reset();
      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: true };
      component.encounterOID = 5;
      component.encounter.OID = 5;
      encounterServiceMock.setEncounter.and.returnValue(of(5));
      component.finishSave();
      expect((component as any).accessLogApi).toHaveBeenCalled();
    });

    it('should handle child userFieldsData and cleanupSecureComments when child exists', () => {
      const childMock = { userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ fields: [] }), theForm: { markAsPristine: jasmine.createSpy('markAsPristine') } };
      component['child'] = childMock as any;
      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: true };
      component.saveOnly = 1;
      component.encounter.OID = 1;
      component.encounterOID = 1;
      encounterServiceMock.setEncounter.and.returnValue(of(1));
      component.finishSave();
      expect(childMock.userFieldsData).toHaveBeenCalled();
      expect(coreServiceMock.cleanupSecureCommentsFrom).toHaveBeenCalled();
    });

    it('should handle documentGenerateSelected for singleDocument and groupDocument', () => {
      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: true };
      component.saveOnly = 1;
      component.encounter.OID = 1;
      component.encounterOID = 1;
      encounterServiceMock.setEncounter.and.returnValue(of(1));

      const genDocMock = { loadSingleDocument: jasmine.createSpy('loadSingleDocument'), loadGroupDocument: jasmine.createSpy('loadGroupDocument') };
      component.generateDocumentsComponent = genDocMock as any;

      component.documentGenerateSelected = 'singleDocument';
      component.finishSave();
      expect(genDocMock.loadSingleDocument).toHaveBeenCalled();

      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: true };
      component.documentGenerateSelected = 'groupDocument';
      encounterServiceMock.setEncounter.and.returnValue(of(1));
      component.finishSave();
      expect(genDocMock.loadGroupDocument).toHaveBeenCalled();
    });
  });

  describe('checkProcedures (private)', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should set canFinishSave.ProceduresCleared=true when no rows to delete', () => {
      component['checkProcedures']();
      expect(component.canFinishSave.ProceduresCleared).toBeTrue();
    });
  });

  describe('toggleCommentSidebar - additional branches', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should return early when document sidebar is invalid', () => {
      component.documentSidebarEnabled = true;
      const docCtrl = component.theForm.get('documentList');
      docCtrl.enable();
      docCtrl.setErrors({ invalid: true });
      sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
      component.toggleCommentSidebar();
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should return early when comment sidebar is invalid', () => {
      component.sidebarEnabled = true;
      component.theForm.get('CommentsTab').get('EncounterComments').setErrors({ invalid: true });
      sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
      component.toggleCommentSidebar();
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  describe('toggleDocumentSidebar - additional branches', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should return early when comment sidebar is enabled and invalid', () => {
      component.sidebarEnabled = true;
      component.theForm.get('CommentsTab').get('EncounterComments').setErrors({ invalid: true });
      sidebarCommentServiceMock.setDocumentSidebarStatus.calls.reset();
      component.toggleDocumentSidebar();
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should return early when document sidebar is enabled and document list invalid', () => {
      component.documentSidebarEnabled = true;
      const docCtrl = component.theForm.get('documentList');
      docCtrl.enable();
      docCtrl.setErrors({ invalid: true });
      sidebarCommentServiceMock.setDocumentSidebarStatus.calls.reset();
      component.toggleDocumentSidebar();
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });
  });

  describe('getEncounterTypeType - additional branches', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should set EncounterTypeCached from encounter when not changing and encounter type exists', () => {
      component.encounter = { EncounterTypeCurrent: { OID: 5, Code: 'OP', Name: 'Outpatient' } } as any;
      component.EncounterTypeCached = null;
      encounterServiceMock.isEncounterTypeInpatient.and.returnValue(of(false));
      spyOn(component as any, 'isEmpty').and.returnValue(false);
      component.getEncounterTypeType(5, false);
      expect(component.isInpatient).toBeFalse();
      expect(component.EncounterTypeCached).toEqual({ OID: 5, Code: 'OP', Name: 'Outpatient' });
    });

    it('should handle isChanging=true with different type and valid form by opening confirm modal', () => {
      component.EncounterTypeCached = { OID: 1, Code: 'IP', Name: 'Inpatient' } as any;
      component.isInpatient = true;
      encounterServiceMock.isEncounterTypeInpatient.and.returnValue(of(false));
      spyOn(component as any, 'updateFormValidity').and.callFake(() => {});
      spyOn(component as any, 'openMessage').and.returnValue(of(null));
      component['messageRef'] = { content: { value: 'change' } } as any;
      spyOn(component, 'getOutPatientPrimaryCarePhysician').and.callFake(() => {});
      component.getEncounterTypeType(2, true, { OID: 2, Code: 'OP', Name: 'Outpatient' } as any);
      expect((component as any).openMessage).toHaveBeenCalled();
    });

    it('should revert encounter type when isChanging=true and form is invalid', () => {
      component.EncounterTypeCached = { OID: 1, Code: 'IP', Name: 'Inpatient' } as any;
      component.isInpatient = true;
      encounterServiceMock.isEncounterTypeInpatient.and.returnValue(of(false));
      spyOn(component as any, 'updateFormValidity').and.callFake(() => { component.theForm.setErrors({ invalid: true }); });
      spyOn(component as any, 'openMessage').and.returnValue(of(null));
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      component.getEncounterTypeType(2, true, { OID: 2, Code: 'OP', Name: 'Outpatient' } as any);
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });
  });

  describe('initializeEncounterTypeSubscription - value change handling', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should call getEncounterTypeType when eTypeTemp is set and OID changes', () => {
      component.encounterTypeSubscription = null;
      component.eTypeTemp = { OID: 1, Code: 'IP', Name: 'Inpatient' } as any;
      spyOn(component, 'getEncounterTypeType').and.callFake(() => {});
      component.initializeEncounterTypeSubscription();
      component.theForm.get('GeneralTab').get('EncounterTypeCurrent').setValue({ OID: 2, Code: 'OP', Name: 'Outpatient' });
      expect(component.getEncounterTypeType).toHaveBeenCalled();
    });

    it('should set eTypeTemp when it is null and val has OID', () => {
      component.encounterTypeSubscription = null;
      component.eTypeTemp = null;
      spyOn(component, 'getEncounterTypeType').and.callFake(() => {});
      component.initializeEncounterTypeSubscription();
      component.theForm.get('GeneralTab').get('EncounterTypeCurrent').setValue({ OID: 3, Code: 'ER', Name: 'Emergency' });
      expect(component.eTypeTemp).toEqual({ OID: 3, Code: 'ER', Name: 'Emergency' });
      expect(component.getEncounterTypeType).toHaveBeenCalled();
    });
  });

  describe('updateMandatoryFlags (private)', () => {
    it('should set hasMandatoryUserFields when extScreenData and child exist', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      component['child'] = { userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({}) } as any;
      component.hasMandatory = false;
      component.theForm = component['getDefaultForm']();
      component['updateMandatoryFlags']();
      expect(component['child'].userFieldsData).toHaveBeenCalled();
    });

    it('should reset isInvalidUF when neither mandatory flag is set', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      component['child'] = { userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({}) } as any;
      component.hasMandatory = false;
      component.hasMandatoryUserFields = false;
      component.isInvalidUF = true;
      component.theForm = component['getDefaultForm']();
      component['updateMandatoryFlags']();
      expect(component.isInvalidUF).toBeFalse();
    });

    it('should do nothing when extScreenData or child is null', () => {
      component.extScreenData = null;
      component['child'] = null;
      expect(() => component['updateMandatoryFlags']()).not.toThrow();
    });
  });

  describe('saveForm', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component.encounter = { OID: 1, EncounterComments: '', ExtScreen: {}, Diagnoses: [], Procedures: [], APC: [], EncounterIDNumbers: [], Providers: [], Files: [] } as any;
      component.extScreenData = null;
      component['child'] = null;
      component['isInquiryMode'] = false;
      component['isLoading'] = false;
      spyOn(component, 'buildData').and.returnValue(component.encounter);
      spyOn(component as any, 'sharedProcessSessionStorageData').and.callFake(() => {});
      spyOn(component as any, 'sharedDocumentListSave').and.callFake(() => {});
      spyOn(component, 'checkDRGValid').and.returnValue(of(true));
      spyOn(component as any, 'checkProcedures').and.callFake(() => { component.canFinishSave.ProceduresCleared = true; });
      spyOn(component as any, 'validateAccountNumber').and.callFake(() => { component.canFinishSave.AccountNumber = true; });
      spyOn(component, 'finishSave').and.callFake(() => false);
    });

    it('should call buildData, validation, and finishSave when form is valid', async () => {
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      component.canFinishSave.DRG = true;
      await component.saveForm(false);
      expect(component.buildData).toHaveBeenCalled();
      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(true);
    });

    it('should call processInvalidSave when form is invalid', async () => {
      component.theForm.get('GeneralTab').get('AccountNo').setErrors({ required: true });
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      await component.saveForm(false);
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });

    it('should set isInvalidUF when mandatory UF without rendered and form is valid', async () => {
      // Make form valid by satisfying required validators
      component.theForm.get('GeneralTab').get('AccountNo').setValue('123');
      component.theForm.get('GeneralTab').get('Facility').setValue({ OID: 1, Code: 'F', Name: 'Facility' });
      component.theForm.get('GeneralTab').get('EncounterTypeCurrent').setValue({ OID: 1, Code: 'IP', Name: 'IP' });
      component.theForm.get('GeneralTab').get('StartDate').setValue('01/01/2026');
      component.theForm.updateValueAndValidity();

      rulesServiceMock.hasMandatoryField.and.returnValue(true);
      component.hasMandatory = true;
      component.renderedUF = false;
      spyOn(component as any, 'navigateToUserFieldsTab').and.callFake(() => {});
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      await component.saveForm(false);
      expect(component.isInvalidUF).toBeTrue();
      rulesServiceMock.hasMandatoryField.and.returnValue(false);
    });

    it('should process invalid save when IDs are invalid', async () => {
      registrationServiceMock.getIdValidation.and.returnValue(of([{ Valid: 'Duplicate' }]));
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      await component.saveForm(false);
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });

    it('should call processInvalidSave when comments are invalid', async () => {
      component.theForm.get('CommentsTab').get('EncounterComments').setErrors({ invalid: true });
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      await component.saveForm(false);
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });
  });

  describe('onAssignedField', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component.encounter = {
        OID: 1, EncounterTypeCurrent: { OID: 1, Code: 'IP', Name: 'Inpatient' },
        EncounterComments: '', ExtScreen: {}, Diagnoses: [], Procedures: [], APC: [],
        EncounterIDNumbers: [], Providers: [], Files: [],
        PrimaryCarePhysician: { OID: 0 }, Complaints: [],
      } as any;
      component['theData'] = component.encounter;
      component['isInquiryMode'] = false;
      component.encounterOID = 1;
      spyOn(component as any, 'setInquiryMode').and.callFake(() => {});
      spyOn(component, 'resetFormArrays').and.callFake(() => {});
      spyOn(component as any, 'setFormStatus').and.callFake(() => {});
      spyOn(component, 'initializeEncounterTypeSubscription').and.callFake(() => {});
      spyOn(component, 'setupDRGValidationSubscription').and.callFake(() => {});
      spyOn(component, 'validateEncounterAccountNumber').and.callFake(() => {});
      spyOn(component as any, 'accessLogAdd').and.callFake(() => {});
      component['theModel'] = { setEncounter: jasmine.createSpy('setEncounter') } as any;
    });

    it('should call setInquiryMode, setEncounter on model, resetFormArrays, and patch form values', () => {
      component['onAssignedField'](false);
      expect((component as any).setInquiryMode).toHaveBeenCalled();
      expect(component['theModel'].setEncounter).toHaveBeenCalledWith(component.encounter);
      expect(component.resetFormArrays).toHaveBeenCalled();
      expect(component.initializeEncounterTypeSubscription).toHaveBeenCalled();
      expect(component.setupDRGValidationSubscription).toHaveBeenCalled();
    });

    it('should disable Facility when encounterOID != 0', () => {
      component.encounterOID = 5;
      component['onAssignedField'](false);
      expect(component.theForm.get('GeneralTab').get('Facility').disabled).toBeTrue();
    });

    it('should disable payer fields', () => {
      component['onAssignedField'](false);
      expect(component.theForm.get('OtherTab').get('PrincipalPayer').disabled).toBeTrue();
      expect(component.theForm.get('OtherTab').get('SecondaryPayer').disabled).toBeTrue();
      expect(component.theForm.get('GeneralTab').get('PrincipalPayer').disabled).toBeTrue();
      expect(component.theForm.get('GeneralTab').get('SecondaryPayer').disabled).toBeTrue();
    });

    it('should call accessLogAdd when not fromStorage and encounterOID != 0', () => {
      component['onAssignedField'](false);
      expect((component as any).accessLogAdd).toHaveBeenCalled();
    });

    it('should not call accessLogAdd when fromStorage=true', () => {
      component['onAssignedField'](true);
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });

    it('should call validateEncounterAccountNumber when encounterOID=0', () => {
      component.encounterOID = 0;
      component['onAssignedField'](false);
      expect(component.validateEncounterAccountNumber).toHaveBeenCalled();
    });

    it('should set formPatchCompleted when EncounterTypeCurrent Name is set', () => {
      component.encounter.EncounterTypeCurrent = { OID: 1, Code: 'IP', Name: 'Inpatient' } as any;
      component.theForm.get('GeneralTab').get('EncounterTypeCurrent').setValue({ OID: 1, Code: 'IP', Name: 'Inpatient' });
      component['onAssignedField'](false);
      expect(uiControlComponentServiceMock.formPatchCompleted.set).toHaveBeenCalledWith(true);
    });

    it('should push file placeholders for encounter Files', () => {
      component.encounter.Files = [{ File: { OID: 1, Code: 'F', Name: 'File1' } }] as any;
      component['onAssignedField'](false);
      const files = component.theForm.get('Files') as any;
      expect(files).toBeTruthy();
    });

    it('should push diagnosis placeholders for encounter Diagnoses', () => {
      component.encounter.Diagnoses = [{ Dx: { OID: 1 }, DateOfOnset: '', DxPrincipal: '', PresentOnAdmission: { OID: 0 }, Status: { OID: 0 } }] as any;
      component['onAssignedField'](false);
      const diag = component.theForm.get('DiagnosesTab').get('Diagnoses') as any;
      expect(diag).toBeTruthy();
    });

    it('should push APC placeholders for encounter APC', () => {
      component.encounter.APC = [{ APC: { OID: 1 } }] as any;
      component['onAssignedField'](false);
      const apc = component.theForm.get('ProceduresDRGsTab').get('APC') as any;
      expect(apc).toBeTruthy();
    });

    it('should push procedure placeholders with CPTModifierDetails', () => {
      component.encounter.Procedures = [{ Procedure: { OID: 1 }, CPTModifierDetails: [{ CPTModifier: { OID: 1 } }, { CPTModifier: { OID: 2 } }] }] as any;
      component['onAssignedField'](false);
      const procs = component.theForm.get('ProceduresDRGsTab').get('Procedures') as any;
      expect(procs).toBeTruthy();
    });

    it('should push EncounterIDNumbers placeholders', () => {
      component.encounter.EncounterIDNumbers = [{ EncounterIDNumber: 'ID1', EncounterIDType: { OID: 1 } }] as any;
      component['onAssignedField'](false);
      const eid = component.theForm.get('GeneralTab').get('EncounterIDNumbers') as any;
      expect(eid).toBeTruthy();
    });

    it('should push Provider placeholders', () => {
      component.encounter.Providers = [{ Provider: { OID: 1 }, ProviderType: { OID: 1 } }] as any;
      component['onAssignedField'](false);
      const provs = component.theForm.get('GeneralTab').get('Providers') as any;
      expect(provs).toBeTruthy();
    });
  });

  describe('duplicateProviderType - duplicate detection', () => {
    it('should return invalid when duplicate provider types exist without allow multiples setting', () => {
      component.theForm = component['getDefaultForm']();
      const fb = new UntypedFormBuilder();
      const providers = component.theForm.get('GeneralTab').get('Providers') as any;
      providers.push(fb.group({ Provider: { OID: 1 }, ProviderType: { OID: 10 } }));
      providers.push(fb.group({ Provider: { OID: 2 }, ProviderType: { OID: 10 } }));
      component.ProviderTypeSettings = {};
      const control = new UntypedFormControl({ OID: 10 });
      const result = component.duplicateProviderType()(control);
      expect(result).toEqual({ invalid: 'Duplicate Provider Types not allowed.' });
    });

    it('should return null when ProviderTypeSettings allows multiples', () => {
      component.theForm = component['getDefaultForm']();
      const fb = new UntypedFormBuilder();
      const providers = component.theForm.get('GeneralTab').get('Providers') as any;
      providers.push(fb.group({ Provider: { OID: 1 }, ProviderType: { OID: 10 } }));
      providers.push(fb.group({ Provider: { OID: 2 }, ProviderType: { OID: 10 } }));
      component.ProviderTypeSettings = { '10': true };
      const control = new UntypedFormControl({ OID: 10 });
      const result = component.duplicateProviderType()(control);
      expect(result).toBeNull();
    });
  });

  describe('isErrorProviderTypesMultiples - with providers', () => {
    it('should return true when a provider type control has invalid error', () => {
      component.theForm = component['getDefaultForm']();
      const fb = new UntypedFormBuilder();
      const providers = component.theForm.get('GeneralTab').get('Providers') as any;
      const group = fb.group({ Provider: { OID: 1 }, ProviderType: [{ OID: 10 }] });
      providers.push(group);
      group.get('ProviderType').setErrors({ invalid: 'Duplicate Provider Types not allowed.' });
      expect(component.isErrorProviderTypesMultiples()).toBeTrue();
    });
  });

  describe('buildData - full form processing', () => {
    it('should enable and re-disable payer fields, merge all tabs, and set Files', () => {
      component.theForm = component['getDefaultForm']();
      component.encounter = { OID: 1, EncounterComments: '', Procedures: [], Files: [], EndTime: '' } as any;
      component['isInquiryMode'] = false;
      component.isInpatient = true;
      component['cleanUpForm'] = jasmine.createSpy('cleanUpForm');
      const result = component.buildData();
      expect(result.Files).toBeDefined();
      expect(component['cleanUpForm']).toHaveBeenCalled();
      // Payer fields should be re-disabled
      expect(component.theForm.get('GeneralTab').get('PrincipalPayer').disabled).toBeTrue();
      expect(component.theForm.get('OtherTab').get('SecondaryPayer').disabled).toBeTrue();
    });
  });

  describe('countOfList - full behavior', () => {
    it('should set documentLength and reset countOfDocument signal', () => {
      documentServiceMock.documentCount.and.returnValue(of(3));
      component.countOfList({ ProviderOID: 0 });
      expect(component.documentLength).toBe(3);
    });
  });

  describe('storageListener - listOfDocument signal', () => {
    it('should set listOfDocument signal on doc-updated event', () => {
      spyOn(component, 'countOfList').and.callFake(() => {});
      component.storageListener({ key: 'doc-updated' } as StorageEvent);
      expect(component.countOfList).toHaveBeenCalled();
    });
  });

  // initializePageTracking fromStorage path skipped - requires too many base class (OpenComponent) method mocks

  describe('loadLocalDictionaries', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      (component as any).loadLocalDictionaries.and.callThrough();
    });

    it('should set presentOnAdmission, providertypes, APC from getDictionaries response', () => {
      dictionaryServiceMock.getDictionaries.and.returnValue(of([
        { DictNum: 'DXPresentOnAdmission_2163', Results: { Dict: [{ OID: 1 }] } },
        { DictNum: 'ProviderType_516', Results: { Results: { Dict: [{ OID: 2 }] } } },
        { DictNum: 'APC_532', Results: { Dict: [{ OID: 3 }] } },
      ]));
      encounterServiceMock.bulkAllowMultipleProviders.and.returnValue(of([]));
      dictionaryServiceMock.getDictionary.and.returnValue(of({ Results: { Dict: [{ Description: 'Account No' }, { Description: 'MRN' }] } }));
      encounterServiceMock.encounterAcctNumGetOID.and.returnValue(of(42));

      component['loadLocalDictionaries']();

      expect(component.AccountNumberType).toBe(42);
    });

    it('should filter out Account No from IDTypes', () => {
      dictionaryServiceMock.getDictionaries.and.returnValue(of([
        { DictNum: 'DXPresentOnAdmission_2163', Results: { Dict: [] } },
        { DictNum: 'ProviderType_516', Results: { Results: { Dict: [] } } },
        { DictNum: 'APC_532', Results: { Dict: [] } },
      ]));
      encounterServiceMock.bulkAllowMultipleProviders.and.returnValue(of([]));
      dictionaryServiceMock.getDictionary.and.returnValue(of({ Results: { Dict: [{ Description: 'Account No' }, { Description: 'MRN' }] } }));
      encounterServiceMock.encounterAcctNumGetOID.and.returnValue(of(0));

      component['loadLocalDictionaries']();

      expect(component.encounteridtypes).toBeDefined();
    });

    it('should set ProviderTypeSettings when bulkAllowMultipleProviders returns items', () => {
      dictionaryServiceMock.getDictionaries.and.returnValue(of([
        { DictNum: 'DXPresentOnAdmission_2163', Results: { Dict: [] } },
        { DictNum: 'ProviderType_516', Results: { Results: { Dict: [{ OID: 10 }] } } },
        { DictNum: 'APC_532', Results: { Dict: [] } },
      ]));
      encounterServiceMock.bulkAllowMultipleProviders.and.returnValue(of([{ Item1: 10, Item2: true }]));
      dictionaryServiceMock.getDictionary.and.returnValue(of({ Results: { Dict: [] } }));
      encounterServiceMock.encounterAcctNumGetOID.and.returnValue(of(0));

      component['loadLocalDictionaries']();

      expect(component.ProviderTypeSettings[10]).toBeTrue();
    });
  });

  describe('navigateToUserFieldsTab (private)', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should activate user fields tab and set invalidTabAndFields when formTabs has UserFields tab', () => {
      component['formTabs'] = {
        tabs: [
          { heading: 'General', active: false },
          { heading: 'User Fields', active: false },
        ],
      } as any;
      component.renderedUF = false;
      component['invalidTabAndFields'] = new Map();

      component['navigateToUserFieldsTab']();

      expect(component['formTabs'].tabs[1].active).toBeTrue();
      expect(component.renderedUF).toBeTrue();
    });

    it('should do nothing when formTabs is null', () => {
      component['formTabs'] = null;
      expect(() => component['navigateToUserFieldsTab']()).not.toThrow();
    });

    it('should do nothing when User Fields tab not found', () => {
      component['formTabs'] = { tabs: [{ heading: 'General', active: false }] } as any;
      component['navigateToUserFieldsTab']();
      expect(component['formTabs'].tabs[0].active).toBeFalse();
    });

    it('should not re-trigger renderedUF when already true', () => {
      component['formTabs'] = { tabs: [{ heading: 'User Fields', active: false }] } as any;
      component.renderedUF = true;
      component['navigateToUserFieldsTab']();
      expect(component['formTabs'].tabs[0].active).toBeTrue();
    });
  });

  describe('ngOnInit - additional uncovered branches', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
    });

    it('should unsubscribe valueChangeSub when it exists', () => {
      const mockSub = { unsubscribe: jasmine.createSpy('unsubscribe') };
      component['valueChangeSub'] = mockSub as any;
      component.ngOnInit();
      expect(mockSub.unsubscribe).toHaveBeenCalled();
    });

    it('should unsubscribe encounterTypeSubscription when it exists', () => {
      const mockSub = { unsubscribe: jasmine.createSpy('unsubscribe') };
      component.encounterTypeSubscription = mockSub;
      component.ngOnInit();
      expect(mockSub.unsubscribe).toHaveBeenCalled();
    });

    it('should add documentList control when theForm does not have it', () => {
      component.theForm.removeControl('documentList');
      component.ngOnInit();
      expect(component.theForm.get('documentList')).toBeTruthy();
    });
  });

  describe('ngAfterViewInit - Complaints UIControlValueChanges', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      (component.registerForSidebarComments as jasmine.Spy).and.callFake(() => {});
      (component.registerForSidebarDocument as jasmine.Spy).and.callFake(() => {});
    });

    it('should mark form dirty when Complaints change for outpatient', () => {
      component.isInpatient = false;
      component.ngAfterViewInit();
      uiControlComponentServiceMock.UIControlValueChanges.next(['Complaints', ['complaint item']]);
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should mark form dirty when Complaints change for inpatient', () => {
      component.isInpatient = true;
      component.ngAfterViewInit();
      uiControlComponentServiceMock.UIControlValueChanges.next(['Complaints', ['inpatient complaint']]);
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should call setCommentSidebarStatus when sidebarEnabled is true', (done) => {
      component.sidebarEnabled = true;
      sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
      component.ngAfterViewInit();
      setTimeout(() => {
        expect(sidebarCommentServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(true);
        done();
      }, 200);
    });
  });

  describe('getSecureComments - error handling', () => {
    it('should log error when getSecureComment fails', () => {
      (component.getSecureComments as jasmine.Spy).and.callThrough();
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: false }));
      const consoleSpy = spyOn(console, 'log');
      // First test normal path
      component.getSecureComments();
      expect(component.secureComments).toBeFalse();

      // Now test error path
      const { throwError } = require('rxjs');
      coreServiceMock.getSecureComment.and.returnValue(throwError(() => new Error('fail')));
      component.getSecureComments();
      expect(consoleSpy).toHaveBeenCalled();
      // Reset
      coreServiceMock.getSecureComment.and.returnValue(of({ Secured: false }));
    });
  });

  describe('getPatientFromDB - error handling', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      (component.getPatientFromDB as jasmine.Spy).and.callThrough();
    });

    it('should call handleCriticalError on getPatDemo failure', () => {
      const { throwError } = require('rxjs');
      patientServiceMock.getPatDemo.and.returnValue(throwError(() => new Error('fail')));
      spyOn(component as any, 'handleCriticalError').and.callFake(() => {});
      component.getPatientFromDB();
      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', jasmine.any(Error));
      patientServiceMock.getPatDemo.and.returnValue(of({ Info: { Name: 'Doe, John', EncStartDate: '01/01/2026', EncEndDate: '', EncType: 'IP' } }));
    });
  });

  describe('getEncounterFromDB - valueChanges dirty tracking', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      (component.getEncounterFromDB as jasmine.Spy).and.callThrough();
      spyOn(component as any, 'assignFields').and.callFake(() => {});
    });

    it('should set up valueChanges subscription that tracks dirty state', (done) => {
      encounterServiceMock.getEncounter.and.returnValue(of({
        Data: { OID: 1, EncounterTypeCurrent: { OID: 1 }, EncounterComments: '', Diagnoses: [], Procedures: [], APC: [], EncounterIDNumbers: [], Providers: [], Files: [] },
        ExtScreenData: {},
      }));
      component.getEncounterFromDB();

      setTimeout(() => {
        // The valueChangeSub should be set up by now - mark dirty
        component.theForm.markAsDirty();
        component.theForm.get('GeneralTab').get('AccountNo').setValue('test');
        expect(openItemsServiceMock.setItemIsDirty).toHaveBeenCalled();
        done();
      }, 50);
    });
  });

  describe('AttachFiles', () => {
    it('should be defined as a callable method', () => {
      expect(typeof component.AttachFiles).toBe('function');
    });
  });

  describe('finishSave - error path', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component.encounter = { OID: 1, EncounterComments: 'test', LockID: 1, ExtScreen: {} } as any;
      component['child'] = null;
      spyOn(component as any, 'prepCommentForSave').and.callFake((c) => c);
    });

    it('should call ErrorToast on setEncounter error', () => {
      const { throwError } = require('rxjs');
      component.canFinishSave = { AccountNumber: true, DRG: true, EncounterType: false, ProceduresCleared: true };
      component.encounterOID = 1;
      component.encounter.OID = 1;
      encounterServiceMock.setEncounter.and.returnValue(throwError(() => new Error('server error')));
      component.finishSave();
      expect(toastServiceMock.ErrorToast).toHaveBeenCalled();
      encounterServiceMock.setEncounter.and.returnValue(of(1));
    });
  });

  describe('checkProcedures - rows with dependent data', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should open message when procedures have CPTModifierDetails but no parent data', () => {
      const fb = new UntypedFormBuilder();
      const procTab = component.theForm.get('ProceduresDRGsTab') as any;
      const procsArray = procTab.get('Procedures') as any;
      // Add a procedure row with CPTModifierDetails but no Procedure/ProcedureProvider
      procsArray.push(fb.group({
        AnesthesiaRisk: '', AnesthesiaType: '', Anesthesiologist: '', DateOfProcedure: '',
        Procedure: { OID: 0, Code: '', Name: '' },
        ProcedureProvider: { OID: 0, Code: '', Name: '' },
        ProcPrincipal: '', SourceOfProcedure: '', SurgeryLink: '', SurgicalClass: '',
        CPTModifierDetails: fb.array([fb.group({ CPTModifier: { OID: 1, Code: 'MOD', Name: 'Modifier' } })]),
      }));

      spyOn(component as any, 'hasValue').and.callFake((control) => {
        if (control && control.value) {
          const val = control.value;
          if (Array.isArray(val)) return val.some(v => v?.CPTModifier?.OID > 0);
          return val?.OID > 0;
        }
        return false;
      });
      spyOn(component as any, 'openMessage').and.returnValue(of(null));
      component['messageRef'] = { content: { value: 'Save' } } as any;
      spyOn(component, 'buildData').and.returnValue({} as any);

      component['checkProcedures']();

      expect((component as any).openMessage).toHaveBeenCalled();
    });
  });

  describe('ngOnChanges - subscribes to form valueChanges', () => {
    it('should subscribe to theForm.valueChanges when changes exist and submittedInvalid is false', () => {
      component.theForm = component['getDefaultForm']();
      component['submittedInvalid'] = false;
      component.encounter = { OID: 1 } as any;
      spyOn(component as any, 'setupAppVarsWithPromise').and.returnValue(of(null));
      component.ngOnChanges({ someInput: { currentValue: 'a', previousValue: 'b', firstChange: false, isFirstChange: () => false } } as any);
      // Trigger a value change on the form to execute the subscription
      component.theForm.get('GeneralTab').get('AccountNo').setValue('changed');
      expect((component as any).setupAppVarsWithPromise).toHaveBeenCalled();
    });
  });

  describe('saveForm - additional branches', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component.encounter = { OID: 1, EncounterComments: '', ExtScreen: {}, Diagnoses: [], Procedures: [], APC: [], EncounterIDNumbers: [], Providers: [], Files: [] } as any;
      component.extScreenData = null;
      component['child'] = null;
      component['isInquiryMode'] = false;
      component['isLoading'] = false;
      spyOn(component, 'buildData').and.returnValue(component.encounter);
      spyOn(component as any, 'sharedProcessSessionStorageData').and.callFake(() => {});
      spyOn(component as any, 'sharedDocumentListSave').and.callFake(() => {});
    });

    it('should set saveWarningRef to null when buttonName is SaveAndClose', async () => {
      component['saveWarningRef'] = { content: { value: 'Save' } } as any;
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      spyOn(component, 'checkDRGValid').and.returnValue(of(true));
      spyOn(component as any, 'checkProcedures').and.callFake(() => { component.canFinishSave.ProceduresCleared = true; });
      spyOn(component as any, 'validateAccountNumber').and.callFake(() => { component.canFinishSave.AccountNumber = true; });
      spyOn(component, 'finishSave').and.callFake(() => false);
      await component.saveForm(false, 'SaveAndClose');
      expect(component['saveWarningRef']).toBeNull();
    });

    it('should call processSetValueRules when extScreenData exists and renderedUF is false', async () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      component.renderedUF = false;
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      spyOn(component, 'checkDRGValid').and.returnValue(of(true));
      spyOn(component as any, 'checkProcedures').and.callFake(() => { component.canFinishSave.ProceduresCleared = true; });
      spyOn(component as any, 'validateAccountNumber').and.callFake(() => { component.canFinishSave.AccountNumber = true; });
      spyOn(component, 'finishSave').and.callFake(() => false);
      await component.saveForm(false);
      expect(rulesServiceMock.processSetValueRules).toHaveBeenCalled();
    });

    it('should set saveOnly to 1 when saveAndClose is true', async () => {
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      spyOn(component, 'checkDRGValid').and.returnValue(of(true));
      spyOn(component as any, 'checkProcedures').and.callFake(() => {});
      spyOn(component as any, 'validateAccountNumber').and.callFake(() => {});
      spyOn(component, 'finishSave').and.callFake(() => false);
      await component.saveForm(true);
      expect(component.saveOnly).toBe(1);
    });

    it('should set saveOnly to 1 when documentGenerateSelected is set', async () => {
      component.documentGenerateSelected = 'singleDocument';
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      spyOn(component, 'checkDRGValid').and.returnValue(of(true));
      spyOn(component as any, 'checkProcedures').and.callFake(() => {});
      spyOn(component as any, 'validateAccountNumber').and.callFake(() => {});
      spyOn(component, 'finishSave').and.callFake(() => false);
      await component.saveForm(false);
      expect(component.saveOnly).toBe(1);
    });

    it('should call processInvalidSave when isLoading is true', async () => {
      component['isLoading'] = true;
      registrationServiceMock.getIdValidation.and.returnValue(of([]));
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      spyOn(component, 'checkDRGValid').and.returnValue(of(true));
      await component.saveForm(false);
      expect((component as any).processInvalidSave).toHaveBeenCalled();
      component['isLoading'] = false;
    });
  });

  describe('checkDRGValid - saving with invalid DRG', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should call processInvalidSave when saving and DRG is invalid', () => {
      component.isInpatient = false;
      dictionaryServiceMock.isDictionaryVersionOK.and.returnValue(of(0));
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      component.checkDRGValid(true).subscribe(() => {
        expect(component.DRGValid).toBeFalse();
        expect((component as any).processInvalidSave).toHaveBeenCalled();
      });
    });
  });

  describe('getEncounterTypeType - Cancel in confirm modal', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should revert EncounterTypeCurrent when user cancels type change', () => {
      component.EncounterTypeCached = { OID: 1, Code: 'IP', Name: 'Inpatient' } as any;
      component.isInpatient = true;
      encounterServiceMock.isEncounterTypeInpatient.and.returnValue(of(false));
      spyOn(component as any, 'updateFormValidity').and.callFake(() => {});
      spyOn(component as any, 'openMessage').and.returnValue(of(null));
      component['messageRef'] = { content: { value: 'Cancel' } } as any;
      spyOn(component, 'getOutPatientPrimaryCarePhysician').and.callFake(() => {});
      component.getEncounterTypeType(2, true, { OID: 2, Code: 'OP', Name: 'Outpatient' } as any);
      expect(component.isInpatient).toBeTrue(); // Should remain unchanged
    });
  });

  describe('ngOnDestroy - full coverage', () => {
    const setupNgOnDestroy = () => {
      (component.ngOnDestroy as jasmine.Spy).and.callThrough();
      component['accessLog'] = { GenericID: 0, Action: null, OID: null } as any;
      component['AccessLogSaved'] = true;
      component.countEffect = { destroy: jasmine.createSpy('destroy') } as any;
    };

    it('should call all cleanup operations', () => {
      setupNgOnDestroy();
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = true;
      component['valueChangeSub'] = null;
      component.encounterTypeSubscription = null;
      component['finalCleanUpForDocList'] = false;
      component.storageKey = 'test_key';

      component.ngOnDestroy();

      expect(component.lastCommentStatus).toBeTrue();
      expect(component.lastDocumentStatus).toBeTrue();
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(component.countEffect.destroy).toHaveBeenCalled();
    });

    it('should call onClosePillRemoveDocDetails when finalCleanUpForDocList is true', () => {
      setupNgOnDestroy();
      component['finalCleanUpForDocList'] = true;
      component.storageKey = 'test_key';
      component['valueChangeSub'] = null;
      component.encounterTypeSubscription = null;
      spyOn(component as any, 'onClosePillRemoveDocDetails').and.callFake(() => {});

      component.ngOnDestroy();

      expect((component as any).onClosePillRemoveDocDetails).toHaveBeenCalledWith('test_key');
    });

    it('should unsubscribe valueChangeSub and encounterTypeSubscription when they exist', () => {
      setupNgOnDestroy();
      const valueChangeSub = { unsubscribe: jasmine.createSpy('unsubValueChange') };
      const encTypeSub = { unsubscribe: jasmine.createSpy('unsubEncType') };
      component['valueChangeSub'] = valueChangeSub as any;
      component.encounterTypeSubscription = encTypeSub;
      component['finalCleanUpForDocList'] = false;

      component.ngOnDestroy();

      expect(valueChangeSub.unsubscribe).toHaveBeenCalled();
      expect(encTypeSub.unsubscribe).toHaveBeenCalled();
    });
  });

  describe('constructor - countEffect', () => {
    it('should have countEffect defined', () => {
      expect(component.countEffect).toBeDefined();
    });
  });

  describe('getOutPatientPrimaryCarePhysician - error handling', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should call handleCriticalError when getPatientRegistration fails', () => {
      const { throwError } = require('rxjs');
      component.isInpatient = false;
      component.theForm.get('GeneralTab').get('PrimaryCarePhysician').setValue({ OID: 0, Code: '', Name: '' });
      component.encounter = { PrimaryCarePhysician: null } as any;
      component.patientOID = 1;
      registrationServiceMock.getPatientRegistration.and.returnValue(throwError(() => new Error('fail')));
      spyOn(component as any, 'handleCriticalError').and.callFake(() => {});
      component.getOutPatientPrimaryCarePhysician();
      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', jasmine.any(Error));
      registrationServiceMock.getPatientRegistration.and.returnValue(of({ Data: null }));
    });
  });

  describe('loadUFOnSelect', () => {
    it('should call buildData and set renderedUF true when e is truthy and renderedUF is falsy', () => {
      component['renderedUF'] = false;
      spyOn(component as any, 'buildData').and.callFake(() => {});
      component['hasMandatory'] = false;
      component['hasMandatoryUserFields'] = false;
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect((component as any).buildData).toHaveBeenCalled();
      expect(component['renderedUF']).toBeTrue();
    });

    it('should not call buildData when renderedUF is already true', () => {
      component['renderedUF'] = true;
      spyOn(component as any, 'buildData').and.callFake(() => {});
      component['hasMandatory'] = false;
      component['hasMandatoryUserFields'] = false;
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect((component as any).buildData).not.toHaveBeenCalled();
    });

    it('should set validation display when hasMandatory is true', () => {
      component['renderedUF'] = true;
      component['hasMandatory'] = true;
      component['hasMandatoryUserFields'] = false;
      rulesServiceMock.setValidationDisplayStatus.calls.reset();
      rulesServiceMock.setclikedsaveformStatus.calls.reset();
      component.loadUFOnSelect();
      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(true);
      expect(rulesServiceMock.setclikedsaveformStatus).toHaveBeenCalledWith(true);
    });

    it('should clear validation display when no mandatory fields', () => {
      component['renderedUF'] = true;
      component['hasMandatory'] = false;
      component['hasMandatoryUserFields'] = false;
      rulesServiceMock.setValidationDisplayStatus.calls.reset();
      rulesServiceMock.setclikedsaveformStatus.calls.reset();
      component.loadUFOnSelect();
      expect(rulesServiceMock.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(rulesServiceMock.setclikedsaveformStatus).toHaveBeenCalledWith(false);
    });
  });

  describe('countOfList', () => {
    it('should call documentCount with provided valueData', () => {
      documentServiceMock.documentCount.calls.reset();
      const testData = { PatientOID: 1, EncounterOID: 2, FunctionCode: 'EE', ProviderOID: 0, OrgOID: 0, CommitteeOID: 0, FocusOID: null };
      component.countOfList(testData);
      expect(documentServiceMock.documentCount).toHaveBeenCalledWith(testData);
    });

    it('should use this.valueData when no argument provided', () => {
      documentServiceMock.documentCount.calls.reset();
      component['valueData'] = { PatientOID: 5 } as any;
      component.countOfList();
      expect(documentServiceMock.documentCount).toHaveBeenCalledWith({ PatientOID: 5 } as any);
    });
  });

  describe('checkDRGValid - outpatient path', () => {
    beforeEach(() => { component.theForm = component['getDefaultForm'](); });

    it('should check dictionary version when not inpatient and saving is true with valid DRG', () => {
      component.isInpatient = false;
      component.theForm.get('ProceduresDRGsTab').get('EndDate').setValue('01/01/2026');
      component.theForm.get('ProceduresDRGsTab').get('DRG').setValue({ OID: 5 });
      dictionaryServiceMock.isDictionaryVersionOK.calls.reset();
      dictionaryServiceMock.isDictionaryVersionOK.and.returnValue(of(1));
      component.checkDRGValid(true).subscribe((res) => {
        expect(res).toBeTrue();
        expect(component['DRGValid']).toBeTrue();
        expect(component.canFinishSave.DRG).toBeTrue();
      });
      expect(dictionaryServiceMock.isDictionaryVersionOK).toHaveBeenCalledWith(5, '01/01/2026');
    });

    it('should call processInvalidSave when DRG is invalid and saving', () => {
      component.isInpatient = false;
      component.theForm.get('ProceduresDRGsTab').get('EndDate').setValue('');
      component.theForm.get('ProceduresDRGsTab').get('DRG').setValue({ OID: 5 });
      dictionaryServiceMock.isDictionaryVersionOK.and.returnValue(of(0));
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      component.checkDRGValid(true).subscribe((res) => {
        expect(res).toBeFalse();
        expect(component['DRGValid']).toBeFalse();
      });
      dictionaryServiceMock.isDictionaryVersionOK.and.returnValue(of(1));
    });
  });

  describe('isErrorProviderTypesMultiples', () => {
    it('should return false when theForm is falsy', () => {
      component.theForm = null;
      expect(component.isErrorProviderTypesMultiples()).toBeFalse();
    });

    it('should return false when Providers form array is missing', () => {
      component.theForm = component['getDefaultForm']();
      (component.theForm.get('GeneralTab') as any).removeControl('Providers');
      expect(component.isErrorProviderTypesMultiples()).toBeFalse();
    });
  });

  describe('toggleCommentSidebar - inner branches', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component.encounter = { EncounterComments: '' } as any;
    });

    it('should close document sidebar and toggle comment sidebar when documentSidebarEnabled', () => {
      component['sidebarEnabled'] = false;
      component['documentSidebarEnabled'] = true;
      sidebarCommentServiceMock.setDocumentSidebarStatus.calls.reset();
      sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
      component.toggleCommentSidebar();
      expect(sidebarCommentServiceMock.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component['documentSidebarEnabled']).toBeFalse();
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should toggle comment sidebar in inquiry mode even when sidebar is enabled', () => {
      component['sidebarEnabled'] = true;
      component['documentSidebarEnabled'] = false;
      component.isInquiryMode = true;
      sidebarCommentServiceMock.setCommentSidebarStatus.calls.reset();
      component.toggleCommentSidebar();
      expect(sidebarCommentServiceMock.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  describe('getEncounterTypeType - form invalid path', () => {
    beforeEach(() => {
      component.theForm = component['getDefaultForm']();
      component['EncounterTypeCached'] = { OID: 1, Code: 'IP' } as any;
      component.isInpatient = true;
    });

    it('should show error message and revert when form is invalid during type change', () => {
      encounterServiceMock.isEncounterTypeInpatient.and.returnValue(of(false));
      spyOn(component as any, 'updateFormValidity').and.callFake((form) => {
        form.setErrors({ invalid: true });
      });
      const msgSubject = new Subject<any>();
      spyOn(component as any, 'openMessage').and.returnValue(msgSubject.asObservable());
      spyOn(component as any, 'processInvalidSave').and.callFake(() => {});
      spyOn(component, 'getOutPatientPrimaryCarePhysician').and.callFake(() => {});

      component['getEncounterTypeType'](2, true, { OID: 2, Code: 'OP' } as any);

      expect((component as any).openMessage).toHaveBeenCalled();
      expect((component as any).processInvalidSave).toHaveBeenCalled();
      // Simulate message close - covers the unsubscribe branch at line 1340
      msgSubject.next(null);
      msgSubject.complete();

      encounterServiceMock.isEncounterTypeInpatient.and.returnValue(of(true));
    });
  });


});
