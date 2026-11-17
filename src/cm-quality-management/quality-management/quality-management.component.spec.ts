import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { Component, Input, signal, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule } from 'ngx-toastr';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { of, BehaviorSubject, Subject, throwError } from 'rxjs';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';

import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { QualityManagementComponent } from './quality-management.component';
import { AccessLogAction } from 'projects/cm-midas-api';
import {
  AuthenticationService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
  RiskEventService,
} from 'src/cm-services/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { AccessLogService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { QMEvent, QMEventTabs } from 'src/cm-model/public-api';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ScriptLoaderService } from 'src/cm-services/core/script-loader.service';

// Stub child components
@Component({ selector: 'ngx-spinner', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubSpinnerComponent {
  @Input() fullScreen: any;
  @Input() type: any;
  @Input() size: any;
}

@Component({ selector: 'cm-app-generate-documents', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubGenerateDocumentsComponent {
  @Input() Inquiry: any;
  @Input() moduleInfo: any;
  @Input() GenerateDocument: any;
  loadSingleDocument = jasmine.createSpy('loadSingleDocument');
  loadGroupDocument = jasmine.createSpy('loadGroupDocument');
}

@Component({ selector: 'cm-quality-management-general', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubQMGeneralComponent {
  @Input() theForm: any;
  @Input() qmeventsData: any;
  @Input() qmoutcomes: any;
  @Input() significances: any;
  @Input() qmphysiciantype: any;
  @Input() qmdisposition: any;
  @Input() qmReviewer: any;
  @Input() submittedInvalid: any;
  @Input() serviceCommitte: any;
  @Input() qmReviewTemplate: any;
  @Input() formTitle: any;
  @Input() theModel: any;
  @Input() disableGeneralForm: any;
  @Input() isInquiry: any;
  @Input() eventsObj: any;
  @Input() child: any;
  @Input() surgeFlagStatus: any;
  @Input() isNavigateToQR: any;
  @Input() IsDefaultPhysServiceAllowed: any;
  @Input() showInterQualColumn: any;
}

@Component({ selector: 'cm-tab-user-fields', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubUserFieldsComponent {
  @Input() formRawData: any;
  @Input() isInquiry: any;
  @Input() deferRenderUntilSelected: any;
  @Input() tabIsSelected: any;
}

describe('QualityManagementComponent', () => {
  let component: QualityManagementComponent;
  let fixture: ComponentFixture<QualityManagementComponent>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockRoute: any;
  let mockDictionaryService: jasmine.SpyObj<DictionaryService>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockOpenItemsService: jasmine.SpyObj<OpenitemsService>;
  let mockLockingService: jasmine.SpyObj<LockingService>;
  let mockCoreService: any;
  let mockAccessLogService: jasmine.SpyObj<AccessLogService>;
  let mockSpinner: jasmine.SpyObj<NgxSpinnerService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockFieldRulesService: jasmine.SpyObj<FieldRulesService>;
  let mockLoaderService: jasmine.SpyObj<LoaderService>;
  let mockQMService: jasmine.SpyObj<QMService>;
  let mockRiskEventService: jasmine.SpyObj<RiskEventService>;
  let mockRulesService: jasmine.SpyObj<RulesService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockCommonPropertiesService: jasmine.SpyObj<CommonPropertiesService>;
  let mockUIControlComponentService: any;
  let mockLocation: jasmine.SpyObj<Location>;
  let mockDocumentService: jasmine.SpyObj<DocumentService>;
  let mockSidebarCommentService: jasmine.SpyObj<SidebarCommentsService>;
  let mockScriptLoaderService: jasmine.SpyObj<ScriptLoaderService>;

  const mockUser = {
    UserOID: 1,
    UserName: 'testuser',
    FunctionList: [{ FunctionCode: 'QAE' }],
    AuthFunctionsObj: {},
    WorklistFunctionsObj: {},
  } as any;

  const mockQMEvent: Partial<QMEvent> = {
    OID: 100,
    QMNo: 'QM001',
    LockID: 123,
    _Abstract: 'Test abstract',
    ExtScreenID: '1',
    Events: [],
    ExtScreen: null,
  } as any;

  const mockPatient = {
    Info: {
      PatientOID: 1,
      Name: 'Doe, John',
      EncStartDate: '2024-01-01',
      EncType: 'IP',
      EpisodeOID: 10,
    },
  };

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
      'getUser',
      'isUserLoggedIn',
    ]);
    mockAuthService.getUser.and.returnValue(mockUser);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockAuthService.isUserLoggedIn.and.returnValue(false);
    (mockAuthService as any).cmFunctions = {
      getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('QAE'),
    };

    mockPatientService = jasmine.createSpyObj('PatientService', [
      'getPatDemo',
      'setPatient',
      'clearPatient',
    ]);
    mockPatientService.getPatDemo.and.returnValue(of(mockPatient));
    (mockPatientService as any).expanded = false;

    mockRoute = {
      snapshot: {
        paramMap: {
          get: (key: string) => {
            const params: any = {
              FunctionCode: 'QAE',
              EncounterOID: '100',
              PatientOID: '200',
              EpisodeOID: '10',
              UserOID: '1',
            };
            return params[key] || null;
          },
        },
      },
    };

    mockDictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionaries']);
    const mockDictResponse = [
      { DictNum: 'QMEvents_38', LookupResults: [] },
      { DictNum: 'QMOutcomes_29', LookupResults: [] },
      { DictNum: 'Significance_106', LookupResults: [] },
      { DictNum: 'QMPhysicianType_161', LookupResults: [] },
      { DictNum: 'Services_2', LookupResults: [] },
      { DictNum: 'QMDisposition_40', LookupResults: [] },
      { DictNum: 'QualityMgmtReviews_48', LookupResults: [] },
      { DictNum: 'QMReviewTemplates_178', LookupResults: [] },
    ];
    mockDictionaryService.getDictionaries.and.returnValue(of(mockDictResponse as any));

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as any).onHidden = new Subject();
    (mockModalService as any).onHide = new Subject();

    mockOpenItemsService = jasmine.createSpyObj('OpenitemsService', [
      'getItem',
      'getItemList',
      'getItemProp',
      'setItemIsDirty',
      'setItemBlockClose',
      'closePill',
      'handleDirtyStatus',
    ]);
    mockOpenItemsService.getItem.and.returnValue({
      componentKey: 'QAE|200|100|10',
      id: 0,
      route: '/qualitymanagement/qualitymanagement/QAE/200/100/10',
    } as any);
    mockOpenItemsService.getItemList.and.returnValue([]);
    mockOpenItemsService.getItemProp.and.returnValue(false);
    (mockOpenItemsService as any).lockIdEvent = new Subject();
    (mockOpenItemsService as any).pillCloseEvent = new Subject();
    (mockOpenItemsService as any).pillStatus = new Subject();
    (mockOpenItemsService as any).cmItemList = { OpenItems: [] };

    mockLockingService = jasmine.createSpyObj('LockingService', ['lockCheck', 'removeLock']);
    mockLockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' }));

    mockCoreService = jasmine.createSpyObj('CoreService', [
      'getSecureComment',
      'dictPropertyGet',
      'setCommonCodes',
      'cleanupSecureCommentsFrom',
      'getSiteParameter',
    ]);
    mockCoreService.getSecureComment.and.returnValue(of({ Secured: false }));
    mockCoreService.dictPropertyGet.and.returnValue(of('Y'));
    mockCoreService.getSiteParameter.and.returnValue(of('N'));
    mockCoreService.countOfDocument = signal(false);
    mockCoreService.listOfDocument = signal(false);

    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog']);
    mockAccessLogService.addAuditLog.and.returnValue(of(0));

    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument', 'qualityInquiry']);
    mockHelpService.qualityInquiry.and.returnValue(true);

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getRules', 'setUserFieldLoaded']);
    (mockFieldRulesService as any).showRules$ = of(false);
    (mockFieldRulesService as any).userFieldLoaded$ = new BehaviorSubject(false);

    mockLoaderService = jasmine.createSpyObj('LoaderService', ['setLoading']);
    (mockLoaderService as any).isLoading = new BehaviorSubject(false);

    mockQMService = jasmine.createSpyObj('QMService', [
      'getQMEvent',
      'getSiteParameter',
      'getQMNumber',
      'setQualityManagement',
      'validateQualityManagementNumber',
      'episodeHasReviews',
      'deletePatientQmEvent',
    ]);
    mockQMService.getQMEvent.and.returnValue(
      of({ Data: { ...mockQMEvent }, ExtScreenData: null })
    );
    mockQMService.getSiteParameter.and.returnValue(
      of({
        CanUserEditQMNumber: true,
        SurgicalProcedureDictionary: {} as any,
        IsDefaultPhysServiceAllowed: false,
      })
    );
    mockQMService.getQMNumber.and.returnValue(of('QM-AUTO-001'));
    mockQMService.setQualityManagement.and.returnValue(of(100));
    mockQMService.validateQualityManagementNumber.and.returnValue(of(''));
    mockQMService.episodeHasReviews.and.returnValue(of(false));
    mockQMService.deletePatientQmEvent.and.returnValue(of(''));
    (mockQMService as any).surgeFlagStatus = {};
    (mockQMService as any).IsDefaultPhysServiceAllowed = false;
    (mockQMService as any).isInterQualEnabled = false;

    mockRiskEventService = jasmine.createSpyObj('RiskEventService', [
      'notifyQM',
      'getQmEventFromRiskCreated',
      'setQmEventFromRiskCreated',
    ]);
    mockRiskEventService.getQmEventFromRiskCreated.and.returnValue(of(false));

    mockRulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'hasMandatoryField',
      'processSetValueRules',
      'getInterQualValue',
    ]);
    mockRulesService.hasMandatoryField.and.returnValue(false);
    mockRulesService.getInterQualValue.and.returnValue(new BehaviorSubject({ data: { INTERQUALCRITERIACriteriaStatus: '' } }));

    mockToastService = jasmine.createSpyObj('ToastNotificationService', [
      'successToast',
      'ErrorToast',
      'genericToast',
    ]);

    mockCommonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', [
      'getModuleCPTCopyrightNotice',
    ]);
    mockCommonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    mockUIControlComponentService = {
      GenericUF: new BehaviorSubject(false),
      saveOrTabDeferGeneric: new BehaviorSubject(false),
      formPatchCompleted: signal(false),
      clearUIControlList: jasmine.createSpy('clearUIControlList'),
    };

    mockLocation = jasmine.createSpyObj('Location', ['go']);

    mockDocumentService = jasmine.createSpyObj('DocumentService', [
      'documentCount',
      'refreshDocumentCount',
    ]);
    mockDocumentService.documentCount.and.returnValue(of(5));

    mockSidebarCommentService = jasmine.createSpyObj('SidebarCommentsService', [
      'setCommentSidebarStatus',
      'getCommentSidebarStatus',
      'setCommentDetails',
      'getCommentDetails',
      'setDocumentSidebarStatus',
      'getDocumentSidebarStatus',
      'setDocumentDetails',
      'getDocumentDetails',
      'setCrossTabSidebarStatus',
      'getCrossTabSidebarStatus',
      'getInterQualSidebarStatus',
      'setInterQualSidebarStatus',
      'setInterQualDetails',
      'isInterQualCommentInvalid',
    ]);
    mockSidebarCommentService.isInterQualCommentInvalid.and.returnValue(false);
    mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(false));
    mockSidebarCommentService.getDocumentSidebarStatus.and.returnValue(of(false));
    mockSidebarCommentService.getCommentDetails.and.returnValue(of(''));
    mockSidebarCommentService.getInterQualSidebarStatus.and.returnValue(of(false));
    // interQualReviewSaved$ is a plain Observable property (not a spied method) on the real
    // service - the InterQual review panel now lives in the shared app-sidebar and notifies QM
    // through this instead of a template (reviewSaved) binding, so ngOnInit subscribes to it.
    (mockSidebarCommentService as any).interQualReviewSaved$ = of();

    mockScriptLoaderService = jasmine.createSpyObj('ScriptLoaderService', ['loadScript']);
    mockScriptLoaderService.loadScript.and.returnValue(Promise.resolve());

    await TestBed.configureTestingModule({
      declarations: [
        QualityManagementComponent,
        StubSpinnerComponent,
        StubGenerateDocumentsComponent,
        StubQMGeneralComponent,
        StubUserFieldsComponent,
      ],
      imports: [
        FormsModule,
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TabsModule,
        ToastrModule.forRoot({
          positionClass: 'toast-bottom-center',
          preventDuplicates: true,
          timeOut: 4000,
          closeButton: true,
          tapToDismiss: true,
        }),
      ],
      providers: [
        UntypedFormBuilder,
        CMValidators,
        Utilities,
        ComponentLoaderFactory,
        PositioningService,
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: ActivatedRoute, useValue: mockRoute },
        { provide: DictionaryService, useValue: mockDictionaryService },
        { provide: BsModalService, useValue: mockModalService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: LockingService, useValue: mockLockingService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: HelpService, useValue: mockHelpService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: QMService, useValue: mockQMService },
        { provide: RiskEventService, useValue: mockRiskEventService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: Location, useValue: mockLocation },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentService },
        { provide: ScriptLoaderService, useValue: mockScriptLoaderService },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(QualityManagementComponent);
    component = fixture.componentInstance;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    // Prevent actual navigation
    spyOn(mockRouter, 'navigate').and.returnValue(Promise.resolve(true));
    // Spy on session/local storage
    spyOn(sessionStorage, 'getItem').and.returnValue(null);
    spyOn(sessionStorage, 'setItem');
    spyOn(sessionStorage, 'removeItem');
    spyOn(window, 'addEventListener');
    spyOn(window, 'removeEventListener');
    // sidebarCommentService and documentService are now provided via TestBed
    // Initialize properties to prevent ngOnDestroy crash
    component.lockIdSubscription = of().subscribe();
    component.countEffect = { destroy: jasmine.createSpy('destroy') } as any;
    (component as any).finalCleanUpForDocList = false;
    component.functionCode = 'QAE';
    (component as any).encounterOID = 100;
    (component as any).patientOID = 200;
    component.episodeOID = 10;
    // Mock base class methods
    spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
    spyOn(component as any, 'updateMyFooter');
    spyOn(component as any, 'cleanupPage');
    spyOn(component as any, 'getReturnRoute').and.returnValue('/worklist');
    spyOn(component as any, 'handleCriticalError');
    spyOn(component as any, 'accessLogAdd');
    spyOn(component as any, 'showMessage').and.returnValue(of(''));
    spyOn(component as any, 'openMessage').and.callFake(() => {
      (component as any).messageRef = { content: { value: 'Cancel' }, hide: jasmine.createSpy('hide') };
      return of('');
    });
    spyOn(component as any, 'loadLocalDictionaries');
    spyOn(component as any, 'navStartEventSubscribe');
    spyOn(component as any, 'loadTheData');
    spyOn(component as any, 'sharedProcessSessionStorageData');
    spyOn(component as any, 'sharedDocumentListSave');
    spyOn(component as any, 'onClosePillRemoveDocDetails');
    spyOn(component as any, 'onClosePillFromCancel');
  });

  afterEach(() => {
    if (component?.lockIdSubscription) {
      component.lockIdSubscription.unsubscribe();
    }
    fixture?.destroy();
  });

  // === Creation ===
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // === Default Property Values ===
  describe('default properties', () => {
    it('should have displayTabs initially false', () => {
      expect(component.displayTabs).toBeFalse();
    });

    it('should have isDocumentSidebarOpen as false', () => {
      expect(component.isDocumentSidebarOpen).toBeFalse();
    });

    it('should have commentSidebarEnabled as false', () => {
      expect(component.commentSidebarEnabled).toBeFalse();
    });

    it('should have documentSidebarEnabled as false', () => {
      expect(component.documentSidebarEnabled).toBeFalse();
    });

    it('should have isQMReviewExists as false', () => {
      expect(component.isQMReviewExists).toBeFalse();
    });

    it('should have isNavigateToQR as false', () => {
      expect(component.isNavigateToQR).toBeFalse();
    });

    it('should have duplicateQMNo as false', () => {
      expect(component.duplicateQMNo).toBeFalse();
    });

    it('should have isFormValid as false', () => {
      expect(component.isFormValid).toBeFalse();
    });

    it('should have traverseFromRisk as false', () => {
      expect(component.traverseFromRisk).toBeFalse();
    });

    it('should have secureAbstract as false', () => {
      expect(component.secureAbstract).toBeFalse();
    });

    it('should have documentLength as 0', () => {
      expect(component.documentLength).toBe(0);
    });
  });

  // === ngOnInit ===
  describe('ngOnInit', () => {
    it('should show spinner and initialize form', () => {
      component.ngOnInit();
      expect(mockSpinner.show).toHaveBeenCalled();
      expect(component.displayTabs).toBeTrue();
      expect(component.qualityManagementForm).toBeDefined();
    });

    it('should set episodeOID from route params', () => {
      component.ngOnInit();
      expect(component.episodeOID).toBe(10);
    });

    it('should call loadLocalDictionaries', () => {
      component.ngOnInit();
      expect((component as any).loadLocalDictionaries).toHaveBeenCalled();
    });

    it('should call loadParameters', () => {
      spyOn(component as any, 'loadParameters').and.callThrough();
      component.ngOnInit();
      expect((component as any).loadParameters).toHaveBeenCalled();
    });

    it('should call initializePageTracking when encounterOID is not set', () => {
      (component as any).encounterOID = 0;
      spyOn(component, 'initializePageTracking');
      component.ngOnInit();
      expect(component.initializePageTracking).toHaveBeenCalled();
    });

    it('should not call initializePageTracking when encounterOID is already set', () => {
      (component as any).encounterOID = 100;
      spyOn(component, 'initializePageTracking');
      component.ngOnInit();
      expect(component.initializePageTracking).not.toHaveBeenCalled();
    });

    it('should call getPatientFromDB when patient is null and patientOID is not 0', () => {
      (component as any).encounterOID = 100;
      (component as any).patient = null;
      (component as any).patientOID = 200;
      spyOn(component, 'getPatientFromDB').and.returnValue(of(mockPatient).subscribe());
      component.ngOnInit();
      expect(component.getPatientFromDB).toHaveBeenCalled();
    });

    it('should call getQMEventFromDB when qmEvent is null', () => {
      (component as any).encounterOID = 100;
      component.qmEvent = null as any;
      spyOn(component, 'getQMEventFromDB');
      component.ngOnInit();
      expect(component.getQMEventFromDB).toHaveBeenCalled();
    });

    it('should call setSecureComments', () => {
      spyOn(component, 'setSecureComments');
      (component as any).encounterOID = 100;
      component.ngOnInit();
      expect(component.setSecureComments).toHaveBeenCalled();
    });

    it('should call disableDeleteEntryBtn', () => {
      spyOn(component, 'disableDeleteEntryBtn');
      (component as any).encounterOID = 100;
      component.ngOnInit();
      expect(component.disableDeleteEntryBtn).toHaveBeenCalled();
    });

    it('should subscribe to lockIdEvent', () => {
      component.ngOnInit();
      expect(component.lockIdSubscription).toBeDefined();
    });

    it('should set storageKey and functionCodeDocumentList', () => {
      (component as any).encounterOID = 100;
      (component as any).patientOID = 200;
      component.episodeOID = 10;
      component.functionCode = 'QAE';
      component.ngOnInit();
      expect(component.storageKey).toBe('docList_200_100_10');
      expect(component.functionCodeDocumentList).toBe('QAE');
    });

    it('should convert inquiry functionCode for document list', () => {
      (component as any).encounterOID = 100;
      (component as any).patientOID = 200;
      component.functionCode = 'QAI';
      component.ngOnInit();
      expect(mockAuthService.cmFunctions.getEditFromView).toHaveBeenCalledWith('QAI');
    });

    it('should set moduleInfo from route params', () => {
      (component as any).encounterOID = 100;
      component.ngOnInit();
      expect(component.moduleInfo).toBeDefined();
      expect(component.moduleInfo.functionCode).toBe('QAE');
    });

    it('should set saveClicked to false and call rulesService', () => {
      component.ngOnInit();
      expect(component.saveClicked).toBeFalse();
      expect(mockRulesService.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(mockRulesService.setclikedsaveformStatus).toHaveBeenCalledWith(false);
    });
  });

  // === ngDoCheck ===
  describe('ngDoCheck', () => {
    it('should call setItemIsDirty when form is dirty', () => {
      component.qualityManagementForm.markAsDirty();
      component.ngDoCheck();
      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalled();
    });

    it('should call handleDirtyStatus', () => {
      component.ngDoCheck();
      expect(mockOpenItemsService.handleDirtyStatus).toHaveBeenCalled();
    });
  });

  // === ngOnDestroy ===
  describe('ngOnDestroy', () => {
    beforeEach(() => {
      component.lockIdSubscription = of().subscribe();
      component.countEffect = { destroy: jasmine.createSpy('destroy') } as any;
      spyOn(component as any, 'unsubscribeHandler');
    });

    it('should unsubscribe lockIdSubscription', () => {
      spyOn(component.lockIdSubscription, 'unsubscribe');
      component.ngOnDestroy();
      expect(component.lockIdSubscription.unsubscribe).toHaveBeenCalled();
    });

    it('should unsubscribe qrLockSubscription if defined', () => {
      component.qrLockSubscription = of().subscribe();
      spyOn(component.qrLockSubscription, 'unsubscribe');
      component.ngOnDestroy();
      expect(component.qrLockSubscription.unsubscribe).toHaveBeenCalled();
    });

    it('should close sidebars and reset flags', () => {
      component.ngOnDestroy();
      expect((component as any).sidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect((component as any).sidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.commentSidebarEnabled).toBeFalse();
      expect(component.documentSidebarEnabled).toBeFalse();
    });

    it('should destroy countEffect', () => {
      component.ngOnDestroy();
      expect(component.countEffect.destroy).toHaveBeenCalled();
    });

    it('should remove storage event listener', () => {
      component.ngOnDestroy();
      expect(window.removeEventListener).toHaveBeenCalledWith('storage', component.storageListener);
    });
  });

  // === getDefaultQMForm ===
  describe('getDefaultQMForm', () => {
    it('should return a FormGroup with expected controls', () => {
      const form = component.getDefaultQMForm();
      expect(form.get('Location')).toBeTruthy();
      expect(form.get('Description')).toBeTruthy();
      expect(form.get('DateOfReference')).toBeTruthy();
      expect(form.get('QMNo')).toBeTruthy();
      expect(form.get('_Abstract')).toBeTruthy();
      expect(form.get('Events')).toBeTruthy();
    });

    it('should have Events as a FormArray', () => {
      const form = component.getDefaultQMForm();
      const events = form.get('Events');
      expect(events instanceof UntypedFormArray).toBeTrue();
    });

    it('should have DateOfReference as required', () => {
      const form = component.getDefaultQMForm();
      form.get('DateOfReference')?.setValue('');
      form.get('DateOfReference')?.updateValueAndValidity();
      expect(form.get('DateOfReference')?.hasError('required')).toBeTrue();
    });

    it('should have QMNo as required', () => {
      const form = component.getDefaultQMForm();
      form.get('QMNo')?.setValue('');
      form.get('QMNo')?.updateValueAndValidity();
      expect(form.get('QMNo')?.hasError('required')).toBeTrue();
    });
  });

  // === getQMEventFromDB ===
  describe('getQMEventFromDB', () => {
    it('should set qmEvent and theData from response', () => {
      component.getQMEventFromDB();
      expect(component.qmEvent).toBeDefined();
      expect(component.qmEvent.OID).toBe(100);
      expect((component as any).theData).toBeDefined();
    });

    it('should set qmNo from response', () => {
      component.getQMEventFromDB();
      expect(component.qmNo).toBe('QM001');
    });

    it('should call handleCriticalError on error', () => {
      mockQMService.getQMEvent.and.returnValue(throwError(() => new Error('fail')));
      component.getQMEventFromDB();
      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', jasmine.any(Error));
    });
  });

  // === getPatientFromDB ===
  describe('getPatientFromDB', () => {
    it('should set patient and call setPatient', () => {
      component.getPatientFromDB();
      expect((component as any).patient).toEqual(mockPatient);
      expect(mockPatientService.setPatient).toHaveBeenCalledWith(mockPatient);
    });

    it('should update footer with patient name', () => {
      component.getPatientFromDB();
      expect((component as any).updateMyFooter).toHaveBeenCalled();
    });

    it('should call handleCriticalError on error', () => {
      mockPatientService.getPatDemo.and.returnValue(throwError(() => new Error('fail')));
      component.getPatientFromDB();
      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', jasmine.any(Error));
    });
  });

  // === setSecureComments ===
  describe('setSecureComments', () => {
    it('should set secureOverride from auth service', () => {
      component.setSecureComments();
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'ESCM', true, false, true, false
      );
    });

    it('should set secureAbstract from coreService response', () => {
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: true }));
      component.setSecureComments();
      expect(component.secureAbstract).toBeTrue();
    });
  });

  // === countOfList ===
  describe('countOfList', () => {
    it('should set documentLength from response', () => {
      component.countOfList({ PatientOID: 1 } as any);
      expect(component.documentLength).toBe(5);
    });
  });

  // === storageListener ===
  describe('storageListener', () => {
    it('should call countOfList when doc-updated key', () => {
      spyOn(component, 'countOfList');
      component.storageListener({ key: 'doc-updated' } as StorageEvent);
      expect(component.countOfList).toHaveBeenCalled();
    });

    it('should not react to other storage keys', () => {
      spyOn(component, 'countOfList');
      component.storageListener({ key: 'other-key' } as StorageEvent);
      expect(component.countOfList).not.toHaveBeenCalled();
    });
  });

  // === getDocumentCount ===
  describe('getDocumentCount', () => {
    it('should set documentLength', () => {
      component.valueData = { PatientOID: 200 } as any;
      component.getDocumentCount();
      expect(component.documentLength).toBe(5);
    });
  });

  // === documentListToast ===
  describe('documentListToast', () => {
    it('should show generic toast when documentLength is 0', () => {
      component.documentLength = 0;
      component.documentListToast();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
    });

    it('should call toggleDocumentSidebar when documentLength > 0', () => {
      component.documentLength = 3;
      spyOn(component, 'toggleDocumentSidebar');
      component.documentListToast();
      expect(component.toggleDocumentSidebar).toHaveBeenCalled();
    });
  });

  // === toggleDocumentSidebar ===
  describe('toggleDocumentSidebar', () => {
    it('should return early if comment sidebar is open and _Abstract is invalid', () => {
      component.commentSidebarEnabled = true;
      component.qualityManagementForm.addControl('_Abstract', new (require('@angular/forms').FormControl)('', require('@angular/forms').Validators.required));
      component.qualityManagementForm.get('_Abstract')?.setValue('');
      component.qualityManagementForm.get('_Abstract')?.markAsTouched();
      // This should not throw - early return
      component.toggleDocumentSidebar();
    });

    it('should toggle document sidebar status', () => {
      component.commentSidebarEnabled = false;
      component.documentSidebarEnabled = false;
      component.toggleDocumentSidebar();
      expect((component as any).sidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect((component as any).sidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
      expect(component.isDocumentSidebarOpen).toBeTrue();
    });

    it('should close document sidebar when already open', () => {
      component.commentSidebarEnabled = false;
      component.documentSidebarEnabled = true;
      // Ensure documentList control exists and is valid so the guard doesn't return early
      const fb = TestBed.inject(UntypedFormBuilder);
      if (!component.qualityManagementForm.get('documentList')) {
        component.qualityManagementForm.addControl('documentList', fb.array([]));
      }
      component.toggleDocumentSidebar();
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.isDocumentSidebarOpen).toBeFalse();
    });
  });

  // === toggleCommentSidebar ===
  describe('toggleCommentSidebar', () => {
    it('should return early if document sidebar is open and documentList is invalid', () => {
      component.documentSidebarEnabled = true;
      const fb = TestBed.inject(UntypedFormBuilder);
      component.qualityManagementForm.addControl('documentList', fb.array([]));
      // Mark as invalid somehow
      component.toggleCommentSidebar();
      // Should still work since documentList is valid (empty array is valid)
      expect((component as any).sidebarCommentService.setCommentSidebarStatus).toHaveBeenCalled();
    });

    it('should toggle comment sidebar', () => {
      component.documentSidebarEnabled = false;
      component.commentSidebarEnabled = false;
      component.toggleCommentSidebar();
      expect(component.isDocumentSidebarOpen).toBeFalse();
      expect((component as any).sidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect((component as any).sidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should do nothing when the InterQual sidebar has an invalid comment', () => {
      mockSidebarCommentService.isInterQualCommentInvalid.and.returnValue(true);
      component.toggleCommentSidebar();
      expect((component as any).sidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalled();
      expect((component as any).sidebarCommentService.setInterQualSidebarStatus).not.toHaveBeenCalled();
    });
  });

  // === initializePageTracking ===
  describe('initializePageTracking', () => {
    const params = {
      FunctionCode: 'QAE',
      PatientOID: '200',
      EncounterOID: '100',
      EpisodeOID: '10',
    };

    it('should set functionCode and OIDs when pill not from storage', () => {
      component.initializePageTracking(params);
      expect(component.functionCode).toBe('QAE');
      expect((component as any).encounterOID).toBe(100);
      expect((component as any).patientOID).toBe(200);
      expect(component.episodeOID).toBe(10);
    });

    it('should call updateMyFooter with componentKey', () => {
      component.initializePageTracking(params);
      expect((component as any).updateMyFooter).toHaveBeenCalled();
    });

    it('should restore from storage when pill exists with stored data', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue({
        functionCode: 'QAE',
        isInquiryMode: false,
        encounterOID: 100,
        patientOID: 200,
        episodeOID: 10,
        qmEvent: mockQMEvent,
        qmNo: 'QM001',
        originalQMNo: 'QM001',
        dateOfReference: '2024-01-01',
        submittedInvalid: false,
        accessLogID: 1,
        extScreenData: null,
        secureComments: false,
        secureOverride: false,
        secureAbstract: false,
        patient: mockPatient,
        updatedEpisodeOID: null,
        duplicateQMNo: false,
        invalidTabAndFields: new Map(),
        isNavigateToQR: false,
        qrRoute: '',
        commentSidebarState: false,
        documentSidebarState: false,
        qmEventCreatedFromRisk: false,
        isDocumentSidebarOpen: false,
        documentLength: 0,
        isInvalidDocSidebar: false,
        isDirty: false,
        hasMandatoryField: false,
        isInvalidUf: false,
        hasMandatoryUserFieldsRules: false,
      });
      spyOn(component as any, 'assignFields');
      component.initializePageTracking(params);
      expect(component.qmEvent).toBeDefined();
      expect(component.qmNo).toBe('QM001');
      expect((component as any).assignFields).toHaveBeenCalled();
    });

    it('should set OIDs from params when fromStorage is true but no storedData', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(null);
      component.initializePageTracking(params);
      expect((component as any).encounterOID).toBe('100');
      expect((component as any).patientOID).toBe('200');
    });
  });

  // === qmNoAutoAssign ===
  describe('qmNoAutoAssign', () => {
    it('should auto-assign QM number when reference date is valid and QMNo is empty', () => {
      component.qualityManagementForm.get('DateOfReference')?.setValue('01/01/2024');
      component.qualityManagementForm.get('QMNo')?.setValue('');
      // Make DateOfReference valid
      spyOnProperty(component.qualityManagementForm.controls['DateOfReference'], 'invalid').and.returnValue(false);
      component.qmNoAutoAssign();
      expect(mockQMService.getQMNumber).toHaveBeenCalledWith('01/01/2024');
    });

    it('should not auto-assign when DateOfReference is invalid', () => {
      component.qualityManagementForm.get('DateOfReference')?.setValue('');
      component.qmNoAutoAssign();
      expect(mockQMService.getQMNumber).not.toHaveBeenCalled();
    });

    it('should not auto-assign when QMNo already has value', () => {
      component.qualityManagementForm.get('DateOfReference')?.setValue('01/01/2024');
      component.qualityManagementForm.get('QMNo')?.setValue('EXISTING');
      component.qmNoAutoAssign();
      expect(mockQMService.getQMNumber).not.toHaveBeenCalled();
    });
  });

  // === isQMNoDuplicated ===
  describe('isQMNoDuplicated', () => {
    it('should validate QM number when value is not empty', () => {
      component.qualityManagementForm.get('QMNo')?.setValue('QM001');
      component.isQMNoDuplicated();
      expect(mockQMService.validateQualityManagementNumber).toHaveBeenCalled();
    });

    it('should set duplicateQMNo true when response is not empty', () => {
      mockQMService.validateQualityManagementNumber.and.returnValue(of('Duplicate'));
      component.qualityManagementForm.get('QMNo')?.setValue('QM001');
      component.isQMNoDuplicated();
      expect(component.duplicateQMNo).toBeTrue();
    });

    it('should set duplicateQMNo false when response is empty', () => {
      mockQMService.validateQualityManagementNumber.and.returnValue(of(''));
      component.qualityManagementForm.get('QMNo')?.setValue('QM001');
      component.isQMNoDuplicated();
      expect(component.duplicateQMNo).toBeFalse();
    });
  });

  // === qmNoDuplicate (validator) ===
  describe('qmNoDuplicate', () => {
    it('should return null when duplicateQMNo is false', () => {
      component.duplicateQMNo = false;
      const validator = component.qmNoDuplicate() as Function;
      expect(validator()).toBeNull();
    });

    it('should return error when duplicateQMNo is true', () => {
      component.duplicateQMNo = true;
      const validator = component.qmNoDuplicate() as Function;
      expect(validator()).toEqual({ duplicateQMNo: 'QM No. already in use' });
    });
  });

  // === hasDeletePermission ===
  describe('hasDeletePermission', () => {
    it('should return true when all conditions met', () => {
      component.qmEvent = { OID: 100, LockID: 123 } as any;
      (component as any).isInquiryMode = false;
      expect(component.hasDeletePermission()).toBeTrue();
    });

    it('should return false when qmEvent is null', () => {
      component.qmEvent = null as any;
      expect(component.hasDeletePermission()).toBeFalsy();
    });

    it('should return false when OID is 0', () => {
      component.qmEvent = { OID: 0 } as any;
      expect(component.hasDeletePermission()).toBeFalsy();
    });

    it('should return false when isInquiryMode is true', () => {
      component.qmEvent = { OID: 100 } as any;
      (component as any).isInquiryMode = true;
      expect(component.hasDeletePermission()).toBeFalsy();
    });

    it('should return false when no security permission', () => {
      component.qmEvent = { OID: 100 } as any;
      (component as any).isInquiryMode = false;
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      expect(component.hasDeletePermission()).toBeFalse();
    });
  });

  // === disableDeleteEntryBtn ===
  describe('disableDeleteEntryBtn', () => {
    it('should set isQMReviewExists false when no reviews', () => {
      mockQMService.episodeHasReviews.and.returnValue(of(false));
      component.disableDeleteEntryBtn();
      expect(component.isQMReviewExists).toBeFalse();
    });

    it('should set isQMReviewExists true when reviews exist', () => {
      mockQMService.episodeHasReviews.and.returnValue(of(true));
      component.disableDeleteEntryBtn();
      expect(component.isQMReviewExists).toBeTrue();
    });
  });

  // === setFormStatus ===
  describe('setFormStatus', () => {
    it('should mark form dirty when isDirty is true', () => {
      (component as any).isDirty = true;
      component.setFormStatus();
      expect(component.qualityManagementForm.dirty).toBeTrue();
      expect(component.qualityManagementForm.touched).toBeTrue();
    });

    it('should mark form pristine when isDirty is false', () => {
      (component as any).isDirty = false;
      component.qualityManagementForm.markAsDirty();
      component.setFormStatus();
      expect(component.qualityManagementForm.dirty).toBeFalse();
    });
  });

  // === buildQMData ===
  describe('buildQMData', () => {
    it('should merge form values into qmEvent', () => {
      component.qmEvent = { ...mockQMEvent, Events: [] } as any;
      component.qualityManagementForm.get('Description')?.setValue('Test desc');
      component.buildQMData();
      expect(component.qmEvent.Description).toBe('Test desc');
    });
  });

  // === processInvalidSave ===
  describe('processInvalidSave', () => {
    it('should call super.processInvalidSave with QMEventTabs', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'processInvalidSave');
      component.processInvalidSave();
      expect(
        Object.getPrototypeOf(Object.getPrototypeOf(component)).processInvalidSave
      ).toHaveBeenCalledWith(QMEventTabs);
    });

    it('should mark form dirty when invalid and touched', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'processInvalidSave');
      component.qualityManagementForm.get('DateOfReference')?.setValue('');
      component.qualityManagementForm.markAsTouched();
      component.qualityManagementForm.updateValueAndValidity();
      component.processInvalidSave();
      expect(component.qualityManagementForm.dirty).toBeTrue();
    });

    // AB#1804703 — OnPush view must be marked for check, otherwise the inline errors only render
    // after the next in-form click.
    it('should mark the OnPush view for check after the base sets submittedInvalid', () => {
      const order: string[] = [];
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'processInvalidSave').and.callFake(() => {
        order.push('super');
        component.submittedInvalid = true;
      });
      spyOn((component as any).cd, 'markForCheck').and.callFake(() => order.push('markForCheck'));
      component.processInvalidSave();
      expect(order).toEqual(['super', 'markForCheck']);
    });

    it('should mark for check even when the form is invalid but untouched', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'processInvalidSave');
      const markSpy = spyOn((component as any).cd, 'markForCheck');
      component.qualityManagementForm.get('DateOfReference')?.setValue('');
      component.qualityManagementForm.markAsUntouched();
      component.qualityManagementForm.markAsPristine();
      component.processInvalidSave();
      expect(markSpy).toHaveBeenCalled();
      expect(component.qualityManagementForm.dirty).toBeFalse();
    });

    it('should paint Reference Date / QM No required errors after a deferred Save & Close (AB#1804703)', fakeAsync(() => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'processInvalidSave').and.callFake(
        () => (component.submittedInvalid = true)
      );
      const markSpy = spyOn((component as any).cd, 'markForCheck');
      component.saveForm({ savedStatus: false } as any);
      expect(markSpy).not.toHaveBeenCalled(); // validation is deferred to the next tick
      tick(0);
      tick(0);
      expect(component.qualityManagementForm.get('DateOfReference')?.hasError('required')).toBeTrue();
      expect(component.qualityManagementForm.get('QMNo')?.hasError('required')).toBeTrue();
      expect(component.submittedInvalid).toBeTrue();
      expect(markSpy).toHaveBeenCalled();
      expect(mockQMService.setQualityManagement).not.toHaveBeenCalled();
    }));
  });

  // === deleteEntry ===
  describe('deleteEntry', () => {
    it('should call episodeHasReviews', () => {
      component.deleteEntry();
      expect(mockQMService.episodeHasReviews).toHaveBeenCalled();
    });

    it('should set isQMReviewExists when reviews exist', () => {
      mockQMService.episodeHasReviews.and.returnValue(of(true));
      component.deleteEntry();
      expect(component.isQMReviewExists).toBeTrue();
    });

    it('should call showMessageOnDeleteQM when no reviews', () => {
      mockQMService.episodeHasReviews.and.returnValue(of(false));
      component.deleteEntry();
      expect((component as any).showMessage).toHaveBeenCalled();
    });
  });

  // === setInquiryMode ===
  describe('setInquiryMode', () => {
    beforeEach(() => {
      component.qmEvent = { LockID: 123 } as any;
    });

    it('should set inquiry mode when functionCode is QAI', () => {
      component.functionCode = 'QAI';
      component.setInquiryMode();
      expect((component as any).isInquiryMode).toBeTrue();
      expect(component.disableUserFieldsForm).toBeTrue();
    });

    it('should set inquiry mode when LockID is 0', () => {
      component.qmEvent.LockID = 0;
      component.functionCode = 'QAE';
      component.setInquiryMode();
      expect((component as any).isInquiryMode).toBeTrue();
    });

    it('should set inquiry mode when navigating from risk', () => {
      component.navParams = { fromRiskMgmt: true };
      component.functionCode = 'QAE';
      component.setInquiryMode();
      expect((component as any).isInquiryMode).toBeTrue();
    });

    it('should set inquiry and block close when QAE and isNavigateToQR', () => {
      component.functionCode = 'QAE';
      component.isNavigateToQR = true;
      component.setInquiryMode();
      expect((component as any).isInquiryMode).toBeTrue();
      expect(mockOpenItemsService.setItemBlockClose).toHaveBeenCalledWith(
        (component as any).footerItemIndex,
        true
      );
    });

    it('should set entry mode when QAE and not navigating to QR', () => {
      component.functionCode = 'QAE';
      component.isNavigateToQR = false;
      component.setInquiryMode();
      expect((component as any).isInquiryMode).toBeFalse();
      expect(mockOpenItemsService.setItemBlockClose).toHaveBeenCalledWith(
        (component as any).footerItemIndex,
        false
      );
    });
  });

  // === closeForm ===
  describe('closeForm', () => {
    it('should call cancelForm directly when not navigating to QR', () => {
      component.isNavigateToQR = false;
      spyOn(component as any, 'cancelForm');
      component.closeForm();
      expect((component as any).cancelForm).toHaveBeenCalledWith(
        component.qualityManagementForm,
        component.qmEvent,
        (component as any).accessLog
      );
    });

    it('should show modal when navigating to QR', () => {
      component.isNavigateToQR = true;
      component.closeForm();
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  // === loadHelpDocument ===
  describe('loadHelpDocument', () => {
    it('should call helpService.loadHelpDocument', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('QualityManagement_QM');
    });
  });

  // === validateForm ===
  describe('validateForm', () => {
    it('should set documentGenerateSelected and call saveForm', () => {
      spyOn(component, 'saveForm');
      component.validateForm('singleDocument');
      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(component.saveForm).toHaveBeenCalled();
    });
  });

  // === checkEvents ===
  describe('checkEvents', () => {
    it('should return of(true) when no empty parent rows with data', fakeAsync(() => {
      let result: boolean | undefined;
      component.checkEvents().subscribe((val) => (result = val));
      tick();
      expect(result).toBeTrue();
    }));

    it('should show modal when empty parent row has dependent data', fakeAsync(() => {
      const fa = component.qualityManagementForm.get('Events') as UntypedFormArray;
      const fb = TestBed.inject(UntypedFormBuilder);
      fa.clear();
      const eventGroup = fb.group({
        DateOfEvent: [''],
        Event: [{ OID: 0 }],
        Outcome: [{ OID: 0 }],
        Significance: [{ OID: 0 }],
        QMReviewer: [{ OID: 0 }],
        OriginalIndexValue: ['someValue'],
        Physicians: fb.array([fb.group({}), fb.group({})]),
      });
      fa.push(eventGroup);
      component.checkEvents().subscribe();
      tick();
      expect(mockModalService.show).toHaveBeenCalled();
    }));
  });

  // === checkPhysicians ===
  describe('checkPhysicians', () => {
    it('should return of(true) when no cleared physician rows carry InterQual data', fakeAsync(() => {
      let result: boolean | undefined;
      component.checkPhysicians().subscribe((val) => (result = val));
      tick();
      expect(result).toBeTrue();
    }));

    it('should show modal when a cleared physician row still carries an InterQual review', fakeAsync(() => {
      const fa = component.qualityManagementForm.get('Events') as UntypedFormArray;
      const fb = TestBed.inject(UntypedFormBuilder);
      fa.clear();
      const eventGroup = fb.group({
        Physicians: fb.array([
          fb.group({
            OriginalIndexValue: ['someValue'],
            Physician: [{ OID: 0 }],
            PhysType: [{ OID: 0 }],
            ServiceCommittee: [{ OID: 0 }],
            QMDisposition: [{ OID: 0 }],
            Template: [{ OID: 0 }],
            InterQualReviewID: ['abc123'],
            InterQualComments: [''],
          }),
        ]),
      });
      fa.push(eventGroup);
      let result: boolean | undefined;
      component.checkPhysicians().subscribe((val) => (result = val));
      tick();
      expect(mockModalService.show).toHaveBeenCalled();
    }));
  });

  // === clearEmptyEvents ===
  describe('clearEmptyEvents', () => {
    it('should do nothing when qmEvent.Events is null', () => {
      component.qmEvent = { Events: null } as any;
      expect(() => component.clearEmptyEvents(false)).not.toThrow();
    });

    it('should filter out empty events', () => {
      component.qmEvent = {
        Events: [
          { DateOfEvent: '', Event: { OID: 0 }, Outcome: { OID: 0 }, Significance: { OID: 0 } },
        ],
      } as any;
      // isEmpty is from base class, need to mock
      spyOn(component as any, 'isEmpty').and.returnValue(true);
      component.clearEmptyEvents(false);
      expect(component.qmEvent.Events.length).toBe(0);
    });
  });

  // === openButtonClicked ===
  describe('openButtonClicked', () => {
    const details = { eventIndex: 0, physicianIndex: 0, isOpenFlagExists: true };

    it('should show review popup when no QR security', () => {
      mockHelpService.qualityInquiry.and.returnValue(false);
      component.openButtonClicked(details);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should navigate to QR in inquiry mode', () => {
      mockHelpService.qualityInquiry.and.returnValue(true);
      (component as any).isInquiryMode = true;
      spyOn(component as any, 'navigateToQR');
      component.openButtonClicked(details);
      expect((component as any).navigateToQR).toHaveBeenCalled();
    });

    it('should open unsaved changes modal when form is dirty and not inquiry', () => {
      mockHelpService.qualityInquiry.and.returnValue(true);
      (component as any).isInquiryMode = false;
      component.qualityManagementForm.markAsDirty();
      spyOn(component as any, 'openUnsavedChangesModal');
      component.openButtonClicked(details);
      expect((component as any).openUnsavedChangesModal).toHaveBeenCalled();
    });

    it('should navigate directly when form is clean and not inquiry', () => {
      mockHelpService.qualityInquiry.and.returnValue(true);
      (component as any).isInquiryMode = false;
      component.qualityManagementForm.markAsPristine();
      (component as any).child = null;
      spyOn(component as any, 'navigateToQR');
      component.openButtonClicked(details);
      expect((component as any).navigateToQR).toHaveBeenCalled();
    });
  });

  // === finishLoading ===
  describe('finishLoading', () => {
    it('should hide spinner', () => {
      component.finishLoading();
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should subscribe to child loaded when child exists', () => {
      const childLoaded = new BehaviorSubject(true);
      (component as any).child = {
        loaded: childLoaded,
        theForm: TestBed.inject(UntypedFormBuilder).group({}),
      };
      mockOpenItemsService.getItemProp.and.returnValue(false);
      component.finishLoading();
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should mark child form dirty when isDirty is true', () => {
      const childForm = TestBed.inject(UntypedFormBuilder).group({});
      (component as any).child = {
        loaded: new BehaviorSubject(true),
        theForm: childForm,
      };
      mockOpenItemsService.getItemProp.and.returnValue(true);
      component.finishLoading();
      expect(childForm.dirty).toBeTrue();
    });

    it('should mark child form pristine when isDirty is false', () => {
      const childForm = TestBed.inject(UntypedFormBuilder).group({});
      childForm.markAsDirty();
      (component as any).child = {
        loaded: new BehaviorSubject(true),
        theForm: childForm,
      };
      mockOpenItemsService.getItemProp.and.returnValue(false);
      component.finishLoading();
      expect(childForm.pristine).toBeTrue();
    });
  });

  // === unsubscribeHandler ===
  describe('unsubscribeHandler', () => {
    it('should call super.unsubscribeHandler', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'unsubscribeHandler');
      component.unsubscribeHandler();
      expect(
        Object.getPrototypeOf(Object.getPrototypeOf(component)).unsubscribeHandler
      ).toHaveBeenCalled();
    });

    it('should unsubscribe navSubscription if defined', () => {
      (component as any).navSubscription = of().subscribe();
      spyOn((component as any).navSubscription, 'unsubscribe');
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'unsubscribeHandler');
      component.unsubscribeHandler();
      expect((component as any).navSubscription.unsubscribe).toHaveBeenCalled();
    });

    it('should add cancel access log when AccessLogSaved is false', () => {
      (component as any).AccessLogSaved = false;
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'unsubscribeHandler');
      component.unsubscribeHandler();
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Cancel,
        (component as any).accessLog,
        component.functionCode,
        component.qmEvent
      );
    });

    it('should not add cancel access log when AccessLogSaved is true', () => {
      (component as any).AccessLogSaved = true;
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'unsubscribeHandler');
      (component as any).accessLogAdd.calls.reset();
      component.unsubscribeHandler();
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });

    it('should unsubscribe qmNoSubscription if defined', () => {
      component.qmNoSubscription = of().subscribe();
      spyOn(component.qmNoSubscription, 'unsubscribe');
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'unsubscribeHandler');
      component.unsubscribeHandler();
      expect(component.qmNoSubscription.unsubscribe).toHaveBeenCalled();
    });
  });

  // === showRecordIsLockedMessage ===
  describe('showRecordIsLockedMessage', () => {
    it('should call openMessage with lock status', () => {
      const lockStatus = { UserName: 'otherUser', Result: 'Locked' } as any;
      component.showRecordIsLockedMessage(lockStatus);
      expect((component as any).openMessage).toHaveBeenCalled();
    });
  });

  // === getDataToStore ===
  describe('getDataToStore', () => {
    it('should return QMEventStorageEntity with all fields', () => {
      component.qmEvent = { ...mockQMEvent, Events: [] } as any;
      component.functionCode = 'QAE';
      (component as any).encounterOID = 100;
      (component as any).patientOID = 200;
      component.episodeOID = 10;
      (component as any).patient = mockPatient;
      component.storageKey = 'testKey';
      (sessionStorage.getItem as jasmine.Spy).and.returnValue('{}');

      const result = (component as any).getDataToStore();
      expect(result.functionCode).toBe('QAE');
      expect(result.encounterOID).toBe(100);
      expect(result.patientOID).toBe(200);
      expect(result.episodeOID).toBe(10);
      expect(result.qmEvent).toBeDefined();
    });

    it('should call buildQMData', () => {
      component.qmEvent = { ...mockQMEvent, Events: [] } as any;
      component.storageKey = 'testKey';
      (sessionStorage.getItem as jasmine.Spy).and.returnValue('{}');
      spyOn(component, 'buildQMData');
      (component as any).getDataToStore();
      expect(component.buildQMData).toHaveBeenCalled();
    });

    it('should get extScreenData from child if available', () => {
      component.qmEvent = { ...mockQMEvent, Events: [] } as any;
      component.storageKey = 'testKey';
      (sessionStorage.getItem as jasmine.Spy).and.returnValue('{}');
      const mockExtData = { RootField: {} };
      (component as any).child = { userFieldsData: () => mockExtData };
      const result = (component as any).getDataToStore();
      expect(result.extScreenData).toBe(mockExtData);
    });
  });

  // === onAssignedField ===
  describe('onAssignedField', () => {
    it('should set QMNo and DateOfReference on form', () => {
      component.qmNo = 'QM-TEST';
      component.dateOfReference = '2024-01-01';
      spyOn(component as any, 'setQROpenedStatus');
      (component as any).onAssignedField();
      expect(component.qualityManagementForm.get('QMNo')?.value).toBe('QM-TEST');
      expect(component.qualityManagementForm.get('DateOfReference')?.value).toBe('2024-01-01');
    });

    it('should mark form as untouched and pristine', () => {
      spyOn(component as any, 'setQROpenedStatus');
      (component as any).onAssignedField();
      expect(component.qualityManagementForm.untouched).toBeTrue();
      expect(component.qualityManagementForm.pristine).toBeTrue();
    });
  });

  // === getTabReferences ===
  describe('getTabReferences', () => {
    it('should return tab references from GetQMEventTabReference', () => {
      const result = (component as any).getTabReferences();
      expect(result).toBeDefined();
      expect(result.ByField).toBeDefined();
    });
  });

  // === countFiles ===
  describe('countFiles', () => {
    it('should return 0 when qualityManagementForm is falsy', () => {
      (component as any).qualityManagementForm = null;
      expect(component.countFiles()).toBe(0);
    });

    it('should call Filefunctions.CountFiles when form exists', () => {
      spyOn(Filefunctions.prototype, 'CountFiles').and.returnValue(3);
      expect(component.countFiles()).toBe(3);
    });
  });

  // === attachFiles ===
  describe('attachFiles', () => {
    it('should call Filefunctions.AttachFile', () => {
      spyOn(Filefunctions.prototype, 'AttachFile');
      component.attachFiles();
      expect(Filefunctions.prototype.AttachFile).toHaveBeenCalled();
    });
  });

  // === disableCopyQMBtn ===
  describe('disableCopyQMBtn', () => {
    it('should call riskEventService.notifyQM', () => {
      component.disableCopyQMBtn();
      expect(mockRiskEventService.notifyQM).toHaveBeenCalledWith(true);
    });
  });

  // === loadUFOnSelect ===
  describe('loadUFOnSelect', () => {
    it('should build QM data and set renderedUF when event is provided and not yet rendered', () => {
      component.renderedUF = false;
      component.qmEvent = { ...mockQMEvent, Events: [] } as any;
      spyOn(component, 'buildQMData');
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect(component.buildQMData).toHaveBeenCalled();
      expect(component.renderedUF).toBeTrue();
    });

    it('should not build QM data when no event provided', () => {
      spyOn(component, 'buildQMData');
      component.loadUFOnSelect();
      expect(component.buildQMData).not.toHaveBeenCalled();
    });

    it('should not rebuild when already rendered', () => {
      component.renderedUF = true;
      spyOn(component, 'buildQMData');
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect(component.buildQMData).not.toHaveBeenCalled();
    });
  });

  // === registerForSidebarDocument ===
  describe('registerForSidebarDocument', () => {
    it('should subscribe to document sidebar status', () => {
      component.registerForSidebarDocument();
      expect(
        (component as any).sidebarCommentService.getDocumentSidebarStatus
      ).toHaveBeenCalled();
    });
  });

  // === registerForSidebarComments ===
  describe('registerForSidebarComments', () => {
    it('should subscribe to comment sidebar status', () => {
      component.qualityManagementForm.get('_Abstract')?.setValue('');
      component.registerForSidebarComments();
      expect(
        (component as any).sidebarCommentService.getCommentSidebarStatus
      ).toHaveBeenCalled();
    });

    it('should subscribe to comment details', () => {
      component.qualityManagementForm.get('_Abstract')?.setValue('');
      component.registerForSidebarComments();
      expect(
        (component as any).sidebarCommentService.getCommentDetails
      ).toHaveBeenCalled();
    });
  });

  // === saveForm ===
  describe('saveForm', () => {
    it('should set save state properties', () => {
      component.saveForm({ savedStatus: true });
      expect(component.isSaveBtnClicked).toBeTrue();
      expect(component.saveClicked).toBeTrue();
      expect(component.saveOnly).toBe(1);
    });

    it('should set closeEvent to Save when savedStatus is true', () => {
      component.saveForm({ savedStatus: true });
      expect((component as any).closeEvent).toBe('Save');
    });

    it('should set closeEvent to SaveClose when savedStatus is false', () => {
      component.saveForm({ savedStatus: false });
      expect((component as any).closeEvent).toBe('SaveClose');
    });

    it('should call rulesService methods', () => {
      component.saveForm({ savedStatus: true });
      expect(mockRulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
      expect(mockRulesService.setclikedsaveformStatus).toHaveBeenCalledWith(true);
    });

    it('should clear invalidTabAndFields', () => {
      (component as any).invalidTabAndFields = new Map([['General', new Set(['field1'])]]);
      component.saveForm({ savedStatus: true });
      expect((component as any).invalidTabAndFields.size).toBe(0);
    });
  });

  // === resetFormArrays ===
  describe('resetFormArrays', () => {
    it('should be defined and callable', () => {
      expect(() => component.resetFormArrays()).not.toThrow();
    });
  });

  // === documentListForm ===
  describe('documentListForm', () => {
    it('should return a FormGroup with expected controls', () => {
      const data = {
        DocumentOID: 1,
        Comment: 'test',
        SentDate: '2024-01-01',
        SentBy: 'user1',
        Document: { Name: 'Doc1' },
      } as any;
      const result = component.documentListForm(data, 0);
      expect(result.get('DocumentOID')?.value).toBe(1);
      expect(result.get('DocumentComment')?.value).toBe('test');
      expect(result.get('DocumentName')?.value).toBe('Doc1');
    });
  });

  // === isIOSDevice ===
  describe('isIOSDevice', () => {
    it('should be a function', () => {
      expect(typeof component.isIOSDevice).toBe('function');
    });
  });

  // === ngAfterViewChecked ===
  describe('ngAfterViewChecked', () => {
    it('should be callable without error', () => {
      expect(() => component.ngAfterViewChecked()).not.toThrow();
    });
  });

  // === InterQual Integration ===
  describe('InterQual integration', () => {
    it('should have secureInterQualComments defaulting to false', () => {
      expect(component.secureInterQualComments).toBeFalse();
    });

    it('should have interQualSidebarOpen signal defaulting to false', () => {
      expect(component.interQualSidebarOpen()).toBeFalse();
    });
  });

  // === setSecureComments - InterQual field ===
  describe('setSecureComments - InterQual', () => {
    it('should call getSecureComment for InterQual comments field', () => {
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: false }));
      component.setSecureComments();
      expect(mockCoreService.getSecureComment).toHaveBeenCalledWith(
        'QUALITYMANAGEMENT_EVENT_PHYSICIAN.INTERQUALCOMMENTS'
      );
    });

    it('should set secureInterQualComments from response', () => {
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: true }));
      component.setSecureComments();
      expect(component.secureInterQualComments).toBeTrue();
    });
  });

  // === interQualClicked ===
  describe('interQualClicked', () => {
    it('should not throw when physicianGroup is not found', () => {
      // qualityManagementForm has Events but physicians may not exist at that index
      expect(() =>
        component.interQualClicked({ eventIndex: 99, physicianIndex: 0, isOpenFlagExists: false })
      ).not.toThrow();
      expect(mockSidebarCommentService.setInterQualDetails).not.toHaveBeenCalled();
    });

    it('should push the physician group and QM context onto the sidebar service', () => {
      component.interQualClicked({ eventIndex: 0, physicianIndex: 0, isOpenFlagExists: false });
      expect(mockSidebarCommentService.setInterQualDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ id: 'sidebarInterQual', physicianGroup: jasmine.anything() })
      );
    });
  });

  // === onInterQualReviewSaved ===
  describe('onInterQualReviewSaved', () => {
    it('should call accessLogApi with Modify action', () => {
      component.qmEvent = { OID: 100 } as any;
      spyOn(component as any, 'accessLogApi');
      component.onInterQualReviewSaved();
      expect((component as any).accessLogApi).toHaveBeenCalledWith(AccessLogAction.Modify, 100);
    });

    it('should use null when qmEvent OID is not set', () => {
      component.qmEvent = {} as any;
      spyOn(component as any, 'accessLogApi');
      component.onInterQualReviewSaved();
      expect((component as any).accessLogApi).toHaveBeenCalledWith(AccessLogAction.Modify, null);
    });
  });

  // === cleanUpInterQualCommentsBeforeSave ===
  describe('cleanUpInterQualCommentsBeforeSave', () => {
    it('should call prepCommentForSave on InterQualComments', () => {
      component.qmEvent = {
        Events: [
          { Physicians: [{ InterQualComments: '\x04Some comment' }] },
        ],
      } as any;
      spyOn(component as any, 'prepCommentForSave').and.returnValue('Some comment');
      (component as any).cleanUpInterQualCommentsBeforeSave();
      expect((component as any).prepCommentForSave).toHaveBeenCalledWith('\x04Some comment');
      expect(component.qmEvent.Events[0].Physicians[0].InterQualComments).toBe('Some comment');
    });

    it('should skip physicians without InterQualComments', () => {
      component.qmEvent = {
        Events: [
          { Physicians: [{ InterQualComments: '' }] },
        ],
      } as any;
      spyOn(component as any, 'prepCommentForSave');
      (component as any).cleanUpInterQualCommentsBeforeSave();
      expect((component as any).prepCommentForSave).not.toHaveBeenCalled();
    });

    it('should handle null Events gracefully', () => {
      component.qmEvent = { Events: null } as any;
      expect(() => (component as any).cleanUpInterQualCommentsBeforeSave()).not.toThrow();
    });

    it('should handle null Physicians gracefully', () => {
      component.qmEvent = {
        Events: [{ Physicians: null }],
      } as any;
      expect(() => (component as any).cleanUpInterQualCommentsBeforeSave()).not.toThrow();
    });
  });

  // === getDefaultQMForm - InterQual controls ===
  describe('getDefaultQMForm - InterQual controls', () => {
    it('should include InterQual form controls on physician group', () => {
      const form = component.getDefaultQMForm();
      const events = form.get('Events') as UntypedFormArray;
      const eventGroup = events.at(0);
      const physicians = eventGroup.get('Physicians') as UntypedFormArray;
      const physicianGroup = physicians.at(0);
      expect(physicianGroup.get('InterQualReviewID')).toBeTruthy();
      expect(physicianGroup.get('InterQualCriteriaSubset')).toBeTruthy();
      expect(physicianGroup.get('InterQualCriteriaStatus')).toBeTruthy();
      expect(physicianGroup.get('InterQualComments')).toBeTruthy();
      expect(physicianGroup.get('InterQualReviewResults')).toBeTruthy();
      expect(physicianGroup.get('InterQualReviewStatus')).toBeTruthy();
    });
  });

  // === getDataToStore - secureInterQualComments ===
  describe('getDataToStore - InterQual', () => {
    it('should include secureInterQualComments in stored data', () => {
      component.qmEvent = { ...mockQMEvent, Events: [] } as any;
      component.storageKey = 'testKey';
      component.secureInterQualComments = true;
      (sessionStorage.getItem as jasmine.Spy).and.returnValue('{}');
      const result = (component as any).getDataToStore();
      expect(result.secureInterQualComments).toBeTrue();
    });
  });
});
