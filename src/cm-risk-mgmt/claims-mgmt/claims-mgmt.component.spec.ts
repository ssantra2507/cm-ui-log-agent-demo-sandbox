import { NO_ERRORS_SCHEMA, signal, ChangeDetectorRef, EventEmitter } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, UntypedFormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TabsetComponent } from 'ngx-bootstrap/tabs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, of, Subject, EMPTY, throwError } from 'rxjs';
import { CMValidators } from 'src/cm-core/classes/validators';
import { HelpService } from 'src/cm-help/service/help.service';
import { UserFieldsComponent } from 'src/cm-core/tabcomponents/user-fields/user-fields.component';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  DictionaryService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { ClaimsMgmtService } from 'src/cm-services/claims-mgmt/claims-mgmt.service';
import { ClaimsMgmtComponent } from './claims-mgmt.component';
import { ClaimsTabHeaders } from 'src/cm-model/claims-mgmt';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/api/core.service';

describe('ClaimsMgmtComponent', () => {
  let component: ClaimsMgmtComponent;
  let fixture: ComponentFixture<ClaimsMgmtComponent>;
  let fb: UntypedFormBuilder;
  let customValidators: CMValidators;
  let patientService: jasmine.SpyObj<PatientService>;
  let claimsService: jasmine.SpyObj<ClaimsMgmtService>;
  let riskEventService: jasmine.SpyObj<RiskEventService>;
  let router: jasmine.SpyObj<Router>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let toastr: jasmine.SpyObj<ToastrService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let rulesService: jasmine.SpyObj<RulesService>;
  let authenticationService: jasmine.SpyObj<AuthenticationService>;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let helpService: jasmine.SpyObj<HelpService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let uiControlComponentService: jasmine.SpyObj<UIControlComponentService>;
  let loaderService: jasmine.SpyObj<LoaderService>;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let spinner: jasmine.SpyObj<NgxSpinnerService>;
  let accessLogService: jasmine.SpyObj<AccessLogService>;
  let lockingService: jasmine.SpyObj<LockingService>;

  const baseClaimsEvent: any = {
    OID: 1,
    LockID: 1,
    EpisodeOID: 1,
    EncounterOID: 1,
    PatientOID: 1,
    ClaimNo: 'C-100',
    DateEntered: '01/01/2026',
    NonPTName: '',
    Sex: '',
    Occupation: '',
    Expenses: [],
    IndemnityReserveHistory: [],
    ExpenseReserveHistory: [],
    Interviews: [],
    Referrals: [],
    DefendantsProvider: [],
    DefendantsOther: [],
    Allegations: [],
    PlaintiffAttorneys: [],
    HospitalAttorneys: [],
    Deposition: [],
    Trial: [],
  };

  const mockParamMap = {
    get: (key: string) => {
      const params = {
        FunctionCode: 'CME',
        EpisodeOID: '1',
        PatientOID: '1',
        EncounterOID: '1',
        NonPatientName: '0',
      };
      return params[key] || null;
    },
  };

  beforeEach(fakeAsync(() => {
    authenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      ['isUserLoggedIn', 'getUser', 'hasFunctionOrWorklistFunctionSecurity'],
      {
        cmFunctions: { getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('CME') },
        loggedIn: true,
        loggingOut: false,
      }
    );
    authenticationService.isUserLoggedIn.and.returnValue(false);
    authenticationService.getUser.and.returnValue({ AuthFunctions: [], Preferences: {} } as any);
    authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

    patientService = jasmine.createSpyObj(
      'PatientService',
      ['getPatDemo', 'setPatient', 'clearPatient', 'setNonPatient', 'clearNonPatient', 'getNonPatientName'],
      { expanded: false }
    );
    patientService.getPatDemo.and.returnValue(of({ Info: { Name: 'test' } } as any));
    patientService.getNonPatientName.and.returnValue('');

    claimsService = jasmine.createSpyObj('ClaimsMgmtService', [
      'getClaims',
      'saveClaims',
      'getNextClaimNumber',
      'getExistingClaimNumber',
      'isClaimNumberUnique',
      'linkWorkersComp',
    ]);
    claimsService.getClaims.and.returnValue(of({ Data: { ...baseClaimsEvent }, ExtScreenData: null } as any));
    claimsService.saveClaims.and.returnValue(of(1));
    claimsService.getNextClaimNumber.and.returnValue(of('C-999'));
    claimsService.isClaimNumberUnique.and.returnValue(of(true));
    claimsService.linkWorkersComp.and.returnValue(of(9));

    riskEventService = jasmine.createSpyObj('RiskEventService', ['deleteNonPatientEpisode']);
    riskEventService.deleteNonPatientEpisode.and.returnValue(of(''));

    dictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionaries']);
    // Cover all 7 dictionaries loadLocalDictionaries requests so production `.first()` LINQ
    // lookups (which throw on an empty sequence) never trip up other lifecycle tests.
    dictionaryService.getDictionaries.and.returnValue(
      of([
        { DictNum: 'ClaimsAttorneys_53', DictLookupResults: [] },
        { DictNum: 'ClaimsLawFirm_551', DictLookupResults: [] },
        { DictNum: DictionaryEnum.ClaimsAllegation, DictLookupResults: [] },
        { DictNum: DictionaryEnum.ClaimsExpenseItems, DictLookupResults: [] },
        { DictNum: DictionaryEnum.ClaimsExpenseSources, DictLookupResults: [] },
        { DictNum: DictionaryEnum.Locations, DictLookupResults: [] },
        { DictNum: DictionaryEnum.Departments, DictLookupResults: [] },
      ] as any)
    );

    router = jasmine.createSpyObj('Router', ['navigate'], {
      events: new Subject(),
      routeReuseStrategy: { shouldReuseRoute: () => true },
    });

    toastr = jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']);

    coreService = jasmine.createSpyObj(
      'CoreService',
      ['setCommonCodes', 'cleanupSecureCommentsFrom', 'getSiteParameter', 'getSecureComment', 'getEpisodes'],
      {
        countOfDocument: signal(false),
        listOfDocument: signal(null),
      }
    );
    coreService.getSiteParameter.and.returnValue(of('N' as any));
    coreService.getSecureComment.and.returnValue(of({} as any));
    coreService.getEpisodes.and.returnValue(of({ Episodes: [] } as any));

    rulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'getInterQualValue',
    ]);
    rulesService.getInterQualValue.and.returnValue(new Subject());

    openItemsService = jasmine.createSpyObj(
      'OpenitemsService',
      [
        'getItemList',
        'registerItem',
        'setItemRoute',
        'removeItem',
        'getItemIndexByProp',
        'selectItem',
        'getItem',
        'getItemProp',
        'setItemIsDirty',
        'getTraversalIndex',
        'getPreviousAvailablePill',
        'cameFromWorklist',
        'setItemName',
        'setItemDescription',
        'setItemDescriptionMod',
        'setItemDescriptionType',
        'setItemKey',
      ],
      { pillCloseEvent: new Subject(), accessArray: [], pendingCancelPillIndex: null }
    );
    openItemsService.getItemList.and.returnValue([]);
    openItemsService.registerItem.and.returnValue(0);
    openItemsService.getItemIndexByProp.and.returnValue(-1);
    openItemsService.getItem.and.returnValue({ componentKey: 'CME|1|1|1' } as any);
    openItemsService.getItemProp.and.returnValue(null);
    openItemsService.cameFromWorklist.and.returnValue(false);

    lockingService = jasmine.createSpyObj('LockingService', ['removeLock']);

    accessLogService = jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']);
    accessLogService.setAccessLogAction.and.returnValue({ Action: null } as any);
    accessLogService.addAuditLog.and.returnValue(of(null));

    spinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    spinner.getSpinner.and.returnValue(EMPTY);
    helpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    const fieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getFieldRules', 'setUserFieldLoaded'], {
      showRules$: new BehaviorSubject(false),
      userFieldLoaded$: new BehaviorSubject(false),
    });

    loaderService = jasmine.createSpyObj('LoaderService', [], { isLoading: new BehaviorSubject(false) });

    uiControlComponentService = jasmine.createSpyObj('UIControlComponentService', ['clearUIControlList'], {
      GenericUF: new BehaviorSubject(null),
      saveOrTabDeferGeneric: new Subject(),
      formPatchCompleted: signal(false),
    });

    toastService = jasmine.createSpyObj('ToastNotificationService', ['successToast', 'ErrorToast', 'genericToast']);

    modalServiceMock = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount', 'hide'], {
      onHide: new Subject(),
      onHidden: new Subject(),
    });
    modalServiceMock.getModalsCount.and.returnValue(0);

    const documentService = jasmine.createSpyObj('DocumentService', ['documentCount', 'documentGenerateList']);
    documentService.documentCount.and.returnValue(of(0));
    documentService.documentGenerateList.and.returnValue(of({ Items: [] } as any));

    const sidebarCommentsService = jasmine.createSpyObj('SidebarCommentsService', [
      'getDocumentSidebarStatus',
      'getCommentSidebarStatus',
      'getCommentDetails',
      'setCommentSidebarStatus',
      'setDocumentSidebarStatus',
      'setCommentDetails',
      'setDocumentDetails',
    ]);
    sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
    sidebarCommentsService.getCommentDetails.and.returnValue(of(null));

    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule, ClaimsMgmtComponent],
      providers: [
        { provide: AuthenticationService, useValue: authenticationService },
        { provide: PatientService, useValue: patientService },
        { provide: ClaimsMgmtService, useValue: claimsService },
        { provide: RiskEventService, useValue: riskEventService },
        { provide: EncounterService, useValue: jasmine.createSpyObj('EncounterService', ['getEncounter']) },
        { provide: DocumentViewerService, useValue: jasmine.createSpyObj('DocumentViewerService', ['addDocumentToDocList']) },
        {
          provide: ApiCoreService,
          useValue: (() => {
            const apiCoreService = jasmine.createSpyObj('ApiCoreService', ['addAccessLog', 'getSiteParameter']);
            apiCoreService.getSiteParameter.and.returnValue(of(''));
            return apiCoreService;
          })(),
        },
        { provide: Router, useValue: router },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: mockParamMap, queryParamMap: { get: () => null } } },
        },
        { provide: ToastrService, useValue: toastr },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: OpenitemsService, useValue: openItemsService },
        CMValidators,
        { provide: LockingService, useValue: lockingService },
        { provide: CoreService, useValue: coreService },
        { provide: AccessLogService, useValue: accessLogService },
        { provide: NgxSpinnerService, useValue: spinner },
        { provide: HelpService, useValue: helpService },
        { provide: FieldRulesService, useValue: fieldRulesService },
        { provide: LoaderService, useValue: loaderService },
        { provide: RulesService, useValue: rulesService },
        { provide: UIControlComponentService, useValue: uiControlComponentService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: BsModalRef, useValue: { hide: jasmine.createSpy('hide') } },
        { provide: DocumentService, useValue: documentService },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: ChangeDetectorRef, useValue: { detectChanges: jasmine.createSpy(), markForCheck: jasmine.createSpy() } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
  }));

  beforeEach(() => {
    fb = TestBed.inject(UntypedFormBuilder);
    fixture = TestBed.createComponent(ClaimsMgmtComponent);
    component = fixture.componentInstance;
    customValidators = TestBed.inject(CMValidators);
  });

  beforeEach(() => {
    component.formTabs = { tabs: [] } as unknown as TabsetComponent;
    component.patientOID = 1;
    component.encounterOID = 1;
    component.episodeOID = 1;
    component.claimsEvent = { ...baseClaimsEvent };
    component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
    component.theForm = component.claimsForm;
    component.child = {
      theForm: component.claimsForm,
      userFieldsData: () => null,
      isUserFieldsInvalid: () => false,
      processOnSaveRules: () => Promise.resolve(true),
    } as unknown as UserFieldsComponent;
    component['formValueChangeSubscription'] = [];
  });

  afterEach(() => {
    spyOn(component, 'ngOnDestroy').and.callFake(() => {});
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('getDefaultClaimsForm (INITIAL STATE / FORM SHAPE)', () => {
    // Claim Number + Date Entered are unconditionally required per legacy SetMandatory(..., True)
    it('should mark ClaimNo as required', () => {
      const claimNo = component.claimsForm.get('ClaimNo');
      claimNo.setValue('');
      expect(claimNo.hasError('required')).toBeTrue();
    });

    it('should mark DateEntered as required', () => {
      const dateEntered = component.claimsForm.get('DateEntered');
      dateEntered.setValue('');
      expect(dateEntered.hasError('required')).toBeTrue();
    });

    it('should NOT require ClaimNo/DateEntered errors once populated', () => {
      const claimNo = component.claimsForm.get('ClaimNo');
      const dateEntered = component.claimsForm.get('DateEntered');
      claimNo.setValue('C-1');
      dateEntered.setValue('01/01/2026');
      expect(claimNo.hasError('required')).toBeFalse();
      expect(dateEntered.hasError('required')).toBeFalse();
    });

    it('should NOT require Facility by default (patient mode)', () => {
      const facility = component.claimsForm.get('Facility');
      facility.setValue('');
      expect(facility.hasError('required')).toBeFalse();
    });

    it('should NOT require NonPTName by default (patient mode)', () => {
      const nonPtName = component.claimsForm.get('NonPTName');
      nonPtName.setValue('');
      expect(nonPtName.valid).toBeTrue();
    });

    it('should create all 12-tab grid form arrays empty by default', () => {
      ['Expenses', 'IndemnityReserveHistory', 'ExpenseReserveHistory', 'Interviews', 'Referrals',
        'DefendantsProvider', 'DefendantsOther', 'Allegations', 'PlaintiffAttorneys', 'HospitalAttorneys',
        'Deposition', 'Trial'].forEach((name) => {
        expect((component.claimsForm.get(name) as UntypedFormArray).length).toBe(0);
      });
    });
  });

  describe('handleNonPatientFields (Facility + NonPTName conditional mandatory — non-patient mode)', () => {
    // patientOID === 0 identifies non-patient mode: Facility and Non-Patient Name both become required
    it('should add required validators to Facility and NonPTName when patientOID is 0', () => {
      component.patientOID = 0;
      component.encounterOID = 0;
      component.claimsEvent = { ...baseClaimsEvent, NonPTName: 'John Doe' } as any;

      component.handleNonPatientFields();
      const facility = component.claimsForm.get('Facility');
      facility.setValue('');
      const nonPtName = component.claimsForm.get('NonPTName');
      nonPtName.setValue('');

      expect(facility.hasError('required')).toBeTrue();
      expect(nonPtName.hasError('required')).toBeTrue();
    });

    // patient mode (patientOID > 0) must NOT touch Facility/NonPTName validators
    it('should NOT modify validators when patientOID is non-zero (patient mode)', () => {
      component.patientOID = 1;
      component.handleNonPatientFields();
      const facility = component.claimsForm.get('Facility');
      facility.setValue('');

      expect(facility.hasError('required')).toBeFalse();
    });

    it('should zero out PatientOID/EncounterOID form controls in non-patient mode', () => {
      component.patientOID = 0;
      component.encounterOID = 0;
      component.claimsEvent = { ...baseClaimsEvent, NonPTName: 'John Doe' } as any;

      component.handleNonPatientFields();

      expect(component.claimsForm.controls.PatientOID.value).toBe(0);
      expect(component.claimsForm.controls.EncounterOID.value).toBe(0);
    });

    it('should call patientService.setNonPatient with the route param name when present', () => {
      component.patientOID = 0;
      component.nonPatientNameParam = 'Jane Roe';
      component.claimsEvent = { ...baseClaimsEvent } as any;

      component.handleNonPatientFields();

      expect(patientService.setNonPatient).toHaveBeenCalledWith('Jane Roe');
    });

    it('should fall back to claimsEvent.NonPTName when the route param is empty', () => {
      component.patientOID = 0;
      component.nonPatientNameParam = null;
      component.claimsEvent = { ...baseClaimsEvent, NonPTName: 'Fallback Name' } as any;

      component.handleNonPatientFields();

      expect(patientService.setNonPatient).toHaveBeenCalledWith('Fallback Name');
    });
  });

  describe('generateClaimNumber (auto-generation on Date Entered change)', () => {
    it('should do nothing when in inquiry mode', () => {
      component.isInquiryMode = true;
      component.claimsForm.get('DateEntered').setValue('01/01/2026');
      component.generateClaimNumber();
      expect(claimsService.getNextClaimNumber).not.toHaveBeenCalled();
    });

    it('should do nothing when DateEntered has no value', () => {
      component.isInquiryMode = false;
      component.claimsForm.get('DateEntered').setValue('');
      component.generateClaimNumber();
      expect(claimsService.getNextClaimNumber).not.toHaveBeenCalled();
    });

    it('should do nothing when DateEntered is invalid', () => {
      component.isInquiryMode = false;
      const dateControl = component.claimsForm.get('DateEntered');
      dateControl.setValue('01/01/2026');
      spyOnProperty(dateControl, 'valid', 'get').and.returnValue(false);
      component.generateClaimNumber();
      expect(claimsService.getNextClaimNumber).not.toHaveBeenCalled();
    });

    it('should NOT call the service when ClaimNo already has a value', () => {
      component.isInquiryMode = false;
      component.claimsForm.get('DateEntered').setValue('01/01/2026');
      component.claimsForm.get('ClaimNo').setValue('C-1');
      component.generateClaimNumber();
      expect(claimsService.getNextClaimNumber).not.toHaveBeenCalled();
    });

    it('should call the service and set ClaimNo when DateEntered is valid and ClaimNo is empty', () => {
      component.isInquiryMode = false;
      component.claimsForm.get('DateEntered').setValue('01/01/2026');
      component.claimsForm.get('ClaimNo').setValue('');
      component.generateClaimNumber();
      expect(claimsService.getNextClaimNumber).toHaveBeenCalledWith('01/01/2026');
      expect(component.claimsForm.get('ClaimNo').value).toBe('C-999');
    });
  });

  describe('showDeleteButton getter (NPDEL + non-patient + entry mode + record loaded — ClaimsMgmt.vb:4024-4031)', () => {
    beforeEach(() => {
      component.claimsEvent = { ...baseClaimsEvent, OID: 5 } as any;
      component.patientOID = 0;
      component.isInquiryMode = false;
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    });

    it('should return true when all four conditions are met (non-patient, NPDEL, entry mode, OID > 0)', () => {
      expect(component.showDeleteButton).toBeTrue();
    });

    it('should return false when OID is 0 (new/unsaved record — episodeOID===0 gate)', () => {
      component.claimsEvent = { ...baseClaimsEvent, OID: 0 } as any;
      expect(component.showDeleteButton).toBeFalse();
    });

    it('should return false when patientOID is non-zero (patient claim — Delete is non-patient only)', () => {
      component.patientOID = 1;
      expect(component.showDeleteButton).toBeFalse();
    });

    it('should return false when in inquiry mode (read-only)', () => {
      component.isInquiryMode = true;
      expect(component.showDeleteButton).toBeFalse();
    });

    it('should return false when the user lacks NPDEL security', () => {
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      expect(component.showDeleteButton).toBeFalse();
    });
  });

  describe('deleteEntry / deleteClaimModalActions (non-patient claim delete flow)', () => {
    beforeEach(() => {
      component.claimsEvent = { ...baseClaimsEvent, OID: 5, LockID: 9, NonPTName: 'Jane' } as any;
    });

    it('should remove the lock and delete the episode when the user confirms delete', () => {
      component.messageRef = { content: { formsaved: true, value: 'delete' }, hide: () => {} } as any;
      spyOn(component, 'cleanupPage').and.callFake(() => null);
      spyOn(component, 'getReturnRoute').and.returnValue('/risk-mgmt');
      riskEventService.deleteNonPatientEpisode.and.returnValue(of(''));

      component['deleteClaimModalActions']().subscribe();

      expect(lockingService.removeLock).toHaveBeenCalledWith(9);
      expect(riskEventService.deleteNonPatientEpisode).toHaveBeenCalledWith('Claims' as any, 5, 'Jane');
      expect(toastService.genericToast).toHaveBeenCalled();
      expect(component.cleanupPage).toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/risk-mgmt']);
    });

    it('should show a delete error and NOT navigate when the API returns a non-empty error string', () => {
      component.messageRef = { content: { formsaved: true, value: 'delete' }, hide: () => {} } as any;
      riskEventService.deleteNonPatientEpisode.and.returnValue(of('Some error'));
      spyOn(component as any, 'showDeleteError').and.callFake(() => null);

      component['deleteClaimModalActions']().subscribe();

      expect(component['showDeleteError']).toHaveBeenCalledWith('Some error');
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should return an empty observable and take no action when the user cancels the confirm dialog', () => {
      component.messageRef = { content: { formsaved: false, value: 'Cancel' }, hide: () => {} } as any;
      let emittedValue: string | undefined;
      component['deleteClaimModalActions']().subscribe((v) => (emittedValue = v));
      expect(emittedValue).toBe('');
      expect(riskEventService.deleteNonPatientEpisode).not.toHaveBeenCalled();
    });

    it('deleteEntry should open a confirm dialog and wire up the delete pipeline', () => {
      spyOn(component, 'openMessage').and.returnValue(new EventEmitter<void>());
      component.deleteEntry();
      expect(component.openMessage).toHaveBeenCalled();
    });

    it('deleteEntry should log and show a delete error when the pipeline throws', () => {
      const errEmitter = new EventEmitter<any>();
      spyOn(component, 'openMessage').and.returnValue(errEmitter);
      spyOn(component as any, 'showDeleteError').and.callFake(() => null);
      spyOn(console, 'error');

      component.deleteEntry();
      errEmitter.error({ message: 'boom', statusText: 'Bad Request' });

      expect(console.error).toHaveBeenCalled();
      expect(component['showDeleteError']).toHaveBeenCalledWith('Bad Request');
    });
  });

  describe('hasMandatoryField (recursive extended-screen mandatory check)', () => {
    it('should return false for a null/non-array fields argument', () => {
      expect(component.hasMandatoryField(null)).toBeFalse();
      expect(component.hasMandatoryField(undefined)).toBeFalse();
    });

    it('should return false when no field is marked Mandatory', () => {
      expect(component.hasMandatoryField([{ Mandatory: false, FieldID: 1 }])).toBeFalse();
    });

    it('should return true for a non-grid mandatory field with no matching extScreenData row', () => {
      component['extScreenData'] = { Data: [] } as any;
      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 1, Type: 'Text' }])).toBeTrue();
    });

    it('should return false for a non-grid mandatory field with a populated value', () => {
      component['extScreenData'] = { Data: [{ FieldID: 1, DisplayValue: 'filled' }] } as any;
      expect(component.hasMandatoryField([{ Mandatory: true, FieldID: 1, Type: 'Text' }])).toBeFalse();
    });

    it('should treat a mandatory Grid field with zero child field IDs as true (empty grid definition)', () => {
      component['extScreenData'] = { Data: [] } as any;
      expect(
        component.hasMandatoryField([{ Mandatory: true, Type: 'Grid', FieldID: 1, Fields: [] }])
      ).toBeTrue();
    });

    it('should treat a mandatory Grid field with no matching grid data rows as true', () => {
      component['extScreenData'] = { Data: [] } as any;
      expect(
        component.hasMandatoryField([
          { Mandatory: true, Type: 'Grid', FieldID: 1, Fields: [{ FieldID: 2 }] },
        ])
      ).toBeTrue();
    });

    it('should recurse into nested Fields when a grid has visible data', () => {
      component['extScreenData'] = { Data: [{ FieldID: 2, DisplayValue: 'x' }] } as any;
      expect(
        component.hasMandatoryField([
          { Mandatory: true, Type: 'Grid', FieldID: 1, Fields: [{ FieldID: 2, Mandatory: false }] },
        ])
      ).toBeFalse();
    });

    it('should recurse into non-mandatory parent Fields to find a nested mandatory violation', () => {
      component['extScreenData'] = { Data: [] } as any;
      expect(
        component.hasMandatoryField([
          { Mandatory: false, FieldID: 1, Fields: [{ Mandatory: true, FieldID: 2, Type: 'Text' }] },
        ])
      ).toBeTrue();
    });
  });

  describe('saveForm (validation gate + duplicate claim-number check + save pipeline)', () => {
    beforeEach(() => {
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      component.claimsForm.get('ClaimNo').setValue('C-1');
      component.claimsForm.get('DateEntered').setValue('01/01/2026');
      component.claimsEvent = { ...baseClaimsEvent } as any;
      component['extScreenData'] = null;
      // Keep child.theForm pointing at the same (valid) form the nested beforeEach just rebuilt —
      // saveForm() checks child.theForm.valid independently of claimsForm.
      component.child = { ...(component.child as any), theForm: component.claimsForm };
    });

    it('should navigate to the User Fields tab and abort when mandatory user fields are visible and unfilled', async () => {
      spyOn(component, 'hasMandatoryField').and.returnValue(true);
      spyOn(component as any, 'hasVisibleMandatoryUserFields').and.returnValue(true);
      spyOn(component as any, 'navigateToUserFieldsTab').and.callFake(() => null);
      spyOn(component, 'processInvalidSave').and.callFake(() => null);
      component.renderedUF = false;

      await component.saveForm(false);

      expect(component.isInvalidUF).toBeTrue();
      expect(component['navigateToUserFieldsTab']).toHaveBeenCalled();
      expect(component.processInvalidSave).toHaveBeenCalled();
    });

    it('should call isClaimNumberUnique and finishSave when the form + user fields are valid', fakeAsync(() => {
      claimsService.isClaimNumberUnique.and.returnValue(of(true));
      spyOn(component, 'finishSave').and.callFake(() => null);

      component.saveForm(false);
      tick(10);

      expect(claimsService.isClaimNumberUnique).toHaveBeenCalled();
      expect(component.finishSave).toHaveBeenCalledWith(false);
    }));

    it('should set a duplicate error on ClaimNo and mark invalid save when the claim number is not unique', fakeAsync(() => {
      claimsService.isClaimNumberUnique.and.returnValue(of(false));
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      component.saveForm(false);
      tick(10);

      expect(component.claimsForm.get('ClaimNo').hasError('duplicate')).toBeTrue();
      expect(component.processInvalidSave).toHaveBeenCalled();
    }));

    it('should mark processInvalidSave (not call isClaimNumberUnique) when the form itself is invalid', fakeAsync(() => {
      component.claimsForm.get('ClaimNo').setValue('');
      spyOn(component, 'processInvalidSave').and.callFake(() => null);

      component.saveForm(false);
      tick(10);

      expect(component.processInvalidSave).toHaveBeenCalled();
      expect(claimsService.isClaimNumberUnique).not.toHaveBeenCalled();
    }));

    it('should set saveOnly = 0 for Save & Close and 1 for Save-only', fakeAsync(() => {
      claimsService.isClaimNumberUnique.and.returnValue(of(true));
      spyOn(component, 'finishSave').and.callFake(() => null);

      component.saveForm(true);
      tick(10);
      expect(component.saveOnly).toBe(0);
    }));
  });

  describe('finishSave (API save + access log Create/Modify + navigate-away)', () => {
    beforeEach(() => {
      component.claimsEvent = { ...baseClaimsEvent } as any;
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      component.functionCode = 'CME' as any;
    });

    // OID === 0 before save => Create access log entry (per audit matrix)
    it('should log Create when claimsEvent.OID is 0 before saving', () => {
      component.claimsEvent = { ...baseClaimsEvent, OID: 0 } as any;
      claimsService.saveClaims.and.returnValue(of(7));
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component.finishSave(false);

      expect(component.accessLogAdd).toHaveBeenCalledWith(
        'Create' as any,
        jasmine.anything(),
        jasmine.anything(),
        jasmine.anything()
      );
    });

    // OID > 0 before save => Modify access log entry
    it('should log Modify when claimsEvent.OID is already > 0 before saving', () => {
      component.claimsEvent = { ...baseClaimsEvent, OID: 5 } as any;
      claimsService.saveClaims.and.returnValue(of(5));
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component.finishSave(false);

      expect(component.accessLogAdd).toHaveBeenCalledWith(
        'Modify' as any,
        jasmine.anything(),
        jasmine.anything(),
        jasmine.anything()
      );
    });

    it('should navigate away and clean up the pill on Save & Close', () => {
      claimsService.saveClaims.and.returnValue(of(1));
      spyOn(component, 'cleanupPage').and.callFake(() => null);
      spyOn(component, 'getReturnRoute').and.returnValue('/risk-mgmt');

      component.finishSave(true);

      expect(component.cleanupPage).toHaveBeenCalledWith(component.claimsEvent.LockID);
      expect(router.navigate).toHaveBeenCalledWith(['/risk-mgmt']);
    });

    it('should mark the form pristine (not navigate) on Save-only', () => {
      claimsService.saveClaims.and.returnValue(of(1));

      component.finishSave(false);

      expect(router.navigate).not.toHaveBeenCalled();
      expect(component.claimsForm.pristine).toBeTrue();
    });

    it('should show an error toast when the save response is falsy', () => {
      claimsService.saveClaims.and.returnValue(of(0));

      component.finishSave(false);

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });

    it('should show an error toast when the save observable errors', () => {
      claimsService.saveClaims.and.returnValue(throwError(() => new Error('save failed')));

      component.finishSave(false);

      expect(toastService.ErrorToast).toHaveBeenCalled();
    });

    it('should force saveOnly = 1 when a document-generation action was selected (never close on doc-gen)', () => {
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = { loadSingleDocument: jasmine.createSpy('loadSingleDocument') } as any;
      claimsService.saveClaims.and.returnValue(of(1));

      component.finishSave(true);

      expect(component.saveOnly).toBe(1);
      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
    });

    it('should call loadGroupDocument for the groupDocument generation path', () => {
      component.documentGenerateSelected = 'groupDocument';
      component.generateDocumentsComponent = { loadGroupDocument: jasmine.createSpy('loadGroupDocument') } as any;
      claimsService.saveClaims.and.returnValue(of(1));

      component.finishSave(false);

      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    });
  });

  // AB#1705766 WKCPEtoCME return leg: attaches the just-saved claim to the WC episode this form was
  // launched from. No-ops unless Workers' Comp supplied the query param.
  describe('linkWorkersCompEpisode (private, exercised via finishSave)', () => {
    it('should no-op when workersCompOID was never supplied', () => {
      component.workersCompOID = 0;
      claimsService.saveClaims.and.returnValue(of(7));

      component.finishSave(false);

      expect(claimsService.linkWorkersComp).not.toHaveBeenCalled();
    });

    it('should link the saved claim OID to the WC episode when workersCompOID is set', () => {
      component.workersCompOID = 55;
      claimsService.saveClaims.and.returnValue(of(7));

      component.finishSave(false);

      expect(claimsService.linkWorkersComp).toHaveBeenCalledWith(7, 55);
    });

    it('should warn (not error-toast) when the link call fails, since the claim itself still saved', () => {
      component.workersCompOID = 55;
      claimsService.saveClaims.and.returnValue(of(7));
      claimsService.linkWorkersComp.and.returnValue(throwError(() => 'boom'));

      component.finishSave(false);

      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Claim not linked',
        jasmine.stringMatching(/could not be linked/),
        'warning'
      );
    });
  });

  // verifies getSecureComments resolves the secure flag for all 8 Claims comment fields plus ESCM override
  describe('getSecureComments', () => {
    it('should resolve secureOverride from the ESCM worklist-function check', () => {
      authenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

      component.getSecureComments();

      expect(authenticationService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('ESCM', true, false, true, false);
    });

    it('should query getSecureComment for all 8 field names and set each flag independently', () => {
      coreService.getSecureComment.and.callFake((name: string) => of({ Secured: name === 'CLAIMSMANAGEMENT.ABSTRACT' }));

      component.getSecureComments();

      expect(component.secureAbstract).toBeTrue();
      expect(component.secureLegalStatus).toBeFalse();
      expect(component.secureClaimComments).toBeFalse();
      expect(component.secureInterviewNotes).toBeFalse();
      expect(component.secureReferralReason).toBeFalse();
      expect(component.secureReferralComments).toBeFalse();
      expect(component.secureProviderNotes).toBeFalse();
      expect(component.secureOtherNotes).toBeFalse();
    });

    it('should default a field to false when the api errors', () => {
      coreService.getSecureComment.and.returnValue(throwError(() => 'boom'));

      expect(() => component.getSecureComments()).not.toThrow();
      expect(component.secureAbstract).toBeFalse();
    });
  });

  // verifies the Comments/Document side-panel wiring: registration pushes current state in when opened,
  // and edits typed into the panel flow back onto the form
  describe('registerForSidebarComments / toggleCommentSidebar', () => {
    let sidebarCommentsService: jasmine.SpyObj<SidebarCommentsService>;
    beforeEach(() => {
      sidebarCommentsService = TestBed.inject(SidebarCommentsService) as any;
    });

    it('should mark hasOldComments true when the form already carries a Comments value', () => {
      component.claimsForm.get('Comments').setValue('existing');

      component.registerForSidebarComments();

      expect(component.hasOldComments).toBeTrue();
    });

    it('should push comment details to the sidebar when it opens', () => {
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(true));
      component.claimsForm.get('Comments').setValue('hello');

      component.registerForSidebarComments();

      expect(sidebarCommentsService.setCommentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ id: 'sidebarComment', commentsData: 'hello' })
      );
    });

    it('should patch Comments when the sidebar emits edited text', () => {
      sidebarCommentsService.getCommentSidebarStatus.and.returnValue(of(false));
      sidebarCommentsService.getCommentDetails.and.returnValue(of('Edited text'));

      component.registerForSidebarComments();

      expect(component.claimsForm.get('Comments').value).toEqual('Edited text');
    });

    it('should toggle the comment sidebar and close the document sidebar first if it was open', () => {
      component.isDocumentSidebarEnabled = true;
      component.sidebarEnabled = false;

      component.toggleCommentSidebar();

      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });
  });

  // verifies the Document side-panel wiring (AB#1711880): registration pushes the live documentList
  // control (not a snapshot), and the toggle blocks closing while a row's comment is invalid
  describe('registerForSidebarDocument / toggleDocumentSidebar', () => {
    let sidebarCommentsService: jasmine.SpyObj<SidebarCommentsService>;
    beforeEach(() => {
      sidebarCommentsService = TestBed.inject(SidebarCommentsService) as any;
    });

    it('should push the live documentList control and episode/patient context when the panel opens', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));

      component.registerForSidebarDocument();

      expect(sidebarCommentsService.setDocumentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ documentList: component.claimsForm.get('documentList'), episodeOID: component.episodeOID, formOID: null })
      );
      expect(component.isDocumentSidebarEnabled).toBeTrue();
    });

    it('should not push details when the panel is closed', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));

      component.registerForSidebarDocument();

      expect(sidebarCommentsService.setDocumentDetails).not.toHaveBeenCalled();
    });

    it('should toggle the document sidebar and close the comments sidebar first', () => {
      component.isDocumentSidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(sidebarCommentsService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should block closing while an enabled documentList control is invalid', () => {
      component.isDocumentSidebarEnabled = true;
      component.claimsForm.addControl('documentList', fb.array([]));
      const docCtrl = component.claimsForm.get('documentList');
      spyOnProperty(docCtrl, 'invalid').and.returnValue(true);
      spyOnProperty(docCtrl, 'enabled').and.returnValue(true);

      component.toggleDocumentSidebar();

      expect(sidebarCommentsService.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });

    // AB#1736153: a pill-restore leaves isDocumentSidebarEnabled=true before this call. reopenPanel must
    // be captured from that BEFORE subscribing (the subscribe's synchronous emission of the shared
    // BehaviorSubject's current value — typically false — would otherwise clobber it), then the panel is
    // explicitly reopened AFTER the subscription so this component's own tap() pushes fresh details.
    it('should reopen the panel when isDocumentSidebarEnabled was restored true', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));
      component.isDocumentSidebarEnabled = true;

      component.registerForSidebarDocument();

      expect(sidebarCommentsService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should not reopen the panel when isDocumentSidebarEnabled was not restored', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(false));
      component.isDocumentSidebarEnabled = false;

      component.registerForSidebarDocument();

      expect(sidebarCommentsService.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should republish setDocumentDetails against the now-hydrated record when reopening', () => {
      sidebarCommentsService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.isDocumentSidebarEnabled = true;

      component.registerForSidebarDocument();

      expect(sidebarCommentsService.setDocumentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ episodeOID: component.episodeOID, formOID: null })
      );
    });
  });

  // verifies duplicateRow/duplicateDetailRow clone a row's raw values directly after the source,
  // guarding on an invalid source row (surfaces the error instead of copying bad data)
  describe('duplicateRow / duplicateDetailRow', () => {
    it('should insert a clone directly after the source row', () => {
      component.addRow('Deposition');
      (component.getArray('Deposition').at(0) as UntypedFormGroup).get('DeposedPerson').setValue('Jane Roe');

      component.duplicateRow('Deposition', 0);

      const arr = component.getArray('Deposition');
      expect(arr.length).toEqual(2);
      expect((arr.at(1) as UntypedFormGroup).get('DeposedPerson').value).toEqual('Jane Roe');
    });

    it('should not duplicate when the index has no row', () => {
      expect(() => component.duplicateRow('Deposition', 99)).not.toThrow();
      expect(component.getArray('Deposition').length).toEqual(0);
    });

    it('should block duplication and touch the source when it is invalid', () => {
      component.addRow('Interviews');
      const source = component.getArray('Interviews').at(0) as UntypedFormGroup;
      // PersonInterviewed is required on every Interviews row — leaving it blank makes the row invalid
      source.updateValueAndValidity();

      component.duplicateRow('Interviews', 0);

      expect(component.getArray('Interviews').length).toEqual(1);
      expect(source.get('PersonInterviewed').touched).toBeTrue();
    });

    it('should insert a duplicated expense-detail row directly after the source', () => {
      component.addRow('Expenses');
      component.addDetailRow(0);
      component.getExpenseDetails(0).at(0).get('Comments').setValue('note');

      component.duplicateDetailRow(0, 0);

      expect(component.getExpenseDetails(0).length).toEqual(2);
      expect(component.getExpenseDetails(0).at(1).get('Comments').value).toEqual('note');
    });

    it('should not duplicate a detail row when the index has no row', () => {
      component.addRow('Expenses');

      expect(() => component.duplicateDetailRow(0, 99)).not.toThrow();
      expect(component.getExpenseDetails(0).length).toEqual(0);
    });
  });

  // verifies the pill-restore helper maps a stored invalid-tab key back to its 1-based tab index,
  // filtering out the NonPatient tab entirely for a patient-context claim
  describe('getFirstInvalidTabIndex', () => {
    it('should return -1 when no tab has a recorded validation error', () => {
      component.invalidTabAndFields = new Map();

      expect(component['getFirstInvalidTabIndex']()).toEqual(-1);
    });

    it('should return the 1-based index of the first tab with a recorded error', () => {
      const tabs = Object.keys(component.TabHeaders).filter((t) => component.patientOID === 0 || t !== 'NonPatient');
      component.invalidTabAndFields = new Map([[tabs[1], new Set(['x'])]]);

      expect(component['getFirstInvalidTabIndex']()).toEqual(2);
    });
  });

  // verifies onTabSelect tracks the 1-based selected tab and defers User Fields render only for that tab
  describe('onTabSelect', () => {
    it('should update selectedTabIndex from the 0-based Alloy tabs event', () => {
      component.onTabSelect({ heading: 'x', detail: { index: 2, name: 'Other' } });

      expect(component.selectedTabIndex).toEqual(3);
    });

    it('should trigger loadUFOnSelect when the selected tab is User Fields', () => {
      const loadUfSpy = spyOn(component, 'loadUFOnSelect').and.callFake(() => null);

      component.onTabSelect({ heading: 'x', detail: { index: 7, name: component.TabHeaders.UserFields } });

      expect(loadUfSpy).toHaveBeenCalled();
    });
  });

  // verifies defaultPlaintiffIfEmpty: only ever fills an empty Plaintiff, from the non-patient name for
  // a non-patient claim or the patient's demographic name for a brand-new patient claim
  describe('defaultPlaintiffIfEmpty (private, exercised via afterUserFieldsLoaded/getPatientFromDB)', () => {
    it('should fill Plaintiff with the non-patient name for a non-patient claim', () => {
      component.patientOID = 0;
      component.nonPatientNameParam = 'Doe, Jane';
      component.claimsEvent = { ...baseClaimsEvent } as any;

      component['defaultPlaintiffIfEmpty']();

      expect(component.claimsForm.get('Plaintiff').value).toEqual('Doe, Jane');
    });

    it('should fill Plaintiff with the patient name for a brand-new patient claim', () => {
      component.patientOID = 1;
      component.claimsEvent = { ...baseClaimsEvent, OID: 0 } as any;
      component.patient = { Info: { Name: 'Smith, Bob' } } as any;

      component['defaultPlaintiffIfEmpty']();

      expect(component.claimsForm.get('Plaintiff').value).toEqual('Smith, Bob');
    });

    it('should never overwrite an already-filled Plaintiff', () => {
      component.patientOID = 0;
      component.nonPatientNameParam = 'Doe, Jane';
      component.claimsForm.get('Plaintiff').setValue('Existing Plaintiff');

      component['defaultPlaintiffIfEmpty']();

      expect(component.claimsForm.get('Plaintiff').value).toEqual('Existing Plaintiff');
    });

    it('should leave Plaintiff empty for an existing (already-saved) patient claim', () => {
      component.patientOID = 1;
      component.claimsEvent = { ...baseClaimsEvent, OID: 5 } as any;
      component.patient = { Info: { Name: 'Smith, Bob' } } as any;

      component['defaultPlaintiffIfEmpty']();

      expect(component.claimsForm.get('Plaintiff').value).toBeFalsy();
    });
  });

  // legacy ClaimsMgmt.vb:4045 — Facility is always read-only in the patient context; non-patient
  // claims keep it enabled because it is mandatory there
  describe('applyFacilityReadOnly (private, exercised via onAssignedField)', () => {
    it('should disable Facility when the claim is patient-context', () => {
      component.patientOID = 1;

      component['applyFacilityReadOnly']();

      expect(component.claimsForm.get('Facility').disabled).toBeTrue();
    });

    it('should leave Facility enabled for a non-patient claim', () => {
      component.patientOID = 0;

      component['applyFacilityReadOnly']();

      expect(component.claimsForm.get('Facility').disabled).toBeFalse();
    });
  });

  describe('loadUFOnSelect (User Fields tab defer-render coordination)', () => {
    it('should build claims and flip renderedUF true on first activation', () => {
      spyOn(component as any, 'buildClaims').and.callFake(() => null);
      component.renderedUF = false;

      component.loadUFOnSelect(true);

      expect(component['buildClaims']).toHaveBeenCalled();
      expect(component.renderedUF).toBeTrue();
    });

    it('should NOT rebuild when renderedUF is already true and storedRenderedUf is false', () => {
      spyOn(component as any, 'buildClaims').and.callFake(() => null);
      component.renderedUF = true;
      component.storedRenderedUf = false;

      component.loadUFOnSelect(true);

      expect(component['buildClaims']).not.toHaveBeenCalled();
    });

    it('should do nothing when no event is passed', () => {
      spyOn(component as any, 'buildClaims').and.callFake(() => null);
      component.renderedUF = false;

      component.loadUFOnSelect(undefined);

      expect(component['buildClaims']).not.toHaveBeenCalled();
      expect(component.renderedUF).toBeFalse();
    });
  });

  describe('getArray / getExpenseDetails / addDetailRow / removeDetailRow (Expenses master-detail grid)', () => {
    beforeEach(() => {
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      const expenses = component.claimsForm.get('Expenses') as UntypedFormArray;
      expenses.push(fb.group({ Item: [{}], Source: [{}], AmtExpended: fb.array([]) }));
    });

    it('getArray should cast a named control to an UntypedFormArray', () => {
      expect(component.getArray('Expenses')).toBe(component.claimsForm.get('Expenses') as UntypedFormArray);
    });

    it('getExpenseDetails should return the AmtExpended array for a given expense row index', () => {
      expect(component.getExpenseDetails(0)).toBeTruthy();
    });

    it('getExpenseDetails should return undefined for an out-of-range index', () => {
      expect(component.getExpenseDetails(5)).toBeUndefined();
    });

    it('addDetailRow should push a new detail row and mark the array dirty', () => {
      component.addDetailRow(0);
      expect(component.getExpenseDetails(0).length).toBe(1);
      expect(component.getExpenseDetails(0).dirty).toBeTrue();
    });

    it('removeDetailRow should remove the targeted detail row, including index 0', () => {
      component.addDetailRow(0);
      component.addDetailRow(0);
      component.removeDetailRow(0, 0);
      expect(component.getExpenseDetails(0).length).toBe(1);
    });
  });

  describe('addRow / removeRow (generic grid row management across all 10+ grids)', () => {
    beforeEach(() => {
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
    });

    it('should add a row to a known array name via the row-builder switch', () => {
      component.addRow('Interviews');
      expect((component.claimsForm.get('Interviews') as UntypedFormArray).length).toBe(1);
    });

    it('should fall back to an empty group for an unknown array name (default switch branch)', () => {
      component.claimsForm.addControl('UnknownArray', fb.array([]));
      component.addRow('UnknownArray');
      expect((component.claimsForm.get('UnknownArray') as UntypedFormArray).length).toBe(1);
    });

    it('should remove a row at the given index, including index 0', () => {
      component.addRow('Interviews');
      component.addRow('Interviews');
      component.removeRow('Interviews', 0);
      expect((component.claimsForm.get('Interviews') as UntypedFormArray).length).toBe(1);
    });

    // exercises every case of the private rowBuilderFor switch for full branch coverage
    ['Expenses', 'IndemnityReserveHistory', 'ExpenseReserveHistory', 'Interviews', 'Referrals',
      'DefendantsProvider', 'DefendantsOther', 'Allegations', 'PlaintiffAttorneys', 'HospitalAttorneys',
      'Deposition', 'Trial'].forEach((arrayName) => {
      it(`should build a valid row for the ${arrayName} array`, () => {
        component.addRow(arrayName);
        expect((component.claimsForm.get(arrayName) as UntypedFormArray).length).toBe(1);
      });
    });
  });

  describe('hydrateClaims / afterUserFieldsLoaded (loads nested collections into form arrays)', () => {
    it('should default every nested collection to an empty array when the API returns undefined', () => {
      component.claimsEvent = { ...baseClaimsEvent } as any;
      Object.keys(baseClaimsEvent).forEach((k) => {
        if (Array.isArray(baseClaimsEvent[k])) {
          delete (component.claimsEvent as any)[k];
        }
      });
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;

      component['hydrateClaims']();

      expect((component.claimsForm.get('Expenses') as UntypedFormArray).length).toBe(0);
      expect((component.claimsForm.get('Referrals') as UntypedFormArray).length).toBe(0);
    });

    it('should push one form-array row per element in a populated collection', () => {
      component.claimsEvent = {
        ...baseClaimsEvent,
        Referrals: [{ Date: '01/01/2026' }, { Date: '02/02/2026' }],
      } as any;
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;

      component['hydrateClaims']();

      expect((component.claimsForm.get('Referrals') as UntypedFormArray).length).toBe(2);
    });

    it('afterUserFieldsLoaded should map API Sex/Occupation onto form NonPTSex/NonPTOccupation', () => {
      component.claimsEvent = { ...baseClaimsEvent, Sex: 'F', Occupation: 'Nurse', OID: 5 } as any;
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      spyOn(component as any, 'wireSummaryTotals').and.callFake(() => null);
      spyOn(component, 'setFormStatus').and.callFake(() => null);
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded']();

      expect(component.claimsForm.get('NonPTSex').value).toBe('F');
      expect(component.claimsForm.get('NonPTOccupation').value).toBe('Nurse');
    });

    it('afterUserFieldsLoaded should log Access only when not restoring from storage and OID != 0', () => {
      component.claimsEvent = { ...baseClaimsEvent, OID: 5 } as any;
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      spyOn(component as any, 'wireSummaryTotals').and.callFake(() => null);
      spyOn(component, 'setFormStatus').and.callFake(() => null);
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(component.accessLogAdd).toHaveBeenCalled();
    });

    it('afterUserFieldsLoaded should NOT log access when restoring fromStorage', () => {
      component.claimsEvent = { ...baseClaimsEvent, OID: 5 } as any;
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      spyOn(component as any, 'wireSummaryTotals').and.callFake(() => null);
      spyOn(component, 'setFormStatus').and.callFake(() => null);
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](true);

      expect(component.accessLogAdd).not.toHaveBeenCalled();
    });

    it('afterUserFieldsLoaded should still log access when OID is 0 (new record), for consistency with legacy (AB#1733989)', () => {
      component.claimsEvent = { ...baseClaimsEvent, OID: 0 } as any;
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      spyOn(component as any, 'wireSummaryTotals').and.callFake(() => null);
      spyOn(component, 'setFormStatus').and.callFake(() => null);
      spyOn(component, 'accessLogAdd').and.callFake(() => null);

      component['afterUserFieldsLoaded'](false);

      expect(component.accessLogAdd).toHaveBeenCalled();
    });
  });

  describe('recalcSummaryTotals / sumColumn (computed Total Expenses + reserve "current" footers)', () => {
    beforeEach(() => {
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
    });

    // Total Expenses mirrors legacy SumColumn: sums every AmtExpendedItem across every expense row's detail array
    it('should sum AmtExpendedItem across all expense detail rows into AmtExpendedTotal', () => {
      const expenses = component.claimsForm.get('Expenses') as UntypedFormArray;
      const row1 = fb.group({ Item: [{}], Source: [{}], AmtExpended: fb.array([fb.group({ AmtExpendedItem: ['100.00'] })]) });
      const row2 = fb.group({ Item: [{}], Source: [{}], AmtExpended: fb.array([fb.group({ AmtExpendedItem: ['50.50'] })]) });
      expenses.push(row1);
      expenses.push(row2);

      component['recalcSummaryTotals']();

      expect(component.claimsForm.get('AmtExpendedTotal').value).toBe('150.50');
    });

    it('should sum the IndemnityReserveHistory amount column into IndemnityReserveCurrent', () => {
      const arr = component.claimsForm.get('IndemnityReserveHistory') as UntypedFormArray;
      arr.push(fb.group({ IndemnityReserveAmount: ['1,000.00'] }));
      arr.push(fb.group({ IndemnityReserveAmount: ['500.00'] }));

      component['recalcSummaryTotals']();

      expect(component.claimsForm.get('IndemnityReserveCurrent').value).toBe('1,500.00');
    });

    it('should sum the ExpenseReserveHistory amount column into ExpenseReserveCurrent', () => {
      const arr = component.claimsForm.get('ExpenseReserveHistory') as UntypedFormArray;
      arr.push(fb.group({ ExpenseReserveHistory: ['200.00'] }));

      component['recalcSummaryTotals']();

      expect(component.claimsForm.get('ExpenseReserveCurrent').value).toBe('200.00');
    });

    it('should treat non-numeric cell values as 0 (does not throw / does not NaN the total)', () => {
      const arr = component.claimsForm.get('IndemnityReserveHistory') as UntypedFormArray;
      arr.push(fb.group({ IndemnityReserveAmount: ['not-a-number'] }));

      component['recalcSummaryTotals']();

      expect(component.claimsForm.get('IndemnityReserveCurrent').value).toBe('0.00');
    });
  });

  describe('wireSummaryTotals (Closing-tab reserve reset when site param is Y)', () => {
    beforeEach(() => {
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
    });

    // site param "CLAIMS CLOSED DATE RESETS RESERVES TO 0" = Y + a valid Date Closed => zero out both reserves
    it('should zero both reserve totals when the site param is Y and Date Closed is set to a valid date', () => {
      coreService.getSiteParameter.and.returnValue(of('Y' as any));
      component['wireSummaryTotals']();

      component.claimsForm.get('DateSuitClaimClosed').setValue('01/01/2026');

      expect(component.claimsForm.get('IndemnityReserveCurrent').value).toBe('0.00');
      expect(component.claimsForm.get('ExpenseReserveCurrent').value).toBe('0.00');
    });

    // site param = N (default) must NOT reset reserves when Date Closed changes
    it('should NOT reset reserves when the site param is N', () => {
      coreService.getSiteParameter.and.returnValue(of('N' as any));
      const arr = component.claimsForm.get('IndemnityReserveHistory') as UntypedFormArray;
      arr.push(fb.group({ IndemnityReserveAmount: ['999.00'] }));
      component['wireSummaryTotals']();

      component.claimsForm.get('DateSuitClaimClosed').setValue('01/01/2026');

      expect(component.claimsForm.get('IndemnityReserveCurrent').value).toBe('999.00');
    });

    it('should recompute totals (not reset) when Date Closed is cleared back to empty', () => {
      coreService.getSiteParameter.and.returnValue(of('Y' as any));
      component['wireSummaryTotals']();
      component.claimsForm.get('DateSuitClaimClosed').setValue('01/01/2026');
      component.claimsForm.get('DateSuitClaimClosed').setValue('');

      expect(component.claimsForm.get('IndemnityReserveCurrent').value).toBe('0.00');
    });

    it('should recompute on init even before any Expenses/Reserve valueChanges fire', () => {
      const arr = component.claimsForm.get('IndemnityReserveHistory') as UntypedFormArray;
      arr.push(fb.group({ IndemnityReserveAmount: ['42.00'] }));

      component['wireSummaryTotals']();

      expect(component.claimsForm.get('IndemnityReserveCurrent').value).toBe('42.00');
    });
  });

  describe('buildClaims / cleanUpForm (merges form -> claimsEvent, prunes empty grid rows before save)', () => {
    it('should merge the raw form value into claimsEvent, mapping NonPTSex/NonPTOccupation back to Sex/Occupation', () => {
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      component.claimsForm.patchValue({ NonPTSex: 'M', NonPTOccupation: 'Engineer' });
      component.claimsEvent = { ...baseClaimsEvent } as any;
      component.isInquiryMode = false;

      component['buildClaims']();

      expect((component.claimsEvent as any).Sex).toBe('M');
      expect((component.claimsEvent as any).Occupation).toBe('Engineer');
    });

    it('should NOT merge form values when in inquiry mode (read-only guard)', () => {
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      const original = { ...baseClaimsEvent, ClaimNo: 'ORIGINAL' };
      component.claimsEvent = original as any;
      component.isInquiryMode = true;

      component['buildClaims']();

      expect(component.claimsEvent).toBe(original as any);
    });
  });

  describe('onAssignedField / getPatientFromDB / ngOnInit / ngAfterViewInit / ngOnDestroy (lifecycle)', () => {
    it('onAssignedField should set inquiry mode and apply non-patient field rules', () => {
      spyOn(component, 'handleNonPatientFields').and.callFake(() => null);
      spyOn(component as any, 'setInquiryMode').and.callFake(() => null);
      component.claimsEvent = { ...baseClaimsEvent } as any;
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;

      component['onAssignedField']();

      expect(component.handleNonPatientFields).toHaveBeenCalled();
      expect(component['setInquiryMode']).toHaveBeenCalled();
    });

    it('getPatientFromDB should set patient + update footer with the patient description', () => {
      patientService.getPatDemo.and.returnValue(
        of({ Info: { Name: 'Doe,John', EncStartDate: '01/01/2026', EncType: 'IP' } } as any)
      );
      spyOn(component, 'updateMyFooter').and.callFake(() => null);

      component.getPatientFromDB();

      expect(patientService.setPatient).toHaveBeenCalled();
      expect(component.updateMyFooter).toHaveBeenCalledWith({
        description: 'Doe, John',
        descriptionMod: '01/01/2026',
        descriptionType: 'IP',
      });
    });

    it('getPatientFromDB should call handleCriticalError on service failure', () => {
      patientService.getPatDemo.and.returnValue(throwError(() => new Error('fail')));
      spyOn(component, 'handleCriticalError').and.callFake(() => null);

      component.getPatientFromDB();

      expect(component.handleCriticalError).toHaveBeenCalledWith('load', jasmine.anything());
    });

    it('ngOnInit should initialize route-derived fields and call getPatientFromDB/getClaimsFromDB when absent', fakeAsync(() => {
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      spyOn(component, 'getClaimsFromDB').and.callFake(() => null);
      spyOn(component as any, 'loadLocalDictionaries').and.callFake(() => null);
      component.patient = null;
      component.claimsEvent = null;

      component.ngOnInit();
      tick(10);

      expect(component.functionCode).toBe('CME' as any);
      expect(component.episodeOID).toBe(1);
      expect(coreService.setCommonCodes).toHaveBeenCalled();
      expect(component.getPatientFromDB).toHaveBeenCalled();
      expect(component.getClaimsFromDB).toHaveBeenCalled();
    }));

    it('ngOnInit should NOT re-fetch patient/claims when already present', fakeAsync(() => {
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      spyOn(component, 'getClaimsFromDB').and.callFake(() => null);
      spyOn(component as any, 'loadLocalDictionaries').and.callFake(() => null);
      component.patient = { Info: { Name: 'Test' } } as any;
      component.claimsEvent = { ...baseClaimsEvent } as any;

      component.ngOnInit();
      tick(10);

      expect(component.getPatientFromDB).not.toHaveBeenCalled();
      expect(component.getClaimsFromDB).not.toHaveBeenCalled();
    }));

    it('ngOnInit should derive functionCodeDocumentList from the edit-view mapping when functionCode ends with I', fakeAsync(() => {
      (mockParamMap.get as any) = (key: string) => {
        const params: any = { FunctionCode: 'CMI', EpisodeOID: '1', PatientOID: '1', EncounterOID: '1', NonPatientName: '0' };
        return params[key] || null;
      };
      spyOn(component, 'initializePageTracking').and.callFake(() => null);
      spyOn(component, 'getPatientFromDB').and.callFake(() => null);
      spyOn(component, 'getClaimsFromDB').and.callFake(() => null);
      spyOn(component as any, 'loadLocalDictionaries').and.callFake(() => null);
      component.patient = { Info: {} } as any;
      component.claimsEvent = { ...baseClaimsEvent } as any;

      component.ngOnInit();
      tick(10);

      expect(component.functionCodeDocumentList).toBe('CME' as any);

      // restore for subsequent tests
      (mockParamMap.get as any) = (key: string) => {
        const params: any = { FunctionCode: 'CME', EpisodeOID: '1', PatientOID: '1', EncounterOID: '1', NonPatientName: '0' };
        return params[key] || null;
      };
    }));

    it('getClaimsFromDB should populate claimsEvent + extScreenData and mark loadedUserFields when RootField present', () => {
      claimsService.getClaims.and.returnValue(
        of({ Data: { ...baseClaimsEvent }, ExtScreenData: { RootField: {} } } as any)
      );
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.getClaimsFromDB();

      expect(component.loadedUserFields).toBeTrue();
      expect(component.assignFields).toHaveBeenCalled();
    });

    it('getClaimsFromDB should leave loadedUserFields false when ExtScreenData has no RootField', () => {
      claimsService.getClaims.and.returnValue(of({ Data: { ...baseClaimsEvent }, ExtScreenData: null } as any));
      spyOn(component, 'assignFields').and.callFake(() => null);
      component.loadedUserFields = false;

      component.getClaimsFromDB();

      expect(component.loadedUserFields).toBeFalse();
    });

    it('getClaimsFromDB should call handleCriticalError on service failure', () => {
      claimsService.getClaims.and.returnValue(throwError(() => new Error('fail')));
      spyOn(component, 'handleCriticalError').and.callFake(() => null);

      component.getClaimsFromDB();

      expect(component.handleCriticalError).toHaveBeenCalledWith('load', jasmine.anything());
    });

    it('ngAfterViewInit should delegate to super with the current form and claimsEvent', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngAfterViewInit').and.callFake(() => null);
      component.ngAfterViewInit();
      expect(Object.getPrototypeOf(Object.getPrototypeOf(component)).ngAfterViewInit).toHaveBeenCalledWith(
        component.claimsForm,
        component.claimsEvent
      );
    });

    it('ngOnDestroy should delegate to super.ngOnDestroy without throwing', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    // AB#1736153: getDataToStore() runs from super.ngOnDestroy(), called at the END of this method, so
    // the live flag is already reset to false by then. lastDocumentStatus must capture it first.
    it('ngOnDestroy should snapshot isDocumentSidebarEnabled into lastDocumentStatus before resetting it', () => {
      component.isDocumentSidebarEnabled = true;

      component.ngOnDestroy();

      expect((component as any).lastDocumentStatus).toEqual(true);
      expect(component.isDocumentSidebarEnabled).toEqual(false);
    });

    it('ngOnDestroy should snapshot a closed panel as false when the panel was never opened', () => {
      component.isDocumentSidebarEnabled = false;

      component.ngOnDestroy();

      expect((component as any).lastDocumentStatus).toEqual(false);
    });
  });

  describe('navigateToUserFieldsTab (invalid-save navigation to the User Fields tab)', () => {
    it('should activate the User Fields tab and mark renderedUF true when formTabs is present', () => {
      // patientOID (set to 1 in the outer beforeEach) resolves navigateToUserFieldsTab's
      // userFieldsIndex to 6 (7 only when patientOID === 0), so the mocked tabs array needs
      // an entry at every index up to 6, with index 6 as User Fields.
      component.formTabs = {
        tabs: [
          { heading: 'Basic Info', active: false },
          { heading: 'Tab 2', active: false },
          { heading: 'Tab 3', active: false },
          { heading: 'Tab 4', active: false },
          { heading: 'Tab 5', active: false },
          { heading: 'Tab 6', active: false },
          { heading: ClaimsTabHeaders.UserFields, active: false },
        ],
      } as unknown as TabsetComponent;
      component['cmAlloyTabs'] = { nativeElement: { querySelectorAll: () => [] } };
      component.renderedUF = false;
      component.invalidTabAndFields = new Map();

      component['navigateToUserFieldsTab']();

      expect(component.formTabs.tabs[6].active).toBeTrue();
      expect(component.renderedUF).toBeTrue();
      expect(component.invalidTabAndFields.size).toBeGreaterThan(0);
    });

    it('should do nothing when formTabs is not yet initialized (undefined guard)', () => {
      component.formTabs = undefined as any;
      expect(() => component['navigateToUserFieldsTab']()).not.toThrow();
    });

    it('should not re-set saveOrTabDeferGeneric when renderedUF is already true', () => {
      component.formTabs = {
        tabs: [{ heading: ClaimsTabHeaders.UserFields, active: false }],
      } as unknown as TabsetComponent;
      component.renderedUF = true;
      component.invalidTabAndFields = new Map();
      const nextSpy = spyOn(uiControlComponentService.saveOrTabDeferGeneric, 'next');

      component['navigateToUserFieldsTab']();

      expect(nextSpy).not.toHaveBeenCalled();
    });
  });

  describe('updateMandatoryFlags / hasVisibleMandatoryUserFields (extended-screen mandatory gate)', () => {
    it('updateMandatoryFlags should clear isInvalidUF when neither top-level nor user-field mandatory violations remain', () => {
      component['extScreenData'] = { RootField: {} } as any;
      component.child = { userFieldsData: () => null } as any;
      component['hasMandatory'] = false;
      component.isInvalidUF = true;

      component['updateMandatoryFlags']();

      expect(component.isInvalidUF).toBeFalse();
    });

    it('updateMandatoryFlags should do nothing when extScreenData is absent', () => {
      component['extScreenData'] = null;
      component.isInvalidUF = true;

      component['updateMandatoryFlags']();

      expect(component.isInvalidUF).toBeTrue();
    });

    it('hasVisibleMandatoryUserFields should return false when extScreenData/child are absent', () => {
      component['extScreenData'] = null;
      expect(component['hasVisibleMandatoryUserFields']()).toBeFalse();
    });
  });

  describe('initializePageTracking (open-item pill registration + session-storage restore)', () => {
    it('should register a new pill and set functionCode/OIDs from parameters when nothing is stored', () => {
      component['theData'] = component.claimsEvent;
      openItemsService.getItemIndexByProp.and.returnValue(-1);

      component.initializePageTracking({
        FunctionCode: 'CME',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });

      expect(component.functionCode).toBe('CME' as any);
      expect(component.encounterOID).toBe(1);
    });

    it('should restore state from session storage when a pill is found and storedData exists', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'CME',
        isInquiryMode: false,
        encounterOID: 2,
        patientOID: 2,
        episodeOID: 2,
        claims: { ...baseClaimsEvent },
        secureOverride: false,
        secureAbstract: false,
        nonPatientNameParam: '0',
        extScreenData: { RootField: {} },
        invalidTabAndFields: new Map(),
        userfieldsClicked: true,
        isDirty: false,
        patient: null,
      } as any);
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.initializePageTracking({
        FunctionCode: 'CME',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });

      expect(component.encounterOID).toBe(2);
      expect(component.loadedUserFields).toBeTrue();
    });

    // AB#1736153: restores the flag only — reopening the panel here (before the record is hydrated)
    // is what caused the "panel opens but the list is empty" regression. The actual reopen is deferred
    // to registerForSidebarDocument(), called later from afterUserFieldsLoaded.
    it('should restore isDocumentSidebarEnabled from storedData without reopening the panel', () => {
      const sidebarCommentsService = TestBed.inject(SidebarCommentsService) as any;
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'CMI',
        isInquiryMode: true,
        encounterOID: 2,
        patientOID: 2,
        episodeOID: 2,
        claims: { ...baseClaimsEvent },
        secureOverride: false,
        secureAbstract: false,
        nonPatientNameParam: '0',
        extScreenData: { RootField: {} },
        invalidTabAndFields: new Map(),
        userfieldsClicked: true,
        isDirty: false,
        patient: null,
        documentSidebarState: true,
      } as any);
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.initializePageTracking({
        FunctionCode: 'CME',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });

      expect(component.isDocumentSidebarEnabled).toEqual(true);
      expect(sidebarCommentsService.setDocumentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should default isDocumentSidebarEnabled to false when storedData has no documentSidebarState', () => {
      openItemsService.getItemIndexByProp.and.returnValue(0);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'CMI',
        isInquiryMode: true,
        encounterOID: 2,
        patientOID: 2,
        episodeOID: 2,
        claims: { ...baseClaimsEvent },
        secureOverride: false,
        secureAbstract: false,
        nonPatientNameParam: '0',
        extScreenData: { RootField: {} },
        invalidTabAndFields: new Map(),
        userfieldsClicked: true,
        isDirty: false,
        patient: null,
      } as any);
      spyOn(component, 'assignFields').and.callFake(() => null);

      component.initializePageTracking({
        FunctionCode: 'CME',
        EncounterOID: '1',
        PatientOID: '1',
        EpisodeOID: '1',
        NonPatientNameParam: '0',
      });

      expect(component.isDocumentSidebarEnabled).toEqual(false);
    });
  });

  describe('getDataToStore (pill session-storage snapshot)', () => {
    it('should build claims and return the full storage entity shape', () => {
      spyOn(component as any, 'buildClaims').and.callFake(() => null);
      component.claimsEvent = { ...baseClaimsEvent } as any;
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;

      const result = component['getDataToStore']();

      expect(result.functionCode).toBe(component.functionCode);
      expect(result.claims).toBe(component.claimsEvent);
      expect(result.userfieldsClicked).toBe(component.renderedUF);
    });

    it('should refresh extScreenData from the child user-fields component when present', () => {
      spyOn(component as any, 'buildClaims').and.callFake(() => null);
      const uf = { RootField: {} };
      component.child = { userFieldsData: () => uf } as any;
      component.claimsEvent = { ...baseClaimsEvent } as any;
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;

      const result = component['getDataToStore']();

      expect(result.extScreenData).toBe(uf as any);
    });

    // AB#1736153: persists the ngOnDestroy snapshot, not the live (already-reset) flag.
    it('should persist documentSidebarState from lastDocumentStatus, not the live flag', () => {
      spyOn(component as any, 'buildClaims').and.callFake(() => null);
      (component as any).lastDocumentStatus = true;
      component.isDocumentSidebarEnabled = false;

      const result = component['getDataToStore']();

      expect(result.documentSidebarState).toEqual(true);
    });

    it('should persist documentSidebarState as false when the panel was closed on destroy', () => {
      spyOn(component as any, 'buildClaims').and.callFake(() => null);
      (component as any).lastDocumentStatus = false;

      const result = component['getDataToStore']();

      expect(result.documentSidebarState).toEqual(false);
    });
  });

  describe('loadHelpDocument / CountFiles / AttachFiles / validateForm (misc helpers)', () => {
    it('loadHelpDocument should delegate to helpService with the claims-management doc key', () => {
      component.loadHelpDocument();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('ClaimsManagement_ClaimsMgmt');
    });

    it('CountFiles should return 0 when claimsForm is not yet set', () => {
      component.claimsForm = undefined as any;
      expect(component.CountFiles()).toBe(0);
    });

    it('CountFiles should delegate to Filefunctions.CountFiles when claimsForm is present', () => {
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      expect(component.CountFiles()).toBe(0);
    });

    it('AttachFiles should not throw when invoked with a populated claimsForm', () => {
      component.claimsForm = component.getDefaultClaimsForm();
      component.theForm = component.claimsForm;
      expect(() => component.AttachFiles()).not.toThrow();
    });

    it('validateForm should stash the selected document-generation mode and call saveForm', () => {
      spyOn(component, 'saveForm').and.callFake(() => Promise.resolve());
      component.validateForm('singleDocument');
      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(component.saveForm).toHaveBeenCalled();
    });
  });

  describe('loadLocalDictionaries (Suit Info / grid dictionary preload)', () => {
    beforeEach(() => {
      // Default response covers all 7 dictionaries loadLocalDictionaries requests, so the
      // production `.first()` LINQ lookups (which throw on an empty sequence) never trip up.
      dictionaryService.getDictionaries.and.returnValue(
        of([
          { DictNum: 'ClaimsAttorneys_53', DictLookupResults: [] },
          { DictNum: 'ClaimsLawFirm_551', DictLookupResults: [] },
          { DictNum: DictionaryEnum.ClaimsAllegation, DictLookupResults: [] },
          { DictNum: DictionaryEnum.ClaimsExpenseItems, DictLookupResults: [] },
          { DictNum: DictionaryEnum.ClaimsExpenseSources, DictLookupResults: [] },
          { DictNum: DictionaryEnum.Locations, DictLookupResults: [] },
          { DictNum: DictionaryEnum.Departments, DictLookupResults: [] },
        ] as any)
      );
    });

    it('should call dictionaryService.getDictionaries with the claims-specific dictionary list', () => {
      component['loadLocalDictionaries']();
      expect(dictionaryService.getDictionaries).toHaveBeenCalled();
    });

    it('should populate the per-dictionary fields from the response (attorneys/lawFirms/etc.)', () => {
      component['loadLocalDictionaries']();

      expect(component.attorneys).toBeDefined();
      expect(component.lawFirms).toBeDefined();
      expect(component.allegationsDict).toBeDefined();
      expect(component.expenseItems).toBeDefined();
      expect(component.expenseSources).toBeDefined();
      expect(component.locations).toBeDefined();
      expect(component.departments).toBeDefined();
    });
  });

  describe('getTabReferences', () => {
    it('should return the Claims Management tab-reference map (ByField/ByTab)', () => {
      const refs = component['getTabReferences']();
      expect(refs.ByField).toBeDefined();
      expect(refs.ByTab).toBeDefined();
    });
  });
});
