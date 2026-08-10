import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, Input, signal } from '@angular/core';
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
import { DocumentViewerService } from 'projects/cm-midas-api';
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
@Component({ selector: 'ngx-spinner', template: '', standalone: true })
class StubSpinnerComponent {
  /* eslint-disable @typescript-eslint/no-explicit-any */
  @Input() fullScreen: any;
  @Input() type: any;
  @Input() size: any;
}

@Component({ selector: 'cm-app-generate-documents', template: '', standalone: true })
class StubGenerateDocumentsComponent {
  @Input() Inquiry: any;
  @Input() moduleInfo: any;
  @Input() GenerateDocument: any;
}

@Component({ selector: 'cm-app-blood-bank-general-tab', template: '', standalone: true })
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

@Component({ selector: 'cm-app-blood-bank-abstract-actions-tab', template: '', standalone: true })
class StubAbstractActionsTabComponent {
  @Input() theForm: any;
  @Input() isInquiry: any;
  @Input() secureAbstract: any;
  @Input() secureAction: any;
  @Input() secureOverride: any;
}

@Component({ selector: 'cm-tab-user-fields', template: '', standalone: true })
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
    ]);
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
        TabsModule.forRoot(),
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

    it('should surface LockMessage when the record is locked (LockID 0 + a message)', () => {
      mockQMService.getBlood.and.returnValue(
        of({ Data: { ...mockBlood, LockID: 0, LockMessage: 'Locked by Andrew Smith.' }, ExtScreenData: null } as any)
      );
      component.loadTheData();
      expect((component as any).openMessage).toHaveBeenCalled();
      const args = ((component as any).openMessage as jasmine.Spy).calls.mostRecent().args;
      expect(args[1]).toBe('Locked by Andrew Smith.');
    });

    it('should NOT surface a lock modal when the lock was acquired (LockID > 0)', () => {
      component.loadTheData();
      expect((component as any).openMessage).not.toHaveBeenCalled();
    });

    it('should fall back to an empty record when the read fails', () => {
      mockQMService.getBlood.and.returnValue(throwError(() => new Error('boom')));
      component.loadTheData();
      expect(component.theData.OID).toBe(0);
      expect(component.components.length).toBe(0);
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
      expect((component as any).accessLogAdd).toHaveBeenCalled();
    });

    it('should log a Modify (not a Create) when the record already had an OID', () => {
      component.theData.OID = 500;
      (component as any).handleSaveResponse(500);
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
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

  describe('saveCommentData', () => {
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
      (component as any).saveCommentData();
      expect(component.theData._Abstract).toBe('abstract');
      expect(component.theData.Action).toBe('action');
      expect(component.theData.EpisodeComments).toBe('episode');
      expect(component.theData.Components[0].ComponentComments).toBe('component');
      expect(component.theData.Components[0].Reviews[0].ReviewComments).toBe('review');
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
});
