import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, signal, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule } from 'ngx-toastr';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';

import { AccessLogAction, DictFilter, MidasFunctions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { EpisodeselectComponent } from 'src/cm-core/modal/episodeselect/episodeselect.component';
import { DrugTherapyTabs } from 'src/cm-model/quality-management';
import {
  AccessLogService,
  AuthenticationService,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
} from 'src/cm-services/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { DrugTherapyComponent } from './drug-therapy.component';

// ===== Stub child components =====
@Component({ selector: 'ngx-spinner', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubSpinnerComponent {
  @Input() fullScreen: unknown;
  @Input() type: unknown;
  @Input() size: unknown;
}

@Component({ selector: 'cm-app-generate-documents', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubGenerateDocumentsComponent {
  @Input() Inquiry: unknown;
  @Input() moduleInfo: unknown;
}

@Component({ selector: 'cm-drug-therapy-general', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubDrugTherapyGeneralComponent {
  @Input() theForm: unknown;
  @Input() theModel: unknown;
  @Input() submittedInvalid: unknown;
  @Input() isInquiry: unknown;
  @Input() functionCode: unknown;
  @Input() encounterOID: unknown;
  @Input() patientOID: unknown;
  @Input() drugSnomedParameter: unknown;
}

@Component({ selector: 'cm-tab-user-fields', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubUserFieldsComponent {
  @Input() formRawData: unknown;
  @Input() isInquiry: unknown;
  @Input() deferRenderUntilSelected: unknown;
  @Input() tabIsSelected: unknown;
}

describe('DrugTherapyComponent', () => {
  let component: DrugTherapyComponent;
  let fixture: ComponentFixture<DrugTherapyComponent>;
  let router: Router;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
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
  let mockUIControlComponentService: any;
  let mockLocation: jasmine.SpyObj<Location>;
  let mockDocumentService: jasmine.SpyObj<DocumentService>;
  let mockSidebarCommentService: jasmine.SpyObj<SidebarCommentsService>;
  let mockCommonPropertiesService: jasmine.SpyObj<CommonPropertiesService>;

  const mockUser: any = { OID: 1, UserOID: 1, UserName: 'testuser', AuthFunctionsObj: {}, WorklistFunctionsObj: {} };

  const mockDrugTherapy: any = {
    OID: 55,
    LockID: 123,
    ExtScreenID: '1',
    Drug: { OID: 77, Code: 'D1', Name: 'Aspirin' },
    DateAdministered: '01/01/2024',
    Dose: '10mg',
    AdverseReactions: [{ Reaction: { OID: 9, Code: 'R1', Name: 'Rash' }, ReactionName: 'Rash' }],
    Justified: 'Yes',
    Comments: 'a comment',
  };

  const mockPatient: any = {
    Info: { PatientOID: 200, Name: 'Doe,John', EncStartDate: '2024-01-01', EncType: 'IP', EpisodeOID: 10 },
  };

  const storedData = (overrides: any = {}): any => ({
    functionCode: MidasFunctions.DTE,
    isInquiryMode: false,
    encounterOID: 100,
    patientOID: 200,
    episodeOID: 10,
    theData: { ...mockDrugTherapy },
    extScreenData: null,
    isDirty: false,
    submittedInvalid: false,
    accessLogID: 7,
    secureComments: false,
    secureOverride: false,
    invalidTabAndFields: new Map(),
    commentSidebarState: false,
    loadedUserFields: false,
    renderedUf: false,
    hasMandatoryField: false,
    isInvalidUf: false,
    hasMandatoryUserFieldsRules: false,
    patient: mockPatient,
    ...overrides,
  });

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
      'getUser',
      'isUserLoggedIn',
    ]);
    mockAuthService.getUser.and.returnValue(mockUser);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockAuthService.isUserLoggedIn.and.returnValue(false);

    mockPatientService = jasmine.createSpyObj('PatientService', ['getPatDemo', 'setPatient', 'clearPatient']);
    mockPatientService.getPatDemo.and.returnValue(of({ ...mockPatient, Info: { ...mockPatient.Info } }));
    (mockPatientService as any).expanded = false;

    mockRoute = {
      snapshot: {
        paramMap: {
          get: (key: string) => {
            const params: any = {
              FunctionCode: MidasFunctions.DTE,
              EncounterOID: '100',
              PatientOID: '200',
              EpisodeOID: '10',
              UserOID: '1',
            };
            return params[key] ?? null;
          },
        },
      },
    };

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as any).onHidden = new Subject<void>();
    (mockModalService as any).onHide = new Subject<void>();

    mockOpenItemsService = jasmine.createSpyObj('OpenitemsService', [
      'getItem',
      'getItemList',
      'getItemProp',
      'setItemIsDirty',
      'setItemBlockClose',
      'closePill',
      'handleDirtyStatus',
      'cameFromWorklist',
    ]);
    mockOpenItemsService.cameFromWorklist.and.returnValue(false);
    mockOpenItemsService.getItem.and.returnValue({
      componentKey: 'DTE|200|100|10',
      id: 0,
      route: '/clinicaldatamanagement/drug-therapy/DTE/200/100/10',
    } as any);
    mockOpenItemsService.getItemList.and.returnValue([]);
    mockOpenItemsService.getItemProp.and.returnValue(false);
    (mockOpenItemsService as any).lockIdEvent = new Subject<number[]>();
    (mockOpenItemsService as any).pillCloseEvent = new Subject();
    (mockOpenItemsService as any).pillStatus = new Subject();
    (mockOpenItemsService as any).cmItemList = { OpenItems: [] };

    mockLockingService = jasmine.createSpyObj('LockingService', ['lockCheck', 'removeLock']);
    mockLockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as any));

    mockCoreService = jasmine.createSpyObj('CoreService', [
      'getSecureComment',
      'setCommonCodes',
      'cleanupSecureCommentsFrom',
      'getEpisodes',
      'documentCMDocListSet',
    ]);
    mockCoreService.documentCMDocListSet.and.returnValue(of(0));
    mockCoreService.getSecureComment.and.returnValue(of({ Secured: false }));
    mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [{ OID: 11 }] }));
    mockCoreService.countOfDocument = signal(false);
    mockCoreService.listOfDocument = signal(false);

    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog', 'setAccessLogAction']);
    mockAccessLogService.addAuditLog.and.returnValue(of(0));

    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getRules', 'setUserFieldLoaded']);
    (mockFieldRulesService as any).showRules$ = of(false);
    (mockFieldRulesService as any).userFieldLoaded$ = new BehaviorSubject(false);

    mockLoaderService = jasmine.createSpyObj('LoaderService', ['setLoading']);
    (mockLoaderService as any).isLoading = new BehaviorSubject(false);

    mockQMService = jasmine.createSpyObj('QMService', ['getDrugTherapy', 'setDrugTherapy']);
    mockQMService.getDrugTherapy.and.returnValue(
      of({ Data: { ...mockDrugTherapy }, ExtScreenData: null } as any)
    );
    mockQMService.setDrugTherapy.and.returnValue(of(10));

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

    mockUIControlComponentService = {
      GenericUF: new BehaviorSubject(false),
      saveOrTabDeferGeneric: new BehaviorSubject(false),
      formPatchCompleted: signal(false),
      clearUIControlList: jasmine.createSpy('clearUIControlList'),
      addUIControlNameToList: jasmine.createSpy('addUIControlNameToList'),
    };

    mockLocation = jasmine.createSpyObj('Location', ['go']);

    mockDocumentService = jasmine.createSpyObj('DocumentService', ['documentCount', 'refreshDocumentCount']);
    mockDocumentService.documentCount.and.returnValue(of(4));

    mockSidebarCommentService = jasmine.createSpyObj('SidebarCommentsService', [
      'setCommentSidebarStatus',
      'getCommentSidebarStatus',
      'setCommentDetails',
      'getCommentDetails',
      'setDocumentSidebarStatus',
      'getDocumentSidebarStatus',
      'setDocumentDetails',
      'getDocumentDetails',
    ]);
    mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(false));
    mockSidebarCommentService.getDocumentSidebarStatus.and.returnValue(of(false));
    mockSidebarCommentService.getCommentDetails.and.returnValue(of(''));

    mockCommonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', ['getModuleCPTCopyrightNotice']);
    mockCommonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    await TestBed.configureTestingModule({
      declarations: [
        DrugTherapyComponent,
        StubSpinnerComponent,
        StubGenerateDocumentsComponent,
        StubDrugTherapyGeneralComponent,
        StubUserFieldsComponent,
      ],
      imports: [
        FormsModule,
        ReactiveFormsModule,
        HttpClientTestingModule,
        RouterTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        TabsModule,
        ToastrModule.forRoot(),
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
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
      ],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DrugTherapyComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    spyOn(sessionStorage, 'getItem').and.returnValue(null);
    spyOn(sessionStorage, 'setItem');
    spyOn(sessionStorage, 'removeItem');

    component.functionCode = MidasFunctions.DTE;
    (component as any).encounterOID = 100;
    (component as any).patientOID = 200;
    component.episodeOID = 10;

    // Base-class collaborators stubbed out — exercised by modulecomponent.spec.
    spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
    spyOn(component as any, 'updateMyFooter');
    spyOn(component as any, 'cleanupPage');
    spyOn(component as any, 'getReturnRoute').and.returnValue('/worklist');
    spyOn(component as any, 'handleCriticalError');
    spyOn(component as any, 'accessLogAdd');
    spyOn(component as any, 'loadTheData');
    spyOn(component as any, 'saveDataToSessionStorage');
    spyOn(component as any, 'openMessage').and.callFake(() => {
      (component as any).messageRef = { content: { value: 'Cancel' }, hide: jasmine.createSpy('hide') };
      return of('');
    });
  });

  afterEach(() => {
    component?.lockIdSubscription?.unsubscribe();
    component?.dtLockSubscription?.unsubscribe();
    fixture?.destroy();
  });

  // ===== Creation =====
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should resolve the module function for DTE', () => {
    expect((component as any).careManagementFunctions).toBeTruthy();
  });

  // ===== Default properties =====
  describe('default properties', () => {
    it('should have displayTabs false before init', () => {
      expect(component.displayTabs).toBeFalse();
    });

    it('should have commentSidebarEnabled false', () => {
      expect(component.commentSidebarEnabled).toBeFalse();
    });

    it('should have lastCommentStatus false', () => {
      expect(component.lastCommentStatus).toBeFalse();
    });

    it('should have secureComments false', () => {
      expect(component.secureComments).toBeFalse();
    });

    it('should have disableUserFieldsForm false', () => {
      expect(component.disableUserFieldsForm).toBeFalse();
    });

    it('should have disableGeneralForm false', () => {
      expect(component.disableGeneralForm).toBeFalse();
    });

    it('should default drugFilter to the SNOMED hierarchy filter', () => {
      expect(component.drugFilter).toBe(DictFilter.FormularySNOMEDHierarchy);
    });

    it('should default drugSnomedParameter to "0"', () => {
      expect(component.drugSnomedParameter).toBe('0');
    });

    it('should have loadedUserFields false', () => {
      expect(component.loadedUserFields).toBeFalse();
    });

    it('should have renderedUF false', () => {
      expect(component.renderedUF).toBeFalse();
    });

    it('should have isInvalidUF false', () => {
      expect(component.isInvalidUF).toBeFalse();
    });

    it('should have documentGenerateSelected null', () => {
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should build the drug therapy form up front', () => {
      expect(component.drugTherapyForm).toBeTruthy();
    });
  });

  // ===== getDefaultDrugTherapyForm =====
  describe('getDefaultDrugTherapyForm', () => {
    it('should contain all General controls', () => {
      const form = component.getDefaultDrugTherapyForm();
      [
        'Drug',
        'DateAdministered',
        'Dose',
        'Route',
        'Frequency',
        'Duration',
        'AdverseReactions',
        'Physician',
        'Indication',
        'Use',
        'BloodLevel',
        'Justified',
        'Tracer',
        'Comments',
      ].forEach((name) => expect(form.get(name)).withContext(name).toBeTruthy());
    });

    it('should require Drug', () => {
      const form = component.getDefaultDrugTherapyForm();
      form.get('Drug')?.setValue('');
      expect(form.get('Drug')?.hasError('required')).toBeTrue();
    });

    it('should NOT require DateAdministered', () => {
      const form = component.getDefaultDrugTherapyForm();
      form.get('DateAdministered')?.setValue('');
      expect(form.get('DateAdministered')?.hasError('required')).toBeFalse();
      expect(form.get('DateAdministered')?.valid).toBeTrue();
    });

    it('should flag DateAdministered with invalid syntax', () => {
      const form = component.getDefaultDrugTherapyForm();
      form.get('DateAdministered')?.setValue('not-a-date');
      expect(form.get('DateAdministered')?.hasError('dateSyntax')).toBeTrue();
    });

    it('should limit Dose to 10 characters', () => {
      const form = component.getDefaultDrugTherapyForm();
      form.get('Dose')?.setValue('12345678901');
      expect(form.get('Dose')?.hasError('maxlength')).toBeTrue();
    });

    it('should limit Duration to 10 characters', () => {
      const form = component.getDefaultDrugTherapyForm();
      form.get('Duration')?.setValue('12345678901');
      expect(form.get('Duration')?.hasError('maxlength')).toBeTrue();
    });

    it('should limit BloodLevel to 10 characters', () => {
      const form = component.getDefaultDrugTherapyForm();
      form.get('BloodLevel')?.setValue('12345678901');
      expect(form.get('BloodLevel')?.hasError('maxlength')).toBeTrue();
    });

    it('should limit Tracer to 100 characters', () => {
      const form = component.getDefaultDrugTherapyForm();
      form.get('Tracer')?.setValue('x'.repeat(101));
      expect(form.get('Tracer')?.hasError('maxlength')).toBeTrue();
    });

    it('should model AdverseReactions as a FormArray with one seeded row', () => {
      const form = component.getDefaultDrugTherapyForm();
      const arr = form.get('AdverseReactions');
      expect(arr instanceof UntypedFormArray).toBeTrue();
      expect((arr as UntypedFormArray).length).toBe(1);
    });

    it('should keep Justified as a string value (not boolean)', () => {
      const form = component.getDefaultDrugTherapyForm();
      form.get('Justified')?.setValue('Yes');
      expect(form.get('Justified')?.value).toBe('Yes');
    });
  });

  // ===== adverseReactions getter =====
  describe('adverseReactions', () => {
    it('should return the AdverseReactions form array', () => {
      expect(component.adverseReactions instanceof UntypedFormArray).toBeTrue();
    });
  });

  // ===== getTabReferences =====
  describe('getTabReferences', () => {
    it('should return the Drug Therapy tab reference', () => {
      const refs = (component as any).getTabReferences();
      expect(refs.ByField.Drug).toBe(DrugTherapyTabs.General);
      expect(refs.ByField.AdverseReactions).toBe(DrugTherapyTabs.General);
      expect(refs.ByTab.General).toEqual(['Drug', 'DateAdministered', 'AdverseReactions']);
    });
  });

  // ===== ngOnInit =====
  describe('ngOnInit', () => {
    it('should show the spinner and display tabs', () => {
      component.ngOnInit();
      expect(mockSpinner.show).toHaveBeenCalled();
      expect(component.displayTabs).toBeTrue();
    });

    it('should reset save/validation state', () => {
      component.ngOnInit();
      expect(component.saveClicked).toBeFalse();
      expect(mockRulesService.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(mockRulesService.setclikedsaveformStatus).toHaveBeenCalledWith(false);
    });

    it('should assign theForm to the drug therapy form', () => {
      component.ngOnInit();
      expect(component.theForm).toBe(component.drugTherapyForm);
    });

    it('should enable the generic user fields flag', () => {
      component.ngOnInit();
      expect(mockUIControlComponentService.GenericUF.value).toBeTrue();
    });

    it('should read the episodeOID from the route', () => {
      component.ngOnInit();
      expect(component.episodeOID).toBe(10);
    });

    it('should call initializePageTracking when encounterOID is not set', () => {
      (component as any).encounterOID = 0;
      spyOn(component, 'initializePageTracking');
      component.ngOnInit();
      expect(component.initializePageTracking).toHaveBeenCalled();
    });

    it('should not call initializePageTracking when encounterOID is already set', () => {
      spyOn(component, 'initializePageTracking');
      component.ngOnInit();
      expect(component.initializePageTracking).not.toHaveBeenCalled();
    });

    it('should load the patient when it is missing', () => {
      (component as any).patient = null;
      spyOn(component, 'getPatientFromDB').and.returnValue(of(null).subscribe());
      component.ngOnInit();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
      expect(component.getPatientFromDB).toHaveBeenCalled();
    });

    it('should not load the patient when patientOID is 0', () => {
      (component as any).patient = null;
      (component as any).patientOID = 0;
      spyOn(component, 'getPatientFromDB');
      component.ngOnInit();
      expect(component.getPatientFromDB).not.toHaveBeenCalled();
    });

    it('should load the drug therapy record when not already loaded', () => {
      component.drugTherapy = null;
      spyOn(component, 'getDrugTherapyFromDB');
      component.ngOnInit();
      expect(component.getDrugTherapyFromDB).toHaveBeenCalled();
    });

    it('should not reload the drug therapy record when already loaded', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      spyOn(component, 'getDrugTherapyFromDB');
      component.ngOnInit();
      expect(component.getDrugTherapyFromDB).not.toHaveBeenCalled();
    });

    it('should build moduleInfo from the route parameters', () => {
      component.ngOnInit();
      expect(component.moduleInfo).toEqual({
        functionCode: MidasFunctions.DTE,
        EncounterOID: '100',
        EpisodeOID: '10',
        UserOID: 1,
        PageSize: 5,
        PatientOID: '200',
      });
    });

    it('should set valueData and count documents', () => {
      component.ngOnInit();
      expect(component.valueData.PatientOID).toBe(200);
      expect(component.valueData.FocusOID).toBeNull();
      expect(mockDocumentService.documentCount).toHaveBeenCalled();
      expect(component.documentLength).toBe(4);
    });

    it('should register the document sidebar', () => {
      component.ngOnInit();
      expect(mockSidebarCommentService.getDocumentSidebarStatus).toHaveBeenCalled();
    });

    it('should resolve secure comments', () => {
      spyOn(component, 'setSecureComments');
      component.ngOnInit();
      expect(component.setSecureComments).toHaveBeenCalled();
    });

    it('should clean up the page for every lockId pushed on lockIdEvent', () => {
      component.ngOnInit();
      ((mockOpenItemsService as any).lockIdEvent as Subject<number[]>).next([5, 6]);
      expect((component as any).cleanupPage).toHaveBeenCalledWith(5);
      expect((component as any).cleanupPage).toHaveBeenCalledWith(6);
    });

    it('should cancel the form when its own pill is closed', () => {
      component.ngOnInit();
      spyOn(component, 'cancelForm');
      ((mockOpenItemsService as any).pillCloseEvent as Subject<any>).next({
        id: (component as any).footerItemIndex,
        closeDirtyForm: true,
      });
      expect(component.cancelForm).toHaveBeenCalled();
    });

    it('should ignore pill close events for other pills', () => {
      component.ngOnInit();
      spyOn(component, 'cancelForm');
      ((mockOpenItemsService as any).pillCloseEvent as Subject<any>).next({ id: 999, closeDirtyForm: false });
      expect(component.cancelForm).not.toHaveBeenCalled();
    });

    it('should build the storage key the document-list sidebar uses', () => {
      component.ngOnInit();
      // Must match document-list.component.ts:269-271 — see the comment on the assignment.
      expect(component.storageKey).toBe('docList_200_100_10');
    });

    it('should never hand the sidebar a null documentList when the panel is already open', () => {
      // getDocumentSidebarStatus is a BehaviorSubject: a panel left open on the previous page emits true
      // synchronously from ngOnInit, so the documentList control has to exist by then.
      mockSidebarCommentService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.ngOnInit();
      expect(mockSidebarCommentService.setDocumentDetails).toHaveBeenCalled();
      const details = mockSidebarCommentService.setDocumentDetails.calls.mostRecent().args[0] as any;
      expect(details.documentList).toBe(component.drugTherapyForm.get('documentList'));
      expect(details.documentList).toBeTruthy();
      expect(details.episodeOID).toBe(10);
    });
  });

  // ===== ngAfterViewInit =====
  describe('ngAfterViewInit', () => {
    beforeEach(() => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)) as any, 'ngAfterViewInit');
    });

    it('should call the base implementation with form and data', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      component.ngAfterViewInit();
      expect(
        (Object.getPrototypeOf(Object.getPrototypeOf(component)) as any).ngAfterViewInit
      ).toHaveBeenCalledWith(component.drugTherapyForm, component.drugTherapy);
    });

    it('should restore the comment panel and patch Comments when enabled', fakeAsync(() => {
      component.commentSidebarEnabled = true;
      component.drugTherapy = { ...mockDrugTherapy };
      // registerForSidebarComments re-reads the shared status stream, which the mock emits as false.
      spyOn(component, 'registerForSidebarComments');
      component.ngAfterViewInit();
      tick(100);
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
      expect(component.drugTherapyForm.get('Comments')?.value).toBe('a comment');
    }));

    it('should not open the comment panel when disabled', fakeAsync(() => {
      component.commentSidebarEnabled = false;
      component.ngAfterViewInit();
      tick(100);
      expect(mockSidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalledWith(true);
    }));

    it('should register the comment sidebar subscriptions', fakeAsync(() => {
      spyOn(component, 'registerForSidebarComments');
      component.ngAfterViewInit();
      tick(100);
      expect(component.registerForSidebarComments).toHaveBeenCalled();
    }));
  });

  // ===== ngDoCheck =====
  describe('ngDoCheck', () => {
    it('should flag the pill dirty when the form is dirty', () => {
      component.drugTherapyForm.markAsDirty();
      component.ngDoCheck();
      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith((component as any).footerItemIndex, true);
    });

    it('should not flag the pill dirty when the form is pristine', () => {
      component.drugTherapyForm.markAsPristine();
      component.ngDoCheck();
      expect(mockOpenItemsService.setItemIsDirty).not.toHaveBeenCalled();
    });

    it('should always delegate dirty status handling', () => {
      component.ngDoCheck();
      expect(mockOpenItemsService.handleDirtyStatus).toHaveBeenCalled();
    });
  });

  // ===== ngOnDestroy =====
  describe('ngOnDestroy', () => {
    beforeEach(() => {
      spyOn(component as any, 'unsubscribeHandler');
    });

    it('should unsubscribe the lockId subscription', () => {
      component.lockIdSubscription = of().subscribe();
      spyOn(component.lockIdSubscription, 'unsubscribe');
      component.ngOnDestroy();
      expect(component.lockIdSubscription.unsubscribe).toHaveBeenCalled();
    });

    it('should persist and then close the comment panel', () => {
      component.commentSidebarEnabled = true;
      component.ngOnDestroy();
      expect(component.lastCommentStatus).toBeTrue();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.commentSidebarEnabled).toBeFalse();
    });

    it('should not throw when there is no lockId subscription', () => {
      component.lockIdSubscription = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });

    it('should close the document panel so the layout releases the sidebar width', () => {
      // Both statuses are shared BehaviorSubjects owned by the persistent layout — leaving the document one
      // true kept the narrow 'left-container-document' width after navigating away.
      component.sidebarEnabled = true;
      component.ngOnDestroy();
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.sidebarEnabled).toBeFalse();
    });
  });

  // ===== initializePageTracking =====
  describe('initializePageTracking', () => {
    const params = {
      FunctionCode: MidasFunctions.DTE,
      PatientOID: '200',
      EncounterOID: '100',
      EpisodeOID: '10',
    };

    it('should parse OIDs from params when there is no stored pill', () => {
      component.initializePageTracking(params);
      expect(component.functionCode).toBe(MidasFunctions.DTE);
      expect((component as any).encounterOID).toBe(100);
      expect((component as any).patientOID).toBe(200);
      expect(component.episodeOID).toBe(10);
    });

    it('should update the footer with the component key', () => {
      component.initializePageTracking(params);
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ componentKey: 'DTE|200|100|10' });
    });

    it('should fall back to params when a pill exists without stored data', () => {
      ((component as any).getOrInitializePill as jasmine.Spy).and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(null);
      component.initializePageTracking(params);
      expect((component as any).encounterOID).toBe('100');
      expect((component as any).patientOID).toBe('200');
    });

    it('should restore state from stored data', () => {
      ((component as any).getOrInitializePill as jasmine.Spy).and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData({ accessLogID: 7, isDirty: true }));
      spyOn(component as any, 'assignFields');
      component.initializePageTracking(params);

      expect(component.drugTherapy.OID).toBe(55);
      expect((component as any).theData).toBe(component.drugTherapy);
      expect((component as any).AccessLogID).toBe(7);
      expect((component as any).submittedInvalid).toBeFalse();
      expect(mockPatientService.setPatient).toHaveBeenCalled();
      expect(mockCoreService.setCommonCodes).toHaveBeenCalled();
      expect((component as any).assignFields).toHaveBeenCalledWith(true);
      expect(component.drugTherapyForm.get('Comments')?.value).toBe('a comment');
    });

    it('should force the User Fields tab invalid when mandatory user field rules were stored', () => {
      ((component as any).getOrInitializePill as jasmine.Spy).and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(
        storedData({ hasMandatoryUserFieldsRules: true, isInvalidUf: false })
      );
      spyOn(component as any, 'assignFields');
      component.initializePageTracking(params);
      expect(component.isInvalidUF).toBeTrue();
    });

    it('should reopen the User Fields render gate when extended screen data was stored', () => {
      ((component as any).getOrInitializePill as jasmine.Spy).and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(
        storedData({ extScreenData: { RootField: { Fields: [] } }, loadedUserFields: false })
      );
      spyOn(component as any, 'assignFields');
      component.initializePageTracking(params);
      expect(component.loadedUserFields).toBeTrue();
    });

    it('should fall back to param OIDs when stored OIDs are missing', () => {
      ((component as any).getOrInitializePill as jasmine.Spy).and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(
        storedData({ encounterOID: 0, patientOID: 0, episodeOID: 0 })
      );
      spyOn(component as any, 'assignFields');
      component.initializePageTracking(params);
      expect((component as any).encounterOID).toBe('100');
      expect(component.episodeOID as unknown).toBe('10');
    });

    it('should not blow up when the stored patient has no name', () => {
      ((component as any).getOrInitializePill as jasmine.Spy).and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData({ patient: { Info: {} } }));
      spyOn(component as any, 'assignFields');
      expect(() => component.initializePageTracking(params)).not.toThrow();
    });
  });

  // ===== getPatientFromDB =====
  describe('getPatientFromDB', () => {
    it('should store the patient and stamp the episode OID', () => {
      component.getPatientFromDB();
      expect((component as any).patient.Info.EpisodeOID).toBe(10);
      expect(mockPatientService.setPatient).toHaveBeenCalled();
    });

    it('should update the footer with name, start date and encounter type', () => {
      component.getPatientFromDB();
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({
        description: 'Doe, John',
        descriptionMod: '2024-01-01',
        descriptionType: 'IP',
      });
    });

    it('should default the footer values when Info is sparse', () => {
      mockPatientService.getPatDemo.and.returnValue(of({ Info: {} } as any));
      component.getPatientFromDB();
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({
        description: '',
        descriptionMod: '',
        descriptionType: '',
      });
    });

    it('should report a critical error on failure', () => {
      mockPatientService.getPatDemo.and.returnValue(throwError(() => new Error('fail')));
      component.getPatientFromDB();
      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', jasmine.any(Error));
    });
  });

  // ===== getDrugTherapyFromDB =====
  describe('getDrugTherapyFromDB', () => {
    beforeEach(() => {
      spyOn(component as any, 'assignFields');
    });

    it('should request the record in entry mode for DTE', () => {
      component.functionCode = MidasFunctions.DTE;
      component.getDrugTherapyFromDB();
      expect(mockQMService.getDrugTherapy).toHaveBeenCalledWith(100, 10, false);
    });

    it('should request the record in inquiry mode for DTI', () => {
      component.functionCode = MidasFunctions.DTI;
      component.getDrugTherapyFromDB();
      expect(mockQMService.getDrugTherapy).toHaveBeenCalledWith(100, 10, true);
    });

    it('should store the record and assign fields', () => {
      component.getDrugTherapyFromDB();
      expect(component.drugTherapy.OID).toBe(55);
      expect((component as any).theData).toBe(component.drugTherapy);
      expect((component as any).submittedInvalid).toBeFalse();
      expect((component as any).assignFields).toHaveBeenCalledWith(false);
    });

    it('should open the User Fields render gate when extended screen data has fields', () => {
      mockQMService.getDrugTherapy.and.returnValue(
        of({ Data: { ...mockDrugTherapy }, ExtScreenData: { RootField: { Fields: [] } } } as any)
      );
      component.getDrugTherapyFromDB();
      expect(component.loadedUserFields).toBeTrue();
      expect(component.extScreenData).toEqual({ RootField: { Fields: [] } });
    });

    it('should leave the render gate closed when there is no extended screen data', () => {
      component.getDrugTherapyFromDB();
      expect(component.loadedUserFields).toBeFalse();
    });

    it('should report a critical error on failure', () => {
      mockQMService.getDrugTherapy.and.returnValue(throwError(() => new Error('fail')));
      component.getDrugTherapyFromDB();
      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', jasmine.any(Error));
    });
  });

  // ===== setSecureComments =====
  describe('setSecureComments', () => {
    it('should resolve the ESCM override', () => {
      component.setSecureComments();
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'ESCM',
        true,
        false,
        true,
        false
      );
      expect(component.secureOverride).toBeTrue();
    });

    it('should read the legacy DRUGTHERAPY.COMMENTS secure flag', () => {
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: true }));
      component.setSecureComments();
      expect(mockCoreService.getSecureComment).toHaveBeenCalledWith('DRUGTHERAPY.COMMENTS');
      expect(component.secureComments).toBeTrue();
    });
  });

  // ===== comment sidebar =====
  describe('toggleCommentSidebar', () => {
    it('should flip the shared comment panel status', () => {
      component.commentSidebarEnabled = false;
      component.toggleCommentSidebar();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should close the panel when it is open', () => {
      component.commentSidebarEnabled = true;
      component.toggleCommentSidebar();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  describe('registerForSidebarComments', () => {
    it('should push comment details when the panel is open', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.secureComments = true;
      component.drugTherapyForm.get('Comments')?.setValue('hello');
      component.registerForSidebarComments();
      expect(mockSidebarCommentService.setCommentDetails).toHaveBeenCalled();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0];
      expect(details.commentsData).toBe('hello');
      expect(details.isSecure).toBeTrue();
      expect(details.hasOldComments).toBeTrue();
      expect(details.label).toBe('Comments');
    });

    it('should not push comment details when the panel is closed', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(false));
      component.registerForSidebarComments();
      expect(mockSidebarCommentService.setCommentDetails).not.toHaveBeenCalled();
    });

    it('should patch and dirty the Comments control on string comment details', () => {
      mockSidebarCommentService.getCommentDetails.and.returnValue(of('edited comment'));
      component.registerForSidebarComments();
      expect(component.drugTherapyForm.get('Comments')?.value).toBe('edited comment');
      expect(component.drugTherapyForm.get('Comments')?.dirty).toBeTrue();
    });

    it('should ignore non-string comment details', () => {
      mockSidebarCommentService.getCommentDetails.and.returnValue(of({ commentsData: 'obj' } as any));
      component.drugTherapyForm.get('Comments')?.setValue('unchanged');
      component.registerForSidebarComments();
      expect(component.drugTherapyForm.get('Comments')?.value).toBe('unchanged');
    });
  });

  // ===== onAssignedField / afterUserFieldsLoaded =====
  describe('onAssignedField', () => {
    it('should patch the form from the loaded record', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      (component as any).onAssignedField();
      expect(component.drugTherapyForm.get('Dose')?.value).toBe('10mg');
      expect(component.drugTherapyForm.get('Justified')?.value).toBe('Yes');
    });

    it('should seed the SNOMED parameter from the selected Drug', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      (component as any).onAssignedField();
      expect(component.drugSnomedParameter).toBe('77');
    });

    it('should reset the SNOMED parameter when there is no Drug', () => {
      component.drugTherapy = { ...mockDrugTherapy, Drug: null };
      (component as any).onAssignedField();
      expect(component.drugSnomedParameter).toBe('0');
    });

    it('should grow the AdverseReactions array to match the record', () => {
      component.drugTherapy = {
        ...mockDrugTherapy,
        AdverseReactions: [{ Reaction: 'a' }, { Reaction: 'b' }, { Reaction: 'c' }],
      };
      (component as any).onAssignedField();
      expect(component.adverseReactions.length).toBe(3);
    });

    it('should keep one AdverseReactions row when the record has none', () => {
      component.drugTherapy = { ...mockDrugTherapy, AdverseReactions: [] };
      (component as any).onAssignedField();
      expect(component.adverseReactions.length).toBe(1);
    });

    it('should apply inquiry mode and form status', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      spyOn(component, 'setInquiryMode');
      spyOn(component, 'setFormStatus');
      (component as any).onAssignedField();
      expect(component.setInquiryMode).toHaveBeenCalled();
      expect(component.setFormStatus).toHaveBeenCalled();
    });
  });

  describe('afterUserFieldsLoaded', () => {
    it('should mark the patch complete when record and patient are present', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      (component as any).patient = mockPatient;
      (component as any).afterUserFieldsLoaded(true);
      expect(mockUIControlComponentService.formPatchCompleted()).toBeTrue();
    });

    it('should log an Access entry for an existing record loaded fresh', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      (component as any).afterUserFieldsLoaded(false);
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Access,
        (component as any).accessLog,
        component.functionCode,
        component.drugTherapy
      );
    });

    it('should not log an Access entry when restoring from storage', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      (component as any).afterUserFieldsLoaded(true);
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });

    it('should not log an Access entry for a brand new record', () => {
      component.drugTherapy = { ...mockDrugTherapy, OID: 0 };
      (component as any).afterUserFieldsLoaded(false);
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });

    it('should hide the spinner', () => {
      (component as any).afterUserFieldsLoaded(true);
      expect(mockSpinner.hide).toHaveBeenCalled();
    });
  });

  // ===== save entry points =====
  describe('save entry points', () => {
    beforeEach(() => {
      spyOn(component as any, 'performSaveValidation').and.returnValue(Promise.resolve());
    });

    it('onSave should mark the Save (stay) flow', fakeAsync(() => {
      component.onSave();
      tick();
      expect((component as any).closeEvent).toBe('Save');
      expect(component.isSaveBtnClicked).toBeTrue();
      expect(component.saveClicked).toBeTrue();
    }));

    it('onSaveAndClose should mark the Save & Close flow', fakeAsync(() => {
      component.onSaveAndClose();
      tick();
      expect((component as any).closeEvent).toBe('SaveClose');
      expect(component.isSaveBtnClicked).toBeFalse();
    }));

    it('saveForm should turn validation display on', fakeAsync(() => {
      component.saveForm();
      tick();
      expect(mockRulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
      expect(mockRulesService.setclikedsaveformStatus).toHaveBeenCalledWith(true);
    }));

    it('saveForm should clear the previous invalid tab map', fakeAsync(() => {
      component.invalidTabAndFields = new Map([['0', new Set(['Drug'])]]);
      component.saveForm();
      tick();
      expect(component.invalidTabAndFields.size).toBe(0);
    }));

    it('saveForm should run the validation pass', fakeAsync(() => {
      component.saveForm();
      tick();
      expect((component as any).performSaveValidation).toHaveBeenCalled();
    }));
  });

  // ===== performSaveValidation =====
  describe('performSaveValidation', () => {
    const makeFormValid = (): void => {
      component.drugTherapyForm.get('Drug')?.setValue({ OID: 1, Code: 'D', Name: 'Drug' });
      component.drugTherapyForm.get('DateAdministered')?.setValue('01/01/2024');
    };

    beforeEach(() => {
      component.drugTherapy = { ...mockDrugTherapy };
      makeFormValid();
    });

    it('should force the User Fields tab when a mandatory user field was never rendered', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(true);
      component.renderedUF = false;
      component.disableUserFieldsForm = false;
      component.extScreenData = { RootField: { Fields: [] } };
      (component as any).child = {
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(true)),
        userFieldsData: () => ({ RootField: { Fields: [] } }),
      };
      component.formTabs = { tabs: [{ heading: 'General' }, { heading: 'User Fields' }] } as any;
      spyOn(component, 'processInvalidSave');

      await (component as any).performSaveValidation();

      expect(component.isInvalidUF).toBeTrue();
      expect(component.renderedUF).toBeTrue();
      expect(component.processInvalidSave).toHaveBeenCalled();
      expect(mockQMService.setDrugTherapy).not.toHaveBeenCalled();
    });

    it('should save when the form is valid and there is no child user fields form', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(false);
      (component as any).child = null;
      await (component as any).performSaveValidation();
      expect(mockQMService.setDrugTherapy).toHaveBeenCalled();
    });

    it('should treat a failing child rule set as invalid', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(false);
      component.renderedUF = true;
      (component as any).child = {
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(false)),
        theForm: { valid: true, updateValueAndValidity: () => undefined, markAsPristine: () => undefined } as any,
        userFieldsData: () => ({}),
      };
      spyOn(component, 'processInvalidSave');
      await (component as any).performSaveValidation();
      expect(component.processInvalidSave).toHaveBeenCalled();
      expect(mockQMService.setDrugTherapy).not.toHaveBeenCalled();
    });

    it('should treat an invalid child form as invalid', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(false);
      component.renderedUF = true;
      (component as any).child = {
        processOnSaveRules: jasmine.createSpy().and.returnValue(Promise.resolve(true)),
        theForm: { valid: false, updateValueAndValidity: () => undefined } as any,
        userFieldsData: () => ({}),
      };
      spyOn(component, 'processInvalidSave');
      await (component as any).performSaveValidation();
      expect(component.processInvalidSave).toHaveBeenCalled();
    });

    it('should skip the child rules when the user fields form is disabled', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(false);
      component.disableUserFieldsForm = true;
      const processOnSaveRules = jasmine.createSpy().and.returnValue(Promise.resolve(true));
      (component as any).child = { processOnSaveRules, userFieldsData: () => ({}) };
      await (component as any).performSaveValidation();
      expect(processOnSaveRules).not.toHaveBeenCalled();
      expect(mockQMService.setDrugTherapy).toHaveBeenCalled();
    });

    it('should run set-value rules for an unrendered extended screen', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(false);
      component.extScreenData = { RootField: { Fields: [] } };
      component.renderedUF = false;
      component.hasMandatoryUserFields = false;
      (component as any).child = null;
      await (component as any).performSaveValidation();
      expect(mockRulesService.processSetValueRules).toHaveBeenCalledWith(
        component.extScreenData,
        component.drugTherapyForm
      );
    });

    it('should route an invalid form to processInvalidSave', async () => {
      component.drugTherapyForm.get('Drug')?.setValue('');
      (component as any).child = null;
      spyOn(component, 'processInvalidSave');
      await (component as any).performSaveValidation();
      expect(component.processInvalidSave).toHaveBeenCalled();
      expect(mockQMService.setDrugTherapy).not.toHaveBeenCalled();
    });
  });

  // ===== finishSave =====
  describe('finishSave', () => {
    beforeEach(() => {
      component.drugTherapy = { ...mockDrugTherapy };
      (component as any).theData = { ...mockDrugTherapy };
      component.moduleInfo = {
        functionCode: MidasFunctions.DTE,
        EncounterOID: '100',
        EpisodeOID: '10',
        UserOID: 1,
        PageSize: 5,
        PatientOID: '200',
      };
    });

    it('should post the built payload', () => {
      (component as any).finishSave();
      const payload = mockQMService.setDrugTherapy.calls.mostRecent().args[0];
      expect(payload.Data).toBeTruthy();
      expect(mockQMService.setDrugTherapy).toHaveBeenCalled();
    });

    it('should persist document-list attachments through their own endpoint', () => {
      const fb = new UntypedFormBuilder();
      (component as any).theForm = component.drugTherapyForm;
      component.drugTherapyForm.addControl(
        'documentList',
        fb.array([
          fb.group({
            DocumentOID: [77],
            DocumentComment: [''],
            Files: fb.array([fb.group({ File: [{ OID: 900, Name: 'letter.pdf' }] })]),
          }),
        ])
      );
      component.drugTherapyForm.get('documentList.0.Files')?.markAllAsTouched();

      (component as any).finishSave();

      expect(mockCoreService.documentCMDocListSet).toHaveBeenCalled();
      const item = mockCoreService.documentCMDocListSet.calls.mostRecent().args[0] as any;
      expect(item.DocumentOID).toBe(77);
      expect(item.Files).toEqual([{ File: { Name: 'letter.pdf', OID: 900 } }]);
    });

    it('should post a document once, with the files the form holds, not the cached snapshot', () => {
      // The snapshot is only rewritten when the panel closes or pages, so files attached with the panel
      // open live in the FormArray while the snapshot still lists the shorter set. Posting both raced,
      // and when the snapshot landed last the server kept the files the user had just replaced.
      const fb = new UntypedFormBuilder();
      component.storageKey = 'docList_200_100_10';
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(
        JSON.stringify({ '77': { DocumentComment: '', Files: [{ File: { OID: 900, Name: 'letter.pdf' } }] } })
      );
      (component as any).theForm = component.drugTherapyForm;
      component.drugTherapyForm.addControl(
        'documentList',
        fb.array([
          fb.group({
            DocumentOID: [77],
            DocumentComment: [''],
            Files: fb.array([
              fb.group({ File: [{ OID: 900, Name: 'letter.pdf' }] }),
              fb.group({ File: [{ OID: 901, Name: 'scan.jpg' }] }),
            ]),
          }),
        ])
      );
      component.drugTherapyForm.get('documentList.0.Files')?.markAllAsTouched();

      (component as any).finishSave();

      expect(mockCoreService.documentCMDocListSet).toHaveBeenCalledTimes(1);
      const item = mockCoreService.documentCMDocListSet.calls.mostRecent().args[0] as any;
      expect(item.Files).toEqual([
        { File: { Name: 'letter.pdf', OID: 900 } },
        { File: { Name: 'scan.jpg', OID: 901 } },
      ]);
    });

    it('should still post a cached document the form has no row for', () => {
      // Documents on the list's other pages only exist in the snapshot — the FormArray holds one page.
      const fb = new UntypedFormBuilder();
      component.storageKey = 'docList_200_100_10';
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(
        JSON.stringify({ '88': { DocumentComment: 'page two', Files: [] }, invalidPage: 2 })
      );
      (component as any).theForm = component.drugTherapyForm;
      component.drugTherapyForm.addControl('documentList', fb.array([]));

      (component as any).finishSave();

      // invalidPage is document-list's own bookkeeping, not a document — one post, for 88.
      expect(mockCoreService.documentCMDocListSet).toHaveBeenCalledTimes(1);
      const item = mockCoreService.documentCMDocListSet.calls.mostRecent().args[0] as any;
      expect(item.DocumentOID).toBe('88');
    });

    it('should keep the attachment post alive when Save & close tears the component down', () => {
      // subSink dies with the component (modulecomponent.ts ngOnDestroy), so a link request registered
      // there is aborted by the navigation Save & close performs — the attachment is never stored.
      const fb = new UntypedFormBuilder();
      const linkPost = new Subject<number>();
      mockCoreService.documentCMDocListSet.and.returnValue(linkPost.asObservable());
      (component as any).theForm = component.drugTherapyForm;
      component.drugTherapyForm.addControl(
        'documentList',
        fb.array([
          fb.group({
            DocumentOID: [77],
            DocumentComment: [''],
            Files: fb.array([fb.group({ File: [{ OID: 900, Name: 'letter.pdf' }] })]),
          }),
        ])
      );
      component.drugTherapyForm.get('documentList.0.Files')?.markAllAsTouched();

      (component as any).finishSave();
      component.ngOnDestroy();

      expect(linkPost.observed).toBeTrue();
      linkPost.complete();
    });

    it('should keep the sidebar documentList out of the DrugTherapy payload', () => {
      const fb = new UntypedFormBuilder();
      component.drugTherapyForm.addControl('documentList', fb.array([fb.group({ DocumentOID: [77] })]));

      (component as any).finishSave();

      const payload = mockQMService.setDrugTherapy.calls.mostRecent().args[0];
      expect((payload.Data as Record<string, unknown>).documentList).toBeUndefined();
    });

    it('should stamp OID with the episode OID', () => {
      (component as any).finishSave();
      expect(component.drugTherapy.OID).toBe(10);
    });

    it('should not stamp OID when the episode OID is 0', () => {
      component.episodeOID = 0;
      mockQMService.setDrugTherapy.and.returnValue(of(0));
      (component as any).finishSave();
      expect(component.drugTherapy.OID).toBe(55);
    });

    it('should strip the leading secure-comment marker before posting', () => {
      component.drugTherapy = { ...mockDrugTherapy, Comments: String.fromCharCode(4) + 'secure text' };
      component.drugTherapyForm.get('Comments')?.setValue(String.fromCharCode(4) + 'secure text');
      (component as any).finishSave();
      expect(component.drugTherapy.Comments).toBe('secure text');
    });

    it('should pull user fields from the child and scrub secure comments', () => {
      const extData = { RootField: { Fields: [] } };
      (component as any).child = { userFieldsData: () => extData, theForm: { markAsPristine: () => undefined } };
      (component as any).finishSave();
      expect(component.extScreenData).toBe(extData);
      expect(mockCoreService.cleanupSecureCommentsFrom).toHaveBeenCalledWith(extData);
    });

    it('should log Create for a first save', () => {
      (component as any).theData = { OID: 0 };
      (component as any).finishSave();
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Create,
        (component as any).accessLog,
        component.functionCode,
        component.drugTherapy
      );
    });

    it('should log Modify for a subsequent save', () => {
      (component as any).finishSave();
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        (component as any).accessLog,
        component.functionCode,
        component.drugTherapy
      );
    });

    it('should clear the pill dirty flag and toast success', () => {
      (component as any).finishSave();
      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith((component as any).footerItemIndex, false);
      expect(mockToastService.successToast).toHaveBeenCalled();
    });

    it('should refresh in place for Save (stay)', () => {
      component.isSaveBtnClicked = true;
      (component as any).finishSave();
      expect((component as any).loadTheData).toHaveBeenCalled();
      expect(component.drugTherapyForm.pristine).toBeTrue();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should release the lock and leave for Save & Close', () => {
      component.isSaveBtnClicked = false;
      (component as any).finishSave();
      expect((component as any).cleanupPage).toHaveBeenCalledWith(component.drugTherapy?.LockID);
      expect(router.navigate).toHaveBeenCalledWith(['/worklist']);
    });

    it('should keep the module info EpisodeOID in sync after a first save', () => {
      mockQMService.setDrugTherapy.and.returnValue(of(42));
      component.isSaveBtnClicked = true;
      (component as any).finishSave();
      expect(component.episodeOID).toBe(42);
      expect(component.moduleInfo.EpisodeOID).toBe('42');
    });

    it('should stay on the form and skip the success toast for a document generate save', () => {
      component.documentGenerateSelected = 'singleDocument';
      const lookupSpy = spyOn(component as any, 'openDocumentGenerateLookup');
      (component as any).finishSave();
      expect(mockToastService.successToast).not.toHaveBeenCalled();
      expect((component as any).loadTheData).toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
      expect(lookupSpy).toHaveBeenCalled();
    });

    it('should not open the document lookup for a plain save', () => {
      component.documentGenerateSelected = null;
      const lookupSpy = spyOn(component as any, 'openDocumentGenerateLookup');
      (component as any).finishSave();
      expect(lookupSpy).not.toHaveBeenCalled();
      expect(mockToastService.successToast).toHaveBeenCalled();
    });

    it('should do nothing when the service returns a non-positive OID', () => {
      mockQMService.setDrugTherapy.and.returnValue(of(0));
      (component as any).finishSave();
      expect(mockToastService.successToast).not.toHaveBeenCalled();
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });

    it('should toast an error when the save fails', () => {
      mockQMService.setDrugTherapy.and.returnValue(throwError(() => new Error('boom')));
      (component as any).finishSave();
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });
  });

  // ===== openDocumentGenerateLookup =====
  describe('openDocumentGenerateLookup', () => {
    let loadSingleDocument: jasmine.Spy;
    let loadGroupDocument: jasmine.Spy;

    beforeEach(() => {
      loadSingleDocument = jasmine.createSpy('loadSingleDocument');
      loadGroupDocument = jasmine.createSpy('loadGroupDocument');
      (component as any).generateDocumentsComponent = { loadSingleDocument, loadGroupDocument };
    });

    it('should open the single document lookup', () => {
      component.documentGenerateSelected = 'singleDocument';
      (component as any).openDocumentGenerateLookup();
      expect(loadSingleDocument).toHaveBeenCalled();
      expect(loadGroupDocument).not.toHaveBeenCalled();
    });

    it('should open the group document lookup', () => {
      component.documentGenerateSelected = 'groupDocument';
      (component as any).openDocumentGenerateLookup();
      expect(loadGroupDocument).toHaveBeenCalled();
      expect(loadSingleDocument).not.toHaveBeenCalled();
    });

    it('should reset the selection before opening', () => {
      component.documentGenerateSelected = 'singleDocument';
      (component as any).openDocumentGenerateLookup();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should do nothing when nothing was selected', () => {
      component.documentGenerateSelected = null;
      (component as any).openDocumentGenerateLookup();
      expect(loadSingleDocument).not.toHaveBeenCalled();
      expect(loadGroupDocument).not.toHaveBeenCalled();
    });

    it('should not throw when the generate documents component is absent', () => {
      component.documentGenerateSelected = 'singleDocument';
      (component as any).generateDocumentsComponent = undefined;
      expect(() => (component as any).openDocumentGenerateLookup()).not.toThrow();
    });
  });

  // ===== buildDrugTherapy / cleanUpForm =====
  describe('buildDrugTherapy', () => {
    it('should merge the form value onto the record', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      component.drugTherapyForm.get('Tracer')?.setValue('T-1');
      component.buildDrugTherapy();
      expect(component.drugTherapy.Tracer).toBe('T-1');
    });

    it('should drop empty adverse reaction rows', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      component.adverseReactions.push(
        TestBed.inject(UntypedFormBuilder).group({ Reaction: [''], ReactionName: [''] })
      );
      component.adverseReactions.at(0).patchValue({ Reaction: { OID: 9, Name: 'Rash' }, ReactionName: 'Rash' });
      component.buildDrugTherapy();
      expect(component.drugTherapy.AdverseReactions.length).toBe(1);
    });

    it('should keep string reactions', () => {
      component.drugTherapy = { ...mockDrugTherapy, AdverseReactions: [{ Reaction: 'free text' }] };
      (component as any).cleanUpForm();
      expect(component.drugTherapy.AdverseReactions.length).toBe(1);
    });

    it('should drop object reactions without a positive OID', () => {
      component.drugTherapy = { ...mockDrugTherapy, AdverseReactions: [{ Reaction: { OID: 0 } }] };
      (component as any).cleanUpForm();
      expect(component.drugTherapy.AdverseReactions.length).toBe(0);
    });

    it('should not throw when there are no adverse reactions', () => {
      component.drugTherapy = { ...mockDrugTherapy, AdverseReactions: null };
      expect(() => (component as any).cleanUpForm()).not.toThrow();
    });
  });

  // ===== processInvalidSave =====
  describe('processInvalidSave', () => {
    it('should delegate to the base implementation with the Drug Therapy tabs', () => {
      const baseSpy = spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)) as any, 'processInvalidSave');
      component.processInvalidSave();
      expect(baseSpy).toHaveBeenCalledWith(DrugTherapyTabs);
    });

    it('should dirty an invalid touched form', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)) as any, 'processInvalidSave');
      component.drugTherapyForm.get('Drug')?.setValue('');
      component.drugTherapyForm.markAsTouched();
      component.processInvalidSave();
      expect(component.drugTherapyForm.dirty).toBeTrue();
    });

    it('should drop a pending document selection', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)) as any, 'processInvalidSave');
      component.documentGenerateSelected = 'singleDocument';
      component.processInvalidSave();
      expect(component.documentGenerateSelected).toBeNull();
    });
  });

  // ===== updateMandatoryFlags =====
  describe('updateMandatoryFlags', () => {
    it('should recompute the mandatory user fields flag from the child', () => {
      component.extScreenData = { RootField: { Fields: [] } };
      (component as any).child = { userFieldsData: () => ({ RootField: {} }) };
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(true);
      (component as any).updateMandatoryFlags();
      expect(component.hasMandatoryUserFields).toBeTrue();
    });

    it('should clear the invalid user fields flag when nothing is mandatory', () => {
      component.extScreenData = { RootField: { Fields: [] } };
      component.hasMandatory = false;
      component.isInvalidUF = true;
      (component as any).child = { userFieldsData: () => ({}) };
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(false);
      (component as any).updateMandatoryFlags();
      expect(component.isInvalidUF).toBeFalse();
    });

    it('should do nothing without extended screen data or a child', () => {
      component.extScreenData = null;
      (component as any).child = null;
      component.hasMandatoryUserFields = true;
      (component as any).updateMandatoryFlags();
      expect(component.hasMandatoryUserFields).toBeTrue();
    });
  });

  // ===== navigateToUserFieldsTab =====
  describe('navigateToUserFieldsTab', () => {
    it('should activate the User Fields tab and render it', () => {
      component.formTabs = { tabs: [{ heading: 'General' }, { heading: 'User Fields' }] } as any;
      component.renderedUF = false;
      (component as any).navigateToUserFieldsTab();
      expect(component.formTabs.tabs[1].active).toBeTrue();
      expect(component.invalidTabAndFields.get(DrugTherapyTabs.UserFields.toString())).toEqual(new Set(['UserFields']));
      expect(component.renderedUF).toBeTrue();
      expect(mockUIControlComponentService.saveOrTabDeferGeneric.value).toBeFalse();
    });

    it('should do nothing when the User Fields tab is absent', () => {
      component.formTabs = { tabs: [{ heading: 'General' }] } as any;
      (component as any).navigateToUserFieldsTab();
      expect(component.invalidTabAndFields.size).toBe(0);
    });

    it('should do nothing without a tabset', () => {
      component.formTabs = undefined;
      expect(() => (component as any).navigateToUserFieldsTab()).not.toThrow();
    });
  });

  // ===== loadUFOnSelect =====
  describe('loadUFOnSelect', () => {
    it('should build the record and render user fields on first select', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      component.renderedUF = false;
      spyOn(component, 'buildDrugTherapy');
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect(component.buildDrugTherapy).toHaveBeenCalled();
      expect(component.renderedUF).toBeTrue();
      expect(mockUIControlComponentService.saveOrTabDeferGeneric.value).toBeFalse();
    });

    it('should re-flag the deferred render for a restored pill', () => {
      component.renderedUF = true;
      component.storedRenderedUf = true;
      spyOn(component, 'buildDrugTherapy');
      component.loadUFOnSelect({ heading: 'User Fields' });
      expect(component.buildDrugTherapy).not.toHaveBeenCalled();
      expect(mockUIControlComponentService.saveOrTabDeferGeneric.value).toBeTrue();
    });

    it('should do nothing without an event', () => {
      spyOn(component, 'buildDrugTherapy');
      component.loadUFOnSelect();
      expect(component.buildDrugTherapy).not.toHaveBeenCalled();
    });
  });

  // ===== onDrugChanged =====
  describe('onDrugChanged', () => {
    it('should set the SNOMED parameter from the selected drug', () => {
      component.drugTherapyForm.get('Drug')?.setValue({ OID: 88, Code: 'D', Name: 'Drug' });
      component.onDrugChanged();
      expect(component.drugSnomedParameter).toBe('88');
    });

    it('should reset the SNOMED parameter when the drug is cleared', () => {
      component.drugTherapyForm.get('Drug')?.setValue(null);
      component.onDrugChanged();
      expect(component.drugSnomedParameter).toBe('0');
    });
  });

  // ===== setInquiryMode =====
  describe('setInquiryMode', () => {
    beforeEach(() => {
      component.drugTherapy = { ...mockDrugTherapy };
    });

    it('should switch to read-only for DTI', () => {
      component.functionCode = MidasFunctions.DTI;
      component.setInquiryMode();
      expect((component as any).isInquiryMode).toBeTrue();
      expect(component.disableUserFieldsForm).toBeTrue();
      expect(component.drugTherapyForm.disabled).toBeTrue();
    });

    it('should release the server lock in read-only mode', () => {
      component.functionCode = MidasFunctions.DTI;
      component.setInquiryMode();
      expect(mockLockingService.removeLock).toHaveBeenCalledWith(123);
    });

    it('should rename the pill and rewrite the component key in read-only mode', () => {
      component.functionCode = MidasFunctions.DTI;
      component.setInquiryMode();
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({
        name: 'Drug Therapy - Read-Only',
        componentKey: 'DTI|200|100|10',
      });
    });

    it('should switch to read-only when the record is locked (LockID 0)', () => {
      component.functionCode = MidasFunctions.DTE;
      component.drugTherapy = { ...mockDrugTherapy, LockID: 0 };
      component.setInquiryMode();
      expect((component as any).isInquiryMode).toBeTrue();
      expect(mockLockingService.removeLock).not.toHaveBeenCalled();
    });

    it('should stay in entry mode for DTE with a live lock', () => {
      component.functionCode = MidasFunctions.DTE;
      component.setInquiryMode();
      expect((component as any).isInquiryMode).toBeFalse();
      expect(component.drugTherapyForm.enabled).toBeTrue();
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ name: 'Drug Therapy - Entry' });
    });

    it('should skip the footer rewrite when the pill has no component key', () => {
      component.functionCode = MidasFunctions.DTI;
      mockOpenItemsService.getItem.and.returnValue({} as any);
      component.setInquiryMode();
      expect((component as any).updateMyFooter).not.toHaveBeenCalledWith(
        jasmine.objectContaining({ name: 'Drug Therapy - Read-Only' })
      );
    });
  });

  // ===== setFormStatus =====
  describe('setFormStatus', () => {
    it('should mark the form dirty when the stored state was dirty', () => {
      (component as any).isDirty = true;
      component.setFormStatus();
      expect(component.drugTherapyForm.dirty).toBeTrue();
      expect(component.drugTherapyForm.touched).toBeTrue();
    });

    it('should mark the form pristine otherwise', () => {
      (component as any).isDirty = false;
      component.drugTherapyForm.markAsDirty();
      component.setFormStatus();
      expect(component.drugTherapyForm.pristine).toBeTrue();
      expect(component.drugTherapyForm.untouched).toBeTrue();
    });
  });

  // ===== unsubscribeHandler =====
  describe('unsubscribeHandler', () => {
    beforeEach(() => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)) as any, 'unsubscribeHandler');
    });

    it('should call the base handler', () => {
      component.unsubscribeHandler();
      expect(
        (Object.getPrototypeOf(Object.getPrototypeOf(component)) as any).unsubscribeHandler
      ).toHaveBeenCalled();
    });

    it('should unsubscribe the navigation subscription', () => {
      (component as any).navSubscription = of().subscribe();
      spyOn((component as any).navSubscription, 'unsubscribe');
      component.unsubscribeHandler();
      expect((component as any).navSubscription.unsubscribe).toHaveBeenCalled();
    });

    it('should log Cancel when nothing was saved', () => {
      (component as any).AccessLogSaved = false;
      component.unsubscribeHandler();
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Cancel,
        (component as any).accessLog,
        component.functionCode,
        component.drugTherapy
      );
    });

    it('should not log Cancel after a save', () => {
      (component as any).AccessLogSaved = true;
      component.unsubscribeHandler();
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });
  });

  // ===== hasDeletePermission =====
  describe('hasDeletePermission', () => {
    it('should always be false — Drug Therapy has no delete endpoint', () => {
      expect(component.hasDeletePermission()).toBeFalse();
    });
  });

  // ===== getDataToStore =====
  describe('getDataToStore', () => {
    beforeEach(() => {
      component.drugTherapy = { ...mockDrugTherapy };
    });

    it('should serialize the page state', () => {
      component.lastCommentStatus = true;
      component.hasMandatory = true;
      component.isInvalidUF = true;
      component.loadedUserFields = true;
      component.renderedUF = true;
      const result = (component as any).getDataToStore();

      expect(result.functionCode).toBe(MidasFunctions.DTE);
      expect(result.encounterOID).toBe(100);
      expect(result.patientOID).toBe(200);
      expect(result.episodeOID).toBe(10);
      expect(result.theData).toBe(component.drugTherapy);
      expect(result.commentSidebarState).toBeTrue();
      expect(result.hasMandatoryField).toBeTrue();
      expect(result.isInvalidUf).toBeTrue();
      expect(result.loadedUserFields).toBeTrue();
      expect(result.renderedUf).toBeTrue();
    });

    it('should rebuild the record before serializing', () => {
      spyOn(component, 'buildDrugTherapy');
      (component as any).getDataToStore();
      expect(component.buildDrugTherapy).toHaveBeenCalled();
    });

    it('should take the extended screen data from the child when present', () => {
      const extData = { RootField: { Fields: [] } };
      (component as any).child = { userFieldsData: () => extData };
      const result = (component as any).getDataToStore();
      expect(result.extScreenData).toBe(extData);
    });

    it('should push the dirty flag to the footer', () => {
      component.drugTherapyForm.markAsDirty();
      (component as any).getDataToStore();
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ isDirty: true });
    });
  });

  // ===== rewriteURL =====
  describe('rewriteURL', () => {
    it('should rewrite the last segment, the pill and the browser URL', () => {
      const segments = [{ path: 'DTE' }, { path: '0' }];
      const tree: any = { root: { children: { primary: { segments } } } };
      spyOn(router, 'parseUrl').and.returnValue(tree);
      spyOn(router, 'serializeUrl').and.returnValue('/new/url');
      const openItem = { route: '', componentKey: '' };
      (component as any).footerItemIndex = 0;
      (mockOpenItemsService as any).cmItemList = { OpenItems: [openItem] };

      (component as any).rewriteURL();

      expect(segments[1].path).toBe('10');
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ componentKey: 'DTE|200|100|10' });
      expect(openItem.route).toBe('/new/url');
      expect(openItem.componentKey).toBe('DTE|200|100|10');
      expect(mockLocation.go).toHaveBeenCalledWith('/new/url');
    });

    it('should bail out when the URL has no segments', () => {
      spyOn(router, 'parseUrl').and.returnValue({ root: { children: {} } } as any);
      (component as any).rewriteURL();
      expect(mockLocation.go).not.toHaveBeenCalled();
    });
  });

  // ===== closeForm / help / validateForm =====
  describe('closeForm', () => {
    it('should cancel the form', () => {
      spyOn(component, 'cancelForm');
      component.drugTherapy = { ...mockDrugTherapy };
      component.closeForm();
      expect(component.cancelForm).toHaveBeenCalledWith(
        component.drugTherapyForm,
        component.drugTherapy,
        (component as any).accessLog
      );
    });
  });

  describe('loadHelpDocument', () => {
    it('should ask the help service for the document', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('validateForm', () => {
    it('should remember the selected template and save', () => {
      spyOn(component, 'onSave');
      component.validateForm('groupDocument');
      expect(component.documentGenerateSelected).toBe('groupDocument');
      expect(component.onSave).toHaveBeenCalled();
    });
  });

  // ===== openEpisodeSelection =====
  describe('openEpisodeSelection', () => {
    let modalRef: any;

    beforeEach(() => {
      modalRef = { content: { formResult: null }, onHidden: new Subject<void>() };
      mockModalService.show.and.returnValue(modalRef);
    });

    it('should request the drug therapy episodes', () => {
      component.openEpisodeSelection();
      expect(mockCoreService.getEpisodes).toHaveBeenCalledWith(MidasFunctions.DTE, 100, 200, 1, 0, false);
    });

    it('should open the episode selection modal when episodes exist', () => {
      component.openEpisodeSelection();
      expect(mockModalService.show).toHaveBeenCalledWith(EpisodeselectComponent, jasmine.any(Object));
    });

    it('should toast when there are no episodes', () => {
      mockCoreService.getEpisodes.and.returnValue(of({ Episodes: [] }));
      component.openEpisodeSelection();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'No drug therapy episodes found for this encounter.',
        '',
        'success'
      );
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should warn when the episode lookup fails', () => {
      mockCoreService.getEpisodes.and.returnValue(throwError(() => new Error('fail')));
      component.openEpisodeSelection();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Unable to retrieve drug therapy episodes.',
        '',
        'warning'
      );
    });

    it('should navigate to the selected episode object', () => {
      component.openEpisodeSelection();
      modalRef.content.formResult = { OID: 11 };
      modalRef.onHidden.next();
      expect(router.navigate).toHaveBeenCalledWith([
        '/clinicaldatamanagement/drug-therapy',
        MidasFunctions.DTE,
        200,
        100,
        11,
      ]);
    });

    it('should navigate to a selected episode passed as a scalar', () => {
      component.openEpisodeSelection();
      modalRef.content.formResult = 12;
      modalRef.onHidden.next();
      expect(router.navigate).toHaveBeenCalledWith([
        '/clinicaldatamanagement/drug-therapy',
        MidasFunctions.DTE,
        200,
        100,
        12,
      ]);
    });

    it('should navigate to a new episode for NEW', () => {
      component.openEpisodeSelection();
      modalRef.content.formResult = 'NEW';
      modalRef.onHidden.next();
      expect(router.navigate).toHaveBeenCalledWith([
        '/clinicaldatamanagement/drug-therapy',
        MidasFunctions.DTE,
        200,
        100,
        0,
      ]);
    });

    it('should not navigate when the same episode is chosen', () => {
      component.openEpisodeSelection();
      modalRef.content.formResult = { OID: 10 };
      modalRef.onHidden.next();
      expect(router.navigate).not.toHaveBeenCalled();
    });

    it('should not navigate when the modal is dismissed', () => {
      component.openEpisodeSelection();
      modalRef.content.formResult = null;
      modalRef.onHidden.next();
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  // ===== navigateToEpisode / lock gating =====
  describe('navigateToEpisode', () => {
    it('should navigate straight through in entry mode', () => {
      (component as any).isInquiryMode = false;
      (component as any).navigateToEpisode(11);
      expect(mockLockingService.lockCheck).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should lock-check before leaving inquiry mode', () => {
      (component as any).isInquiryMode = true;
      (component as any).navigateToEpisode(11);
      expect(mockLockingService.lockCheck).toHaveBeenCalledWith('MIDDRUG', 100, null, 18);
      expect(router.navigate).toHaveBeenCalled();
    });

    it('should show the locked message when the record is locked', () => {
      (component as any).isInquiryMode = true;
      mockLockingService.lockCheck.and.returnValue(of({ Result: 'Locked', UserName: 'someoneelse' } as any));
      (component as any).navigateToEpisode(11);
      expect((component as any).openMessage).toHaveBeenCalled();
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  describe('showRecordIsLockedMessage', () => {
    it('should offer Cancel and Open as Read-Only', () => {
      (component as any).showRecordIsLockedMessage({ UserName: 'other', Result: 'Locked' } as any, ['/x']);
      const args = ((component as any).openMessage as jasmine.Spy).calls.mostRecent().args;
      expect(args[0]).toBe('Record is Locked');
      expect(args[1]).toContain('other');
      expect(args[3].map((b: { value: string }) => b.value)).toEqual(['Cancel', 'oaro']);
    });

    it('should navigate when the user opens read-only', () => {
      ((component as any).openMessage as jasmine.Spy).and.callFake(() => {
        (component as any).messageRef = { content: { value: 'oaro' }, hide: jasmine.createSpy('hide') };
        return of('');
      });
      (component as any).showRecordIsLockedMessage({ UserName: 'other', Result: 'Locked' } as any, ['/x']);
      expect(router.navigate).toHaveBeenCalledWith(['/x']);
    });

    it('should stay put when the user cancels', () => {
      (component as any).showRecordIsLockedMessage({ UserName: 'other', Result: 'Locked' } as any, ['/x']);
      expect(router.navigate).not.toHaveBeenCalled();
    });
  });

  // ===== validateTab =====
  describe('validateTab', () => {
    it('should return null when validation is not being displayed', () => {
      (component as any).submittedInvalid = false;
      const validator = (component as any).validateTab() as () => object | null;
      expect(validator()).toBeNull();
    });

    it('should flag the active tab when one of its fields is invalid', () => {
      (component as any).submittedInvalid = true;
      component.activeTabHeading = 'General';
      component.drugTherapyForm.get('Drug')?.setValue('');
      const validator = (component as any).validateTab() as () => object | null;
      expect(validator()).toEqual({ invalidTab: 'General' });
    });

    it('should clear the tab from the invalid map when all its fields are valid', () => {
      (component as any).submittedInvalid = true;
      component.activeTabHeading = 'General';
      component.drugTherapyForm.get('Drug')?.setValue({ OID: 1, Code: 'D', Name: 'Drug' });
      component.drugTherapyForm.get('DateAdministered')?.setValue('01/01/2024');
      // The component deletes by the numeric enum value, so the map entry must be keyed the same way.
      (component.invalidTabAndFields as any).set(DrugTherapyTabs.General, new Set(['Drug']));
      const validator = (component as any).validateTab() as () => object | null;
      expect(validator()).toBeNull();
      expect((component.invalidTabAndFields as any).has(DrugTherapyTabs.General)).toBeFalse();
    });

    it('should not clear a string-keyed invalid tab entry (deletes by numeric enum value)', () => {
      (component as any).submittedInvalid = true;
      component.activeTabHeading = 'General';
      component.drugTherapyForm.get('Drug')?.setValue({ OID: 1, Code: 'D', Name: 'Drug' });
      component.drugTherapyForm.get('DateAdministered')?.setValue('01/01/2024');
      component.invalidTabAndFields.set(String(DrugTherapyTabs.General), new Set(['Drug']));
      const validator = (component as any).validateTab() as () => object | null;
      expect(validator()).toBeNull();
      expect(component.invalidTabAndFields.has(String(DrugTherapyTabs.General))).toBeTrue();
    });

    it('should ignore tabs without validation fields', () => {
      (component as any).submittedInvalid = true;
      component.activeTabHeading = 'User Fields';
      const validator = (component as any).validateTab() as () => object | null;
      expect(validator()).toBeNull();
    });
  });

  // ===== template =====
  describe('template', () => {
    it('should render the tabs once displayTabs is on', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      component.displayTabs = true;
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('cm-drug-therapy-general')).toBeTruthy();
    });

    it('should keep the User Fields body out of the DOM until the render gate opens', () => {
      component.drugTherapy = { ...mockDrugTherapy };
      component.displayTabs = true;
      component.loadedUserFields = false;
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('cm-tab-user-fields')).toBeNull();
    });

    it('should show the page title', () => {
      component.displayTabs = false;
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.page-title').textContent).toContain('Drug Therapy');
    });
  });
});
