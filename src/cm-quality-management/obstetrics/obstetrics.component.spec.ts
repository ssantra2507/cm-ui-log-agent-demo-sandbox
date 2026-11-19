import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { FormsModule, ReactiveFormsModule, UntypedFormArray, UntypedFormBuilder } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { ActivatedRoute, Router } from '@angular/router';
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
import { ObstetricsComponent, ObstetricsTabs } from './obstetrics.component';
import { AccessLogAction } from 'projects/cm-midas-api';
import {
  AuthenticationService,
  LockingService,
  OpenitemsService,
  PatientService,
  QMService,
} from 'src/cm-services/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { EncounterService } from 'src/cm-services/encounter/encounter.service';
import { AccessLogService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { NeonatalService } from 'src/cm-services/qm/neonatal.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DocumentService } from 'src/cm-services/core/document.service';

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
  loadSingleDocument = jasmine.createSpy('loadSingleDocument');
  loadGroupDocument = jasmine.createSpy('loadGroupDocument');
}

@Component({ selector: 'cm-obstetrics-general', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubObstetricsGeneralComponent {
  @Input() theForm: any;
  @Input() theModel: any;
  @Input() isInquiry: any;
  @Input() submittedInvalid: any;
  @Input() functionCode: any;
}

@Component({ selector: 'cm-tab-user-fields', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubUserFieldsComponent {
  @Input() formRawData: any;
  @Input() isInquiry: any;
  @Input() deferRenderUntilSelected: any;
  @Input() tabIsSelected: any;
}

describe('ObstetricsComponent', () => {
  let component: ObstetricsComponent;
  let fixture: ComponentFixture<ObstetricsComponent>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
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
  let mockNeonatalService: any;
  let mockRulesService: jasmine.SpyObj<RulesService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockCommonPropertiesService: jasmine.SpyObj<CommonPropertiesService>;
  let mockUIControlComponentService: any;
  let mockSidebarCommentService: jasmine.SpyObj<SidebarCommentsService>;
  let mockDocumentService: jasmine.SpyObj<DocumentService>;

  const mockPatient = {
    Info: { PatientOID: 200, Name: 'Doe, Jane', EncStartDate: '2024-01-01', EncType: 'IP' },
  };

  const mockObstetrics = {
    OID: 55,
    EncounterOID: 100,
    PatientOID: 200,
    ExtScreenID: 0,
    DateOfDelivery: '01/01/2024',
    DeliveryType: { OID: 1, Code: 'D1', Name: 'Vaginal' },
    MaternalRiskFactors: [],
    LaborRiskFactors: [],
    AnesthesiaTypes: [],
    DeliveryParameters: [],
    Children: [],
  } as any;

  const obTuple = { Data: { ...mockObstetrics }, ExtScreenData: null } as any;

  beforeEach(async () => {
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
      // The base ngAfterViewInit/ngOnDestroy read these.
      'isUserLoggedIn',
      // Navigation.routeToPage gates on this before it will route anywhere (the Add Baby / View Baby
      // traverses now go through Navigation so the MIDNEO lock check runs before Neonatal opens).
      'isFunctionSupported',
    ]);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockAuthService.isUserLoggedIn.and.returnValue(false);
    mockAuthService.isFunctionSupported.and.returnValue(true);
    (mockAuthService as any).loggingOut = false;
    (mockAuthService as any).cmFunctions = {
      getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('OBE'),
    };

    mockPatientService = jasmine.createSpyObj('PatientService', [
      'getPatDemo',
      'setPatient',
      'clearPatient',
    ]);
    mockPatientService.getPatDemo.and.returnValue(of(mockPatient));
    (mockPatientService as any).expanded = false;
    (mockPatientService as any).patientLookupDetails = new BehaviorSubject<any>(null);

    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'getModalsCount']);
    mockModalService.getModalsCount.and.returnValue(0);
    (mockModalService as any).onHidden = new Subject();
    (mockModalService as any).onHide = new Subject();

    mockOpenItemsService = jasmine.createSpyObj('OpenitemsService', [
      'getItem',
      'getItemList',
      'setItemIsDirty',
      // read by the base ngAfterViewChecked / effect-flush cycle
      'cameFromWorklist',
      'getItemProp',
      // Pill-lifecycle surface OpenComponent reaches for. cleanupPage() -> purgeSelf()
      // (opencomponent.ts:211) calls removeItem on every teardown path, so it must be stubbed or
      // the pill cleanup throws in afterAll. Mirrors the neonatal spec's mock.
      'getItemIndexByProp',
      'markTraversal',
      'registerItem',
      'removeItem',
      'selectItem',
      'setItemRoute',
      'setItemName',
      'setItemDescription',
      // getReturnRoute() (opencomponent.ts:131) reads getTraversalIndex on any save-and-close /
      // cleanup path; without it the teardown throws in afterAll.
      'getTraversalIndex',
      // GetLastAccessedRoute (opencomponent.ts:141) reads getPreviousAvailablePill on the
      // save-and-close return-route path. A leaked save macrotask can reach it during afterAll (after
      // per-test spies are torn down); without the stub the whole suite throws "in afterAll".
      'getPreviousAvailablePill',
    ]);
    mockOpenItemsService.getItemIndexByProp.and.returnValue(-1);
    mockOpenItemsService.getTraversalIndex.and.returnValue(-1);
    mockOpenItemsService.getPreviousAvailablePill.and.returnValue(-1);
    mockOpenItemsService.registerItem.and.returnValue(0);
    mockOpenItemsService.getItemList.and.returnValue([]);
    mockOpenItemsService.cameFromWorklist.and.returnValue(false);
    mockOpenItemsService.getItemProp.and.returnValue(false);
    (mockOpenItemsService as any).lockIdEvent = new Subject();
    (mockOpenItemsService as any).pillCloseEvent = new Subject();

    // getItemByProp is read by Navigation.renavigate (pill-already-open short-circuit) on the
    // Add Baby / View Baby traverses; undefined => no open Neonatal pill => proceed to the lock check.
    (mockOpenItemsService as any).getItemByProp = jasmine.createSpy('getItemByProp').and.returnValue(undefined);

    // neonatalLockCheck is what Navigation's MIDNEO branch calls BEFORE navigating — the pre-launch
    // Cancel / Open-as-Read-Only gate. 'Not Locked' => the traverse proceeds.
    mockLockingService = jasmine.createSpyObj('LockingService', ['lockCheck', 'removeLock', 'neonatalLockCheck']);
    mockLockingService.neonatalLockCheck.and.returnValue(of({ Result: 'Not Locked' } as any));

    mockCoreService = jasmine.createSpyObj('CoreService', [
      'getSecureComment',
      'setCommonCodes',
      'cleanupSecureCommentsFrom',
    ]);
    mockCoreService.getSecureComment.and.returnValue(of({ Secured: false }));
    mockCoreService.countOfDocument = signal(false);
    mockCoreService.listOfDocument = signal(false);

    // The base class inject()s DocumentService (which itself depends on the generated API services),
    // so it must be stubbed rather than constructed. countOfList() reads documentCount().
    mockDocumentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    mockDocumentService.documentCount.and.returnValue(of(0));

    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog']);
    mockAccessLogService.addAuditLog.and.returnValue(of(0));

    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getRules']);
    (mockFieldRulesService as any).userFieldLoaded$ = new BehaviorSubject(false);
    // OpenComponent's constructor subscribes to showRules$ whenever a FieldRulesService is supplied.
    (mockFieldRulesService as any).showRules$ = new BehaviorSubject(false);

    mockLoaderService = jasmine.createSpyObj('LoaderService', ['setLoading']);
    (mockLoaderService as any).isLoading = new BehaviorSubject(false);

    mockQMService = jasmine.createSpyObj('QMService', [
      'getObstetrics',
      'setObstetrics',
      'isPatMaleOrBaby',
    ]);
    mockQMService.getObstetrics.and.returnValue(of(obTuple));
    mockQMService.setObstetrics.and.returnValue(of(55));
    mockQMService.isPatMaleOrBaby.and.returnValue(of(''));

    mockNeonatalService = {
      newbornsChanged: new BehaviorSubject<number>(0),
      // Navigation's MIDNEO branch runs this mother-eligibility gate before the lock check;
      // '' => eligible.
      neonatalEncounterInOB: jasmine.createSpy('neonatalEncounterInOB').and.returnValue(of('')),
    };

    mockRulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'hasMandatoryField',
      // performSaveValidation runs the User-Fields setValue rules before reading validity.
      'processSetValueRules',
      // ModuleComponent's constructor subscribes to getInterQualValue().
      'getInterQualValue',
    ]);
    mockRulesService.hasMandatoryField.and.returnValue(false);
    mockRulesService.getInterQualValue.and.returnValue(new Subject<any>());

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
      // called from the base ngOnDestroy
      clearUIControlList: jasmine.createSpy('clearUIControlList'),
    };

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

    await TestBed.configureTestingModule({
      declarations: [
        ObstetricsComponent,
        StubSpinnerComponent,
        StubGenerateDocumentsComponent,
        StubObstetricsGeneralComponent,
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
        { provide: ActivatedRoute, useValue: makeRoute() },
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
        { provide: NeonatalService, useValue: mockNeonatalService },
        // Only needed to construct Navigation for the Neonatal traverses; Navigation calls it solely
        // for the Discharge codes, so a bare stub is enough.
        { provide: EncounterService, useValue: { isDischargeTypeOutpatient: () => of(false) } },
        { provide: RulesService, useValue: mockRulesService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentService },
        { provide: DocumentService, useValue: mockDocumentService },
      ],
    }).compileComponents();
  });

  /**
   * Drives the real public save entry point and settles it.
   *
   * `saveForm` sets the save flags synchronously and then defers the validation pass one macrotask
   * OUTSIDE the Angular zone (mirroring QualityManagementComponent), so a synchronous assertion
   * right after the call would see nothing. Await this instead: it flushes the deferred timeout and
   * the promise chain inside `performSaveValidation`.
   */
  async function runSaveForm(saveAndClose = false): Promise<void> {
    component.saveForm(saveAndClose);
    for (let i = 0; i < 5; i++) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  function makeRoute(): any {
    return {
      snapshot: {
        paramMap: {
          get: (key: string) => {
            const params: any = {
              FunctionCode: 'OBE',
              PatientOID: '200',
              EncounterOID: '100',
              UserOID: '1',
            };
            return params[key] ?? null;
          },
        },
      },
    };
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(ObstetricsComponent);
    component = fixture.componentInstance;
    // createComponent attaches the host view to ApplicationRef, so ANY zone task these tests await
    // (the macrotask saveForm defers on, or a promise microtask) drains the zone and triggers an
    // application tick. That tick would (a) run this fixture's first change detection — ngOnInit ->
    // applyLoad, posting a stray `Access` audit row no save test asked for — and (b) re-run the
    // @ViewChild query, replacing a generateDocumentsComponent stub a test installed with undefined.
    // Detaching keeps the view out of tick(); every test here drives the component's methods directly
    // and none calls fixture.detectChanges().
    fixture.componentRef.changeDetectorRef.detach();
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    spyOn(mockRouter, 'navigate').and.returnValue(Promise.resolve(true));
    spyOn(sessionStorage, 'getItem').and.returnValue(null);
    spyOn(sessionStorage, 'setItem');
    spyOn(sessionStorage, 'removeItem');
    spyOn(window, 'addEventListener');
    spyOn(window, 'removeEventListener');

    // Mock base class methods
    spyOn(component as any, 'getOrInitializePill').and.returnValue(false);
    spyOn(component as any, 'getStoredData').and.returnValue(null);
    spyOn(component as any, 'updateMyFooter');
    spyOn(component as any, 'cleanupPage');
    spyOn(component as any, 'getReturnRoute').and.returnValue('/worklist');
    spyOn(component as any, 'handleCriticalError');
    spyOn(component as any, 'accessLogAdd');
    spyOn(component as any, 'registerForSidebarDocument');
    spyOn(component as any, 'processInvalidSave');
    spyOn(component as any, 'cancelForm');
    spyOn(component as any, 'assignFields');
    spyOn(component as any, 'prepCommentForSave').and.callFake((c: string) => c);

    // saveForm defers the validation pass with ngZone.runOutsideAngular(setTimeout(() => ngZone.run(...))).
    // Under TestBed that ngZone.run() schedules a REAL application tick, which (a) initializes this
    // fixture's view even though the test never called detectChanges — running ngOnInit/applyLoad and
    // posting a stray Access audit row — and (b) re-runs the @ViewChild query, replacing the
    // generateDocumentsComponent stub a test installed with undefined. Neither is the behaviour under
    // test, so the zone hop is flattened: the macrotask deferral (the part saveForm actually promises)
    // is preserved by the setTimeout inside saveForm itself.
    (component as any).ngZone = {
      run: (fn: () => unknown) => fn(),
      runOutsideAngular: (fn: () => unknown) => fn(),
    };
  });

  afterEach(() => {
    fixture?.destroy();
  });

  // ======== Creation ========
  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ======== Default property values ========
  describe('default properties', () => {
    it('should default obstetricsOID to 0', () => {
      expect(component.obstetricsOID).toBe(0);
    });

    it('should default documentLength to 0', () => {
      expect(component.documentLength).toBe(0);
    });

    it('should default commentSidebarEnabled to false', () => {
      expect(component.commentSidebarEnabled).toBeFalse();
    });

    it('should default isInvalidUF to false', () => {
      expect(component.isInvalidUF).toBeFalse();
    });
  });

  // ======== ngOnInit ========
  describe('ngOnInit', () => {
    beforeEach(() => {
      spyOn(component, 'setSecureComments');
      spyOn(component, 'registerForSidebarComments');
    });

    it('should show spinner and build the form', () => {
      component.ngOnInit();
      expect(mockSpinner.show).toHaveBeenCalled();
      expect(component.obstetricsForm).toBeDefined();
      expect(component.theForm).toBe(component.obstetricsForm);
    });

    it('should read route params', () => {
      component.ngOnInit();
      expect(component.functionCode).toBe('OBE' as any);
      expect((component as any).patientOID).toBe(200);
      expect((component as any).encounterOID).toBe(100);
    });

    it('should set isInquiryMode false for OBE', () => {
      component.ngOnInit();
      expect(component.isInquiryMode).toBeFalse();
    });

    it('should set moduleInfo', () => {
      component.ngOnInit();
      expect(component.moduleInfo.functionCode).toBe('OBE' as any);
      expect(component.moduleInfo.EpisodeOID).toBe('0');
    });

    it('should add documentList control and set storageKey', () => {
      component.ngOnInit();
      expect(component.obstetricsForm.get('documentList')).toBeTruthy();
      expect((component as any).storageKey).toBe('docList_200_100_0');
    });

    // The RulesService is shared app-wide, so a previous pill's save attempt leaves
    // setValidationDisplayStatus(true) latched — a freshly opened record would paint its
    // mandatory-field errors before the user ever clicked Save.
    it('should clear the latched save/validation-display state', () => {
      component.saveClicked = true;
      component.ngOnInit();
      expect(component.saveClicked).toBeFalse();
      expect(mockRulesService.setValidationDisplayStatus).toHaveBeenCalledWith(false);
      expect(mockRulesService.setclikedsaveformStatus).toHaveBeenCalledWith(false);
    });

    // The BASE storageListener and commonEffect() both call the no-arg countOfList(), which reads
    // this.valueData — so the query this form builds has to be pushed down via setValueData.
    it('should push valueData down to the base so the inherited count paths use the same query', () => {
      const setValueDataSpy = spyOn(component, 'setValueData').and.callThrough();
      component.ngOnInit();
      expect(setValueDataSpy).toHaveBeenCalledWith(component.valueData);
      expect(component.valueData).toEqual(
        jasmine.objectContaining({ PatientOID: 200, EncounterOID: 100, FunctionCode: 'OBE' })
      );
    });

    it('should keep functionCodeDocumentList as-is for edit function code', () => {
      component.ngOnInit();
      expect(component.functionCodeDocumentList).toBe('OBE' as any);
    });

    it('should call initializePageTracking', () => {
      const spy = spyOn(component as any, 'initializePageTracking');
      component.ngOnInit();
      expect(spy).toHaveBeenCalled();
    });

    it('should refresh grid when newbornsChanged emits matching momOID', () => {
      const spy = spyOn(component as any, 'refreshNewbornsGrid');
      component.ngOnInit();
      component.obstetricsOID = 55;
      mockNeonatalService.newbornsChanged.next(55);
      expect(spy).toHaveBeenCalled();
    });

    it('should NOT refresh grid when momOID does not match', () => {
      const spy = spyOn(component as any, 'refreshNewbornsGrid');
      component.ngOnInit();
      component.obstetricsOID = 55;
      mockNeonatalService.newbornsChanged.next(99);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // ======== ngOnInit inquiry mode ========
  describe('ngOnInit inquiry function code', () => {
    it('should set isInquiryMode true and derive edit function code for OBI', () => {
      spyOn(component, 'setSecureComments');
      spyOn(component, 'registerForSidebarComments');
      const route = TestBed.inject(ActivatedRoute) as any;
      spyOn(route.snapshot.paramMap, 'get').and.callFake((key: string) => {
        const params: any = { FunctionCode: 'OBI', PatientOID: '200', EncounterOID: '100', UserOID: '1' };
        return params[key] ?? null;
      });
      component.ngOnInit();
      expect(component.isInquiryMode).toBeTrue();
      expect(component.functionCodeDocumentList).toBe('OBE' as any);
    });
  });

  // ======== initializePageTracking ========
  describe('initializePageTracking', () => {
    beforeEach(() => {
      component.functionCode = 'OBE' as any;
      (component as any).patientOID = 200;
      (component as any).encounterOID = 100;
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
    });

    it('should run the male/baby gate then load OB when not from storage and message empty', () => {
      const loadSpy = spyOn(component, 'getObstetricsFromDB');
      (component as any).getOrInitializePill.and.returnValue(false);
      mockQMService.isPatMaleOrBaby.and.returnValue(of(''));
      (component as any).patient = null;
      spyOn(component, 'getPatientFromDB');
      (component as any).initializePageTracking();
      expect(component.getPatientFromDB).toHaveBeenCalled();
      expect(loadSpy).toHaveBeenCalled();
    });

    it('should refuse eligibility when the gate returns a message', () => {
      const refusalSpy = spyOn(component as any, 'showEligibilityRefusal');
      const loadSpy = spyOn(component, 'getObstetricsFromDB');
      (component as any).getOrInitializePill.and.returnValue(false);
      (component as any).patient = { Info: {} };
      mockQMService.isPatMaleOrBaby.and.returnValue(of('Patient is male'));
      (component as any).initializePageTracking();
      expect(refusalSpy).toHaveBeenCalledWith('Patient is male');
      expect(loadSpy).not.toHaveBeenCalled();
    });

    it('should handle critical error when the gate errors', () => {
      (component as any).getOrInitializePill.and.returnValue(false);
      (component as any).patient = { Info: {} };
      mockQMService.isPatMaleOrBaby.and.returnValue(throwError(() => new Error('boom')));
      (component as any).initializePageTracking();
      expect((component as any).handleCriticalError).toHaveBeenCalled();
    });

    it('should not re-fetch the patient on a fresh launch when one is already present', () => {
      const loadSpy = spyOn(component, 'getObstetricsFromDB');
      (component as any).getOrInitializePill.and.returnValue(false);
      mockQMService.isPatMaleOrBaby.and.returnValue(of(''));
      (component as any).patient = { Info: { Name: 'Doe, Jane' } };
      const patientSpy = spyOn(component, 'getPatientFromDB');
      (component as any).initializePageTracking();
      expect(patientSpy).not.toHaveBeenCalled();
      expect(loadSpy).toHaveBeenCalled();
    });

    it('should restore without a stored patient (patient branch false)', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      (component as any).getStoredData.and.returnValue({
        functionCode: 'OBE',
        encounterOID: 100,
        patientOID: 200,
        obstetrics: { ...mockObstetrics },
        obstetricsOID: 55,
        isInquiryMode: false,
        // no patient key → the `if (storedData.patient)` branch is skipped
      });
      spyOn(component as any, 'assignDataFromStorage');
      (component as any).initializePageTracking();
      expect(mockPatientService.setPatient).not.toHaveBeenCalled();
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should return early on a pill restore that has no stored data', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      (component as any).getStoredData.and.returnValue(null);
      const assignSpy = spyOn(component as any, 'assignDataFromStorage');
      (component as any).initializePageTracking();
      expect(assignSpy).not.toHaveBeenCalled();
    });

    it('should restore from storage when fromStorage is true', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      (component as any).getStoredData.and.returnValue({
        functionCode: 'OBE',
        encounterOID: 100,
        patientOID: 200,
        accessLogID: 7,
        submittedInvalid: false,
        isDirty: false,
        invalidTabAndFields: new Map(),
        secureComments: false,
        secureOverride: false,
        obstetrics: { ...mockObstetrics },
        obstetricsOID: 55,
        isInquiryMode: false,
        patient: mockPatient,
      });
      const assignSpy = spyOn(component as any, 'assignDataFromStorage');
      (component as any).initializePageTracking();
      expect(assignSpy).toHaveBeenCalled();
      expect((component as any).updateMyFooter).toHaveBeenCalled();
    });
  });

  // ======== getPatientFromDB ========
  describe('getPatientFromDB', () => {
    beforeEach(() => {
      (component as any).patientOID = 200;
      (component as any).encounterOID = 100;
    });

    it('should set patient and update footer', () => {
      component.getPatientFromDB();
      expect(mockPatientService.setPatient).toHaveBeenCalledWith(mockPatient as any);
      expect((component as any).updateMyFooter).toHaveBeenCalled();
    });

    it('should handle missing Info gracefully', () => {
      mockPatientService.getPatDemo.and.returnValue(of({}));
      component.getPatientFromDB();
      expect((component as any).updateMyFooter).toHaveBeenCalledWith(
        jasmine.objectContaining({ description: '' })
      );
    });

    it('should handle a load error', () => {
      mockPatientService.getPatDemo.and.returnValue(throwError(() => new Error('x')));
      component.getPatientFromDB();
      expect((component as any).handleCriticalError).toHaveBeenCalled();
    });
  });

  // ======== getObstetricsFromDB ========
  describe('getObstetricsFromDB', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      (component as any).encounterOID = 100;
    });

    it('should hydrate the record and set obstetricsOID', () => {
      component.getObstetricsFromDB();
      expect(component.obstetrics.OID).toBe(55);
      expect(component.obstetricsOID).toBe(55);
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    it('should default obstetricsOID to 0 when record has no OID', () => {
      mockQMService.getObstetrics.and.returnValue(of({ Data: {}, ExtScreenData: null } as any));
      component.getObstetricsFromDB();
      expect(component.obstetricsOID).toBe(0);
    });

    it('should handle a load error', () => {
      mockQMService.getObstetrics.and.returnValue(throwError(() => new Error('x')));
      component.getObstetricsFromDB();
      expect((component as any).handleCriticalError).toHaveBeenCalled();
    });
  });

  // ======== applyLoad (via getObstetricsFromDB) ========
  describe('applyLoad', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      (component as any).encounterOID = 100;
      component.functionCode = 'OBE' as any;
    });

    it('should grow child arrays to saved counts', () => {
      mockQMService.getObstetrics.and.returnValue(
        of({
          Data: {
            ...mockObstetrics,
            MaternalRiskFactors: [{}, {}],
            Children: [{ OID: 1 }],
          },
          ExtScreenData: null,
        } as any)
      );
      component.getObstetricsFromDB();
      expect((component.obstetricsForm.get('MaternalRiskFactors') as UntypedFormArray).length).toBe(2);
      expect((component.obstetricsForm.get('Children') as UntypedFormArray).length).toBe(1);
    });

    it('should seed EncounterOID/PatientOID from the route on a new (zeroed) record so the save round-trips', () => {
      (component as any).encounterOID = 100;
      (component as any).patientOID = 200;
      // OBGet returns a zeroed Data for a brand-new record.
      mockQMService.getObstetrics.and.returnValue(
        of({ Data: { OID: 0, EncounterOID: 0, PatientOID: 0 }, ExtScreenData: null } as any)
      );
      component.getObstetricsFromDB();
      expect(component.obstetricsForm.get('EncounterOID').value).toBe(100);
      expect(component.obstetricsForm.get('PatientOID').value).toBe(200);
    });

    // The seeding must land on theData too, not just the form: assignFields → onAssignedField
    // re-patches the form FROM theData, which would otherwise put the zeros straight back.
    it('should seed the OIDs onto theData so the re-patch cannot restore the zeros', () => {
      (component as any).encounterOID = 100;
      (component as any).patientOID = 200;
      mockQMService.getObstetrics.and.returnValue(
        of({ Data: { OID: 0, EncounterOID: 0, PatientOID: 0 }, ExtScreenData: null } as any)
      );
      component.getObstetricsFromDB();
      expect(component.obstetrics.EncounterOID).toBe(100);
      expect(component.obstetrics.PatientOID).toBe(200);
      expect((component as any).theData).toBe(component.obstetrics);
    });

    // assignFields wires the AppVar bridge (parent valueChanges → child.updateAppVarData). Without
    // it on the fresh-load path the AppVars stay at their loaded DisplayValue for the whole session,
    // so an OnSave rule conditioned on a field keeps seeing '' even after the user fills it in.
    it('should wire the AppVar bridge on the fresh-load path', () => {
      component.getObstetricsFromDB();
      expect((component as any).assignFields).toHaveBeenCalledWith(false);
    });

    it('should leave the loaded record pristine and untouched', () => {
      component.getObstetricsFromDB();
      expect(component.obstetricsForm.pristine).toBeTrue();
      expect(component.obstetricsForm.untouched).toBeTrue();
    });

    it('should set loadedUserFields when RootField exists', () => {
      mockQMService.getObstetrics.and.returnValue(
        of({ Data: { ...mockObstetrics }, ExtScreenData: { RootField: { Fields: [] } } } as any)
      );
      component.getObstetricsFromDB();
      expect(component.loadedUserFields).toBeTrue();
    });

    it('should set hasOldComments and disable when inquiry with comments', () => {
      component.isInquiryMode = true;
      mockQMService.getObstetrics.and.returnValue(
        of({ Data: { ...mockObstetrics, Comments: 'hi' }, ExtScreenData: null } as any)
      );
      component.getObstetricsFromDB();
      expect(component.hasOldComments).toBeTrue();
      expect(component.obstetricsForm.disabled).toBeTrue();
    });

    it('should access-log when the loaded record has an OID', () => {
      component.getObstetricsFromDB();
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Access,
        jasmine.anything(),
        jasmine.anything(),
        jasmine.anything()
      );
    });
  });

  // ======== refreshNewbornsGrid ========
  describe('refreshNewbornsGrid', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      component.obstetrics = { ...mockObstetrics };
      (component as any).encounterOID = 100;
      (component as any).cd = { markForCheck: jasmine.createSpy('markForCheck') };
    });

    it('should re-fetch and patch children into the grid', () => {
      mockQMService.getObstetrics.and.returnValue(
        of({ Data: { Children: [{ OID: 7, Name: 'Baby' }] }, ExtScreenData: null } as any)
      );
      (component as any).refreshNewbornsGrid();
      const fa = component.obstetricsForm.get('Children') as UntypedFormArray;
      expect(fa.length).toBe(1);
      expect(fa.at(0).get('OID').value).toBe(7);
      expect(component.obstetrics.Children.length).toBe(1);
    });

    it('should handle empty children', () => {
      mockQMService.getObstetrics.and.returnValue(of({ Data: {}, ExtScreenData: null } as any));
      (component as any).refreshNewbornsGrid();
      expect((component.obstetricsForm.get('Children') as UntypedFormArray).length).toBe(0);
    });

    it('should handle a load error', () => {
      mockQMService.getObstetrics.and.returnValue(throwError(() => new Error('x')));
      (component as any).refreshNewbornsGrid();
      expect((component as any).handleCriticalError).toHaveBeenCalled();
    });
  });

  // ======== setSecureComments ========
  describe('setSecureComments', () => {
    it('should set secureCommentsField from the response', () => {
      mockCoreService.getSecureComment.and.returnValue(of({ Secured: true }));
      component.setSecureComments();
      expect(component.secureCommentsField).toBeTrue();
      expect(component.secureComments).toBeTrue();
    });
  });

  // ======== toggleCommentSidebar ========
  describe('toggleCommentSidebar', () => {
    it('should flip the flag and push status', () => {
      component.commentSidebarEnabled = false;
      component.toggleCommentSidebar();
      expect(component.commentSidebarEnabled).toBeTrue();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
    });
  });

  // ======== registerForSidebarComments ========
  describe('registerForSidebarComments', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
    });

    it('should set hasOldComments when Comments already has a value', () => {
      component.obstetricsForm.get('Comments').setValue('existing');
      component.registerForSidebarComments();
      expect(component.hasOldComments).toBeTrue();
    });

    it('should set comment details when sidebar status turns on', () => {
      mockSidebarCommentService.getCommentSidebarStatus.and.returnValue(of(true));
      component.registerForSidebarComments();
      expect(mockSidebarCommentService.setCommentDetails).toHaveBeenCalled();
      expect(component.commentSidebarEnabled).toBeTrue();
    });

    it('should patch Comments control when a string comment arrives', () => {
      mockSidebarCommentService.getCommentDetails.and.returnValue(of('new comment'));
      component.registerForSidebarComments();
      expect(component.obstetricsForm.get('Comments').value).toBe('new comment');
    });
  });

  // ======== loadHelpDocument ========
  describe('loadHelpDocument', () => {
    it('should call helpService with the OB topic', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('QualityManagement_Obstetrics');
    });
  });

  // ======== documentListToast ========
  describe('documentListToast', () => {
    it('should show a warning toast when there are no documents', () => {
      component.documentLength = 0;
      component.documentListToast();
      expect(mockToastService.genericToast).toHaveBeenCalled();
    });

    it('should open the sidebar when documents exist', () => {
      component.documentLength = 3;
      const spy = spyOn(component as any, 'toggleDocumentSidebar');
      component.documentListToast();
      expect(spy).toHaveBeenCalled();
    });
  });

  // ======== validateForm ========
  describe('validateForm', () => {
    it('should set documentGenerateSelected and call saveForm', () => {
      const spy = spyOn(component, 'saveForm');
      component.validateForm('singleDocument');
      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(spy).toHaveBeenCalledWith(false);
    });
  });

  // ======== loadUFOnSelect ========
  describe('loadUFOnSelect', () => {
    it('should mark renderedUF and push false when first rendered', () => {
      component.renderedUF = false;
      const spy = spyOn(mockUIControlComponentService.saveOrTabDeferGeneric, 'next');
      component.loadUFOnSelect(true);
      expect(component.renderedUF).toBeTrue();
      expect(spy).toHaveBeenCalledWith(false);
    });

    it('should push true when already rendered and stored', () => {
      component.renderedUF = true;
      component.storedRenderedUf = true;
      const spy = spyOn(mockUIControlComponentService.saveOrTabDeferGeneric, 'next');
      component.loadUFOnSelect(true);
      expect(spy).toHaveBeenCalledWith(true);
    });

    it('should do nothing when no event', () => {
      component.renderedUF = false;
      component.loadUFOnSelect(undefined);
      expect(component.renderedUF).toBeFalse();
    });
  });

  // ======== saveForm ========
  describe('saveForm', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      component.obstetrics = { ...mockObstetrics };
      component.obstetricsOID = 55;
      // make the form valid
      component.obstetricsForm.get('DateOfDelivery').setValue('01/01/2024');
      component.obstetricsForm.get('DeliveryType').setValue({ OID: 1, Code: 'D1', Name: 'V' });
    });

    it('should process invalid save when the form is invalid', async () => {
      component.obstetricsForm.get('DateOfDelivery').setValue('');
      await (component as any).performSaveValidation(false);
      expect((component as any).processInvalidSave).toHaveBeenCalled();
      expect(mockQMService.setObstetrics).not.toHaveBeenCalled();
    });

    it('should finish save when valid', async () => {
      await (component as any).performSaveValidation(false);
      expect(mockQMService.setObstetrics).toHaveBeenCalled();
      expect(mockToastService.successToast).toHaveBeenCalled();
    });

    // SaveOnly is computed in saveForm (as QM does), so these go through the public entry point.
    it('should pass SaveOnly=1 on a plain save', async () => {
      await runSaveForm(false);
      expect(mockQMService.setObstetrics).toHaveBeenCalledWith(
        jasmine.objectContaining({ SaveOnly: 1 })
      );
    });

    it('should pass SaveOnly=0 on save & close', async () => {
      await runSaveForm(true);
      expect(mockQMService.setObstetrics).toHaveBeenCalledWith(
        jasmine.objectContaining({ SaveOnly: 0 })
      );
    });

    it('should force SaveOnly=1 when a document generation is pending on save & close', async () => {
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = { loadSingleDocument: jasmine.createSpy('s'), loadGroupDocument: jasmine.createSpy('g') } as any;
      await runSaveForm(true);
      expect(mockQMService.setObstetrics).toHaveBeenCalledWith(
        jasmine.objectContaining({ SaveOnly: 1 })
      );
    });

    // saveForm must set the save flags in the click's own turn — before the deferred validation pass
    // runs — so the template's validation display and the audit action are correct immediately.
    it('should set the save flags synchronously and defer the validation pass', () => {
      const validationSpy = spyOn(component as any, 'performSaveValidation').and.resolveTo();
      component.saveForm(false);
      expect(component.saveClicked).toBeTrue();
      expect(component.closeEvent).toBe('Save');
      expect(component.saveOnly).toBe(1);
      expect(mockRulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
      expect(mockRulesService.setclikedsaveformStatus).toHaveBeenCalledWith(true);
      // deferred — not yet invoked in this turn
      expect(validationSpy).not.toHaveBeenCalled();
    });

    it('should mark closeEvent SaveClose on save & close', () => {
      spyOn(component as any, 'performSaveValidation').and.resolveTo();
      component.saveForm(true);
      expect(component.closeEvent).toBe('SaveClose');
      expect(component.saveOnly).toBe(0);
    });

    // QM runs the User-Fields setValue rules before reading validity so a computed User Field is
    // populated even when the tab was never opened.
    it('should process User Fields setValue rules when the tab was never rendered', async () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      component.renderedUF = false;
      await (component as any).performSaveValidation(false);
      expect(mockRulesService.processSetValueRules).toHaveBeenCalledWith(
        component.extScreenData as any,
        component.obstetricsForm as any
      );
    });

    it('should not process setValue rules once the User Fields tab has rendered', async () => {
      component.extScreenData = { RootField: { Fields: [] } } as any;
      component.renderedUF = true;
      await (component as any).performSaveValidation(false);
      expect(mockRulesService.processSetValueRules).not.toHaveBeenCalled();
    });

    // The sidebar Comments control sits outside the tabset, so an invalid comment would otherwise
    // paint no tab at all.
    it('should attribute an invalid comment to the General tab', async () => {
      component.obstetricsForm.get('Comments').setErrors({ invalidChars: true });
      const addInvalidTabSpy = spyOn(component as any, 'addInvalidTab');
      await (component as any).performSaveValidation(false);
      expect(addInvalidTabSpy).toHaveBeenCalledWith('General');
      expect(mockQMService.setObstetrics).not.toHaveBeenCalled();
    });

    it('should clear a pending document selection when the save is blocked', async () => {
      component.obstetricsForm.get('DateOfDelivery').setValue('');
      component.documentGenerateSelected = 'singleDocument';
      await (component as any).performSaveValidation(false);
      expect(component.documentGenerateSelected).toBeNull();
    });

    // A blocked save must leave the form reading dirty, or the pill's unsaved-changes guard stops
    // firing and the user can navigate away from an edited-but-unsaved record silently.
    it('should re-mark a touched-but-invalid form dirty after a blocked save', async () => {
      component.obstetricsForm.get('DateOfDelivery').setValue('');
      component.obstetricsForm.markAsTouched();
      component.obstetricsForm.markAsPristine();
      await (component as any).performSaveValidation(false);
      expect(component.obstetricsForm.dirty).toBeTrue();
    });

    it('should leave an untouched invalid form pristine', async () => {
      component.obstetricsForm.get('DateOfDelivery').setValue('');
      component.obstetricsForm.markAsUntouched();
      component.obstetricsForm.markAsPristine();
      await (component as any).performSaveValidation(false);
      expect(component.obstetricsForm.dirty).toBeFalse();
    });

    // Both flags matter: markAsPristine alone leaves the control touched, which keeps the blocked-save
    // dirty re-mark above armed on the NEXT save attempt.
    it('should mark the form pristine and untouched after a successful save', async () => {
      component.obstetricsForm.markAsDirty();
      component.obstetricsForm.markAsTouched();
      await (component as any).performSaveValidation(false);
      expect(component.obstetricsForm.pristine).toBeTrue();
      expect(component.obstetricsForm.untouched).toBeTrue();
    });

    // saveForm clears the previous attempt's invalid tabs/fields up front, so stale red tabs from an
    // earlier blocked save don't survive into the new attempt.
    it('should clear the previous attempt invalid tabs and fields', () => {
      spyOn(component as any, 'performSaveValidation').and.resolveTo();
      const clearSpy = spyOn(component.invalidTabAndFields, 'clear');
      component.saveForm(false);
      expect(clearSpy).toHaveBeenCalled();
    });

    // The User Fields child keeps its own dirty state; a successful save must clear it too or the
    // pill's unsaved-changes guard stays armed.
    it('should mark the child User Fields form pristine after a successful save', async () => {
      const childForm = { valid: true, updateValueAndValidity: jasmine.createSpy('uva'), markAsPristine: jasmine.createSpy('map') };
      (component as any).child = {
        theForm: childForm,
        userFieldsData: () => ({ RootField: { Fields: [] } }),
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
      };
      component.disableUserFieldsForm = false;
      await (component as any).performSaveValidation(false);
      expect(childForm.markAsPristine).toHaveBeenCalled();
    });

    // Validity is recomputed AFTER the mandatory-UF gate (not via the old updateFormValidity helper),
    // so duplicate/required errors on the dictionary FormArrays and the child User Fields form are
    // reflected in the `.valid` read that decides whether the save API is reached.
    it('should recompute parent and child self-validity before reading validity', async () => {
      const childForm = { valid: true, updateValueAndValidity: jasmine.createSpy('uva'), markAsPristine: jasmine.createSpy('map') };
      (component as any).child = {
        theForm: childForm,
        userFieldsData: () => ({ RootField: { Fields: [] } }),
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
      };
      component.disableUserFieldsForm = false;
      const parentSpy = spyOn(component.obstetricsForm, 'updateValueAndValidity').and.callThrough();
      await (component as any).performSaveValidation(false);
      expect(parentSpy).toHaveBeenCalledWith({ onlySelf: true, emitEvent: false });
      expect(childForm.updateValueAndValidity).toHaveBeenCalledWith({ onlySelf: true, emitEvent: false });
    });

    // The gate returns before the recompute, so a save blocked on unrendered mandatory User Fields
    // must not touch validity at all.
    it('should skip the validity recompute when the mandatory User Fields gate blocks the save', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(true);
      component.renderedUF = false;
      component.disableUserFieldsForm = false;
      spyOn(component as any, 'navigateToUserFieldsTab');
      const parentSpy = spyOn(component.obstetricsForm, 'updateValueAndValidity');
      await (component as any).performSaveValidation(false);
      expect(parentSpy).not.toHaveBeenCalled();
    });

    it('should gate on mandatory user fields not yet rendered', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(true);
      component.renderedUF = false;
      component.disableUserFieldsForm = false;
      const navSpy = spyOn(component as any, 'navigateToUserFieldsTab');
      await (component as any).performSaveValidation(false);
      expect(component.isInvalidUF).toBeTrue();
      expect(navSpy).toHaveBeenCalled();
      expect(mockQMService.setObstetrics).not.toHaveBeenCalled();
    });

    it('should gate when the child reports mandatory user fields (hasMandatoryUserFields branch)', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(false);
      component.renderedUF = false;
      component.disableUserFieldsForm = false;
      component.extScreenData = { RootField: { Fields: [] } } as any;
      // child.userFieldsData drives MandatoryFieldChecker → hasMandatoryUserFields true
      (component as any).child = {
        userFieldsData: () => ({ RootField: { Fields: [{ Mandatory: true, Value: '' }] } }),
        processOnSaveRules: jasmine.createSpy('processOnSaveRules'),
      };
      spyOn(component as any, 'updateMandatoryFlags').and.callFake(() => {
        component.hasMandatoryUserFields = true;
      });
      const navSpy = spyOn(component as any, 'navigateToUserFieldsTab');
      await (component as any).performSaveValidation(false);
      expect(navSpy).toHaveBeenCalled();
      expect(mockQMService.setObstetrics).not.toHaveBeenCalled();
    });

    it('should navigate away on save & close', async () => {
      await runSaveForm(true);
      expect((component as any).cleanupPage).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should show error toast when save returns a negative OID', async () => {
      mockQMService.setObstetrics.and.returnValue(of(-1));
      await (component as any).performSaveValidation(false);
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('should show error toast when the save errors', async () => {
      mockQMService.setObstetrics.and.returnValue(throwError(() => new Error('x')));
      await (component as any).performSaveValidation(false);
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('should open single-document flow when documentGenerateSelected set', async () => {
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = { loadSingleDocument: jasmine.createSpy('s'), loadGroupDocument: jasmine.createSpy('g') } as any;
      await (component as any).performSaveValidation(false);
      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
      expect(mockToastService.successToast).not.toHaveBeenCalled();
    });

    it('should open group-document flow when documentGenerateSelected is groupDocument', async () => {
      component.documentGenerateSelected = 'groupDocument';
      component.generateDocumentsComponent = { loadSingleDocument: jasmine.createSpy('s'), loadGroupDocument: jasmine.createSpy('g') } as any;
      await (component as any).performSaveValidation(false);
      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    });
  });

  // ======== addBaby ========
  describe('addBaby', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      component.obstetricsOID = 55;
      component.isInquiryMode = false;
    });

    it('should do nothing in inquiry mode', () => {
      component.isInquiryMode = true;
      component.addBaby();
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should require a save when the form is dirty', () => {
      component.obstetricsForm.markAsDirty();
      component.addBaby();
      expect(mockToastService.genericToast).toHaveBeenCalled();
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should require a save when obstetricsOID is 0', () => {
      component.obstetricsOID = 0;
      component.addBaby();
      expect(mockToastService.genericToast).toHaveBeenCalled();
    });

    it('should stop when Neonatal security is denied', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.addBaby();
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should open the neonatal lookup when allowed', () => {
      mockModalService.show.and.returnValue({ onHidden: of(null) } as any);
      component.addBaby();
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  // ======== openNeonatalLookup (via addBaby selection) ========
  describe('openNeonatalLookup', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      component.obstetricsOID = 55;
      component.isInquiryMode = false;
      // Real onHidden emits async, after the lookup; a sync of(null) would end the takeUntil before selection.
      mockModalService.show.and.returnValue({ onHidden: new Subject() } as any);
    });

    it('should navigate to neonatal once a baby is selected', () => {
      component.addBaby();
      (mockPatientService as any).patientLookupDetails.next({
        OID: 300,
        SelectedEncounter: { OID: 400 },
      });
      // addBaby always traverses to the Neonatal ENTRY code (NNE), never OB's own function code.
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ['/qualitymanagement/neonatal/', 'NNE', 300, 400] as any,
        jasmine.objectContaining({ state: { navParams: { momObstetricsOID: 55 } } })
      );
    });

    it('should not navigate when selection lacks encounter OID', () => {
      component.addBaby();
      (mockPatientService as any).patientLookupDetails.next({ OID: 300, Name: 'Baby' });
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  // ======== viewBaby ========
  describe('viewBaby', () => {
    beforeEach(() => {
      component.obstetricsOID = 55;
    });

    it('should warn when no baby is selected', () => {
      component.viewBaby(null);
      expect(mockToastService.genericToast).toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should stop when neonatal security is denied', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      component.viewBaby({ PatientOID: 300, EncounterOID: 400 });
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should navigate to NNE in edit mode', () => {
      component.isInquiryMode = false;
      component.viewBaby({ PatientOID: 300, EncounterOID: 400 });
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ['/qualitymanagement/neonatal/', 'NNE', 300, 400] as any,
        jasmine.objectContaining({ state: { navParams: { momObstetricsOID: 55 } } })
      );
    });

    it('should navigate to NNI in inquiry mode', () => {
      component.isInquiryMode = true;
      component.viewBaby({ PatientOID: 300, EncounterOID: 400 });
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ['/qualitymanagement/neonatal/', 'NNI', 300, 400] as any,
        jasmine.anything()
      );
    });

    // The traverse goes through Navigation so the MIDNEO record lock is checked BEFORE the Neonatal
    // form is opened — same pre-launch gate as a patient-lookup launch, never a post-open message.
    it('should run the MIDNEO lock check before navigating on the entry code', () => {
      component.isInquiryMode = false;
      component.viewBaby({ PatientOID: 300, EncounterOID: 400 });
      expect(mockLockingService.neonatalLockCheck).toHaveBeenCalledWith(400);
      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should show the locked modal and NOT navigate when the baby record is locked', () => {
      component.isInquiryMode = false;
      mockLockingService.neonatalLockCheck.and.returnValue(
        of({ Result: 'Locked', UserName: 'Andrew Smith' } as any)
      );
      mockModalService.show.and.returnValue({ content: {} } as any);
      component.viewBaby({ PatientOID: 300, EncounterOID: 400 });
      expect(mockModalService.show).toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    // NNI takes no lock, so routeToPage short-circuits straight to the router (legacy parity).
    it('should skip the lock check on the inquiry code', () => {
      component.isInquiryMode = true;
      component.viewBaby({ PatientOID: 300, EncounterOID: 400 });
      expect(mockLockingService.neonatalLockCheck).not.toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalled();
    });
  });

  // ======== showEligibilityRefusal ========
  describe('showEligibilityRefusal', () => {
    it('should show a modal and navigate away on hide', () => {
      (component as any).showEligibilityRefusal('nope');
      expect(mockModalService.show).toHaveBeenCalled();
      (mockModalService as any).onHidden.next();
      expect(mockRouter.navigate).toHaveBeenCalled();
    });
  });

  // ======== getTabReferences ========
  describe('getTabReferences', () => {
    it('should map every field to the General tab index', () => {
      const refs = (component as any).getTabReferences();
      expect(refs.ByField.DateOfDelivery).toBe(ObstetricsTabs.General);
      expect(refs.ByField.DeliveryType).toBe(ObstetricsTabs.General);
      expect(refs.ByTab.General.length).toBeGreaterThan(0);
    });
  });

  // ======== cleanUpForm ========
  describe('cleanUpForm', () => {
    it('should reset the form', () => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      const spy = spyOn(component.obstetricsForm, 'reset');
      (component as any).cleanUpForm();
      expect(spy).toHaveBeenCalled();
    });
  });

  // ======== getDataToStore ========
  describe('getDataToStore', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      component.functionCode = 'OBE' as any;
      (component as any).encounterOID = 100;
      (component as any).patientOID = 200;
      component.obstetricsOID = 55;
    });

    it('should return the storage entity shape', () => {
      const data = (component as any).getDataToStore();
      expect(data.functionCode).toBe('OBE');
      expect(data.encounterOID).toBe(100);
      expect(data.patientOID).toBe(200);
      expect(data.obstetricsOID).toBe(55);
    });

    // A save blocked on unmet mandatory User Fields must still be blocked after a pill switch, so
    // the three save-gate flags are persisted alongside the form data.
    it('should persist the save-gate flags', () => {
      component.hasMandatory = true;
      component.isInvalidUF = true;
      component.hasMandatoryUserFields = true;
      const data = (component as any).getDataToStore();
      expect(data.hasMandatoryField).toBeTrue();
      expect(data.isInvalidUf).toBeTrue();
      expect(data.hasMandatoryUserFieldsRules).toBeTrue();
    });
  });

  // ======== assignDataFromStorage ========
  describe('assignDataFromStorage', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
    });

    it('should return early when no stored data', () => {
      expect(() => (component as any).assignDataFromStorage(null)).not.toThrow();
    });

    it('should restore fields and apply stored data', () => {
      (component as any).assignDataFromStorage({
        obstetrics: { ...mockObstetrics, MaternalRiskFactors: [{}], Children: [{ OID: 3 }] },
        obstetricsOID: 55,
        isInquiryMode: false,
        secureCommentsField: true,
        commentSidebarState: true,
        hasOldComments: true,
        userfieldsClicked: true,
        extScreenData: { RootField: { Fields: [] } },
      } as any);
      expect(component.obstetricsOID).toBe(55);
      expect(component.secureCommentsField).toBeTrue();
      expect(component.commentSidebarEnabled).toBeTrue();
      expect(component.loadedUserFields).toBeTrue();
      expect((component.obstetricsForm.get('Children') as UntypedFormArray).length).toBe(1);
    });

    it('should restore the save-gate flags', () => {
      (component as any).assignDataFromStorage({
        obstetrics: { ...mockObstetrics },
        obstetricsOID: 55,
        hasMandatoryField: true,
        isInvalidUf: true,
        hasMandatoryUserFieldsRules: false,
      } as any);
      expect(component.hasMandatory).toBeTrue();
      expect(component.isInvalidUF).toBeTrue();
      expect(component.hasMandatoryUserFields).toBeFalse();
    });

    // Unmet mandatory User Field rules force the UF-invalid gate back on regardless of the stored
    // isInvalidUf, so a pill revisit cannot slip past the save block.
    it('should force isInvalidUF when mandatory User Field rules were outstanding', () => {
      (component as any).assignDataFromStorage({
        obstetrics: { ...mockObstetrics },
        obstetricsOID: 55,
        isInvalidUf: false,
        hasMandatoryUserFieldsRules: true,
      } as any);
      expect(component.isInvalidUF).toBeTrue();
    });
  });

  // ======== onAssignedField (pill-restore) ========
  describe('onAssignedField', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      component.obstetrics = { ...mockObstetrics };
      (component as any).theData = component.obstetrics;
    });

    it('should keep the form enabled on restore when not in inquiry mode (regression: pill switch flipped OBE to read-only)', () => {
      component.isInquiryMode = false;
      (component as any).onAssignedField(true);
      expect(component.obstetricsForm.disabled).toBeFalse();
    });

    it('should disable the form on restore only when the persisted flag says inquiry', () => {
      component.isInquiryMode = true;
      (component as any).onAssignedField(true);
      expect(component.obstetricsForm.disabled).toBeTrue();
    });

    it('should NOT call the base setInquiryMode (avoids the LockID===0 force-inquiry trap)', () => {
      const setInquirySpy = spyOn(component as any, 'setInquiryMode');
      component.isInquiryMode = false;
      (component as any).onAssignedField(true);
      expect(setInquirySpy).not.toHaveBeenCalled();
    });
  });

  // ======== ngAfterViewInit ========
  describe('ngAfterViewInit', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.obstetrics = { ...mockObstetrics };
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngAfterViewInit');
    });

    it('should call super.ngAfterViewInit', () => {
      component.ngAfterViewInit();
      expect(Object.getPrototypeOf(Object.getPrototypeOf(component)).ngAfterViewInit).toHaveBeenCalled();
    });

    it('should re-register the comment sidebar and re-push this record Comments when enabled', fakeAsync(() => {
      component.commentSidebarEnabled = true;
      component.obstetrics = { ...mockObstetrics, Comments: 'this record comment' } as any;
      spyOn(component, 'registerForSidebarComments');
      component.ngAfterViewInit();
      tick(100);
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(true);
      // The singleton cm-comment must be re-seeded with THIS record's value, not the prior pill's.
      expect(component.obstetricsForm.get('Comments')?.value).toBe('this record comment');
      expect(component.registerForSidebarComments).toHaveBeenCalled();
    }));

    it('should register the comment sidebar even when the panel is closed', fakeAsync(() => {
      component.commentSidebarEnabled = false;
      spyOn(component, 'registerForSidebarComments');
      component.ngAfterViewInit();
      tick(100);
      expect(component.registerForSidebarComments).toHaveBeenCalled();
    }));
  });

  // ======== ngOnDestroy ========
  describe('ngOnDestroy', () => {
    beforeEach(() => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
    });

    it('should close sidebars, destroy the effect and remove the listener', () => {
      component.commentSidebarEnabled = true;
      component.ngOnDestroy();
      expect(mockSidebarCommentService.setCommentSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.commentSidebarEnabled).toBeFalse();
      expect(window.removeEventListener).toHaveBeenCalled();
    });

    it('should reset the countOfDocument signal and destroy the effect', () => {
      const setSpy = spyOn(mockCoreService.countOfDocument, 'set');
      component.ngOnDestroy();
      expect(setSpy).toHaveBeenCalledWith(false);
    });
  });

  // ======== countOfList (OnPush override) ========
  describe('countOfList', () => {
    beforeEach(() => {
      (component as any).valueData = { PatientOID: 42, FunctionCode: 'OBE' };
    });

    it('should set documentLength from the service using valueData', () => {
      mockDocumentService.documentCount.and.returnValue(of(7));
      component.countOfList();
      expect(mockDocumentService.documentCount).toHaveBeenCalledWith({ PatientOID: 42, FunctionCode: 'OBE' });
      expect(component.documentLength).toBe(7);
    });

    it('should reset the countOfDocument trigger after counting', () => {
      mockDocumentService.documentCount.and.returnValue(of(2));
      mockCoreService.countOfDocument.set(true);
      component.countOfList();
      expect(mockCoreService.countOfDocument()).toBeFalse();
    });

    // The whole point of the override: this component is OnPush, so the base implementation's
    // bare assignment inside subscribe left the "Document list (n)" label stale.
    it('should mark the OnPush view dirty so the toolbar label repaints', () => {
      mockDocumentService.documentCount.and.returnValue(of(3));
      const markSpy = spyOn((component as any).cd, 'markForCheck');
      const detectSpy = spyOn((component as any).cd, 'detectChanges');
      component.countOfList();
      expect(markSpy).toHaveBeenCalled();
      expect(detectSpy).toHaveBeenCalled();
    });
  });

  // ======== storage listener (cross-tab / document-viewer 'doc-updated' broadcast) ========
  describe('storageListener', () => {
    beforeEach(() => {
      (component as any).valueData = { PatientOID: 42, FunctionCode: 'OBE' };
    });

    // The document viewer writes localStorage['doc-updated'] after "Add to document list" → OK.
    // The listener is inherited from ModuleComponent; assert this component honours it.
    it('should refresh the count and flag the list for a doc-updated event', () => {
      const countSpy = spyOn(component, 'countOfList');
      component.storageListener(new StorageEvent('storage', { key: 'doc-updated' }));
      expect(countSpy).toHaveBeenCalled();
      expect(mockCoreService.listOfDocument()).toBeTrue();
    });

    it('should ignore unrelated storage keys', () => {
      const countSpy = spyOn(component, 'countOfList');
      component.storageListener(new StorageEvent('storage', { key: 'something-else' }));
      expect(countSpy).not.toHaveBeenCalled();
    });

    // Regression: ngOnInit used to add a SECOND listener on top of the base constructor's, so every
    // broadcast counted twice.
    it('should not register a duplicate storage listener in ngOnInit', () => {
      const addSpy = window.addEventListener as jasmine.Spy;
      addSpy.calls.reset();
      component.ngOnInit();
      const storageRegistrations = addSpy.calls.allArgs().filter(([evt]) => evt === 'storage');
      expect(storageRegistrations.length).toBe(0);
    });
  });

  // ======== countEffect (constructor effect) ========
  describe('countEffect', () => {
    // The effect delegates to the base commonEffect() rather than re-inlining the trigger check, so
    // this form follows the same document-count path as every other module component.
    it('should delegate to the base commonEffect', () => {
      const commonEffectSpy = spyOn(component, 'commonEffect');
      mockCoreService.countOfDocument.set(true);
      (TestBed as any).flushEffects?.();
      expect(commonEffectSpy).toHaveBeenCalled();
    });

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

  // ======== ngOnInit pill / lock subscriptions ========
  describe('ngOnInit pill and lock subscriptions', () => {
    beforeEach(() => {
      spyOn(component, 'setSecureComments');
      spyOn(component, 'registerForSidebarComments');
    });

    it('should release the lock and cancel when THIS pill is closed', () => {
      component.ngOnInit();
      (component as any).footerItemIndex = 3;
      mockOpenItemsService.pillCloseEvent.next({ id: 3, closeDirtyForm: false });
      expect((component as any).cancelForm).toHaveBeenCalled();
    });

    it('should ignore a pill-close event for a different pill index', () => {
      component.ngOnInit();
      (component as any).cancelForm.calls.reset();
      (component as any).footerItemIndex = 3;
      mockOpenItemsService.pillCloseEvent.next({ id: 99 });
      expect((component as any).cancelForm).not.toHaveBeenCalled();
    });

    it('should clean up every lock id on a bulk close-all', () => {
      component.ngOnInit();
      mockOpenItemsService.lockIdEvent.next([11, 22]);
      expect((component as any).cleanupPage).toHaveBeenCalledWith(11);
      expect((component as any).cleanupPage).toHaveBeenCalledWith(22);
    });
  });

  // ======== registerForSidebarComments — non-string details ignored ========
  describe('registerForSidebarComments non-string details', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
    });

    it('should not patch Comments when the sidebar emits a non-string payload', () => {
      mockSidebarCommentService.getCommentDetails.and.returnValue(of({ some: 'object' } as any));
      component.registerForSidebarComments();
      expect(component.obstetricsForm.get('Comments').value).toBe('');
    });
  });

  // ======== applyLoad — comments in edit mode ========
  describe('applyLoad edit-mode comments', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      (component as any).encounterOID = 100;
      component.functionCode = 'OBE' as any;
      component.isInquiryMode = false;
    });

    it('should set hasOldComments without disabling the form when not inquiry', () => {
      mockQMService.getObstetrics.and.returnValue(
        of({ Data: { ...mockObstetrics, Comments: 'existing note' }, ExtScreenData: null } as any)
      );
      component.getObstetricsFromDB();
      expect(component.hasOldComments).toBeTrue();
      expect(component.obstetricsForm.disabled).toBeFalse();
    });
  });

  // ======== saveForm — additional branches ========
  describe('saveForm additional branches', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      component.obstetrics = { ...mockObstetrics };
      component.functionCode = 'OBE' as any;
      component.obstetricsForm.get('DateOfDelivery').setValue('01/01/2024');
      component.obstetricsForm.get('DeliveryType').setValue({ OID: 1, Code: 'D1', Name: 'V' });
    });

    it('should process invalid save when the child User Fields form is invalid', async () => {
      component.obstetricsOID = 55;
      (component as any).child = {
        theForm: {
          valid: false,
          updateValueAndValidity: jasmine.createSpy('uva'),
          markAsPristine: jasmine.createSpy('map'),
        },
        userFieldsData: () => ({}),
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
      };
      component.disableUserFieldsForm = false;
      component.documentGenerateSelected = 'singleDocument';
      await (component as any).performSaveValidation(false);
      expect((component as any).processInvalidSave).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
      expect(mockQMService.setObstetrics).not.toHaveBeenCalled();
    });

    // finishSave is the synchronous inner save (setObstetrics returns of(...) so its subscribe runs
    // inline) — call it directly rather than through the deferred runSaveForm. runSaveForm awaits
    // macrotasks, and awaiting drains the zone into an application tick that runs this fixture's
    // ngOnInit -> getObstetricsFromDB, which would reset obstetricsOID 0 -> 55 (mockObstetrics.OID)
    // and post a stray Access row before logUpdates ever runs.
    it('should log a Create action for a brand-new record (obstetricsOID 0)', () => {
      component.obstetricsOID = 0;
      (component as any).finishSave(false);
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Create,
        jasmine.anything(),
        jasmine.anything(),
        jasmine.anything()
      );
    });

    // A Modify goes through accessLogApi (a direct addAuditLog post that closes the loop on the
    // existing AccessLogID), NOT through accessLogAdd — which would open a second entry and can
    // silently rewrite the action on a close event (modulecomponent.ts:1138-1140).
    it('should log a Modify action for an existing record', async () => {
      component.obstetricsOID = 55;
      await runSaveForm(false);
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalled();
      expect(component.accessLog.Action).toBe(AccessLogAction.Modify);
      expect((component as any).accessLogAdd).not.toHaveBeenCalledWith(
        AccessLogAction.Modify,
        jasmine.anything(),
        jasmine.anything(),
        jasmine.anything()
      );
    });

    // The audit row is posted BEFORE the save request: accessLogAdd registers its POST on subSink
    // (modulecomponent.ts:1195), which ngOnDestroy tears down (:857), so a row posted from the
    // response handler is cancelled in flight when Save & close navigates away.
    it('should post the audit row before the save request', async () => {
      component.obstetricsOID = 55;
      const order: string[] = [];
      mockAccessLogService.addAuditLog.and.callFake(() => {
        order.push('audit');
        return of(0);
      });
      mockQMService.setObstetrics.and.callFake(() => {
        order.push('save');
        return of(55);
      });
      await runSaveForm(false);
      expect(order).toEqual(['audit', 'save']);
    });

    // A successful save must set AccessLogSaved so closeAccessLog (modulecomponent.ts:1213) does not
    // stack a spurious Cancel row on top of it.
    it('should mark the access log saved after a successful save', async () => {
      component.obstetricsOID = 55;
      await runSaveForm(false);
      expect((component as any).AccessLogSaved).toBeTrue();
    });

    // logUpdates reports the action it posted so the document branch can avoid a duplicate.
    it('should return the action it posted', () => {
      component.obstetricsOID = 0;
      component.formState = undefined;
      expect(component.logUpdates()).toBe(AccessLogAction.Create);
      expect(component.logUpdates()).toBe(AccessLogAction.Modify);
    });

    // A document-generating save on an EXISTING record must post exactly ONE Modify — the pre-save
    // entry already covers it, so the document branch must not post a second.
    // finishSave is called directly (not via runSaveForm): the awaited macrotasks runSaveForm needs
    // would trigger this fixture's ngOnInit -> @ViewChild re-query, replacing the generateDocumentsComponent
    // stub with undefined before the save's document branch runs.
    it('should post only one Modify for a document-generating save on an existing record', () => {
      component.obstetricsOID = 55;
      component.formState = 'Modify';
      component.documentGenerateSelected = 'groupDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      (component as any).finishSave(false);
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    });

    // On a NEW record the pre-save entry is a Create, so the document branch still owes the Modify
    // that stamps the server-assigned OID.
    it('should post a Modify stamped with the new OID for a document-generating create', () => {
      component.obstetricsOID = 0;
      component.formState = undefined;
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      mockQMService.setObstetrics.and.returnValue(of(99));
      (component as any).finishSave(false);
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(component.accessLog.Action).toBe(AccessLogAction.Modify);
      expect(component.accessLog.OID).toBe(99);
      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
    });

    it('should clear the pill dirty flag after a successful save', async () => {
      component.obstetricsOID = 55;
      (component as any).footerItemIndex = 4;
      await runSaveForm(false);
      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith(4, false);
    });

    it('should pull User Fields data from the child into the save payload', async () => {
      component.obstetricsOID = 55;
      const ufData = { RootField: { Fields: [] } };
      (component as any).child = {
        // markAsPristine is required: a successful save clears the child's own dirty state
        // (finishSave -> child.theForm.markAsPristine()), and a stub without it throws inside the
        // save subscription — surfacing as an "error thrown in afterAll", not a test failure.
        theForm: {
          valid: true,
          updateValueAndValidity: jasmine.createSpy('uva'),
          markAsPristine: jasmine.createSpy('map'),
        },
        userFieldsData: () => ufData,
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
      };
      component.disableUserFieldsForm = false;
      await (component as any).performSaveValidation(false);
      expect(component.extScreenData).toBe(ufData as any);
      expect(mockCoreService.cleanupSecureCommentsFrom).toHaveBeenCalledWith(ufData as any);
    });
  });

  // ======== cleanUpSecureCommentBeforeSave (via saveForm) ========
  describe('cleanUpSecureCommentBeforeSave', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      component.obstetrics = { ...mockObstetrics };
      component.obstetricsOID = 55;
      component.obstetricsForm.get('DateOfDelivery').setValue('01/01/2024');
      component.obstetricsForm.get('DeliveryType').setValue({ OID: 1, Code: 'D1', Name: 'V' });
    });

    // Drive performSaveValidation directly (as the other content-asserting save tests do): the public
    // saveForm entry defers the pass across several macrotasks, and awaiting those lets a stray
    // application tick run ngOnInit/getObstetricsFromDB, which replaces obstetricsForm with a fresh
    // record hydrated from the mock (Comments empty). Calling the validation pass directly keeps the
    // form this test populated.
    it('should strip the secure-comment mask before POST when a comment exists', async () => {
      component.obstetricsForm.get('Comments').setValue('secret');
      await (component as any).performSaveValidation(false);
      expect((component as any).prepCommentForSave).toHaveBeenCalledWith('secret');
    });

    it('should leave the comment control untouched when empty', async () => {
      component.obstetricsForm.get('Comments').setValue('');
      await (component as any).performSaveValidation(false);
      expect((component as any).prepCommentForSave).not.toHaveBeenCalled();
    });
  });

  // ======== updateMandatoryFlags ========
  describe('updateMandatoryFlags', () => {
    it('should compute hasMandatoryUserFields from the child data', () => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.extScreenData = { RootField: { Fields: [] } } as any;
      (component as any).child = { userFieldsData: () => ({ RootField: { Fields: [] } }) };
      component.hasMandatory = false;
      (component as any).updateMandatoryFlags();
      // With no mandatory fields, isInvalidUF is reset to false.
      expect(component.isInvalidUF).toBeFalse();
    });

    it('should no-op when there is no extScreenData or child', () => {
      component.extScreenData = null;
      (component as any).child = undefined;
      expect(() => (component as any).updateMandatoryFlags()).not.toThrow();
    });
  });

  // ======== navigateToUserFieldsTab ========
  describe('navigateToUserFieldsTab', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.invalidTabAndFields = new Map();
    });

    it('should activate the User Fields tab and mark it invalid', () => {
      (component as any).formTabs = {
        tabs: [
          { heading: 'General', active: true },
          { heading: 'User Fields', active: false },
        ],
      };
      component.renderedUF = false;
      const nextSpy = spyOn(mockUIControlComponentService.saveOrTabDeferGeneric, 'next');
      (component as any).navigateToUserFieldsTab();
      expect((component as any).formTabs.tabs[1].active).toBeTrue();
      expect(component.invalidTabAndFields.size).toBeGreaterThan(0);
      expect(nextSpy).toHaveBeenCalledWith(false);
    });

    it('should not defer again when User Fields are already rendered', () => {
      (component as any).formTabs = {
        tabs: [{ heading: 'User Fields', active: false }],
      };
      component.renderedUF = true;
      const nextSpy = spyOn(mockUIControlComponentService.saveOrTabDeferGeneric, 'next');
      (component as any).navigateToUserFieldsTab();
      expect(nextSpy).not.toHaveBeenCalled();
    });

    it('should no-op when there are no tabs', () => {
      (component as any).formTabs = undefined;
      expect(() => (component as any).navigateToUserFieldsTab()).not.toThrow();
    });
  });

  // ======== getDataToStore with a child ========
  describe('getDataToStore with child', () => {
    it('should pull User Fields data from the child before storing', () => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      const ufData = { RootField: { Fields: [] } };
      (component as any).child = { userFieldsData: () => ufData };
      const data = (component as any).getDataToStore();
      expect(data.extScreenData).toBe(ufData as any);
    });
  });

  // ======== openNeonatalLookup — modal onHidden ========
  describe('openNeonatalLookup onHidden', () => {
    beforeEach(() => {
      component.obstetricsForm = (component as any).getDefaultObstetricsForm();
      component.theForm = component.obstetricsForm;
      component.obstetricsOID = 55;
      component.isInquiryMode = false;
      (component as any).cd = { markForCheck: jasmine.createSpy('markForCheck') };
    });

    it('should mark for check when the lookup modal is hidden', () => {
      const onHidden = new Subject<void>();
      mockModalService.show.and.returnValue({ onHidden } as any);
      component.addBaby();
      onHidden.next();
      expect((component as any).cd.markForCheck).toHaveBeenCalled();
    });
  });

  // ======== onTabSelect ========
  describe('onTabSelect', () => {
    it('should capture the tab heading when user selects a tab', () => {
      (component as any).isRestoringTab = false;
      const event = { heading: 'User Fields' };
      component.onTabSelect(event);
      expect((component as any).selectedTab).toBe('User Fields');
    });

    it('should not capture tab heading during restoration phase', () => {
      (component as any).isRestoringTab = true;
      (component as any).selectedTab = 'User Fields';
      const event = { heading: 'General' };
      component.onTabSelect(event);
      expect((component as any).selectedTab).toBe('User Fields');
    });

    it('should handle event without heading property', () => {
      (component as any).isRestoringTab = false;
      (component as any).selectedTab = 'General';
      component.onTabSelect({} as any);
      expect((component as any).selectedTab).toBe('General');
    });

    it('should handle null event', () => {
      (component as any).isRestoringTab = false;
      (component as any).selectedTab = 'General';
      component.onTabSelect(null as any);
      expect((component as any).selectedTab).toBe('General');
    });
  });

  // ======== setActiveTab ========
  describe('setActiveTab', () => {
    beforeEach(() => {
      // Mock TabsetComponent with tabs array
      (component as any).formTabs = {
        tabs: [
          { heading: 'General', active: true },
          { heading: 'User Fields', active: false },
        ],
      };
      (component as any).cd = { detectChanges: jasmine.createSpy('detectChanges') };
    });

    it('should activate the selected tab', () => {
      (component as any).selectedTab = 'User Fields';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeFalse();
      expect((component as any).formTabs.tabs[1].active).toBeTrue();
      expect((component as any).activeTabHeading).toBe('User Fields');
      expect((component as any).cd.detectChanges).toHaveBeenCalled();
    });

    it('should do nothing when selectedTab is not set', () => {
      (component as any).selectedTab = '';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeTrue();
      expect((component as any).formTabs.tabs[1].active).toBeFalse();
    });

    it('should do nothing when formTabs is not available', () => {
      (component as any).formTabs = undefined;
      (component as any).selectedTab = 'User Fields';
      expect(() => (component as any).setActiveTab()).not.toThrow();
    });

    it('should do nothing when tabs array is not available', () => {
      (component as any).formTabs = { tabs: undefined };
      (component as any).selectedTab = 'User Fields';
      expect(() => (component as any).setActiveTab()).not.toThrow();
    });

    it('should handle when selectedTab does not match any tab', () => {
      (component as any).selectedTab = 'NonExistentTab';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeFalse();
      expect((component as any).formTabs.tabs[1].active).toBeFalse();
    });

    it('should deactivate all tabs before activating the target tab', () => {
      (component as any).formTabs.tabs[0].active = true;
      (component as any).formTabs.tabs[1].active = true;
      (component as any).selectedTab = 'User Fields';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeFalse();
      expect((component as any).formTabs.tabs[1].active).toBeTrue();
    });
  });

  // ======== ngOnDestroy tab capture ========
  describe('ngOnDestroy tab capture', () => {
    it('should capture active tab before cleanup', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      (component as any).formTabs = {
        tabs: [
          { heading: 'General', active: false },
          { heading: 'User Fields', active: true },
        ],
      };
      component.ngOnDestroy();
      expect((component as any).selectedTab).toBe('User Fields');
    });

    it('should handle when no tab is active', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      (component as any).formTabs = {
        tabs: [
          { heading: 'General', active: false },
          { heading: 'User Fields', active: false },
        ],
      };
      const previousSelectedTab = (component as any).selectedTab;
      component.ngOnDestroy();
      expect((component as any).selectedTab).toBe(previousSelectedTab);
    });

    it('should handle when formTabs is undefined', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      (component as any).formTabs = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  // ======== toggleDocumentSidebar ========
  describe('toggleDocumentSidebar', () => {
    it('should reset GenericUF to null and call super', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'toggleDocumentSidebar');
      const nextSpy = spyOn(mockUIControlComponentService.GenericUF, 'next');
      component.toggleDocumentSidebar();
      expect(nextSpy).toHaveBeenCalledWith(null);
      expect(Object.getPrototypeOf(Object.getPrototypeOf(component)).toggleDocumentSidebar).toHaveBeenCalled();
    });
  });

  // ======== updateTheFlagOnPage ========
  describe('updateTheFlagOnPage', () => {
    it('should set document details with discard cleanup flag', () => {
      (component as any).forDiscard = true;
      component.updateTheFlagOnPage();
      expect(mockSidebarCommentService.setDocumentDetails).toHaveBeenCalledWith({
        discardCleanup: true,
        id: 'sidebarDocument',
      });
    });

    it('should set document details with false when forDiscard is false', () => {
      (component as any).forDiscard = false;
      component.updateTheFlagOnPage();
      expect(mockSidebarCommentService.setDocumentDetails).toHaveBeenCalledWith({
        discardCleanup: false,
        id: 'sidebarDocument',
      });
    });
  });

  // ======== ngAfterViewInit ========
  describe('ngAfterViewInit', () => {
    it('should not call setActiveTab when selectedTab is empty', (done) => {
      const setActiveTabSpy = spyOn(component as any, 'setActiveTab');
      (component as any).selectedTab = '';
      component.ngAfterViewInit();
      setTimeout(() => {
        expect(setActiveTabSpy).not.toHaveBeenCalled();
        expect((component as any).isRestoringTab).toBeFalse();
        done();
      }, 250);
    });

    it('should call setActiveTab when selectedTab is set', (done) => {
      const setActiveTabSpy = spyOn(component as any, 'setActiveTab');
      (component as any).selectedTab = 'General';
      component.ngAfterViewInit();
      setTimeout(() => {
        expect(setActiveTabSpy).toHaveBeenCalled();
        expect((component as any).isRestoringTab).toBeFalse();
        done();
      }, 250);
    });
  });
});
