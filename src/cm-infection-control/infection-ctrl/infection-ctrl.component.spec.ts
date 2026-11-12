import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import {
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { of, throwError, Subject } from 'rxjs';
import { InfectionCtrlComponent } from './infection-ctrl.component';
import {
  AuthenticationService,
  PatientService,
  LockingService,
  AccessLogService,
  OpenitemsService,
  closePillEventData,
  InfectionControlService,
} from 'src/cm-services/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { MessageIcon, MessageButtonType, MessageAction } from 'src/cm-core/modal/message/message.component';
import { ChangeDetectorRef } from '@angular/core';
import { InfectionControlTabHeaders, InfectionControlTabs } from 'src/cm-model/infection-control';
import {
  InfectionControl,
  Surgery,
  EpisodeLUResults,
  MidasFunctions,
  // The GENERATED api CoreService is a different class from src/cm-services/core/core.service (imported
  // above as CoreService). FileService and DictionaryService — both `providedIn: 'root'` and both reached
  // lazily from AttachFiles()/openInfectionComments() — inject the generated one, which is only provided
  // by ApiModule and so is absent from the TestBed root injector (NG0201). Stub it explicitly.
  CoreService as ApiCoreService,
} from 'projects/cm-midas-api';
import { EMPTY_DICT_ENTRY } from './infection-ctrl-row-builders';

describe('InfectionCtrlComponent', () => {
  let component: InfectionCtrlComponent;
  let fixture: ComponentFixture<InfectionCtrlComponent>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockInfectionService: jasmine.SpyObj<InfectionControlService>;
  let mockOpenItemsService: jasmine.SpyObj<OpenitemsService>;
  let mockLockingService: jasmine.SpyObj<LockingService>;
  let mockCoreService: jasmine.SpyObj<CoreService>;
  let mockDocumentService: jasmine.SpyObj<DocumentService>;
  let mockAccessLogService: jasmine.SpyObj<AccessLogService>;
  let mockLoaderService: jasmine.SpyObj<LoaderService>;
  let mockRulesService: jasmine.SpyObj<RulesService>;
  let mockSpinner: jasmine.SpyObj<NgxSpinnerService>;
  let mockToastr: jasmine.SpyObj<ToastrService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockCommonPropertiesService: jasmine.SpyObj<CommonPropertiesService>;
  let mockUIControlService: jasmine.SpyObj<UIControlComponentService>;
  let mockCmCaseManagementService: jasmine.SpyObj<CmCaseManagementService>;
  let mockActivatedRoute: any;
  let fb: UntypedFormBuilder;

  const mockPatientData = {
    Info: {
      Name: 'Doe, John',
      SSN: '123-45-6789',
      EncStartDate: '2026-01-15',
      EncType: 'Inpatient',
    },
    OID: 123,
  };

  const mockInfectionData: InfectionControl = {
    OID: 1,
    LockID: 100,
    PatientOID: 123,
    EncounterOID: 456,
    SurgeryOID: 789,
    SurgeryLockID: 200,
    DateOfOnset: '2026-01-01',
    Infection: { OID: 1, Name: 'MRSA' },
    Comments: 'Test comments',
    Files: [],
    Agency: [],
    PredispTreatment: [],
    Procedures: [],
    EncounterProcedures: [],
    Antimicrobials: [],
    Isolations: [],
    PreopAntimicrobials: [],
    Organisms: [],
    RiskFactors: [],
    Diagnostics: [],
    Implants: [],
  };

  beforeEach(async () => {
    // OpenComponent defaults to a REAL SessionStorageService (opencomponent.ts), keyed only on
    // footerItemIndex ('OpenItems|<index>') - not on componentKey/functionCode - and that storage
    // survives across every spec file in the same Karma/Chrome run. Other specs (e.g.
    // system-security.component.spec.ts) mock getItemIndexByProp to return 0 to simulate an "existing
    // pill" and leave their own data behind under that same key; since this spec also resolves
    // footerItemIndex to 0 (mockOpenItemsService.getItemIndexByProp below), ngOnInit would otherwise
    // restore that leftover data instead of reading the mocked route params.
    sessionStorage.clear();
    // Create mock services
    mockAuthService = jasmine.createSpyObj(
      'AuthenticationService',
      [
        'hasFunctionOrWorklistFunctionSecurity',
        'getUser',
        // ModuleComponent.ngOnDestroy calls this on every fixture teardown.
        'isUserLoggedIn',
        // Secured-entry lookups (dictionary controls) query this during form construction.
        'allowLookupForSecuredEntry',
      ],
      {
        // Document list is keyed by the ENTRY code, so an inquiry function is mapped through
        // cmFunctions.getEditFromView (initDocumentList).
        cmFunctions: {
          getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('IE'),
        },
      }
    );
    mockPatientService = jasmine.createSpyObj('PatientService', ['getPatDemo', 'setPatient', 'clearPatient']);
    mockRouter = jasmine.createSpyObj('Router', ['navigate', 'parseUrl', 'serializeUrl'], {
      routeReuseStrategy: { shouldReuseRoute: () => false },
      events: new Subject(),
      url: '',
    });
    // Default shape rewriteURL() reads (an empty-but-valid UrlTree) — tests that care about the
    // rewritten segments/URL override these two per-case.
    mockRouter.parseUrl.and.returnValue({ root: { children: { primary: { segments: [{ path: '0' }] } } } } as any);
    mockRouter.serializeUrl.and.returnValue('');
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide'], {
      onHidden: new Subject(),
    });
    mockInfectionService = jasmine.createSpyObj('InfectionControlService', [
      'getInfectionControl',
      'getSiteParameter',
      'getSurgery',
      'buildProcedureLookup',
      'saveInfectionControl',
      'removeLock',
      'setFocusDate',
      'getNnis',
      'getInfectionComments',
    ]);
    // The full pill-lifecycle surface used by OpenComponent/ModuleComponent, not just the handful of
    // methods this component calls directly — the base classes touch the rest during construction,
    // traversal and teardown.
    mockOpenItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'addItem',
        'getItem',
        'getItemList',
        'getItemProp',
        'getItemIndexByProp',
        'registerItem',
        'removeItem',
        'selectItem',
        'setItemRoute',
        'setItemIsDirty',
        'setItemName',
        'setItemDescription',
        'setItemDescriptionMod',
        'setItemDescriptionType',
        'setItemKey',
        'getTraversalIndex',
        'markTraversal',
        'getPreviousAvailablePill',
        'cameFromWorklist',
      ],
      {
        pillCloseEvent: new Subject<closePillEventData>(),
        accessArray: [],
        pendingCancelPillIndex: null,
        // rewriteURL() indexes into this by footerItemIndex — a generously-sized default of empty
        // pill entries covers every footerItemIndex a test sets without each one having to stub it.
        cmItemList: { OpenItems: Array.from({ length: 50 }, () => ({ route: '', componentKey: '' })) },
      }
    );
    // A non-empty list keeps OpenComponent from running its "no pills yet, bootstrap the Home pill"
    // branch, which would navigate away mid-test.
    mockOpenItemsService.getItemList.and.returnValue([{ componentKey: '' }] as any);
    // ModuleComponent reads `getItem(...).componentKey` when persisting/restoring pill state.
    mockOpenItemsService.getItem.and.returnValue({ componentKey: '' } as any);
    mockOpenItemsService.getItemIndexByProp.and.returnValue(0);
    mockOpenItemsService.getTraversalIndex.and.returnValue(0);
    mockLockingService = jasmine.createSpyObj('LockingService', ['releaseLock', 'removeLock']);
    // `documentCount` feeds the Document list tool's label (initDocumentList -> countOfList).
    mockDocumentService = jasmine.createSpyObj('DocumentService', ['getDocuments', 'uploadDocument', 'documentCount']);
    // countOfDocument/listOfDocument are signals on the real service, read by ModuleComponent's
    // commonEffect (which this component runs in an effect) — same double the base spec uses.
    const countOfDocumentSignal = Object.assign(jasmine.createSpy('countOfDocument').and.returnValue(false), {
      set: jasmine.createSpy('set'),
    });
    mockCoreService = jasmine.createSpyObj(
      'CoreService',
      [
        'setCommonCodes',
        'getSecureComment',
        'getEpisodes',
        'cleanupSecureCommentsFrom',
        // finishSave persists the document list rows through this (sharedProcessSessionStorageData /
        // sharedDocumentListSave on the base class) — the CM document list is its own store.
        'documentCMDocListSet',
      ],
      {
        countOfDocument: countOfDocumentSignal,
        listOfDocument: { set: jasmine.createSpy('set') },
      }
    );
    mockCoreService.documentCMDocListSet.and.returnValue(of(true));
    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['add', 'setAccessLogAction', 'addAuditLog']);
    mockLoaderService = jasmine.createSpyObj('LoaderService', ['show', 'hide'], {
      isLoading: new Subject<boolean>(),
    });
    mockRulesService = jasmine.createSpyObj('RulesService', [
      'executeRules',
      'getInterQualValue',
      // saveForm/cancelForm drive the shared validation-display flags through this service.
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'setclickedcancelformStatus',
      'hasMandatoryField',
      'processSetValueRules',
    ]);
    mockRulesService.getInterQualValue.and.returnValue(new Subject());
    mockRulesService.hasMandatoryField.and.returnValue(false);
    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    mockToastr = jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', [
      'successToast',
      'ErrorToast',
      'WarningToast',
      'genericToast',
    ]);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockCommonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', [
      'getProperties',
      'getModuleCPTCopyrightNotice',
    ]);
    // clearUIControlList is called from ModuleComponent.ngOnDestroy, i.e. on every fixture teardown.
    mockUIControlService = jasmine.createSpyObj('UIControlComponentService', ['clearUIControlList'], {
      GenericUF: new Subject<boolean>(),
      saveOrTabDeferGeneric: new Subject<boolean>(),
    });
    mockCmCaseManagementService = jasmine.createSpyObj('CmCaseManagementService', ['getNewRow', 'getDeleteRow']);

    // Mock ActivatedRoute
    mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: (key: string) => {
            const params: Record<string, string> = {
              FunctionCode: 'II',
              PatientOID: '123',
              EncounterOID: '456',
              EpisodeOID: '789',
            };
            return params[key];
          },
        },
      },
    };

    // Default return values
    mockAuthService.getUser.and.returnValue({
      OID: 1,
      AuthFunctionsObj: {},
      WorklistFunctionsObj: {},
    } as any);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockAuthService.isUserLoggedIn.and.returnValue(false);
    mockAuthService.allowLookupForSecuredEntry.and.returnValue(true);
    mockPatientService.getPatDemo.and.returnValue(of(mockPatientData));
    mockInfectionService.getSiteParameter.and.returnValue(of({ IsEntryAllowedByInfection: true, SurgeryDaysBack: 30 }));
    mockInfectionService.getInfectionControl.and.returnValue(of({ Data: mockInfectionData, ExtScreenData: null }));
    mockInfectionService.buildProcedureLookup.and.returnValue(of(true));
    mockInfectionService.saveInfectionControl.and.returnValue(of(1));
    mockInfectionService.setFocusDate.and.returnValue(of(true));
    mockDocumentService.documentCount.and.returnValue(of(0));
    mockAccessLogService.setAccessLogAction.and.returnValue({} as any);
    mockAccessLogService.addAuditLog.and.returnValue(of(1));
    mockCoreService.getSecureComment.and.returnValue(of({ Secured: false }));
    mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [] } as EpisodeLUResults));
    mockCmCaseManagementService.getNewRow.and.returnValue(new Subject());
    mockCmCaseManagementService.getDeleteRow.and.returnValue(new Subject());

    await TestBed.configureTestingModule({
      imports: [InfectionCtrlComponent, ReactiveFormsModule],
      providers: [
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: Router, useValue: mockRouter },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: BsModalService, useValue: mockModalService },
        { provide: InfectionControlService, useValue: mockInfectionService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: LockingService, useValue: mockLockingService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: ApiCoreService, useValue: {} },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: ToastrService, useValue: mockToastr },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: UIControlComponentService, useValue: mockUIControlService },
        { provide: CmCaseManagementService, useValue: mockCmCaseManagementService },
        { provide: CMValidators, useValue: new CMValidators() },
        UntypedFormBuilder,
        ChangeDetectorRef,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(InfectionCtrlComponent, {
        set: {
          template: '',
          // CmCoreModule calls ModalModule.forRoot(), so the component's own injector gets a REAL
          // BsModalService that shadows the TestBed-root mock above — real modals then boot for real
          // (AttachfileComponent's <ngx-spinner>, EpisodeselectComponent, the comments modal), pulling in
          // services the TestBed never provides. A component-level provider sits in the node injector,
          // which resolves first, so inject(BsModalService) picks up the spy.
          providers: [{ provide: BsModalService, useValue: mockModalService }],
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(InfectionCtrlComponent);
    component = fixture.componentInstance;
    fb = TestBed.inject(UntypedFormBuilder);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('constructor', () => {
    it('should initialize rowBuilders', () => {
      expect(component.rowBuilders).toBeDefined();
      expect(component.rowBuilders.Agency).toBeDefined();
      expect(component.rowBuilders.PredispTreatment).toBeDefined();
    });

    it('should initialize siteParameter with default values', () => {
      expect(component.siteParameter).toEqual({
        IsEntryAllowedByInfection: true,
        SurgeryDaysBack: 0,
      });
    });

    it('should initialize surgeryOID to 0', () => {
      expect(component.surgeryOID).toBe(0);
    });

    it('should initialize hasProcs to false', () => {
      expect(component.hasProcs).toBe(false);
    });

    it('should initialize utils instance', () => {
      expect(component.utils).toBeDefined();
    });
  });

  describe('ngOnInit', () => {
    // Fresh navigation: getItemIndexByProp mock returns 0, so without this a stale 'OpenItems|0' session entry restores over the route params.
    beforeEach(() => {
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
    });

    it('should extract route parameters correctly', () => {
      component.ngOnInit();

      expect(component.functionCode).toBe('II');
      expect(component.patientOID).toBe(123);
      expect(component.encounterOID).toBe(456);
      expect(component.episodeOID).toBe(789);
    });

    it('should call setCommonCodes with correct parameters', () => {
      component.ngOnInit();

      expect(mockCoreService.setCommonCodes).toHaveBeenCalledWith('II', 789, 123, 456);
    });

    it('should show spinner on initialization', () => {
      component.ngOnInit();

      expect(mockSpinner.show).toHaveBeenCalledWith(undefined, {
        color: 'var(--alloy-alias-color-graphic-brand)',
      });
    });

    it('should build default form', () => {
      component.ngOnInit();

      expect(component.theForm).toBeDefined();
      expect(component.theForm.get('OID')).toBeDefined();
      expect(component.theForm.get('DateOfOnset')).toBeDefined();
      expect(component.theForm.get('General')).toBeDefined();
      expect(component.theForm.get('Physician')).toBeDefined();
      expect(component.theForm.get('Organisms')).toBeDefined();
      expect(component.theForm.get('PriorConditions')).toBeDefined();
    });

    it('should call setSecureCommentsSettings during initialization', () => {
      const spy = spyOn<any>(component, 'setSecureCommentsSettings').and.resolveTo();
      component.ngOnInit();

      expect(spy).toHaveBeenCalled();
    });

    it('should load infection data from database when theData is not set', () => {
      component.ngOnInit();

      expect(mockInfectionService.getSiteParameter).toHaveBeenCalled();
      expect(mockInfectionService.getInfectionControl).toHaveBeenCalledWith(456, 789, 'II');
    });
  });

  describe('getDefaultForm', () => {
    it('should create form with all required controls', () => {
      const form = component.getDefaultForm();

      expect(form.get('OID')).toBeDefined();
      expect(form.get('LockID')).toBeDefined();
      expect(form.get('DateOfOnset')).toBeDefined();
      expect(form.get('Infection')).toBeDefined();
      expect(form.get('Comments')).toBeDefined();
      expect(form.get('Files')).toBeDefined();
    });

    it('should create General tab group with correct controls', () => {
      const form = component.getDefaultForm();
      const general = form.get('General') as UntypedFormGroup;

      expect(general).toBeDefined();
      expect(general.get('InfectionType')).toBeDefined();
      expect(general.get('CultSource')).toBeDefined();
      expect(general.get('Location')).toBeDefined();
      expect(general.get('Reportable')).toBeDefined();
      expect(general.get('Agency')).toBeDefined();
    });

    it('should create Physician tab group with correct controls', () => {
      const form = component.getDefaultForm();
      const physician = form.get('Physician') as UntypedFormGroup;

      expect(physician).toBeDefined();
      expect(physician.get('Physician')).toBeDefined();
      expect(physician.get('DateOfSurgery')).toBeDefined();
      expect(physician.get('Procedures')).toBeDefined();
      expect(physician.get('EncounterProcedures')).toBeDefined();
    });

    it('should create Organisms tab group with correct controls', () => {
      const form = component.getDefaultForm();
      const organisms = form.get('Organisms') as UntypedFormGroup;

      expect(organisms).toBeDefined();
      expect(organisms.get('Isolation')).toBeDefined();
      expect(organisms.get('Organisms')).toBeDefined();
      expect(organisms.get('Antimicrobials')).toBeDefined();
    });

    it('should create PriorConditions tab group with correct controls', () => {
      const form = component.getDefaultForm();
      const priorConditions = form.get('PriorConditions') as UntypedFormGroup;

      expect(priorConditions).toBeDefined();
      expect(priorConditions.get('Readmit')).toBeDefined();
      expect(priorConditions.get('RiskFactors')).toBeDefined();
      expect(priorConditions.get('Diagnostics')).toBeDefined();
      expect(priorConditions.get('Implants')).toBeDefined();
    });

    it('should apply validateTime validator to SurgStartTime and SurgEndTime', () => {
      const form = component.getDefaultForm();
      const physician = form.get('Physician') as UntypedFormGroup;
      const startTime = physician.get('SurgStartTime');
      const endTime = physician.get('SurgEndTime');

      startTime?.setValue('asd');
      endTime?.setValue('sadas');
      startTime?.updateValueAndValidity();
      endTime?.updateValueAndValidity();

      expect(startTime?.hasError('invalidTime')).toBeTrue();
      expect(endTime?.hasError('invalidTime')).toBeTrue();

      startTime?.setValue('10:30 AM');
      endTime?.setValue('11:45 AM');
      startTime?.updateValueAndValidity();
      endTime?.updateValueAndValidity();

      expect(startTime?.hasError('invalidTime')).toBeFalse();
      expect(endTime?.hasError('invalidTime')).toBeFalse();
    });

    it('should set DateOfOnset as required', () => {
      const form = component.getDefaultForm();
      const onsetDate = form.get('DateOfOnset');

      onsetDate?.setValue('');
      expect(onsetDate?.valid).toBeFalse();
    });

    it('should set Comments maxLength validator to 32500', () => {
      const form = component.getDefaultForm();
      const comments = form.get('Comments');

      comments?.setValue('a'.repeat(32501));
      comments?.updateValueAndValidity();

      expect(comments?.hasError('maxlength')).toBeTrue();
    });

    it('should apply noInvalidCacheCharacters validator to Comments field', () => {
      const form = component.getDefaultForm();
      const comments = form.get('Comments');

      // Test valid comment
      comments?.setValue('Valid comment text');
      expect(comments?.hasError('invalidCacheCharacters')).toBeFalse();

      // Test invalid characters: ^, ~, \
      comments?.setValue('Invalid ^ character');
      expect(comments?.hasError('invalidCacheCharacters')).toBeTrue();

      comments?.setValue('Invalid ~ character');
      expect(comments?.hasError('invalidCacheCharacters')).toBeTrue();

      comments?.setValue('Invalid \\ character');
      expect(comments?.hasError('invalidCacheCharacters')).toBeTrue();
    });
  });

  describe('surgeryFieldsReadOnly', () => {
    it('should return true when in inquiry mode', () => {
      component.isInquiryMode = true;

      expect(component.surgeryFieldsReadOnly).toBeTrue();
    });

    it('should return true when IsEntryAllowedByInfection is false', () => {
      component.isInquiryMode = false;
      component.siteParameter = { IsEntryAllowedByInfection: false, SurgeryDaysBack: 0 };

      expect(component.surgeryFieldsReadOnly).toBeTrue();
    });

    it('should return false when in entry mode and IsEntryAllowedByInfection is true', () => {
      component.isInquiryMode = false;
      component.siteParameter = { IsEntryAllowedByInfection: true, SurgeryDaysBack: 0 };

      expect(component.surgeryFieldsReadOnly).toBeFalse();
    });
  });

  describe('procedureGridReadOnly', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
    });

    it('should return true when in inquiry mode', () => {
      component.isInquiryMode = true;

      expect(component.procedureGridReadOnly('Procedures')).toBeTrue();
      expect(component.procedureGridReadOnly('EncounterProcedures')).toBeTrue();
    });

    it('should return false for Procedures grid when in entry mode with surgery entry allowed', () => {
      component.isInquiryMode = false;
      component.siteParameter = { IsEntryAllowedByInfection: true, SurgeryDaysBack: 0 };

      expect(component.procedureGridReadOnly('Procedures')).toBeFalse();
    });

    it('should return true for EncounterProcedures when hasProcs is false', () => {
      component.isInquiryMode = false;
      component.hasProcs = false;
      component.siteParameter = { IsEntryAllowedByInfection: true, SurgeryDaysBack: 0 };

      expect(component.procedureGridReadOnly('EncounterProcedures')).toBeTrue();
    });

    it('should return false for EncounterProcedures when hasProcs is true', () => {
      component.isInquiryMode = false;
      component.hasProcs = true;
      component.siteParameter = { IsEntryAllowedByInfection: true, SurgeryDaysBack: 0 };

      expect(component.procedureGridReadOnly('EncounterProcedures')).toBeFalse();
    });
  });

  describe('recalcSurgTime', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
    });

    it('should calculate elapsed time between start and end times', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.get('SurgStartTime')?.setValue('08:00');
      physician.get('SurgEndTime')?.setValue('10:30');

      spyOn(component, 'calcNNIS');
      component.recalcSurgTime();

      const surgTime = physician.get('SurgTime')?.value;
      expect(surgTime).toBeDefined();
    });

    it('should call calcNNIS after calculating surgery time', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.get('SurgStartTime')?.setValue('08:00');
      physician.get('SurgEndTime')?.setValue('10:30');

      spyOn(component, 'calcNNIS');
      component.recalcSurgTime();

      expect(component.calcNNIS).toHaveBeenCalled();
    });
  });

  describe('validateOnsetDate', () => {
    let closeEmitter: EventEmitter<void>;

    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      closeEmitter = new EventEmitter<void>();
      // The real openMessage() sets this.messageRef (a BsModalRef scoped to THAT modal instance)
      // before returning; validateOnsetDate/validateSurgeryDate now subscribe to
      // this.messageRef.onHidden instead of openMessage's returned emitter (fixes the shared,
      // app-wide modalService.onHide cross-firing between the Onset and Surgery Date warnings) —
      // so the mock has to set messageRef itself, not just stub the return value.
      spyOn(component, 'openMessage').and.callFake(() => {
        // `hide` is a no-op stub only so ModuleComponent's ngOnDestroy (`this.messageRef?.hide()`,
        // modulecomponent.ts:886) doesn't throw on fixture teardown — a real BsModalRef has it, this
        // mock otherwise wouldn't.
        (component as unknown as { messageRef: { onHidden: EventEmitter<void>; hide: () => void } }).messageRef = {
          onHidden: closeEmitter,
          hide: () => {},
        };
        return closeEmitter;
      });
    });

    it('should revert onset date to its own last-valid (pre-edit) value once the message closes, if onset is before surgery date', () => {
      // Legacy datOnset_Validating (InfectionCtrl.vb:3818-3830) reverts Onset to msOnsetDate — its
      // OWN last-valid value — never to the Surgery Date. The snapshot is NOT captured on
      // (onfocus): cm-date's calendar-picker button can fire focus/blur out of step with the
      // actual edit (date.component.html:36-38,51-60), so a focus-based capture could silently
      // record the already-invalid value. Instead it's seeded on load and refreshed on every
      // valid blur — simulate the latter here via a first, valid call to validateOnsetDate().
      component.theForm.get('DateOfOnset')?.setValue('2026-01-10'); // on/after surgery — valid
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-08');
      component.validateOnsetDate(); // valid pair — snapshots '2026-01-10' as last-valid

      component.theForm.get('DateOfOnset')?.setValue('2026-01-05'); // now before surgery — invalid

      component.validateOnsetDate();
      expect(component.openMessage).toHaveBeenCalled();
      expect(component.theForm.get('DateOfOnset')?.value).toBe('2026-01-05');

      closeEmitter.emit();

      expect(component.theForm.get('DateOfOnset')?.value).toBe('2026-01-10');
      expect(component.theForm.get('Physician')?.get('DateOfSurgery')?.value).toBe('2026-01-08');
    });

    it('should not open a message if onset date is after or equal to surgery date', () => {
      component.theForm.get('DateOfOnset')?.setValue('2026-01-10');
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-08');

      component.validateOnsetDate();

      expect(component.openMessage).not.toHaveBeenCalled();
      expect(component.theForm.get('DateOfOnset')?.value).toBe('2026-01-10');
    });

    it('should do nothing if onset date is not set', () => {
      component.theForm.get('DateOfOnset')?.setValue('');
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-08');

      component.validateOnsetDate();

      expect(component.openMessage).not.toHaveBeenCalled();
    });

    it('should not react to a spurious blur where onset is transiently null/undefined, and must not clobber the last-valid snapshot', () => {
      // A transient blur (e.g. one stolen by the Surgery Date warning modal opening) can read
      // onset's value as null/undefined before it stabilizes. Bailing out here must happen BEFORE
      // any comparison/write, or `?? ''` coercion could wrongly overwrite a good last-valid snapshot.
      component.theForm.get('DateOfOnset')?.setValue('2026-01-10'); // on/after surgery — valid
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-08');
      component.validateOnsetDate(); // snapshots '2026-01-10' as last-valid

      component.theForm.get('DateOfOnset')?.setValue(undefined);
      component.validateOnsetDate();

      expect(component.openMessage).not.toHaveBeenCalled();

      // Prove the snapshot survived the transient undefined read: a genuinely invalid edit right
      // after must still revert to the ORIGINAL '2026-01-10', not to '' or the corrupted value.
      component.theForm.get('DateOfOnset')?.setValue('2026-01-05');
      component.validateOnsetDate();
      expect(component.openMessage).toHaveBeenCalled();

      closeEmitter.emit();

      expect(component.theForm.get('DateOfOnset')?.value).toBe('2026-01-10');
    });

    it('should not re-open the message for a spurious blur when onset has not actually changed since last-valid', () => {
      component.theForm.get('DateOfOnset')?.setValue('2026-01-10'); // on/after surgery — valid
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-08');
      component.validateOnsetDate(); // snapshots '2026-01-10' as last-valid

      // A second blur firing on the SAME, already-current value (e.g. the sibling Surgery Date
      // warning modal stealing focus) must not re-trigger anything.
      component.validateOnsetDate();

      expect(component.openMessage).not.toHaveBeenCalled();
    });

    it('should revert onset synchronously when the modal ref is unavailable, rather than silently leaving the invalid value on screen', () => {
      // If messageRef/onHidden is ever unavailable (e.g. the modal failed to open), `ref?.onHidden?.subscribe(...)`
      // would otherwise short-circuit to undefined and never revert anything.
      (component.openMessage as jasmine.Spy).and.callFake(() => {
        (component as unknown as { messageRef: undefined }).messageRef = undefined;
        return closeEmitter;
      });

      component.theForm.get('DateOfOnset')?.setValue('2026-01-10'); // on/after surgery — valid
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-08');
      component.validateOnsetDate(); // snapshots '2026-01-10' as last-valid

      component.theForm.get('DateOfOnset')?.setValue('2026-01-05'); // now before surgery — invalid
      component.validateOnsetDate();

      expect(component.openMessage).toHaveBeenCalled();
      expect(component.theForm.get('DateOfOnset')?.value).toBe('2026-01-10');
    });
  });

  describe('validateSurgeryDate', () => {
    let closeEmitter: EventEmitter<void>;

    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      closeEmitter = new EventEmitter<void>();
      // See validateOnsetDate's spec above for why the mock must also set messageRef.
      spyOn(component, 'openMessage').and.callFake(() => {
        // `hide` is a no-op stub only so ModuleComponent's ngOnDestroy (`this.messageRef?.hide()`,
        // modulecomponent.ts:886) doesn't throw on fixture teardown — a real BsModalRef has it, this
        // mock otherwise wouldn't.
        (component as unknown as { messageRef: { onHidden: EventEmitter<void>; hide: () => void } }).messageRef = {
          onHidden: closeEmitter,
          hide: () => {},
        };
        return closeEmitter;
      });
    });

    it('should revert surgery date to its own last-valid (pre-edit) value once the message closes, if surgery is after onset date', () => {
      // Legacy datSurg_Validating (InfectionCtrl.vb:3798-3810) reverts Surgery Date to msSurgDate —
      // its OWN last-valid value, symmetric with validateOnsetDate — never coerced to Onset. See
      // validateOnsetDate's spec above for why the snapshot isn't captured on (onfocus).
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-09');
      component.theForm.get('DateOfOnset')?.setValue('2026-01-10');
      component.validateSurgeryDate(); // valid pair — snapshots '2026-01-09' as last-valid

      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-12');

      component.validateSurgeryDate();
      expect(component.openMessage).toHaveBeenCalled();

      closeEmitter.emit();

      expect(component.theForm.get('Physician')?.get('DateOfSurgery')?.value).toBe('2026-01-09');
      expect(component.theForm.get('DateOfOnset')?.value).toBe('2026-01-10');
    });

    it('should not open a message if surgery date is before or equal to onset date', () => {
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-08');
      component.theForm.get('DateOfOnset')?.setValue('2026-01-10');

      component.validateSurgeryDate();

      expect(component.openMessage).not.toHaveBeenCalled();
      expect(component.theForm.get('Physician')?.get('DateOfSurgery')?.value).toBe('2026-01-08');
    });

    it('should not react to a spurious blur where surgery date is transiently null/undefined, and must not clobber the last-valid snapshot', () => {
      // Symmetric to validateOnsetDate's matching spec above.
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-09');
      component.theForm.get('DateOfOnset')?.setValue('2026-01-10');
      component.validateSurgeryDate(); // snapshots '2026-01-09' as last-valid

      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue(undefined);
      component.validateSurgeryDate();

      expect(component.openMessage).not.toHaveBeenCalled();

      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-12');
      component.validateSurgeryDate();
      expect(component.openMessage).toHaveBeenCalled();

      closeEmitter.emit();

      expect(component.theForm.get('Physician')?.get('DateOfSurgery')?.value).toBe('2026-01-09');
    });

    it('should not re-open the message for a spurious blur when surgery date has not actually changed since last-valid', () => {
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-09');
      component.theForm.get('DateOfOnset')?.setValue('2026-01-10');
      component.validateSurgeryDate(); // snapshots '2026-01-09' as last-valid

      component.validateSurgeryDate();

      expect(component.openMessage).not.toHaveBeenCalled();
    });

    it('should revert surgery date synchronously when the modal ref is unavailable, rather than silently leaving the invalid value on screen', () => {
      // See validateOnsetDate's matching spec above.
      (component.openMessage as jasmine.Spy).and.callFake(() => {
        (component as unknown as { messageRef: undefined }).messageRef = undefined;
        return closeEmitter;
      });

      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-09');
      component.theForm.get('DateOfOnset')?.setValue('2026-01-10');
      component.validateSurgeryDate(); // snapshots '2026-01-09' as last-valid

      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-12'); // now after onset — invalid
      component.validateSurgeryDate();

      expect(component.openMessage).toHaveBeenCalled();
      expect(component.theForm.get('Physician')?.get('DateOfSurgery')?.value).toBe('2026-01-09');
    });
  });

  describe('enforceSingleAttribution', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      const procedures = component.theForm.get('Physician')?.get('Procedures') as UntypedFormArray;
      procedures.push(fb.group({ Procedure: [EMPTY_DICT_ENTRY], Attributed: [false] }));
      procedures.push(fb.group({ Procedure: [EMPTY_DICT_ENTRY], Attributed: [true] }));
      procedures.push(fb.group({ Procedure: [EMPTY_DICT_ENTRY], Attributed: [false] }));
      spyOn(component, 'openMessage');
    });

    it('should block checking a second Attribution checkbox', () => {
      const procedures = component.theForm.get('Physician')?.get('Procedures') as UntypedFormArray;

      // The method early-returns when the toggled control is falsy (it only polices CHECKING), so row 0
      // has to actually be checked before the "another row already owns the attribution" rule can fire.
      (procedures.at(0) as UntypedFormGroup).get('Attributed')?.setValue(true);

      component.enforceSingleAttribution('Procedures', 'Attributed', 0);

      expect((procedures.at(0) as UntypedFormGroup).get('Attributed')?.value).toBeFalse();
      expect(component.openMessage).toHaveBeenCalled();
    });

    it('should allow unchecking an Attribution checkbox', () => {
      const procedures = component.theForm.get('Physician')?.get('Procedures') as UntypedFormArray;
      (procedures.at(1) as UntypedFormGroup).get('Attributed')?.setValue(false);

      component.enforceSingleAttribution('Procedures', 'Attributed', 1);

      expect((procedures.at(1) as UntypedFormGroup).get('Attributed')?.value).toBeFalse();
      expect(component.openMessage).not.toHaveBeenCalled();
    });

    it('should allow checking Attribution when no other is checked', () => {
      const procedures = component.theForm.get('Physician')?.get('Procedures') as UntypedFormArray;
      (procedures.at(1) as UntypedFormGroup).get('Attributed')?.setValue(false);
      (procedures.at(0) as UntypedFormGroup).get('Attributed')?.setValue(true);

      component.enforceSingleAttribution('Procedures', 'Attributed', 0);

      expect((procedures.at(0) as UntypedFormGroup).get('Attributed')?.value).toBeTrue();
      expect(component.openMessage).not.toHaveBeenCalled();
    });
  });

  describe('enforceNoDuplicateProcedure', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      const procedures = component.theForm.get('Physician')?.get('Procedures') as UntypedFormArray;
      procedures.push(fb.group({ Procedure: [{ OID: 1, Name: 'Proc1' }] }));
      procedures.push(fb.group({ Procedure: [{ OID: 2, Name: 'Proc2' }] }));
      spyOn(component, 'openMessage');
    });

    it('should clear duplicate procedure and show warning', () => {
      const procedures = component.theForm.get('Physician')?.get('Procedures') as UntypedFormArray;
      (procedures.at(1) as UntypedFormGroup).get('Procedure')?.setValue({ OID: 1, Name: 'Proc1' });

      component.enforceNoDuplicateProcedure('Procedures', 1);

      expect((procedures.at(1) as UntypedFormGroup).get('Procedure')?.value).toEqual(EMPTY_DICT_ENTRY);
      expect(component.openMessage).toHaveBeenCalledWith('Midas', 'Duplicate procedures are not allowed.', MessageIcon.warning, [
        { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
      ]);
    });

    it('should allow unique procedures', () => {
      const procedures = component.theForm.get('Physician')?.get('Procedures') as UntypedFormArray;
      const originalValue = (procedures.at(1) as UntypedFormGroup).get('Procedure')?.value;

      component.enforceNoDuplicateProcedure('Procedures', 1);

      expect((procedures.at(1) as UntypedFormGroup).get('Procedure')?.value).toEqual(originalValue);
      expect(component.openMessage).not.toHaveBeenCalled();
    });

    it('should do nothing when procedure OID is 0', () => {
      const procedures = component.theForm.get('Physician')?.get('Procedures') as UntypedFormArray;
      (procedures.at(1) as UntypedFormGroup).get('Procedure')?.setValue({ OID: 0, Name: '' });

      component.enforceNoDuplicateProcedure('Procedures', 1);

      expect(component.openMessage).not.toHaveBeenCalled();
    });
  });

  describe('linkSurgery', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      // linkSurgery passes this straight to getSurgery(); ngOnInit is not run in this describe.
      component.encounterOID = 456;
      component.surgeryLockID = 50;
      component.surgeryOID = 100;

      const mockSurgery: Surgery = {
        OID: 789,
        LockID: 999,
        Status: { OID: 5, Name: 'Active' },
        ORRoom: { OID: 10, Name: 'OR-1' },
        AnesType: { OID: 20, Name: 'General' },
        AnesRisk: { OID: 3, Name: 'ASA III' },
        SurgClass: { OID: 2, Name: 'Clean' },
        Surgeon: { OID: 7, Name: 'Dr. Smith' },
        SurgStartTime: '08:00',
        SurgEndTime: '10:00',
        DateOfSurgery: '2026-01-15',
      };

      mockInfectionService.getSurgery.and.returnValue(of(mockSurgery));
      mockInfectionService.buildProcedureLookup.and.returnValue(of(true));
      mockInfectionService.setFocusDate.and.returnValue(of(true));
    });

    it('should release existing surgery lock before linking new surgery', () => {
      component.linkSurgery(789);

      expect(mockInfectionService.removeLock).toHaveBeenCalledWith(50);
    });

    it('should fetch surgery data and patch form', () => {
      component.linkSurgery(789);

      expect(mockInfectionService.getSurgery).toHaveBeenCalledWith(456, 789, false);
    });

    it('should update surgeryOID and surgeryLockID', fakeAsync(() => {
      component.linkSurgery(789);
      tick();

      expect(component.surgeryOID).toBe(789);
      expect(component.surgeryLockID).toBe(999);
    }));

    it('should mark form as dirty after linking', fakeAsync(() => {
      component.theForm.markAsPristine();
      component.linkSurgery(789);
      tick();

      expect(component.theForm.dirty).toBeTrue();
    }));

    it('should show warning when surgery is locked', () => {
      const lockedSurgery: Surgery = {
        OID: 789,
        LockMessage: 'Surgery is locked by another user',
      };
      mockInfectionService.getSurgery.and.returnValue(of(lockedSurgery));
      spyOn(component, 'openMessage');

      component.linkSurgery(789);

      expect(component.openMessage).toHaveBeenCalledWith(
        'Midas',
        'Surgery is locked by another user\nSurgery data may not be loaded at this time.',
        MessageIcon.warning,
        [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      );
    });

    it('should show warning when episodeOID is 0', () => {
      spyOn(component, 'openMessage');

      component.linkSurgery(0);

      expect(component.openMessage).toHaveBeenCalled();
      expect(mockInfectionService.getSurgery).not.toHaveBeenCalled();
    });

    it('should cache the Surgery Date last-valid snapshot directly from the linked date, so a later invalid edit reverts to it instead of blank', fakeAsync(() => {
      // Regression: linkSurgery() patches DateOfSurgery programmatically (patchValue never fires
      // (onblur), never marks dirty), so without linkSurgery() itself caching the linked date as the
      // new baseline, the snapshot stayed at its pre-link value ('') and a later invalid edit reverted
      // Surgery Date to blank instead of the date that came from linking.
      component.theForm.get('DateOfOnset')?.setValue('2026-02-01'); // on/after the linked '2026-01-15' — irrelevant now, no validation runs at link time

      component.linkSurgery(789);
      tick();

      const closeEmitter = new EventEmitter<void>();
      spyOn(component, 'openMessage').and.callFake(() => {
        (component as unknown as { messageRef: { onHidden: EventEmitter<void>; hide: () => void } }).messageRef = {
          onHidden: closeEmitter,
          hide: () => {},
        };
        return closeEmitter;
      });

      // Now edit Surgery Date to something after Onset — invalid.
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-02-15');
      component.validateSurgeryDate();

      expect(component.openMessage).toHaveBeenCalled();
      closeEmitter.emit();

      expect(component.theForm.get('Physician')?.get('DateOfSurgery')?.value).toBe('2026-01-15');
    }));

    it('should not show the cross-date warning when validateSurgeryDate replays synchronously off the link patch, even though the linked date (2026-01-15) is after the already-entered Onset Date (2026-01-01)', fakeAsync(() => {
      // Regression: `cm-date`'s (changed) output fires synchronously off `physician.patchValue()`'s
      // internal writeValue call for DateOfSurgery — reaching (surgeryDateChanged)="validateSurgeryDate()"
      // DURING the patch. lastValidSurgeryDate used to be seeded AFTER patchValue, so that synchronous
      // replay ran the cross-date check against the stale pre-link snapshot ('') and could show the
      // warning on a link the user never touched Surgery Date for. Seeding from the linked surgery's own
      // date BEFORE patchValue means the replay already matches and bails out via validateSurgeryDate's
      // own early-return guard. `template: ''` in this spec's TestBed override means the real cm-date
      // component never renders to fire (changed) itself, so the synchronous replay is simulated
      // directly via `valueChanges`, which Angular also emits synchronously during patchValue.
      component.theForm.get('DateOfOnset')?.setValue('2026-01-01');
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      const surgSub = physician.get('DateOfSurgery')?.valueChanges.subscribe(() => component.validateSurgeryDate());
      spyOn(component, 'openMessage');

      component.linkSurgery(789);
      tick();

      surgSub?.unsubscribe();
      expect(component.openMessage).not.toHaveBeenCalled();
    }));
  });

  describe('unlinkSurgery', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.surgeryLockID = 999;
      component.surgeryOID = 789;
      component.patientStatusOID = 5;
      mockInfectionService.setFocusDate.and.returnValue(of(true));
      mockInfectionService.buildProcedureLookup.and.returnValue(of(false));
    });

    it('should clear surgery-related form fields', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.patchValue({
        ORRoom: { OID: 10, Name: 'OR-1' },
        AnesType: { OID: 20, Name: 'General' },
        SurgStartTime: '08:00',
      });

      component.unlinkSurgery();

      expect(physician.get('ORRoom')?.value).toEqual(EMPTY_DICT_ENTRY);
      expect(physician.get('SurgStartTime')?.value).toBe('');
    });

    it('should clear procedure grids', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      const procedures = physician.get('Procedures') as UntypedFormArray;
      procedures.push(fb.group({ Procedure: [{ OID: 1, Name: 'Test' }] }));

      component.unlinkSurgery();

      expect(procedures.length).toBe(0);
    });

    it('should release surgery lock', () => {
      component.unlinkSurgery();

      expect(mockInfectionService.removeLock).toHaveBeenCalledWith(999);
    });

    it('should reset surgeryOID and surgeryLockID to 0', () => {
      component.unlinkSurgery();

      expect(component.surgeryOID).toBe(0);
      expect(component.surgeryLockID).toBe(0);
      expect(component.patientStatusOID).toBe(0);
    });

    it('should mark form as dirty', () => {
      component.theForm.markAsPristine();

      component.unlinkSurgery();

      expect(component.theForm.dirty).toBeTrue();
    });

    it('should reset the Surgery Date last-valid snapshot to blank, so a later surgery reusing the same date string is still checked fresh instead of silently short-circuited', () => {
      // Seed a last-valid Surgery Date as if a surgery had been linked and validated.
      component.theForm.get('DateOfOnset')?.setValue('2026-02-01');
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-15');
      component.validateSurgeryDate(); // snapshots '2026-01-15' as last-valid

      component.unlinkSurgery();

      const closeEmitter = new EventEmitter<void>();
      spyOn(component, 'openMessage').and.callFake(() => {
        (component as unknown as { messageRef: { onHidden: EventEmitter<void>; hide: () => void } }).messageRef = {
          onHidden: closeEmitter,
          hide: () => {},
        };
        return closeEmitter;
      });

      // A DIFFERENT onset now makes the SAME date string ('2026-01-15') from the unlinked surgery
      // invalid (after onset). If unlinkSurgery() failed to reset the snapshot, this would still
      // equal the stale '2026-01-15' last-valid value and the "unchanged" guard would silently skip
      // the check — exactly missing the warning.
      component.theForm.get('DateOfOnset')?.setValue('2026-01-10');
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-15');
      component.validateSurgeryDate();

      expect(component.openMessage).toHaveBeenCalled();
    });
  });

  describe('canLinkSurgery', () => {
    it('should return true when no surgery is linked and not read-only', () => {
      component.surgeryOID = 0;
      component.isInquiryMode = false;
      component.siteParameter = { IsEntryAllowedByInfection: true, SurgeryDaysBack: 0 };

      expect(component.canLinkSurgery).toBeTrue();
    });

    it('should return false when surgery is already linked', () => {
      component.surgeryOID = 789;
      component.isInquiryMode = false;
      component.siteParameter = { IsEntryAllowedByInfection: true, SurgeryDaysBack: 0 };

      expect(component.canLinkSurgery).toBeFalse();
    });

    it('should return false when surgery fields are read-only', () => {
      component.surgeryOID = 0;
      component.isInquiryMode = true;

      expect(component.canLinkSurgery).toBeFalse();
    });
  });

  describe('canUnlinkSurgery', () => {
    it('should return true when surgery is linked and not read-only', () => {
      component.surgeryOID = 789;
      component.isInquiryMode = false;
      component.siteParameter = { IsEntryAllowedByInfection: true, SurgeryDaysBack: 0 };

      expect(component.canUnlinkSurgery).toBeTrue();
    });

    it('should return false when no surgery is linked', () => {
      component.surgeryOID = 0;

      expect(component.canUnlinkSurgery).toBeFalse();
    });

    it('should return false when surgery fields are read-only', () => {
      component.surgeryOID = 789;
      component.isInquiryMode = true;

      expect(component.canUnlinkSurgery).toBeFalse();
    });
  });

  describe('saveForm', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
      component.patientOID = 123;
      component.encounterOID = 456;
      component.episodeOID = 789;
    });

    it('should call finishSave when form is valid', fakeAsync(() => {
      // dateSyntaxValidator only accepts the legacy MM/DD/YYYY-style shapes — an ISO string fails it, so
      // the form would never be valid and finishSave would never be reached.
      component.theForm.get('DateOfOnset')?.setValue('01/01/2026');
      component.theForm.get('General')?.get('InfectionType')?.setValue({ OID: 1, Name: 'Type1' });
      component.theForm.get('General')?.get('Location')?.setValue({ OID: 1, Name: 'Loc1' });
      component.theForm.updateValueAndValidity();
      spyOn(component, 'finishSave');

      component.saveForm(true);
      tick(50);

      expect(component.finishSave).toHaveBeenCalledWith(true);
    }));

    it('should not save when form is invalid', fakeAsync(() => {
      component.theForm.get('DateOfOnset')?.setValue('');
      component.theForm.updateValueAndValidity();
      spyOn(component, 'finishSave');

      component.saveForm(true);
      tick(50);

      expect(component.finishSave).not.toHaveBeenCalled();
    }));

    it('should set saveAndClose flag', fakeAsync(() => {
      component.theForm.get('DateOfOnset')?.setValue('2026-01-01');
      component.theForm.get('General')?.get('InfectionType')?.setValue({ OID: 1, Name: 'Type1' });
      component.theForm.get('General')?.get('Location')?.setValue({ OID: 1, Name: 'Loc1' });

      component.saveForm(true);
      tick(50);

      expect(component.saveAndClose).toBeTrue();
    }));

    it('should set saveOnly flag correctly', fakeAsync(() => {
      component.theForm.get('DateOfOnset')?.setValue('2026-01-01');
      component.theForm.get('General')?.get('InfectionType')?.setValue({ OID: 1, Name: 'Type1' });
      component.theForm.get('General')?.get('Location')?.setValue({ OID: 1, Name: 'Loc1' });

      component.saveForm(false);
      tick(50);

      expect(component.saveOnly).toBe(1);
    }));

    it('should block the save and raise the onset/surgery mismatch message when onset date is before surgery date, even though the form itself is otherwise valid', fakeAsync(() => {
      // Reproduces the reported bug: a Save click landing before the (onblur)/(surgeryDateChanged)
      // handlers run must not slip through just because theForm.valid doesn't encode this cross-field rule.
      const closeEmitter = new EventEmitter<void>();
      // See the validateOnsetDate describe block above for why the mock must also set messageRef —
      // validateOnsetDate/validateSurgeryDate subscribe to it directly now, not openMessage's return.
      spyOn(component, 'openMessage').and.callFake(() => {
        // `hide` is a no-op stub only so ModuleComponent's ngOnDestroy (`this.messageRef?.hide()`,
        // modulecomponent.ts:886) doesn't throw on fixture teardown — a real BsModalRef has it, this
        // mock otherwise wouldn't.
        (component as unknown as { messageRef: { onHidden: EventEmitter<void>; hide: () => void } }).messageRef = {
          onHidden: closeEmitter,
          hide: () => {},
        };
        return closeEmitter;
      });
      spyOn(component, 'finishSave');

      component.theForm.get('DateOfOnset')?.setValue('2026-01-10'); // on/after surgery — valid
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-08');
      component.theForm.get('General')?.get('InfectionType')?.setValue({ OID: 1, Name: 'Type1' });
      component.theForm.get('General')?.get('Location')?.setValue({ OID: 1, Name: 'Loc1' });
      component.validateOnsetDate(); // valid pair — snapshots '2026-01-10' as last-valid

      component.theForm.get('DateOfOnset')?.setValue('2026-01-05'); // now before surgery — invalid

      component.saveForm(true);
      tick(50);

      expect(component.openMessage).toHaveBeenCalled();
      expect(component.finishSave).not.toHaveBeenCalled();
      expect(component.theForm.get('DateOfOnset')?.value).toBe('2026-01-05');

      closeEmitter.emit();

      // Reverts to Onset's OWN last-valid value — not to the Surgery Date.
      expect(component.theForm.get('DateOfOnset')?.value).toBe('2026-01-10');
      expect(component.theForm.get('Physician')?.get('DateOfSurgery')?.value).toBe('2026-01-08');
    }));

    it('should proceed to finishSave when onset date is on or after surgery date', fakeAsync(() => {
      spyOn(component, 'openMessage');
      spyOn(component, 'finishSave');

      // dateSyntaxValidator only accepts the legacy MM/DD/YYYY-style shapes (see the 'should call
      // finishSave when form is valid' test above) — an ISO string here would fail form validity
      // for an unrelated reason and mask what this test is actually checking.
      component.theForm.get('DateOfOnset')?.setValue('01/10/2026');
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('01/08/2026');
      component.theForm.get('General')?.get('InfectionType')?.setValue({ OID: 1, Name: 'Type1' });
      component.theForm.get('General')?.get('Location')?.setValue({ OID: 1, Name: 'Loc1' });

      component.saveForm(true);
      tick(50);

      expect(component.openMessage).not.toHaveBeenCalled();
      expect(component.finishSave).toHaveBeenCalledWith(true);
    }));

    it('should route to validateSurgeryDate — not validateOnsetDate — when Surgery Date is the field that actually moved, even if `dirty` under-reports it', fakeAsync(() => {
      // Regression: routing this used to be `dirty`-based. cm-date's calendar-picker button drives
      // `bsValue` through a separate two-way binding that doesn't reliably go through the
      // ControlValueAccessor path Angular uses to mark a control dirty — so `surg.dirty` could stay
      // false for a real calendar-driven edit. That misrouted to validateOnsetDate(), which showed
      // the WRONG ("Onset") message and blanked Onset instead of reverting the actually-bad Surgery
      // Date. Routing must be based on which field's value differs from its own last-valid snapshot.
      const closeEmitter = new EventEmitter<void>();
      spyOn(component, 'openMessage').and.callFake(() => {
        (component as unknown as { messageRef: { onHidden: EventEmitter<void>; hide: () => void } }).messageRef = {
          onHidden: closeEmitter,
          hide: () => {},
        };
        return closeEmitter;
      });
      spyOn(component, 'finishSave');
      spyOn(component, 'validateOnsetDate').and.callThrough();
      spyOn(component, 'validateSurgeryDate').and.callThrough();

      component.theForm.get('DateOfOnset')?.setValue('2026-01-10');
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-08');
      component.theForm.get('General')?.get('InfectionType')?.setValue({ OID: 1, Name: 'Type1' });
      component.theForm.get('General')?.get('Location')?.setValue({ OID: 1, Name: 'Loc1' });
      component.validateOnsetDate(); // valid pair — snapshots '2026-01-10' as Onset's last-valid
      component.validateSurgeryDate(); // snapshots '2026-01-08' as Surgery's last-valid (e.g. from linking)
      // Both seeding calls above count as invocations on the `callThrough` spies — reset the counts
      // so the assertions below only reflect what saveForm() itself triggers.
      (component.validateOnsetDate as jasmine.Spy).calls.reset();
      (component.validateSurgeryDate as jasmine.Spy).calls.reset();

      // Surgery Date edited to something after Onset — invalid — WITHOUT ever touching Onset, and
      // deliberately not marking Surgery `dirty` (simulating the unreliable calendar-picker path).
      component.theForm.get('Physician')?.get('DateOfSurgery')?.setValue('2026-01-15');

      component.saveForm(true);
      tick(50);

      expect(component.validateSurgeryDate).toHaveBeenCalled();
      expect(component.validateOnsetDate).not.toHaveBeenCalled();
      expect(component.finishSave).not.toHaveBeenCalled();

      closeEmitter.emit();

      // Surgery Date reverts to ITS OWN last-valid value; Onset is untouched, not blanked.
      expect(component.theForm.get('Physician')?.get('DateOfSurgery')?.value).toBe('2026-01-08');
      expect(component.theForm.get('DateOfOnset')?.value).toBe('2026-01-10');
    }));
  });

  describe('finishSave', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
      component.episodeOID = 789;
      component.footerItemIndex = 0;
    });

    it('should call saveInfectionControl service', () => {
      component.finishSave(false);

      expect(mockInfectionService.saveInfectionControl).toHaveBeenCalled();
    });

    it('should strip the secure comment marker from the payload copy only, keeping it on theData', () => {
      const draft = String.fromCharCode(4) + '--- hdr\nSecure text';
      component.theData = { ...mockInfectionData, Comments: draft };
      component.secureComments = true;
      // Keep the save pending: a successful response reloads theData from the server, which would hide
      // whether finishSave() itself left the in-memory record alone.
      mockInfectionService.saveInfectionControl.and.returnValue(new Subject<number>());

      component.finishSave(false);

      const payload = mockInfectionService.saveInfectionControl.calls.mostRecent().args[0];
      expect(payload.Comments).toBe('--- hdr\nSecure text');
      // Boolean compare: a raw $C(4) in a Jasmine failure message crashes the Karma reporter.
      expect(component.theData.Comments === draft).toBeTrue();
    });

    it('should show success toast on successful save', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));

      component.finishSave(false);
      tick();

      expect(mockToastService.successToast).toHaveBeenCalled();
    }));

    it('should show error message when save returns negative OID', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(-1));
      spyOn(component, 'openMessage');

      component.finishSave(false);
      tick();

      expect(component.openMessage).toHaveBeenCalled();
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    }));

    it('should navigate away when saveAndClose is true', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));
      component.theData.LockID = 100;

      component.finishSave(true);
      tick();

      expect(mockRouter.navigate).toHaveBeenCalled();
    }));

    it('should release surgery lock on save and close', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));
      component.surgeryLockID = 200;
      component.theData.LockID = 100;

      component.finishSave(true);
      tick();

      expect(mockInfectionService.removeLock).toHaveBeenCalledWith(200);
    }));

    it('should re-key the pill/URL on a save-only submit (product decision: reopening a record already '
      + 'open in this browser must redirect to the open pill, not a fresh one)', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));
      spyOn<any>(component, 'rewriteURL');
      spyOn<any>(component, 'refreshCurrentResult');

      component.finishSave(false);
      tick();

      expect(component['rewriteURL']).toHaveBeenCalled();
    }));

    it('should call rewriteURL before refreshCurrentResult so the pill is re-keyed before the reload', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));
      const calls: string[] = [];
      spyOn<any>(component, 'rewriteURL').and.callFake(() => calls.push('rewriteURL'));
      spyOn<any>(component, 'refreshCurrentResult').and.callFake(() => calls.push('refreshCurrentResult'));

      component.finishSave(false);
      tick();

      expect(calls).toEqual(['rewriteURL', 'refreshCurrentResult']);
    }));

    it('should NOT re-key the pill/URL on save and close (the pill closes instead)', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));
      component.theData.LockID = 100;
      spyOn<any>(component, 'rewriteURL');

      component.finishSave(true);
      tick();

      expect(component['rewriteURL']).not.toHaveBeenCalled();
    }));

    /** The CM document list is a separate store — `ServerClasses.InfectionControl` has no documentList
     *  member, so posting it was silently dropped and the episode GET could never return it. */
    describe('document list persistence', () => {
      /** Builds the row shape cm-app-document-list binds into theForm's documentList array. */
      const addDocumentRow = (documentOID: number, comment: string): UntypedFormGroup => {
        const row = new UntypedFormGroup({
          DocumentOID: new UntypedFormControl(documentOID),
          DocumentComment: new UntypedFormControl(comment),
          Files: new UntypedFormArray([]),
        });
        (component.theForm.get('documentList') as UntypedFormArray).push(row);
        return row;
      };

      beforeEach(() => {
        component.theForm.addControl('documentList', new UntypedFormArray([]));
        mockInfectionService.saveInfectionControl.and.returnValue(of(999));
      });

      afterEach(() => {
        sessionStorage.clear();
      });

      it('should persist a dirty document comment through the document list store', () => {
        addDocumentRow(668, 'a comment').get('DocumentComment').markAsDirty();

        component.finishSave(false);

        expect(mockCoreService.documentCMDocListSet).toHaveBeenCalledWith(
          jasmine.objectContaining({ DocumentOID: 668, OID: 668, Comment: 'a comment' })
        );
      });

      it('should leave an untouched document row alone', () => {
        addDocumentRow(668, 'a comment');

        component.finishSave(false);

        expect(mockCoreService.documentCMDocListSet).not.toHaveBeenCalled();
      });

      it('should persist rows the panel parked in session storage', () => {
        component.storageKey = 'docList_123_456_789';
        sessionStorage.setItem(
          component.storageKey,
          JSON.stringify({
            expandedDocumentOID: [-1, -1],
            667: { DocumentComment: 'stored comment', DocumentName: 'Letter', Files: [] },
          })
        );

        component.finishSave(false);

        expect(mockCoreService.documentCMDocListSet).toHaveBeenCalledWith(
          jasmine.objectContaining({ Comment: 'stored comment' })
        );
      });

    });
  });

  describe('buildData', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
      component.patientOID = 123;
      component.encounterOID = 456;
      component.surgeryOID = 789;
      component.surgeryLockID = 200;
    });

    /** documentList is the side panel's UI-only FormArray and has no member on the server class, so the
     *  `...this.theForm.value` spread must not leave it on theData — it would be dropped by the save and
     *  duplicated into the pill snapshot (getDataToStore also calls buildData). The rows are persisted
     *  separately via sharedProcessSessionStorageData/sharedDocumentListSave. */
    it('should not leave documentList on theData', () => {
      component.theData = { ...mockInfectionData } as InfectionControl;
      const documentList = new UntypedFormArray([
        new UntypedFormGroup({
          DocumentOID: new UntypedFormControl(668),
          DocumentComment: new UntypedFormControl('a comment'),
          Files: new UntypedFormArray([]),
        }),
      ]);
      component.theForm.addControl('documentList', documentList);
      // Guard the premise: the spread really does sweep it in, so this test can't pass vacuously.
      expect(component.theForm.value.documentList).toBeTruthy();

      component.buildData();

      expect('documentList' in component.theData).toBeFalse();
    });

    it('should merge all tab data into theData', () => {
      component.theForm.patchValue({
        DateOfOnset: '2026-01-05',
        Infection: { OID: 5, Name: 'Test Infection' },
      });
      component.theForm.get('General')?.patchValue({
        InfectionType: { OID: 3, Name: 'Type3' },
      });

      component.buildData();

      expect(component.theData.DateOfOnset).toBe('2026-01-05');
      expect(component.theData.InfectionType).toEqual({ OID: 3, Name: 'Type3' });
    });

    it('should stamp identity fields onto theData', () => {
      component.buildData();

      expect(component.theData.PatientOID).toBe(123);
      expect(component.theData.EncounterOID).toBe(456);
      expect(component.theData.SurgeryOID).toBe(789);
      expect(component.theData.SurgeryLockID).toBe(200);
    });

    it('should call calcNNIS before building data', () => {
      spyOn(component, 'calcNNIS');

      component.buildData();

      expect(component.calcNNIS).toHaveBeenCalled();
    });

    it('should set Reportable to true when Agency has entries', () => {
      const agency = component.theForm.get('General')?.get('Agency') as UntypedFormArray;
      agency.push(fb.group({ ReportedAgency: [{ OID: 1, Name: 'CDC' }] }));

      component.buildData();

      expect(component.theData.Reportable).toBeTrue();
    });
  });

  describe('CountFiles', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
    });

    it('should return 0 when no files attached', () => {
      const count = component.CountFiles();

      expect(count).toBe(0);
    });

    it('should count files in Files array', () => {
      const files = component.theForm.get('Files') as UntypedFormArray;
      files.push(fb.group({ File: [{ OID: 1, Name: 'file1.pdf' }] }));
      files.push(fb.group({ File: [{ OID: 2, Name: 'file2.docx' }] }));

      const count = component.CountFiles();

      expect(count).toBeGreaterThan(0);
    });
  });

  describe('infectionSelected', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
    });

    it('should return true when Infection has a valid OID', () => {
      component.theForm.get('Infection')?.setValue({ OID: 5, Name: 'MRSA' });

      expect(component.infectionSelected).toBeTrue();
    });

    it('should return false when Infection OID is 0', () => {
      component.theForm.get('Infection')?.setValue({ OID: 0, Name: '' });

      expect(component.infectionSelected).toBeFalse();
    });

    it('should return false when Infection is EMPTY_DICT_ENTRY', () => {
      component.theForm.get('Infection')?.setValue(EMPTY_DICT_ENTRY);

      expect(component.infectionSelected).toBeFalse();
    });
  });

  describe('loadHelpDocument', () => {
    it('should call helpService with correct document name', () => {
      component.loadHelpDocument();

      // The component delegates with an empty key — HelpService resolves the topic from the active route.
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('ngOnDestroy', () => {
    it('should save sidebar status', () => {
      component.sidebarEnabled = true;

      component.ngOnDestroy();

      expect(component.lastCommentStatus).toBeTrue();
    });

    it('should call parent ngOnDestroy', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');

      component.ngOnDestroy();

      expect(Object.getPrototypeOf(Object.getPrototypeOf(component)).ngOnDestroy).toHaveBeenCalled();
    });
  });

  describe('removeRowAssociation', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      const organisms = component.theForm.get('Organisms')?.get('Organisms') as UntypedFormArray;
      organisms.push(fb.group({ Organism: [EMPTY_DICT_ENTRY], Results: [{ OID: 10, Name: 'Result' }] }));
    });

    it('should clear Results field on organism row', () => {
      component.removeRowAssociation(0);

      const organisms = component.theForm.get('Organisms')?.get('Organisms') as UntypedFormArray;
      const result = (organisms.at(0) as UntypedFormGroup).get('Results')?.value;

      expect(result).toEqual(EMPTY_DICT_ENTRY);
    });
  });

  describe('applySurgeryEntryModel', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
    });

    it('should disable surgery fields when IsEntryAllowedByInfection is false', () => {
      component.siteParameter = { IsEntryAllowedByInfection: false, SurgeryDaysBack: 0 };

      component.applySurgeryEntryModel();

      const physician = component.theForm.get('Physician') as UntypedFormGroup;

      // `Physician` (the surgeon lookup) is deliberately NOT in the disable list — only the
      // surgery-case detail fields owned by the Surgery module are locked down.
      expect(physician.get('ORRoom')?.disabled).toBeTrue();
      expect(physician.get('AnesType')?.disabled).toBeTrue();
      expect(physician.get('AnesRisk')?.disabled).toBeTrue();
      expect(physician.get('SurgClass')?.disabled).toBeTrue();
      expect(physician.get('SurgStartTime')?.disabled).toBeTrue();
      expect(physician.get('SurgEndTime')?.disabled).toBeTrue();
      expect(physician.get('DateOfSurgery')?.disabled).toBeTrue();
    });

    it('should not disable surgery fields when IsEntryAllowedByInfection is true', () => {
      component.siteParameter = { IsEntryAllowedByInfection: true, SurgeryDaysBack: 0 };

      component.applySurgeryEntryModel();

      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      expect(physician.get('DateOfSurgery')?.disabled).toBeFalse();
      expect(physician.get('ORRoom')?.disabled).toBeFalse();
    });

    it('should leave the Physician lookup enabled even when entry by infection is not allowed', () => {
      component.siteParameter = { IsEntryAllowedByInfection: false, SurgeryDaysBack: 0 };

      component.applySurgeryEntryModel();

      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      expect(physician.get('Physician')?.disabled).toBeFalse();
    });
  });

  describe('edge cases', () => {
    it('should handle null theData gracefully', () => {
      // buildData reads theForm regardless of theData, so the form still has to exist.
      component.theForm = component.getDefaultForm();
      component.theData = null;

      expect(() => component.buildData()).not.toThrow();
    });

    it('should handle empty form arrays', () => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;

      expect(() => component.buildData()).not.toThrow();
    });

    it('should handle missing optional fields', () => {
      component.theForm = component.getDefaultForm();
      component.theData = { ...mockInfectionData, Comments: undefined };

      expect(() => component.buildData()).not.toThrow();
    });
  });

  describe('onAssignedField', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
      component.functionCode = 'II';
      component.gridData = [
        { tab: 'Organisms', grid: 'Organisms' },
        { tab: 'Physician', grid: 'Procedures' },
      ];
    });

    it('should build form arrays from loaded data', () => {
      const testData = {
        ...mockInfectionData,
        Agency: [{ ReportedAgency: { OID: 1, Name: 'CDC' } }],
        Organisms: [{ Organism: { OID: 1, Name: 'MRSA' }, Sensitivities: [] }],
      };
      component.theData = testData;

      component['onAssignedField'](false);

      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should register the comments side panel on a fresh load', () => {
      const registerSpy = spyOn(component, 'registerForSidebarComments');

      component['onAssignedField'](false);

      expect(registerSpy).toHaveBeenCalled();
    });

    it('should leave a restored pill\'s comments panel registration to ngAfterViewInit', () => {
      // Registering here (10ms in) replayed the outgoing module's `false` and overwrote the restored
      // open state before ngAfterViewInit (100ms) could reopen the panel.
      const registerSpy = spyOn(component, 'registerForSidebarComments');

      component['onAssignedField'](true);

      expect(registerSpy).not.toHaveBeenCalled();
    });

    it('should keep a restored open comments panel open once ngAfterViewInit registers it', fakeAsync(() => {
      const service = component['sidebarCommentService'];
      service.setCommentSidebarStatus(false); // the module the user just left closed it
      component.sidebarEnabled = true; // restored from PillEntity.commentSidebarState

      component['onAssignedField'](true);
      component.ngAfterViewInit();
      tick(100);

      expect(component.sidebarEnabled).toBeTrue();
      expect(service.showCommentSidebar.getValue()).toBeTrue();
    }));

    it('should not show the cross-date warning when Onset/Surgery validation replays synchronously off the load patch, even for a loaded record whose Surgery Date is after its Onset Date', () => {
      // Regression: `cm-date`'s (changed) output fires synchronously off patchValue()'s internal
      // writeValue call for a control whose value actually transitions (e.g. '' -> a loaded date) —
      // reaching (changed)="validateOnsetDate()" / (surgeryDateChanged)="validateSurgeryDate()" DURING
      // the patch. The last-valid snapshots used to be seeded AFTER patchValue, so that synchronous
      // replay ran the cross-date check against a stale '' baseline and could show the warning (and
      // even blank the field) on a load that never touched either control. Seeding from `theData`
      // BEFORE patchValue means the replay already matches its own seeded value and bails out via
      // validateOnsetDate/validateSurgeryDate's own early-return guard. `template: ''` in this spec's
      // TestBed override means the real cm-date components never render to fire (changed) themselves,
      // so the synchronous replay is simulated directly via `valueChanges`, which Angular also emits
      // synchronously during patchValue.
      component.theData = { ...mockInfectionData, DateOfOnset: '2026-01-01', DateOfSurgery: '2026-01-15' };
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      const onsetSub = component.theForm.get('DateOfOnset')?.valueChanges.subscribe(() => component.validateOnsetDate());
      const surgSub = physician.get('DateOfSurgery')?.valueChanges.subscribe(() => component.validateSurgeryDate());
      spyOn(component, 'openMessage');

      component['onAssignedField'](false);

      onsetSub?.unsubscribe();
      surgSub?.unsubscribe();
      expect(component.openMessage).not.toHaveBeenCalled();
    });

    it('should not raise its own lock notice when record is locked by another user (AB#1746352)', () => {
      // The hand-rolled 'Midas' info box here was deleted — it stacked on top of setInquiryMode's own
      // 'Record is Locked' modal (base ModuleComponent.showRecordLockedOnLoadMessage), hiding it.
      component.functionCode = 'IE';
      component.theData = { ...mockInfectionData, LockID: 0, LockMessage: 'Locked by User123' };
      spyOn(component, 'openMessage');

      component['onAssignedField'](false);

      expect(component.openMessage).not.toHaveBeenCalledWith(
        'Midas',
        jasmine.stringMatching('read-only'),
        MessageIcon.info
      );
      // setInquiryMode's own notice still fires — the module no longer needs to raise a second one.
      expect(component.openMessage).toHaveBeenCalledWith(
        'Record is Locked',
        'Locked by User123',
        MessageIcon.warning,
        jasmine.any(Array)
      );
    });

    it('should not raise its own lock notice when restoring from storage', () => {
      // fromStorage no longer gates anything in onAssignedField — the whole forcedReadOnly branch it
      // guarded was removed, so both true and false take the same path through setInquiryMode.
      component.functionCode = 'IE';
      component.theData = { ...mockInfectionData, LockID: 0, LockMessage: 'Locked' };
      spyOn(component, 'openMessage');

      component['onAssignedField'](true);

      expect(component.openMessage).not.toHaveBeenCalledWith(
        'Midas',
        jasmine.stringMatching('read-only'),
        MessageIcon.info
      );
    });
  });

  describe('selectSurgeryEpisode', () => {
    beforeEach(() => {
      component.encounterOID = 456;
      component.patientOID = 123;
      component.patient = mockPatientData;
    });

    it('should show message when no surgery cases qualify', fakeAsync(() => {
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [] } as EpisodeLUResults));
      spyOn(component, 'openMessage');

      component.selectSurgeryEpisode();
      tick();

      // 4-arg form: title, message, icon, buttons.
      expect(component.openMessage).toHaveBeenCalledWith(
        'Midas',
        'No surgery cases qualify',
        MessageIcon.info,
        jasmine.any(Array)
      );
    }));

    it('should link directly when single unsecured episode exists', fakeAsync(() => {
      const singleEpisode: EpisodeLUResults = {
        Episodes: [{ OID: 999, IsSecured: false } as any],
      };
      mockCoreService.getEpisodes.and.returnValue(of(singleEpisode));
      spyOn(component, 'linkSurgery');

      component.selectSurgeryEpisode();
      tick();

      expect(component.linkSurgery).toHaveBeenCalledWith(999);
    }));

    it('should show episode picker for secured single episode', fakeAsync(() => {
      const securedEpisode: EpisodeLUResults = {
        Episodes: [{ OID: 999, IsSecured: true } as any],
      };
      mockCoreService.getEpisodes.and.returnValue(of(securedEpisode));
      mockModalService.show.and.returnValue({ onHidden: new Subject<void>() } as any);

      component.selectSurgeryEpisode();
      tick();

      expect(mockModalService.show).toHaveBeenCalled();
    }));

    it('should show episode picker for multiple episodes', fakeAsync(() => {
      const multipleEpisodes: EpisodeLUResults = {
        Episodes: [{ OID: 999, IsSecured: false } as any, { OID: 1000, IsSecured: false } as any],
      };
      mockCoreService.getEpisodes.and.returnValue(of(multipleEpisodes));
      mockModalService.show.and.returnValue({ onHidden: new Subject<void>() } as any);

      component.selectSurgeryEpisode();
      tick();

      expect(mockModalService.show).toHaveBeenCalled();
    }));

    it('should link the chosen episode once the picker is closed with a selection', fakeAsync(() => {
      const multipleEpisodes: EpisodeLUResults = {
        Episodes: [{ OID: 999, IsSecured: false } as any, { OID: 1000, IsSecured: false } as any],
      };
      mockCoreService.getEpisodes.and.returnValue(of(multipleEpisodes));
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ onHidden, content: { formResult: { OID: 1000 } } } as any);
      spyOn(component, 'linkSurgery');

      component.selectSurgeryEpisode();
      tick();
      onHidden.next();

      expect(component.linkSurgery).toHaveBeenCalledWith(1000);
    }));

    it('should not link anything when the picker is dismissed without a selection', fakeAsync(() => {
      const multipleEpisodes: EpisodeLUResults = {
        Episodes: [{ OID: 999, IsSecured: false } as any, { OID: 1000, IsSecured: false } as any],
      };
      mockCoreService.getEpisodes.and.returnValue(of(multipleEpisodes));
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ onHidden, content: { formResult: undefined } } as any);
      spyOn(component, 'linkSurgery');

      component.selectSurgeryEpisode();
      tick();
      onHidden.next();

      expect(component.linkSurgery).not.toHaveBeenCalled();
    }));

    it('should pass the "IE-SURG" pseudo function code and the onset date to getEpisodes', fakeAsync(() => {
      component.theForm = component.getDefaultForm();
      component.theForm.get('DateOfOnset')?.setValue('01/15/2026');
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [] } as EpisodeLUResults));

      component.selectSurgeryEpisode();
      tick();

      expect(mockCoreService.getEpisodes).toHaveBeenCalledWith(
        'IE-SURG' as MidasFunctions,
        component.encounterOID,
        component.patientOID,
        jasmine.anything(),
        0,
        false,
        { MatchString: '01/15/2026' }
      );
    }));
  });

  describe('openInfectionComments', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
    });

    it('should open modal with infection OID and name', () => {
      component.theForm.get('Infection')?.setValue({ OID: 42, Name: 'MRSA Infection' });

      component.openInfectionComments();

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should not open modal when infection OID is 0', () => {
      component.theForm.get('Infection')?.setValue({ OID: 0, Name: '' });

      component.openInfectionComments();

      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should not open modal when infection is not set', () => {
      component.theForm.get('Infection')?.setValue(null);

      component.openInfectionComments();

      expect(mockModalService.show).not.toHaveBeenCalled();
    });
  });

  describe('recalcTreatmentDays', () => {
    it('should calculate days between treatment dates', () => {
      const row = fb.group({
        DateTreatmentStarts: ['2026-01-01'],
        DateTreatmentStops: ['2026-01-10'],
        TreatmentTotalDays: [0],
      });

      component.recalcTreatmentDays(row);

      // utils.calculateDays returns the day count as a string, and it is written through unchanged.
      expect(row.get('TreatmentTotalDays')?.value).toBe('9');
    });

    it('should handle empty dates', () => {
      const row = fb.group({
        DateTreatmentStarts: [''],
        DateTreatmentStops: [''],
        TreatmentTotalDays: [0],
      });

      expect(() => component.recalcTreatmentDays(row)).not.toThrow();
    });
  });

  describe('calcNNIS', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.patientStatusOID = 5;
      mockInfectionService.getNnis.and.returnValue(of('2'));
    });

    it('should score both Procedures and EncounterProcedures grids', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.get('SurgTime')?.setValue('2:30');
      physician.get('AnesRisk')?.setValue({ OID: 3, Name: 'ASA III' });
      physician.get('SurgClass')?.setValue({ OID: 2, Name: 'Clean' });

      const procedures = physician.get('Procedures') as UntypedFormArray;
      procedures.push(fb.group({ Procedure: [{ OID: 10, Name: 'Proc' }], NnisRiskFactor: [''] }));

      const encounterProcs = physician.get('EncounterProcedures') as UntypedFormArray;
      encounterProcs.push(fb.group({ Procedure: [{ OID: 11, Name: 'Proc2' }], NhsnScore: [''] }));

      component.calcNNIS();

      expect(mockInfectionService.getNnis).toHaveBeenCalled();
    });

    it('should blank scores when inputs are missing', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.get('SurgTime')?.setValue('');
      const procedures = physician.get('Procedures') as UntypedFormArray;
      procedures.push(fb.group({ Procedure: [{ OID: 10, Name: 'Proc' }], NnisRiskFactor: ['Old'] }));

      component.calcNNIS();

      expect((procedures.at(0) as UntypedFormGroup).get('NnisRiskFactor')?.value).toBe('');
    });

    it('should skip procedures with OID 0', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.get('SurgTime')?.setValue('2:00');
      physician.get('AnesRisk')?.setValue({ OID: 3, Name: 'ASA III' });
      physician.get('SurgClass')?.setValue({ OID: 2, Name: 'Clean' });

      const procedures = physician.get('Procedures') as UntypedFormArray;
      procedures.push(fb.group({ Procedure: [{ OID: 0, Name: '' }], NnisRiskFactor: [''] }));

      component.calcNNIS();

      // getNnis should not be called for OID 0 procedures
      expect(mockInfectionService.getNnis).not.toHaveBeenCalled();
    });
  });

  describe('tabOfArray', () => {
    it('should return correct tab for Agency', () => {
      expect(component['tabOfArray']('Agency')).toBe('General');
    });

    it('should return correct tab for Procedures', () => {
      expect(component['tabOfArray']('Procedures')).toBe('Physician');
    });

    it('should return correct tab for Organisms', () => {
      expect(component['tabOfArray']('Organisms')).toBe('Organisms');
    });

    it('should return correct tab for PreopAntimicrobials', () => {
      expect(component['tabOfArray']('PreopAntimicrobials')).toBe('PriorConditions');
    });

    it('should return undefined for unknown array name', () => {
      expect(component['tabOfArray']('UnknownArray')).toBeUndefined();
    });
  });

  describe('getDataToStore', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
      component.patient = mockPatientData;
      component.patientOID = 123;
      component.encounterOID = 456;
      component.episodeOID = 789;
      component.functionCode = 'II';
      component.siteParameter = { IsEntryAllowedByInfection: true, SurgeryDaysBack: 30 };
      component.surgeryOID = 999;
      component.surgeryLockID = 200;
      component.patientStatusOID = 5;
    });

    it('should keep the unsaved secure comment marker in the snapshot so the draft restores as a new comment', () => {
      const draft = String.fromCharCode(4) + '--- 11/11/2026 06:35 PM by user\nnjkdsncjs';
      component.secureComments = true;
      component.theForm.get('Comments')?.setValue(draft);

      const stored = component['getDataToStore']();

      expect(stored.theData.Comments === draft).toBeTrue();
    });

    it('should snapshot all required data for pill restoration', () => {
      const stored = component['getDataToStore']();

      expect(stored.functionCode).toBe('II');
      expect(stored.patientOID).toBe(123);
      expect(stored.encounterOID).toBe(456);
      expect(stored.episodeOID).toBe(789);
      expect(stored.surgeryOID).toBe(999);
      expect(stored.surgeryLockID).toBe(200);
      expect(stored.patientStatusOID).toBe(5);
    });

    it('should include form dirty state', () => {
      component.theForm.markAsDirty();

      const stored = component['getDataToStore']();

      expect(stored.isDirty).toBeTrue();
    });

    // Regression test for the "navigate home and back" destroy/recreate case: getDataToStore() must
    // call buildData(true) (preserveEmptyRows), not the default buildData()/cleanUpForm() used by the
    // real Save path — otherwise a row an isExpandInError grid is refusing to let the user collapse
    // (still blank, no Save attempted) is deleted before it can ever be restored and re-expanded.
    it('should preserve a still-blank Agency row in theData so it can be restored', () => {
      const agencyArray = component.theForm.get('General').get('Agency') as UntypedFormArray;
      agencyArray.push(component.rowBuilders.Agency({ isNew: true }, agencyArray.length));

      const stored = component['getDataToStore']();

      expect(stored.theData.Agency.length).toBe(1);
    });

    // Verifies the Organisms / Antimicrobial tab's selected row is persisted, so the pill reopens on
    // the same organism (and its Lab antimicrobial list) instead of falling back to the first one
    it('should store the organism index reported by the Organisms tab', () => {
      component.onOrganismSelectionChanged(2);

      expect(component['getDataToStore']().selectedOrganismIndex).toBe(2);
    });

    // Verifies the unvisited-tab default: nothing selected is stored as -1, which the child then
    // treats as "pre-select the first organism"
    it('should store -1 as the organism index when the tab never reported a selection', () => {
      expect(component['getDataToStore']().selectedOrganismIndex).toBe(-1);
    });
  });

  describe('cancelForm override', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
      component.surgeryLockID = 200;
    });

    it('should release surgery lock before calling parent cancelForm', () => {
      component.cancelForm(component.theForm, component.theData, {}, false);

      expect(mockInfectionService.removeLock).toHaveBeenCalledWith(200);
      expect(component.surgeryLockID).toBe(0);
    });
  });

  describe('AttachFiles', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.isInquiryMode = false;
    });

    it('should invoke Filefunctions.AttachFile', () => {
      expect(() => component.AttachFiles()).not.toThrow();
    });
  });

  describe('toggleCommentSidebar - comprehensive guard tests', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;
      component.isInvalidDocSidebar = false;
      // toggleCommentSidebar() calls registerForSidebarComments() first, whose getCommentSidebarStatus()
      // subscription immediately replays the shared service's current status (false) over sidebarEnabled —
      // that would overwrite the "already open" state these guard tests set up. Mark registration as done
      // so the toggle logic itself is what's under test.
      component['commentsSidebarRegistered'] = true;
    });

    it('should open comment sidebar when closed and no validation errors', () => {
      const spy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      component.sidebarEnabled = false;

      component.toggleCommentSidebar();

      expect(spy).toHaveBeenCalledWith(true);
      expect(component.sidebarEnabled).toBeTrue();
    });

    it('should close comment sidebar when open and comments are valid', () => {
      const spy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      component.sidebarEnabled = true;
      component.theForm.get('Comments')?.setValue('Valid comment');

      component.toggleCommentSidebar();

      expect(spy).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
    });

    it('should NOT close comment sidebar when comments are invalid', () => {
      const spy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      component.sidebarEnabled = true;
      component.theForm.get('Comments')?.setErrors({ maxlength: true });
      component.theForm.get('Comments')?.markAsTouched();

      component.toggleCommentSidebar();

      expect(spy).not.toHaveBeenCalled();
      expect(component.sidebarEnabled).toBeTrue();
    });

    it('should NOT open comment sidebar when document sidebar is open with invalid document', () => {
      const spy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;
      // getDefaultForm() has no documentList — initDocumentList() adds it during ngOnInit, which this
      // describe does not run, so without this the guard's docCtrl is null and never trips.
      component.theForm.addControl('documentList', fb.array([]));
      component.theForm.get('documentList')?.setErrors({ required: true });

      component.toggleCommentSidebar();

      expect(spy).not.toHaveBeenCalled();
      expect(component.isInvalidDocSidebar).toBeTrue();
    });

    it('should close document sidebar when opening comment sidebar (mutual exclusion)', () => {
      const commentSpy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      const docSpy = spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;

      component.toggleCommentSidebar();

      expect(docSpy).toHaveBeenCalledWith(false);
      expect(commentSpy).toHaveBeenCalledWith(true);
      expect(component.sidebarEnabled).toBeTrue();
    });

    it('should clear isInvalidDocSidebar flag when toggling successfully', () => {
      component.isInvalidDocSidebar = true;
      component.sidebarEnabled = false;

      component.toggleCommentSidebar();

      expect(component.isInvalidDocSidebar).toBeFalse();
    });
  });

  describe('loadUFOnSelect', () => {
    it('should set renderedUF to true when tab is selected (first load)', () => {
      component.renderedUF = false;
      component.storedRenderedUf = false;
      spyOn(component, 'buildData');

      component.loadUFOnSelect(true);

      expect(component.renderedUF).toBeTrue();
    });

    it('should call buildData before triggering deferred rendering signal (first load)', () => {
      component.renderedUF = false;
      component.storedRenderedUf = false;
      const buildDataSpy = spyOn(component, 'buildData');
      spyOn(mockUIControlService.saveOrTabDeferGeneric, 'next');

      component.loadUFOnSelect(true);

      expect(buildDataSpy).toHaveBeenCalledWith(true);
      expect(mockUIControlService.saveOrTabDeferGeneric.next).toHaveBeenCalledWith(false);
    });

    it('should skip buildData and signal true on pill restore (renderedUF false, storedRenderedUf true)', () => {
      component.renderedUF = false;
      component.storedRenderedUf = true;
      const buildDataSpy = spyOn(component, 'buildData');
      spyOn(mockUIControlService.saveOrTabDeferGeneric, 'next');

      component.loadUFOnSelect(true);

      expect(buildDataSpy).not.toHaveBeenCalled();
      expect(mockUIControlService.saveOrTabDeferGeneric.next).toHaveBeenCalledWith(true);
      expect(component.renderedUF).toBeTrue();
    });

    it('should re-signal true when returning to UF tab after pill restore', () => {
      component.renderedUF = true;
      component.storedRenderedUf = true;
      spyOn(mockUIControlService.saveOrTabDeferGeneric, 'next');

      component.loadUFOnSelect(true);

      expect(mockUIControlService.saveOrTabDeferGeneric.next).toHaveBeenCalledWith(true);
    });
  });

  describe('applySurgeryEntryModel with populated grids', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.hasProcs = true;
    });

    it('should keep procedure grid editable when IsEntryAllowedByInfection is false and grid has rows', () => {
      component.siteParameter = { IsEntryAllowedByInfection: false, SurgeryDaysBack: 0 };
      const procedures = component.theForm.get('Physician')?.get('Procedures') as UntypedFormArray;
      procedures.push(fb.group({ Procedure: [{ OID: 1, Name: 'Test' }], Attributed: [false] }));

      expect(component.procedureGridReadOnly('Procedures')).toBeFalse();
    });
  });

  describe('integration - full component lifecycle', () => {
    it('should initialize completely and load data', fakeAsync(() => {
      fixture.detectChanges(); // Triggers ngOnInit
      tick();

      expect(mockSpinner.show).toHaveBeenCalled();
      expect(mockCoreService.setCommonCodes).toHaveBeenCalled();
    }));

    it('should handle data assignment after load', fakeAsync(() => {
      const fullData: InfectionControl = {
        ...mockInfectionData,
        Organisms: [
          {
            Organism: { OID: 1, Name: 'E. coli' },
            Sensitivities: [{ LabAntimicrobial: { OID: 1, Name: 'Amoxicillin' } } as any],
          } as any,
        ],
        RiskFactors: [{ Factor: { OID: 1, Name: 'Diabetes' } } as any],
      };
      mockInfectionService.getInfectionControl.and.returnValue(of({ Data: fullData, ExtScreenData: null }) as any);

      fixture.detectChanges();
      tick();

      expect(component.theData).toBeDefined();
    }));
  });

  describe('cleanUpForm', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
    });

    it('should remove empty array entries', () => {
      component.theData.Agency = [
        { ReportedAgency: { OID: 0, Name: '' } } as any,
        { ReportedAgency: { OID: 1, Name: 'CDC' } } as any,
      ];

      (component as any).cleanUpForm();

      expect(component.theData.Agency.length).toBe(1);
    });

    it('should strip grid-only controls', () => {
      component.theData.Procedures = [{ Procedure: { OID: 1, Name: 'Test' }, FieldID: 'abc', isNew: true } as any];

      (component as any).cleanUpForm();

      expect((component.theData.Procedures[0] as any).FieldID).toBeUndefined();
      expect((component.theData.Procedures[0] as any).isNew).toBeUndefined();
    });

    it('should handle nested sensitivities cleanup', () => {
      component.theData.Organisms = [
        {
          Organism: { OID: 1, Name: 'E. coli' },
          Sensitivities: [
            { LabAntimicrobial: { OID: 0, Name: '' }, FieldID: 'abc' } as any,
            { LabAntimicrobial: { OID: 1, Name: 'Amoxicillin' }, FieldID: 'xyz' } as any,
          ],
        } as any,
      ];

      (component as any).cleanUpForm();

      expect(component.theData.Organisms[0].Sensitivities.length).toBe(1);
      expect((component.theData.Organisms[0].Sensitivities[0] as any).FieldID).toBeUndefined();
    });

    // Regression test: a row an `isExpandInError` grid is refusing to let the user collapse (e.g. a
    // just-added, still-blank Organism row) must survive a pill snapshot (getDataToStore() -> buildData()
    // -> cleanUpForm(true)) so it can be restored and re-expanded on "navigate home and back" — deleting
    // it here (the default/Save-path behavior) left nothing for the destroy/recreate fix to re-expand.
    it('should preserve empty array entries when preserveEmptyRows is true', () => {
      component.theData.Agency = [
        { ReportedAgency: { OID: 0, Name: '' } } as any,
        { ReportedAgency: { OID: 1, Name: 'CDC' } } as any,
      ];

      (component as any).cleanUpForm(true);

      expect(component.theData.Agency.length).toBe(2);
    });

    it('should preserve empty nested sensitivities when preserveEmptyRows is true', () => {
      component.theData.Organisms = [
        {
          Organism: { OID: 1, Name: 'E. coli' },
          Sensitivities: [{ LabAntimicrobial: { OID: 0, Name: '' }, FieldID: 'abc' } as any],
        } as any,
      ];

      (component as any).cleanUpForm(true);

      expect(component.theData.Organisms[0].Sensitivities.length).toBe(1);
    });

    it('should still strip grid-only controls when preserveEmptyRows is true', () => {
      component.theData.Procedures = [{ Procedure: { OID: 1, Name: 'Test' }, FieldID: 'abc', isNew: true } as any];

      (component as any).cleanUpForm(true);

      expect((component.theData.Procedures[0] as any).FieldID).toBeUndefined();
      expect((component.theData.Procedures[0] as any).isNew).toBeUndefined();
    });

    // dropEmptyProcedureRows — Attribution alone never keeps a row: clearEmpty() treats the boolean
    // Attribution column as always "non-empty", so cleanUpForm() drops empty Procedure rows separately.
    it('should drop Procedures rows with no Procedure picked regardless of Attribution', () => {
      component.theData.Procedures = [
        { Procedure: { OID: 1, Name: 'Kept' }, InfectionAttribution: false } as any,
        { Procedure: { OID: 0, Name: '' }, InfectionAttribution: true } as any,
        { Procedure: undefined, InfectionAttribution: true } as any,
        { InfectionAttribution: true } as any,
      ];

      (component as any).cleanUpForm();

      expect(component.theData.Procedures.length).toBe(1);
      expect((component.theData.Procedures[0] as any).Procedure.OID).toBe(1);
    });

    it('should drop EncounterProcedures rows with no Procedure picked regardless of Attribution', () => {
      component.theData.EncounterProcedures = [
        { Procedure: { OID: 2, Name: 'Kept' }, ProcedureAttribution: false } as any,
        { Procedure: { OID: 0, Name: '' }, ProcedureAttribution: true } as any,
        { Procedure: undefined, ProcedureAttribution: true } as any,
        { ProcedureAttribution: true } as any,
      ];

      (component as any).cleanUpForm();

      expect(component.theData.EncounterProcedures.length).toBe(1);
      expect((component.theData.EncounterProcedures[0] as any).Procedure.OID).toBe(2);
    });

    it('should keep every Procedures/EncounterProcedures row with a valid Procedure OID', () => {
      component.theData.Procedures = [
        { Procedure: { OID: 1, Name: 'One' } } as any,
        { Procedure: { OID: 2, Name: 'Two' } } as any,
      ];
      component.theData.EncounterProcedures = [{ Procedure: { OID: 3, Name: 'Three' } } as any];

      (component as any).cleanUpForm();

      expect(component.theData.Procedures.length).toBe(2);
      expect(component.theData.EncounterProcedures.length).toBe(1);
    });

    it('should not drop Procedures/EncounterProcedures rows when preserveEmptyRows is true', () => {
      component.theData.Procedures = [{ Procedure: { OID: 0, Name: '' } } as any];
      component.theData.EncounterProcedures = [{ Procedure: { OID: 0, Name: '' } } as any];

      (component as any).cleanUpForm(true);

      expect(component.theData.Procedures.length).toBe(1);
      expect(component.theData.EncounterProcedures.length).toBe(1);
    });

    it('should tolerate undefined Procedures/EncounterProcedures arrays', () => {
      component.theData.Procedures = undefined;
      component.theData.EncounterProcedures = undefined;

      expect(() => (component as any).cleanUpForm()).not.toThrow();
    });

    it('should tolerate empty Procedures/EncounterProcedures arrays', () => {
      component.theData.Procedures = [];
      component.theData.EncounterProcedures = [];

      (component as any).cleanUpForm();

      expect(component.theData.Procedures.length).toBe(0);
      expect(component.theData.EncounterProcedures.length).toBe(0);
    });
  });

  describe('buildFilesArray', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
    });

    it('should create form groups for each file', () => {
      const files = [{ File: { OID: 1, Name: 'doc1.pdf' } }, { File: { OID: 2, Name: 'doc2.pdf' } }];

      component['buildFilesArray'](files);

      const filesArray = component.theForm.get('Files') as UntypedFormArray;
      expect(filesArray.length).toBe(2);
    });

    it('should create default empty file when no files provided', () => {
      component['buildFilesArray']([]);

      const filesArray = component.theForm.get('Files') as UntypedFormArray;
      expect(filesArray.length).toBe(1);
      expect(filesArray.at(0).get('File')?.value).toEqual(EMPTY_DICT_ENTRY);
    });
  });

  describe('ngAfterViewInit', () => {
    it('should reopen the comment side panel for a pill that was left with it open', fakeAsync(() => {
      const statusSpy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      component.sidebarEnabled = true;

      component.ngAfterViewInit();
      tick(100);

      expect(statusSpy).toHaveBeenCalledWith(true);
    }));

    it('should leave the comment side panel closed otherwise', fakeAsync(() => {
      const statusSpy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      component.sidebarEnabled = false;

      component.ngAfterViewInit();
      tick(100);

      expect(statusSpy).not.toHaveBeenCalledWith(true);
    }));
  });

  describe('initializePageTracking - fresh navigation', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      spyOn(component, 'getOrInitializePill').and.returnValue(false);
      spyOn(component, 'updateMyFooter');
    });

    it('should set up new pill when not in storage', () => {
      const params = {
        FunctionCode: 'II',
        PatientOID: '123',
        EncounterOID: '456',
        EpisodeOID: '789',
      };

      component.initializePageTracking(params);

      expect(component.functionCode).toBe('II');
      expect(component.patientOID).toBe(123);
      expect(component.encounterOID).toBe(456);
      expect(component.episodeOID).toBe(789);
    });

    it('should fetch patient demographics for fresh navigation', fakeAsync(() => {
      const params = {
        FunctionCode: 'II',
        PatientOID: '123',
        EncounterOID: '456',
        EpisodeOID: '789',
      };
      component.patientOID = 123;

      component.initializePageTracking(params);
      tick();

      expect(mockPatientService.clearPatient).toHaveBeenCalled();
      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(123, 456);
    }));
  });

  describe('initializePageTracking - from storage', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      const storedData: any = {
        functionCode: 'IE',
        patientOID: 999,
        encounterOID: 888,
        episodeOID: 777,
        patient: mockPatientData,
        theData: mockInfectionData,
        extScreenData: null,
        siteParameter: { IsEntryAllowedByInfection: true, SurgeryDaysBack: 30 },
        surgeryOID: 555,
        surgeryLockID: 100,
        patientStatusOID: 5,
        secureComments: false,
        secureOverride: true,
        accessLogID: 42,
        submittedInvalid: false,
        invalidTabAndFields: new Map(),
        isDirty: false,
        userfieldsClicked: true,
        hasMandatoryField: false,
        isInvalidUf: false,
        hasMandatoryUserFieldsRules: false,
        selectedOrganismIndex: 2,
      };
      spyOn(component, 'getOrInitializePill').and.returnValue(true);
      spyOn(component, 'getStoredData').and.returnValue(storedData);
      spyOn(component, 'updateMyFooter');
      spyOn(component, 'assignFields');
    });

    it('should restore state from storage', fakeAsync(() => {
      const params = {
        FunctionCode: 'II',
        PatientOID: '123',
        EncounterOID: '456',
        EpisodeOID: '789',
      };
      component.theData = mockInfectionData;

      component.initializePageTracking(params);
      tick(20);

      expect(component.functionCode).toBe('IE');
      expect(component.patientOID).toBe(999);
      expect(component.surgeryOID).toBe(555);
      expect(component.surgeryLockID).toBe(100);
    }));

    it('should restore user fields state', fakeAsync(() => {
      const params = {
        FunctionCode: 'II',
        PatientOID: '123',
        EncounterOID: '456',
        EpisodeOID: '789',
      };
      component.theData = mockInfectionData;

      component.initializePageTracking(params);
      tick(20);

      expect(component.storedRenderedUf).toBeTrue();
      expect(component.hasMandatoryUserFields).toBeFalse();
    }));

    // Verifies the stored organism row is handed to the Organisms / Antimicrobial tab on restore, and
    // that the live copy is seeded too — the tab may never be opened on this visit, and getDataToStore()
    // must still write the selection back rather than clearing it
    it('should restore the selected organism index for the Organisms tab', fakeAsync(() => {
      component.theData = mockInfectionData;

      component.initializePageTracking({
        FunctionCode: 'II',
        PatientOID: '123',
        EncounterOID: '456',
        EpisodeOID: '789',
      });
      tick(20);

      expect(component.restoredOrganismIndex).toBe(2);
      expect(component['currentOrganismIndex']).toBe(2);
    }));

    // Verifies the `?? -1` fallback for a pill stored before this field existed
    it('should default the restored organism index to -1 when none was stored', fakeAsync(() => {
      // getStoredData is stubbed above — drop the key off the payload it hands back
      const stored = component.getStoredData() as { selectedOrganismIndex?: number };
      delete stored.selectedOrganismIndex;
      component.theData = mockInfectionData;

      component.initializePageTracking({
        FunctionCode: 'II',
        PatientOID: '123',
        EncounterOID: '456',
        EpisodeOID: '789',
      });
      tick(20);

      expect(component.restoredOrganismIndex).toBe(-1);
    }));
  });

  describe('registerForSidebarComments', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.secureComments = false;
      component.secureOverride = true;
      component.isInquiryMode = false;
    });

    it('should set hasOldComments when comments exist', () => {
      component.theForm.get('Comments')?.setValue('Existing comments');

      component.registerForSidebarComments();

      expect(component.hasOldComments).toBeTrue();
    });

    it('should handle empty comments', () => {
      component.theForm.get('Comments')?.setValue('');

      component.registerForSidebarComments();

      expect(component.hasOldComments).toBeFalse();
    });

    it('should only subscribe once so a reload cannot re-dirty the comment', () => {
      const statusSpy = spyOn(component['sidebarCommentService'], 'getCommentSidebarStatus').and.callThrough();

      component.registerForSidebarComments();
      component.registerForSidebarComments();

      expect(statusSpy).toHaveBeenCalledTimes(1);
    });

    it('should pass the record identity so the sidebar comment keys are not shared across modules', () => {
      const detailsSpy = spyOn(component['sidebarCommentService'], 'setCommentDetails');
      component.functionCode = 'IE' as MidasFunctions;
      component.patientOID = 123;
      component.encounterOID = 456;
      component.episodeOID = 789;

      component.registerForSidebarComments();
      component['sidebarCommentService'].setCommentSidebarStatus(true);

      expect(detailsSpy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          functionCode: 'IE',
          patientOID: '123',
          encounterOID: '456',
          episodeOID: '789',
        })
      );
    });
  });

  describe('document list', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.patientOID = 123;
      component.encounterOID = 456;
      component.episodeOID = 789;
      component.functionCode = 'II' as MidasFunctions;
      component.isInquiryMode = true;
    });

    it('should add the array the side panel binds its rows to', () => {
      component['initDocumentList']();

      expect(component.theForm.get('documentList')).toBeTruthy();
    });

    it('should look the list up under the entry function code', () => {
      component['initDocumentList']();

      expect(mockAuthService.cmFunctions.getEditFromView).toHaveBeenCalledWith('II');
      expect(component.functionCodeDocumentList).toBe('IE' as MidasFunctions);
      expect(mockDocumentService.documentCount).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: 'IE', PatientOID: 123, EncounterOID: 456 })
      );
    });

    it('should key its session state the way cm-app-document-list does', () => {
      component['initDocumentList']();

      expect(component.storageKey).toBe('docList_123_456_789');
    });

    it('should read the count into the tool-bar label', () => {
      mockDocumentService.documentCount.and.returnValue(of(3));

      component['initDocumentList']();

      expect(component.documentLength).toBe(3);
    });

    it('should warn instead of opening the panel when there is nothing to show', () => {
      component.documentLength = 0;
      spyOn(component, 'toggleDocumentSidebar');

      component.documentListToast();

      expect(mockToastService.genericToast).toHaveBeenCalled();
      expect(component.toggleDocumentSidebar).not.toHaveBeenCalled();
    });

    describe('toggleDocumentSidebar - comprehensive guard tests', () => {
      beforeEach(() => {
        component['initDocumentList']();
        component.sidebarEnabled = false;
        component.documentSidebarEnabled = false;
        component.isInvalidDocSidebar = false;
      });

      it('should open document sidebar when closed and no validation errors', () => {
        const spy = spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
        component.documentSidebarEnabled = false;

        component.toggleDocumentSidebar();

        expect(spy).toHaveBeenCalledWith(true);
        expect(component.documentSidebarEnabled).toBeTrue();
      });

      it('should close document sidebar when open and documents are valid', () => {
        const spy = spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
        component.documentSidebarEnabled = true;

        component.toggleDocumentSidebar();

        expect(spy).toHaveBeenCalledWith(false);
        expect(component.documentSidebarEnabled).toBeFalse();
      });

      it('should NOT close document sidebar when document list is invalid', () => {
        const documentSpy = spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
        component.documentSidebarEnabled = true;
        component.theForm.get('documentList')?.setErrors({ required: true });

        component.toggleDocumentSidebar();

        expect(documentSpy).not.toHaveBeenCalled();
        expect(component.isInvalidDocSidebar).toBeTrue();
      });

      it('should NOT open document sidebar when comment sidebar is open with invalid comment', () => {
        const documentSpy = spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
        component.sidebarEnabled = true;
        component.documentSidebarEnabled = false;
        component.theForm.get('Comments')?.setErrors({ maxlength: true });

        component.toggleDocumentSidebar();

        expect(documentSpy).not.toHaveBeenCalled();
        expect(component.documentSidebarEnabled).toBeFalse();
      });

      it('should close comment panel when opening document panel (mutual exclusion)', () => {
        const commentSpy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
        const documentSpy = spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
        component.sidebarEnabled = true;
        component.documentSidebarEnabled = false;

        component.toggleDocumentSidebar();

        expect(commentSpy).toHaveBeenCalledWith(false);
        expect(documentSpy).toHaveBeenCalledWith(true);
        expect(component.documentSidebarEnabled).toBeTrue();
      });

      it('should clear isInvalidDocSidebar flag when toggling successfully', () => {
        component.isInvalidDocSidebar = true;
        component.documentSidebarEnabled = false;

        component.toggleDocumentSidebar();

        expect(component.isInvalidDocSidebar).toBeFalse();
      });

      it('should set isInvalidDocSidebar when document is invalid and sidebar is open', () => {
        component.documentSidebarEnabled = true;
        component.isInvalidDocSidebar = false;
        component.theForm.get('documentList')?.setErrors({ required: true });

        component.toggleDocumentSidebar();

        expect(component.isInvalidDocSidebar).toBeTrue();
      });
    });

    it('should publish the record identity when the panel reports itself open', () => {
      const detailsSpy = spyOn(component['sidebarCommentService'], 'setDocumentDetails');
      component['initDocumentList']();

      component.registerForSidebarDocument();
      component['sidebarCommentService'].setDocumentSidebarStatus(true);

      expect(component.documentSidebarEnabled).toBeTrue();
      expect(detailsSpy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          patientOID: 123,
          encounterOID: 456,
          episodeOID: 789,
          functionCode: 'IE',
          id: 'sidebarDocument',
        })
      );
    });

    it('should re-key the session state once a new episode has its real OID', () => {
      component.episodeOID = 0;
      component['initDocumentList']();
      component.episodeOID = 555;

      component['setDocumentStorageKey']();

      expect(component.storageKey).toBe('docList_123_456_555');
    });

    it('should remember the panel state for the pill', () => {
      component.theData = mockInfectionData;
      component.patient = mockPatientData;
      component.lastDocumentStatus = true;
      component.documentLength = 2;
      component.isInvalidDocSidebar = true;

      const stored = component['getDataToStore']();

      expect(stored.documentSidebarState).toBeTrue();
      expect(stored.documentLength).toBe(2);
      expect(stored.isInvalidDocSidebar).toBeTrue();
    });
  });

  describe('getInfectionFromDB', () => {
    beforeEach(() => {
      component.encounterOID = 456;
      component.episodeOID = 789;
      component.functionCode = 'II';
      mockInfectionService.getInfectionControl.and.returnValue(
        of({ Data: mockInfectionData, ExtScreenData: { RootField: { Fields: [] } } })
      );
      mockInfectionService.getSiteParameter.and.returnValue(
        of({ IsEntryAllowedByInfection: true, SurgeryDaysBack: 30 })
      );
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: true }));
      spyOn(component, 'assignFields');
    });

    it('should load site parameter', fakeAsync(() => {
      component['getInfectionFromDB']();
      tick();

      expect(mockInfectionService.getSiteParameter).toHaveBeenCalled();
      expect(component.siteParameter.IsEntryAllowedByInfection).toBeTrue();
    }));


    it('should load infection control data', fakeAsync(() => {
      component['getInfectionFromDB']();
      tick();

      expect(mockInfectionService.getInfectionControl).toHaveBeenCalledWith(456, 789, 'II');
      expect(component.theData).toBeDefined();
    }));

    it('should load procedure lookup when surgery is linked', fakeAsync(() => {
      const dataWithSurgery = { ...mockInfectionData, SurgeryOID: 999, SurgeryLockID: 100 };
      mockInfectionService.getInfectionControl.and.returnValue(of({ Data: dataWithSurgery, ExtScreenData: null }));

      component['getInfectionFromDB']();
      tick();

      expect(mockInfectionService.buildProcedureLookup).toHaveBeenCalledWith(456, 999);
    }));

    it('should hide spinner on error', fakeAsync(() => {
      mockInfectionService.getInfectionControl.and.returnValue(throwError(() => new Error('Load failed')));

      component['getInfectionFromDB']();
      tick();

      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to load the form');
    }));
  });

  describe('setSecureCommentsSettings', () => {
    it('should set secureComments to true when API returns Secured: true', async () => {
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: true }));
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      await component['setSecureCommentsSettings']();

      expect(mockCoreService.getSecureComment).toHaveBeenCalledWith('INFECTIONCONTROL.COMMENTS');
      expect(component.secureComments).toBeTrue();
      expect(component.secureOverride).toBeTrue();
    });

    it('should set secureComments to false when API returns Secured: false', async () => {
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: false }));
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

      await component['setSecureCommentsSettings']();

      expect(mockCoreService.getSecureComment).toHaveBeenCalledWith('INFECTIONCONTROL.COMMENTS');
      expect(component.secureComments).toBeFalse();
      expect(component.secureOverride).toBeFalse();
    });

    it('should leave secureComments false when response has no Secured field', async () => {
      mockCoreService.getSecureComment.and.returnValue(of({} as any));
      component.secureComments = false;

      await component['setSecureCommentsSettings']();

      expect(component.secureComments).toBeFalse();
    });

    it('should handle API errors gracefully and not reject', async () => {
      mockCoreService.getSecureComment.and.returnValue(throwError(() => new Error('API Error')));
      component.secureComments = false;

      await expectAsync(component['setSecureCommentsSettings']()).toBeResolved();

      expect(component.secureComments).toBeFalse();
    });

    it('should check ESCM function security for secureOverride', async () => {
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: true }));
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      await component['setSecureCommentsSettings']();

      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'ESCM',
        true,
        false,
        true,
        false
      );
      expect(component.secureOverride).toBeTrue();
    });
  });

  describe('saveForm - validation scenarios', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
      component.extScreenData = { RootField: { Fields: [] } };
      spyOn(component, 'finishSave');
    });

    it('should flag the user fields tab invalid when a mandatory user field is unmet', fakeAsync(() => {
      // Form itself invalid (no onset date) so saveForm falls through to the validation-failure block,
      // which is the only place isInvalidUF is raised from hasMandatory.
      component.theForm.get('DateOfOnset')?.setValue('');
      mockRulesService.hasMandatoryField.and.returnValue(true);

      component.saveForm(true);
      tick(20);

      expect(component.isInvalidUF).toBeTrue();
      expect(component.finishSave).not.toHaveBeenCalled();
    }));

    it('should not flag the user fields tab invalid when no mandatory user field is outstanding', fakeAsync(() => {
      component.theForm.get('DateOfOnset')?.setValue('');
      mockRulesService.hasMandatoryField.and.returnValue(false);

      component.saveForm(true);
      tick(20);

      expect(component.isInvalidUF).toBeFalse();
    }));

    it('should call finishSave when form and user fields are valid', fakeAsync(() => {
      component.theForm.get('DateOfOnset')?.setValue('01/01/2026');
      component.theForm.get('General')?.get('InfectionType')?.setValue({ OID: 1, Name: 'Type' });
      component.theForm.get('General')?.get('Location')?.setValue({ OID: 1, Name: 'Loc' });
      component.renderedUF = true;
      component.hasMandatoryUserFields = false;
      component.child = null;

      component.saveForm(false);
      tick(20);

      expect(component.finishSave).toHaveBeenCalledWith(false);
      expect(component.saveOnly).toBe(1);
    }));

    it('should process invalid save when form is invalid', fakeAsync(() => {
      component.theForm.get('DateOfOnset')?.setValue(''); // Required field empty
      spyOn(component, 'processInvalidSave');

      component.saveForm(true);
      tick(20);

      expect(component.finishSave).not.toHaveBeenCalled();
      expect(component.processInvalidSave).toHaveBeenCalled();
    }));
  });

  describe('finishSave - success and error scenarios', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
      component.episodeOID = 789;
      component.footerItemIndex = 0;
      component.accessLog = {};
      component.functionCode = 'II';
      spyOn(component, 'getReturnRoute').and.returnValue('/worklist');
    });

    it('should update episodeOID with returned OID on success', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));

      component.finishSave(false);
      tick();

      expect(component.theData.OID).toBe(999);
      expect(component.episodeOID).toBe(999);
      expect(mockToastService.successToast).toHaveBeenCalled();
    }));

    it('should navigate and release locks on saveAndClose', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));
      component.surgeryLockID = 200;
      component.theData.LockID = 100;
      spyOn(component, 'cleanupPage');

      component.finishSave(true);
      tick();

      expect(mockInfectionService.removeLock).toHaveBeenCalledWith(200);
      expect(component.surgeryLockID).toBe(0);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/worklist']);
    }));

    it('should show error when save returns negative OID', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(-1));
      spyOn(component, 'openMessage');

      component.finishSave(false);
      tick();

      expect(component.openMessage).toHaveBeenCalledWith(
        'Midas',
        'There was a problem with the save.  Data was not saved.',
        MessageIcon.error,
        [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      );
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
      expect(mockToastService.successToast).not.toHaveBeenCalled();
    }));

    it('should cleanup secure comments from extScreenData when secureComments is true', fakeAsync(() => {
      component.secureComments = true;
      component.extScreenData = { RootField: { Fields: [] } };
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));

      component.finishSave(false);
      tick();

      expect(mockCoreService.cleanupSecureCommentsFrom).toHaveBeenCalledWith(component.extScreenData);
    }));

    it('should not cleanup secure comments when secureComments is false', fakeAsync(() => {
      component.secureComments = false;
      component.extScreenData = { RootField: { Fields: [] } };
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));

      component.finishSave(false);
      tick();

      expect(mockCoreService.cleanupSecureCommentsFrom).not.toHaveBeenCalled();
    }));

    it('should show error when save returns null', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(null));
      spyOn(component, 'openMessage');

      component.finishSave(false);
      tick();

      expect(component.openMessage).toHaveBeenCalledWith(
        'Midas',
        'There was a problem with the save.  Data was not saved.',
        MessageIcon.error,
        [{ text: 'Ok', value: 'Ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
      );
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    }));

    it('should handle save error', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(throwError(() => new Error('Save failed')));

      component.finishSave(false);
      tick();

      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    }));

    // Regression: a pill restored dirty (Home -> back via the pill) keeps `isDirty` true, and
    // setFormStatus() re-applies it from onAssignedField() on the post-save refresh. Leaving it set made
    // cancelForm() re-open "Unsaved Changes" on every Cancel after a successful save.
    it('should clear the restore dirty flag and the pill dirty state after a successful save', fakeAsync(() => {
      mockInfectionService.saveInfectionControl.and.returnValue(of(999));
      spyOn<any>(component, 'refreshCurrentResult');
      component.isDirty = true;
      component.theForm.markAsDirty();
      component.theForm.markAsTouched();

      component.finishSave(false);
      tick();

      expect(component.isDirty).toBeFalse();
      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith(0, false);
      expect(component.theForm.dirty).toBeFalse();
      expect(component.theForm.touched).toBeFalse();
      // setFormStatus() is what re-dirties the form on the refresh pass; with the flag cleared it must not.
      component.setFormStatus();
      expect(component.theForm.dirty).toBeFalse();
      expect(component.hasUnsavedChanges()).toBeFalse();
    }));
  });

  describe('buildData - comprehensive scenarios', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
      component.patientOID = 123;
      component.encounterOID = 456;
      component.surgeryOID = 789;
      component.surgeryLockID = 200;
      component.secureComments = false;
      spyOn(component, 'calcNNIS');
      spyOn(component as any, 'cleanUpForm');
    });

    it('should read the disabled SurgTime control onto theData without re-enabling it', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      const surgTime = physician.get('SurgTime');
      surgTime?.setValue('2:30');
      surgTime?.disable();

      component.buildData();

      expect(component.calcNNIS).toHaveBeenCalled();
      expect(component.theData.SurgTime).toBe('2:30');
      expect(surgTime?.disabled).toBeTrue();
    });

    it('should carry linked surgery data onto theData while the surgery block is read-only', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.patchValue({
        ORRoom: { OID: 11, Code: '', Name: 'OR 1' },
        AnesType: { OID: 12, Code: '', Name: 'General' },
        AnesRisk: { OID: 13, Code: '', Name: '3' },
        SurgClass: { OID: 14, Code: '', Name: 'Clean' },
        SurgStartTime: '8:00 AM',
        SurgEndTime: '9:30 AM',
        DateOfSurgery: '5/1/2026',
      });
      component.siteParameter = { IsEntryAllowedByInfection: false, SurgeryDaysBack: 0 };
      component.applySurgeryEntryModel();

      component.buildData();

      expect(component.theData.ORRoom?.OID).toBe(11);
      expect(component.theData.AnesType?.OID).toBe(12);
      expect(component.theData.AnesRisk?.OID).toBe(13);
      expect(component.theData.SurgClass?.OID).toBe(14);
      expect(component.theData.SurgStartTime).toBe('8:00 AM');
      expect(component.theData.SurgEndTime).toBe('9:30 AM');
      expect(component.theData.DateOfSurgery).toBe('5/1/2026');
    });

    it('should set Reportable to true when Agency array has entries', () => {
      const agency = component.theForm.get('General')?.get('Agency') as UntypedFormArray;
      agency.push(fb.group({ ReportedAgency: [{ OID: 1, Name: 'CDC' }] }));

      component.buildData();

      expect(component.theData.Reportable).toBeTrue();
    });

    it('should merge all tab groups into theData', () => {
      component.theForm.get('General')?.patchValue({
        InfectionType: { OID: 5, Name: 'Type5' },
        Location: { OID: 10, Name: 'Location10' },
      });
      component.theForm.get('Physician')?.patchValue({
        Physician: { OID: 7, Name: 'Dr. Smith' },
        DateOfSurgery: '2026-01-15',
      });

      component.buildData();

      expect(component.theData.InfectionType).toEqual({ OID: 5, Name: 'Type5' });
      expect(component.theData.Physician).toEqual({ OID: 7, Name: 'Dr. Smith' });
      expect(component.theData.DateOfSurgery).toBe('2026-01-15');
    });

    it('should delete tab groups from theData after merge', () => {
      component.buildData();

      expect((component.theData as any).General).toBeUndefined();
      expect((component.theData as any).PriorConditions).toBeUndefined();
    });

    it('should keep the Physician key on theData after merge', () => {
      component.theForm.get('Physician')?.patchValue({ Physician: { OID: 7, Name: 'Dr. Smith' } });

      component.buildData();

      // `Physician` is intentionally NOT deleted: the tab group and the payload's surgeon DictTerm share
      // the name, so removing the group would also drop the field the API expects.
      expect(component.theData.Physician).toEqual({ OID: 7, Name: 'Dr. Smith' });
    });

    it('should stamp identity and lock fields', () => {
      component.buildData();

      expect(component.theData.PatientOID).toBe(123);
      expect(component.theData.EncounterOID).toBe(456);
      expect(component.theData.SurgeryOID).toBe(789);
      expect(component.theData.SurgeryLockID).toBe(200);
    });

    it('should NOT strip the secure comment new-entry marker (only the real save path does)', () => {
      // buildData() also feeds the pill snapshot; stripping $C(4) here made the restored draft render
      // as a saved, timestamped comment in the side panel.
      const draft = String.fromCharCode(4) + '--- 11/11/2026 06:35 PM by user\n~';
      component.secureComments = true;
      component.theForm.get('Comments')?.setValue(draft);

      component.buildData();

      expect(component.theData.Comments === draft).toBeTrue();
    });

    it('should call cleanUpForm at the end', () => {
      component.buildData();

      expect((component as any).cleanUpForm).toHaveBeenCalled();
    });

    it('should get ext screen data from child component', () => {
      const mockChild = {
        userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue({ Data: [] }),
        theForm: component.theForm,
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
      };
      component.child = mockChild as any;

      component.buildData();

      expect(mockChild.userFieldsData).toHaveBeenCalled();
    });
  });

  describe('buildArray', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
    });

    it('should push form groups for each data item', () => {
      const agencyData = [
        { ReportedAgency: { OID: 1, Name: 'CDC' } },
        { ReportedAgency: { OID: 2, Name: 'State Health' } },
      ];

      component['buildArray']('General', 'Agency', agencyData);

      const agency = component.theForm.get('General')?.get('Agency') as UntypedFormArray;
      expect(agency.length).toBe(2);
    });

    it('should handle null data array', () => {
      expect(() => component['buildArray']('General', 'Agency', null)).not.toThrow();

      const agency = component.theForm.get('General')?.get('Agency') as UntypedFormArray;
      expect(agency.length).toBe(0);
    });

    it('should handle empty data array', () => {
      component['buildArray']('General', 'Agency', []);

      const agency = component.theForm.get('General')?.get('Agency') as UntypedFormArray;
      expect(agency.length).toBe(0);
    });
  });

  describe('multiSelectData initialization', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = mockInfectionData;
    });

    it('should seed RiskFactors multiselect', () => {
      const riskFactors = [{ Factor: { OID: 1, Name: 'Diabetes' } }];
      component.theData.RiskFactors = riskFactors;

      component['onAssignedField'](false);

      expect(component.multiSelectData.RiskFactors).toEqual(riskFactors);
    });

    it('should seed Diagnostics multiselect', () => {
      const diagnostics = [{ Diagnostic: { OID: 1, Name: 'X-Ray' } }];
      component.theData.Diagnostics = diagnostics;

      component['onAssignedField'](false);

      expect(component.multiSelectData.Diagnostics).toEqual(diagnostics);
    });

    it('should seed Implants multiselect', () => {
      const implants = [{ Implant: { OID: 1, Name: 'Hip Prosthesis' } }];
      component.theData.Implants = implants;

      component['onAssignedField'](false);

      expect(component.multiSelectData.Implants).toEqual(implants);
    });
  });

  describe('getTabReferences', () => {
    it('should return infection control tab reference map', () => {
      const refs = component['getTabReferences']();

      expect(refs).toBeDefined();
      expect(refs.ByField).toBeDefined();
    });
  });

  describe('getReactiveForm', () => {
    it('should return empty form group', () => {
      const form = component['getReactiveForm']();

      expect(form).toBeInstanceOf(UntypedFormGroup);
    });
  });

  describe('initDocumentList', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.patientOID = 123;
      component.encounterOID = 456;
      component.episodeOID = 789;
    });

    it('should map an inquiry function code to its entry counterpart', () => {
      component.functionCode = 'II' as MidasFunctions;

      component['initDocumentList']();

      // The document list is keyed by the ENTRY code; keeping 'II' would show a different
      // function's documents.
      expect(mockAuthService.cmFunctions.getEditFromView).toHaveBeenCalledWith('II');
      expect(component.functionCodeDocumentList).toBe('IE');
    });

    it('should keep an entry function code as-is', () => {
      component.functionCode = 'IE' as MidasFunctions;

      component['initDocumentList']();

      expect(mockAuthService.cmFunctions.getEditFromView).not.toHaveBeenCalled();
      expect(component.functionCodeDocumentList).toBe('IE');
    });

    it('should tolerate a missing function code', () => {
      component.functionCode = null;

      expect(() => component['initDocumentList']()).not.toThrow();
      expect(mockAuthService.cmFunctions.getEditFromView).not.toHaveBeenCalled();
    });

    it('should add the documentList array the side panel writes into', () => {
      component.functionCode = 'IE' as MidasFunctions;

      component['initDocumentList']();

      expect(component.theForm.get('documentList')).toBeInstanceOf(UntypedFormArray);
    });

    it('should keep an existing documentList array rather than replacing it', () => {
      component.functionCode = 'IE' as MidasFunctions;
      const existing = fb.array([fb.group({ OID: [1] })]);
      component.theForm.addControl('documentList', existing);

      component['initDocumentList']();

      // Replacing it would orphan the rows the panel already loaded.
      expect(component.theForm.get('documentList')).toBe(existing);
    });

    it('should build the document query from the pill context', () => {
      component.functionCode = 'IE' as MidasFunctions;

      component['initDocumentList']();

      expect(component.valueData.FunctionCode).toBe('IE');
      expect(component.valueData.PatientOID).toBe(123);
      expect(component.valueData.EncounterOID).toBe(456);
      expect(component.valueData.FocusOID).toBeNull();
    });

    it('should derive the storage key cm-app-document-list also builds', () => {
      component.functionCode = 'IE' as MidasFunctions;

      component['initDocumentList']();

      // The base class purges session storage by this prefix on pill close — the two keys must match.
      expect(component.storageKey).toBe('docList_123_456_789');
    });
  });

  describe('buildModuleInfo', () => {
    beforeEach(() => {
      component.functionCode = 'IE' as MidasFunctions;
      component.patientOID = 123;
      component.encounterOID = 456;
      component.episodeOID = 789;
    });

    it('should stamp the generate-documents context as strings', () => {
      component['buildModuleInfo']();

      expect(component.moduleInfo).toEqual({
        functionCode: 'IE',
        PatientOID: '123',
        EncounterOID: '456',
        EpisodeOID: '789',
        UserOID: 1,
        PageSize: 5,
      });
    });

    it('should leave UserOID undefined when no user is resolved', () => {
      mockAuthService.getUser.and.returnValue(null);

      component['buildModuleInfo']();

      expect(component.moduleInfo.UserOID).toBeUndefined();
    });
  });

  describe('getInitialActiveTabIndex', () => {
    it('should prefer a tab already flagged invalid over the last-viewed tab', () => {
      component.invalidTabAndFields = new Map([['Physician', new Set(['SurgDate'])]]);
      component.selectedTab = InfectionControlTabHeaders.General;

      expect(component['getInitialActiveTabIndex']()).toBe(1);
      // It also re-points selectedTab, so the heading tracking agrees with the mounted tab.
      expect(component.selectedTab).toBe(InfectionControlTabHeaders.Physician);
    });

    it('should return the last-viewed tab when nothing is invalid', () => {
      component.invalidTabAndFields = new Map();
      component.selectedTab = InfectionControlTabHeaders.Organisms;

      expect(component['getInitialActiveTabIndex']()).toBe(2);
    });

    it('should fall back to General for a fresh pill', () => {
      component.invalidTabAndFields = new Map();
      component.selectedTab = undefined;

      expect(component['getInitialActiveTabIndex']()).toBe(0);
    });

    it('should fall back to General for an unrecognised heading', () => {
      component.invalidTabAndFields = new Map();
      component.selectedTab = 'Some Retired Tab';

      expect(component['getInitialActiveTabIndex']()).toBe(0);
    });

    it('should tolerate a missing invalid-tab map', () => {
      component.invalidTabAndFields = undefined;
      component.selectedTab = InfectionControlTabHeaders.UserFields;

      expect(component['getInitialActiveTabIndex']()).toBe(5);
    });

    it('should pick the first invalid tab in declaration order, not insertion order', () => {
      component.invalidTabAndFields = new Map([
        ['UserFields', new Set(['UF1'])],
        ['General', new Set(['DateOfOnset'])],
      ]);

      // Same precedence processInvalidSave uses when it jumps to the first invalid tab.
      expect(component['getInitialActiveTabIndex']()).toBe(0);
    });
  });

  describe('addNewEntry grid bridge', () => {
    let newRow: Subject<{ length: number; pTableId: string }>;

    beforeEach(() => {
      newRow = new Subject<{ length: number; pTableId: string }>();
      mockCmCaseManagementService.getNewRow.and.returnValue(newRow);
      component.theForm = component.getDefaultForm();
      component['addNewEntry']();
    });

    it('should push a new row onto the owning tab array', () => {
      const agency = component.theForm.get('General').get('Agency') as UntypedFormArray;

      newRow.next({ length: 0, pTableId: 'Agency' });

      expect(agency.length).toBe(1);
      expect((agency.at(0) as UntypedFormGroup).get('isNew')?.value).toBeTrue();
    });

    it('should mark the form dirty when a row is added', () => {
      component.theForm.markAsPristine();

      newRow.next({ length: 0, pTableId: 'PredispTreatment' });

      expect(component.theForm.dirty).toBeTrue();
    });

    it('should ignore Organisms rows, which the child component owns', () => {
      const organisms = component.theForm.get('Organisms').get('Organisms') as UntypedFormArray;

      newRow.next({ length: 0, pTableId: 'Organisms' });

      // Both host and child listen to the same stream; a host push here would double-add the row.
      expect(organisms.length).toBe(0);
    });

    it('should ignore Antimicrobials rows', () => {
      const arr = component.theForm.get('Organisms').get('Antimicrobials') as UntypedFormArray;

      newRow.next({ length: 0, pTableId: 'Antimicrobials' });

      expect(arr.length).toBe(0);
    });

    it('should ignore Isolations rows', () => {
      const arr = component.theForm.get('Organisms').get('Isolations') as UntypedFormArray;

      newRow.next({ length: 0, pTableId: 'Isolations' });

      expect(arr.length).toBe(0);
    });

    it('should ignore Sensitivities rows', () => {
      component.theForm.markAsPristine();

      newRow.next({ length: 0, pTableId: 'Sensitivities' });

      expect(component.theForm.dirty).toBeFalse();
    });

    it('should ignore a grid that maps to no tab', () => {
      component.theForm.markAsPristine();

      newRow.next({ length: 0, pTableId: 'NotAGrid' });

      expect(component.theForm.dirty).toBeFalse();
    });

    it('should ignore a mapped grid that has no row builder', () => {
      component.theForm.markAsPristine();
      // Agency lives on the row-builders prototype, so the guard is exercised by swapping the whole
      // builder set out rather than by deleting one key off the instance.
      component.rowBuilders = {} as typeof component.rowBuilders;

      newRow.next({ length: 0, pTableId: 'Agency' });

      expect(component.theForm.dirty).toBeFalse();
    });

    it('should ignore an emission with no payload', () => {
      expect(() => newRow.next(null)).not.toThrow();
    });

    it('should seed FieldID from the emitted row count', () => {
      const agency = component.theForm.get('General').get('Agency') as UntypedFormArray;

      newRow.next({ length: 3, pTableId: 'Agency' });

      expect((agency.at(0) as UntypedFormGroup).get('FieldID')?.value).toBe(3);
    });
  });

  describe('addDeletedEntry grid bridge', () => {
    it('should mark the form dirty on a row delete', () => {
      const deleteRow = new Subject<unknown>();
      mockCmCaseManagementService.getDeleteRow.and.returnValue(deleteRow);
      component.theForm = component.getDefaultForm();
      component['addDeletedEntry']();
      component.theForm.markAsPristine();

      deleteRow.next({ pTableId: 'Agency', index: 0 });

      expect(component.theForm.dirty).toBeTrue();
    });
  });

  describe('importMicrobiologyResult', () => {
    let organisms: UntypedFormArray;
    let diagnostics: UntypedFormArray;

    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      organisms = component.theForm.get('Organisms').get('Organisms') as UntypedFormArray;
      diagnostics = component.theForm.get('PriorConditions').get('Diagnostics') as UntypedFormArray;
    });

    it('should add one Organisms row per organism on the result', () => {
      component.importMicrobiologyResult({
        OID: 55,
        Result: {
          Organisms: [{ Organism: { OID: 1, Name: 'MRSA' } }, { Organism: { OID: 2, Name: 'VRE' } }],
        },
      } as any);

      expect(organisms.length).toBe(2);
      expect((organisms.at(0) as UntypedFormGroup).get('Results')?.value.OID).toBe(55);
    });

    it('should carry the organism Lab Antimicrobial/Sensitivity rows across (InfectionCtrl.vb:3457-3468)', () => {
      component.importMicrobiologyResult({
        OID: 55,
        Result: {
          Organisms: [
            {
              Organism: { OID: 1, Name: 'MRSA' },
              Susceptibilities: [
                { LabAntimicrobial: { OID: 7, Name: 'Vancomycin' }, Resistance: { OID: 2, Name: 'Resistant' } },
              ],
            },
          ],
        },
      } as any);

      const sensitivities = (organisms.at(0) as UntypedFormGroup).get('Sensitivities') as UntypedFormArray;
      expect(sensitivities.length).toBe(1);
      expect(sensitivities.at(0).get('LabAntimicrobial')?.value).toEqual({ OID: 7, Name: 'Vancomycin' });
      expect(sensitivities.at(0).get('Sensitivity')?.value).toEqual({ OID: 2, Name: 'Resistant' });
    });

    it('should skip organisms with no OID', () => {
      component.importMicrobiologyResult({
        OID: 55,
        Result: { Organisms: [{ Organism: { OID: 0, Name: '' } }, { Organism: null }] },
      } as any);

      expect(organisms.length).toBe(0);
    });

    it('should replace rows previously linked to the same result', () => {
      component.importMicrobiologyResult({
        OID: 55,
        Result: { Organisms: [{ Organism: { OID: 1, Name: 'MRSA' } }] },
      } as any);

      component.importMicrobiologyResult({
        OID: 55,
        Result: { Organisms: [{ Organism: { OID: 2, Name: 'VRE' } }] },
      } as any);

      // Re-importing must not accumulate: the earlier rows for this OID are dropped first.
      expect(organisms.length).toBe(1);
      expect((organisms.at(0) as UntypedFormGroup).get('Organism')?.value.OID).toBe(2);
    });

    it('should leave rows linked to a different result untouched', () => {
      component.importMicrobiologyResult({
        OID: 55,
        Result: { Organisms: [{ Organism: { OID: 1, Name: 'MRSA' } }] },
      } as any);

      component.importMicrobiologyResult({
        OID: 66,
        Result: { Organisms: [{ Organism: { OID: 2, Name: 'VRE' } }] },
      } as any);

      expect(organisms.length).toBe(2);
    });

    it('should add the diagnostic test from the result', () => {
      component.importMicrobiologyResult({
        OID: 55,
        Result: { DiagnosticTest: { OID: 9, Name: 'Culture' } },
      } as any);

      expect(diagnostics.length).toBe(1);
      expect(component.multiSelectData.Diagnostics.length).toBe(1);
    });

    it('should not add a diagnostic test that is already present', () => {
      const result = { OID: 55, Result: { DiagnosticTest: { OID: 9, Name: 'Culture' } } } as any;

      component.importMicrobiologyResult(result);
      component.importMicrobiologyResult(result);

      expect(diagnostics.length).toBe(1);
    });

    it('should skip a result with no diagnostic test OID', () => {
      component.importMicrobiologyResult({ OID: 55, Result: { DiagnosticTest: { OID: 0 } } } as any);

      expect(diagnostics.length).toBe(0);
    });

    it('should fill an empty culture source', () => {
      component.importMicrobiologyResult({
        OID: 55,
        Result: { CultureSource: { OID: 4, Name: 'Blood' } },
      } as any);

      expect(component.theForm.get('General').get('CultSource')?.value.OID).toBe(4);
    });

    it('should not overwrite a culture source the user already chose', () => {
      component.theForm.get('General').get('CultSource').setValue({ OID: 1, Name: 'Urine' });

      component.importMicrobiologyResult({
        OID: 55,
        Result: { CultureSource: { OID: 4, Name: 'Blood' } },
      } as any);

      // CF-018: import fills blanks only; it never replaces entered data.
      expect(component.theForm.get('General').get('CultSource')?.value.OID).toBe(1);
    });

    it('should fill an empty culture site', () => {
      component.importMicrobiologyResult({ OID: 55, Result: { CultureSite: 'Left arm' } } as any);

      expect(component.theForm.get('General').get('CultureSite')?.value).toBe('Left arm');
    });

    it('should not overwrite an entered culture site', () => {
      component.theForm.get('General').get('CultureSite').setValue('Right arm');

      component.importMicrobiologyResult({ OID: 55, Result: { CultureSite: 'Left arm' } } as any);

      expect(component.theForm.get('General').get('CultureSite')?.value).toBe('Right arm');
    });

    it('should fill an empty onset date from the collect date', () => {
      component.importMicrobiologyResult({ OID: 55, Result: { CollectDate: '01/02/2026' } } as any);

      expect(component.theForm.get('DateOfOnset')?.value).toBe('01/02/2026');
    });

    it('should not overwrite an entered onset date', () => {
      component.theForm.get('DateOfOnset').setValue('01/01/2026');

      component.importMicrobiologyResult({ OID: 55, Result: { CollectDate: '01/02/2026' } } as any);

      expect(component.theForm.get('DateOfOnset')?.value).toBe('01/01/2026');
    });

    it('should mark the form dirty', () => {
      component.theForm.markAsPristine();

      component.importMicrobiologyResult({ OID: 55, Result: {} } as any);

      expect(component.theForm.dirty).toBeTrue();
    });

    it('should tolerate a result with no payload at all', () => {
      expect(() => component.importMicrobiologyResult(null as any)).not.toThrow();
      expect(organisms.length).toBe(0);
    });
  });

  describe('hasUnsavedChanges', () => {
    /** Stands in for the deferred UserFieldsComponent (ModuleComponent's @ViewChild `child`). */
    const setUserFields = (opts: { dirty?: boolean; touched?: boolean; isLoading?: boolean }) => {
      const userFieldsForm = component['fb'].group({ UF1: [''] });
      if (opts.dirty) {
        userFieldsForm.markAsDirty();
      }
      if (opts.touched) {
        userFieldsForm.markAllAsTouched();
      }
      component.child = {
        theForm: userFieldsForm,
        isLoading: !!opts.isLoading,
        userFieldsData: () => component.extScreenData,
      } as any;
    };

    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.child = undefined;
    });

    it('should be false for a pristine form and no User Fields child', () => {
      expect(component.hasUnsavedChanges()).toBeFalse();
    });

    it('should be true when theForm is dirty', () => {
      component.theForm.markAsDirty();

      expect(component.hasUnsavedChanges()).toBeTrue();
    });

    it('should be true when only the User Fields form is dirty', () => {
      setUserFields({ dirty: true, touched: true });

      expect(component.theForm.dirty).toBeFalse();
      expect(component.hasUnsavedChanges()).toBeTrue();
    });

    it('should ignore a User Fields form that is dirty but untouched', () => {
      // The user-fields form is marked dirty programmatically as it renders; only real interaction
      // touches it (same conditions as OpenitemsService.handleDirtyStatus).
      setUserFields({ dirty: true, touched: false });

      expect(component.hasUnsavedChanges()).toBeFalse();
    });

    it('should ignore the User Fields form while it is still loading', () => {
      setUserFields({ dirty: true, touched: true, isLoading: true });

      expect(component.hasUnsavedChanges()).toBeFalse();
    });

    it('should still report theForm dirty while User Fields is loading', () => {
      setUserFields({ dirty: true, touched: true, isLoading: true });
      component.theForm.markAsDirty();

      expect(component.hasUnsavedChanges()).toBeTrue();
    });

    it('should tolerate a missing theForm', () => {
      component.theForm = null;

      expect(() => component.hasUnsavedChanges()).not.toThrow();
      expect(component.hasUnsavedChanges()).toBeFalse();
    });

    it('should feed the pill snapshot so a user-field-only edit survives as unsaved', () => {
      setUserFields({ dirty: true, touched: true });
      component.theData = component.theData ?? ({} as any);

      expect(component['getDataToStore']().isDirty).toBeTrue();
    });
  });

  /** Microbiology's "Create Infection Episode" traverse — legacy `FormDataLoad`'s
   *  `TraverseObject Is Traverse.MICEtoIE` branch (InfectionCtrl.vb:3226-3249 -> ImportFromTraverse). */
  describe('applyMicrobiologyPrefill', () => {
    const prefill = () => component['applyMicrobiologyPrefill']();

    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = { OID: 0 } as any;
      component['microResultFromNav'] = {
        OID: 100,
        DiagnosticTest: { OID: 9, Name: 'Culture' },
        Organisms: [{ Organism: { OID: 1, Name: 'MRSA' } }],
      } as any;
    });

    it('should do nothing when the episode was not opened from Microbiology', () => {
      component['microResultFromNav'] = null;

      prefill();

      expect(component.theData.Results).toBeUndefined();
      expect(component['resultsRevision']()).toBe(0);
    });

    it('should do nothing when the carried result has no OID', () => {
      component['microResultFromNav'] = { OID: 0 } as any;

      prefill();

      expect(component.theData.Results).toBeUndefined();
    });

    it('should add the source result to Results when the loaded list does not carry it', () => {
      prefill();

      expect(component.theData.Results.length).toBe(1);
      expect(component.theData.Results[0].OID).toBe(100);
    });

    it('should reuse the loaded association rather than duplicating it', () => {
      const existing = { OID: 100, Result: { OID: 100 } } as any;
      component.theData.Results = [existing];

      prefill();

      expect(component.theData.Results.length).toBe(1);
      expect(component.theData.Results[0]).toBe(existing);
    });

    it('should attach and stamp the import fields (InfectionCtrl.vb:4609-4614)', () => {
      prefill();

      const result = component.theData.Results[0];
      expect(result.Attached).toBeTrue();
      expect(result.LastImportDate).toBeTruthy();
      expect(result.LastImportTime).toBeTruthy();
      expect(result.LastImportUser?.OID).toBe(1);
    });

    it('should run the same import mapping as the Import button', () => {
      prefill();

      const organisms = component.theForm.get('Organisms').get('Organisms') as UntypedFormArray;
      const diagnostics = component.theForm.get('PriorConditions').get('Diagnostics') as UntypedFormArray;
      expect(organisms.length).toBe(1);
      expect(diagnostics.length).toBe(1);
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should bump resultsRevision so the Microbiology Results tab rebuilds its rows', () => {
      // Everything above mutates theData.Results IN PLACE, so [theModel] cannot notify the tab and the
      // Attach checkbox / attached-first sort would still show the pre-prefill state.
      prefill();

      expect(component['resultsRevision']()).toBe(1);
    });
  });

  describe('unattachMicrobiologyResult', () => {
    let organisms: UntypedFormArray;

    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      organisms = component.theForm.get('Organisms').get('Organisms') as UntypedFormArray;
      component.importMicrobiologyResult({
        OID: 55,
        Result: { Organisms: [{ Organism: { OID: 1, Name: 'MRSA' } }] },
      } as any);
    });

    it('should remove the rows linked to the result', () => {
      component.unattachMicrobiologyResult({ OID: 55 } as any);

      expect(organisms.length).toBe(0);
    });

    it('should keep rows linked to other results', () => {
      component.unattachMicrobiologyResult({ OID: 99 } as any);

      expect(organisms.length).toBe(1);
    });

    it('should do nothing for a result with no OID', () => {
      component.unattachMicrobiologyResult({ OID: 0 } as any);

      // The guard matters: OID 0 would otherwise match every hand-entered row, whose Results
      // default is the empty dictionary entry.
      expect(organisms.length).toBe(1);
    });

    it('should tolerate a missing result object', () => {
      expect(() => component.unattachMicrobiologyResult(null as any)).not.toThrow();
      expect(organisms.length).toBe(1);
    });

    it('should mark the form dirty', () => {
      component.theForm.markAsPristine();

      component.unattachMicrobiologyResult({ OID: 55 } as any);

      expect(component.theForm.dirty).toBeTrue();
    });
  });

  describe('rewriteURL', () => {
    let mockSegments: { path: string }[];
    let mockUrlTree: any;

    beforeEach(() => {
      component.functionCode = 'IE' as MidasFunctions;
      component.patientOID = 123;
      component.encounterOID = 456;
      component.episodeOID = 999;
      component.footerItemIndex = 2;

      // Route shape: /infection-control/infection/:FunctionCode/:PatientOID/:EncounterOID/:EpisodeOID
      // (initializePageTracking) — EpisodeOID is the LAST segment, still 0 from the pre-save route.
      mockSegments = [
        { path: 'infection-control' },
        { path: 'infection' },
        { path: 'IE' },
        { path: '123' },
        { path: '456' },
        { path: '0' },
      ];
      mockUrlTree = { root: { children: { primary: { segments: mockSegments } } } };
      mockRouter.parseUrl.and.returnValue(mockUrlTree);
      mockRouter.serializeUrl.and.returnValue('/infection-control/infection/IE/123/456/999');
      Object.defineProperty(mockRouter, 'url', {
        value: '/infection-control/infection/IE/123/456/0',
        configurable: true,
      });
      (mockOpenItemsService as any).cmItemList = { OpenItems: [{}, {}, { route: '', componentKey: '' }] };
      spyOn(component, 'updateMyFooter');
      spyOn(component['location'], 'go');
    });

    it('should replace the last URL segment with the real episode OID', () => {
      component['rewriteURL']();

      expect(mockSegments[mockSegments.length - 1].path).toBe('999');
    });

    it('should re-key the pill route and componentKey to the real OID', () => {
      component['rewriteURL']();

      const rewrittenItem = (mockOpenItemsService as any).cmItemList.OpenItems[2];
      expect(rewrittenItem.componentKey).toBe('IE|123|456|999');
      expect(rewrittenItem.route).toBe('/infection-control/infection/IE/123/456/999');
    });

    it('should update the footer with the re-keyed componentKey', () => {
      component['rewriteURL']();

      expect(component.updateMyFooter).toHaveBeenCalledWith({ componentKey: 'IE|123|456|999' });
    });

    it('should push the rewritten URL onto the browser location without a full navigation', () => {
      component['rewriteURL']();

      expect(component['location'].go).toHaveBeenCalledWith('/infection-control/infection/IE/123/456/999');
    });

    it('should do nothing when the current URL tree has no segments', () => {
      mockRouter.parseUrl.and.returnValue({ root: { children: { primary: null } } } as any);

      expect(() => component['rewriteURL']()).not.toThrow();
      expect(component.updateMyFooter).not.toHaveBeenCalled();
      expect(component['location'].go).not.toHaveBeenCalled();
    });
  });

  describe('refreshCurrentResult', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theData = { ...mockInfectionData, LockID: 100 };
      component.functionCode = 'IE' as MidasFunctions;
      component.encounterOID = 456;
      component.episodeOID = 789;
      spyOn(component, 'assignFields');
    });

    it('should do nothing without an episode OID', () => {
      component.episodeOID = 0;

      component['refreshCurrentResult']();

      expect(mockSpinner.show).not.toHaveBeenCalled();
      expect(mockInfectionService.getInfectionControl).not.toHaveBeenCalled();
    });

    it('should re-fetch in ENTRY mode (not inquiry) so the server retains/re-acquires the lock', () => {
      component['refreshCurrentResult']();

      expect(mockInfectionService.getInfectionControl).toHaveBeenCalledWith(456, 789, 'IE');
    });

    it('should trust a non-zero LockID the server returns, ignoring the previously-held value', () => {
      mockInfectionService.getInfectionControl.and.returnValue(
        of({ Data: { ...mockInfectionData, LockID: 42, SurgeryOID: 0 }, ExtScreenData: null })
      );

      component['refreshCurrentResult']();

      expect(component.theData.LockID).toBe(42);
    });

    it('should fall back to the previously-held lock only when the server returns zero', () => {
      mockInfectionService.getInfectionControl.and.returnValue(
        of({ Data: { ...mockInfectionData, LockID: 0, SurgeryOID: 0 }, ExtScreenData: null })
      );

      component['refreshCurrentResult']();

      // Server returned 0 for this entry-mode re-fetch — fall back to the lock we already held so
      // cleanupPage() still has a valid LockID to release on exit.
      expect(component.theData.LockID).toBe(100);
    });

    it('should leave LockID at zero when neither the server nor the prior state has one', () => {
      component.theData = { ...mockInfectionData, LockID: 0 };
      mockInfectionService.getInfectionControl.and.returnValue(
        of({ Data: { ...mockInfectionData, LockID: 0, SurgeryOID: 0 }, ExtScreenData: null })
      );

      component['refreshCurrentResult']();

      expect(component.theData.LockID).toBe(0);
    });

    it('should reload the procedure lookup when a surgery is linked', () => {
      mockInfectionService.getInfectionControl.and.returnValue(
        of({ Data: { ...mockInfectionData, SurgeryOID: 77, SurgeryLockID: 5 }, ExtScreenData: null })
      );
      mockInfectionService.buildProcedureLookup.and.returnValue(of(true));

      component['refreshCurrentResult']();

      expect(component.surgeryOID).toBe(77);
      expect(component.surgeryLockID).toBe(5);
      expect(mockInfectionService.buildProcedureLookup).toHaveBeenCalledWith(456, 77);
      expect(component.hasProcs).toBeTrue();
      expect(component.assignFields).toHaveBeenCalledWith(true);
    });

    it('should still resolve the procedure lookup when no surgery is linked', () => {
      // Legacy calls SurgBuildProcedureDictLU unconditionally, passing SurgeryOID even when it's 0
      // (InfectionCtrl.vb:3129) — bHasProcs reflects the encounter's own recorded procedures, not
      // whether a surgery is linked, so this must not be gated on surgeryOID.
      mockInfectionService.getInfectionControl.and.returnValue(
        of({ Data: { ...mockInfectionData, SurgeryOID: 0 }, ExtScreenData: null })
      );
      mockInfectionService.buildProcedureLookup.and.returnValue(of(false));

      component['refreshCurrentResult']();

      expect(mockInfectionService.buildProcedureLookup).toHaveBeenCalledWith(456, 0);
      expect(component.assignFields).toHaveBeenCalledWith(true);
    });

    it('should adopt refreshed extended-screen data only when it has a root field', () => {
      mockInfectionService.getInfectionControl.and.returnValue(
        of({ Data: { ...mockInfectionData, SurgeryOID: 0 }, ExtScreenData: { RootField: { FieldID: '1' } } } as any)
      );

      component['refreshCurrentResult']();

      expect(component.extScreenData.RootField).toEqual({ FieldID: '1' } as any);
    });

    it('should keep the existing extended-screen data when the response has no root field', () => {
      component.extScreenData = { RootField: { FieldID: '9' } } as any;
      mockInfectionService.getInfectionControl.and.returnValue(
        of({ Data: { ...mockInfectionData, SurgeryOID: 0 }, ExtScreenData: {} } as any)
      );

      component['refreshCurrentResult']();

      expect(component.extScreenData.RootField).toEqual({ FieldID: '9' } as any);
    });

    it('should hide the spinner and stop on an empty response', () => {
      mockInfectionService.getInfectionControl.and.returnValue(of(null));

      component['refreshCurrentResult']();

      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(component.assignFields).not.toHaveBeenCalled();
    });

    it('should default missing data to an empty object', () => {
      mockInfectionService.getInfectionControl.and.returnValue(of({ Data: null, ExtScreenData: null }));

      component['refreshCurrentResult']();

      expect(component.theData.SurgeryOID).toBeUndefined();
      expect(component.surgeryOID).toBe(0);
      expect(component.surgeryLockID).toBe(0);
    });

    it('should surface a reload failure', () => {
      mockInfectionService.getInfectionControl.and.returnValue(throwError(() => new Error('boom')));

      component['refreshCurrentResult']();

      expect(mockSpinner.hide).toHaveBeenCalled();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to reload the form');
    });
  });

  describe('syncUserFieldsData', () => {
    it('should pull the latest user-field data off the child', () => {
      const userFieldsData = { RootField: { FieldID: 3 } };
      component.child = { userFieldsData: () => userFieldsData } as any;

      component['syncUserFieldsData']();

      expect(component.extScreenData).toBe(userFieldsData as any);
    });

    it('should leave extScreenData alone when the User Fields tab never rendered', () => {
      component.child = undefined;
      component.extScreenData = { RootField: { FieldID: 1 } } as any;

      component['syncUserFieldsData']();

      expect(component.extScreenData.RootField).toEqual({ FieldID: 1 } as any);
    });
  });

  describe('stripGridControls', () => {
    it('should remove the grid-only controls from every row', () => {
      const rows: Record<string, unknown>[] = [
        { FieldID: 0, isNew: true, Name: 'A' },
        { FieldID: 1, isNew: false, Name: 'B' },
      ];

      component['stripGridControls'](rows);

      // FieldID/isNew are absent from the row DTOs; leaving them in makes the server reject the save.
      expect(rows[0]).toEqual({ Name: 'A' });
      expect(rows[1]).toEqual({ Name: 'B' });
    });

    it('should tolerate a missing array', () => {
      expect(() => component['stripGridControls'](null)).not.toThrow();
    });

    it('should tolerate an empty array', () => {
      expect(() => component['stripGridControls']([])).not.toThrow();
    });

    it('should strip sensitivity rows nested under an organism', () => {
      component.theData = {
        ...mockInfectionData,
        Organisms: [{ Sensitivities: [{ FieldID: 0, isNew: true, Sensitivity: { OID: 1 } }] }],
      } as any;

      component['cleanUpForm']();

      expect(component.theData.Organisms[0].Sensitivities[0]).toEqual({ Sensitivity: { OID: 1 } } as any);
    });
  });

  describe('validateForm', () => {
    it('should remember the requested document and run a save', () => {
      const saveSpy = spyOn(component, 'saveForm').and.resolveTo();

      component.validateForm('DischargeSummary');

      expect(component.documentGenerateSelected).toBe('DischargeSummary');
      expect(saveSpy).toHaveBeenCalledWith();
    });
  });

  describe('registerForSidebarDocument', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.theForm.addControl('documentList', fb.array([]));
      component.patientOID = 123;
      component.encounterOID = 456;
      component.episodeOID = 789;
    });

    it('should publish the panel context when the panel is open', () => {
      const sidebar = component['sidebarCommentService'];
      const detailsSpy = spyOn(sidebar, 'setDocumentDetails');
      sidebar.setDocumentSidebarStatus(true);

      component.registerForSidebarDocument();

      expect(component.documentSidebarEnabled).toBeTrue();
      expect(detailsSpy).toHaveBeenCalled();
      expect(detailsSpy.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({ patientOID: 123, encounterOID: 456, episodeOID: 789, formOID: null, id: 'sidebarDocument' })
      );
    });

    it('should publish nothing while the panel is closed', () => {
      const sidebar = component['sidebarCommentService'];
      sidebar.setDocumentSidebarStatus(false);
      const detailsSpy = spyOn(sidebar, 'setDocumentDetails');

      component.registerForSidebarDocument();

      expect(component.documentSidebarEnabled).toBeFalse();
      expect(detailsSpy).not.toHaveBeenCalled();
    });

    it('should keep tracking status changes after registration', () => {
      const sidebar = component['sidebarCommentService'];
      sidebar.setDocumentSidebarStatus(false);

      component.registerForSidebarDocument();
      sidebar.setDocumentSidebarStatus(true);

      // The subscription lives for the pill's lifetime, so a later open still reaches the panel.
      expect(component.documentSidebarEnabled).toBeTrue();
    });
  });

  describe('selectedTabWithInfo', () => {
    it('should forward the emitted heading to the base tab tracking', () => {
      const tabSpy = spyOn(component, 'onTabSelect');

      component.selectedTabWithInfo({ detail: { name: InfectionControlTabHeaders.Physician } } as CustomEvent<{ name: string }>);

      expect(tabSpy).toHaveBeenCalledWith({ heading: InfectionControlTabHeaders.Physician });
    });

    it('should render the user fields only for the User Fields tab', () => {
      const ufSpy = spyOn(component, 'loadUFOnSelect');

      component.selectedTabWithInfo({ detail: { name: InfectionControlTabHeaders.UserFields } } as CustomEvent<{ name: string }>);

      expect(ufSpy).toHaveBeenCalledWith(true);
    });

    it('should not render the user fields for another tab', () => {
      const ufSpy = spyOn(component, 'loadUFOnSelect');

      component.selectedTabWithInfo({ detail: { name: InfectionControlTabHeaders.General } } as CustomEvent<{ name: string }>);

      expect(ufSpy).toHaveBeenCalledWith(false);
    });

    it('should ignore an event with no heading', () => {
      const tabSpy = spyOn(component, 'onTabSelect');

      component.selectedTabWithInfo({ detail: {} } as CustomEvent<{ name?: string }>);

      expect(tabSpy).not.toHaveBeenCalled();
    });

    it('should ignore a missing event', () => {
      const tabSpy = spyOn(component, 'onTabSelect');

      expect(() => component.selectedTabWithInfo(undefined)).not.toThrow();
      expect(tabSpy).not.toHaveBeenCalled();
    });

    it('should close the open side panels when the user moves to another tab', () => {
      const commentSpy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      const docSpy = spyOn(component['sidebarCommentService'], 'setDocumentSidebarStatus');
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = true;

      component.selectedTabWithInfo({
        detail: { name: InfectionControlTabHeaders.Physician, index: InfectionControlTabs.Physician },
      } as CustomEvent<{ name: string; index: number }>);

      expect(commentSpy).toHaveBeenCalledWith(false);
      expect(docSpy).toHaveBeenCalledWith(false);
    });

    it('should keep the comments panel open when sympl-tabs re-emits the tab that is already selected', () => {
      // Restored pill with a validation error: assignFields() re-clicks the errored tab once user fields
      // load, which used to shut the comments panel the pill was left open on.
      const commentSpy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      component.sidebarEnabled = true;
      const general = {
        detail: { name: InfectionControlTabHeaders.General, index: InfectionControlTabs.General },
      } as CustomEvent<{ name: string; index: number }>;

      component.selectedTabWithInfo(general);
      component.selectedTabWithInfo(general);

      expect(commentSpy).not.toHaveBeenCalledWith(false);
    });

    it('should still close the panel for a programmatic move whose index was set ahead of the emit', () => {
      // navigateToUserFieldsTab() moves initialActiveTabIndex before sympl-tabs emits.
      const commentSpy = spyOn(component['sidebarCommentService'], 'setCommentSidebarStatus');
      spyOn(component, 'loadUFOnSelect'); // the UF render path is not under test here
      component.sidebarEnabled = true;
      component.initialActiveTabIndex.set(InfectionControlTabs.UserFields);

      component.selectedTabWithInfo({
        detail: { name: InfectionControlTabHeaders.UserFields, index: InfectionControlTabs.UserFields },
      } as CustomEvent<{ name: string; index: number }>);

      expect(commentSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('rebuildSurgeryProcedureArrays', () => {
    let procedures: UntypedFormArray;
    let encounterProcedures: UntypedFormArray;

    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      procedures = component.theForm.get('Physician').get('Procedures') as UntypedFormArray;
      encounterProcedures = component.theForm.get('Physician').get('EncounterProcedures') as UntypedFormArray;
    });

    it('should rebuild both grids from the linked surgery', () => {
      component['rebuildSurgeryProcedureArrays']({
        Procedures: [{ Procedure: { OID: 1, Name: 'P1' } }, { Procedure: { OID: 2, Name: 'P2' } }],
        EncounterProcedures: [{ Procedure: { OID: 3, Name: 'P3' } }],
      } as Surgery);

      expect(procedures.length).toBe(2);
      expect(encounterProcedures.length).toBe(1);
    });

    it('should clear rows from a previously linked surgery', () => {
      procedures.push(fb.group({ Procedure: [{ OID: 9 }] }));
      encounterProcedures.push(fb.group({ Procedure: [{ OID: 9 }] }));

      component['rebuildSurgeryProcedureArrays']({ Procedures: [], EncounterProcedures: [] } as Surgery);

      expect(procedures.length).toBe(0);
      expect(encounterProcedures.length).toBe(0);
    });

    it('should tolerate a surgery with no procedure collections', () => {
      procedures.push(fb.group({ Procedure: [{ OID: 9 }] }));

      component['rebuildSurgeryProcedureArrays']({} as Surgery);

      expect(procedures.length).toBe(0);
      expect(encounterProcedures.length).toBe(0);
    });

    it('should stamp the row index as FieldID', () => {
      component['rebuildSurgeryProcedureArrays']({
        Procedures: [{ Procedure: { OID: 1 } }, { Procedure: { OID: 2 } }],
      } as Surgery);

      expect((procedures.at(1) as UntypedFormGroup).get('FieldID')?.value).toBe(1);
    });
  });

  describe('hasVisibleMandatoryUserFields', () => {
    it('should delegate to the mandatory-field checker when both data and child exist', () => {
      const userFieldsData = { RootField: { FieldID: 1 } };
      component.extScreenData = userFieldsData as any;
      component.child = { userFieldsData: () => userFieldsData } as any;
      component.theForm = component.getDefaultForm();
      // hasVisibleMandatoryUserFields() only delegates to the checker once the locally-corrected
      // flags already found something unmet — see its JSDoc for why (MandatoryFieldChecker's own
      // static walk isn't rule-condition-aware).
      component.hasMandatoryUserFields = true;
      const checkerSpy = spyOn(MandatoryFieldChecker, 'hasVisibleMandatoryFields').and.returnValue(true);

      expect(component['hasVisibleMandatoryUserFields']()).toBeTrue();
      expect(checkerSpy).toHaveBeenCalledWith(userFieldsData as any, component.theForm);
    });

    it('should return false when the User Fields tab never rendered', () => {
      component.extScreenData = { RootField: {} } as any;
      component.child = undefined;

      expect(component['hasVisibleMandatoryUserFields']()).toBeFalse();
    });

    it('should return false when there is no extended-screen data', () => {
      component.extScreenData = null;
      component.child = { userFieldsData: () => ({}) } as any;

      expect(component['hasVisibleMandatoryUserFields']()).toBeFalse();
    });

    it('should pass the checker verdict through when nothing is outstanding', () => {
      component.extScreenData = { RootField: {} } as any;
      component.child = { userFieldsData: () => ({}) } as any;
      spyOn(MandatoryFieldChecker, 'hasVisibleMandatoryFields').and.returnValue(false);

      expect(component['hasVisibleMandatoryUserFields']()).toBeFalse();
    });
  });

  describe('hasMandatoryField', () => {
    it('should return false for a missing field list', () => {
      expect(component['hasMandatoryField'](null)).toBeFalse();
    });

    it('should return false for a non-array field list', () => {
      expect(component['hasMandatoryField']({} as any)).toBeFalse();
    });

    it('should return false for an empty field list', () => {
      expect(component['hasMandatoryField']([])).toBeFalse();
    });

    it('should ignore optional fields with no value', () => {
      component.extScreenData = { Data: [] } as any;

      expect(component['hasMandatoryField']([{ FieldID: 1, Mandatory: false }])).toBeFalse();
    });

    it('should flag a mandatory field with no stored data at all', () => {
      component.extScreenData = { Data: [] } as any;

      expect(component['hasMandatoryField']([{ FieldID: 1, Mandatory: true }])).toBeTrue();
    });

    it('should flag a mandatory field whose value is empty', () => {
      component.extScreenData = { Data: [{ FieldID: 1, DisplayValue: '', LogicalValue: '' }] } as any;

      expect(component['hasMandatoryField']([{ FieldID: 1, Mandatory: true }])).toBeTrue();
    });

    it('should flag a mandatory field whose value is the zero string', () => {
      component.extScreenData = { Data: [{ FieldID: 1, DisplayValue: '0' }] } as any;

      expect(component['hasMandatoryField']([{ FieldID: 1, Mandatory: true }])).toBeTrue();
    });

    it('should flag a mandatory dictionary field left on OID 0', () => {
      component.extScreenData = { Data: [{ FieldID: 1, DisplayValue: { OID: 0 } }] } as any;

      expect(component['hasMandatoryField']([{ FieldID: 1, Mandatory: true }])).toBeTrue();
    });

    it('should accept a mandatory field that has a value', () => {
      component.extScreenData = { Data: [{ FieldID: 1, DisplayValue: 'Yes' }] } as any;

      expect(component['hasMandatoryField']([{ FieldID: 1, Mandatory: true }])).toBeFalse();
    });

    it('should fall back to LogicalValue when DisplayValue is blank', () => {
      component.extScreenData = { Data: [{ FieldID: 1, DisplayValue: '', LogicalValue: '7' }] } as any;

      expect(component['hasMandatoryField']([{ FieldID: 1, Mandatory: true }])).toBeFalse();
    });

    it('should flag a mandatory grid that declares no child fields', () => {
      component.extScreenData = { Data: [] } as any;

      expect(component['hasMandatoryField']([{ FieldID: 1, Mandatory: true, Type: 'Grid', Fields: [] }])).toBeTrue();
    });

    it('should flag a mandatory grid whose child fields have no rows', () => {
      component.extScreenData = { Data: [{ FieldID: 99, DisplayValue: 'x' }] } as any;

      expect(
        component['hasMandatoryField']([
          { FieldID: 1, Mandatory: true, Type: 'Grid', Fields: [{ FieldID: 2 }] },
        ])
      ).toBeTrue();
    });

    it('should flag a mandatory grid whose rows are all empty', () => {
      component.extScreenData = { Data: [{ FieldID: 2, DisplayValue: '', LogicalValue: '' }] } as any;

      expect(
        component['hasMandatoryField']([
          { FieldID: 1, Mandatory: true, Type: 'Grid', Fields: [{ FieldID: 2 }] },
        ])
      ).toBeTrue();
    });

    it('should flag a mandatory grid whose only row holds a zero-OID dictionary value', () => {
      component.extScreenData = { Data: [{ FieldID: 2, DisplayValue: { OID: 0 } }] } as any;

      expect(
        component['hasMandatoryField']([
          { FieldID: 1, Mandatory: true, Type: 'Grid', Fields: [{ FieldID: 2 }] },
        ])
      ).toBeTrue();
    });

    it('should accept a mandatory grid whose rows carry data', () => {
      component.extScreenData = { Data: [{ FieldID: 2, DisplayValue: 'row value' }] } as any;

      expect(
        component['hasMandatoryField']([
          { FieldID: 1, Mandatory: true, Type: 'Grid', Fields: [{ FieldID: 2 }] },
        ])
      ).toBeFalse();
    });

    it('should recurse into a populated grid and flag an unmet mandatory child', () => {
      component.extScreenData = {
        Data: [
          { FieldID: 2, DisplayValue: 'row value' },
          { FieldID: 3, DisplayValue: '' },
        ],
      } as any;

      expect(
        component['hasMandatoryField']([
          {
            FieldID: 1,
            Mandatory: true,
            Type: 'Grid',
            Fields: [{ FieldID: 2 }, { FieldID: 3, Mandatory: true }],
          },
        ])
      ).toBeTrue();
    });

    it('should recurse into nested non-mandatory containers', () => {
      component.extScreenData = { Data: [] } as any;

      expect(
        component['hasMandatoryField']([
          { FieldID: 1, Mandatory: false, Fields: [{ FieldID: 2, Mandatory: true }] },
        ])
      ).toBeTrue();
    });

    it('should return false when nested containers hold nothing outstanding', () => {
      component.extScreenData = { Data: [{ FieldID: 2, DisplayValue: 'set' }] } as any;

      expect(
        component['hasMandatoryField']([
          { FieldID: 1, Mandatory: false, Fields: [{ FieldID: 2, Mandatory: true }] },
        ])
      ).toBeFalse();
    });

    it('should stop at the first unmet field in a long list', () => {
      component.extScreenData = { Data: [{ FieldID: 1, DisplayValue: 'set' }] } as any;

      expect(
        component['hasMandatoryField']([
          { FieldID: 1, Mandatory: true },
          { FieldID: 2, Mandatory: true },
        ])
      ).toBeTrue();
    });
  });

  describe('scoreGrid', () => {
    beforeEach(() => {
      component.theForm = component.getDefaultForm();
      component.patientStatusOID = 5;
    });

    it('should coalesce a null score to an empty string', () => {
      mockInfectionService.getNnis.and.returnValue(of(null));
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.get('SurgTime')?.setValue('2:00');
      physician.get('AnesRisk')?.setValue({ OID: 3 });
      physician.get('SurgClass')?.setValue({ OID: 2 });
      const procedures = physician.get('Procedures') as UntypedFormArray;
      procedures.push(fb.group({ Procedure: [{ OID: 10 }], NnisRiskFactor: ['stale'] }));

      component.calcNNIS();

      expect((procedures.at(0) as UntypedFormGroup).get('NnisRiskFactor')?.value).toBe('');
    });

    it('should score the encounter grid as ICD-9', () => {
      mockInfectionService.getNnis.and.returnValue(of('3'));
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.get('SurgTime')?.setValue('2:00');
      physician.get('AnesRisk')?.setValue({ OID: 3 });
      physician.get('SurgClass')?.setValue({ OID: 2 });
      const encounterProcs = physician.get('EncounterProcedures') as UntypedFormArray;
      encounterProcs.push(fb.group({ Procedure: [{ OID: 11 }], NhsnScore: [''] }));

      component.calcNNIS();

      expect(mockInfectionService.getNnis).toHaveBeenCalledWith('2:00', 11, 3, 2, 5, true);
      expect((encounterProcs.at(0) as UntypedFormGroup).get('NhsnScore')?.value).toBe('3');
    });

    it('should do nothing for empty grids', () => {
      component.calcNNIS();

      expect(mockInfectionService.getNnis).not.toHaveBeenCalled();
    });

    it('should blank the score when the anesthesia risk is missing', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.get('SurgTime')?.setValue('2:00');
      physician.get('SurgClass')?.setValue({ OID: 2 });
      const procedures = physician.get('Procedures') as UntypedFormArray;
      procedures.push(fb.group({ Procedure: [{ OID: 10 }], NnisRiskFactor: ['stale'] }));

      component.calcNNIS();

      expect((procedures.at(0) as UntypedFormGroup).get('NnisRiskFactor')?.value).toBe('');
      expect(mockInfectionService.getNnis).not.toHaveBeenCalled();
    });

    it('should blank the score when the surgical class is missing', () => {
      const physician = component.theForm.get('Physician') as UntypedFormGroup;
      physician.get('SurgTime')?.setValue('2:00');
      physician.get('AnesRisk')?.setValue({ OID: 3 });
      const procedures = physician.get('Procedures') as UntypedFormArray;
      procedures.push(fb.group({ Procedure: [{ OID: 10 }], NnisRiskFactor: ['stale'] }));

      component.calcNNIS();

      expect((procedures.at(0) as UntypedFormGroup).get('NnisRiskFactor')?.value).toBe('');
    });
  });
});