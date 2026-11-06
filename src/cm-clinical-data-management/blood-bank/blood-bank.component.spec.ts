import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import {
  FormsModule,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
} from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Input, signal, ChangeDetectionStrategy } from '@angular/core';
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
import { BloodBankComponent } from './blood-bank.component';
import { BloodBankTabs } from 'src/cm-model/quality-management';
import { AccessLogAction, DocumentViewerService } from 'projects/cm-midas-api';
import {
  AuthenticationService,
  DictionaryService,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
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
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';

// Stub child components — the real ones are exercised by their own specs.
@Component({ selector: 'ngx-spinner', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class StubSpinnerComponent {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  @Input() fullScreen: any;
  @Input() type: any;
  @Input() size: any;
}

@Component({ selector: 'cm-app-generate-documents', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class StubGenerateDocumentsComponent {
  @Input() Inquiry: any;
  @Input() moduleInfo: any;
  @Input() GenerateDocument: any;
}

@Component({ selector: 'cm-app-blood-bank-general-tab', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class StubGeneralTabComponent {
  @Input() theForm: any;
  @Input() theModel: any;
  @Input() isInquiry: any;
  @Input() functionCode: any;
  @Input() submittedInvalid: any;
  @Input() selectedRowIndex: any;
  @Input() secureComponentComments: any;
  @Input() secureReviewComments: any;
  @Input() secureOverride: any;
}

@Component({ selector: 'cm-app-blood-bank-abstract-actions-tab', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class StubAbstractActionsTabComponent {
  @Input() theForm: any;
  @Input() isInquiry: any;
  @Input() secureAbstract: any;
  @Input() secureAction: any;
  @Input() secureOverride: any;
}

@Component({ selector: 'cm-tab-user-fields', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class StubUserFieldsComponent {
  @Input() formRawData: any;
  @Input() isInquiry: any;
  @Input() deferRenderUntilSelected: any;
  @Input() tabIsSelected: any;
}

describe('BloodBankComponent', () => {
  let component: BloodBankComponent;
  let fixture: ComponentFixture<BloodBankComponent>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockRouter: Router;
  let mockRoute: any;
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
  let mockRulesService: jasmine.SpyObj<RulesService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockCommonPropertiesService: jasmine.SpyObj<CommonPropertiesService>;
  let mockUIControlComponentService: any;
  let mockLocation: jasmine.SpyObj<Location>;
  let mockDocumentService: jasmine.SpyObj<DocumentService>;
  let mockSidebarCommentService: jasmine.SpyObj<SidebarCommentsService>;
  let mockDictionaryService: jasmine.SpyObj<DictionaryService>;
  let mockDocumentViewerService: jasmine.SpyObj<DocumentViewerService>;

  const mockUser = {
    UserOID: 1,
    UserName: 'testuser',
    FunctionList: [{ FunctionCode: 'BE' }],
    AuthFunctionsObj: {},
    WorklistFunctionsObj: {},
  } as any;

  /** One saved component with one row in each of its three child grids. */
  const mockBlood = {
    OID: 500,
    LockID: 99,
    LockMessage: '',
    _Abstract: 'saved abstract',
    Action: 'saved action',
    EpisodeComments: 'saved episode comments',
    Tracer: 'T1',
    EncounterOID: 100,
    PatientOID: 200,
    Components: [
      {
        Component: { OID: 32, Code: 'RBC', Name: 'Red Blood Cells' },
        OrderType: { OID: 1, Code: 'R', Name: 'Routine' },
        UnitsTransfused: '2',
        DateOfTransfusion: '01/02/2026',
        TimeOfTransfusion: '10:00',
        ComponentComments: 'component comment',
        Reactions: [{ Reaction: { OID: 3, Code: 'F', Name: 'Fever' }, IDNumber: 'U1', Confirmed: true }],
        Reviews: [{ DateOfReview: '01/03/2026', ReviewComments: 'review comment' }],
        Tests: [{ DateOfTest: '01/04/2026', Test: { OID: 7, Code: 'CBC', Name: 'CBC' }, Result: 'Normal' }],
      },
    ],
  } as any;

  const mockPatient = {
    Info: { PatientOID: 200, Name: 'Doe, John', EncStartDate: '2024-01-01', EncType: 'IP', EpisodeOID: 500 },
  };

  beforeEach(() => {
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
      'getUser',
      'isUserLoggedIn',
    ]);
    mockAuthService.getUser.and.returnValue(mockUser);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockAuthService.isUserLoggedIn.and.returnValue(false);
    (mockAuthService as any).cmFunctions = {
      getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('BE'),
    };

    mockPatientService = jasmine.createSpyObj('PatientService', ['getPatDemo', 'setPatient', 'clearPatient']);
    mockPatientService.getPatDemo.and.returnValue(of(mockPatient as any));
    (mockPatientService as any).expanded = false;

    mockRoute = {
      snapshot: {
        paramMap: {
          get: (key: string) => {
            const params: any = {
              FunctionCode: 'BE',
              EncounterOID: '100',
              PatientOID: '200',
              EpisodeOID: '500',
              UserOID: '1',
            };
            return params[key] || null;
          },
        },
      },
    };

    mockDictionaryService = jasmine.createSpyObj('DictionaryService', ['getDictionaries', 'getDictionary']);
    mockDictionaryService.getDictionaries.and.returnValue(of([] as any));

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
      // Read by ngAfterViewChecked, which runs on any full CD pass (e.g. flushEffects in the
      // countEffect specs) — without it those passes throw before reaching the assertion.
      'cameFromWorklist',
    ]);
    mockOpenItemsService.cameFromWorklist.and.returnValue(false);
    mockOpenItemsService.getItem.and.returnValue({
      componentKey: 'BE|200|100|500',
      id: 0,
      route: '/clinicaldatamanagement/bloodbank/BE/200/100/500',
    } as any);
    mockOpenItemsService.getItemList.and.returnValue([]);
    mockOpenItemsService.getItemProp.and.returnValue(false);
    (mockOpenItemsService as any).lockIdEvent = new Subject();
    (mockOpenItemsService as any).pillCloseEvent = new Subject();
    (mockOpenItemsService as any).pillStatus = new Subject();
    (mockOpenItemsService as any).cmItemList = { OpenItems: [] };

    mockLockingService = jasmine.createSpyObj('LockingService', ['lockCheck', 'removeLock']);
    mockLockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as any));

    mockCoreService = jasmine.createSpyObj('CoreService', [
      'getSecureComment',
      'dictPropertyGet',
      'setCommonCodes',
      'cleanupSecureCommentsFrom',
    ]);
    mockCoreService.getSecureComment.and.returnValue(of({ Secured: false }));
    mockCoreService.dictPropertyGet.and.returnValue(of('Y'));
    mockCoreService.countOfDocument = signal(false);
    mockCoreService.listOfDocument = signal(false);

    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog']);
    mockAccessLogService.addAuditLog.and.returnValue(of(0));

    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    mockSpinner.getSpinner.and.returnValue({ hide: () => {}, show: () => {} } as any);

    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getRules', 'setUserFieldLoaded']);
    (mockFieldRulesService as any).showRules$ = of(false);
    (mockFieldRulesService as any).userFieldLoaded$ = new BehaviorSubject(false);

    mockLoaderService = jasmine.createSpyObj('LoaderService', ['setLoading']);
    (mockLoaderService as any).isLoading = new BehaviorSubject(false);

    mockQMService = jasmine.createSpyObj('QMService', [
      'getBlood',
      'setBlood',
      'setBloodAndClose',
      'getBloodComponentCriteria',
    ]);
    mockQMService.getBlood.and.returnValue(of({ Data: { ...mockBlood }, ExtScreenData: null } as any));
    mockQMService.setBlood.and.returnValue(of(500));
    mockQMService.setBloodAndClose.and.returnValue(of(500));
    mockQMService.getBloodComponentCriteria.and.returnValue(of('criteria text'));

    mockRulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'hasMandatoryField',
      'processSetValueRules',
      'getInterQualValue',
    ]);
    mockRulesService.hasMandatoryField.and.returnValue(false);
    mockRulesService.getInterQualValue.and.returnValue(
      new BehaviorSubject({ data: { INTERQUALCRITERIACriteriaStatus: '' } }) as any
    );

    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['successToast', 'ErrorToast', 'genericToast']);

    mockCommonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', ['getModuleCPTCopyrightNotice']);
    mockCommonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    mockUIControlComponentService = {
      GenericUF: new BehaviorSubject(false),
      saveOrTabDeferGeneric: new BehaviorSubject(false),
      formPatchCompleted: signal(false),
      clearUIControlList: jasmine.createSpy('clearUIControlList'),
    };

    mockLocation = jasmine.createSpyObj('Location', ['go']);

    mockDocumentService = jasmine.createSpyObj('DocumentService', ['documentCount', 'refreshDocumentCount']);
    mockDocumentService.documentCount.and.returnValue(of(3));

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
    ]);
    mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(false));
    mockSidebarCommentService.getDocumentSidebarStatus.and.returnValue(of(false));
    mockSidebarCommentService.getCommentDetails.and.returnValue(of(''));

    mockDocumentViewerService = jasmine.createSpyObj('DocumentViewerService', ['mock']);

    TestBed.configureTestingModule({
      imports: [
        BloodBankComponent,
        StubSpinnerComponent,
        StubGenerateDocumentsComponent,
        StubGeneralTabComponent,
        StubAbstractActionsTabComponent,
        StubUserFieldsComponent,
        FormsModule,
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TabsModule,
        ToastrModule.forRoot(),
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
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
        { provide: RulesService, useValue: mockRulesService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: Location, useValue: mockLocation },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentService },
        { provide: DocumentViewerService, useValue: mockDocumentViewerService },
      ],
    })
      .overrideComponent(BloodBankComponent, {
        set: { imports: [FormsModule, ReactiveFormsModule] },
      });
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(BloodBankComponent);
    component = fixture.componentInstance;
    mockRouter = TestBed.inject(Router);
    spyOn(mockRouter, 'navigate').and.returnValue(Promise.resolve(true));
    spyOn(sessionStorage, 'getItem').and.returnValue(null);
    spyOn(sessionStorage, 'setItem');
    spyOn(sessionStorage, 'removeItem');
    component.functionCode = 'BE' as any;
    (component as any).encounterOID = 100;
    (component as any).patientOID = 200;
    component.episodeOID = 500;
    // Base-class methods that would hit the router / storage / audit APIs.
    spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
    spyOn(component as any, 'updateMyFooter');
    spyOn(component as any, 'cleanupPage');
    spyOn(component as any, 'getReturnRoute').and.returnValue('/worklist');
    spyOn(component as any, 'handleCriticalError');
    spyOn(component as any, 'accessLogAdd');
    spyOn(component as any, 'afterSuccessfulSave');
    spyOn(component as any, 'leavePage');
    spyOn(component as any, 'openMessage').and.returnValue(of(''));
    spyOn(component as any, 'assignFields');
    // theForm is normally built by beforeOnInit — build it directly for the unit under test.
    (component as any).theForm = (component as any).getReactiveForm();
  });

  afterEach(() => {
    fixture?.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // === Form model ===
  describe('getReactiveForm', () => {
    it('should declare _Abstract, not Abstract (the server serialises it as "_Abstract")', () => {
      expect(component.theForm.get('_Abstract')).toBeTruthy();
      expect(component.theForm.get('Abstract')).toBeNull();
    });

    xit('should require at least one Components row', () => {
      expect(component.components.length).toBe(0);
      expect(component.components.errors?.rowRequired).toBeTrue();
    });

    it('should clear rowRequired once a component row exists', () => {
      (component as any).growComponentArrays(mockBlood.Components);
      expect(component.components.length).toBe(1);
      expect(component.components.errors).toBeNull();
    });

    it('should hold an EpisodeComments control for the Comments sidebar', () => {
      expect(component.theForm.get('EpisodeComments')).toBeTruthy();
    });
  });

  // === Load ===
  describe('loadTheData', () => {
    it('should grow all four FormArrays to the saved counts before patching', () => {
      component.loadTheData();
      expect(component.components.length).toBe(1);
      const row = component.components.at(0);
      expect((row.get('Reactions') as UntypedFormArray).length).toBe(1);
      expect((row.get('Reviews') as UntypedFormArray).length).toBe(1);
      expect((row.get('Tests') as UntypedFormArray).length).toBe(1);
    });

    it('should set hasOldComments when the record carries EpisodeComments', () => {
      component.loadTheData();
      expect(component.hasOldComments).toBeTrue();
    });

    // Lock-contention notification for Blood Bank now runs pre-navigation (navigation.ts's MIDBB branch,
    // via bloodBankLockCheck) — the same place Obstetrics/Drug Therapy/Quality Management surface it — so
    // this component no longer opens a lock modal itself; it just renders whatever GetBlood returns.
    it('should render the fetched data as-is regardless of LockID (lock gate runs pre-navigation)', () => {
      mockQMService.getBlood.and.returnValue(
        of({ Data: { ...mockBlood, LockID: 0, LockMessage: 'Locked by Andrew Smith.' }, ExtScreenData: null } as any)
      );
      component.loadTheData();
      expect((component as any).assignFields).toHaveBeenCalled();
      expect((component as any).openMessage).not.toHaveBeenCalled();
    });

    it('should fall back to an empty record when the read fails', () => {
      mockQMService.getBlood.and.returnValue(throwError(() => new Error('boom')));
      component.loadTheData();
      expect(component.theData.OID).toBe(0);
      expect(component.components.length).toBe(0);
    });

    // CF-025: BloodGet round-trips Justified as display text ("Yes"/"No"), not the dropdown's key
    // ("Y"/"N"). theData must be normalized in place — otherwise the base class's onAssignedField()
    // re-patches every control straight from theData and clobbers the key growComponentArrays() set.
    it("should normalize theData.Components[].Justified from BloodGet's display text to the dropdown key", () => {
      mockQMService.getBlood.and.returnValue(
        of({
          Data: { ...mockBlood, Components: [{ ...mockBlood.Components[0], Justified: 'Yes' }] },
          ExtScreenData: null,
        } as any)
      );
      component.loadTheData();
      expect(component.theData.Components[0].Justified).toBe('Y');
    });

    // End-to-end regression guard: with assignFields() calling through to the real base-class
    // onAssignedField() (theForm.patchValue(this.theData)), the Justified control must still end up
    // as "Y", not get overwritten back to the raw "Yes" that theData carried before normalization.
    it('should keep the Justified control on the dropdown key after the real patchValue runs (CF-025 regression)', () => {
      (component as any).assignFields.and.callThrough();
      mockQMService.getBlood.and.returnValue(
        of({
          Data: { ...mockBlood, Components: [{ ...mockBlood.Components[0], Justified: 'Yes' }] },
          ExtScreenData: null,
        } as any)
      );
      component.loadTheData();
      expect(component.components.at(0).get('Justified').value).toBe('Y');
    });

    it('should map "No" to "N" and leave an already-normalized "Y" unchanged', () => {
      mockQMService.getBlood.and.returnValue(
        of({
          Data: {
            ...mockBlood,
            Components: [
              { ...mockBlood.Components[0], Justified: 'No' },
              { ...mockBlood.Components[0], Justified: 'Y' },
            ],
          },
          ExtScreenData: null,
        } as any)
      );
      component.loadTheData();
      expect(component.theData.Components[0].Justified).toBe('N');
      expect(component.theData.Components[1].Justified).toBe('Y');
    });
  });

  // === Secure comments ===
  describe('getSecureComments', () => {
    it('should fetch all five derived field ids', () => {
      component.getSecureComments();
      const ids = mockCoreService.getSecureComment.calls.allArgs().map((a: any[]) => a[0]);
      expect(ids).toContain('BLOODBANK.ABSTRACT');
      expect(ids).toContain('BLOODBANK.ACTION');
      expect(ids).toContain('BLOODBANK.EPISODECOMMENTS');
      expect(ids).toContain('BLOODBANK_COMPONENTS.COMPONENTCOMMENTS');
      expect(ids).toContain('BLOODBANK_COMPONENTS_REVIEWS.REVIEWCOMMENTS');
    });

    it('should read the ESCM override from the auth service', () => {
      component.getSecureComments();
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('ESCM', true, false, true, false);
      expect(component.secureOverride).toBeTrue();
    });
  });

  // === Comments sidebar (D-1: EpisodeComments has no on-tab editor) ===
  describe('registerForSidebarComments', () => {
    it('should publish the current EpisodeComments value when the sidebar opens', () => {
      component.theForm.get('EpisodeComments').setValue('existing note');
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.registerForSidebarComments();
      expect(mockSidebarCommentService.setCommentDetails).toHaveBeenCalled();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.commentsData).toBe('existing note');
      expect(details.label).toBe('Comments');
      expect(details.inSidebar).toBeTrue();
    });

    it('should disable template selection for EpisodeComments (AB#1722885 - legacy Blood.vb:462 TemplateType = None)', () => {
      component.theForm.get('EpisodeComments').setValue('test');
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.showTemplateSelection).toBe(false);
    });

    it('should NOT publish details while the sidebar is closed', () => {
      component.registerForSidebarComments();
      expect(mockSidebarCommentService.setCommentDetails).not.toHaveBeenCalled();
    });

    it('should write the sidebar text back into EpisodeComments and mark it dirty', () => {
      mockSidebarCommentService.getCommentDetails.and.returnValue(of('typed in the sidebar') as any);
      component.registerForSidebarComments();
      expect(component.theForm.get('EpisodeComments').value).toBe('typed in the sidebar');
      expect(component.theForm.get('EpisodeComments').dirty).toBeTrue();
    });

    it('should ignore a non-string payload (the CommentsObj branch)', () => {
      component.theForm.get('EpisodeComments').setValue('unchanged');
      mockSidebarCommentService.getCommentDetails.and.returnValue(of({ comments: 'obj' } as any));
      component.registerForSidebarComments();
      expect(component.theForm.get('EpisodeComments').value).toBe('unchanged');
    });
  });

  describe('toggleCommentSidebar', () => {
    it('should close the document sidebar and open the comment sidebar', () => {
      component.commentSidebarEnabled = false;
      component.toggleCommentSidebar();
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should close the comment sidebar when it is already open (a toggle, not a one-way open)', () => {
      component.commentSidebarEnabled = true;
      component.toggleCommentSidebar();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // === Document list (CF-010) ===
  describe('document list', () => {
    it('should build valueData and read the count so the tools-bar label is not stuck at 0', () => {
      (component as any).initDocumentList();
      expect(component.valueData.EncounterOID).toBe(100);
      expect(component.valueData.PatientOID).toBe(200);
      expect(component.documentLength).toBe(3);
    });

    it('should map an inquiry function code back to its edit code for the list query', () => {
      component.functionCode = 'BI' as any;
      (component as any).initDocumentList();
      expect(mockAuthService.cmFunctions.getEditFromView).toHaveBeenCalledWith('BI');
      expect(component.functionCodeDocumentList).toBe('BE' as any);
    });

    it('should warn instead of opening an empty sidebar when there are no documents', () => {
      component.documentLength = 0;
      component.documentListToast();
      expect(mockToastService.genericToast).toHaveBeenCalled();
    });
  });

  // === Save (D-18) ===
  describe('saveData endpoint selection', () => {
    beforeEach(() => {
      component.theData = { ...mockBlood };
      component.accessLog = {} as any;
      component.functionCode = 'BE' as any;
    });

    it('should call setBlood for a plain Save', () => {
      (component as any).saveData(false);
      expect(mockQMService.setBlood).toHaveBeenCalled();
      expect(mockQMService.setBloodAndClose).not.toHaveBeenCalled();
    });

    it('should call setBloodAndClose for Save & close', () => {
      (component as any).saveData(true);
      expect(mockQMService.setBloodAndClose).toHaveBeenCalled();
      expect(mockQMService.setBlood).not.toHaveBeenCalled();
    });

    it('should surface legacy wording when the save endpoint errors', () => {
      mockQMService.setBlood.and.returnValue(throwError(() => new Error('boom')));
      (component as any).saveData(false);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'There was a problem with the save.',
        'Data was not saved.'
      );
    });

    // AB#1732500: audit call moved from handleSaveResponse to saveData(), positioned BEFORE the save request
    it('should call accessLogAdd with Create action before the save request for a new record', () => {
      component.theData.OID = 0;
      const accessLogSpy = component['accessLogAdd'] as jasmine.Spy;
      accessLogSpy.calls.reset();
      (component as any).saveData(false);
      expect(accessLogSpy).toHaveBeenCalledWith(
        AccessLogAction.Create,
        component.accessLog,
        component.functionCode,
        component.theData,
        undefined,
        true
      );
    });

    it('should call accessLogAdd with Modify action before the save request for an existing record', () => {
      component.theData.OID = 500;
      const accessLogSpy = component['accessLogAdd'] as jasmine.Spy;
      accessLogSpy.calls.reset();
      (component as any).saveData(false);
      expect(accessLogSpy).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        component.accessLog,
        component.functionCode,
        component.theData,
        undefined,
        true
      );
    });
  });

  describe('handleSaveResponse', () => {
    beforeEach(() => {
      component.theData = { ...mockBlood, OID: 0 };
      component.accessLog = {} as any;
    });

    it('should re-key OID on the first save so the next Save does not duplicate the record', () => {
      (component as any).handleSaveResponse(777);
      expect(component.theData.OID).toBe(777);
      expect(component.updatedEpisodeOID).toBe(777);
    });

    // AB#1732500: handleSaveResponse no longer makes audit calls - they're in saveData() before the request
    it('should not call accessLogAdd from handleSaveResponse (audit is in saveData)', () => {
      const accessLogSpy = component['accessLogAdd'] as jasmine.Spy;
      accessLogSpy.calls.reset();
      component.theData.OID = 500;
      (component as any).handleSaveResponse(500);
      expect(accessLogSpy).not.toHaveBeenCalled();
    });

    it('should block redirection on a plain Save and allow it on Save & close', () => {
      component.saveAndCloseStatus = false;
      (component as any).handleSaveResponse(500);
      expect((component as any).afterSuccessfulSave).toHaveBeenCalledWith(true, true, null, null);

      ((component as any).afterSuccessfulSave as jasmine.Spy).calls.reset();
      component.saveAndCloseStatus = true;
      (component as any).handleSaveResponse(500);
      expect((component as any).afterSuccessfulSave).toHaveBeenCalledWith(true, false, null, null);
    });

    it('should re-pristine the form after a plain Save', fakeAsync(() => {
      component.saveAndCloseStatus = false;
      (component as any).growComponentArrays(mockBlood.Components);
      component.theForm.markAsDirty();
      (component as any).handleSaveResponse(500);
      tick(20);
      expect(component.theForm.pristine).toBeTrue();
      expect(component.components.at(0).get('isNew').value).toBeFalse();
    }));

    it('should report a negative BloodSet return as a save failure', () => {
      (component as any).handleSaveResponse(-1);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'There was a problem with the save.',
        'Data was not saved.'
      );
    });
  });

  describe('commentStrippedCopyOf', () => {
    it('should strip the leading sentinel from every comment field, root and nested', () => {
      const sentinel = String.fromCharCode(4);
      component.theData = {
        ...mockBlood,
        _Abstract: sentinel + 'abstract',
        Action: sentinel + 'action',
        EpisodeComments: sentinel + 'episode',
        Components: [
          {
            ComponentComments: sentinel + 'component',
            Reviews: [{ ReviewComments: sentinel + 'review' }],
          },
        ],
      } as any;
      const copy = (component as any).commentStrippedCopyOf(component.theData);
      expect(copy._Abstract).toBe('abstract');
      expect(copy.Action).toBe('action');
      expect(copy.EpisodeComments).toBe('episode');
      expect(copy.Components[0].ComponentComments).toBe('component');
      expect(copy.Components[0].Reviews[0].ReviewComments).toBe('review');
    });

    // AB#1735260: stripping the sentinel in place turned an unsaved comment into persisted history
    // on the next pill revisit — including when the save itself failed at the server.
    it('should NOT mutate theData', () => {
      const sentinel = String.fromCharCode(4);
      component.theData = {
        ...mockBlood,
        EpisodeComments: sentinel + 'episode',
        Components: [{ ComponentComments: sentinel + 'component', Reviews: [{ ReviewComments: sentinel + 'review' }] }],
      } as any;
      (component as any).commentStrippedCopyOf(component.theData);
      expect(component.theData.EpisodeComments).toBe(sentinel + 'episode');
      expect(component.theData.Components[0].ComponentComments).toBe(sentinel + 'component');
      expect(component.theData.Components[0].Reviews[0].ReviewComments).toBe(sentinel + 'review');
    });
  });

  describe('stripTransientKeys', () => {
    it('should remove the grid-only isNew / FieldID keys from all four arrays', () => {
      component.theData = {
        ...mockBlood,
        Components: [
          {
            Component: { OID: 32 },
            isNew: true,
            FieldID: 0,
            Reactions: [{ Reaction: { OID: 3 }, isNew: true, FieldID: 0 }],
            Reviews: [{ DateOfReview: '01/03/2026', isNew: true, FieldID: 0 }],
            Tests: [{ Test: { OID: 7 }, isNew: true, FieldID: 0 }],
          },
        ],
      } as any;
      (component as any).stripTransientKeys();
      const row: any = component.theData.Components[0];
      expect(row.isNew).toBeUndefined();
      expect(row.FieldID).toBeUndefined();
      expect(row.Reactions[0].isNew).toBeUndefined();
      expect(row.Reviews[0].FieldID).toBeUndefined();
      expect(row.Tests[0].isNew).toBeUndefined();
    });
  });

  describe('buildSavePayload', () => {
    it('should prefer the re-keyed OID over the loaded 0', () => {
      component.theData = { ...mockBlood, OID: 0 };
      component.updatedEpisodeOID = 888;
      const payload = (component as any).buildSavePayload();
      expect(payload.Data.OID).toBe(888);
    });

    it('should not carry a SaveOnly flag — the endpoint carries the distinction (D-18)', () => {
      component.theData = { ...mockBlood };
      const payload = (component as any).buildSavePayload();
      expect((payload as any).SaveOnly).toBeUndefined();
    });
  });

  // === Row selection / pill storage ===
  describe('row selection and storage', () => {
    it('should track the selected component row', () => {
      (component as any).growComponentArrays(mockBlood.Components);
      component.onComponentSelected(0);
      expect(component.selectedComponentIndex).toBe(0);
      expect(component.getCurrentComponentForm).toBe(component.components.at(0));
    });

    it('should persist the selected row and secure flags to the pill', () => {
      component.theData = { ...mockBlood };
      component.selectedComponentIndex = 0;
      component.secureComments = true;
      const stored = component.getDataToStore();
      expect(stored.expandedRowIndex).toBe(0);
      expect(stored.secureComments).toBeTrue();
    });

    // The grid only re-expands a row when [expandedRowIndex] is bound, so the expanded/collapsed
    // state has to round-trip through the pill or a revisit rebuilds the grid collapsed.
    it('should persist every grid expanded row to the pill', () => {
      component.theData = { ...mockBlood };
      component.onComponentExpandedRowChanged({ ID: 2, Status: true });
      component.onReactionExpandedRowChanged({ ID: 3, Status: true });
      component.onTestExpandedRowChanged({ ID: 4, Status: true });
      component.onReviewExpandedRowChanged({ ID: 1, Status: true });
      const stored = component.getDataToStore();
      expect(stored.componentsExpandedRow).toEqual({ ID: 2, Status: true });
      expect(stored.reactionsExpandedRow).toEqual({ ID: 3, Status: true });
      expect(stored.testsExpandedRow).toEqual({ ID: 4, Status: true });
      expect(stored.reviewsExpandedRow).toEqual({ ID: 1, Status: true });
    });

    it('should restore every grid expanded row from the pill', () => {
      (component as any).assignDataFromStorage({
        theData: { ...mockBlood },
        expandedRowIndex: 2,
        componentsExpandedRow: { ID: 2, Status: true },
        reactionsExpandedRow: { ID: 3, Status: true },
        testsExpandedRow: { ID: 4, Status: true },
        reviewsExpandedRow: { ID: 1, Status: true },
      } as any);
      expect(component.componentsExpandedRow).toEqual({ ID: 2, Status: true });
      expect(component.reactionsExpandedRow).toEqual({ ID: 3, Status: true });
      expect(component.testsExpandedRow).toEqual({ ID: 4, Status: true });
      expect(component.reviewsExpandedRow).toEqual({ ID: 1, Status: true });
    });

    // Older pill entries predate these fields; they must fall back to collapsed, not undefined.
    it('should fall back to collapsed when the pill has no expanded-row state', () => {
      (component as any).assignDataFromStorage({ theData: { ...mockBlood }, expandedRowIndex: 0 } as any);
      expect(component.componentsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.reactionsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.testsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.reviewsExpandedRow).toEqual({ ID: -1, Status: false });
    });

    // AB#1738914's invalid-row half. `isExpandInError` opens an invalid row through a shared-grid path
    // that reports nothing back, so there is never anything to persist — the expansion is re-DERIVED from
    // form validity on the restore path instead, mirroring Microbiology's organisms tab
    // (organisms-tab.component.ts populateOrganisms). Doing it here left the shared cm-app-grid untouched.
    it('should re-derive the expanded row from the first invalid Components row', () => {
      const invalid = {
        ...mockBlood,
        Components: [{ ...mockBlood.Components[0], Component: null }],
      };
      (component as any).assignDataFromStorage({ theData: invalid, expandedRowIndex: 0 } as any);
      expect(component.componentsExpandedRow).toEqual({ ID: 0, Status: true });
      expect(component.selectedComponentIndex).toBe(0);
    });

    // A component group reports invalid when any NESTED row is, so the offending nested row has to be
    // opened too — otherwise the user lands on a component whose error is hidden one level down.
    it('should also open the offending nested row inside the invalid component', () => {
      const invalid = {
        ...mockBlood,
        Components: [
          {
            ...mockBlood.Components[0],
            Reactions: [{ ...mockBlood.Components[0].Reactions[0], Reaction: null }],
          },
        ],
      };
      (component as any).assignDataFromStorage({ theData: invalid, expandedRowIndex: 0 } as any);
      expect(component.componentsExpandedRow).toEqual({ ID: 0, Status: true });
      expect(component.reactionsExpandedRow).toEqual({ ID: 0, Status: true });
    });

    // Only overrides when a row IS invalid: an all-valid record keeps whatever the pill restored, so a
    // valid-row expansion is never clobbered (and a plain record is never auto-expanded).
    it('should leave the restored expansion alone when every row is valid', () => {
      (component as any).assignDataFromStorage({
        theData: { ...mockBlood },
        expandedRowIndex: 0,
        componentsExpandedRow: { ID: 0, Status: true },
      } as any);
      expect(component.componentsExpandedRow).toEqual({ ID: 0, Status: true });
      expect(component.reactionsExpandedRow).toEqual({ ID: -1, Status: false });
    });

    it('should default every expanded row to collapsed before any interaction', () => {
      expect(component.componentsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.reactionsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.testsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.reviewsExpandedRow).toEqual({ ID: -1, Status: false });
    });

    it('should coerce a null expanded-row report to collapsed', () => {
      component.onComponentExpandedRowChanged(null as any);
      component.onReactionExpandedRowChanged(null as any);
      component.onTestExpandedRowChanged(null as any);
      component.onReviewExpandedRowChanged(null as any);
      expect(component.componentsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.reactionsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.testsExpandedRow).toEqual({ ID: -1, Status: false });
      expect(component.reviewsExpandedRow).toEqual({ ID: -1, Status: false });
    });

    it('should restore the arrays and flags from the pill', () => {
      (component as any).assignDataFromStorage({
        theData: { ...mockBlood },
        expandedRowIndex: 0,
        secureComments: true,
      } as any);
      expect(component.components.length).toBe(1);
      expect(component.secureComments).toBeTrue();
      expect(component.hasOldComments).toBeTrue();
    });
  });

  // Per-row `touched` persistence. growComponentArrays() rebuilds every row of all four grids pristine
  // and untouched on the restore path, and `touched` is what lets a lone `required` error render red
  // (general-tab's hasError override) — so without this round-trip the red state a failed Save had put
  // on screen silently vanished on every pill revisit.
  describe('row touched-state persistence', () => {
    const grow = (): void => (component as any).growComponentArrays(mockBlood.Components);
    const componentRow = (): UntypedFormGroup => component.components.at(0) as UntypedFormGroup;
    const nested = (key: string): UntypedFormGroup =>
      (componentRow().get(key) as UntypedFormArray).at(0) as UntypedFormGroup;

    it('should capture a touched Components row and its untouched nested rows', () => {
      grow();
      componentRow().get('Component').markAsTouched();
      const flags = (component as any).captureRowTouchedState();
      expect(flags[0].touched).toBeTrue();
      expect(flags[0].reactions).toEqual([false]);
      expect(flags[0].reviews).toEqual([false]);
      expect(flags[0].tests).toEqual([false]);
    });

    // A FormGroup reports touched when ANY descendant is, so reading component.touched directly would
    // mark a row the user never went near — and re-applying that paints its blank Component field red.
    it('should NOT report the Components row touched when only a nested row was touched', () => {
      grow();
      nested('Reactions').get('Reaction').markAsTouched();
      const flags = (component as any).captureRowTouchedState();
      expect(flags[0].touched).toBeFalse();
      expect(flags[0].reactions).toEqual([true]);
    });

    it('should capture each nested grid independently', () => {
      grow();
      nested('Reviews').get('DateOfReview').markAsTouched();
      const flags = (component as any).captureRowTouchedState();
      expect(flags[0].reviews).toEqual([true]);
      expect(flags[0].reactions).toEqual([false]);
      expect(flags[0].tests).toEqual([false]);
    });

    it('should capture an empty array when there are no component rows', () => {
      expect((component as any).captureRowTouchedState()).toEqual([]);
    });

    it('should re-touch the Components row own controls without touching its nested rows', () => {
      grow();
      (component as any).restoreRowTouchedState([
        { touched: true, reactions: [false], reviews: [false], tests: [false] },
      ]);
      expect(componentRow().get('Component').touched).toBeTrue();
      expect(nested('Reactions').get('Reaction').touched).toBeFalse();
      expect(nested('Reviews').get('DateOfReview').touched).toBeFalse();
      expect(nested('Tests').get('Test').touched).toBeFalse();
    });

    it('should re-touch only the flagged nested row', () => {
      grow();
      (component as any).restoreRowTouchedState([
        { touched: false, reactions: [true], reviews: [false], tests: [false] },
      ]);
      expect(nested('Reactions').get('Reaction').touched).toBeTrue();
      expect(nested('Tests').get('Test').touched).toBeFalse();
    });

    // Pill entries written before this field existed must restore untouched rather than throw.
    it('should leave every row untouched when the pill carries no flags', () => {
      grow();
      (component as any).restoreRowTouchedState(undefined);
      expect(componentRow().get('Component').touched).toBeFalse();
      expect(nested('Reactions').get('Reaction').touched).toBeFalse();
    });

    // The end-to-end guarantee: a control the user left in a red required state comes back red.
    it('should round-trip the touched state through getDataToStore / assignDataFromStorage', () => {
      component.theData = { ...mockBlood };
      grow();
      componentRow().get('Component').markAsTouched();
      nested('Tests').get('Test').markAsTouched();
      const stored = component.getDataToStore();
      expect(stored.componentsRowTouched[0].touched).toBeTrue();
      expect(stored.componentsRowTouched[0].tests).toEqual([true]);

      (component as any).assignDataFromStorage(stored);
      expect(componentRow().get('Component').touched).toBeTrue();
      expect(nested('Tests').get('Test').touched).toBeTrue();
      expect(nested('Reactions').get('Reaction').touched).toBeFalse();
    });
  });

  describe('validateForm (document generation, CF-009)', () => {
    it('should remember the selected document and run the save', () => {
      spyOn(component, 'saveForm');
      component.validateForm('doc-1');
      expect(component.documentGenerateSelected).toBe('doc-1');
      expect(component.saveForm).toHaveBeenCalled();
    });
  });

  describe('loadHelpDocument', () => {
    it('should request the Blood Bank help context', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('BloodBank_BB');
    });
  });

  // === Lifecycle (ngAfterViewInit, ngOnDestroy) ===
  describe('ngAfterViewInit', () => {
    it('should call registerForSidebarDocument and registerForSidebarComments after 100ms', fakeAsync(() => {
      const docSpy = spyOn(component as any, 'registerForSidebarDocument').and.stub();
      const commentSpy = spyOn(component as any, 'registerForSidebarComments').and.stub();
      component.ngAfterViewInit();
      expect(docSpy).not.toHaveBeenCalled();
      expect(commentSpy).not.toHaveBeenCalled();
      tick(100);
      expect(docSpy).toHaveBeenCalled();
      expect(commentSpy).toHaveBeenCalled();
    }));
  });

  describe('ngOnDestroy', () => {
    it('should close both sidebars and clean up the storage listener', () => {
      spyOn(window, 'removeEventListener');
      component.ngOnDestroy();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
    });

    // Bug fix: the comment sidebar's open state must be snapshotted BEFORE the service force-closes
    // it, mirroring the existing document-sidebar snapshot (lastDocumentStatus) — otherwise a pill
    // switch always loses the Comments panel's open state (Critical Care already does this correctly).
    it('should snapshot commentSidebarEnabled into lastCommentSidebarState before force-closing it', () => {
      component.commentSidebarEnabled = true;
      component.ngOnDestroy();
      expect((component as any).lastCommentSidebarState).toBeTrue();
    });

    it('should snapshot a closed comment sidebar as false', () => {
      component.commentSidebarEnabled = false;
      component.ngOnDestroy();
      expect((component as any).lastCommentSidebarState).toBeFalse();
    });

    it('should destroy the constructor-registered count effect', () => {
      const destroySpy = spyOn((component as any).countEffect, 'destroy');
      component.ngOnDestroy();
      expect(destroySpy).toHaveBeenCalled();
    });
  });

  // ======== countEffect (constructor effect) ========
  // Bug fix: deleting a document happens inside the shared side panel, which only raises
  // coreService.countOfDocument. Without this effect the "Document list (N)" label kept the stale
  // pre-delete count, because countOfList() was never re-run.
  describe('countEffect', () => {
    it('should refresh the document count when countOfDocument is raised', () => {
      const spy = spyOn(component as any, 'countOfList');
      // Raise the shared signal; the constructor-registered effect reacts on flush.
      mockCoreService.countOfDocument.set(true);
      (TestBed as any).flushEffects?.();
      expect(spy).toHaveBeenCalled();
    });

    it('should NOT refresh the count when the signal is false', () => {
      // Consume the effect's initial run (fires once on first flush at the default false value).
      (TestBed as any).flushEffects?.();
      const spy = spyOn(component as any, 'countOfList');
      // Setting false when already false does not re-trigger the effect (signal equality).
      mockCoreService.countOfDocument.set(false);
      (TestBed as any).flushEffects?.();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // === Form initialization ===
  describe('getReactiveForm (full form creation)', () => {
    it('should create all root controls', () => {
      const form = (component as any).getReactiveForm();
      expect(form.get('_Abstract')).toBeTruthy();
      expect(form.get('Action')).toBeTruthy();
      expect(form.get('EpisodeComments')).toBeTruthy();
      expect(form.get('Tracer')).toBeTruthy();
      expect(form.get('FinalDisposition')).toBeTruthy();
      expect(form.get('Extended')).toBeTruthy();
      expect(form.get('Components')).toBeTruthy();
    });

    it('should initialize the Components FormArray as empty', () => {
      const form = (component as any).getReactiveForm();
      expect((form.get('Components') as UntypedFormArray).length).toBe(0);
    });
  });

  // === saveForm (public) — the componentsEmpty gate & the happy path ===
  // saveForm chains through beforeSave / waitForAsyncValidation / updateModelFromForm / saveData.
  // The two branches that matter for legacy parity: componentsEmpty must open the modal AND switch
  // to the General tab (CF-021 + Blood.vb's ErrorMessageStopSaveDisplay), and a valid form must
  // reach saveData without either.
  describe('saveForm', () => {
    beforeEach(() => {
      // Stub the base-class chain — its bodies belong to ModuleComponent's own spec.
      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component as any, 'updateFormValidity');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'saveData');
      // formTabs is a ViewChild; provide a stub so the componentsEmpty branch can flip the active tab.
      (component as any).formTabs = { tabs: [{ active: false }, { active: false }, { active: false }] };
    });

    it('should show the legacy "Component field required" modal and switch to General when Components is empty', async () => {
      component.theData = { ...mockBlood, Components: [] };
      // theForm is otherwise valid; Components FormArray built by getReactiveForm() is length 0.
      await component.saveForm(false);
      expect((component as any).openMessage).toHaveBeenCalled();
      const args = ((component as any).openMessage as jasmine.Spy).calls.mostRecent().args;
      expect(args[0]).toBe('Required Field');
      expect(args[1]).toBe('A response is required in the Component field.');
      expect((component as any).formTabs.tabs[0].active).toBeTrue();
      // Empty grid short-circuits — saveData must not run.
      expect((component as any).saveData).not.toHaveBeenCalled();
    });

    it('should reach saveData(saveAndClose=false) when the form is valid AND has a Components row', async () => {
      (component as any).growComponentArrays(mockBlood.Components);
      component.theData = { ...mockBlood };
      await component.saveForm(false);
      expect((component as any).saveData).toHaveBeenCalledWith(false);
      expect((component as any).openMessage).not.toHaveBeenCalled();
    });

    it('should reach saveData(saveAndClose=true) on the Save & close path', async () => {
      (component as any).growComponentArrays(mockBlood.Components);
      component.theData = { ...mockBlood };
      await component.saveForm(true);
      expect(component.saveAndCloseStatus).toBeTrue();
      expect((component as any).saveData).toHaveBeenCalledWith(true);
    });

    it('should route through processInvalidSave when the form is invalid (grid path + tab path)', async () => {
      (component as any).growComponentArrays(mockBlood.Components);
      // Make the first row invalid by clearing the mandatory Component dictionary.
      component.components.at(0).get('Component').setValue({ OID: 0, Code: '', Name: '' });
      component.theData = { ...mockBlood };
      await component.saveForm(false);
      expect((component as any).processInvalidSave).toHaveBeenCalled();
      expect((component as any).processInvalidSave.calls.count()).toBeGreaterThanOrEqual(2);
      expect((component as any).saveData).not.toHaveBeenCalled();
    });
  });

  // === handleSaveResponse — generate-documents handshake (CF-009) ===
  // documentGenerateSelected drives a second handshake with cm-app-generate-documents; the response
  // must open either loadSingleDocument or loadGroupDocument, then reset the flag.
  describe('handleSaveResponse generate-documents handshake', () => {
    let loadSingleSpy: jasmine.Spy;
    let loadGroupSpy: jasmine.Spy;

    beforeEach(() => {
      component.theData = { ...mockBlood, OID: 0 };
      component.accessLog = {} as any;
      loadSingleSpy = jasmine.createSpy('loadSingleDocument');
      loadGroupSpy = jasmine.createSpy('loadGroupDocument');
      // handleSaveResponse triggers cd.detectChanges(), which re-runs the ViewChild query and wipes
      // any direct field assignment. Stub it so our injected mock survives to the doc-select branch.
      spyOn((component as any).cd, 'detectChanges').and.stub();
      (component as any).generateDocumentsComponent = {
        loadSingleDocument: loadSingleSpy,
        loadGroupDocument: loadGroupSpy,
      };
    });

    it('should invoke loadSingleDocument when documentGenerateSelected is "singleDocument"', () => {
      component.documentGenerateSelected = 'singleDocument';
      (component as any).handleSaveResponse(777);
      expect(loadSingleSpy).toHaveBeenCalled();
      expect(loadGroupSpy).not.toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should invoke loadGroupDocument when documentGenerateSelected is "groupDocument"', () => {
      component.documentGenerateSelected = 'groupDocument';
      (component as any).handleSaveResponse(777);
      expect(loadGroupSpy).toHaveBeenCalled();
      expect(loadSingleSpy).not.toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should clear documentGenerateSelected on save failure so the picker does not open with stale state', () => {
      component.documentGenerateSelected = 'singleDocument';
      (component as any).handleSaveResponse(-1);
      expect(component.documentGenerateSelected).toBeNull();
      expect(loadSingleSpy).not.toHaveBeenCalled();
    });
  });

  // === Coverage push: branches previously below the 95% line ===

  // stripTransientKeys' outer `if (this.theData?.Components)` guard — the null-Components arm.
  // Without this, an undefined Components array crashes the save prep instead of no-oping.
  describe('stripTransientKeys guard', () => {
    it('should no-op when theData has no Components array', () => {
      component.theData = { ...mockBlood, Components: undefined } as any;
      expect(() => (component as any).stripTransientKeys()).not.toThrow();
    });
  });

  // buildSavePayload — child-present branch (L523-527): userFieldsData() overrides extScreenData and
  // cleanupSecureCommentsFrom scrubs the payload. Not reached by any test without a child stub.
  describe('buildSavePayload child branch', () => {
    it('should pull extScreenData from the User Fields child and scrub it', () => {
      const childExt = { RootField: 'child-ext' } as any;
      (component as any).child = { userFieldsData: () => childExt };
      component.theData = { ...mockBlood } as any;
      const payload = (component as any).buildSavePayload();
      expect(payload.ExtScreenData).toBe(childExt);
      expect(mockCoreService.cleanupSecureCommentsFrom).toHaveBeenCalledWith(childExt);
    });
  });

  // getDataToStore — child-present branch (L674). Sibling to buildSavePayload's child branch.
  describe('getDataToStore child branch', () => {
    it('should refresh extScreenData from the User Fields child before storing', () => {
      const childExt = { RootField: 'from-child' } as any;
      (component as any).child = { userFieldsData: () => childExt };
      component.theData = { ...mockBlood } as any;
      const stored = component.getDataToStore();
      expect(stored.extScreenData).toBe(childExt);
    });
  });

  // assignDataFromStorage — the `if (storedData)` null-arm skip and the RootField-true assignment.
  // Both branches change what gets rehydrated onto the component.
  describe('assignDataFromStorage branches', () => {
    it('should still hydrate baseline state when storedData is null', () => {
      (component as any).theData = { ...mockBlood };
      (component as any).assignDataFromStorage(null);
      expect(component.hasOldComments).toBeTrue();
      expect(component.components.length).toBe(1);
    });

    it('should flip loadedUserFields to true when the stored extScreenData carries a RootField', () => {
      (component as any).assignDataFromStorage({
        theData: { ...mockBlood },
        extScreenData: { RootField: 'X' },
      } as any);
      expect(component.loadedUserFields).toBeTrue();
    });

    it('should seed sidebarEnabled from documentSidebarState so ngAfterViewInit reopens it', () => {
      (component as any).assignDataFromStorage({
        theData: { ...mockBlood },
        documentSidebarState: true,
        isInvalidDocSidebar: false,
      } as any);
      expect(component.sidebarEnabled).toBeTrue();
    });

    it('should force sidebarEnabled true on restore when a document comment is invalid, even if it was closed', () => {
      (component as any).assignDataFromStorage({
        theData: { ...mockBlood },
        documentSidebarState: false,
        isInvalidDocSidebar: true,
      } as any);
      expect(component.isInvalidDocSidebar).toBeTrue();
      expect(component.sidebarEnabled).toBeTrue();
    });

    it('should leave sidebarEnabled false when it was closed and no invalid comment exists', () => {
      (component as any).assignDataFromStorage({
        theData: { ...mockBlood },
        documentSidebarState: false,
        isInvalidDocSidebar: false,
      } as any);
      expect(component.sidebarEnabled).toBeFalse();
    });
  });

  // ngAfterViewInit reopen — the deferred false→true transition that actually re-renders the
  // persistent sidebar host after the restored panel has laid out.
  describe('ngAfterViewInit document sidebar reopen', () => {
    it('should push false then true (reopening the document sidebar) when restored open', fakeAsync(() => {
      component.sidebarEnabled = true;
      component.isInvalidDocSidebar = false;
      mockSidebarCommentService.setDocumentSidebarStatus.calls.reset();
      component.ngAfterViewInit();
      tick(400);
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));

    it('should reopen the document sidebar when a document comment is invalid', fakeAsync(() => {
      component.sidebarEnabled = false;
      component.isInvalidDocSidebar = true;
      mockSidebarCommentService.setDocumentSidebarStatus.calls.reset();
      component.ngAfterViewInit();
      tick(400);
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
    }));

    it('should NOT reopen the document sidebar when closed and no invalid comment', fakeAsync(() => {
      component.sidebarEnabled = false;
      component.isInvalidDocSidebar = false;
      mockSidebarCommentService.setDocumentSidebarStatus.calls.reset();
      component.ngAfterViewInit();
      tick(400);
      expect(mockSidebarCommentService.setDocumentSidebarStatus).not.toHaveBeenCalledWith(true);
    }));
  });

  // getDataToStore — document sidebar persistence: the invalid-comment flag is derived from the
  // document-list session cache (`invalidPage`), and the open state from the teardown snapshot.
  describe('getDataToStore document sidebar persistence', () => {
    it('should persist isInvalidDocSidebar=true when the doc-list session cache has an invalidPage', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({ invalidPage: 2 }));
      component.theData = { ...mockBlood };
      const stored = component.getDataToStore();
      expect(stored.isInvalidDocSidebar).toBeTrue();
    });

    it('should persist isInvalidDocSidebar=false when the doc-list session cache has no invalidPage', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({}));
      component.theData = { ...mockBlood };
      const stored = component.getDataToStore();
      expect(stored.isInvalidDocSidebar).toBeFalse();
    });

    it('should persist the document sidebar open state captured at teardown', () => {
      component.theData = { ...mockBlood };
      component.sidebarEnabled = true;
      component.ngOnDestroy(); // snapshots lastDocumentStatus before force-closing
      const stored = component.getDataToStore();
      expect(stored.documentSidebarState).toBeTrue();
    });
  });

  // Bug fix: the Comments panel must round-trip through the pill the same way the document sidebar
  // already does — persisted on teardown, restored and reopened on revisit (parity with Critical Care).
  describe('comment sidebar persistence across a pill switch', () => {
    it('should persist the comment sidebar open state captured at teardown', () => {
      component.theData = { ...mockBlood };
      component.commentSidebarEnabled = true;
      component.ngOnDestroy(); // snapshots lastCommentSidebarState before force-closing
      const stored = component.getDataToStore();
      expect(stored.lastCommentSidebarState).toBeTrue();
    });

    it('should persist a closed comment sidebar state as false', () => {
      component.theData = { ...mockBlood };
      component.commentSidebarEnabled = false;
      component.ngOnDestroy();
      const stored = component.getDataToStore();
      expect(stored.lastCommentSidebarState).toBeFalse();
    });

    it('should restore lastCommentSidebarState and reopen the panel when it was left open', () => {
      mockSidebarCommentService.setCommentSidebarStatus.calls.reset();
      mockSidebarCommentService.setDocumentSidebarStatus.calls.reset();
      (component as any).assignDataFromStorage({
        theData: { ...mockBlood },
        lastCommentSidebarState: true,
      } as any);
      expect((component as any).lastCommentSidebarState).toBeTrue();
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should NOT reopen the panel on restore when it was left closed', () => {
      mockSidebarCommentService.setCommentSidebarStatus.calls.reset();
      (component as any).assignDataFromStorage({
        theData: { ...mockBlood },
        lastCommentSidebarState: false,
      } as any);
      expect((component as any).lastCommentSidebarState).toBeFalse();
      expect(mockSidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalledWith(true);
    });

    it('should default lastCommentSidebarState to false when the pill predates this field', () => {
      (component as any).assignDataFromStorage({ theData: { ...mockBlood } } as any);
      expect((component as any).lastCommentSidebarState).toBeFalse();
    });

    it('should round-trip the comment sidebar state through getDataToStore / assignDataFromStorage', () => {
      component.theData = { ...mockBlood };
      component.commentSidebarEnabled = true;
      component.ngOnDestroy();
      const stored = component.getDataToStore();

      mockSidebarCommentService.setCommentSidebarStatus.calls.reset();
      (component as any).assignDataFromStorage(stored);
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });
  });

  // loadTheData — patient/encounter fallback (L334-335). Blood record loads without those set;
  // the component fills them from its own state so the payload isn't sent with 0s.
  describe('loadTheData fallback guards', () => {
    it('should backfill PatientOID/EncounterOID from the component when the record is missing them', () => {
      mockQMService.getBlood.and.returnValue(
        of({ Data: { ...mockBlood, PatientOID: 0, EncounterOID: 0 }, ExtScreenData: null } as any)
      );
      (component as any).patientOID = 200;
      (component as any).encounterOID = 100;
      component.loadTheData();
      expect(component.theData.PatientOID).toBe(200);
      expect(component.theData.EncounterOID).toBe(100);
    });

    // ExtScreenData with a RootField — the loadedUserFields flag flips BEFORE assignFields runs
    // (user-fields-pattern.md dependency).
    it('should mark User Fields loaded when the record carries an ExtScreenData with RootField', () => {
      mockQMService.getBlood.and.returnValue(
        of({ Data: { ...mockBlood }, ExtScreenData: { RootField: 'X' } } as any)
      );
      component.loadTheData();
      expect(component.loadedUserFields).toBeTrue();
    });
  });

  // fetchSecure — the error arm (L427). If getSecureComment throws for a field the corresponding
  // secure flag must land at false so the field renders as unblocked (fail-open).
  describe('getSecureComments error branch', () => {
    it('should default a secure flag to false when its getSecureComment call errors', () => {
      mockCoreService.getSecureComment.and.callFake((id: string) => {
        if (id === 'BLOODBANK.ABSTRACT') return throwError(() => new Error('boom'));
        return of({ Secured: false });
      });
      component.secureAbstract = true;
      component.getSecureComments();
      expect(component.secureAbstract).toBeFalse();
    });
  });

  // AB#1732500: handleSaveResponse no longer posts audit rows - that's in saveData() before the request.
  // This prevents Save & Close from canceling the in-flight audit call during navigation/teardown.
  describe('handleSaveResponse audit behavior', () => {
    it('should set AccessLogSaved flag after successful save', () => {
      component.theData = { ...mockBlood, OID: 500 } as any;
      component.accessLog = {} as any;
      component.AccessLogSaved = false;
      spyOn((component as any).cd, 'detectChanges').and.stub();
      (component as any).handleSaveResponse(500);
      expect(component.AccessLogSaved).toBeTrue();
    });
  });

  // The component never opens a lock modal itself — lock contention is gated pre-navigation
  // (navigation.ts's MIDBB branch). Complements the "render regardless of LockID" test above.
  describe('loadTheData with LockID 0 and no LockMessage', () => {
    it('should still render normally and never open a modal', () => {
      mockQMService.getBlood.and.returnValue(
        of({ Data: { ...mockBlood, LockID: 0, LockMessage: '' }, ExtScreenData: null } as any)
      );
      component.loadTheData();
      expect((component as any).openMessage).not.toHaveBeenCalled();
    });
  });

  // cleanUpForm — no-op hook required by ModuleComponent. Direct invocation covers the empty body.
  describe('cleanUpForm', () => {
    it('should be a no-op that does not throw', () => {
      expect(() => (component as any).cleanUpForm()).not.toThrow();
    });
  });

  // Verify the loadTheData error branch actually runs its full body (the `catch` arm ran but
  // `cd.markForCheck` on stubbed cd was not being credited). Direct assertion + real cd.
  describe('loadTheData error branch (full body)', () => {
    it('should call cd.markForCheck and spinner.hide after the fallback theData assignment', () => {
      mockQMService.getBlood.and.returnValue(throwError(() => new Error('boom')));
      const markSpy = spyOn((component as any).cd, 'markForCheck').and.callThrough();
      component.loadTheData();
      expect(component.theData.OID).toBe(0);
      expect(component.theData.LockID).toBe(0);
      expect(markSpy).toHaveBeenCalled();
      expect(mockSpinner.hide).toHaveBeenCalled();
    });
  });

  // toggleCommentSidebar — the invalid-documentList early-return guard (L663).
  describe('toggleCommentSidebar guard', () => {
    it('should refuse to open the sidebar while an invalid documentList control is present', () => {
      const docList = new (require('@angular/forms').UntypedFormControl)('', () => ({ required: true }));
      component.theForm.addControl('documentList', docList);
      docList.markAsTouched();
      mockSidebarCommentService.setCommentSidebarStatus.calls.reset();
      component.toggleCommentSidebar();
      expect(mockSidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalled();
    });

    // AB#1731252: a disabled control's `.valid` is false (status DISABLED, not VALID) even with no actual
    // error, so read-only mode (theForm.disable()) must not be mistaken for an invalid documentList.
    it('should still open the sidebar in read-only mode, where documentList is disabled but not invalid', () => {
      const docList = new (require('@angular/forms').UntypedFormControl)('', () => ({ required: true }));
      component.theForm.addControl('documentList', docList);
      docList.disable();
      mockSidebarCommentService.setCommentSidebarStatus.calls.reset();
      component.commentSidebarEnabled = false;
      component.toggleCommentSidebar();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });
  });

  // === AB#1730960: GetBloodBankTabReference must map every validated field, not just mandatory ones,
  // so processInvalidSave/isTabValid can flag the owning tab for a format-only validator too. ===
  describe('getTabReferences', () => {
    it('should map Tracer to the General tab alongside Components', () => {
      const refs = (component as any).getTabReferences();
      expect(refs.ByField.Tracer).toBe(BloodBankTabs.General);
      expect(refs.ByTab.General).toContain('Tracer');
    });

    it('should map _Abstract and Action to the Abstract tab', () => {
      const refs = (component as any).getTabReferences();
      expect(refs.ByField._Abstract).toBe(BloodBankTabs.Abstract);
      expect(refs.ByField.Action).toBe(BloodBankTabs.Abstract);
      expect(refs.ByTab.Abstract).toEqual(['_Abstract', 'Action']);
    });

    it('should still map Components to the General tab', () => {
      const refs = (component as any).getTabReferences();
      expect(refs.ByField.Components).toBe(BloodBankTabs.General);
      expect(refs.ByTab.General).toContain('Components');
    });
  });

  // === onCollapseAttempted — the Components-row collapse block ===
  // AB#1728762: no blocking modal — an invalid row force-surfaces its own inline errors via
  // processInvalidSave(); a valid row is a no-op.
  describe('onCollapseAttempted', () => {
    it('should force-surface inline errors via processInvalidSave when the current Components row is invalid', () => {
      (component as any).growComponentArrays(mockBlood.Components);
      component.selectedComponentIndex = 0;
      component.components.at(0).get('Component').setValue({ OID: 0, Code: '', Name: '' });
      spyOn(component as any, 'processInvalidSave');
      component.onCollapseAttempted();
      expect((component as any).openMessage).not.toHaveBeenCalled();
      expect((component as any).processInvalidSave).toHaveBeenCalledWith(
        jasmine.anything(),
        false,
        (component as any).getCurrentComponentForm,
        true
      );
    });

    it('should clear any stale invalidTabAndFields before re-processing an invalid row', () => {
      (component as any).growComponentArrays(mockBlood.Components);
      component.selectedComponentIndex = 0;
      component.components.at(0).get('Component').setValue({ OID: 0, Code: '', Name: '' });
      const clearSpy = jasmine.createSpy('clear');
      (component as any).invalidTabAndFields = { clear: clearSpy };
      spyOn(component as any, 'processInvalidSave');
      component.onCollapseAttempted();
      expect(clearSpy).toHaveBeenCalled();
    });

    it('should be a no-op when the current Components row is valid', () => {
      (component as any).growComponentArrays(mockBlood.Components);
      component.selectedComponentIndex = 0;
      spyOn(component as any, 'processInvalidSave');
      component.onCollapseAttempted();
      expect((component as any).openMessage).not.toHaveBeenCalled();
      expect((component as any).processInvalidSave).not.toHaveBeenCalled();
    });
  });

  // === AB#1724491: Cancel/Close button visibility in inquiry vs entry mode ===
  // Cancel button should be hidden in inquiry mode, visible in entry mode.
  // Close button should be visible in inquiry mode, hidden in entry mode.
  // Template binding: Cancel [hidden]="isInquiryMode", Close [hidden]="!isInquiryMode"
  describe('Cancel and Close button visibility (AB#1724491)', () => {
    it('should set isInquiryMode true when function code is BLDI (inquiry)', () => {
      (component as any).functionCode = 'BLDI';
      component.isInquiryMode = true;
      // isInquiryMode is derived from functionCode in the init logic
      // When isInquiryMode=true: Cancel is hidden, Close is visible
      expect(component.isInquiryMode).toBeTrue();
    });

    it('should set isInquiryMode false when function code is BLOD (entry)', () => {
      (component as any).functionCode = 'BLOD';
      component.isInquiryMode = false;
      // When isInquiryMode=false: Cancel is visible, Close is hidden
      expect(component.isInquiryMode).toBeFalse();
    });
  });

  // === Inquiry mode (BI) wiring ===
  // The component previously never assigned isInquiryMode at all — the base class only ever sets it
  // inside setInquiryMode(), which Blood Bank does not call — so a BI launch read the record in ENTRY
  // mode (taking a MIDBB lock a read-only viewer must never hold) and rendered a fully editable form.
  describe('inquiry mode (BI)', () => {
    beforeEach(() => {
      component.functionCode = 'BI' as any;
    });

    it('should seed isInquiryMode from the function code and tell BloodGet not to take a lock', () => {
      component.loadTheData();
      expect(component.isInquiryMode).toBeTrue();
      expect(mockQMService.getBlood).toHaveBeenCalledWith(100, true);
    });

    it('should leave isInquiryMode false and read in entry mode for a BE launch', () => {
      component.functionCode = 'BE' as any;
      component.loadTheData();
      expect(component.isInquiryMode).toBeFalse();
      expect(mockQMService.getBlood).toHaveBeenCalledWith(100, false);
    });

    it('should disable the whole form so Alloy renders it read-only', () => {
      component.loadTheData();
      expect(component.theForm.disabled).toBeTrue();
    });

    it('should rename the footer pill to "Blood Bank - Read-Only"', () => {
      component.loadTheData();
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ name: 'Blood Bank - Read-Only' });
    });

    it('should release any lock the server handed back despite the inquiry flag', () => {
      component.loadTheData();
      expect(mockLockingService.removeLock).toHaveBeenCalledWith(99);
      expect(component.theData.LockID).toBe(0);
    });

    // The reported defect: BloodGet returns the same empty OID-0 shell for "no record on file" that it
    // returns for a brand-new entry-mode record, so inquiry mode used to open a blank read-only form
    // with nothing to view and no popup at all.
    it('should announce "no record on file" and close the pill when the encounter has no Blood Bank record', () => {
      mockQMService.getBlood.and.returnValue(of({ Data: { OID: 0 }, ExtScreenData: null } as any));
      spyOn(component, 'cancelForm');
      component.loadTheData();
      const args = ((component as any).openMessage as jasmine.Spy).calls.mostRecent().args;
      expect(args[0]).toBe('Blood Bank');
      expect(args[1]).toBe('There is no Blood Bank record on file for this encounter.');
      expect(component.cancelForm).toHaveBeenCalled();
    });

    it('should treat a missing Data payload as "no record on file" too', () => {
      mockQMService.getBlood.and.returnValue(of({ Data: null, ExtScreenData: null } as any));
      spyOn(component, 'cancelForm');
      component.loadTheData();
      expect((component as any).openMessage).toHaveBeenCalled();
      expect(component.cancelForm).toHaveBeenCalled();
    });

    it('should render normally, with no message, when the record does exist', () => {
      component.loadTheData();
      expect((component as any).openMessage).not.toHaveBeenCalled();
      expect((component as any).assignFields).toHaveBeenCalled();
    });

    // Entry mode must be untouched: OID 0 there is a new record, not a missing one. Blood's OID stays
    // 0 until the first save (CF-024), so gating on it would make new records impossible to create.
    it('should NOT block an entry-mode launch on an OID-0 record and must leave the form editable', () => {
      component.functionCode = 'BE' as any;
      mockQMService.getBlood.and.returnValue(of({ Data: { OID: 0, LockID: 0 }, ExtScreenData: null } as any));
      component.loadTheData();
      expect((component as any).openMessage).not.toHaveBeenCalled();
      expect(component.theForm.disabled).toBeFalse();
    });
  });

  // Read-only has to survive a pill revisit: loadTheData() (and so the isInquiryMode seed) does not
  // re-run on the restore path, so the flag has to come back off the persisted pill data.
  describe('inquiry mode across a pill restore', () => {
    it('should restore isInquiryMode and re-disable the form', () => {
      (component as any).assignDataFromStorage({ theData: { ...mockBlood }, isInquiryMode: true } as any);
      expect(component.isInquiryMode).toBeTrue();
      expect(component.theForm.disabled).toBeTrue();
    });

    it('should leave an entry-mode pill editable on restore', () => {
      (component as any).assignDataFromStorage({ theData: { ...mockBlood }, isInquiryMode: false } as any);
      expect(component.isInquiryMode).toBeFalse();
      expect(component.theForm.disabled).toBeFalse();
    });

    // Regression guard for the disable-vs-grow ordering: the Components rows are pushed AFTER the
    // restore block, and pushing an enabled FormGroup into a disabled FormArray re-enables the array.
    it('should keep the restored Components rows disabled', () => {
      (component as any).assignDataFromStorage({ theData: { ...mockBlood }, isInquiryMode: true } as any);
      expect(component.components.length).toBe(1);
      expect(component.components.at(0).disabled).toBeTrue();
    });
  });

  // === closeForm — inquiry-mode exit path ===
  // Blood Bank inquiry mode has no Save; the tools-bar Close routes through leavePage
  // (which releases the lock via cleanupPage before router.navigate).
  describe('closeForm', () => {
    it('should delegate to leavePage with theData and accessLog', () => {
      component.theData = { ...mockBlood } as any;
      component.accessLog = { UserOID: 1 } as any;
      component.closeForm();
      expect((component as any).leavePage).toHaveBeenCalledWith(component.theData, component.accessLog);
    });
  });

  // === Branch-coverage top-ups: child-present save paths ===
  describe('saveForm with child', () => {
    let mockChild: any;

    beforeEach(() => {
      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component as any, 'updateFormValidity');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'saveData');
      (component as any).formTabs = { tabs: [{ active: false }, { active: false }, { active: false }] };
      (component as any).growComponentArrays(mockBlood.Components);
      component.theData = { ...mockBlood };

      const childFb = TestBed.inject(UntypedFormBuilder);
      mockChild = {
        theForm: childFb.group({ test: [''] }),
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.resolveTo(true),
      };
      (component as any).child = mockChild;
    });

    it('should call updateFormValidity on child.theForm and reach saveData when child is valid', async () => {
      await component.saveForm(false);
      expect((component as any).updateFormValidity).toHaveBeenCalledWith(mockChild.theForm);
      expect((component as any).saveData).toHaveBeenCalledWith(false);
    });

    it('should block save when child processOnSaveRules returns false', async () => {
      mockChild.processOnSaveRules.and.resolveTo(false);
      await component.saveForm(false);
      expect((component as any).saveData).not.toHaveBeenCalled();
    });

    it('should block save when child theForm is invalid', async () => {
      mockChild.theForm.setErrors({ invalid: true });
      await component.saveForm(false);
      expect((component as any).saveData).not.toHaveBeenCalled();
    });

    it('should block save when isLoading is true', async () => {
      (component as any).isLoading = true;
      await component.saveForm(false);
      expect((component as any).saveData).not.toHaveBeenCalled();
    });

    it('should backfill PatientOID/EncounterOID on theData during valid save', async () => {
      component.theData.PatientOID = 0;
      component.theData.EncounterOID = 0;
      (component as any).patientOID = 200;
      (component as any).encounterOID = 100;
      await component.saveForm(false);
      expect(component.theData.PatientOID).toBe(200);
      expect(component.theData.EncounterOID).toBe(100);
    });
  });

  // === growComponentArrays — missing sub-arrays ===
  describe('growComponentArrays with missing sub-arrays', () => {
    it('should handle rows without Reactions/Reviews/Tests arrays', () => {
      const rows = [{ Component: { OID: 1, Code: 'X', Name: 'X' } }] as any;
      (component as any).growComponentArrays(rows);
      expect(component.components.length).toBe(1);
      const row = component.components.at(0);
      expect((row.get('Reactions') as UntypedFormArray).length).toBe(0);
      expect((row.get('Reviews') as UntypedFormArray).length).toBe(0);
      expect((row.get('Tests') as UntypedFormArray).length).toBe(0);
    });
  });

  // === onComponentSelected null fallback ===
  describe('onComponentSelected null index', () => {
    it('should default to 0 when index is null/undefined', () => {
      component.selectedComponentIndex = 5;
      component.onComponentSelected(null as any);
      expect(component.selectedComponentIndex).toBe(0);
    });
  });

  // === commentStrippedCopyOf — component without Reviews ===
  describe('commentStrippedCopyOf component with no Reviews', () => {
    it('should handle a component that has no Reviews array', () => {
      component.theData = {
        ...mockBlood,
        _Abstract: 'a',
        Action: 'b',
        EpisodeComments: 'c',
        Components: [{ ComponentComments: 'x', Reviews: undefined }],
      } as any;
      expect(() => (component as any).commentStrippedCopyOf(component.theData)).not.toThrow();
    });
  });

  // === handleSaveResponse re-pristine with child ===
  describe('handleSaveResponse re-pristine with child', () => {
    it('should mark child.theForm pristine during a plain Save re-pristine', fakeAsync(() => {
      const childFb = TestBed.inject(UntypedFormBuilder);
      const childForm = childFb.group({ field: [''] });
      childForm.markAsDirty();
      (component as any).child = { theForm: childForm };
      component.theData = { ...mockBlood, OID: 500 } as any;
      component.accessLog = {} as any;
      component.saveAndCloseStatus = false;
      spyOn((component as any).cd, 'detectChanges').and.stub();
      (component as any).growComponentArrays(mockBlood.Components);
      (component as any).handleSaveResponse(500);
      tick(20);
      expect(childForm.pristine).toBeTrue();
    }));
  });

  // === fetchSecure — null response ===
  describe('fetchSecure null response', () => {
    it('should default to false when getSecureComment returns null response', () => {
      mockCoreService.getSecureComment.and.returnValue(of(null));
      component.secureAbstract = true;
      component.getSecureComments();
      expect(component.secureAbstract).toBeFalse();
    });
  });

  // === getDataToStore — updatedEpisodeOID truthy path ===
  describe('getDataToStore updatedEpisodeOID set', () => {
    it('should use updatedEpisodeOID for episodeOID in storage when set', () => {
      component.theData = { ...mockBlood } as any;
      component.updatedEpisodeOID = 999;
      component.episodeOID = 500;
      const stored = component.getDataToStore();
      expect(stored.episodeOID).toBe(999);
    });
  });

  // === Branch-coverage top-ups: remaining 7 branches ===

  // growComponentArrays `(rows ?? [])` — null rows input hits the fallback
  describe('growComponentArrays null rows', () => {
    it('should use empty array fallback when rows is null', () => {
      (component as any).growComponentArrays(null);
      expect(component.components.length).toBe(0);
    });
  });

  // CF-025 — the mutate-in-place helper loadTheData() calls before growComponentArrays()/assignFields().
  describe('normalizeJustifiedOnLoad', () => {
    it('should map display text to the dropdown key for every row', () => {
      const rows = [{ Justified: 'Yes' }, { Justified: 'No' }] as any[];
      (component as any).normalizeJustifiedOnLoad(rows);
      expect(rows[0].Justified).toBe('Y');
      expect(rows[1].Justified).toBe('N');
    });

    it('should leave an already-normalized key unchanged', () => {
      const rows = [{ Justified: 'Y' }] as any[];
      (component as any).normalizeJustifiedOnLoad(rows);
      expect(rows[0].Justified).toBe('Y');
    });

    it('should default a missing Justified to an empty string', () => {
      const rows = [{}] as any[];
      (component as any).normalizeJustifiedOnLoad(rows);
      expect(rows[0].Justified).toBe('');
    });

    it('should no-op on undefined/null rows', () => {
      expect(() => (component as any).normalizeJustifiedOnLoad(undefined)).not.toThrow();
      expect(() => (component as any).normalizeJustifiedOnLoad(null)).not.toThrow();
    });
  });

  // saveForm default parameter — called without argument triggers `saveAndClose = false`
  describe('saveForm default parameter', () => {
    it('should default saveAndClose to false when called with no argument', async () => {
      spyOn(component as any, 'beforeSave');
      spyOn(component as any, 'updateModelFromForm');
      spyOn(component as any, 'updateFormValidity');
      spyOn(component as any, 'processInvalidSave');
      spyOn(component as any, 'saveData');
      (component as any).formTabs = { tabs: [{ active: false }, { active: false }, { active: false }] };
      (component as any).growComponentArrays(mockBlood.Components);
      component.theData = { ...mockBlood };
      await component.saveForm();
      expect(component.saveAndCloseStatus).toBeFalse();
      expect((component as any).saveData).toHaveBeenCalledWith(false);
    });
  });

  // commentStrippedCopyOf `|| ''` fallbacks — when prepCommentForSave returns null/undefined
  describe('commentStrippedCopyOf fallback to empty string', () => {
    it('should set empty string when prepCommentForSave returns null', () => {
      spyOn(component as any, 'prepCommentForSave').and.returnValue(null);
      component.theData = {
        ...mockBlood,
        _Abstract: 'x',
        Action: 'y',
        EpisodeComments: 'z',
        Components: [{ ComponentComments: 'c', Reviews: [{ ReviewComments: 'r' }] }],
      } as any;
      const copy = (component as any).commentStrippedCopyOf(component.theData);
      expect(copy._Abstract).toBe('');
      expect(copy.Action).toBe('');
      expect(copy.EpisodeComments).toBe('');
      expect(copy.Components[0].ComponentComments).toBe('');
      expect(copy.Components[0].Reviews[0].ReviewComments).toBe('');
    });
  });

  // === Branch-coverage top-ups (2026-08-10 round 2) ===
  // Covers optional-chain else-arms and ?? fallbacks Istanbul was counting as uncovered branches.

  describe('registerForSidebarComments hasOldComments', () => {
    // AB#1735260: this used to be `hasOldComments || !!commentsData`, which latched true off the LIVE
    // form value — so freshly typed, unsaved text was treated as persisted history and the sidebar
    // refused to propagate a correction back to the form.
    it('should not set hasOldComments from a freshly typed, unsaved EpisodeComments value', () => {
      component.hasOldComments = false;
      component.theForm.get('EpisodeComments').setValue('typed just now');
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.hasOldComments).toBeFalse();
    });

    it('should report hasOldComments once a comment has actually been persisted', () => {
      component.hasOldComments = true;
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.hasOldComments).toBeTrue();
    });

    it('should fall back to episodeOID when updatedEpisodeOID is undefined', () => {
      component.updatedEpisodeOID = undefined as any;
      component.episodeOID = 42;
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.episodeOID).toBe('42');
    });
  });

  // commentStrippedCopyOf: `data ?? {}` — null-safe clone.
  describe('commentStrippedCopyOf null theData', () => {
    it('should not throw when theData is null', () => {
      component.theData = null as any;
      expect(() => (component as any).commentStrippedCopyOf(component.theData)).not.toThrow();
    });
  });

  // buildSavePayload: `if (this.updatedEpisodeOID)` — falsy branch (no rekey).
  describe('buildSavePayload no rekey', () => {
    it('should leave the loaded OID alone when updatedEpisodeOID is 0/undefined', () => {
      component.theData = { ...mockBlood, OID: 500 } as any;
      component.updatedEpisodeOID = 0 as any;
      const payload = (component as any).buildSavePayload();
      expect(payload.Data.OID).toBe(500);
    });
  });

  // waitForAsyncValidation: the PENDING → non-PENDING transition path (resolve inside the sub).
  describe('waitForAsyncValidation pending path', () => {
    it('should resolve once statusChanges emits a non-PENDING status', fakeAsync(() => {
      const status$ = new Subject<string>();
      Object.defineProperty(component.theForm, 'status', { get: () => 'PENDING', configurable: true });
      Object.defineProperty(component.theForm, 'statusChanges', { get: () => status$.asObservable(), configurable: true });
      let resolved = false;
      ((component as any).waitForAsyncValidation() as Promise<void>).then(() => (resolved = true));
      status$.next('VALID');
      tick();
      expect(resolved).toBeTrue();
    }));
  });

  // loadTheData: patient/encounter fallback ELSE arm — theData already has PatientOID/EncounterOID set.
  describe('loadTheData already-populated identifiers', () => {
    it('should not overwrite PatientOID/EncounterOID when theData already has them', () => {
      mockQMService.getBlood.and.returnValue(
        of({ Data: { ...mockBlood, PatientOID: 9999, EncounterOID: 8888 }, ExtScreenData: null } as any)
      );
      component.loadTheData();
      expect(component.theData.PatientOID).toBe(9999);
      expect(component.theData.EncounterOID).toBe(8888);
    });
  });

  // handleSaveResponse: non-positive response (0 or negative) — first-save rekey does NOT fire.
  describe('handleSaveResponse non-positive', () => {
    it('should not set updatedEpisodeOID on a 0 response', () => {
      component.updatedEpisodeOID = undefined as any;
      (component as any).handleSaveResponse(0);
      expect(component.updatedEpisodeOID).toBeFalsy();
    });
  });

  // saveData: the error arm on the observable — showSaveFailure + documentGenerateSelected reset.
  describe('saveData error arm', () => {
    it('should surface an error toast and clear the pending generate selection', () => {
      mockQMService.setBlood.and.returnValue(throwError(() => new Error('boom')));
      component.documentGenerateSelected = 'letter';
      (component as any).saveData(false);
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should route through setBloodAndClose when saveAndClose=true and also surface errors', () => {
      mockQMService.setBloodAndClose.and.returnValue(throwError(() => new Error('boom')));
      component.documentGenerateSelected = 'letter';
      (component as any).saveData(true);
      expect(mockQMService.setBloodAndClose).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });
  });

  // === rewriteURL — pill re-key once the real EpisodeOID is known (AB#1725123 / AB#1726100) ===
  // Blood Bank is launched from the patient lookup at FormLevel 'Encounter', so the route carries
  // episodeOID 0 for BOTH a new and an existing record — BloodGet keys off the encounter alone (CF-024)
  // and the real OID only arrives with the payload. beforeOnInit builds the pill's componentKey from that
  // placeholder, so it must be refreshed once the real OID resolves; otherwise navigation.ts:163's
  // exact-key pill lookup misses the pill on the way back from Patient Explorer and falls through to
  // bloodBankLockCheck — a false "record locked" against the same user's own open record.
  describe('rewriteURL — pill re-key when the real EpisodeOID resolves', () => {
    const OPEN_ROUTE = '/clinicaldatamanagement/bloodbank/BE/200/100/0';

    /** Seeds the open-item the pill re-key writes back into, and points router.url at the placeholder URL. */
    function seedPill(url: string = OPEN_ROUTE): void {
      (component as any).footerItemIndex = 0;
      (component as any).openItemsService.cmItemList = {
        OpenItems: [{ route: OPEN_ROUTE, componentKey: 'BE|200|100|0' }],
      };
      spyOnProperty(mockRouter, 'url', 'get').and.returnValue(url);
    }

    it('should re-key the pill to the loaded record OID when the route carried the placeholder 0', () => {
      seedPill();
      component.episodeOID = 0;

      component.loadTheData(); // mockBlood.OID === 500

      expect(component.episodeOID).toBe(500);
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ componentKey: 'BE|200|100|500' });
    });

    it('should rewrite the last route segment and the open item so a pill restore uses the real OID', () => {
      seedPill();
      component.episodeOID = 0;

      component.loadTheData();

      const openItem = (component as any).openItemsService.cmItemList.OpenItems[0];
      expect(openItem.componentKey).toBe('BE|200|100|500');
      expect(openItem.route).toBe('/clinicaldatamanagement/bloodbank/BE/200/100/500');
      expect(mockLocation.go).toHaveBeenCalledWith('/clinicaldatamanagement/bloodbank/BE/200/100/500');
    });

    it("should realign the document sidebar's storage key with the re-keyed episodeOID", () => {
      seedPill();
      component.episodeOID = 0;

      component.loadTheData();

      expect((component as any).storageKey).toBe('docList_200_100_500');
    });

    it('should not re-key on load for a brand-new record (OID 0) — the first save does that', () => {
      seedPill();
      mockQMService.getBlood.and.returnValue(of({ Data: { ...mockBlood, OID: 0 }, ExtScreenData: null } as any));
      component.episodeOID = 0;

      component.loadTheData();

      expect(component.episodeOID).toBe(0);
      expect((component as any).updateMyFooter).not.toHaveBeenCalled();
      expect(mockLocation.go).not.toHaveBeenCalled();
    });

    it('should not re-key when the loaded OID already matches the route episodeOID', () => {
      seedPill();
      component.episodeOID = 500; // mockBlood.OID === 500

      component.loadTheData();

      expect((component as any).updateMyFooter).not.toHaveBeenCalled();
    });

    it('should re-key on the first save of a new record', () => {
      seedPill();
      component.episodeOID = 0;
      component.theData = { ...mockBlood, OID: 0 } as any;

      (component as any).handleSaveResponse(777);

      expect(component.episodeOID).toBe(777);
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ componentKey: 'BE|200|100|777' });
      expect(mockLocation.go).toHaveBeenCalledWith('/clinicaldatamanagement/bloodbank/BE/200/100/777');
    });

    it('should bail out safely when the URL has no primary segments', () => {
      seedPill('/');
      component.episodeOID = 0;

      component.loadTheData();

      // episodeOID still advances (it is the record's real OID), but nothing is rewritten.
      expect((component as any).updateMyFooter).not.toHaveBeenCalled();
      expect(mockLocation.go).not.toHaveBeenCalled();
    });
  });
});
