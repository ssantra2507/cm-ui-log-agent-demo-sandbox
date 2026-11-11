import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, Validators } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { Location } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, Input, signal, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule } from 'ngx-toastr';
import { TabsModule } from 'ngx-bootstrap/tabs';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';

import { AccessLogAction, BaseFieldTypes, DocumentViewerService } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import {
  AccessLogService,
  AuthenticationService,
  DictionaryService,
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
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { CriticalCareTabs } from 'src/cm-model/public-api';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';

import { CriticalCareComponent } from './critical-care.component';

/* eslint-disable @typescript-eslint/no-explicit-any */

// Stub child components — the real ones are exercised by their own specs.
@Component({ selector: 'ngx-spinner', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class StubSpinnerComponent {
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

@Component({ selector: 'cm-cc-general-tab', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class StubGeneralTabComponent {
  @Input() theForm: any;
  @Input() theModel: any;
  @Input() isInquiry: any;
  @Input() functionCode: any;
  @Input() submittedInvalid: any;
}

@Component({ selector: 'cm-cc-consultants-tab', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class StubConsultantsTabComponent {
  @Input() theForm: any;
  @Input() theModel: any;
  @Input() isInquiry: any;
  @Input() encounterOID: any;
  @Input() submittedInvalid: any;
}

@Component({ selector: 'cm-cc-support-monitors-tab', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class StubSupportMonitorsTabComponent {
  @Input() theForm: any;
  @Input() theModel: any;
  @Input() isInquiry: any;
  @Input() submittedInvalid: any;
}

@Component({ selector: 'cm-tab-user-fields', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: true })
class StubUserFieldsComponent {
  @Input() formRawData: any;
  @Input() isInquiry: any;
  @Input() deferRenderUntilSelected: any;
  @Input() tabIsSelected: any;
}

describe('CriticalCareComponent', () => {
  let component: CriticalCareComponent;
  let fixture: ComponentFixture<CriticalCareComponent>;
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
    FunctionList: [{ FunctionCode: 'CE' }],
    AuthFunctionsObj: {},
    WorklistFunctionsObj: {},
  } as any;

  /** One saved critical-care episode with one row in each of the four child collections. */
  const mockCriticalCare = () =>
    ({
      OID: 500,
      LockID: 99,
      LockMessage: '',
      ExtScreenID: 'MIDCCE',
      PatientOID: 200,
      EncounterOID: 100,
      Location: { OID: 5, Code: 'ICU', Name: 'Intensive Care' },
      Room: '12A',
      FromLocation: { OID: 6, Code: 'ER', Name: 'Emergency' },
      Specialty: { OID: 4, Code: 'CRIT', Name: 'Critical Care' },
      Physician: { OID: 1, Code: 'DR1', Name: 'Dr One' },
      DateOfAdmission: '01/10/2026',
      DateOfDischarge: '01/20/2026',
      CriticalCareLOS: '10',
      CodeStatus: { OID: 16, Code: 'FC', Name: 'Full Code' },
      Disposition: { OID: 7, Code: 'HOME', Name: 'Home' },
      Acuity: '3',
      Comments: 'saved comments',
      Consultants: [{ Consultant: { OID: 1, Code: 'DR1', Name: 'Dr One' } }],
      AdmissionReasons: [{ Reason: { OID: 145, Code: 'SEP', Name: 'Sepsis' } }],
      Supports: [
        {
          Support: { OID: 15, Code: 'VENT', Name: 'Ventilator' },
          SupportStartDate: '01/10/2026',
          SupportEndDate: '01/20/2026',
          SupportTotalDays: '10',
        },
      ],
      Monitors: [
        {
          Monitor: { OID: 14, Code: 'ECG', Name: 'Cardiac Monitor' },
          MonitorStartDate: '01/11/2026',
          MonitorEndDate: '01/18/2026',
          MonitorTotalDays: '7',
        },
      ],
    }) as any;

  const mockPatient = {
    Info: { PatientOID: 200, Name: 'Taylor, Lucy', EncStartDate: '2024-01-01', EncType: 'IP', EpisodeOID: 500 },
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
      getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('CE'),
    };

    mockPatientService = jasmine.createSpyObj('PatientService', ['getPatDemo', 'setPatient', 'clearPatient']);
    mockPatientService.getPatDemo.and.returnValue(of(mockPatient as any));
    (mockPatientService as any).expanded = false;

    mockRoute = {
      snapshot: {
        paramMap: {
          get: (key: string) => {
            const params: any = {
              FunctionCode: 'CE',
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
      componentKey: 'CE|200|100|500',
      id: 0,
      route: '/clinicaldatamanagement/criticalcare/CE/200/100/500',
    } as any);
    mockOpenItemsService.getItemList.and.returnValue([]);
    mockOpenItemsService.getItemProp.and.returnValue(false);
    (mockOpenItemsService as any).lockIdEvent = new Subject();
    (mockOpenItemsService as any).pillCloseEvent = new Subject();
    (mockOpenItemsService as any).pillStatus = new Subject();
    (mockOpenItemsService as any).cmItemList = { OpenItems: [] };

    mockLockingService = jasmine.createSpyObj('LockingService', [
      'lockCheck',
      'removeLock',
      'criticalCareLockCheck',
    ]);
    mockLockingService.lockCheck.and.returnValue(of({ Result: 'Not Locked' } as any));
    mockLockingService.criticalCareLockCheck.and.returnValue(of({ Result: 'Not Locked' } as any));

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
    mockSpinner.getSpinner.and.returnValue({ hide: () => { }, show: () => { } } as any);

    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getRules', 'setUserFieldLoaded']);
    (mockFieldRulesService as any).showRules$ = of(false);
    (mockFieldRulesService as any).userFieldLoaded$ = new BehaviorSubject(false);

    mockLoaderService = jasmine.createSpyObj('LoaderService', ['setLoading']);
    (mockLoaderService as any).isLoading = new BehaviorSubject(false);

    mockQMService = jasmine.createSpyObj('QMService', [
      'getCriticalCare',
      'setCriticalCare',
      'getCriticalCareLockStatus',
    ]);
    mockQMService.getCriticalCare.and.returnValue(
      of({ Data: mockCriticalCare(), ExtScreenData: null } as any)
    );
    mockQMService.setCriticalCare.and.returnValue(of(500));
    mockQMService.getCriticalCareLockStatus.and.returnValue(of({ Result: 'Not Locked' } as any));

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
        CriticalCareComponent,
        StubSpinnerComponent,
        StubGenerateDocumentsComponent,
        StubGeneralTabComponent,
        StubConsultantsTabComponent,
        StubSupportMonitorsTabComponent,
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
    }).overrideComponent(CriticalCareComponent, {
      set: { imports: [FormsModule, ReactiveFormsModule] },
    });
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(CriticalCareComponent);
    component = fixture.componentInstance;
    mockRouter = TestBed.inject(Router);
    spyOn(mockRouter, 'navigate').and.returnValue(Promise.resolve(true));
    spyOn(sessionStorage, 'getItem').and.returnValue(null);
    spyOn(sessionStorage, 'setItem');
    spyOn(sessionStorage, 'removeItem');
    component.functionCode = 'CE' as any;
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
    spyOn(component as any, 'processInvalidSave');
    spyOn(component as any, 'addInvalidTab');
    spyOn(component as any, 'selectTab');
    spyOn(component as any, 'sharedProcessSessionStorageData');
    spyOn(component as any, 'sharedDocumentListSave');
    spyOn(component as any, 'beforeSave');
    spyOn(component as any, 'updateFormValidity');
    spyOn(component as any, 'setValueData');
    (component as any).accessLog = { Action: null, OID: null };
    (component as any).footerItemIndex = 0;
    // theForm is normally built by beforeOnInit — build it directly for the unit under test.
    (component as any).theForm = (component as any).getReactiveForm();
    (component as any).theData = mockCriticalCare();
  });

  afterEach(() => {
    fixture?.destroy();
  });

  /**
   * Pin the generate-documents @ViewChild to a stub.
   *
   * handleSaveResponse calls cd.detectChanges(), and that re-runs Angular's view queries — a plain
   * property assignment would be overwritten with undefined, because the overridden template contains
   * no real GenerateDocumentsComponent. Defining a getter (with a no-op setter so Angular's write does
   * not throw) keeps the stub in place across change detection.
   */
  const stubGenerateDocuments = (stub: unknown): void => {
    Object.defineProperty(component, 'generateDocumentsComponent', {
      get: () => stub,
      set: () => undefined,
      configurable: true,
    });
  };

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should set the form name used by the shell and toasts', () => {
    expect((component as any).formName).toBe('Critical Care');
  });

  // ===========================================================================
  // getReactiveForm — the single FormGroup (11 root controls + 4 child arrays)
  // ===========================================================================
  describe('getReactiveForm', () => {
    it('should declare all eleven General-tab controls plus the round-trip fields', () => {
      [
        'OID',
        'LockID',
        'ExtScreenID',
        'PatientOID',
        'EncounterOID',
        'Location',
        'Room',
        'FromLocation',
        'Specialty',
        'Physician',
        'DateOfAdmission',
        'DateOfDischarge',
        'CriticalCareLOS',
        'CodeStatus',
        'Disposition',
        'Acuity',
        'Comments',
      ].forEach((name) => expect(component.theForm.get(name)).withContext(name).toBeTruthy());
    });

    it('should declare all four child FormArrays, each starting empty', () => {
      ['Consultants', 'AdmissionReasons', 'Supports', 'Monitors'].forEach((name) => {
        expect(component.theForm.get(name)).withContext(name).toBeTruthy();
        expect((component.theForm.get(name) as any).length).withContext(name).toBe(0);
      });
    });

    // Legacy-mandatory: SetMandatory(dicCritCareLoc, True) at CriticalCare.vb:470.
    it('should make Location mandatory via dictionaryRequiredValidator, not Validators.required', () => {
      expect(component.theForm.get('Location').hasError('required')).toBeTrue();
      component.theForm.get('Location').setValue({ OID: 5, Code: 'ICU', Name: 'Intensive Care' });
      expect(component.theForm.get('Location').valid).toBeTrue();
    });

    // Legacy-mandatory: SetMandatory(datAdmitDate, True) at :571.
    it('should make DateOfAdmission required', () => {
      expect(component.theForm.get('DateOfAdmission').hasError('required')).toBeTrue();
    });

    // D-9: legacy leaves Discharge Date optional; the design does not mark it required either, and the
    // built form agrees — it carries ordering/syntax rules but NOT required.
    it('should NOT make DateOfDischarge required, only syntax- and order-validated', () => {
      expect(component.theForm.get('DateOfDischarge').hasError('required')).toBeFalse();
      component.theForm.get('DateOfDischarge').setValue('not-a-date');
      expect(component.theForm.get('DateOfDischarge').hasError('dateSyntax')).toBeTrue();
    });

    it('should flag DateOfAdmission with invalid date syntax', () => {
      component.theForm.get('DateOfAdmission').setValue('not-a-date');
      expect(component.theForm.get('DateOfAdmission').hasError('dateSyntax')).toBeTrue();
    });

    // Legacy's two cross-field date rules, ported as the CONTROL-level pair.
    it('should flag DateOfAdmission when it falls AFTER DateOfDischarge', () => {
      component.theForm.get('DateOfDischarge').setValue('01/10/2026');
      component.theForm.get('DateOfAdmission').setValue('01/20/2026');
      expect(component.theForm.get('DateOfAdmission').hasError('dateAfterEvent')).toBeTrue();
    });

    it('should flag DateOfDischarge when it falls BEFORE DateOfAdmission', () => {
      component.theForm.get('DateOfAdmission').setValue('01/20/2026');
      component.theForm.get('DateOfDischarge').setValue('01/10/2026');
      expect(component.theForm.get('DateOfDischarge').hasError('dateBeforeEvent')).toBeTrue();
    });

    it('should accept a correctly ordered admit/discharge pair', () => {
      component.theForm.get('DateOfAdmission').setValue('01/10/2026');
      component.theForm.get('DateOfDischarge').setValue('01/20/2026');
      expect(component.theForm.get('DateOfAdmission').hasError('dateAfterEvent')).toBeFalse();
      expect(component.theForm.get('DateOfDischarge').hasError('dateBeforeEvent')).toBeFalse();
    });

    // CF-018 — disabled but PERSISTED; this is what forces the getRawValue() override.
    it('should build CriticalCareLOS disabled with no validator (D-9: an asterisk, not a blocker)', () => {
      expect(component.theForm.get('CriticalCareLOS').disabled).toBeTrue();
      expect(component.theForm.get('CriticalCareLOS').validator).toBeNull();
    });

    // Legacy MaxLength 10, invalid chars ~\^ (:592-597).
    it('should cap Room at 10 characters and block invalid Cache characters', () => {
      component.theForm.get('Room').setValue('x'.repeat(11));
      expect(component.theForm.get('Room').hasError('maxlength')).toBeTrue();
      component.theForm.get('Room').setValue('12A^B');
      expect(component.theForm.get('Room').hasError('invalidCacheCharacters')).toBeTrue();
    });

    // Legacy MaxLength 8, FieldType NonNegativeNumeric (:220-225).
    it('should cap Acuity at 8 characters, require non-negative numeric and block Cache characters', () => {
      component.theForm.get('Acuity').setValue('x'.repeat(9));
      expect(component.theForm.get('Acuity').hasError('maxlength')).toBeTrue();
      component.theForm.get('Acuity').setValue('-5');
      expect(component.theForm.get('Acuity').valid).toBeFalse();
      component.theForm.get('Acuity').setValue('3~');
      expect(component.theForm.get('Acuity').hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should accept a valid non-negative Acuity', () => {
      component.theForm.get('Acuity').setValue('3');
      expect(component.theForm.get('Acuity').valid).toBeTrue();
    });

    // Not required (reverted by the "comment issue fix" commit — Comments lives only in the sidebar
    // sheet with no on-screen way to surface a required error). MaxLength 32500 comes from
    // CriticalCare.vb:1201 and still applies.
    it('should leave Comments optional and cap it at 32500 characters', () => {
      expect(component.theForm.get('Comments').hasError('required')).toBeFalse();
      component.theForm.get('Comments').setValue('x'.repeat(32501));
      expect(component.theForm.get('Comments').hasError('maxlength')).toBeTrue();
      component.theForm.get('Comments').setValue('x'.repeat(32500));
      expect(component.theForm.get('Comments').hasError('maxlength')).toBeFalse();
    });

    it('should block invalid Cache characters in Comments', () => {
      component.theForm.get('Comments').setValue('bad ~ comment');
      expect(component.theForm.get('Comments').hasError('invalidCacheCharacters')).toBeTrue();
    });

    // The optional dictionaries must NOT be required — only Location is.
    it('should leave the four optional dictionaries unvalidated', () => {
      ['FromLocation', 'Specialty', 'Physician', 'CodeStatus', 'Disposition'].forEach((name) => {
        expect(component.theForm.get(name).valid).withContext(name).toBeTrue();
      });
    });

    // Neither grid has a minimum-row rule in legacy — CheckMandatoryColumns only walks existing rows.
    it('should NOT put a rowRequired rule on either grid array', () => {
      expect(component.theForm.get('Supports').errors).toBeNull();
      expect(component.theForm.get('Monitors').errors).toBeNull();
    });
  });

  // ===========================================================================
  // FormArray accessors
  // ===========================================================================
  describe('FormArray accessors', () => {
    it('should expose the Supports and Monitors arrays', () => {
      expect(component.supports).toBe(component.theForm.get('Supports') as any);
      expect(component.monitors).toBe(component.theForm.get('Monitors') as any);
    });

    it('should resolve the two accessors to different arrays (CF-017)', () => {
      expect(component.supports).not.toBe(component.monitors);
    });
  });

  // ===========================================================================
  // getTabReferences
  // ===========================================================================
  describe('getTabReferences', () => {
    it('should return the shared Critical Care tab reference map', () => {
      const refs = (component as any).getTabReferences();
      expect(refs).toBeTruthy();
      expect(refs.ByField).toBeTruthy();
    });

    it('should map the grid collections to the Support tab', () => {
      const refs = (component as any).getTabReferences();
      expect(refs.ByField.Supports).toBe(CriticalCareTabs.Support);
      expect(refs.ByField.Monitors).toBe(CriticalCareTabs.Support);
    });

    it('should map the two single-term collections to the Consultants tab', () => {
      const refs = (component as any).getTabReferences();
      expect(refs.ByField.Consultants).toBe(CriticalCareTabs.Consultants);
      expect(refs.ByField.AdmissionReasons).toBe(CriticalCareTabs.Consultants);
    });
  });

  // ===========================================================================
  // updateModelFromForm — CF-018's SECOND half, the audit's finding #1
  //
  // Angular's FormGroup.value OMITS DISABLED CONTROLS, and all three persisted computed values are built
  // disabled. With the base implementation (theForm.value) CriticalCareLOS silently retains the LOADED
  // value and every save blanks Total Days on rows legacy itself authored.
  // ===========================================================================
  describe('updateModelFromForm (getRawValue override — CF-018)', () => {
    beforeEach(() => {
      (component as any).growGridArrays(mockCriticalCare().Supports, mockCriticalCare().Monitors);
    });

    it('should include the DISABLED CriticalCareLOS in the serialised model', () => {
      component.theForm.get('CriticalCareLOS').setValue('42');
      component.updateModelFromForm();
      expect((component as any).theData.CriticalCareLOS).toBe('42');
    });

    // The precise regression: theForm.value would not carry the key at all.
    it('should carry CriticalCareLOS where theForm.value omits it entirely', () => {
      component.theForm.get('CriticalCareLOS').setValue('42');
      expect((component.theForm.value as any).CriticalCareLOS).toBeUndefined();
      expect((component.theForm.getRawValue() as any).CriticalCareLOS).toBe('42');
      component.updateModelFromForm();
      expect((component as any).theData.CriticalCareLOS).toBe('42');
    });

    it('should include each Supports row SupportTotalDays in the serialised model', () => {
      component.supports.at(0).get('SupportTotalDays').setValue('11');
      component.updateModelFromForm();
      expect((component as any).theData.Supports[0].SupportTotalDays).toBe('11');
    });

    it('should include each Monitors row MonitorTotalDays in the serialised model', () => {
      component.monitors.at(0).get('MonitorTotalDays').setValue('9');
      component.updateModelFromForm();
      expect((component as any).theData.Monitors[0].MonitorTotalDays).toBe('9');
    });

    // Regression: the pre-fix behaviour blanked Total Days on rows loaded from legacy.
    it('should NOT blank a loaded Total Days value on a save that never touched the row', () => {
      component.updateModelFromForm();
      expect((component as any).theData.Supports[0].SupportTotalDays).toBe('10');
      expect((component as any).theData.Monitors[0].MonitorTotalDays).toBe('7');
    });

    it('should merge form values over the existing theData rather than replacing it', () => {
      (component as any).theData.InternalEncID = 'keep-me';
      component.theForm.get('Room').setValue('99Z');
      component.updateModelFromForm();
      expect((component as any).theData.Room).toBe('99Z');
      expect((component as any).theData.InternalEncID).toBe('keep-me');
    });

    // The `if (this.child)` branch — true arm.
    it('should refresh extScreenData from the User Fields child when one is present', () => {
      const ufData = { RootField: { Fields: [] }, Data: [] } as any;
      (component as any).child = { userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue(ufData) };
      component.updateModelFromForm();
      expect(component.extScreenData).toBe(ufData);
    });

    // …and the false arm.
    it('should leave extScreenData alone when there is no User Fields child', () => {
      const before = component.extScreenData;
      (component as any).child = null;
      component.updateModelFromForm();
      expect(component.extScreenData).toBe(before);
    });

    it('should run cleanUpForm as part of the serialisation', () => {
      const spy = spyOn(component as any, 'cleanUpForm');
      component.updateModelFromForm();
      expect(spy).toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // cleanUpForm — drop documentList, strip cm-dictionarymultr's trailing empty row
  // ===========================================================================
  describe('cleanUpForm', () => {
    it('should delete the sidebar documentList off the payload', () => {
      (component as any).theData.documentList = [{ any: 'row' }];
      (component as any).cleanUpForm();
      expect((component as any).theData.documentList).toBeUndefined();
    });

    // cm-dictionarymultr always keeps one empty row (fillLastItem) — that row IS the design's search box,
    // and it would POST as { Consultant: '' }.
    it('should strip the trailing empty Consultants row', () => {
      (component as any).theData.Consultants = [
        { Consultant: { OID: 1, Code: 'DR1', Name: 'Dr One' } },
        { Consultant: { OID: 0, Code: '', Name: '' } },
      ];
      (component as any).cleanUpForm();
      expect((component as any).theData.Consultants.length).toBe(1);
      expect((component as any).theData.Consultants[0].Consultant.OID).toBe(1);
    });

    it('should strip the trailing empty AdmissionReasons row', () => {
      (component as any).theData.AdmissionReasons = [
        { Reason: { OID: 145, Code: 'SEP', Name: 'Sepsis' } },
        { Reason: { OID: 0, Code: '', Name: '' } },
      ];
      (component as any).cleanUpForm();
      expect((component as any).theData.AdmissionReasons.length).toBe(1);
    });

    // keep() accepts a plain STRING term as well as a DictTerm.
    it('should keep a row whose term is a non-empty string', () => {
      (component as any).theData.Consultants = [{ Consultant: 'Dr One' as any }];
      (component as any).cleanUpForm();
      expect((component as any).theData.Consultants.length).toBe(1);
    });

    it('should drop a row whose term is an empty string', () => {
      (component as any).theData.Consultants = [{ Consultant: '' as any }];
      (component as any).cleanUpForm();
      expect((component as any).theData.Consultants.length).toBe(0);
    });

    it('should drop a row whose term is null', () => {
      (component as any).theData.Consultants = [{ Consultant: null }];
      (component as any).cleanUpForm();
      expect((component as any).theData.Consultants.length).toBe(0);
    });

    it('should drop a row that is itself null', () => {
      (component as any).theData.Consultants = [null];
      (component as any).cleanUpForm();
      expect((component as any).theData.Consultants.length).toBe(0);
    });

    // ?? [] fallbacks on both collections.
    it('should normalise undefined collections to empty arrays', () => {
      (component as any).theData.Consultants = undefined;
      (component as any).theData.AdmissionReasons = undefined;
      (component as any).cleanUpForm();
      expect((component as any).theData.Consultants).toEqual([]);
      expect((component as any).theData.AdmissionReasons).toEqual([]);
    });

    it('should keep every populated row', () => {
      (component as any).theData.Consultants = [
        { Consultant: { OID: 1, Code: 'DR1', Name: 'Dr One' } },
        { Consultant: { OID: 2, Code: 'DR2', Name: 'Dr Two' } },
      ];
      (component as any).cleanUpForm();
      expect((component as any).theData.Consultants.length).toBe(2);
    });

    // The `if (this.theData)` guards — both.
    it('should not throw when theData is null', () => {
      (component as any).theData = null;
      expect(() => (component as any).cleanUpForm()).not.toThrow();
    });
  });

  // ===========================================================================
  // loadTheData
  // ===========================================================================
  describe('loadTheData', () => {
    it('should call getCriticalCare with BOTH OIDs, because the record is episode-keyed', () => {
      component.loadTheData();
      expect(mockQMService.getCriticalCare).toHaveBeenCalledWith(100, 500, (component as any).isInquiryMode);
    });

    // The inquiry flag is what tells CriticalCareGet not to take a MIDCC lock, and it has to be right
    // BEFORE the call — setInquiryMode() cannot run until the response is back. A CI launch that read in
    // entry mode took a lock as a mere viewer AND came back with the contention LockMessage, which
    // re-announced the lock after the pre-navigation gate had already asked (the CE->CI 'oaro' landing).
    it('should seed isInquiryMode from the function code and pass TRUE for a CI launch', () => {
      component.functionCode = 'CI' as any;
      component.loadTheData();
      expect((component as any).isInquiryMode).toBeTrue();
      expect(mockQMService.getCriticalCare).toHaveBeenCalledWith(100, 500, true);
    });

    it('should pass FALSE for a CE launch even if isInquiryMode was left set from a prior pass', () => {
      (component as any).isInquiryMode = true;
      component.functionCode = 'CE' as any;
      component.loadTheData();
      expect((component as any).isInquiryMode).toBeFalse();
      expect(mockQMService.getCriticalCare).toHaveBeenCalledWith(100, 500, false);
    });

    // A new episode posts episodeOID 0 and the server allocates the real OID on save.
    it('should pass episodeOID 0 when the route carries no episode', () => {
      component.episodeOID = null;
      component.loadTheData();
      expect(mockQMService.getCriticalCare).toHaveBeenCalledWith(100, 0, (component as any).isInquiryMode);
    });

    it('should assign the returned record, grow both grids and assign the fields', () => {
      component.loadTheData();
      expect((component as any).theData.OID).toBe(500);
      expect(component.supports.length).toBe(1);
      expect(component.monitors.length).toBe(1);
      expect((component as any).assignFields).toHaveBeenCalledWith(false);
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    // The PatientOID / EncounterOID fallbacks — the "missing, so fill from the route" arm.
    it('should fill PatientOID and EncounterOID from the route when the payload omits them', () => {
      const payload = mockCriticalCare();
      payload.PatientOID = null;
      payload.EncounterOID = null;
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      expect((component as any).theData.PatientOID).toBe(200);
      expect((component as any).theData.EncounterOID).toBe(100);
    });

    // The LEFT side of each &&: a launch path that resolved no route OID must not overwrite the
    // payload's own values with null.
    it('should not overwrite the payload identifiers when the route resolved no OIDs', () => {
      (component as any).patientOID = null;
      (component as any).encounterOID = null;
      component.loadTheData();
      expect((component as any).theData.PatientOID).toBe(200);
      expect((component as any).theData.EncounterOID).toBe(100);
    });

    // …and the "already populated, so leave alone" arm.
    it('should leave an already-populated PatientOID and EncounterOID untouched', () => {
      const payload = mockCriticalCare();
      payload.PatientOID = 999;
      payload.EncounterOID = 888;
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      expect((component as any).theData.PatientOID).toBe(999);
      expect((component as any).theData.EncounterOID).toBe(888);
    });

    // ===== NEW ENTRY UNDER CONTENTION =====
    // THE BUG: a second user clicking Add while the first user has a new entry open got the server's
    // "Record currently being processed by <user>." on a Record-is-Locked / Ok modal and was thrown off
    // the form. Adding an episode is not exclusive access (the server allocates a fresh OID per save),
    // and Surgery — same lock model, no defect — honours lock info only once the record exists
    // (surgery.component.ts:526). Critical Care now matches: NO refusal on a new episode, ever.
    it('should load a NEW episode normally when another user holds the lock', () => {
      const payload = mockCriticalCare();
      payload.OID = 0;
      payload.LockID = 0;
      payload.LockMessage = 'Record currently being processed by SMITH.';
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      expect((component as any).openMessage).not.toHaveBeenCalled();
      expect((component as any).leavePage).not.toHaveBeenCalled();
      expect((component as any).assignFields).toHaveBeenCalledWith(false);
    });

    // The uncontended new-episode path — kept as a guard against any future re-introduction of a
    // new-entry block (an earlier revision keyed on LockID === 0 and so refused EVERY new episode).
    it('should load a NEW episode normally when the LockMessage is empty, even with LockID 0', () => {
      const payload = mockCriticalCare();
      payload.OID = 0;
      payload.LockID = 0;
      payload.LockMessage = '';
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      expect((component as any).leavePage).not.toHaveBeenCalled();
      expect((component as any).assignFields).toHaveBeenCalledWith(false);
    });

    it('should load a NEW episode normally when LockMessage is absent from the payload', () => {
      const payload = mockCriticalCare();
      payload.OID = 0;
      delete payload.LockMessage;
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      expect((component as any).leavePage).not.toHaveBeenCalled();
      expect((component as any).assignFields).toHaveBeenCalledWith(false);
    });

    // A reader takes no lock, so the inquiry path never refuses. Inquiry is now seeded from the function
    // code inside loadTheData(), so the launch code is what has to be set — assigning isInquiryMode
    // directly no longer survives the call.
    //
    // Inquiry mode is DERIVED, not settable from a test: loadTheData() opens with
    // `isInquiryMode = functionCode === CMFunctionsTree.CriticalCare.IDView` (AB#1739965), which
    // clobbers any flag assigned here. Drive it through the function code instead.
    it('should NOT refuse a new episode in inquiry mode even under contention', () => {
      component.functionCode = CMFunctionsTree.CriticalCare.IDView;
      const payload = mockCriticalCare();
      payload.OID = 0;
      payload.LockMessage = 'locked by someone';
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      expect((component as any).leavePage).not.toHaveBeenCalled();
    });

    // ===== No component-level lock modal on an EXISTING record (Blood Bank parity) =====
    // THE REGRESSION. The pre-fix code announced on `LockMessage !== '' || LockID === 0`, so a single
    // open could raise three 'Record is Locked' prompts: the pre-navigation gate (navigation.ts's MIDCC
    // arm), then this one, then the base class's own showRecordLockedOnLoadMessage() reached through
    // assignFields() -> setInquiryMode() -> forceInquiry on that same LockMessage. Blood Bank removed its
    // equivalent (surfaceLockMessage) for exactly this reason; Critical Care now matches it and opens no
    // lock modal of its own at all — every announcement comes from the pre-navigation gate or the base
    // class, and a new episode is not announced by anyone (see applyLockGating below).
    it('should NOT open a lock modal when a LockMessage came back on an existing record', () => {
      const payload = mockCriticalCare();
      payload.OID = 500;
      payload.LockMessage = 'Record currently being processed by SMITH.';
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      expect((component as any).openMessage).not.toHaveBeenCalled();
      // The form still LOADS — legacy converts to inquiry rather than refusing, and the base class is
      // what tells the user, once.
      expect((component as any).assignFields).toHaveBeenCalled();
      expect((component as any).leavePage).not.toHaveBeenCalled();
    });

    it('should NOT open a lock modal on LockID 0 either — forceInquiry in the base class owns it', () => {
      const payload = mockCriticalCare();
      payload.OID = 500;
      payload.LockID = 0;
      payload.LockMessage = '';
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      expect((component as any).openMessage).not.toHaveBeenCalled();
      expect((component as any).assignFields).toHaveBeenCalled();
    });

    it('should NOT open a lock modal when the record is held cleanly (LockID non-zero, no message)', () => {
      component.loadTheData();
      expect((component as any).openMessage).not.toHaveBeenCalled();
    });

    // Driven through the function code, not the flag — see the inquiry-mode note above.
    it('should NOT announce in inquiry mode', () => {
      component.functionCode = CMFunctionsTree.CriticalCare.IDView;
      const payload = mockCriticalCare();
      payload.LockID = 0;
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      expect((component as any).openMessage).not.toHaveBeenCalled();
    });

    // ===== Extended-screen / User Fields =====
    it('should adopt ExtScreenData and set loadedUserFields BEFORE assignFields when RootField is present', () => {
      const ext = { RootField: { Fields: [] }, Data: [] } as any;
      mockQMService.getCriticalCare.and.returnValue(
        of({ Data: mockCriticalCare(), ExtScreenData: ext } as any)
      );
      let flagAtAssignTime: boolean;
      ((component as any).assignFields as jasmine.Spy).and.callFake(() => {
        flagAtAssignTime = component.loadedUserFields;
      });
      component.loadTheData();
      expect(component.loadedUserFields).toBeTrue();
      expect(flagAtAssignTime).toBeTrue();
      expect((component as any).theData.ExtScreen).toEqual(ext);
    });

    it('should skip the ExtScreenData branch when RootField is absent', () => {
      mockQMService.getCriticalCare.and.returnValue(
        of({ Data: mockCriticalCare(), ExtScreenData: { Data: [] } } as any)
      );
      component.loadTheData();
      expect(component.loadedUserFields).toBeFalse();
    });

    it('should skip the ExtScreenData branch when ExtScreenData is null', () => {
      component.loadTheData();
      expect(component.loadedUserFields).toBeFalse();
    });

    // ===== hasOldComments =====
    it('should set hasOldComments true when the record carries saved comments', () => {
      component.loadTheData();
      expect(component.hasOldComments).toBeTrue();
    });

    it('should leave hasOldComments false when the record has no comments', () => {
      const payload = mockCriticalCare();
      payload.Comments = '';
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      expect(component.hasOldComments).toBeFalse();
    });

    // ===== D-14: Total Days is patched in AS-IS and never recomputed on load =====
    it('should patch the stored Total Days values as-is, never recomputing them on load (D-14)', () => {
      component.loadTheData();
      expect(component.supports.at(0).getRawValue().SupportTotalDays).toBe('10');
      expect(component.monitors.at(0).getRawValue().MonitorTotalDays).toBe('7');
    });

    it('should preserve an open-ended row Total Days exactly as stored (D-14)', () => {
      const payload = mockCriticalCare();
      payload.Supports = [
        {
          Support: { OID: 15, Code: 'VENT', Name: 'Ventilator' },
          SupportStartDate: '01/10/2026',
          SupportEndDate: '',
          SupportTotalDays: '3',
        },
      ];
      mockQMService.getCriticalCare.and.returnValue(of({ Data: payload, ExtScreenData: null } as any));
      component.loadTheData();
      // Recomputing here would substitute TODAY for the empty End Date and rewrite '3'.
      expect(component.supports.at(0).getRawValue().SupportTotalDays).toBe('3');
    });

    // ===== error arm =====
    it('should fall back to an empty new record when the load fails', () => {
      mockQMService.getCriticalCare.and.returnValue(throwError(() => new Error('boom')));
      component.loadTheData();
      expect((component as any).theData.OID).toBe(0);
      expect((component as any).theData.LockID).toBe(0);
      expect((component as any).theData.PatientOID).toBe(200);
      expect((component as any).theData.EncounterOID).toBe(100);
      expect((component as any).theData.Consultants).toEqual([]);
      expect((component as any).theData.AdmissionReasons).toEqual([]);
      expect((component as any).theData.Supports).toEqual([]);
      expect((component as any).theData.Monitors).toEqual([]);
    });

    it('should still assign fields and hide the spinner on the error path', () => {
      mockQMService.getCriticalCare.and.returnValue(throwError(() => new Error('boom')));
      component.loadTheData();
      expect(component.supports.length).toBe(0);
      expect(component.monitors.length).toBe(0);
      expect((component as any).assignFields).toHaveBeenCalledWith(false);
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    // NOTE: a null `Data` payload is NOT tolerated — loadTheData reads `res?.Data` with optional
    // chaining but then dereferences `this.theData.PatientOID` unguarded (critical-care.component.ts:539),
    // so a null Data throws a TypeError inside the subscribe. Recorded as a Remaining Gap rather than
    // asserted here: pinning the throw would enshrine it, and fixing it is a product change.
  });

  // ===========================================================================
  // growGridArrays
  // ===========================================================================
  describe('growGridArrays', () => {
    it('should build one row per supplied record', () => {
      (component as any).growGridArrays(mockCriticalCare().Supports, mockCriticalCare().Monitors);
      expect(component.supports.length).toBe(1);
      expect(component.monitors.length).toBe(1);
    });

    it('should CLEAR both arrays before refilling, so a reload cannot duplicate rows', () => {
      (component as any).growGridArrays(mockCriticalCare().Supports, mockCriticalCare().Monitors);
      (component as any).growGridArrays(mockCriticalCare().Supports, mockCriticalCare().Monitors);
      expect(component.supports.length).toBe(1);
      expect(component.monitors.length).toBe(1);
    });

    it('should mark loaded rows isNew false', () => {
      (component as any).growGridArrays(mockCriticalCare().Supports, mockCriticalCare().Monitors);
      expect(component.supports.at(0).get('isNew').value).toBeFalse();
      expect(component.monitors.at(0).get('isNew').value).toBeFalse();
    });

    // FieldID restarts at 0 per array — it is a per-grid dataKey, not a global counter.
    it('should restart FieldID at 0 for each array independently', () => {
      const supports = [...mockCriticalCare().Supports, ...mockCriticalCare().Supports];
      (component as any).growGridArrays(supports, mockCriticalCare().Monitors);
      expect(component.supports.at(0).get('FieldID').value).toBe(0);
      expect(component.supports.at(1).get('FieldID').value).toBe(1);
      expect(component.monitors.at(0).get('FieldID').value).toBe(0);
    });

    it('should leave both arrays empty for empty inputs', () => {
      (component as any).growGridArrays([], []);
      expect(component.supports.length).toBe(0);
      expect(component.monitors.length).toBe(0);
    });

    // ?? [] fallbacks.
    it('should leave both arrays empty for undefined inputs', () => {
      (component as any).growGridArrays(undefined, undefined);
      expect(component.supports.length).toBe(0);
      expect(component.monitors.length).toBe(0);
    });

    it('should leave both arrays empty for null inputs', () => {
      (component as any).growGridArrays(null, null);
      expect(component.supports.length).toBe(0);
      expect(component.monitors.length).toBe(0);
    });

    it('should grow only Supports when only Supports rows are supplied', () => {
      (component as any).growGridArrays(mockCriticalCare().Supports, null);
      expect(component.supports.length).toBe(1);
      expect(component.monitors.length).toBe(0);
    });

    it('should grow only Monitors when only Monitors rows are supplied', () => {
      (component as any).growGridArrays(null, mockCriticalCare().Monitors);
      expect(component.supports.length).toBe(0);
      expect(component.monitors.length).toBe(1);
    });
  });

  // ===========================================================================
  // onAdmitOrDischargeChanged — CF-018 for the root LOS
  // ===========================================================================
  describe('onAdmitOrDischargeChanged', () => {
    it('should write the computed LOS onto the DISABLED CriticalCareLOS control', () => {
      component.theForm.get('DateOfAdmission').setValue('01/10/2026');
      component.theForm.get('DateOfDischarge').setValue('01/20/2026');
      component.onAdmitOrDischargeChanged();
      expect(component.theForm.getRawValue().CriticalCareLOS).toBe('10');
    });

    // The legacy DateLOS same-day rule, which the shared calculateDays() helper gets wrong.
    it('should write "1" for a same-day stay, matching legacy DateLOS', () => {
      component.theForm.get('DateOfAdmission').setValue('01/10/2026');
      component.theForm.get('DateOfDischarge').setValue('01/10/2026');
      component.onAdmitOrDischargeChanged();
      expect(component.theForm.getRawValue().CriticalCareLOS).toBe('1');
    });

    // Legacy BLANKS LOS when either date is cleared (:1512, :1532) — it does not go stale.
    it('should BLANK the LOS when the Discharge Date is cleared', () => {
      component.theForm.get('DateOfAdmission').setValue('01/10/2026');
      component.theForm.get('DateOfDischarge').setValue('01/20/2026');
      component.onAdmitOrDischargeChanged();
      expect(component.theForm.getRawValue().CriticalCareLOS).toBe('10');

      component.theForm.get('DateOfDischarge').setValue('');
      component.onAdmitOrDischargeChanged();
      expect(component.theForm.getRawValue().CriticalCareLOS).toBe('');
    });

    it('should BLANK the LOS when the Admit Date is cleared', () => {
      component.theForm.get('DateOfAdmission').setValue('01/10/2026');
      component.theForm.get('DateOfDischarge').setValue('01/20/2026');
      component.onAdmitOrDischargeChanged();
      component.theForm.get('DateOfAdmission').setValue('');
      component.onAdmitOrDischargeChanged();
      expect(component.theForm.getRawValue().CriticalCareLOS).toBe('');
    });

    // Unlike the GRIDS, the root LOS does NOT substitute today for an empty end date.
    it('should NOT assume today for an empty Discharge Date, unlike the grids', () => {
      component.theForm.get('DateOfAdmission').setValue('01/10/2026');
      component.theForm.get('DateOfDischarge').setValue('');
      component.onAdmitOrDischargeChanged();
      expect(component.theForm.getRawValue().CriticalCareLOS).toBe('');
    });

    it('should write with emitEvent false so it cannot re-enter its own subscription', () => {
      const spy = jasmine.createSpy('losChanges');
      component.theForm.get('CriticalCareLOS').valueChanges.subscribe(spy);
      component.theForm.get('DateOfAdmission').setValue('01/10/2026');
      component.theForm.get('DateOfDischarge').setValue('01/20/2026');
      component.onAdmitOrDischargeChanged();
      expect(spy).not.toHaveBeenCalled();
    });

    it('should re-validate BOTH date controls', () => {
      const admitSpy = spyOn(component.theForm.get('DateOfAdmission'), 'updateValueAndValidity');
      const dischSpy = spyOn(component.theForm.get('DateOfDischarge'), 'updateValueAndValidity');
      component.onAdmitOrDischargeChanged();
      expect(admitSpy).toHaveBeenCalledWith({ emitEvent: false });
      expect(dischSpy).toHaveBeenCalledWith({ emitEvent: false });
    });

    // The cross-revalidate exists because the ordering rules are CONTROL-level validators.
    it('should clear a stale ordering error off the sibling date once resolved', () => {
      component.theForm.get('DateOfDischarge').setValue('01/10/2026');
      component.theForm.get('DateOfAdmission').setValue('01/20/2026');
      expect(component.theForm.get('DateOfAdmission').hasError('dateAfterEvent')).toBeTrue();

      component.theForm.get('DateOfDischarge').setValue('01/25/2026');
      component.onAdmitOrDischargeChanged();
      expect(component.theForm.get('DateOfAdmission').hasError('dateAfterEvent')).toBeFalse();
    });

    it('should blank the LOS when both dates are empty', () => {
      component.onAdmitOrDischargeChanged();
      expect(component.theForm.getRawValue().CriticalCareLOS).toBe('');
    });
  });

  // ===========================================================================
  // getSecureComments — CF-006
  // ===========================================================================
  describe('getSecureComments', () => {
    it('should read the ESCM override off the authentication service', () => {
      component.getSecureComments();
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'ESCM',
        true,
        false,
        true,
        false
      );
      expect((component as any).secureOverride).toBeTrue();
    });

    it('should reflect a false ESCM override', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.getSecureComments();
      expect((component as any).secureOverride).toBeFalse();
    });

    // The DERIVED id: <ServerClasses class>.<field>, uppercase. SecureCommentFieldName = "" is the NORMAL
    // state and does NOT mean "not securable".
    it('should ask for the derived CRITICALCARE.COMMENTS id', () => {
      component.getSecureComments();
      expect(mockCoreService.getSecureComment).toHaveBeenCalledWith('CRITICALCARE.COMMENTS');
    });

    it('should set secureComments true when the field is secured', () => {
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: true }));
      component.getSecureComments();
      expect(component.secureComments).toBeTrue();
    });

    it('should set secureComments false when the field is not secured', () => {
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: false }));
      component.getSecureComments();
      expect(component.secureComments).toBeFalse();
    });

    // ?? false fallback.
    it('should default secureComments to false when Secured is absent from the response', () => {
      mockCoreService.getSecureComment.and.returnValue(of({}));
      component.getSecureComments();
      expect(component.secureComments).toBeFalse();
    });

    it('should default secureComments to false when the response is null', () => {
      mockCoreService.getSecureComment.and.returnValue(of(null));
      component.getSecureComments();
      expect(component.secureComments).toBeFalse();
    });

    // Fail CLOSED-to-false rather than throwing: the error arm.
    it('should fall back to false when the secure-comment lookup errors', () => {
      component.secureComments = true;
      mockCoreService.getSecureComment.and.returnValue(throwError(() => new Error('boom')));
      component.getSecureComments();
      expect(component.secureComments).toBeFalse();
    });
  });

  // ===========================================================================
  // stripTransientKeys
  // ===========================================================================
  describe('stripTransientKeys', () => {
    beforeEach(() => {
      (component as any).growGridArrays(mockCriticalCare().Supports, mockCriticalCare().Monitors);
      component.updateModelFromForm();
    });

    it('should strip isNew and FieldID from every Supports row', () => {
      (component as any).stripTransientKeys();
      const row = (component as any).theData.Supports[0];
      expect(row.isNew).toBeUndefined();
      expect(row.FieldID).toBeUndefined();
    });

    it('should strip isNew and FieldID from every Monitors row', () => {
      (component as any).stripTransientKeys();
      const row = (component as any).theData.Monitors[0];
      expect(row.isNew).toBeUndefined();
      expect(row.FieldID).toBeUndefined();
    });

    // The stripped keys must not take the PERSISTED Total Days with them.
    it('should preserve the persisted Total Days while stripping the transient keys', () => {
      (component as any).stripTransientKeys();
      expect((component as any).theData.Supports[0].SupportTotalDays).toBe('10');
      expect((component as any).theData.Monitors[0].MonitorTotalDays).toBe('7');
    });

    // The two `if` guards, false arms.
    it('should not throw when Supports is absent', () => {
      (component as any).theData.Supports = null;
      expect(() => (component as any).stripTransientKeys()).not.toThrow();
    });

    it('should not throw when Monitors is absent', () => {
      (component as any).theData.Monitors = null;
      expect(() => (component as any).stripTransientKeys()).not.toThrow();
    });

    it('should not throw when theData is null', () => {
      (component as any).theData = null;
      expect(() => (component as any).stripTransientKeys()).not.toThrow();
    });
  });

  // ===========================================================================
  // buildSavePayload
  // ===========================================================================
  describe('buildSavePayload', () => {
    it('should wrap theData and extScreenData in the tuple', () => {
      const payload = (component as any).buildSavePayload();
      expect(payload.Data).toBe((component as any).theData);
      expect(payload.ExtScreenData).toBe(component.extScreenData);
    });

    // CriticalCareSet(obj, SessionID) has no SaveOnly parameter (CF-027 verified against both stacks).
    it('should NOT include a SaveOnly key', () => {
      expect(Object.keys((component as any).buildSavePayload())).toEqual(['Data', 'ExtScreenData']);
    });

    // The child branch — true arm, including the User Fields secure-comment strip.
    it('should refresh extScreenData from the child and strip its secure comments', () => {
      const ufData = { RootField: { Fields: [] }, Data: [] } as any;
      (component as any).child = { userFieldsData: jasmine.createSpy('userFieldsData').and.returnValue(ufData) };
      (component as any).buildSavePayload();
      expect(component.extScreenData).toBe(ufData);
      expect(mockCoreService.cleanupSecureCommentsFrom).toHaveBeenCalledWith(ufData);
    });

    // …and the false arm.
    it('should skip the child refresh when there is no User Fields child', () => {
      (component as any).child = null;
      (component as any).buildSavePayload();
      expect(mockCoreService.cleanupSecureCommentsFrom).not.toHaveBeenCalled();
    });

    // OID adoption on the payload: once saved, prefer the server-allocated OID or the next Save duplicates.
    it('should re-key theData.OID to the server-allocated OID once one exists', () => {
      (component as any).theData.OID = 0;
      component.updatedEpisodeOID = 777;
      (component as any).buildSavePayload();
      expect((component as any).theData.OID).toBe(777);
    });

    it('should leave theData.OID alone before the first save', () => {
      (component as any).theData.OID = 0;
      component.updatedEpisodeOID = null;
      (component as any).buildSavePayload();
      expect((component as any).theData.OID).toBe(0);
    });
  });

  // ===========================================================================
  // saveData / handleSaveResponse / showSaveFailure
  // ===========================================================================
  describe('saveData', () => {
    it('should POST through setCriticalCare', () => {
      (component as any).saveData();
      expect(mockQMService.setCriticalCare).toHaveBeenCalled();
    });

    // The $C(4) strip must be the FIRST thing: the marker reaching the ObjectScript setter is a hard 500.
    it('should strip the secure-comment marker before POSTing', () => {
      const spy = spyOn(component as any, 'cleanUpSecureCommentBeforeSave').and.callThrough();
      (component as any).saveData();
      expect(spy).toHaveBeenCalled();
    });

    // Document-list edits persist through their own endpoint, not through CriticalCareSet.
    it('should run both document-list side-saves', () => {
      (component as any).saveData();
      expect((component as any).sharedProcessSessionStorageData).toHaveBeenCalled();
      expect((component as any).sharedDocumentListSave).toHaveBeenCalled();
    });

    it('should surface a failure toast when the POST errors', () => {
      mockQMService.setCriticalCare.and.returnValue(throwError(() => new Error('boom')));
      (component as any).saveData();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'There was a problem with the save.',
        'Data was not saved.'
      );
    });

    // A failed save must not leave a document selection armed for whatever the NEXT save turns out to be.
    it('should disarm the document selection when the POST errors', () => {
      component.documentGenerateSelected = 'singleDocument';
      mockQMService.setCriticalCare.and.returnValue(throwError(() => new Error('boom')));
      (component as any).saveData();
      expect(component.documentGenerateSelected).toBeNull();
    });
  });

  describe('cleanUpSecureCommentBeforeSave', () => {
    it('should run the comment through prepCommentForSave', () => {
      const spy = spyOn(component as any, 'prepCommentForSave').and.returnValue('clean');
      (component as any).cleanUpSecureCommentBeforeSave();
      expect(spy).toHaveBeenCalledWith('saved comments');
      expect((component as any).theData.Comments).toBe('clean');
    });

    // `|| ''` — never post undefined/null for the comment.
    it('should coerce a falsy prepared comment to an empty string', () => {
      spyOn(component as any, 'prepCommentForSave').and.returnValue(undefined);
      (component as any).cleanUpSecureCommentBeforeSave();
      expect((component as any).theData.Comments).toBe('');
    });

    it('should not throw when theData is null', () => {
      (component as any).theData = null;
      expect(() => (component as any).cleanUpSecureCommentBeforeSave()).not.toThrow();
    });
  });

  describe('handleSaveResponse', () => {
    // THE OID adoption — the single highest-risk line on the save path.
    it('should adopt the returned OID for a NEW episode', () => {
      (component as any).theData.OID = 0;
      (component as any).handleSaveResponse(777);
      expect(component.updatedEpisodeOID).toBe(777);
      expect(component.episodeOID).toBe(777);
      expect((component as any).theData.OID).toBe(777);
    });

    // AB#1732500 defect D: the audit row is posted from saveData(), BEFORE the request — posting it here
    // meant Save & close's navigation tore down subSink and cancelled the in-flight AddAccessLog.
    it('should NOT post an audit row from handleSaveResponse (that lives in saveData)', () => {
      const accessLogSpy = (component as any).accessLogAdd as jasmine.Spy;
      accessLogSpy.calls.reset();
      mockAccessLogService.addAuditLog.calls.reset();
      (component as any).theData.OID = 500;
      (component as any).handleSaveResponse(500);
      expect(accessLogSpy).not.toHaveBeenCalled();
      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should set the AccessLogSaved flag after a successful save', () => {
      component.AccessLogSaved = false;
      (component as any).theData.OID = 500;
      (component as any).handleSaveResponse(500);
      expect(component.AccessLogSaved).toBeTrue();
    });

    // Regression: the pill must be re-keyed to the allocated episode OID on first save, or a
    // later re-entry for this same episode misses the dedup match and opens a duplicate tab.
    it('should refresh the footer pill componentKey/route to the allocated episode OID for a NEW episode', () => {
      (component as any).theData.OID = 0;
      (component as any).handleSaveResponse(777);
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({
        componentKey: 'CE|200|100|777',
        route: '/clinicaldatamanagement/criticalcare//CE/200/100/777',
      });
    });

    it('should NOT refresh the footer pill for an EXISTING record', () => {
      (component as any).theData.OID = 500;
      (component as any).handleSaveResponse(500);
      expect((component as any).updateMyFooter).not.toHaveBeenCalled();
    });

    it('should carry the adopted OID into moduleInfo for the document/generate wiring', () => {
      component.moduleInfo = { functionCode: 'CE' } as any;
      (component as any).handleSaveResponse(777);
      expect(component.moduleInfo.EpisodeOID).toBe('777');
    });

    it('should clear the pill dirty flag on success', () => {
      (component as any).handleSaveResponse(500);
      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith(0, false);
    });

    // CF-004: all FOUR args, and blockRedirection = !saveAndClose.
    it('should call afterSuccessfulSave with all four args, blocking redirection on a plain Save', () => {
      component.saveAndCloseStatus = false;
      component.documentGenerateSelected = null;
      (component as any).handleSaveResponse(500);
      expect((component as any).afterSuccessfulSave).toHaveBeenCalledWith(true, true, null, null);
    });

    it('should allow redirection on a Save & close', () => {
      component.saveAndCloseStatus = true;
      (component as any).handleSaveResponse(500);
      expect((component as any).afterSuccessfulSave).toHaveBeenCalledWith(true, false, null, null);
    });

    // CF-009 — the generate-documents handshake, single-document branch.
    it('should complete the single-document handshake and return early', () => {
      component.documentGenerateSelected = 'singleDocument';
      const loadSingle = jasmine.createSpy('loadSingleDocument');
      // handleSaveResponse calls cd.detectChanges(), which re-runs the @ViewChild query and would
      // overwrite a plain assignment with undefined (the overridden template has no real
      // GenerateDocumentsComponent). A getter survives that write.
      stubGenerateDocuments({ loadSingleDocument: loadSingle });
      component.saveAndCloseStatus = false;
      (component as any).handleSaveResponse(500);
      expect(loadSingle).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
      // Early return: the plain-Save re-pristine block must NOT also run.
      expect(component.saveBtnDisabledStatus).toBeUndefined();
    });

    it('should complete the group-document handshake and return early', () => {
      component.documentGenerateSelected = 'groupDocument';
      const loadGroup = jasmine.createSpy('loadGroupDocument');
      stubGenerateDocuments({ loadGroupDocument: loadGroup });
      (component as any).handleSaveResponse(500);
      expect(loadGroup).toHaveBeenCalled();
      expect(component.saveBtnDisabledStatus).toBeUndefined();
    });

    it('should tolerate an unknown document selection without throwing', () => {
      component.documentGenerateSelected = 'somethingElse';
      stubGenerateDocuments({});
      expect(() => (component as any).handleSaveResponse(500)).not.toThrow();
    });

    it('should tolerate a missing generate-documents component', () => {
      component.documentGenerateSelected = 'singleDocument';
      stubGenerateDocuments(undefined);
      expect(() => (component as any).handleSaveResponse(500)).not.toThrow();
    });

    // The plain-Save re-pristine block.
    it('should re-pristine the form after a plain Save', fakeAsync(() => {
      component.saveAndCloseStatus = false;
      component.documentGenerateSelected = null;
      (component as any).submittedInvalid = true;
      (component as any).handleSaveResponse(500);
      expect(component.saveBtnDisabledStatus).toBeTrue();
      tick(10);
      expect((component as any).submittedInvalid).toBeFalse();
      expect(component.theForm.pristine).toBeTrue();
    }));

    it('should clear the row isNew flags after a plain Save', fakeAsync(() => {
      (component as any).growGridArrays(mockCriticalCare().Supports, null);
      component.supports.at(0).get('isNew').setValue(true);
      component.saveAndCloseStatus = false;
      component.documentGenerateSelected = null;
      (component as any).handleSaveResponse(500);
      tick(10);
      expect(component.supports.at(0).get('isNew').value).toBeFalse();
    }));

    it('should NOT run the re-pristine block on a Save & close', () => {
      component.saveAndCloseStatus = true;
      component.documentGenerateSelected = null;
      (component as any).handleSaveResponse(500);
      expect(component.saveBtnDisabledStatus).toBeUndefined();
    });

    // The else arm — CriticalCareSet returned <= 0.
    it('should surface a failure toast when the response is 0', () => {
      (component as any).handleSaveResponse(0);
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
      expect(component.updatedEpisodeOID).toBeNull();
    });

    it('should surface a failure toast when the response is negative', () => {
      (component as any).handleSaveResponse(-1);
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('should disarm the document selection when the response is not positive', () => {
      component.documentGenerateSelected = 'singleDocument';
      (component as any).handleSaveResponse(0);
      expect(component.documentGenerateSelected).toBeNull();
    });
  });

  // AB#1732500 (Blood Bank's fix, same three defects here): the save-path audit row is posted from
  // saveData() BEFORE the request, and through accessLogAdd — never the old hand-rolled `accessLogApi`,
  // which posted the bare accessLog (PatientOID 0, EncounterOID 0, FunctionCode null, DataSaved false).
  describe('save-path audit row (posted before the request)', () => {
    let accessLogSpy: jasmine.Spy;

    beforeEach(() => {
      accessLogSpy = (component as any).accessLogAdd as jasmine.Spy;
      accessLogSpy.calls.reset();
    });

    it('should post Create through accessLogAdd for a NEW episode', () => {
      (component as any).theData = { ...mockCriticalCare(), OID: 0 };
      (component as any).saveData();
      expect(accessLogSpy).toHaveBeenCalledWith(
        AccessLogAction.Create,
        (component as any).accessLog,
        component.functionCode,
        (component as any).theData,
        undefined,
        true
      );
    });

    it('should post Modify through accessLogAdd for an EXISTING episode', () => {
      (component as any).theData = { ...mockCriticalCare(), OID: 500 };
      (component as any).saveData();
      expect(accessLogSpy).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        (component as any).accessLog,
        component.functionCode,
        (component as any).theData,
        undefined,
        true
      );
    });

    // The ordering constraint: buildSavePayload() restores theData.OID from updatedEpisodeOID, so the
    // audit call must run AFTER it — otherwise a second save in the same sitting logs Create again.
    it('should log Modify on a second save, using the OID buildSavePayload restored', () => {
      (component as any).theData = { ...mockCriticalCare(), OID: 0 };
      component.updatedEpisodeOID = 777;
      (component as any).saveData();
      expect(accessLogSpy).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        (component as any).accessLog,
        component.functionCode,
        (component as any).theData,
        undefined,
        true
      );
    });

    it('should post the audit row BEFORE issuing the save request', () => {
      const order: string[] = [];
      accessLogSpy.and.callFake(() => order.push('audit'));
      mockQMService.setCriticalCare.and.callFake(() => {
        order.push('save');
        return of(500);
      });
      (component as any).theData = { ...mockCriticalCare(), OID: 500 };
      (component as any).saveData();
      expect(order).toEqual(['audit', 'save']);
    });
  });

  // AB#1732500 defect A: beforeOnInit calls assignFields(false) right after the async loadTheData(), so
  // onAssignedField first runs with theData undefined — and the base class would post an audit row
  // identifying no patient (the blank duplicate row on the Access Log Report).
  describe('onAssignedField — load-time Access log gated on theData having arrived', () => {
    let accessLogSpy: jasmine.Spy;

    beforeEach(() => {
      accessLogSpy = (component as any).accessLogAdd as jasmine.Spy;
      accessLogSpy.calls.reset();
    });

    it('should NOT post an Access row when theData has not arrived yet', () => {
      (component as any).theData = undefined;
      (component as any).onAssignedField(false);
      expect(accessLogSpy).not.toHaveBeenCalled();
    });

    it('should post exactly one Access row once theData has arrived', () => {
      (component as any).theData = { ...mockCriticalCare(), OID: 500 };
      (component as any).onAssignedField(false);
      expect(accessLogSpy).toHaveBeenCalledTimes(1);
      expect(accessLogSpy).toHaveBeenCalledWith(
        AccessLogAction.Access,
        (component as any).accessLog,
        component.functionCode,
        (component as any).theData
      );
    });

    // The matrix wants Access on every fresh open, NEW record included — so do not gate on OID > 0.
    it('should post Access for a brand-new record (OID 0)', () => {
      (component as any).theData = { ...mockCriticalCare(), OID: 0 };
      (component as any).onAssignedField(false);
      expect(accessLogSpy).toHaveBeenCalledTimes(1);
    });

    it('should not post anything on a pill restore', () => {
      (component as any).theData = { ...mockCriticalCare(), OID: 500 };
      (component as any).onAssignedField(true);
      expect(accessLogSpy).not.toHaveBeenCalled();
    });

    it('should still patch the form and re-pristine it on a fresh load', () => {
      (component as any).theData = { ...mockCriticalCare(), OID: 500, Room: 'ICU-4' };
      component.theForm.markAsDirty();
      (component as any).onAssignedField(false);
      expect(component.theForm.get('Room').value).toBe('ICU-4');
      expect(component.theForm.pristine).toBeTrue();
    });
  });

  // THE SECOND HALF OF THE ADD-UNDER-CONTENTION BUG. Dropping the component's own refusal is not enough:
  // the base class's forceInquiry arm flips a form read-only on `LockID === 0` ALONE
  // (modulecomponent.ts:652), and LockID 0 is exactly what the server returns for a NEW entry whose
  // new-entry lock another user already holds — so the second user would have got a blank read-only form
  // plus "Data cannot be entered at this time." instead. A new episode never reaches that arm now
  // (Surgery's shape: surgery.component.ts:526 gates the whole lock block on surgeryOID !== 0).
  describe('applyLockGating', () => {
    let inquirySpy: jasmine.Spy;

    beforeEach(() => {
      inquirySpy = spyOn(component as any, 'setInquiryMode');
      component.functionCode = CMFunctionsTree.CriticalCare.IDEdit;
      (component as any).isInquiryMode = false;
    });

    it('should NOT route a NEW episode through setInquiryMode, even under contention', () => {
      (component as any).theData = {
        ...mockCriticalCare(),
        OID: 0,
        LockID: 0,
        LockMessage: 'Record currently being processed by SMITH.',
      };
      (component as any).onAssignedField(false);
      expect(inquirySpy).not.toHaveBeenCalled();
      expect((component as any).isInquiryMode).toBeFalse();
      expect(component.theForm.enabled).toBeTrue();
    });

    it('should hand an EXISTING record to setInquiryMode — the base class still owns contention', () => {
      (component as any).theData = { ...mockCriticalCare(), OID: 500, LockID: 0 };
      (component as any).onAssignedField(false);
      expect(inquirySpy).toHaveBeenCalled();
    });

    it('should disable a NEW episode launched read-only and release any lock the server handed back', () => {
      component.functionCode = CMFunctionsTree.CriticalCare.IDView;
      (component as any).isInquiryMode = true;
      (component as any).theData = { ...mockCriticalCare(), OID: 0, LockID: 77 };
      (component as any).onAssignedField(false);
      expect(component.theForm.disabled).toBeTrue();
      expect(mockLockingService.removeLock).toHaveBeenCalledWith(77);
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ name: 'Critical Care - Read-Only' });
      expect(inquirySpy).not.toHaveBeenCalled();
    });

    it('should do nothing at all while theData has not arrived yet', () => {
      (component as any).theData = undefined;
      (component as any).onAssignedField(false);
      expect(inquirySpy).not.toHaveBeenCalled();
      expect((component as any).updateMyFooter).not.toHaveBeenCalled();
    });
  });

  describe('updateFormIsNewStatus', () => {
    it('should clear isNew on every row of both arrays', () => {
      (component as any).growGridArrays(mockCriticalCare().Supports, mockCriticalCare().Monitors);
      component.supports.at(0).get('isNew').setValue(true);
      component.monitors.at(0).get('isNew').setValue(true);
      (component as any).updateFormIsNewStatus();
      expect(component.supports.at(0).get('isNew').value).toBeFalse();
      expect(component.monitors.at(0).get('isNew').value).toBeFalse();
    });

    it('should not throw on empty arrays', () => {
      expect(() => (component as any).updateFormIsNewStatus()).not.toThrow();
    });
  });

  // ===========================================================================
  // saveForm
  // ===========================================================================
  describe('saveForm', () => {
    /** Make the whole form satisfiable so the valid path is reachable. */
    const fillValidForm = (): void => {
      component.theForm.get('Location').setValue({ OID: 5, Code: 'ICU', Name: 'Intensive Care' });
      component.theForm.get('DateOfAdmission').setValue('01/10/2026');
      component.theForm.get('DateOfDischarge').setValue('01/20/2026');
      component.theForm.get('Comments').setValue('a comment');
    };

    it('should record the Save vs Save & close intent', async () => {
      fillValidForm();
      await component.saveForm(true);
      expect(component.saveAndCloseStatus).toBeTrue();
      expect((component as any).closeEvent).toBe('SaveClose');
    });

    it('should default to a plain Save', async () => {
      fillValidForm();
      await component.saveForm();
      expect(component.saveAndCloseStatus).toBeFalse();
      expect((component as any).closeEvent).toBe('Save');
    });

    it('should POST when the form is valid', async () => {
      fillValidForm();
      await component.saveForm();
      expect(mockQMService.setCriticalCare).toHaveBeenCalled();
    });

    it('should strip the transient grid keys before POSTing', async () => {
      fillValidForm();
      const spy = spyOn(component as any, 'stripTransientKeys').and.callThrough();
      await component.saveForm();
      expect(spy).toHaveBeenCalled();
    });

    it('should NOT POST when the form is invalid', async () => {
      // Location and DateOfAdmission are left empty.
      await component.saveForm();
      expect(mockQMService.setCriticalCare).not.toHaveBeenCalled();
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });

    it('should disarm the document selection on an invalid save', async () => {
      component.documentGenerateSelected = 'singleDocument';
      await component.saveForm();
      expect(component.documentGenerateSelected).toBeNull();
    });

    it('should fill PatientOID and EncounterOID from the route when the model lacks them', async () => {
      fillValidForm();
      (component as any).theData.PatientOID = null;
      (component as any).theData.EncounterOID = null;
      await component.saveForm();
      expect((component as any).theData.PatientOID).toBe(200);
      expect((component as any).theData.EncounterOID).toBe(100);
    });

    // The LEFT side of each && on the save path, mirroring the load path's guards.
    it('should not overwrite the model identifiers when the route resolved no OIDs', async () => {
      fillValidForm();
      (component as any).patientOID = null;
      (component as any).encounterOID = null;
      (component as any).theData.PatientOID = null;
      (component as any).theData.EncounterOID = null;
      await component.saveForm();
      // updateModelFromForm() runs first and spreads the form's own (empty) identifier controls over
      // theData, so the values land as '' — the point is that the falsy route OIDs are NOT injected.
      expect((component as any).theData.PatientOID).toBe('');
      expect((component as any).theData.EncounterOID).toBe('');
    });

    it('should mark every control touched so the errors surface', async () => {
      await component.saveForm();
      expect(component.theForm.touched).toBeTrue();
    });

    it('should notify the rules service that a save was attempted', async () => {
      fillValidForm();
      await component.saveForm();
      expect(mockRulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
      expect(mockRulesService.setclikedsaveformStatus).toHaveBeenCalledWith(true);
    });

    // The `if (this.child)` arm inside saveForm.
    it('should validate the User Fields child form when one is present', async () => {
      fillValidForm();
      (component as any).child = {
        theForm: component.theForm,
        userFieldsData: () => ({}),
        processOnSaveRules: () => Promise.resolve(true),
      };
      await component.saveForm();
      expect((component as any).updateFormValidity).toHaveBeenCalled();
    });

    it('should NOT POST when the User Fields child form is invalid', async () => {
      fillValidForm();
      const invalidForm = (component as any).getReactiveForm();
      (component as any).child = {
        theForm: invalidForm,
        userFieldsData: () => ({}),
        processOnSaveRules: () => Promise.resolve(true),
      };
      await component.saveForm();
      expect(mockQMService.setCriticalCare).not.toHaveBeenCalled();
    });

    it('should NOT POST when the User Fields save rules fail', async () => {
      fillValidForm();
      (component as any).child = {
        theForm: component.theForm,
        userFieldsData: () => ({}),
        processOnSaveRules: () => Promise.resolve(false),
      };
      await component.saveForm();
      expect(mockQMService.setCriticalCare).not.toHaveBeenCalled();
    });

    it('should NOT POST while the form is still loading', async () => {
      fillValidForm();
      (component as any).isLoading = true;
      await component.saveForm();
      expect(mockQMService.setCriticalCare).not.toHaveBeenCalled();
    });

    // ===== the mandatory-User-Fields gate on a NEVER-VISITED tab =====
    it('should block the save and navigate to User Fields when a visible mandatory UF field is unfilled', async () => {
      fillValidForm();
      component.extScreenData = { RootField: { Fields: [] }, Data: [] } as any;
      component.renderedUF = false;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(true);
      spyOn(MandatoryFieldChecker, 'hasVisibleMandatoryFields').and.returnValue(true);
      await component.saveForm();
      expect(component.isInvalidUF).toBeTrue();
      expect((component as any).addInvalidTab).toHaveBeenCalledWith('UserFields', 'UserFields');
      expect(mockQMService.setCriticalCare).not.toHaveBeenCalled();
    });

    it('should disarm the document selection when the UF gate blocks the save', async () => {
      fillValidForm();
      component.documentGenerateSelected = 'singleDocument';
      component.extScreenData = { RootField: { Fields: [] }, Data: [] } as any;
      component.renderedUF = false;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(true);
      spyOn(MandatoryFieldChecker, 'hasVisibleMandatoryFields').and.returnValue(true);
      await component.saveForm();
      expect(component.documentGenerateSelected).toBeNull();
    });

    // A mandatory field a rule HIDES is unreachable; blocking on it would make the form unsaveable.
    it('should NOT block when the outstanding mandatory UF field is hidden by a rule', async () => {
      fillValidForm();
      component.extScreenData = { RootField: { Fields: [] }, Data: [] } as any;
      component.renderedUF = false;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(true);
      spyOn(MandatoryFieldChecker, 'hasVisibleMandatoryFields').and.returnValue(false);
      await component.saveForm();
      expect(component.isInvalidUF).toBeFalse();
      expect(mockQMService.setCriticalCare).toHaveBeenCalled();
    });

    // Once the tab HAS been opened, the child's own validation takes over from the raw-payload gate.
    it('should NOT block once the User Fields tab has been visited', async () => {
      fillValidForm();
      component.extScreenData = { RootField: { Fields: [] }, Data: [] } as any;
      component.renderedUF = true;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(true);
      spyOn(MandatoryFieldChecker, 'hasVisibleMandatoryFields').and.returnValue(true);
      await component.saveForm();
      expect(mockQMService.setCriticalCare).toHaveBeenCalled();
    });

    it('should NOT block in inquiry mode', async () => {
      fillValidForm();
      (component as any).isInquiryMode = true;
      component.extScreenData = { RootField: { Fields: [] }, Data: [] } as any;
      component.renderedUF = false;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(true);
      spyOn(MandatoryFieldChecker, 'hasVisibleMandatoryFields').and.returnValue(true);
      await component.saveForm();
      expect(component.isInvalidUF).toBeFalse();
    });

    it('should clear isInvalidUF on a clean pass', async () => {
      fillValidForm();
      component.isInvalidUF = true;
      await component.saveForm();
      expect(component.isInvalidUF).toBeFalse();
    });
  });

  describe('waitForAsyncValidation', () => {
    // The already-settled path resolves immediately.
    it('should resolve immediately when the form is not PENDING', async () => {
      await expectAsync((component as any).waitForAsyncValidation()).toBeResolved();
    });

    // The PENDING -> settled path resolves once the status changes.
    it('should resolve once a PENDING form settles', async () => {
      Object.defineProperty(component.theForm, 'status', { get: () => 'PENDING', configurable: true });
      const promise = (component as any).waitForAsyncValidation();
      (component.theForm.statusChanges as Subject<any>).next('VALID');
      await expectAsync(promise).toBeResolved();
    });

    it('should stay pending while the status remains PENDING', async () => {
      Object.defineProperty(component.theForm, 'status', { get: () => 'PENDING', configurable: true });
      const promise = (component as any).waitForAsyncValidation();
      (component.theForm.statusChanges as Subject<any>).next('PENDING');
      await expectAsync(promise).toBePending();
    });
  });

  // ===========================================================================
  // processInvalidSaveForCriticalCare — the sidebar-only Comments field's off-screen consequence
  // ===========================================================================
  describe('processInvalidSaveForCriticalCare', () => {
    // ONE honest call with checkForFormArrays: true, so the grid rows are walked in the same pass.
    it('should run one processInvalidSave over the whole form, arrays included', () => {
      (component as any).processInvalidSaveForCriticalCare();
      expect((component as any).processInvalidSave).toHaveBeenCalledWith(CriticalCareTabs, true, null, true);
    });

    // Comments is not required, but it lives in the sidebar sheet, not a tab — if maxLength (or another
    // validator) does make it invalid, the offending field would otherwise be off-screen with no way to
    // discover it.
    it('should force the comment sheet open when Comments is invalid', () => {
      component.theForm.get('Comments').setValue('x'.repeat(32501));
      (component as any).processInvalidSaveForCriticalCare();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should leave the comment sheet closed when Comments is valid', () => {
      component.theForm.get('Comments').setValue('a comment');
      (component as any).processInvalidSaveForCriticalCare();
      expect(mockSidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalledWith(true);
    });
  });

  // ===========================================================================
  // User Fields helpers
  // ===========================================================================
  describe('loadUFOnSelect', () => {
    it('should flag the tab as rendered when a real selection event arrives', () => {
      component.loadUFOnSelect({ any: 'event' });
      expect(component.renderedUF).toBeTrue();
    });

    it('should leave the flag alone for a falsy event', () => {
      component.loadUFOnSelect(undefined);
      expect(component.renderedUF).toBeFalse();
    });

    it('should leave the flag alone when called with no argument', () => {
      component.loadUFOnSelect();
      expect(component.renderedUF).toBeFalse();
    });
  });

  describe('currentUserFieldsData', () => {
    // Reading the child's data on an UNRENDERED tab reports every mandatory field as satisfied — the
    // exact bug the gate exists to close.
    it('should read the RAW payload when the tab has not been rendered', () => {
      component.extScreenData = { Data: [{ FieldID: 1 }] } as any;
      component.renderedUF = false;
      (component as any).child = { userFieldsData: () => ({ Data: [] }) };
      expect((component as any).currentUserFieldsData()).toBe(component.extScreenData);
    });

    it('should read the child data once the tab has been rendered', () => {
      const live = { Data: [{ FieldID: 2 }] } as any;
      component.renderedUF = true;
      (component as any).child = { userFieldsData: () => live };
      expect((component as any).currentUserFieldsData()).toBe(live);
    });

    it('should read the RAW payload when there is no child, even if rendered', () => {
      component.extScreenData = { Data: [] } as any;
      component.renderedUF = true;
      (component as any).child = null;
      expect((component as any).currentUserFieldsData()).toBe(component.extScreenData);
    });
  });

  describe('updateMandatoryFlags', () => {
    it('should return early when there is no ext-screen data', () => {
      component.extScreenData = null;
      component.hasMandatoryUserFields = undefined;
      (component as any).updateMandatoryFlags();
      expect(component.hasMandatoryUserFields).toBeUndefined();
    });

    it('should set the rule-driven mandatory flag from the checker', () => {
      component.extScreenData = { Data: [] } as any;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(true);
      (component as any).updateMandatoryFlags();
      expect(component.hasMandatoryUserFields).toBeTrue();
    });

    // The reset half: once nothing is outstanding the UF tab stops rendering as invalid.
    it('should clear isInvalidUF once nothing is outstanding', () => {
      component.extScreenData = { Data: [] } as any;
      component.isInvalidUF = true;
      component.hasMandatory = false;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(false);
      (component as any).updateMandatoryFlags();
      expect(component.isInvalidUF).toBeFalse();
    });

    it('should leave isInvalidUF set while a definition-driven mandatory field is outstanding', () => {
      component.extScreenData = { Data: [] } as any;
      component.isInvalidUF = true;
      component.hasMandatory = true;
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(false);
      (component as any).updateMandatoryFlags();
      expect(component.isInvalidUF).toBeTrue();
    });
  });

  describe('hasVisibleMandatoryUserFields', () => {
    it('should return false when there is no ext-screen data', () => {
      component.extScreenData = null;
      expect((component as any).hasVisibleMandatoryUserFields()).toBeFalse();
    });

    it('should delegate to the checker when ext-screen data is present', () => {
      component.extScreenData = { Data: [] } as any;
      const spy = spyOn(MandatoryFieldChecker, 'hasVisibleMandatoryFields').and.returnValue(true);
      expect((component as any).hasVisibleMandatoryUserFields()).toBeTrue();
      expect(spy).toHaveBeenCalled();
    });
  });

  describe('hasMandatoryField', () => {
    it('should return false for a non-array input', () => {
      expect((component as any).hasMandatoryField(null)).toBeFalse();
      expect((component as any).hasMandatoryField(undefined)).toBeFalse();
      expect((component as any).hasMandatoryField('nope' as any)).toBeFalse();
    });

    it('should return false for an empty field list', () => {
      expect((component as any).hasMandatoryField([])).toBeFalse();
    });

    it('should return false when no field is mandatory', () => {
      expect((component as any).hasMandatoryField([{ FieldID: 1, Mandatory: false }] as any)).toBeFalse();
    });

    // No data row at all for a mandatory field ⇒ outstanding.
    it('should report a mandatory field with no data row as outstanding', () => {
      component.extScreenData = { Data: [] } as any;
      expect((component as any).hasMandatoryField([{ FieldID: 1, Mandatory: true }] as any)).toBeTrue();
    });

    it('should report a mandatory field with an empty value as outstanding', () => {
      component.extScreenData = { Data: [{ FieldID: 1, DisplayValue: '' }] } as any;
      expect((component as any).hasMandatoryField([{ FieldID: 1, Mandatory: true }] as any)).toBeTrue();
    });

    it('should accept a mandatory field that carries a value', () => {
      component.extScreenData = { Data: [{ FieldID: 1, DisplayValue: 'filled' }] } as any;
      expect((component as any).hasMandatoryField([{ FieldID: 1, Mandatory: true }] as any)).toBeFalse();
    });

    it('should fall back to LogicalValue when DisplayValue is absent', () => {
      component.extScreenData = { Data: [{ FieldID: 1, LogicalValue: 'filled' }] } as any;
      expect((component as any).hasMandatoryField([{ FieldID: 1, Mandatory: true }] as any)).toBeFalse();
    });

    // A mandatory GRID: values are stored against the CHILD field ids, not the grid's own.
    it('should report a mandatory grid with no child fields as outstanding', () => {
      component.extScreenData = { Data: [] } as any;
      const fields = [{ FieldID: 10, Mandatory: true, Type: BaseFieldTypes.Grid, Fields: [] }] as any;
      expect((component as any).hasMandatoryField(fields)).toBeTrue();
    });

    it('should report a mandatory grid with no data rows as outstanding', () => {
      component.extScreenData = { Data: [] } as any;
      const fields = [
        { FieldID: 10, Mandatory: true, Type: BaseFieldTypes.Grid, Fields: [{ FieldID: 11 }] },
      ] as any;
      expect((component as any).hasMandatoryField(fields)).toBeTrue();
    });

    it('should report a mandatory grid whose rows are all empty as outstanding', () => {
      component.extScreenData = { Data: [{ FieldID: 11, DisplayValue: '' }] } as any;
      const fields = [
        { FieldID: 10, Mandatory: true, Type: BaseFieldTypes.Grid, Fields: [{ FieldID: 11 }] },
      ] as any;
      expect((component as any).hasMandatoryField(fields)).toBeTrue();
    });

    it('should accept a mandatory grid with at least one populated row', () => {
      component.extScreenData = { Data: [{ FieldID: 11, DisplayValue: 'filled' }] } as any;
      const fields = [
        {
          FieldID: 10,
          Mandatory: true,
          Type: BaseFieldTypes.Grid,
          Fields: [{ FieldID: 11, Mandatory: false }],
        },
      ] as any;
      expect((component as any).hasMandatoryField(fields)).toBeFalse();
    });

    // A NON-mandatory container can still hold mandatory children.
    it('should recurse into a non-mandatory container that holds a mandatory child', () => {
      component.extScreenData = { Data: [] } as any;
      const fields = [{ FieldID: 20, Mandatory: false, Fields: [{ FieldID: 21, Mandatory: true }] }] as any;
      expect((component as any).hasMandatoryField(fields)).toBeTrue();
    });

    it('should return false for a non-mandatory container with no mandatory descendants', () => {
      component.extScreenData = { Data: [] } as any;
      const fields = [{ FieldID: 20, Mandatory: false, Fields: [{ FieldID: 21, Mandatory: false }] }] as any;
      expect((component as any).hasMandatoryField(fields)).toBeFalse();
    });

    it('should tolerate a null entry in the field list', () => {
      expect(() => (component as any).hasMandatoryField([null] as any)).not.toThrow();
    });
  });

  describe('hasExtScreenValue', () => {
    // The three empty states.
    it('should treat an empty string as unfilled', () => {
      expect((component as any).hasExtScreenValue('')).toBeFalse();
    });

    it('should treat "0" as unfilled', () => {
      expect((component as any).hasExtScreenValue('0')).toBeFalse();
    });

    it('should treat null and undefined as unfilled', () => {
      expect((component as any).hasExtScreenValue(null)).toBeFalse();
      expect((component as any).hasExtScreenValue(undefined)).toBeFalse();
    });

    it('should treat a dictionary term with OID 0 as unfilled', () => {
      expect((component as any).hasExtScreenValue({ OID: 0, Code: '', Name: '' })).toBeFalse();
    });

    it('should treat a dictionary term with a real OID as filled', () => {
      expect((component as any).hasExtScreenValue({ OID: 7, Code: 'A', Name: 'A' })).toBeTrue();
    });

    it('should treat a non-empty string as filled', () => {
      expect((component as any).hasExtScreenValue('text')).toBeTrue();
    });

    it('should treat a non-zero number as filled', () => {
      expect((component as any).hasExtScreenValue(5)).toBeTrue();
    });
  });

  // ===========================================================================
  // Active-tab tracking (AB#1738914)
  // ===========================================================================
  describe('onTabSelect', () => {
    /** The tabset as ngx-bootstrap presents it mid-emission: `selectTab` fires BEFORE the siblings are
     * deactivated, so the PREVIOUSLY active tab (General) still reports active === true. */
    const tabsMidEmission = () => [
      { heading: 'General', active: true },
      { heading: 'Consultants / Admit Reasons', active: false },
      { heading: 'Support Systems / Monitors', active: false },
      { heading: 'User Fields', active: false },
    ];

    it('should take the index from the emitted tab, not from the still-active previous tab', () => {
      const tabs = tabsMidEmission();
      component.formTabs = { tabs } as any;
      component.onTabSelect(tabs[CriticalCareTabs.Support]);
      expect(component.activeTabIndex).toBe(CriticalCareTabs.Support);
      expect(component.activeTabHeading).toBe('Support Systems / Monitors');
    });

    it('should keep the previous index when the emitted tab is not in the tabset', () => {
      component.formTabs = { tabs: tabsMidEmission() } as any;
      component.activeTabIndex = 2;
      component.onTabSelect({ heading: 'Detached' });
      expect(component.activeTabIndex).toBe(2);
    });

    it('should not throw when formTabs is undefined', () => {
      component.formTabs = undefined;
      expect(() => component.onTabSelect({ heading: 'General' })).not.toThrow();
    });
  });

  describe('navigateToUserFieldsTab', () => {
    it('should flag the User Fields tab as invalid', () => {
      (component as any).navigateToUserFieldsTab();
      expect((component as any).addInvalidTab).toHaveBeenCalledWith('UserFields', 'UserFields');
    });

    // Selecting the tab is what makes the child RENDER, so the user lands on the fields to fill.
    it('should select the tab and mark it rendered when the tab exists', () => {
      component.formTabs = { tabs: new Array(CriticalCareTabs.UserFields + 1) };
      (component as any).navigateToUserFieldsTab();
      expect((component as any).selectTab).toHaveBeenCalledWith(CriticalCareTabs.UserFields);
      expect(component.renderedUF).toBeTrue();
    });

    it('should not select a tab that does not exist (no User Fields tab configured)', () => {
      component.formTabs = { tabs: [] };
      (component as any).navigateToUserFieldsTab();
      expect((component as any).selectTab).not.toHaveBeenCalled();
      expect(component.renderedUF).toBeFalse();
    });

    it('should not throw when formTabs is undefined', () => {
      component.formTabs = undefined;
      expect(() => (component as any).navigateToUserFieldsTab()).not.toThrow();
      expect((component as any).selectTab).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // Grid row selection + collapse blocks (CF-021)
  // ===========================================================================
  describe('grid row selection', () => {
    beforeEach(() => {
      (component as any).growGridArrays(mockCriticalCare().Supports, mockCriticalCare().Monitors);
    });

    it('should store the selected Supports index', () => {
      component.onSupportRowSelected(3);
      expect(component.selectedSupportIndex).toBe(3);
    });

    it('should keep a genuine Supports index of 0', () => {
      component.onSupportRowSelected(0);
      expect(component.selectedSupportIndex).toBe(0);
    });

    it('should fall back to 0 for a null Supports index', () => {
      component.onSupportRowSelected(null);
      expect(component.selectedSupportIndex).toBe(0);
    });

    it('should store the selected Monitors index', () => {
      component.onMonitorRowSelected(2);
      expect(component.selectedMonitorIndex).toBe(2);
    });

    it('should fall back to 0 for a null Monitors index', () => {
      component.onMonitorRowSelected(null);
      expect(component.selectedMonitorIndex).toBe(0);
    });

    // AB#1738914 — the child reports its genuine expand/collapse here so the parent can persist it.
    it('should record the expanded row reported by each grid', () => {
      component.onSupportsExpandedRowChanged({ ID: 1, Status: true });
      component.onMonitorsExpandedRowChanged({ ID: 2, Status: true });
      expect(component.supportsExpandedRow).toEqual({ ID: 1, Status: true } as any);
      expect(component.monitorsExpandedRow).toEqual({ ID: 2, Status: true } as any);
    });

    it('should fall back to collapsed row 0 when the reported expansion is missing', () => {
      component.supportsExpandedRow = { ID: 4, Status: true };
      component.onSupportsExpandedRowChanged(undefined);
      expect(component.supportsExpandedRow).toEqual({ ID: 0, Status: false } as any);
    });

    // CF-017 — the two indices are separate fields precisely so the grids never share state.
    it('should keep the two selections independent (CF-017)', () => {
      component.onSupportRowSelected(1);
      expect(component.selectedMonitorIndex).toBe(0);
      component.onMonitorRowSelected(2);
      expect(component.selectedSupportIndex).toBe(1);
    });

    it('should return the currently selected Supports row', () => {
      expect(component.getCurrentSupportForm).toBe(component.supports.at(0));
    });

    it('should return the currently selected Monitors row', () => {
      expect(component.getCurrentMonitorForm).toBe(component.monitors.at(0));
    });

    it('should return undefined for an out-of-range Supports selection', () => {
      component.selectedSupportIndex = 9;
      expect(component.getCurrentSupportForm).toBeUndefined();
    });

    it('should return undefined for an out-of-range Monitors selection', () => {
      component.selectedMonitorIndex = 9;
      expect(component.getCurrentMonitorForm).toBeUndefined();
    });
  });

  describe('showUnresolvedRowErrors (via the collapse-attempt handlers)', () => {
    it('should announce and force-surface the errors for an invalid Supports row', () => {
      component.supports.push((component as any).fb.group({ isNew: [true], Support: ['', Validators.required] }));
      component.selectedSupportIndex = 0;
      component.onSupportsCollapseAttempted();
      const args = ((component as any).openMessage as jasmine.Spy).calls.mostRecent().args;
      expect(args[0]).toBe('Unresolved errors');
      expect(args[1]).toContain('invalid data in one or more fields');
    });

    // processInvalidSave is what force-surfaces the messages: Utilities.hasError hides a LONE required
    // error until submittedInvalid is set. It is used INSTEAD of setErrors({ required: true }), which
    // would mask a dateSyntax failure as "Required".
    it('should force-surface the row messages through processInvalidSave, scoped to the row', () => {
      component.supports.push((component as any).fb.group({ isNew: [true], Support: ['', Validators.required] }));
      component.selectedSupportIndex = 0;
      const row = component.getCurrentSupportForm;
      component.onSupportsCollapseAttempted();
      expect((component as any).processInvalidSave).toHaveBeenCalledWith(CriticalCareTabs, false, row, true);
    });

    it('should announce for an invalid Monitors row', () => {
      component.monitors.push((component as any).fb.group({ isNew: [true], Monitor: ['', Validators.required] }));
      component.selectedMonitorIndex = 0;
      component.onMonitorsCollapseAttempted();
      expect((component as any).openMessage).toHaveBeenCalled();
    });

    // The false arm — a VALID row must not raise the modal (that is the spurious-modal bug).
    it('should stay silent for a valid Supports row', () => {
      (component as any).growGridArrays(mockCriticalCare().Supports, null);
      component.selectedSupportIndex = 0;
      component.onSupportsCollapseAttempted();
      expect((component as any).openMessage).not.toHaveBeenCalled();
    });

    it('should stay silent for a valid Monitors row', () => {
      (component as any).growGridArrays(null, mockCriticalCare().Monitors);
      component.selectedMonitorIndex = 0;
      component.onMonitorsCollapseAttempted();
      expect((component as any).openMessage).not.toHaveBeenCalled();
    });

    it('should stay silent when there is no row at the selected index', () => {
      component.selectedSupportIndex = 9;
      component.onSupportsCollapseAttempted();
      expect((component as any).openMessage).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // Chrome — comment sidebar, document sidebar, close, help
  // ===========================================================================
  describe('toggleCommentSidebar', () => {
    it('should open the comment sheet and close the document sidebar', () => {
      component.commentSidebarEnabled = false;
      component.toggleCommentSidebar();
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    // A toggle, not a one-way open.
    it('should close the comment sheet when it is already open', () => {
      component.commentSidebarEnabled = true;
      component.toggleCommentSidebar();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });

    // The invalid-documentList guard: an unsaved invalid document row must not be abandoned.
    it('should refuse to toggle while the documentList is invalid', () => {
      component.theForm.addControl(
        'documentList',
        (component as any).fb.array([(component as any).fb.group({ x: ['', Validators.required] })])
      );
      component.toggleCommentSidebar();
      expect(mockSidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should toggle when the documentList is present and valid', () => {
      component.theForm.addControl('documentList', (component as any).fb.array([]));
      component.toggleCommentSidebar();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalled();
    });
  });

  describe('openCommentSidebar', () => {
    it('should force the sheet open regardless of the current state', () => {
      component.commentSidebarEnabled = true;
      (component as any).openCommentSidebar();
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });
  });

  describe('toggleDocumentSidebar', () => {
    // The two panels share the rail slot, so they are mutually exclusive.
    it('should close the comment sheet when opening the document sidebar', () => {
      (component as any).sidebarEnabled = false;
      component.toggleDocumentSidebar();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should not close the comment sheet when the document sidebar is already open', () => {
      (component as any).sidebarEnabled = true;
      component.toggleDocumentSidebar();
      expect(mockSidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalledWith(false);
    });
  });

  describe('closeForm', () => {
    it('should leave the page, releasing the lock', () => {
      component.closeForm();
      expect((component as any).leavePage).toHaveBeenCalledWith(
        (component as any).theData,
        (component as any).accessLog
      );
    });
  });

  // Help is declarative on cm-form-header (helpDocumentKey="CriticalCare_CC") and the header calls
  // HelpService itself, so there is no loadHelpDocument() on this component to test.

  describe('onFooterCancel', () => {
    // cm-form-footer emits ONE `cancelled` for both Cancel (edit) and Close (inquiry) — the two paths
    // are not interchangeable, so the branch is asserted here.
    it('should run the cancel/discard flow in edit mode', () => {
      const cancelSpy = spyOn(component, 'cancelForm');
      const closeSpy = spyOn(component, 'closeForm');
      component.isInquiryMode = false;
      component.onFooterCancel();
      expect(cancelSpy).toHaveBeenCalledWith(component.theForm, (component as any).theData, (component as any).accessLog);
      expect(closeSpy).not.toHaveBeenCalled();
    });

    it('should close straight out in inquiry mode', () => {
      const cancelSpy = spyOn(component, 'cancelForm');
      const closeSpy = spyOn(component, 'closeForm');
      component.isInquiryMode = true;
      component.onFooterCancel();
      expect(closeSpy).toHaveBeenCalled();
      expect(cancelSpy).not.toHaveBeenCalled();
    });
  });

  describe('validateForm', () => {
    // CF-009 — the selection arrives here, then the save runs.
    it('should arm the document selection and save', () => {
      const saveSpy = spyOn(component, 'saveForm');
      component.validateForm('singleDocument');
      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(saveSpy).toHaveBeenCalled();
    });
  });

  describe('countOfList', () => {
    it('should set documentLength from the service', () => {
      component.valueData = { PatientOID: 200 } as any;
      component.countOfList();
      expect((component as any).documentLength).toBe(3);
    });

    // The OnPush nudge — the base version sets documentLength inside a subscribe with no CD, so the
    // tools-bar button keeps reading "Document list (0)".
    it('should reset the count signal so the tools-bar button repaints', () => {
      component.valueData = { PatientOID: 200 } as any;
      mockCoreService.countOfDocument.set(true);
      component.countOfList();
      expect(mockCoreService.countOfDocument()).toBeFalse();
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

  // ===========================================================================
  // registerForSidebarComments — the ONLY editor for the Comments field (D-3)
  // ===========================================================================
  describe('registerForSidebarComments', () => {
    it('should not publish comment details while the sheet is closed', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(false));
      component.registerForSidebarComments();
      expect(mockSidebarCommentService.setCommentDetails).not.toHaveBeenCalled();
    });

    it('should publish the comment details when the sheet opens', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.theForm.get('Comments').setValue('existing text');
      component.registerForSidebarComments();
      expect(mockSidebarCommentService.setCommentDetails).toHaveBeenCalled();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.commentsData).toBe('existing text');
      expect(details.id).toBe('sidebarComment');
      expect(details.label).toBe('Comments');
    });

    // D-4: legacy sets TemplateType = None, so there is NO template picker even though the design draws one.
    it('should suppress the comment-template picker (D-4)', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.showTemplateSelection).toBeFalse();
    });

    // CF-006's display half — both flags must be passed through to the sheet.
    it('should pass the secure and override flags through to the sheet (CF-006)', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.secureComments = true;
      (component as any).secureOverride = true;
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.isSecure).toBeTrue();
      expect(details.overrideSecure).toBeTrue();
    });

    // CF-001 — the required flag is DERIVED from the control so it cannot drift from the validator.
    // Comments carries no required validator by default (reverted by the "comment issue fix" commit).
    it('should derive isMandatory false from the control validator by default (CF-001)', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.isMandatory).toBeFalse();
    });

    it('should report isMandatory true if the required validator is ever added back', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.theForm.get('Comments').addValidators(Validators.required);
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.isMandatory).toBeTrue();
    });

    // hasOldComments must reflect ONLY the persisted-comment flag, never the live/unsaved form
    // value — ORing in the live value latches the sidebar's "don't overwrite an old comment" guard
    // shut forever once any invalid text (e.g. '~') is typed, permanently blocking Save.
    it('should report old comments from the record flag', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.hasOldComments = true;
      component.theForm.get('Comments').setValue('');
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.hasOldComments).toBeTrue();
    });

    it('should NOT report old comments from live/unsaved text when the record flag is false', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.hasOldComments = false;
      component.theForm.get('Comments').setValue('typed text');
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.hasOldComments).toBeFalse();
    });

    it('should report no old comments when neither the flag nor the text is present', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.hasOldComments = false;
      component.theForm.get('Comments').setValue('');
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.hasOldComments).toBeFalse();
    });

    // Regression: reopening the sheet on a failed save (processInvalidSaveForCriticalCare ->
    // openCommentSidebar) re-emits the sidebar status, which re-runs this same pipe. It must not
    // re-latch hasOldComments from the invalid value still sitting in theForm.get('Comments') —
    // otherwise the sidebar's guard permanently blocks the correction. Calling
    // registerForSidebarComments() again simulates that re-emission.
    it('should keep hasOldComments false across a forced reopen while the field still holds invalid unsaved text', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.hasOldComments = false;
      component.theForm.get('Comments').setValue('~');
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.hasOldComments).toBeFalse();
    });

    // updatedEpisodeOID ?? episodeOID — prefer the server-allocated OID once saved.
    it('should prefer the server-allocated episode OID once one exists', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.updatedEpisodeOID = 777;
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.episodeOID).toBe('777');
    });

    it('should fall back to the route episode OID before the first save', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.updatedEpisodeOID = null;
      component.registerForSidebarComments();
      const details = mockSidebarCommentService.setCommentDetails.calls.mostRecent().args[0] as any;
      expect(details.episodeOID).toBe('500');
    });

    // Without the getCommentDetails subscription the typed text never reaches the form.
    it('should patch typed comment text back into the form and mark it dirty', () => {
      mockSidebarCommentService.getCommentDetails.and.returnValue(of('typed in the sheet'));
      component.registerForSidebarComments();
      expect(component.theForm.get('Comments').value).toBe('typed in the sheet');
      expect(component.theForm.get('Comments').dirty).toBeTrue();
    });

    // The filter: only STRING emissions are comment text; a CommentsObj is the sheet's own config echo.
    it('should ignore a non-string emission from the comment stream', () => {
      component.theForm.get('Comments').setValue('untouched');
      mockSidebarCommentService.getCommentDetails.and.returnValue(of({ any: 'object' } as any));
      component.registerForSidebarComments();
      expect(component.theForm.get('Comments').value).toBe('untouched');
    });
  });

  // ===========================================================================
  // registerForSidebarDocument
  // ===========================================================================
  describe('registerForSidebarDocument', () => {
    it('should not publish document details while the sidebar is closed', () => {
      mockSidebarCommentService.getDocumentSidebarStatus.and.returnValue(of(false));
      component.registerForSidebarDocument();
      expect(mockSidebarCommentService.setDocumentDetails).not.toHaveBeenCalled();
      expect((component as any).sidebarEnabled).toBeFalse();
    });

    it('should publish the document details when the sidebar opens', () => {
      mockSidebarCommentService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.functionCodeDocumentList = 'CE' as any;
      component.registerForSidebarDocument();
      const details = mockSidebarCommentService.setDocumentDetails.calls.mostRecent().args[0] as any;
      // sidebar.component filters on this exact id — a wrong one is a silently empty panel.
      expect(details.id).toBe('sidebarDocument');
      expect(details.patientOID).toBe(200);
      expect(details.encounterOID).toBe(100);
      expect(details.functionCode).toBe('CE');
    });

    // The base version omits episodeOID; it feeds the sidebar's storage key.
    it('should include the episode OID, preferring the server-allocated one', () => {
      mockSidebarCommentService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.updatedEpisodeOID = 777;
      component.registerForSidebarDocument();
      const details = mockSidebarCommentService.setDocumentDetails.calls.mostRecent().args[0] as any;
      expect(details.episodeOID).toBe(777);
    });

    it('should fall back to the route episode OID before the first save', () => {
      mockSidebarCommentService.getDocumentSidebarStatus.and.returnValue(of(true));
      component.updatedEpisodeOID = null;
      component.registerForSidebarDocument();
      const details = mockSidebarCommentService.setDocumentDetails.calls.mostRecent().args[0] as any;
      expect(details.episodeOID).toBe(500);
    });
  });

  // ===========================================================================
  // initDocumentList — CF-010
  // ===========================================================================
  describe('initDocumentList', () => {
    it('should use the function code as-is for an entry code', () => {
      component.functionCode = 'CE' as any;
      (component as any).initDocumentList();
      expect(component.functionCodeDocumentList).toBe('CE');
    });

    // An `…I` inquiry code must map back to its edit code or the count comes back 0.
    it('should map an inquiry code back to its edit code', () => {
      component.functionCode = 'CI' as any;
      (component as any).initDocumentList();
      expect((mockAuthService as any).cmFunctions.getEditFromView).toHaveBeenCalledWith('CI');
      expect(component.functionCodeDocumentList).toBe('CE');
    });

    it('should build the document-list query from the resolved OIDs', () => {
      (component as any).initDocumentList();
      expect(component.valueData.PatientOID).toBe(200);
      expect(component.valueData.EncounterOID).toBe(100);
      expect(component.valueData.FocusOID).toBeNull();
    });

    // Without this control the sidebar binding is null and every push is a silent no-op.
    it('should add the documentList FormArray the sidebar binds to', () => {
      expect(component.theForm.get('documentList')).toBeNull();
      (component as any).initDocumentList();
      expect(component.theForm.get('documentList')).toBeTruthy();
    });

    it('should not re-add an existing documentList control', () => {
      (component as any).initDocumentList();
      const first = component.theForm.get('documentList');
      (component as any).initDocumentList();
      expect(component.theForm.get('documentList')).toBe(first);
    });

    it('should build the per-episode storage key', () => {
      (component as any).initDocumentList();
      expect((component as any).storageKey).toBe('docList_200_100_500');
    });
  });

  // ===========================================================================
  // Pill storage round-trip
  // ===========================================================================
  describe('getDataToStore', () => {
    beforeEach(() => {
      (component as any).growGridArrays(mockCriticalCare().Supports, mockCriticalCare().Monitors);
    });

    it('should store the record, patient and identifiers', () => {
      const stored = component.getDataToStore();
      expect(stored.theData).toBe((component as any).theData);
      expect(stored.encounterOID).toBe(100);
      expect(stored.patientOID).toBe(200);
      expect(stored.functionCode).toBe('CE' as any);
    });

    it('should store both selected row indices', () => {
      component.selectedSupportIndex = 2;
      component.selectedMonitorIndex = 3;
      const stored = component.getDataToStore();
      expect(stored.expandedSupportRowIndex).toBe(2);
      expect(stored.expandedMonitorRowIndex).toBe(3);
    });

    // AB#1738914: the SELECTED index alone is not enough — a row can be selected but collapsed, so the
    // expand/collapse state is its own persisted field or the rebuilt grid always comes back closed.
    it('should store both grids expanded-row state (AB#1738914)', () => {
      component.supportsExpandedRow = { ID: 1, Status: true };
      component.monitorsExpandedRow = { ID: 2, Status: true };
      const stored = component.getDataToStore();
      expect(stored.supportsExpandedRow).toEqual({ ID: 1, Status: true });
      expect(stored.monitorsExpandedRow).toEqual({ ID: 2, Status: true });
    });

    // growGridArrays() rebuilds every row PRISTINE and UNTOUCHED on the restore path, and `touched` is
    // what lets a row's lone `required` error render red (hasError on support-monitors-tab). Without
    // these flags the red state a failed Save had put on screen vanished on every pill revisit.
    it('should store the per-row touched state of both grids, index-aligned with the rows', () => {
      (component as any).growGridArrays(
        [...mockCriticalCare().Supports, ...mockCriticalCare().Supports],
        mockCriticalCare().Monitors,
      );
      component.supports.at(0).markAllAsTouched();
      component.monitors.at(0).markAllAsTouched();
      const stored = component.getDataToStore();
      expect(stored.supportsRowTouched).toEqual([true, false]);
      expect(stored.monitorsRowTouched).toEqual([true]);
    });

    it('should store every row as untouched when nothing has been touched', () => {
      const stored = component.getDataToStore();
      expect(stored.supportsRowTouched).toEqual([false]);
      expect(stored.monitorsRowTouched).toEqual([false]);
    });

    it('should store empty touched arrays when both grids are empty', () => {
      (component as any).growGridArrays([], []);
      const stored = component.getDataToStore();
      expect(stored.supportsRowTouched).toEqual([]);
      expect(stored.monitorsRowTouched).toEqual([]);
    });

    // The ngx-bootstrap tabset is destroyed with the component and has no [active] binding of its own.
    it('should store the active tab index (AB#1738914)', () => {
      component.activeTabIndex = 2;
      expect(component.getDataToStore().activeTabIndex).toBe(2);
    });

    // CF-006's restore half: both flags default to FALSE on the base class and are NOT re-fetched, so a
    // reopened pill would silently show privileged comment text.
    it('should store both secure-comment flags (CF-006)', () => {
      component.secureComments = true;
      (component as any).secureOverride = true;
      const stored = component.getDataToStore();
      expect(stored.secureComments).toBeTrue();
      expect(stored.secureOverride).toBeTrue();
    });

    it('should store the extended-screen data', () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      expect(component.getDataToStore().extScreenData).toBe(component.extScreenData);
    });

    // user-fields-pattern.md items 6-7: without this the mandatory-UF gate re-arms on every restore.
    it('should store the User Fields visited flag and mandatory state', () => {
      component.renderedUF = true;
      component.isInvalidUF = true;
      component.hasMandatoryUserFields = true;
      const stored = component.getDataToStore();
      expect(stored.userfieldsClicked).toBeTrue();
      expect(stored.isInvalidUf).toBeTrue();
      expect(stored.hasMandatoryUserFieldsRules).toBeTrue();
    });

    it('should store the comment-sheet open state', () => {
      (component as any).lastCommentSidebarState = true;
      expect(component.getDataToStore().lastCommentSidebarState).toBeTrue();
    });

    // hasOldComments must be captured as its own flag, not re-derived later from theData.Comments —
    // updateModelFromForm() (called just above in getDataToStore) overwrites theData.Comments with
    // whatever is currently in the form, which can be unsaved/invalid text, not a persisted comment.
    it('should store the hasOldComments flag as tracked, independent of the live form value', () => {
      component.hasOldComments = false;
      component.theForm.get('Comments').setValue('~');
      expect(component.getDataToStore().hasOldComments).toBeFalse();
    });

    // A restore that does not carry the resolved episode reopens a DIFFERENT record.
    it('should store the server-allocated episode OID once one exists', () => {
      component.updatedEpisodeOID = 777;
      const stored = component.getDataToStore();
      expect(stored.episodeOID).toBe(777);
      expect(stored.updatedEpisodeOID).toBe(777);
    });

    it('should store the route episode OID before the first save', () => {
      component.updatedEpisodeOID = null;
      expect(component.getDataToStore().episodeOID).toBe(500);
    });

    it('should serialise the form into theData before storing', () => {
      component.theForm.get('Room').setValue('99Z');
      const stored = component.getDataToStore();
      expect((stored.theData as any).Room).toBe('99Z');
    });

    it('should refresh extScreenData from the child when one is present', () => {
      const ufData = { RootField: { Fields: [] } } as any;
      (component as any).child = { userFieldsData: () => ufData };
      expect(component.getDataToStore().extScreenData).toBe(ufData);
    });
  });

  // Bug fix: the Document List panel must round-trip through the pill the same way the comment
  // sidebar already does — persisted on teardown, restored and reopened on revisit (parity with
  // Blood Bank). isInvalidDocSidebar is derived from the doc-list session cache (`invalidPage`), and
  // the open state from the teardown snapshot (lastDocumentStatus).
  describe('getDataToStore document sidebar persistence', () => {
    it('should persist isInvalidDocSidebar=true when the doc-list session cache has an invalidPage', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({ invalidPage: 2 }));
      const stored = component.getDataToStore();
      expect(stored.isInvalidDocSidebar).toBeTrue();
    });

    it('should persist isInvalidDocSidebar=false when the doc-list session cache has no invalidPage', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({}));
      const stored = component.getDataToStore();
      expect(stored.isInvalidDocSidebar).toBeFalse();
    });

    it('should persist the document sidebar open state captured at teardown', () => {
      component.sidebarEnabled = true;
      component.ngOnDestroy(); // snapshots lastDocumentStatus before force-closing
      const stored = component.getDataToStore();
      expect(stored.documentSidebarState).toBeTrue();
    });

    it('should persist a closed document sidebar state as false', () => {
      component.sidebarEnabled = false;
      component.ngOnDestroy();
      const stored = component.getDataToStore();
      expect(stored.documentSidebarState).toBeFalse();
    });
  });

  describe('assignDataFromStorage', () => {
    /** A stored pill payload covering every restored field. */
    const storedPayload = () =>
      ({
        theData: mockCriticalCare(),
        patient: mockPatient,
        extScreenData: { RootField: { Fields: [] }, Data: [] },
        updatedEpisodeOID: 777,
        expandedSupportRowIndex: 2,
        expandedMonitorRowIndex: 3,
        supportsExpandedRow: { ID: 2, Status: true },
        monitorsExpandedRow: { ID: 3, Status: true },
        activeTabIndex: 2,
        secureOverride: true,
        secureComments: true,
        lastCommentSidebarState: true,
        isInvalidUf: true,
        hasMandatoryUserFieldsRules: true,
        userfieldsClicked: true,
      }) as any;

    it('should restore the record, patient and extended-screen data', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect((component as any).theData.OID).toBe(500);
      expect((component as any).patient).toEqual(mockPatient as any);
      expect(component.extScreenData.RootField).toBeTruthy();
    });

    it('should restore both selected row indices', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(component.selectedSupportIndex).toBe(2);
      expect(component.selectedMonitorIndex).toBe(3);
    });

    // ?? 0 fallbacks — index 0 is falsy but valid, and a missing index must not become undefined.
    it('should default both row indices to 0 when absent from storage', () => {
      const stored = storedPayload();
      delete stored.expandedSupportRowIndex;
      delete stored.expandedMonitorRowIndex;
      (component as any).assignDataFromStorage(stored);
      expect(component.selectedSupportIndex).toBe(0);
      expect(component.selectedMonitorIndex).toBe(0);
    });

    // AB#1738914 — the whole point of the fix: the expansion the user left behind must come back.
    it('should restore both grids expanded-row state (AB#1738914)', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(component.supportsExpandedRow).toEqual({ ID: 2, Status: true } as any);
      expect(component.monitorsExpandedRow).toEqual({ ID: 3, Status: true } as any);
    });

    // Collapsed is the safe default: Status true on a payload that never carried it would auto-expand a
    // row on a plain restore (CF-021).
    it('should default both expanded rows to collapsed when absent from storage', () => {
      const stored = storedPayload();
      delete stored.supportsExpandedRow;
      delete stored.monitorsExpandedRow;
      (component as any).assignDataFromStorage(stored);
      expect(component.supportsExpandedRow).toEqual({ ID: 0, Status: false } as any);
      expect(component.monitorsExpandedRow).toEqual({ ID: 0, Status: false } as any);
    });

    it('should restore the active tab index, defaulting to the General tab', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(component.activeTabIndex).toBe(2);

      const stored = storedPayload();
      delete stored.activeTabIndex;
      (component as any).assignDataFromStorage(stored);
      expect(component.activeTabIndex).toBe(0);
    });

    // AB#1738914, invalid-row half. `isExpandInError` opens an invalid row through a shared-grid path
    // that reports nothing back, so there is never anything to persist — the expansion is re-DERIVED
    // from form validity instead, mirroring Microbiology's organisms tab (organisms-tab.component.ts
    // populateOrganisms). Doing it here is what let the shared cm-app-grid stay untouched.
    it('should re-derive the expanded row from the first invalid Supports row', () => {
      const stored = storedPayload();
      // A blank Support System (required) makes the loaded row invalid, exactly as the ADO repro does.
      stored.theData = { ...mockCriticalCare(), Supports: [{ ...mockCriticalCare().Supports[0], Support: null }] };
      delete stored.supportsExpandedRow;
      (component as any).assignDataFromStorage(stored);
      expect(component.supportsExpandedRow).toEqual({ ID: 0, Status: true } as any);
      expect(component.selectedSupportIndex).toBe(0);
    });

    it('should re-derive the expanded row from the first invalid Monitors row, independently (CF-017)', () => {
      const stored = storedPayload();
      stored.theData = { ...mockCriticalCare(), Monitors: [{ ...mockCriticalCare().Monitors[0], Monitor: null }] };
      (component as any).assignDataFromStorage(stored);
      expect(component.monitorsExpandedRow).toEqual({ ID: 0, Status: true } as any);
      expect(component.selectedMonitorIndex).toBe(0);
      // Supports is untouched by the Monitors derivation — it keeps what the pill restored.
      expect(component.supportsExpandedRow).toEqual({ ID: 2, Status: true } as any);
    });

    // Only overrides when a row IS invalid: an all-valid record must keep the restored expansion rather
    // than being reset or auto-expanded somewhere else.
    it('should leave the restored expansion alone when every row is valid', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(component.supportsExpandedRow).toEqual({ ID: 2, Status: true } as any);
      expect(component.monitorsExpandedRow).toEqual({ ID: 3, Status: true } as any);
    });

    it('should restore both secure-comment flags (CF-006)', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(component.secureComments).toBeTrue();
      expect((component as any).secureOverride).toBeTrue();
    });

    it('should restore the User Fields visited and mandatory state', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(component.renderedUF).toBeTrue();
      expect(component.storedRenderedUf).toBeTrue();
      expect(component.isInvalidUF).toBeTrue();
      expect(component.hasMandatoryUserFields).toBeTrue();
    });

    it('should default the User Fields flags to false when absent from storage', () => {
      const stored = storedPayload();
      delete stored.userfieldsClicked;
      delete stored.isInvalidUf;
      (component as any).assignDataFromStorage(stored);
      expect(component.renderedUF).toBeFalse();
      expect(component.isInvalidUF).toBeFalse();
    });

    it('should set loadedUserFields when the restored ext-screen data has a RootField', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(component.loadedUserFields).toBeTrue();
    });

    it('should leave loadedUserFields false when the restored ext-screen data has no RootField', () => {
      const stored = storedPayload();
      stored.extScreenData = { Data: [] };
      (component as any).assignDataFromStorage(stored);
      expect(component.loadedUserFields).toBeFalse();
    });

    it('should restore the server-allocated episode OID', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(component.updatedEpisodeOID).toBe(777);
    });

    it('should rebuild both grid arrays from the stored rows', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(component.supports.length).toBe(1);
      expect(component.monitors.length).toBe(1);
      expect((component as any).assignFields).toHaveBeenCalledWith(true);
    });

    // The bug this pair fixes: growGridArrays() above rebuilds every row untouched, so the red state a
    // failed Save had already put on screen was silently dropped on every pill revisit. Only the
    // dictionary column appeared to survive (it renders its own required state), which is exactly the
    // "some fields keep their error, the dates don't" symptom that was reported.
    it('should re-apply the stored touched state to the rebuilt rows', () => {
      const stored = storedPayload();
      stored.supportsRowTouched = [true];
      stored.monitorsRowTouched = [true];
      (component as any).assignDataFromStorage(stored);
      expect(component.supports.at(0).touched).toBeTrue();
      expect(component.monitors.at(0).touched).toBeTrue();
    });

    // The behaviour the hasError() override exists to protect: a row added AFTER the failed Save was
    // stored untouched, so it must still come back clean rather than red.
    it('should leave rows stored as untouched untouched after the restore', () => {
      const stored = storedPayload();
      stored.supportsRowTouched = [false];
      stored.monitorsRowTouched = [false];
      (component as any).assignDataFromStorage(stored);
      expect(component.supports.at(0).touched).toBeFalse();
      expect(component.monitors.at(0).touched).toBeFalse();
    });

    it('should apply the flags per row, not to the whole grid', () => {
      const stored = storedPayload();
      stored.theData = { ...mockCriticalCare(), Supports: [...mockCriticalCare().Supports, ...mockCriticalCare().Supports] };
      stored.supportsRowTouched = [false, true];
      (component as any).assignDataFromStorage(stored);
      expect(component.supports.at(0).touched).toBeFalse();
      expect(component.supports.at(1).touched).toBeTrue();
    });

    // Payloads written by an older build carry no flags at all — restore must degrade to "all clean",
    // not throw.
    it('should not throw and should leave rows untouched when the flags are absent from storage', () => {
      const stored = storedPayload();
      delete stored.supportsRowTouched;
      delete stored.monitorsRowTouched;
      expect(() => (component as any).assignDataFromStorage(stored)).not.toThrow();
      expect(component.supports.at(0).touched).toBeFalse();
      expect(component.monitors.at(0).touched).toBeFalse();
    });

    it('should tolerate a flag array longer or shorter than the rebuilt row count', () => {
      const stored = storedPayload();
      stored.supportsRowTouched = [true, true, true]; // longer than the single stored row
      stored.monitorsRowTouched = []; // shorter
      expect(() => (component as any).assignDataFromStorage(stored)).not.toThrow();
      expect(component.supports.length).toBe(1);
      expect(component.supports.at(0).touched).toBeTrue();
      expect(component.monitors.at(0).touched).toBeFalse();
    });

    // D-14 again: Total Days is never recomputed on a restore either.
    it('should keep the stored Total Days values on restore (D-14)', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(component.supports.at(0).getRawValue().SupportTotalDays).toBe('10');
      expect(component.monitors.at(0).getRawValue().MonitorTotalDays).toBe('7');
    });

    it('should reopen the comment sheet when it was open before', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should leave the comment sheet closed when it was closed before', () => {
      const stored = storedPayload();
      stored.lastCommentSidebarState = false;
      (component as any).assignDataFromStorage(stored);
      expect(mockSidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalledWith(true);
    });

    it('should default the comment-sheet state to closed when absent from storage', () => {
      const stored = storedPayload();
      delete stored.lastCommentSidebarState;
      (component as any).assignDataFromStorage(stored);
      expect(mockSidebarCommentService.setCommentSidebarStatus).not.toHaveBeenCalledWith(true);
    });

    it('should seed sidebarEnabled from documentSidebarState so ngAfterViewInit reopens it', () => {
      const stored = storedPayload();
      stored.documentSidebarState = true;
      stored.isInvalidDocSidebar = false;
      (component as any).assignDataFromStorage(stored);
      expect(component.sidebarEnabled).toBeTrue();
    });

    it('should force sidebarEnabled true on restore when a document comment is invalid, even if it was closed', () => {
      const stored = storedPayload();
      stored.documentSidebarState = false;
      stored.isInvalidDocSidebar = true;
      (component as any).assignDataFromStorage(stored);
      expect(component.isInvalidDocSidebar).toBeTrue();
      expect(component.sidebarEnabled).toBeTrue();
    });

    it('should leave sidebarEnabled false when it was closed and no invalid comment exists', () => {
      const stored = storedPayload();
      stored.documentSidebarState = false;
      stored.isInvalidDocSidebar = false;
      (component as any).assignDataFromStorage(stored);
      expect(component.sidebarEnabled).toBeFalse();
    });

    it('should default sidebarEnabled/isInvalidDocSidebar to false when absent from storage', () => {
      const stored = storedPayload();
      delete stored.documentSidebarState;
      delete stored.isInvalidDocSidebar;
      (component as any).assignDataFromStorage(stored);
      expect(component.sidebarEnabled).toBeFalse();
      expect(component.isInvalidDocSidebar).toBeFalse();
    });

    it('should set hasOldComments from the restored record when the stored flag is absent', () => {
      const stored = storedPayload();
      delete stored.hasOldComments;
      (component as any).assignDataFromStorage(stored);
      expect(component.hasOldComments).toBeTrue();
    });

    // Regression: switching away from the pill while Comments holds invalid unsaved text (e.g. '~')
    // makes getDataToStore() overwrite theData.Comments with that live value via updateModelFromForm().
    // On restore, hasOldComments must come from the explicitly stored flag, NOT be re-derived from
    // that restored (unsaved) theData.Comments — otherwise the sidebar's guard latches shut again and
    // Save stays permanently blocked after switching pills.
    it('should restore hasOldComments from the stored flag, not re-derive it from theData.Comments', () => {
      const stored = storedPayload();
      stored.theData = { ...mockCriticalCare(), Comments: '~' };
      stored.hasOldComments = false;
      (component as any).assignDataFromStorage(stored);
      expect(component.hasOldComments).toBeFalse();
    });

    // The `if (storedData)` guard, false arm — still grows the arrays and assigns from whatever theData is.
    it('should tolerate a null stored payload', () => {
      expect(() => (component as any).assignDataFromStorage(null)).not.toThrow();
      expect((component as any).assignFields).toHaveBeenCalledWith(true);
    });

    it('should hide the spinner once the restore completes', () => {
      (component as any).assignDataFromStorage(storedPayload());
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    // Round-trip: store then restore must preserve the same state.
    it('should round-trip getDataToStore -> assignDataFromStorage without loss', () => {
      (component as any).growGridArrays(mockCriticalCare().Supports, mockCriticalCare().Monitors);
      component.selectedSupportIndex = 1;
      component.selectedMonitorIndex = 1;
      component.secureComments = true;
      (component as any).secureOverride = true;
      component.renderedUF = true;
      component.updatedEpisodeOID = 777;
      const stored = component.getDataToStore();

      (component as any).assignDataFromStorage(stored);
      expect(component.selectedSupportIndex).toBe(1);
      expect(component.selectedMonitorIndex).toBe(1);
      expect(component.secureComments).toBeTrue();
      expect((component as any).secureOverride).toBeTrue();
      expect(component.renderedUF).toBeTrue();
      expect(component.updatedEpisodeOID).toBe(777);
    });

    // Round-trip regression for the pill-switch bug: leaving the pill with invalid unsaved Comments
    // text must not flip hasOldComments to true on the way back in.
    it('should round-trip hasOldComments=false even while Comments holds invalid unsaved text', () => {
      component.hasOldComments = false;
      component.theForm.get('Comments').setValue('~');
      const stored = component.getDataToStore();

      (component as any).assignDataFromStorage(stored);
      expect(component.hasOldComments).toBeFalse();
    });
  });

  // ===========================================================================
  // Lifecycle
  // ===========================================================================
  describe('ngOnDestroy', () => {
    it('should capture the comment-sheet state and force both panels closed', () => {
      component.commentSidebarEnabled = true;
      component.ngOnDestroy();
      expect((component as any).lastCommentSidebarState).toBeTrue();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should detach the storage listener', () => {
      const spy = spyOn(window, 'removeEventListener');
      component.ngOnDestroy();
      expect(spy).toHaveBeenCalledWith('storage', (component as any).storageListener);
    });

    // Bug fix: the document sidebar's open state must be snapshotted BEFORE the service force-closes
    // it (mirroring the existing comment-sidebar snapshot) — otherwise a pill switch always loses the
    // Document List panel's open state.
    it('should snapshot sidebarEnabled into lastDocumentStatus before force-closing it', () => {
      component.sidebarEnabled = true;
      component.ngOnDestroy();
      expect((component as any).lastDocumentStatus).toBeTrue();
    });

    it('should snapshot a closed document sidebar as false', () => {
      component.sidebarEnabled = false;
      component.ngOnDestroy();
      expect((component as any).lastDocumentStatus).toBeFalse();
    });

    it('should destroy the constructor-registered count effect', () => {
      const destroySpy = spyOn((component as any).countEffect, 'destroy');
      component.ngOnDestroy();
      expect(destroySpy).toHaveBeenCalled();
    });
  });

  describe('ngAfterViewInit', () => {
    // Deferred because the comment sidebar measures its rendered dimensions synchronously once opened.
    it('should register both sidebars after the layout settles', fakeAsync(() => {
      const docSpy = spyOn(component, 'registerForSidebarDocument');
      const commentSpy = spyOn(component, 'registerForSidebarComments');
      component.ngAfterViewInit();
      expect(docSpy).not.toHaveBeenCalled();
      tick(100);
      expect(docSpy).toHaveBeenCalled();
      expect(commentSpy).toHaveBeenCalled();
    }));

    // ngAfterViewInit document sidebar reopen — the deferred false→true transition that actually
    // re-renders the persistent sidebar host after the restored panel has laid out.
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
});
