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
import { ComponentLoaderFactory } from 'ngx-bootstrap/component-loader';
import { PositioningService } from 'ngx-bootstrap/positioning';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { delay } from 'rxjs/operators';

import { AccessLogAction } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MandatoryFieldChecker } from 'src/cm-core/classes/mandatory-field-checker';
import { CMValidators } from 'src/cm-core/classes/validators';
import { AuthenticationService, LockingService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/public-api';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { SurgeryService } from 'src/cm-services/qm/surgery.service';

import { SurgeryTabHeaders } from 'src/cm-model/quality-management';
import { SurgeryComponent } from './surgery.component';

/* eslint-disable @typescript-eslint/no-explicit-any */

// --- stub children (the real ones are declared in the QM module and pull in the whole control library) ---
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

@Component({ selector: 'cm-form-header', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubFormHeaderComponent {
  @Input() title: any;
  @Input() documentLength: any;
  @Input() showHelp: any;
  @Input() helpDocumentKey: any;
}

@Component({ selector: 'cm-form-footer', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubFormFooterComponent {
  @Input() mode: any;
}

@Component({ selector: 'cm-surgery-general-tab', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubGeneralTabComponent {
  @Input() theForm: any;
  @Input() theModel: any;
  @Input() isInquiry: any;
  @Input() submittedInvalid: any;
  @Input() functionCode: any;
  @Input() encounterProcsReadOnly: any;
  @Input() customTableSelection: any;
}

@Component({ selector: 'cm-surgery-times-tab', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubTimesTabComponent {
  @Input() theForm: any;
  @Input() theModel: any;
  @Input() isInquiry: any;
  @Input() submittedInvalid: any;
  @Input() functionCode: any;
}

@Component({ selector: 'cm-surgery-staff-tab', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubStaffTabComponent {
  @Input() theForm: any;
  @Input() theModel: any;
  @Input() isInquiry: any;
  @Input() submittedInvalid: any;
  @Input() functionCode: any;
  @Input() customTableSelection: any;
}

@Component({ selector: 'cm-tab-user-fields', template: '', changeDetection: ChangeDetectionStrategy.Eager,
 standalone: false })
class StubUserFieldsComponent {
  @Input() formRawData: any;
  @Input() isInquiry: any;
  @Input() deferRenderUntilSelected: any;
  @Input() tabIsSelected: any;
}

/**
 * Surgery (SE / SI) parent container — engg-task 7.5.
 *
 * Everything the tabs delegate upward lands here, so this is where the behaviours that can silently
 * corrupt a saved case live:
 *   - three PERSISTED computed Elapsed values written with setValue onto the controls getRawValue()
 *     reads (CF-018 / D-11) — a display-only computed would save blank
 *   - the NNIS re-score's five-operand guard and its per-row Procedure-OID skip, with isICD9 false for
 *     Procedures and true for EncounterProcedures
 *   - `encounterProcsReadOnly` as bHasProcs OR inquiry — two independent conditions (D-13 / CF-014)
 *   - the D-7 out-of-sequence times WARNING (Yes/No), never a blocking validator
 *   - the 4-arg Episode pill key, and `cleanupPage(lockId)` on every exit path (CF-024 / CF-027)
 *   - the verbatim legacy save-failure text on a negative OID
 */
describe('SurgeryComponent', () => {
  let component: SurgeryComponent;
  let fixture: ComponentFixture<SurgeryComponent>;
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
  let mockRulesService: jasmine.SpyObj<RulesService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockCommonPropertiesService: jasmine.SpyObj<CommonPropertiesService>;
  let mockUIControlComponentService: any;
  let mockSidebarCommentService: jasmine.SpyObj<SidebarCommentsService>;
  let mockDocumentService: jasmine.SpyObj<DocumentService>;
  let mockSurgeryService: jasmine.SpyObj<SurgeryService>;
  let mockCaseManagementService: any;
  let newRowSubject: Subject<{ length: number; pTableId: string }>;
  let gridSelectionSubject: Subject<{ event: unknown; gridname: string }>;

  const dictTerm = (OID: number, Code = 'C', Name = 'N') => ({ OID, Code, Name });

  const mockPatient = {
    Info: { PatientOID: 200, Name: 'Doe, Jane', EncStartDate: '2024-01-01', EncType: 'IP' },
  } as any;

  /** the loaded surgery record — episode OID 77 IS the surgery OID at FeatureLevel.Episode. */
  const mockSurgery = () =>
    ({
      OID: 77,
      LockID: 5,
      EncounterOID: 100,
      PatientOID: 200,
      DateOfSurgery: '01/01/2024',
      Surgeon: dictTerm(11, 'DR1', 'Doe'),
      SurgClass: dictTerm(2),
      AnesRisk: dictTerm(3),
      Status: dictTerm(4),
      SurgStartTime: '8:00 AM',
      SurgEndTime: '9:30 AM',
      Procedures: [{ Procedure: dictTerm(21) }],
      EncounterProcedures: [{ Procedure: dictTerm(31) }],
      SurgTeam: [{ Physician: dictTerm(41) }],
      HospSupport: [{ Employee: dictTerm(51) }],
    }) as any;

  const surgeryTuple = () => ({ Data: mockSurgery(), ExtScreenData: null }) as any;

  function makeRoute(functionCode = 'SE'): any {
    return {
      snapshot: {
        paramMap: {
          get: (key: string) => {
            const params: any = {
              FunctionCode: functionCode,
              PatientOID: '200',
              EncounterOID: '100',
              EpisodeOID: '77',
              UserOID: '1',
            };
            return params[key] ?? null;
          },
        },
      },
    };
  }

  async function configure(functionCode = 'SE'): Promise<void> {
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
      'isUserLoggedIn',
      'isFunctionSupported',
    ]);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockAuthService.isUserLoggedIn.and.returnValue(false);
    mockAuthService.isFunctionSupported.and.returnValue(true);
    (mockAuthService as any).loggingOut = false;
    (mockAuthService as any).cmFunctions = {
      getEditFromView: jasmine.createSpy('getEditFromView').and.returnValue('SE'),
    };

    mockPatientService = jasmine.createSpyObj('PatientService', ['getPatDemo', 'setPatient', 'clearPatient']);
    mockPatientService.getPatDemo.and.returnValue(of(mockPatient));
    (mockPatientService as any).expanded = false;
    (mockPatientService as any).patientLookupDetails = new BehaviorSubject<any>(null);

    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    (mockModalService as any).onHidden = new Subject();
    (mockModalService as any).onHide = new Subject();

    mockOpenItemsService = jasmine.createSpyObj('OpenitemsService', [
      'getItem',
      'getItemList',
      'setItemIsDirty',
      'cameFromWorklist',
      'getItemProp',
      'removeItem',
      'getTraversalIndex',
      'getPreviousAvailablePill',
    ]);
    mockOpenItemsService.getTraversalIndex.and.returnValue(0);
    mockOpenItemsService.getPreviousAvailablePill.and.returnValue(0);
    mockOpenItemsService.getItemList.and.returnValue([]);
    mockOpenItemsService.cameFromWorklist.and.returnValue(false);
    mockOpenItemsService.getItemProp.and.returnValue(false);
    (mockOpenItemsService as any).lockIdEvent = new Subject<number[]>();
    (mockOpenItemsService as any).pillCloseEvent = new Subject();
    (mockOpenItemsService as any).getItemByProp = jasmine.createSpy('getItemByProp').and.returnValue(undefined);

    mockLockingService = jasmine.createSpyObj('LockingService', ['lockCheck', 'removeLock']);

    mockCoreService = jasmine.createSpyObj('CoreService', [
      'getSecureComment',
      'setCommonCodes',
      'cleanupSecureCommentsFrom',
      'getSiteParameter',
    ]);
    mockCoreService.getSecureComment.and.returnValue(of({ Secured: false }));
    mockCoreService.getSiteParameter.and.returnValue(of('Y'));
    mockCoreService.countOfDocument = signal(false);
    mockCoreService.listOfDocument = signal(false);

    mockDocumentService = jasmine.createSpyObj('DocumentService', ['documentCount']);
    mockDocumentService.documentCount.and.returnValue(of(0));

    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog', 'setAccessLogAction']);
    mockAccessLogService.addAuditLog.and.returnValue(of(0));

    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getRules']);
    (mockFieldRulesService as any).userFieldLoaded$ = new BehaviorSubject(false);
    (mockFieldRulesService as any).showRules$ = new BehaviorSubject(false);

    mockLoaderService = jasmine.createSpyObj('LoaderService', ['setLoading']);
    (mockLoaderService as any).isLoading = new BehaviorSubject(false);

    mockRulesService = jasmine.createSpyObj('RulesService', [
      'setValidationDisplayStatus',
      'setclikedsaveformStatus',
      'hasMandatoryField',
      'getInterQualValue',
    ]);
    mockRulesService.hasMandatoryField.and.returnValue(false);
    mockRulesService.getInterQualValue.and.returnValue(new Subject<any>());

    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['successToast', 'ErrorToast', 'genericToast']);

    mockCommonPropertiesService = jasmine.createSpyObj('CommonPropertiesService', ['getModuleCPTCopyrightNotice']);
    mockCommonPropertiesService.getModuleCPTCopyrightNotice.and.returnValue(of(''));

    mockUIControlComponentService = {
      GenericUF: new BehaviorSubject(false),
      saveOrTabDeferGeneric: new BehaviorSubject(false),
      formPatchCompleted: signal(false),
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

    mockSurgeryService = jasmine.createSpyObj('SurgeryService', [
      'getSurgery',
      'saveSurgery',
      'buildProcedureLookup',
      'getNnis',
      'getSpecialtyForSurgeon',
      'removeLock',
    ]);
    mockSurgeryService.getSurgery.and.returnValue(of(surgeryTuple()));
    mockSurgeryService.saveSurgery.and.returnValue(of(77) as any);
    mockSurgeryService.buildProcedureLookup.and.returnValue(of(true));
    mockSurgeryService.getNnis.and.returnValue(of('2') as any);
    mockSurgeryService.getSpecialtyForSurgeon.and.returnValue(of(dictTerm(9, 'SP', 'Ortho')) as any);

    newRowSubject = new Subject<{ length: number; pTableId: string }>();
    gridSelectionSubject = new Subject<{ event: unknown; gridname: string }>();
    mockCaseManagementService = {
      getNewRow: () => newRowSubject.asObservable(),
      gridSelection$: gridSelectionSubject.asObservable(),
      updateGridSelection: jasmine.createSpy('updateGridSelection'),
      setNewRow: jasmine.createSpy('setNewRow'),
    };

    await TestBed.configureTestingModule({
      declarations: [
        SurgeryComponent,
        StubSpinnerComponent,
        StubGenerateDocumentsComponent,
        StubFormHeaderComponent,
        StubFormFooterComponent,
        StubGeneralTabComponent,
        StubTimesTabComponent,
        StubStaffTabComponent,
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
        { provide: ActivatedRoute, useValue: makeRoute(functionCode) },
        { provide: BsModalService, useValue: mockModalService },
        { provide: OpenitemsService, useValue: mockOpenItemsService },
        { provide: LockingService, useValue: mockLockingService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: HelpService, useValue: mockHelpService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: RulesService, useValue: mockRulesService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: CommonPropertiesService, useValue: mockCommonPropertiesService },
        { provide: UIControlComponentService, useValue: mockUIControlComponentService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentService },
        { provide: DocumentService, useValue: mockDocumentService },
        { provide: SurgeryService, useValue: mockSurgeryService },
        { provide: CmCaseManagementService, useValue: mockCaseManagementService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SurgeryComponent);
    component = fixture.componentInstance;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    spyOn(mockRouter, 'navigate').and.returnValue(Promise.resolve(true));
    try { spyOn(sessionStorage, 'getItem').and.returnValue(null); } catch { (sessionStorage.getItem as jasmine.Spy).and.returnValue(null); }
    try { spyOn(sessionStorage, 'setItem'); } catch { /* already spied */ }
    try { spyOn(sessionStorage, 'removeItem'); } catch { /* already spied */ }
    try { spyOn(window, 'addEventListener'); } catch { /* already spied */ }
    try { spyOn(window, 'removeEventListener'); } catch { /* already spied */ }

    // base-class members the init/save paths touch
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
    spyOn(component as any, 'countOfList');
    spyOn(component as any, 'setFormStatus');
    spyOn(component as any, 'toggleDocumentSidebar');
  }

  beforeEach(async () => {
    await configure('SE');
  });

  afterEach(() => {
    fixture?.destroy();
  });

  /** run ngOnInit with initializePageTracking suppressed, so the form exists without a load round trip. */
  function initWithoutTracking(): void {
    spyOn(component as any, 'initializePageTracking');
    component.ngOnInit();
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ======== default properties ========
  describe('default properties', () => {
    // Verifies a not-yet-saved case starts at OID 0 — finishSave keys Create-vs-Modify off this.
    it('should default surgeryOID to 0', () => {
      expect(component.surgeryOID).toBe(0);
    });

    // Verifies the bHasProcs lookup starts false, so the Encounter grid is gated until the lookup
    // actually reports procedures (CF-014 — the gate must never default open).
    it('should default hasProcs to false', () => {
      expect(component.hasProcs).toBeFalse();
    });

    // Verifies all four grids start at the no-row-expanded sentinel.
    it('should seed customTableSelection with all four grids collapsed', () => {
      expect(component.customTableSelection).toEqual({
        Procedures: { ID: -1, Status: false },
        EncounterProcedures: { ID: -1, Status: false },
        SurgTeam: { ID: -1, Status: false },
        HospSupport: { ID: -1, Status: false },
      });
    });

    // Verifies the document-picker selection starts null — finishSave branches on `=== null`, so
    // undefined here would route a plain Save down the document flow.
    it('should default documentGenerateSelected to null', () => {
      expect(component.documentGenerateSelected).toBeNull();
    });

    // Verifies the User Fields coordination flags start unrendered/enabled.
    it('should default the User Fields flags', () => {
      expect(component.loadedUserFields).toBeFalse();
      expect(component.renderedUF).toBeFalse();
      expect(component.disableUserFieldsForm).toBeFalse();
      expect(component.isInvalidUF).toBeFalse();
    });

    // Verifies the row builders are constructed for the four grid names the add-row bridge resolves by.
    it('should construct row builders for all four grids', () => {
      expect(typeof component.rowBuilders.Procedures).toBe('function');
      expect(typeof component.rowBuilders.EncounterProcedures).toBe('function');
      expect(typeof component.rowBuilders.SurgTeam).toBe('function');
      expect(typeof component.rowBuilders.HospSupport).toBe('function');
    });
  });

  // ======== ngOnInit ========
  describe('ngOnInit', () => {
    // Verifies the spinner is shown and the single reactive form is built and shared as theForm.
    it('should show the spinner and build the form', () => {
      initWithoutTracking();

      expect(mockSpinner.show).toHaveBeenCalled();
      expect(component.surgeryForm).toBeDefined();
      expect(component.theForm).toBe(component.surgeryForm);
    });

    // Verifies the four route params are read off the snapshot — this app does not use
    // withComponentInputBinding, and the EPISODE OID is a route param at FeatureLevel.Episode.
    it('should read the four route params including the episode OID', () => {
      initWithoutTracking();

      expect(component.functionCode).toBe('SE' as any);
      expect((component as any).patientOID).toBe(200);
      expect((component as any).encounterOID).toBe(100);
      expect((component as any).episodeOID).toBe(77);
    });

    // Verifies SE is entry mode.
    it('should not set inquiry mode for SE', () => {
      initWithoutTracking();

      expect(component.isInquiryMode).toBeFalse();
    });

    // Verifies the shared code context is seeded in the episode/patient/encounter order the base expects.
    it('should set the common codes', () => {
      initWithoutTracking();

      expect(mockCoreService.setCommonCodes).toHaveBeenCalledWith('SE' as any, 77, 200, 100);
    });

    // Verifies the generate-documents context (CF-009) carries the episode OID and the page size.
    it('should build the document moduleInfo from the route context', () => {
      initWithoutTracking();

      expect(component.moduleInfo.functionCode).toBe('SE' as any);
      expect(component.moduleInfo.EncounterOID).toBe('100');
      expect(component.moduleInfo.EpisodeOID).toBe('77');
      expect(component.moduleInfo.PatientOID).toBe('200');
      expect(component.moduleInfo.UserOID).toBe(1);
      expect(component.moduleInfo.PageSize).toBe(5);
    });

    // Verifies the sidebar document list control is added and the storage key includes all four
    // context values — the episode OID is what makes two cases on one encounter distinct.
    it('should add the documentList array and build the 4-part storage key', () => {
      initWithoutTracking();

      expect(component.surgeryForm.get('documentList')).toBeTruthy();
      expect((component as any).storageKey).toBe('SE_200_100_77');
    });

    // Verifies documents are registered against the encounter/episode context, NOT a surgery OID.
    it('should register the document sidebar with a null formOID', () => {
      initWithoutTracking();

      expect((component as any).registerForSidebarDocument).toHaveBeenCalledWith({ formOID: null });
    });

    // Verifies the User Fields engine is switched into generic mode for this form.
    it('should flag the generic User Fields path', () => {
      initWithoutTracking();

      expect(mockUIControlComponentService.GenericUF.value).toBeTrue();
    });

    // Verifies page tracking runs (pill registration + load).
    it('should call initializePageTracking', () => {
      const spy = spyOn(component as any, 'initializePageTracking');

      component.ngOnInit();

      expect(spy).toHaveBeenCalled();
    });

    // Verifies THIS form's pill "X" releases the record (CF-005) — matched by footer item index.
    it('should cancel the form when its own pill close event fires', () => {
      initWithoutTracking();
      (component as any).footerItemIndex = 3;

      (mockOpenItemsService as any).pillCloseEvent.next({ id: 3, closeDirtyForm: true });

      expect((component as any).cancelForm).toHaveBeenCalled();
    });

    // Verifies another pill's close event is ignored, so closing a sibling form does not drop this lock.
    it('should ignore another pill close event', () => {
      initWithoutTracking();
      (component as any).footerItemIndex = 3;

      (mockOpenItemsService as any).pillCloseEvent.next({ id: 9 });

      expect((component as any).cancelForm).not.toHaveBeenCalled();
    });

    // Verifies a grid's expansion event is merged into the per-grid state map without clobbering
    // the other three grids.
    it('should merge a grid expansion event into customTableSelection', () => {
      initWithoutTracking();

      gridSelectionSubject.next({ event: { ID: 2, Status: true }, gridname: 'SurgTeam' });

      expect(component.customTableSelection.SurgTeam).toEqual({ ID: 2, Status: true } as any);
      expect(component.customTableSelection.Procedures).toEqual({ ID: -1, Status: false } as any);
    });

    // Verifies a grid event with no name is ignored rather than writing an undefined key.
    it('should ignore a grid event with no grid name', () => {
      initWithoutTracking();
      const before = { ...component.customTableSelection };

      gridSelectionSubject.next({ event: { ID: 1, Status: true }, gridname: undefined as any });

      expect(component.customTableSelection).toEqual(before as any);
    });

    // Verifies that when pendingClearIsNew is set (a save just succeeded) the next gridSelection$
    // event clears isNew to false on every row in all four arrays and resets the flag — this is
    // what makes a saved row show "Edit X" on re-expand instead of staying in "Add X" mode.
    it('should clear isNew on all four arrays and reset pendingClearIsNew on the next grid event', () => {
      initWithoutTracking();
      // Seed one row per grid via the add-row bridge so each FormGroup gets isNew: true.
      newRowSubject.next({ length: 0, pTableId: 'Procedures' });
      newRowSubject.next({ length: 0, pTableId: 'EncounterProcedures' });
      newRowSubject.next({ length: 0, pTableId: 'SurgTeam' });
      newRowSubject.next({ length: 0, pTableId: 'HospSupport' });
      expect(component.proceduresArray.at(0).get('isNew').value).toBeTrue();

      (component as any).pendingClearIsNew = true;
      gridSelectionSubject.next({ event: { ID: 0, Status: false }, gridname: 'Procedures' });

      expect(component.proceduresArray.at(0).get('isNew').value).toBeFalse();
      expect(component.encounterProceduresArray.at(0).get('isNew').value).toBeFalse();
      expect(component.surgTeamArray.at(0).get('isNew').value).toBeFalse();
      expect(component.hospSupportArray.at(0).get('isNew').value).toBeFalse();
      expect((component as any).pendingClearIsNew).toBeFalse();
    });

    // Verifies a regular grid event (no pending save) does not clear isNew — user-driven
    // expand/collapse must never silently flip a row out of Add mode.
    it('should not clear isNew when pendingClearIsNew is false', () => {
      initWithoutTracking();
      newRowSubject.next({ length: 0, pTableId: 'Procedures' });

      (component as any).pendingClearIsNew = false;
      gridSelectionSubject.next({ event: { ID: 0, Status: true }, gridname: 'Procedures' });

      expect(component.proceduresArray.at(0).get('isNew').value).toBeTrue();
    });

    // Verifies the bulk close-all lock release (CF-024 / CF-027) — SurgerySet never releases the
    // ^MIDSURG lock server-side, so cleanupPage is the ONLY release mechanism.
    it('should release every lock id from the bulk lockIdEvent', () => {
      initWithoutTracking();

      (mockOpenItemsService as any).lockIdEvent.next([11, 12]);

      expect((component as any).cleanupPage).toHaveBeenCalledWith(11);
      expect((component as any).cleanupPage).toHaveBeenCalledWith(12);
    });
  });

  // ======== the form definition ========
  describe('getDefaultSurgeryForm', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies the complete legacy mandatory set at root level is exactly Date + Surgeon.
    it('should make only Date and Surgeon mandatory', () => {
      const form = component.surgeryForm;
      form.patchValue({ DateOfSurgery: '', Surgeon: null });

      expect(form.get('DateOfSurgery').valid).toBeFalse();
      expect(form.get('Surgeon').valid).toBeFalse();
      expect(form.get('Status').valid).toBeTrue();
      expect(form.get('Diagnosis').valid).toBeTrue();
      expect(form.get('ORRoom').valid).toBeTrue();
      expect(form.get('SurgClass').valid).toBeTrue();
      expect(form.get('AnesRisk').valid).toBeTrue();
      expect(form.get('Specialty').valid).toBeTrue();
    });

    // Verifies a populated Date + Surgeon satisfies the mandatory pair (the dictionary validator needs
    // a real term, not just a truthy value).
    it('should accept a populated Date and Surgeon', () => {
      component.surgeryForm.patchValue({ DateOfSurgery: '01/01/2024', Surgeon: dictTerm(11) });

      expect(component.surgeryForm.get('DateOfSurgery').valid).toBeTrue();
      expect(component.surgeryForm.get('Surgeon').valid).toBeTrue();
    });

    // Verifies Diagnosis carries the 600-char legacy cap (codebase-standard divergence D-6).
    it('should cap Diagnosis at 600 characters', () => {
      const ctrl = component.surgeryForm.get('Diagnosis');

      ctrl.setValue('x'.repeat(600));
      expect(ctrl.valid).toBeTrue();

      ctrl.setValue('x'.repeat(601));
      expect(ctrl.errors?.maxlength).toBeTruthy();
    });

    // Verifies all six user-entered time fields and all three PERSISTED elapsed controls exist —
    // the elapsed ones are real controls the save payload reads, not display-only computeds (D-11).
    it('should declare the six time fields and the three persisted elapsed controls', () => {
      for (const name of [
        'PatientTimeIn',
        'PatientTimeOut',
        'AnesStartTime',
        'AnesEndTime',
        'SurgStartTime',
        'SurgEndTime',
        'PatientTimeTotal',
        'AnesTime',
        'SurgTime',
      ]) {
        expect(component.surgeryForm.get(name)).toBeTruthy();
      }
    });

    // Verifies the elapsed controls have no validators — they are computed, so a validator here could
    // block a save legacy allowed.
    it('should attach no validators to the elapsed controls', () => {
      for (const name of ['PatientTimeTotal', 'AnesTime', 'SurgTime']) {
        component.surgeryForm.get(name).setValue('');
        expect(component.surgeryForm.get(name).valid).toBeTrue();
      }
    });

    // Verifies the four child arrays exist and start empty — they are GROWN in onAssignedField before
    // patchValue, never patched into existence (CF-016).
    it('should declare the four child form arrays empty', () => {
      expect(component.proceduresArray.length).toBe(0);
      expect(component.encounterProceduresArray.length).toBe(0);
      expect(component.surgTeamArray.length).toBe(0);
      expect(component.hospSupportArray.length).toBe(0);
    });
  });

  // ======== initializePageTracking ========
  describe('initializePageTracking', () => {
    // Verifies the fresh-launch path loads the case (and the procedure lookup) rather than restoring.
    it('should load the surgery on a fresh launch', () => {
      const loadSpy = spyOn(component, 'loadSurgery');
      component.ngOnInit();

      expect(loadSpy).toHaveBeenCalled();
    });

    // Verifies the patient header is fetched when a patient context exists but no patient is cached.
    it('should clear and refetch the patient on a fresh launch', () => {
      spyOn(component, 'loadSurgery');
      component.ngOnInit();

      expect(mockPatientService.clearPatient).toHaveBeenCalled();
      expect(mockPatientService.getPatDemo).toHaveBeenCalledWith(200, 100);
    });

    // Verifies the pill is registered against the 4-part EPISODE key (functionCode|patient|encounter|
    // episode) and the route derived from it — a 3-arg encounter-level key would collide across cases.
    it('should register the pill with the 4-part episode key and matching route', () => {
      spyOn(component, 'loadSurgery');
      component.ngOnInit();

      const params = (component as any).getOrInitializePill.calls.mostRecent().args[0];
      expect(params.componentKey).toBe('SE|200|100|77');
      expect(params.Route).toBe('/qualitymanagement/surgery/SE/200/100/77');
    });

    // Verifies the pill name falls back to 'Surgery' when the favorites list has no display name.
    it('should fall back to the Surgery pill name', () => {
      spyOn(component, 'loadSurgery');
      spyOn(component['careManagementFunctions'], 'getFavoriteListDataForItem').and.returnValue(null);
      component.ngOnInit();

      expect((component as any).getOrInitializePill.calls.mostRecent().args[0].Name).toBe('Surgery');
    });

    // Verifies the restore path rehydrates the case from the pill store and does NOT re-hit the API —
    // a reload here would discard the user's unsaved edits.
    it('should restore from the pill store without reloading', () => {
      const loadSpy = spyOn(component, 'loadSurgery');
      (component as any).getOrInitializePill.and.returnValue(true);
      (component as any).getStoredData.and.returnValue({
        functionCode: 'SE',
        isInquiryMode: false,
        encounterOID: 100,
        patientOID: 200,
        episodeOID: 77,
        theData: mockSurgery(),
        hasProcs: true,
        expandedRows: {
          Procedures: { ID: 1, Status: true },
          EncounterProcedures: { ID: -1, Status: false },
          SurgTeam: { ID: -1, Status: false },
          HospSupport: { ID: -1, Status: false },
        },
        renderedUf: true,
      } as any);

      component.ngOnInit();

      expect(loadSpy).not.toHaveBeenCalled();
      expect(component.surgeryOID).toBe(77);
      expect(component.hasProcs).toBeTrue();
      expect(component.storedRenderedUf).toBeTrue();
      expect(component.customTableSelection.Procedures).toEqual({ ID: 1, Status: true } as any);
      expect((component as any).assignFields).toHaveBeenCalledWith(true);
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    // Verifies a restored record with mandatory user-field rules re-opens invalid, so the UF gate is
    // not lost across a pill restore.
    it('should mark the User Fields invalid on restore when mandatory UF rules were pending', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      (component as any).getStoredData.and.returnValue({
        functionCode: 'SE',
        theData: mockSurgery(),
        hasMandatoryUserFieldsRules: true,
      } as any);

      component.ngOnInit();

      expect(component.isInvalidUF).toBeTrue();
    });
  });

  // ======== loadSurgery ========
  describe('loadSurgery', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies the procedure lookup is built alongside the record load — bHasProcs must be known
    // BEFORE the Encounter grid binds (CF-014), which is why they are forkJoin'd.
    it('should build the procedure lookup and load the case together', () => {
      component.loadSurgery();

      expect(mockSurgeryService.buildProcedureLookup).toHaveBeenCalledWith(100, 77);
      expect(mockSurgeryService.getSurgery).toHaveBeenCalledWith(100, 77, 'SE' as any);
      expect(component.hasProcs).toBeTrue();
      expect(component.surgeryOID).toBe(77);
      expect(component.theData).toBe(component.surgery as any);
    });

    // Verifies a false lookup result gates the Encounter grid.
    it('should leave hasProcs false when the lookup reports no procedures', () => {
      mockSurgeryService.buildProcedureLookup.and.returnValue(of(false));

      component.loadSurgery();

      expect(component.hasProcs).toBeFalse();
    });

    // Verifies a NEW case (SurgeryGet returns nothing) lands on OID 0 rather than throwing.
    it('should treat a missing Data payload as a new case', () => {
      mockSurgeryService.getSurgery.and.returnValue(of({ Data: null } as any));

      component.loadSurgery();

      expect(component.surgeryOID).toBe(0);
      expect(component.surgery).toEqual({} as any);
    });

    // Verifies the User Fields screen is flagged loaded only when the tuple actually carries one.
    it('should flag the User Fields loaded when the tuple carries an ExtScreenData root', () => {
      mockSurgeryService.getSurgery.and.returnValue(
        of({ Data: mockSurgery(), ExtScreenData: { RootField: { Fields: [] } } } as any)
      );

      component.loadSurgery();

      expect(component.loadedUserFields).toBeTrue();
      expect(component.extScreenData).toBeTruthy();
    });

    // Verifies no UF screen means the tab stays unrendered.
    it('should not flag the User Fields loaded without an ExtScreenData root', () => {
      component.loadSurgery();

      expect(component.loadedUserFields).toBeFalse();
    });

    // Verifies fields are assigned as a FRESH load (not a storage restore) and the spinner clears.
    it('should assign fields as a fresh load and hide the spinner', () => {
      component.loadSurgery();

      expect((component as any).assignFields).toHaveBeenCalledWith(false);
      expect(mockSpinner.hide).toHaveBeenCalled();
    });

    // Verifies a load failure goes through the shared critical-error path rather than leaving a
    // half-populated form.
    it('should route a load failure to handleCriticalError', () => {
      mockSurgeryService.getSurgery.and.returnValue(throwError(() => new Error('boom')));

      component.loadSurgery();

      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', jasmine.any(Error));
    });
  });

  // ======== onAssignedField / buildArray ========
  describe('onAssignedField', () => {
    beforeEach(() => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      component.surgeryOID = 77;
    });

    // Verifies every child array is grown to the saved row count BEFORE patchValue, so the saved rows
    // have somewhere to land (CF-016 — patchValue silently drops rows into a zero-length array).
    it('should grow all four arrays before patching', () => {
      (component as any).onAssignedField(false);

      expect(component.proceduresArray.length).toBe(1);
      expect(component.encounterProceduresArray.length).toBe(1);
      expect(component.surgTeamArray.length).toBe(1);
      expect(component.hospSupportArray.length).toBe(1);
      expect(component.proceduresArray.at(0).get('Procedure').value).toEqual(dictTerm(21));
    });

    // Verifies a second assign does not stack duplicate rows — the arrays are reset first, which is
    // what makes a pill restore or a reload idempotent.
    it('should not stack duplicate rows on a second assign', () => {
      (component as any).onAssignedField(false);
      (component as any).onAssignedField(false);

      expect(component.proceduresArray.length).toBe(1);
    });

    // Verifies empty rows (key-field OID 0) are dropped on a FRESH API load — legacy does not render
    // the server's trailing blank row.
    it('should drop key-field-empty rows on a fresh load', () => {
      const newSurgery = mockSurgery();
      newSurgery.Procedures = [{ Procedure: dictTerm(21) }, { Procedure: dictTerm(0) }] as any;
      component.surgery = newSurgery;
      component.theData = newSurgery;

      (component as any).onAssignedField(false);

      expect(component.proceduresArray.length).toBe(1);
      expect(component.proceduresArray.at(0).get('Procedure').value.OID).toBe(21);
    });

    // Verifies the same empty rows are PRESERVED on a pill restore — they are half-typed user rows
    // there, not server padding.
    it('should preserve key-field-empty rows on a pill restore', () => {
      component.surgery.Procedures = [{ Procedure: dictTerm(0) }, { Procedure: dictTerm(21) }] as any;

      (component as any).onAssignedField(true);

      expect(component.proceduresArray.length).toBe(2);
    });

    // Verifies the two context keys SurgerySet needs are seeded even on a new (zeroed) record.
    it('should seed EncounterOID and PatientOID onto the form', () => {
      (component as any).onAssignedField(false);

      expect(component.surgeryForm.get('EncounterOID').value).toBe(100);
      expect(component.surgeryForm.get('PatientOID').value).toBe(200);
    });

    // Verifies the elapsed values are recomputed on load (legacy recalculates on load), so an existing
    // case shows its Elapsed values without the user touching a time field.
    it('should recompute the elapsed values on load', () => {
      (component as any).onAssignedField(false);

      expect(component.surgeryForm.get('SurgTime').value).toBe('01:30');
    });

    // Verifies contention is ANNOUNCED, not silently degraded: a loaded record that came back with
    // LockID 0 surfaces LockMessage and drops to read-only.
    it('should announce a lost lock and force read-only', () => {
      component.surgery.LockID = 0;
      component.surgery.LockMessage = 'In use by SMITH';
      component.theData = component.surgery;
      const msgSpy = spyOn(component as any, 'openMessage');

      (component as any).onAssignedField(false);

      expect(msgSpy).toHaveBeenCalled();
      expect(msgSpy.calls.mostRecent().args[1]).toContain('In use by SMITH');
      expect(msgSpy.calls.mostRecent().args[1]).toContain('opened as read-only');
      expect(component.isInquiryMode).toBeTrue();
    });

    // Verifies a generic fallback message when the server sent no LockMessage — the user is told
    // something either way (the silent-read-only failure mode).
    it('should fall back to a generic in-use message when LockMessage is empty', () => {
      component.surgery.LockID = 0;
      component.surgery.LockMessage = '';
      component.theData = component.surgery;
      const msgSpy = spyOn(component as any, 'openMessage');

      (component as any).onAssignedField(false);

      expect(msgSpy.calls.mostRecent().args[1]).toContain('in use by another user');
    });

    // Verifies the announcement is suppressed on a pill restore — the user already saw it on load.
    it('should not re-announce the lock on a pill restore', () => {
      component.surgery.LockID = 0;
      component.theData = component.surgery;
      const msgSpy = spyOn(component as any, 'openMessage');

      (component as any).onAssignedField(true);

      expect(msgSpy).not.toHaveBeenCalled();
    });

    // Verifies a NEW record (OID 0) with LockID 0 is not mistaken for contention — there is no record
    // to lock yet.
    it('should not force read-only for a new record', () => {
      component.surgeryOID = 0;
      component.surgery.LockID = 0;
      component.theData = component.surgery;
      const msgSpy = spyOn(component as any, 'openMessage');

      (component as any).onAssignedField(false);

      expect(msgSpy).not.toHaveBeenCalled();
      expect(component.isInquiryMode).toBeFalse();
    });

    // Verifies inquiry mode disables the whole form and the User Fields, and releases the lock the
    // server may have handed out — SI must never hold ^MIDSURG.
    it('should disable the form and release the lock in inquiry mode', () => {
      component.isInquiryMode = true;

      (component as any).onAssignedField(false);

      expect(component.surgeryForm.disabled).toBeTrue();
      expect(component.disableUserFieldsForm).toBeTrue();
      expect(mockLockingService.removeLock).toHaveBeenCalledWith(5);
    });

    // Verifies an Access audit entry is written on a fresh load for BOTH existing and new records
    // (the OID gate was removed to fix Access Log matrix rows 1-2).
    it('should log an Access entry for an existing record on a fresh load', () => {
      (component as any).onAssignedField(false);

      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Access,
        jasmine.anything(),
        'SE' as any,
        component.surgery
      );
    });

    // Verifies Access is also logged for a new record on a fresh load — the matrix expects it.
    it('should log Access on a fresh load for a new record', () => {
      component.surgeryOID = 0;
      (component as any).accessLogAdd.calls.reset();

      (component as any).onAssignedField(false);

      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Access,
        jasmine.anything(),
        'SE' as any,
        component.surgery
      );
    });

    // Verifies no Access entry on a restore (it would double-count).
    it('should not log Access on a restore', () => {
      (component as any).onAssignedField(true);
      expect((component as any).accessLogAdd).not.toHaveBeenCalled();
    });
  });

  // ======== encounterProcsReadOnly (D-13 / CF-014) ========
  describe('encounterProcsReadOnly', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies the gate closes when the session procedure lookup found nothing, even in ENTRY mode —
    // bHasProcs is a condition independent of inquiry (CF-014).
    it('should be read-only in entry mode when the lookup found no procedures', () => {
      component.isInquiryMode = false;
      component.hasProcs = false;

      expect(component.encounterProcsReadOnly).toBeTrue();
    });

    // Verifies the grid is editable only when entry mode AND the lookup succeeded.
    it('should be editable in entry mode when the lookup found procedures', () => {
      component.isInquiryMode = false;
      component.hasProcs = true;

      expect(component.encounterProcsReadOnly).toBeFalse();
    });

    // Verifies inquiry closes the gate regardless of the lookup.
    it('should be read-only in inquiry mode even when the lookup succeeded', () => {
      component.isInquiryMode = true;
      component.hasProcs = true;

      expect(component.encounterProcsReadOnly).toBeTrue();
    });
  });

  // ======== add-row bridge ========
  describe('addNewEntry', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies the shared grid's add-row event resolves the row builder by pTableId — the bridge
    // contract is pTableParam.id === form-array name === row-builder method name.
    it('should push a row built by the named row builder', () => {
      newRowSubject.next({ length: 0, pTableId: 'SurgTeam' });

      expect(component.surgTeamArray.length).toBe(1);
      expect(component.surgeryForm.dirty).toBeTrue();
    });

    // Verifies each of the four grids can add through the same bridge.
    it('should add a row to each of the four grids', () => {
      newRowSubject.next({ length: 0, pTableId: 'Procedures' });
      newRowSubject.next({ length: 0, pTableId: 'EncounterProcedures' });
      newRowSubject.next({ length: 0, pTableId: 'HospSupport' });

      expect(component.proceduresArray.length).toBe(1);
      expect(component.encounterProceduresArray.length).toBe(1);
      expect(component.hospSupportArray.length).toBe(1);
    });

    // Verifies an unknown grid name is ignored — this bridge is global, so ANOTHER form's add-row
      // event reaches this subscriber and must not push a row here.
    it('should ignore an add-row event for an unknown grid', () => {
      newRowSubject.next({ length: 0, pTableId: 'SomeOtherFormsGrid' });

      expect(component.surgeryForm.dirty).toBeFalse();
      expect(component.proceduresArray.length).toBe(0);
    });
  });

  // ======== recalcAllElapsed (CF-018 / D-11) ========
  describe('recalcAllElapsed', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies all three elapsed values are written onto the PERSISTED controls, so getRawValue()
    // carries them into the save payload rather than saving blank.
    it('should write all three elapsed values onto the form controls', () => {
      component.surgeryForm.patchValue({
        PatientTimeIn: '7:00 AM',
        PatientTimeOut: '10:00 AM',
        AnesStartTime: '7:30 AM',
        AnesEndTime: '9:45 AM',
        SurgStartTime: '8:00 AM',
        SurgEndTime: '9:30 AM',
      });

      component.recalcAllElapsed();

      expect(component.surgeryForm.get('PatientTimeTotal').value).toBe('03:00');
      expect(component.surgeryForm.get('AnesTime').value).toBe('02:15');
      expect(component.surgeryForm.get('SurgTime').value).toBe('01:30');
    });

    // Verifies the computed value survives into the RAW payload — a `disabled` elapsed control would
    // be stripped from value() and silently persist blank in legacy.
    it('should keep the elapsed values in the raw save payload', () => {
      component.surgeryForm.patchValue({ SurgStartTime: '8:00 AM', SurgEndTime: '9:30 AM' });

      component.recalcAllElapsed();

      expect(component.surgeryForm.getRawValue().SurgTime).toBe('01:30');
    });

    // Verifies an incomplete pair yields an empty elapsed rather than a stale or NaN value.
    it('should blank the elapsed value when a time is missing', () => {
      component.surgeryForm.get('SurgTime').setValue('1:30');
      component.surgeryForm.patchValue({ SurgStartTime: '8:00 AM', SurgEndTime: '' });

      component.recalcAllElapsed();

      expect(component.surgeryForm.get('SurgTime').value).toBeFalsy();
    });

    // Verifies a cross-midnight case rolls forward a day instead of producing a negative elapsed.
    it('should handle a cross-midnight pair', () => {
      component.surgeryForm.patchValue({ SurgStartTime: '11:30 PM', SurgEndTime: '1:00 AM' });

      component.recalcAllElapsed();

      expect(component.surgeryForm.get('SurgTime').value).toBe('01:30');
    });

    // Verifies the recalculation does not fire valueChanges — an emit here would re-enter the tabs'
    // change handlers and loop.
    it('should not emit value changes while recomputing', () => {
      const spy = jasmine.createSpy('valueChanges');
      component.surgeryForm.get('SurgTime').valueChanges.subscribe(spy);

      component.surgeryForm.patchValue({ SurgStartTime: '8:00 AM', SurgEndTime: '9:30 AM' });
      component.recalcAllElapsed();

      expect(spy).not.toHaveBeenCalled();
    });
  });

  // ======== recalcAllNnisRows / scoreGrid ========
  describe('recalcAllNnisRows', () => {
    beforeEach(async () => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      component.surgeryOID = 77;
      (component as any).onAssignedField(false);
      // await to drain the void recalcAllNnisRows() microtasks fired inside onAssignedField
      await component.recalcAllNnisRows();
      mockSurgeryService.getNnis.calls.reset();
    });

    // Verifies BOTH grids are scored, with isICD9 false for Surgery Procedures and true for Encounter
    // Procedures — the flag selects which code set the server scores against.
    it('should score both grids with the correct isICD9 flag', async () => {
      await component.recalcAllNnisRows();

      expect(mockSurgeryService.getNnis).toHaveBeenCalledWith('01:30', 21, 3, 2, 4, false);
      expect(mockSurgeryService.getNnis).toHaveBeenCalledWith('01:30', 31, 3, 2, 4, true);
    });

    // Verifies the returned score is written onto each grid's own score control.
    it('should write the score onto each grid score control', async () => {
      await component.recalcAllNnisRows();

      expect(component.proceduresArray.at(0).get('NnisRiskFactor').value).toBe('2');
      expect(component.encounterProceduresArray.at(0).get('NhsnScore').value).toBe('2');
    });

    // Verifies the guard skips the server call and BLANKS the score when the Surgery elapsed is empty.
    it('should blank the score and skip the call when the elapsed time is empty', async () => {
      // drain the fire-and-forget score onAssignedField queued in beforeEach, so its late setValue('2')
      // cannot overwrite the blank we assert below.
      await Promise.resolve();
      component.proceduresArray.at(0).get('NnisRiskFactor').setValue('3');
      component.surgeryForm.get('SurgTime').setValue('');

      await component.recalcAllNnisRows();

      expect(mockSurgeryService.getNnis).not.toHaveBeenCalled();
      expect(component.proceduresArray.at(0).get('NnisRiskFactor').value).toBe('');
    });

    // Verifies Anesthesia Risk is part of the same guard.
    it('should skip scoring when the anesthesia risk is unset', async () => {
      component.surgeryForm.get('AnesRisk').setValue(dictTerm(0));

      await component.recalcAllNnisRows();

      expect(mockSurgeryService.getNnis).not.toHaveBeenCalled();
    });

    // Verifies Surgery Class is part of the same guard.
    it('should skip scoring when the surgery class is unset', async () => {
      component.surgeryForm.get('SurgClass').setValue(dictTerm(0));

      await component.recalcAllNnisRows();

      expect(mockSurgeryService.getNnis).not.toHaveBeenCalled();
    });

    // Verifies Patient Status is NOT part of the guard — legacy passes it through unguarded, so a
    // blank Status must still score (a fourth guard operand here would silently stop scoring).
    it('should still score when the patient status is unset', async () => {
      component.surgeryForm.get('Status').setValue(null);

      await component.recalcAllNnisRows();

      expect(mockSurgeryService.getNnis).toHaveBeenCalledWith('01:30', 21, 3, 2, 0, false);
    });

    // Verifies a row whose Procedure is empty is skipped INDIVIDUALLY — one blank row must not stop
    // the other rows from scoring.
    it('should skip only the rows whose procedure is empty', async () => {
      component.proceduresArray.at(0).get('Procedure').setValue(dictTerm(0));

      await component.recalcAllNnisRows();

      expect(mockSurgeryService.getNnis).toHaveBeenCalledTimes(1);
      expect(mockSurgeryService.getNnis).toHaveBeenCalledWith('01:30', 31, 3, 2, 4, true);
    });

    // Verifies the promise resolves only after every row's score has landed — the save path awaits
    // this so getRawValue() serializes the final values, not '' (CF-018).
    it('should resolve only after every score has been written', async () => {
      const scores = new Subject<string>();
      mockSurgeryService.getNnis.and.returnValue(scores.asObservable() as any);
      let settled = false;

      const pending = component.recalcAllNnisRows().then(() => (settled = true));
      expect(settled).toBeFalse();

      scores.next('4');
      scores.complete();
      await pending;

      expect(settled).toBeTrue();
      expect(component.proceduresArray.at(0).get('NnisRiskFactor').value).toBe('4');
    });

    // Verifies an empty grid resolves without calling the server.
    it('should resolve without any call when both grids are empty', async () => {
      (component.surgeryForm.get('Procedures') as UntypedFormArray).clear();
      (component.surgeryForm.get('EncounterProcedures') as UntypedFormArray).clear();

      await component.recalcAllNnisRows();

      expect(mockSurgeryService.getNnis).not.toHaveBeenCalled();
    });
  });

  // ======== child-emitted recalculations ========
  describe('onTimeChanged', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies a time edit recomputes elapsed AND re-scores — SurgTime is the first NNIS argument, so
    // a changed time changes the score.
    it('should recompute the elapsed values and re-score NNIS', () => {
      const elapsedSpy = spyOn(component, 'recalcAllElapsed');
      const nnisSpy = spyOn(component, 'recalcAllNnisRows').and.returnValue(Promise.resolve());

      component.onTimeChanged();

      expect(elapsedSpy).toHaveBeenCalled();
      expect(nnisSpy).toHaveBeenCalled();
    });
  });

  describe('onNnisInputChanged', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies an operand change re-scores WITHOUT recomputing elapsed (no time changed).
    it('should re-score NNIS without recomputing elapsed', () => {
      const elapsedSpy = spyOn(component, 'recalcAllElapsed');
      const nnisSpy = spyOn(component, 'recalcAllNnisRows').and.returnValue(Promise.resolve());

      component.onNnisInputChanged();

      expect(nnisSpy).toHaveBeenCalled();
      expect(elapsedSpy).not.toHaveBeenCalled();
    });
  });

  describe('onProcedureChanged', () => {
    beforeEach(() => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      (component as any).onAssignedField(false);
      spyOn(component, 'recalcAllNnisRows').and.returnValue(Promise.resolve());
    });

    // Verifies a procedure pick re-scores that row's grid.
    it('should re-score NNIS after a procedure pick', () => {
      component.onProcedureChanged({ grid: 'Procedures', index: 0 });

      expect(component.recalcAllNnisRows).toHaveBeenCalled();
    });

    // Verifies the duplicate guard is applied to Encounter Procedures ONLY — legacy permits duplicates
    // in the Surgery Procedures grid, so guarding both would reject data legacy accepts.
    it('should reject a duplicate in the Encounter grid', () => {
      const msgSpy = spyOn(component as any, 'openMessage');
      component.encounterProceduresArray.push(component.rowBuilders.EncounterProcedures({ Procedure: dictTerm(31) }, 1));

      component.onProcedureChanged({ grid: 'EncounterProcedures', index: 1 });

      expect(component.encounterProceduresArray.at(1).get('Procedure').value).toEqual({ OID: 0, Code: '', Name: '' });
      expect(msgSpy).toHaveBeenCalledWith('Surgery', 'Duplicate procedures are not allowed.', jasmine.anything());
    });

    // Verifies the SAME duplicate is permitted in the Surgery Procedures grid.
    it('should permit a duplicate in the Surgery Procedures grid', () => {
      const msgSpy = spyOn(component as any, 'openMessage');
      component.proceduresArray.push(component.rowBuilders.Procedures({ Procedure: dictTerm(21) }, 1));

      component.onProcedureChanged({ grid: 'Procedures', index: 1 });

      expect(component.proceduresArray.at(1).get('Procedure').value.OID).toBe(21);
      expect(msgSpy).not.toHaveBeenCalled();
    });

    // Verifies a distinct procedure in the Encounter grid is kept.
    it('should keep a distinct procedure in the Encounter grid', () => {
      const msgSpy = spyOn(component as any, 'openMessage');
      component.encounterProceduresArray.push(component.rowBuilders.EncounterProcedures({ Procedure: dictTerm(32) }, 1));

      component.onProcedureChanged({ grid: 'EncounterProcedures', index: 1 });

      expect(component.encounterProceduresArray.at(1).get('Procedure').value.OID).toBe(32);
      expect(msgSpy).not.toHaveBeenCalled();
    });

    // Verifies a cleared row is not compared against the other rows — many rows can be empty at once,
    // and OID 0 must never be treated as a duplicate of another OID 0.
    it('should not treat a cleared row as a duplicate', () => {
      const msgSpy = spyOn(component as any, 'openMessage');
      component.encounterProceduresArray.at(0).get('Procedure').setValue(dictTerm(0));
      component.encounterProceduresArray.push(component.rowBuilders.EncounterProcedures({ Procedure: dictTerm(0) }, 1));

      component.onProcedureChanged({ grid: 'EncounterProcedures', index: 1 });

      expect(msgSpy).not.toHaveBeenCalled();
    });
  });

  // ======== onSurgeonChanged ========
  describe('onSurgeonChanged', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies the Specialty prefill happens only when the site parameter is on, and the returned term
    // is written and marked dirty so it saves.
    it('should prefill the specialty when the site parameter is on', () => {
      component.surgeryForm.get('Surgeon').setValue(dictTerm(11));

      component.onSurgeonChanged();

      expect(mockCoreService.getSiteParameter).toHaveBeenCalledWith('SURG-DEFAULT SPECIALTY FROM PHYS');
      expect(mockSurgeryService.getSpecialtyForSurgeon).toHaveBeenCalledWith(11);
      expect(component.surgeryForm.get('Specialty').value).toEqual(dictTerm(9, 'SP', 'Ortho'));
      expect(component.surgeryForm.get('Specialty').dirty).toBeTrue();
    });

    // Verifies the parameter is matched case-insensitively (legacy stores 'y' or 'Y').
    it('should accept a lower-case Y site parameter', () => {
      mockCoreService.getSiteParameter.and.returnValue(of('y'));
      component.surgeryForm.get('Surgeon').setValue(dictTerm(11));

      component.onSurgeonChanged();

      expect(mockSurgeryService.getSpecialtyForSurgeon).toHaveBeenCalled();
    });

    // Verifies the prefill is skipped when the site parameter is off — the specialty stays blank.
    it('should not prefill when the site parameter is off', () => {
      mockCoreService.getSiteParameter.and.returnValue(of('N'));
      component.surgeryForm.get('Surgeon').setValue(dictTerm(11));

      component.onSurgeonChanged();

      expect(mockSurgeryService.getSpecialtyForSurgeon).not.toHaveBeenCalled();
      expect(component.surgeryForm.get('Specialty').value).toBeNull();
    });

    // Verifies a specialty the user already chose is NEVER overwritten.
    it('should never overwrite an existing specialty', () => {
      component.surgeryForm.get('Surgeon').setValue(dictTerm(11));
      component.surgeryForm.get('Specialty').setValue(dictTerm(4, 'EXIST', 'Existing'));

      component.onSurgeonChanged();

      expect(mockCoreService.getSiteParameter).not.toHaveBeenCalled();
      expect(component.surgeryForm.get('Specialty').value.OID).toBe(4);
    });

    // Verifies clearing the surgeon does not trigger a lookup.
    it('should do nothing when the surgeon is cleared', () => {
      component.surgeryForm.get('Surgeon').setValue(dictTerm(0));

      component.onSurgeonChanged();

      expect(mockCoreService.getSiteParameter).not.toHaveBeenCalled();
    });

    // Verifies an empty lookup result leaves the specialty untouched rather than writing a zero term.
    it('should leave the specialty untouched when the lookup returns nothing', () => {
      mockSurgeryService.getSpecialtyForSurgeon.and.returnValue(of(dictTerm(0)) as any);
      component.surgeryForm.get('Surgeon').setValue(dictTerm(11));

      component.onSurgeonChanged();

      expect(component.surgeryForm.get('Specialty').value).toBeNull();
    });
  });

  // ======== documents / user fields ========
  describe('documentListToast', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies an empty document list warns instead of opening an empty sidebar.
    it('should warn when there are no documents', () => {
      component.documentLength = 0;

      component.documentListToast();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'No documents to display',
        'No documents have been added to the document list.',
        'warning'
      );
      expect((component as any).toggleDocumentSidebar).not.toHaveBeenCalled();
    });

    // Verifies a populated list opens the sidebar.
    it('should open the sidebar when documents exist', () => {
      component.documentLength = 2;

      component.documentListToast();

      expect((component as any).toggleDocumentSidebar).toHaveBeenCalled();
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });
  });

  // ======== countOfList (OnPush override) ========
  // configure() blanket-spies countOfList (line ~391) so unrelated tests don't trigger a real
  // documentCount() call; restore the real implementation here to exercise it directly.
  describe('countOfList', () => {
    beforeEach(() => {
      initWithoutTracking();
      (component.countOfList as jasmine.Spy).and.callThrough();
      (component as any).valueData = { PatientOID: 42, FunctionCode: 'SE' };
    });

    it('should set documentLength from the service using valueData', () => {
      mockDocumentService.documentCount.and.returnValue(of(7));
      component.countOfList();
      expect(mockDocumentService.documentCount).toHaveBeenCalledWith({ PatientOID: 42, FunctionCode: 'SE' });
      expect(component.documentLength).toBe(7);
    });

    it('should reset the countOfDocument trigger after counting', () => {
      mockDocumentService.documentCount.and.returnValue(of(2));
      mockCoreService.countOfDocument.set(true);
      component.countOfList();
      expect(mockCoreService.countOfDocument()).toBeFalse();
    });

    // The whole point of the override: this component is OnPush, so the base implementation's
    // bare assignment inside subscribe left the "Document list (n)" label stale until an unrelated
    // interaction happened to dirty the view.
    it('should mark the OnPush view dirty so the toolbar label repaints', () => {
      mockDocumentService.documentCount.and.returnValue(of(3));
      const markSpy = spyOn((component as any).cd, 'markForCheck');
      const detectSpy = spyOn((component as any).cd, 'detectChanges');
      component.countOfList();
      expect(markSpy).toHaveBeenCalled();
      expect(detectSpy).toHaveBeenCalled();
    });
  });

  // ======== countEffect (constructor effect) ========
  describe('countEffect', () => {
    beforeEach(() => {
      initWithoutTracking();
      (component as any).valueData = { PatientOID: 42, FunctionCode: 'SE' };
    });

    it('should delegate to the base commonEffect', () => {
      const commonEffectSpy = spyOn(component, 'commonEffect');
      mockCoreService.countOfDocument.set(true);
      (TestBed as any).flushEffects?.();
      expect(commonEffectSpy).toHaveBeenCalled();
    });

    it('should refresh the document count when countOfDocument is raised', () => {
      mockCoreService.countOfDocument.set(true);
      (TestBed as any).flushEffects?.();
      expect(component.countOfList).toHaveBeenCalled();
    });

    it('should NOT refresh the count when the signal is false', () => {
      // Consume the effect's initial run (fires once on first flush at the default false value).
      (TestBed as any).flushEffects?.();
      (component.countOfList as jasmine.Spy).calls.reset();
      // Setting false when already false does not re-trigger the effect (signal equality).
      mockCoreService.countOfDocument.set(false);
      (TestBed as any).flushEffects?.();
      expect(component.countOfList).not.toHaveBeenCalled();
    });
  });

  describe('validateForm', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies the generate-documents picker records WHICH document flow was chosen and then saves —
    // finishSave routes to the document call only because this selection is set first (CF-009).
    it('should record the document selection and save without closing', () => {
      const saveSpy = spyOn(component, 'saveForm');

      component.validateForm('singleDocument');

      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(saveSpy).toHaveBeenCalledWith(false);
    });
  });

  describe('loadUFOnSelect', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies selecting the UF tab recomputes elapsed FIRST — legacy refreshes the values here so a
    // user-field expression referencing them sees current data.
    it('should recompute the elapsed values before rendering', () => {
      const spy = spyOn(component, 'recalcAllElapsed');

      component.loadUFOnSelect({});

      expect(spy).toHaveBeenCalled();
    });

    // Verifies the first selection renders the UF screen (lazily, never via @defer) and latches.
    it('should render the User Fields on first selection', () => {
      component.loadUFOnSelect({});

      expect(mockUIControlComponentService.saveOrTabDeferGeneric.value).toBeFalse();
      expect(component.renderedUF).toBeTrue();
    });

    // Verifies a restored, already-rendered UF screen replays as rendered rather than re-deferring.
    it('should replay an already-rendered User Fields screen from storage', () => {
      component.renderedUF = true;
      component.storedRenderedUf = true;

      component.loadUFOnSelect({});

      expect(mockUIControlComponentService.saveOrTabDeferGeneric.value).toBeTrue();
    });

    // Verifies no event (a programmatic call) still recomputes elapsed but does not force a render.
    it('should not render without a tab-select event', () => {
      component.loadUFOnSelect();

      expect(component.renderedUF).toBeFalse();
    });
  });

  // ======== save pipeline ========
  describe('saveForm', () => {
    beforeEach(() => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      component.surgeryOID = 77;
      (component as any).onAssignedField(false);
    });

    /** make the form valid and drive the async save pass to completion. */
    async function save(saveAndClose = false): Promise<void> {
      component.surgeryForm.patchValue({ DateOfSurgery: '01/01/2024', Surgeon: dictTerm(11) });
      await (component as any).performSaveValidation(saveAndClose);
    }

    // Verifies the save entry point flags the validation display and runs the async pass.
    it('should flag validation display and run the validation pass', async () => {
      await save();

      expect(mockRulesService.setValidationDisplayStatus).toHaveBeenCalledWith(true);
      expect(mockRulesService.setclikedsaveformStatus).toHaveBeenCalledWith(true);
    });

    // Verifies the NNIS scores are AWAITED before the payload is built — a fire-and-forget score would
    // serialize '' or a stale value (CF-018).
    it('should await the NNIS re-score before saving', async () => {
      await save();

      expect(mockSurgeryService.getNnis).toHaveBeenCalled();
      const payload = mockSurgeryService.saveSurgery.calls.mostRecent().args[0] as any;
      expect(payload.Procedures[0].NnisRiskFactor).toBe('2');
    });

    // Verifies the computed Elapsed values reach the payload (D-11) and the sidebar-only documentList
    // control is stripped so the DTO round-trips clean.
    it('should send the elapsed values and strip documentList from the payload', async () => {
      await save();

      const payload = mockSurgeryService.saveSurgery.calls.mostRecent().args[0] as any;
      expect(payload.SurgTime).toBe('01:30');
      expect(payload.documentList).toBeUndefined();
    });

    // Verifies an invalid form never reaches the server and is surfaced through the shared
    // invalid-save path (tab highlighting + field errors).
    it('should not save an invalid form', async () => {
      component.surgeryForm.patchValue({ DateOfSurgery: '', Surgeon: null });

      await (component as any).performSaveValidation(false);

      expect(mockSurgeryService.saveSurgery).not.toHaveBeenCalled();
      expect((component as any).processInvalidSave).toHaveBeenCalled();
    });

    // Verifies SaveOnly is 1 for a plain Save (stay on the form) and 0 for Save & close.
    it('should send SaveOnly 1 for Save and 0 for Save and close', async () => {
      await save(false);
      expect(mockSurgeryService.saveSurgery.calls.mostRecent().args[2]).toBe(1);

      await save(true);
      expect(mockSurgeryService.saveSurgery.calls.mostRecent().args[2]).toBe(0);
    });

    // Verifies a document-generating save stays on the form even when Save & close was clicked.
    it('should send SaveOnly 1 when a document was requested with Save and close', async () => {
      component.documentGenerateSelected = 'singleDocument';

      await save(true);

      expect(mockSurgeryService.saveSurgery.calls.mostRecent().args[2]).toBe(1);
    });

    // Verifies a successful save adopts the returned OID as the episode OID too — legacy re-assigns it,
    // and without that a second Save would create a SECOND case.
    it('should adopt the returned OID as both the surgery and episode OID', async () => {
      mockSurgeryService.saveSurgery.and.returnValue(of(88) as any);

      await save();

      expect(component.surgeryOID).toBe(88);
      expect(component.surgery.OID).toBe(88);
      expect((component as any).episodeOID).toBe(88);
      expect(component.moduleInfo.EpisodeOID).toBe('88');
    });

    // Verifies an existing record logs Modify through accessLogAdd with postAsNewEntry=true, so
    // each Modify appends its own row rather than closing the load-time Access row.
    it('should log Modify for an existing record', async () => {
      await save();

      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        jasmine.anything(),
        'SE' as any,
        jasmine.anything(),
        undefined,
        true  // postAsNewEntry: true for Modify (append)
      );
    });

    // Verifies the audit row is posted BEFORE the save request: accessLogAdd registers its POST on
    // subSink (modulecomponent.ts:1290), torn down by ngOnDestroy, so a row posted from the
    // response handler is cancelled in flight when Save & close navigates away.
    it('should post the audit row before the save request', async () => {
      const order: string[] = [];
      (component as any).accessLogAdd.and.callFake(() => {
        order.push('audit');
      });
      mockSurgeryService.saveSurgery.and.callFake(() => {
        order.push('save');
        return of(77) as any;
      });

      await save();

      expect(order).toEqual(['audit', 'save']);
    });

    // Verifies a successful save sets AccessLogSaved so closeAccessLog (modulecomponent.ts:1213)
    // does not stack a Cancel row on top of it.
    it('should mark the access log saved after a successful save', async () => {
      await save();

      expect((component as any).AccessLogSaved).toBeTrue();
    });

    // Verifies logUpdates calls accessLogAdd with the correct action based on surgeryOID.
    it('should call accessLogAdd with Create for a new record and Modify for an existing record', () => {
      component.surgeryOID = 0;

      component.logUpdates();
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Create,
        jasmine.anything(),
        'SE' as any,
        jasmine.anything(),
        undefined,
        false  // postAsNewEntry: false for Create (close the Access row)
      );

      component.surgeryOID = 77;
      component.logUpdates();
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        jasmine.anything(),
        'SE' as any,
        jasmine.anything(),
        undefined,
        true  // postAsNewEntry: true for Modify (append)
      );
    });

    // Verifies a document-generating save on an existing record posts exactly ONE Modify through
    // accessLogAdd — the pre-save entry already covers it.
    it('should post only one Modify for a document-generating save on an existing record', async () => {
      component.surgeryOID = 77;  // existing record
      component.documentGenerateSelected = 'groupDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;

      // Reset the spy to ignore the Access log from onAssignedField in beforeEach
      ((component as any).accessLogAdd as jasmine.Spy).calls.reset();

      await save();

      expect((component as any).accessLogAdd).toHaveBeenCalledTimes(1);
      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Modify,
        jasmine.anything(),
        'SE' as any,
        jasmine.anything(),
        undefined,
        true
      );
      expect(component.generateDocumentsComponent.loadGroupDocument).toHaveBeenCalled();
    });

    // Verifies a new record's document branch posts a Create that closes the load-time Access row.
    it('should post a Create with postAsNewEntry=false for a document-generating create', async () => {
      component.surgeryOID = 0;
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = {
        loadSingleDocument: jasmine.createSpy('s'),
        loadGroupDocument: jasmine.createSpy('g'),
      } as any;
      mockSurgeryService.saveSurgery.and.returnValue(of(99) as any);

      await save();

      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Create,
        jasmine.anything(),
        'SE' as any,
        jasmine.anything(),
        undefined,
        false  // postAsNewEntry: false for Create (close the Access row)
      );
      expect(component.generateDocumentsComponent.loadSingleDocument).toHaveBeenCalled();
    });

    // Verifies a first save logs Create with postAsNewEntry=false, which closes the load-time Access
    // row and upgrades it to Create with DataSaved=true — the distinction is made BEFORE the OID is adopted.
    it('should log Create for a new record', async () => {
      component.surgeryOID = 0;

      await save();

      expect((component as any).accessLogAdd).toHaveBeenCalledWith(
        AccessLogAction.Create,
        jasmine.anything(),
        'SE' as any,
        jasmine.anything(),
        undefined,
        false  // postAsNewEntry: false for Create (close the Access row)
      );
    });

    // Verifies a success toast and a pristine/clean-pill state after a plain save.
    it('should toast success and clear the dirty state', async () => {
      await save();

      expect(mockToastService.successToast).toHaveBeenCalled();
      expect(component.surgeryForm.pristine).toBeTrue();
      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith((component as any).footerItemIndex, false);
    });

    // Verifies Save & close releases the lock and navigates back — SurgerySet does NOT release
    // ^MIDSURG server-side, so cleanupPage here is the only release (CF-024 / CF-027).
    it('should release the lock and navigate away on Save and close', async () => {
      await save(true);

      expect((component as any).cleanupPage).toHaveBeenCalledWith(5);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/worklist']);
    });

    // Verifies a plain Save keeps the form open and the lock held.
    it('should not release the lock or navigate on a plain Save', async () => {
      await save(false);

      expect((component as any).cleanupPage).not.toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    // Verifies a NEGATIVE OID is the server's save-failure signal and produces the legacy text
    // verbatim, including the two spaces after the period.
    it('should surface the verbatim legacy error on a negative OID', async () => {
      mockSurgeryService.saveSurgery.and.returnValue(of(-1) as any);

      await save();

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'There was a problem with the save.  Data was not saved.'
      );
      expect(mockToastService.successToast).not.toHaveBeenCalled();
    });

    // Verifies a failed save does NOT adopt the negative OID as the record OID.
    it('should not adopt a negative OID', async () => {
      mockSurgeryService.saveSurgery.and.returnValue(of(-1) as any);

      await save();

      expect(component.surgeryOID).toBe(77);
      expect(component.documentGenerateSelected).toBeNull();
    });

    // Verifies OID 0 is NOT treated as a failure — a first save legitimately returns the new OID, and
    // only a negative value means failure.
    it('should not treat a zero OID as a failure', async () => {
      mockSurgeryService.saveSurgery.and.returnValue(of(0) as any);

      await save();

      expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
    });

    // Verifies a transport error toasts and clears the document selection so a retry is not
    // silently routed into the document flow.
    it('should toast and clear the document selection on a transport error', async () => {
      mockSurgeryService.saveSurgery.and.returnValue(throwError(() => new Error('boom')) as any);
      component.documentGenerateSelected = 'singleDocument';

      await save();

      expect(mockToastService.ErrorToast).toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    // Verifies the single-document flow runs after the save, logs the extra Modify, and resets the
    // selection — and that the success toast is suppressed (the document IS the feedback).
    it('should run the single-document flow after a document save', async () => {
      component.documentGenerateSelected = 'singleDocument';
      const docs = { loadSingleDocument: jasmine.createSpy('single'), loadGroupDocument: jasmine.createSpy('group') };
      component.generateDocumentsComponent = docs as any;

      await save();

      expect(docs.loadSingleDocument).toHaveBeenCalled();
      expect(docs.loadGroupDocument).not.toHaveBeenCalled();
      expect(mockToastService.successToast).not.toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    // Verifies the group-document flow routes to the other call.
    it('should run the group-document flow', async () => {
      component.documentGenerateSelected = 'groupDocument';
      const docs = { loadSingleDocument: jasmine.createSpy('single'), loadGroupDocument: jasmine.createSpy('group') };
      component.generateDocumentsComponent = docs as any;

      await save();

      expect(docs.loadGroupDocument).toHaveBeenCalled();
      expect(docs.loadSingleDocument).not.toHaveBeenCalled();
    });

    // Verifies a document save does NOT navigate away even with Save & close — the document viewer
    // needs the form to stay open.
    it('should not navigate away on a document save', async () => {
      component.documentGenerateSelected = 'singleDocument';
      component.generateDocumentsComponent = { loadSingleDocument: () => undefined } as any;

      await save(true);

      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  // ======== D-7 out-of-sequence times (warning, not validator) ========
  describe('out-of-sequence times', () => {
    beforeEach(() => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      component.surgeryOID = 77;
      (component as any).onAssignedField(false);
      component.surgeryForm.patchValue({ DateOfSurgery: '01/01/2024', Surgeon: dictTerm(11) });
    });

    /** dirty a time field so the D-7 check runs (it only fires on a session edit). */
    function dirtyTimes(values: Record<string, string>): void {
      component.surgeryForm.patchValue(values);
      for (const name of Object.keys(values)) {
        component.surgeryForm.get(name).markAsDirty();
      }
    }

    // Verifies out-of-sequence times do NOT make the form invalid — D-7 is a Yes/No confirm, so a
    // validator here would BLOCK a save legacy permits.
    it('should keep the form valid with out-of-sequence times', () => {
      dirtyTimes({ PatientTimeIn: '9:00 AM', AnesStartTime: '8:00 AM' });

      expect(component.surgeryForm.valid).toBeTrue();
    });

    // Verifies the ordering violation is detected and worded as legacy words it.
    it('should detect a patient-in after anesthesia-start violation', () => {
      dirtyTimes({ PatientTimeIn: '9:00 AM', AnesStartTime: '8:00 AM' });

      expect((component as any).getTimeViolations()).toContain('The Patient In Time is AFTER Anesthesia Start Time.');
    });

    // Verifies a duration comparison violation (a separate legacy check from the ordering ones).
    it('should detect a surgery duration exceeding the anesthesia duration', () => {
      dirtyTimes({
        AnesStartTime: '8:00 AM',
        AnesEndTime: '8:30 AM',
        SurgStartTime: '8:00 AM',
        SurgEndTime: '9:30 AM',
      });

      expect((component as any).getTimeViolations()).toContain('The Surgery Duration exceeds the Anesthesia Duration.');
    });

    // Verifies a properly nested set of times raises nothing.
    it('should report no violations for correctly nested times', () => {
      dirtyTimes({
        PatientTimeIn: '7:00 AM',
        PatientTimeOut: '10:00 AM',
        AnesStartTime: '7:30 AM',
        AnesEndTime: '9:45 AM',
        SurgStartTime: '8:00 AM',
        SurgEndTime: '9:30 AM',
      });

      expect((component as any).getTimeViolations()).toEqual([]);
    });

    // Verifies a partially-entered set does not fabricate violations from missing values.
    it('should report no violations when only one time is entered', () => {
      dirtyTimes({ SurgStartTime: '8:00 AM' });

      expect((component as any).getTimeViolations()).toEqual([]);
    });

    // Verifies a cross-midnight pair is not reported as reversed.
    it('should not report a cross-midnight pair as out of sequence', () => {
      dirtyTimes({ SurgStartTime: '11:30 PM', SurgEndTime: '1:00 AM' });

      expect((component as any).getTimeViolations()).toEqual([]);
    });

    // Verifies the confirm is raised on save and answering Yes lets the save through as entered.
    it('should save as entered when the user answers Yes', async () => {
      dirtyTimes({ PatientTimeIn: '9:00 AM', AnesStartTime: '8:00 AM' });
      spyOn(component as any, 'confirmSaveAsEntered').and.returnValue(Promise.resolve(true));

      await (component as any).performSaveValidation(false);

      expect((component as any).confirmSaveAsEntered).toHaveBeenCalled();
      expect(mockSurgeryService.saveSurgery).toHaveBeenCalled();
    });

    // Verifies answering No ABORTS the save — the user keeps their times and nothing is persisted.
    it('should abort the save when the user answers No', async () => {
      dirtyTimes({ PatientTimeIn: '9:00 AM', AnesStartTime: '8:00 AM' });
      spyOn(component as any, 'confirmSaveAsEntered').and.returnValue(Promise.resolve(false));

      await (component as any).performSaveValidation(false);

      expect(mockSurgeryService.saveSurgery).not.toHaveBeenCalled();
    });

    // Verifies the check is skipped entirely when no time field was edited this session — reopening an
    // old case with legacy-entered odd times must not nag on every save.
    it('should skip the confirm when no time field was edited', async () => {
      const confirmSpy = spyOn(component as any, 'confirmSaveAsEntered').and.returnValue(Promise.resolve(true));
      component.surgeryForm.patchValue({ PatientTimeIn: '9:00 AM', AnesStartTime: '8:00 AM' });
      component.surgeryForm.get('PatientTimeIn').markAsPristine();
      component.surgeryForm.get('AnesStartTime').markAsPristine();

      await (component as any).performSaveValidation(false);

      expect(confirmSpy).not.toHaveBeenCalled();
      expect(mockSurgeryService.saveSurgery).toHaveBeenCalled();
    });

    // Verifies the confirm message lists every violation and asks the legacy question.
    it('should list the violations in the confirm message', async () => {
      const emitter = new Subject<void>();
      const msgSpy = spyOn(component as any, 'openMessage').and.returnValue(emitter.asObservable());
      (component as any).messageRef = { content: { value: 'Yes' }, hide: jasmine.createSpy('hide') };

      // Start the promise (subscribes to emitter), then fire the emission so the callback runs
      // after `sub` is assigned — avoids any synchronous-subscription timing issues.
      const promise = (component as any).confirmSaveAsEntered(['A.', 'B.']);
      emitter.next();

      const proceed = await promise;

      expect(proceed).toBeTrue();
      const message = msgSpy.calls.mostRecent().args[1] as string;
      expect(message).toContain('the case times are out of sequence');
      expect(message).toContain('A.');
      expect(message).toContain('B.');
      expect(message).toContain('Would you like to save these as entered?');
    });

    // Verifies the No answer resolves false.
    it('should resolve false when the confirm is answered No', async () => {
      const emitter = new Subject<void>();
      spyOn(component as any, 'openMessage').and.returnValue(emitter.asObservable());
      (component as any).messageRef = { content: { value: 'No' }, hide: jasmine.createSpy('hide') };

      const promise = (component as any).confirmSaveAsEntered(['A.']);
      emitter.next();

      await expectAsync(promise).toBeResolvedTo(false);
    });
  });

  // ======== time normalization ========
  describe('normalizeTimeFields', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies shorthand entry is expanded to the h:mm AM/PM display legacy stores.
    it('should normalize shorthand time entry', () => {
      component.surgeryForm.patchValue({
        PatientTimeIn: '800',
        PatientTimeOut: '1430',
        AnesStartTime: '8a',
        AnesEndTime: '830p',
      });

      (component as any).normalizeTimeFields();

      expect(component.surgeryForm.get('PatientTimeIn').value).toBe('8:00 AM');
      expect(component.surgeryForm.get('PatientTimeOut').value).toBe('2:30 PM');
      expect(component.surgeryForm.get('AnesStartTime').value).toBe('8:00 AM');
      expect(component.surgeryForm.get('AnesEndTime').value).toBe('8:30 PM');
    });

    // Verifies an already-normalized value is left exactly as-is.
    it('should leave an already-normalized value untouched', () => {
      component.surgeryForm.get('SurgStartTime').setValue('9:15 AM');

      (component as any).normalizeTimeFields();

      expect(component.surgeryForm.get('SurgStartTime').value).toBe('9:15 AM');
    });

    // Verifies an empty field stays empty rather than becoming a bogus midnight.
    it('should leave an empty field empty', () => {
      component.surgeryForm.get('SurgStartTime').setValue('');

      (component as any).normalizeTimeFields();

      expect(component.surgeryForm.get('SurgStartTime').value).toBe('');
    });

    // Verifies unparseable input is left for the validator to reject rather than being mangled into a
    // plausible-looking wrong time.
    it('should leave unparseable input untouched', () => {
      component.surgeryForm.get('SurgStartTime').setValue('99:99');

      (component as any).normalizeTimeFields();

      expect(component.surgeryForm.get('SurgStartTime').value).toBe('99:99');
    });

    // Verifies midnight renders as 12 AM, not 0 AM.
    it('should render midnight as 12 AM', () => {
      component.surgeryForm.get('SurgStartTime').setValue('0000');

      (component as any).normalizeTimeFields();

      expect(component.surgeryForm.get('SurgStartTime').value).toBe('12:00 AM');
    });

    // Verifies noon renders as 12 PM.
    it('should render noon as 12 PM', () => {
      component.surgeryForm.get('SurgStartTime').setValue('1200');

      (component as any).normalizeTimeFields();

      expect(component.surgeryForm.get('SurgStartTime').value).toBe('12:00 PM');
    });
  });

  // ======== User Fields save gate ========
  describe('User Fields save gate', () => {
    beforeEach(() => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      (component as any).onAssignedField(false);
      component.surgeryForm.patchValue({ DateOfSurgery: '01/01/2024', Surgeon: dictTerm(11) });
    });

    // Verifies a mandatory user field that was NEVER rendered forces the UF tab open and blocks the
    // save — otherwise the user saves a record missing a required field they never saw.
    it('should force the User Fields tab open and block the save', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(true);
      (component as any).child = {
        theForm: component.surgeryForm,
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(true)),
        userFieldsData: () => ({}),
      };

      await (component as any).performSaveValidation(false);

      expect(mockSurgeryService.saveSurgery).not.toHaveBeenCalled();
      expect(component.isInvalidUF).toBeTrue();
      expect((component as any).processInvalidSave).toHaveBeenCalledWith(jasmine.anything(), true);
    });

    // Verifies the gate does not fire in inquiry mode (the UF form is disabled there).
    it('should not gate the save when the User Fields form is disabled', async () => {
      mockRulesService.hasMandatoryField.and.returnValue(true);
      component.disableUserFieldsForm = true;

      await (component as any).performSaveValidation(false);

      expect(mockSurgeryService.saveSurgery).toHaveBeenCalled();
    });

    // Verifies failing UF rules block the save and clear any pending document selection.
    it('should block the save when the User Fields rules fail', async () => {
      component.renderedUF = true;
      (component as any).child = {
        theForm: component.surgeryForm,
        processOnSaveRules: jasmine.createSpy('processOnSaveRules').and.returnValue(Promise.resolve(false)),
        userFieldsData: () => ({}),
      };
      component.documentGenerateSelected = 'singleDocument';

      await (component as any).performSaveValidation(false);

      expect(mockSurgeryService.saveSurgery).not.toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
    });

    // Verifies the UF payload is collected and its secure comments cleaned before it is sent.
    it('should collect and clean the User Fields payload before saving', async () => {
      component.renderedUF = true;
      const ufData = { RootField: { Fields: [] } } as any;
      (component as any).child = {
        theForm: component.surgeryForm,
        processOnSaveRules: () => Promise.resolve(true),
        userFieldsData: () => ufData,
      };

      await (component as any).performSaveValidation(false);

      expect(mockCoreService.cleanupSecureCommentsFrom).toHaveBeenCalledWith(ufData);
      expect(mockSurgeryService.saveSurgery.calls.mostRecent().args[1]).toBe(ufData);
    });
  });

  // ======== storage round trip ========
  describe('getDataToStore', () => {
    beforeEach(() => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      component.surgeryOID = 77;
      (component as any).onAssignedField(false);
    });

    // Verifies the pill store carries the full context, the RAW form (so the computed elapsed values
    // survive the round trip) and the per-grid expansion state.
    it('should store the context, raw form and grid expansion state', () => {
      component.customTableSelection = { ...component.customTableSelection, SurgTeam: { ID: 1, Status: true } } as any;

      const stored = (component as any).getDataToStore();

      expect(stored.functionCode).toBe('SE');
      expect(stored.encounterOID).toBe(100);
      expect(stored.patientOID).toBe(200);
      expect(stored.episodeOID).toBe(77);
      expect(stored.updatedEpisodeOID).toBe(77);
      expect(stored.hasProcs).toBe(component.hasProcs);
      expect(stored.theData.SurgTime).toBe('01:30');
      expect(stored.expandedRows.SurgTeam).toEqual({ ID: 1, Status: true } as any);
    });

    // Verifies the dirty state is pushed to the footer pill so the close-confirm knows about it.
    it('should push the dirty state to the footer', () => {
      component.surgeryForm.markAsDirty();

      const stored = (component as any).getDataToStore();

      expect(stored.isDirty).toBeTrue();
      expect((component as any).updateMyFooter).toHaveBeenCalledWith({ isDirty: true });
    });

    // Verifies the User Fields coordination flags are stored, so the tab restores in the same state.
    it('should store the User Fields flags', () => {
      component.renderedUF = true;
      component.isInvalidUF = true;
      component.loadedUserFields = true;

      const stored = (component as any).getDataToStore();

      expect(stored.renderedUf).toBeTrue();
      expect(stored.isInvalidUf).toBeTrue();
      expect(stored.loadedUserFields).toBeTrue();
    });
  });

  describe('assignDataFromStorage', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies the stored record, gate and expansion state are rehydrated together.
    it('should rehydrate the record, the procedure gate and the expansion state', () => {
      (component as any).assignDataFromStorage({
        theData: mockSurgery(),
        isInquiryMode: true,
        hasProcs: true,
        expandedRows: { Procedures: { ID: 3, Status: true } },
        renderedUf: true,
        extScreenData: { RootField: { Fields: [] } },
      } as any);

      expect(component.surgeryOID).toBe(77);
      expect(component.isInquiryMode).toBeTrue();
      expect(component.hasProcs).toBeTrue();
      expect(component.customTableSelection.Procedures).toEqual({ ID: 3, Status: true } as any);
      expect(component.storedRenderedUf).toBeTrue();
      expect(component.loadedUserFields).toBeTrue();
    });

    // Verifies a missing stored payload is tolerated rather than throwing on restore.
    it('should tolerate a missing stored payload', () => {
      expect(() => (component as any).assignDataFromStorage(null)).not.toThrow();
    });

    // Verifies the gate defaults CLOSED when the stored payload never recorded it (CF-014) — an
    // undefined stored flag must not read as "procedures available".
    it('should default the procedure gate closed when it was not stored', () => {
      component.hasProcs = true;

      (component as any).assignDataFromStorage({ theData: mockSurgery() } as any);

      expect(component.hasProcs).toBeFalse();
    });
  });

  // ======== tab references / cleanup ========
  describe('tab references and cleanup', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies the field→tab map is supplied so an invalid field highlights the right tab.
    it('should supply the Surgery field-to-tab map', () => {
      const refs = (component as any).getTabReferences();

      // SurgeryTabs.General === 0 (falsy), so assert the mapping is DEFINED, not merely truthy.
      expect(refs.ByField).toBeTruthy();
      expect(refs.ByField.DateOfSurgery).toBeDefined();
      expect(refs.ByField.SurgStartTime).toBeDefined();
    });

    // Verifies the form is reset on cleanup so a reused component does not leak the previous case.
    it('should reset the form on cleanup', () => {
      component.surgeryForm.patchValue({ Diagnosis: 'appendicitis' });

      (component as any).cleanUpForm();

      expect(component.surgeryForm.get('Diagnosis').value).toBeNull();
    });

    // Verifies the document sidebar is closed on destroy, so it does not stay open over the next form.
    it('should close the document sidebar on destroy', () => {
      component.ngOnDestroy();

      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ======== ngAfterViewInit ========
  describe('ngAfterViewInit', () => {
    // Verifies the sidebar context is refreshed when the sidebar is enabled: briefly closed then
    // re-opened after 400 ms so the document list picks up the new formOID without a stale-content flash.
    it('should reset the sidebar document context when sidebarEnabled', fakeAsync(() => {
      initWithoutTracking();
      component['sidebarEnabled'] = true;
      mockSidebarCommentService.setDocumentSidebarStatus.calls.reset();
      (component as any).registerForSidebarDocument.calls.reset();

      component.ngAfterViewInit();

      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockSidebarCommentService.setDocumentSidebarStatus).not.toHaveBeenCalledWith(true);

      tick(400);

      expect(mockSidebarCommentService.setDocumentSidebarStatus).toHaveBeenCalledWith(true);
      expect((component as any).registerForSidebarDocument).toHaveBeenCalledWith({ formOID: null });
    }));

    // Verifies no sidebar DOM thrash occurs when the sidebar is not enabled.
    it('should not touch the sidebar when sidebarEnabled is false', fakeAsync(() => {
      initWithoutTracking();
      component['sidebarEnabled'] = false;
      mockSidebarCommentService.setDocumentSidebarStatus.calls.reset();

      component.ngAfterViewInit();
      tick(400);

      expect(mockSidebarCommentService.setDocumentSidebarStatus).not.toHaveBeenCalled();
    }));
  });

  // ======== ngOnDestroy lastDocumentStatus ========
  describe('ngOnDestroy lastDocumentStatus', () => {
    // Verifies the sidebar state is captured BEFORE it is forced closed, so a future restore
    // can tell whether the sidebar was open when the user left the form.
    it('should capture sidebarEnabled into lastDocumentStatus before closing', () => {
      initWithoutTracking();
      component['sidebarEnabled'] = true;

      component.ngOnDestroy();

      expect(component['lastDocumentStatus']).toBeTrue();
    });
  });

  // ======== saveForm entry point ========
  describe('saveForm', () => {
    // Verifies the saveAndClose flag is set so finishSave routes to the return route vs. staying open.
    it('should set saveAndCloseRequested to true when saveAndClose is true', () => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      (component as any).onAssignedField(false);

      component.saveForm(true);

      expect((component as any).saveAndCloseRequested).toBeTrue();
    });

    it('should set saveAndCloseRequested to false when saveAndClose is false', () => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      (component as any).onAssignedField(false);

      component.saveForm(false);

      expect((component as any).saveAndCloseRequested).toBeFalse();
    });
  });

  // ======== initializePageTracking — additional restore branches ========
  describe('initializePageTracking restore branches', () => {
    // Verifies the patient is cached in the service when the stored payload carries one —
    // prevents an unnecessary GET on pill restore.
    it('should restore the cached patient from stored data', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      (component as any).getStoredData.and.returnValue({
        functionCode: 'SE',
        theData: mockSurgery(),
        patient: mockPatient,
      } as any);

      component.ngOnInit();

      expect(mockPatientService.setPatient).toHaveBeenCalledWith(mockPatient);
    });

    // Verifies the sidebar is re-enabled when the stored state recorded it as open.
    it('should restore sidebarEnabled from documentSidebarState', () => {
      (component as any).getOrInitializePill.and.returnValue(true);
      (component as any).getStoredData.and.returnValue({
        functionCode: 'SE',
        theData: mockSurgery(),
        documentSidebarState: true,
      } as any);

      component.ngOnInit();

      expect(component['sidebarEnabled']).toBeTrue();
    });

    // Verifies getPatientFromDB is skipped when patientOID is 0 — a zero OID means no patient
    // context, so there is nothing to load.
    it('should skip getPatientFromDB when patientOID is 0', () => {
      spyOn(component, 'loadSurgery');
      component.patientOID = 0;
      // override route params to make patientOID = 0 stick after ngOnInit re-reads route
      spyOn((component as any).route.snapshot.paramMap, 'get').and.callFake((key: string) => {
        if (key === 'PatientOID') return '0';
        if (key === 'EncounterOID') return '100';
        if (key === 'EpisodeOID') return '77';
        if (key === 'FunctionCode') return 'SE';
        return null;
      });

      component.ngOnInit();

      expect(mockPatientService.getPatDemo).not.toHaveBeenCalled();
    });
  });

  // ======== getPatientFromDB ========
  describe('getPatientFromDB', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies the critical-error handler fires when the demographics GET fails —
    // so the user sees an error rather than a blank header.
    it('should delegate to handleCriticalError on a failed GET', () => {
      mockPatientService.getPatDemo.and.returnValue(throwError(() => new Error('net fail')));

      component.getPatientFromDB();

      expect((component as any).handleCriticalError).toHaveBeenCalledWith('load', jasmine.any(Error));
    });

    // Verifies the footer is updated with empty strings when the patient record has no Info block —
    // avoids a TypeError on Info.Name and keeps the header strip blank rather than throwing.
    it('should update the footer with empty strings when patient.Info is absent', () => {
      mockPatientService.getPatDemo.and.returnValue(of({ Info: null } as any));
      (component as any).updateMyFooter.calls.reset();

      component.getPatientFromDB();

      expect((component as any).updateMyFooter).toHaveBeenCalledWith({
        description: '',
        descriptionMod: '',
        descriptionType: '',
      });
    });
  });

  // ======== normalizeTimeFields — extra branches ========
  describe('normalizeTimeFields extra branches', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies a colon-delimited time with no AM/PM suffix is inferred as AM for hours < 12.
    it('should infer AM for a colon-delimited time without a suffix', () => {
      component.surgeryForm.get('SurgStartTime').setValue('8:30');

      (component as any).normalizeTimeFields();

      expect(component.surgeryForm.get('SurgStartTime').value).toBe('8:30 AM');
    });

    // Verifies a bare hour digit with no suffix is expanded to h:00 AM.
    it('should expand a bare hour digit to h:00 AM', () => {
      component.surgeryForm.get('SurgStartTime').setValue('8');

      (component as any).normalizeTimeFields();

      expect(component.surgeryForm.get('SurgStartTime').value).toBe('8:00 AM');
    });

    // Verifies hour 12 with no suffix is treated as noon (PM), not midnight.
    it('should treat hour 12 with no suffix as noon', () => {
      component.surgeryForm.get('SurgStartTime').setValue('12:00');

      (component as any).normalizeTimeFields();

      expect(component.surgeryForm.get('SurgStartTime').value).toBe('12:00 PM');
    });
  });

  // ======== getTimeViolations — remaining violation strings ========
  describe('getTimeViolations remaining violations', () => {
    // Sets the form to exactly the time fields specified; other time fields stay empty.
    function setTimes(values: Record<string, string>): void {
      const clear: Record<string, string> = {
        PatientTimeIn: '', PatientTimeOut: '', AnesStartTime: '', AnesEndTime: '',
        SurgStartTime: '', SurgEndTime: '',
      };
      component.surgeryForm.patchValue({ ...clear, ...values });
    }

    beforeEach(() => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      (component as any).onAssignedField(false);
    });

    it('should detect patOut before anesStop', () => {
      setTimes({ PatientTimeIn: '8:00 AM', PatientTimeOut: '9:00 AM', AnesStartTime: '8:30 AM', AnesEndTime: '11:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Patient Out Time is BEFORE Anesthesia Stop Time.');
    });

    it('should detect anesStart after patOut', () => {
      setTimes({ PatientTimeIn: '8:00 AM', PatientTimeOut: '10:00 AM', AnesStartTime: '11:00 AM', AnesEndTime: '12:00 PM' });
      expect((component as any).getTimeViolations()).toContain('The Anesthesia Start Time is AFTER Patient Out Time.');
    });

    it('should detect anesStop before patIn', () => {
      setTimes({ PatientTimeIn: '10:00 AM', PatientTimeOut: '12:00 PM', AnesStartTime: '8:00 AM', AnesEndTime: '9:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Anesthesia Stop Time is BEFORE Patient In Time.');
    });

    it('should detect patIn after surgStart', () => {
      setTimes({ PatientTimeIn: '9:00 AM', PatientTimeOut: '12:00 PM', SurgStartTime: '8:00 AM', SurgEndTime: '10:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Patient In Time is AFTER Surgery Start Time.');
    });

    it('should detect patOut before surgStop', () => {
      setTimes({ PatientTimeIn: '8:00 AM', PatientTimeOut: '9:00 AM', SurgStartTime: '8:30 AM', SurgEndTime: '11:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Patient Out Time is BEFORE Surgery Stop Time.');
    });

    it('should detect surgStart after patOut', () => {
      setTimes({ PatientTimeIn: '8:00 AM', PatientTimeOut: '10:00 AM', SurgStartTime: '11:00 AM', SurgEndTime: '12:00 PM' });
      expect((component as any).getTimeViolations()).toContain('The Surgery Start Time is AFTER Patient Out Time.');
    });

    it('should detect surgStop before patIn', () => {
      setTimes({ PatientTimeIn: '10:00 AM', PatientTimeOut: '12:00 PM', SurgStartTime: '8:00 AM', SurgEndTime: '9:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Surgery Stop Time is BEFORE Patient In Time.');
    });

    it('should detect anesStart after surgStart', () => {
      setTimes({ AnesStartTime: '9:00 AM', AnesEndTime: '11:00 AM', SurgStartTime: '8:00 AM', SurgEndTime: '10:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Anesthesia Start Time is AFTER Surgery Start Time.');
    });

    it('should detect anesStop before surgStop', () => {
      setTimes({ AnesStartTime: '8:00 AM', AnesEndTime: '9:00 AM', SurgStartTime: '8:30 AM', SurgEndTime: '11:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Anesthesia Stop Time is BEFORE Surgery Stop Time.');
    });

    it('should detect surgStart after anesStop', () => {
      setTimes({ AnesStartTime: '8:00 AM', AnesEndTime: '9:00 AM', SurgStartTime: '10:00 AM', SurgEndTime: '11:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Surgery Start Time is AFTER Anesthesia Stop Time.');
    });

    it('should detect surgStop before anesStart', () => {
      setTimes({ AnesStartTime: '10:00 AM', AnesEndTime: '11:00 AM', SurgStartTime: '8:00 AM', SurgEndTime: '9:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Surgery Stop Time is BEFORE Anesthesia Start Time.');
    });

    it('should detect surgery duration exceeding patient room duration', () => {
      setTimes({ PatientTimeIn: '9:00 AM', PatientTimeOut: '11:00 AM', SurgStartTime: '8:00 AM', SurgEndTime: '12:00 PM' });
      expect((component as any).getTimeViolations()).toContain('The Surgery Duration exceeds the Patient Room Duration.');
    });

    it('should detect anesthesia duration exceeding patient room duration', () => {
      setTimes({ PatientTimeIn: '9:00 AM', PatientTimeOut: '11:00 AM', AnesStartTime: '8:00 AM', AnesEndTime: '12:00 PM' });
      expect((component as any).getTimeViolations()).toContain('The Anesthesia Duration exceeds the Patient Room Duration.');
    });

    // Verifies the mins() PM branch (h < 12 + PM → h += 12).
    it('should correctly compute minutes for a PM time', () => {
      // 1:00 PM = 780 min, 2:00 PM = 840 min → anes(780) < surg(840) → no violation
      setTimes({ AnesStartTime: '1:00 PM', AnesEndTime: '3:00 PM', SurgStartTime: '2:00 PM', SurgEndTime: '4:00 PM' });
      expect((component as any).getTimeViolations()).not.toContain('The Anesthesia Start Time is AFTER Surgery Start Time.');
    });

    // Verifies the mins() midnight branch (12:xx AM → h = 0).
    it('should treat 12:00 AM as midnight (0 minutes)', () => {
      // 12:00 AM = 0, 11:00 PM = 1380 → cross-midnight: patOut raw(0) < patIn(1380) → patOut = 0+1440=1440 ≥ patIn
      setTimes({ PatientTimeIn: '11:00 PM', PatientTimeOut: '12:00 AM' });
      expect((component as any).getTimeViolations()).toEqual([]);
    });

    // Verifies mins()'s post-strip empty check (:997-998) — a whitespace-only value is NOT caught by
    // the earlier `!t` guard (a non-empty string is truthy) but collapses to '' once spaces are removed.
    it('should treat a whitespace-only time value as unset', () => {
      setTimes({ PatientTimeIn: '   ', AnesStartTime: '8:00 AM' });
      expect((component as any).getTimeViolations()).toEqual([]);
    });

    // Verifies the isNaN/out-of-range guard (:1031-1033) — an invalid minute is treated as unset
    // rather than mis-parsed into a bogus minute count.
    it('should ignore an out-of-range minute value', () => {
      setTimes({ PatientTimeIn: '8:75 AM', AnesStartTime: '8:00 AM' });
      expect((component as any).getTimeViolations()).toEqual([]);
    });

    // Verifies the non-colon `length < 3` branch (:1016-1018) — a bare 1-digit hour with an AM/PM
    // letter suffix but no minutes/colon.
    it('should parse a length<3 shorthand time without a colon', () => {
      setTimes({ PatientTimeIn: '9A', AnesStartTime: '8A' });
      expect((component as any).getTimeViolations()).toContain('The Patient In Time is AFTER Anesthesia Start Time.');
    });

    // Verifies the non-colon `length === 3` branch (:1019-1021) — e.g. "930A" = 9:30 AM.
    it('should parse a length===3 shorthand time without a colon', () => {
      setTimes({ PatientTimeIn: '930A', AnesStartTime: '800A' });
      expect((component as any).getTimeViolations()).toContain('The Patient In Time is AFTER Anesthesia Start Time.');
    });

    // Verifies the non-colon `length >= 4` branch (:1022-1024) — e.g. "1030A" = 10:30 AM.
    it('should parse a length>=4 shorthand time without a colon', () => {
      setTimes({ SurgStartTime: '1030A', AnesStartTime: '1130A' });
      expect((component as any).getTimeViolations()).toContain('The Anesthesia Start Time is AFTER Surgery Start Time.');
    });

    // Verifies the no-suffix "military" hournum>12&&<24 branch (:1036-1037) — "1400" with no AM/PM
    // letter must be read as 14:00 (2 PM), not misparsed as an AM hour.
    it('should treat a 24-hour afternoon value without an AM/PM suffix as PM', () => {
      setTimes({ AnesStartTime: '1400', SurgStartTime: '8:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Anesthesia Start Time is AFTER Surgery Start Time.');
    });

    // Verifies the no-suffix hournum===12 branch (:1038-1039) — "1200" alone must resolve to noon
    // (720 min), not midnight.
    it('should treat 1200 without a suffix as noon', () => {
      setTimes({ SurgStartTime: '1200', AnesStartTime: '1:00 PM' });
      expect((component as any).getTimeViolations()).toContain('The Anesthesia Start Time is AFTER Surgery Start Time.');
    });

    // Verifies the no-suffix hournum 0-12 (AM) branch (:1040-1041) — "800" alone must resolve to
    // 8:00 AM (480 min).
    it('should treat a bare 0-12 hour without a suffix as AM', () => {
      setTimes({ SurgStartTime: '800', AnesStartTime: '9:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Anesthesia Start Time is AFTER Surgery Start Time.');
    });

    // Verifies the no-suffix fallback `return null` (:1042-1043) — an hour outside 0-23 with no
    // AM/PM letter is unparseable and must be treated as unset, not fabricate a violation.
    it('should treat an out-of-range 24-hour value without a suffix as unset', () => {
      setTimes({ SurgStartTime: '2500' });
      expect((component as any).getTimeViolations()).toEqual([]);
    });

    // Verifies the AnesEndTime cross-midnight ternary (:1065) — the equivalent PatientTimeOut/
    // SurgEndTime branches are covered elsewhere, but AnesEndTime's own "+ DAY" adjustment was not.
    it('should not report an anesthesia cross-midnight pair as out of sequence', () => {
      setTimes({ AnesStartTime: '11:30 PM', AnesEndTime: '1:00 AM' });
      expect((component as any).getTimeViolations()).toEqual([]);
    });

    // Verifies the colon-with-no-minutes fallback (:1015) — `split(':')[1]` is '' (falsy), so minutes
    // must default to '0' rather than parsing as NaN.
    it('should default to :00 when a colon time has no minutes after it', () => {
      setTimes({ PatientTimeIn: '9: AM', AnesStartTime: '8:00 AM' });
      expect((component as any).getTimeViolations()).toContain('The Patient In Time is AFTER Anesthesia Start Time.');
    });
  });

  // ======== updateMandatoryFlags — isInvalidUF reset path ========
  describe('updateMandatoryFlags', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies isInvalidUF is cleared when both mandatory checks pass — so a UF error
    // from a previous save attempt does not persist once UF is properly filled.
    it('should clear isInvalidUF when no mandatory user field is outstanding', () => {
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(false);
      component['extScreenData'] = { RootField: {} } as any;
      component['child'] = { userFieldsData: () => ({}) } as any;
      component['hasMandatory'] = false;
      component['isInvalidUF'] = true;

      (component as any).updateMandatoryFlags();

      expect(component['isInvalidUF']).toBeFalse();
    });

    // Verifies isInvalidUF stays true when hasMandatory is still set (blocking save).
    it('should keep isInvalidUF true when hasMandatory is still set', () => {
      spyOn(MandatoryFieldChecker, 'checkMandatoryFromRawData').and.returnValue(false);
      component['extScreenData'] = { RootField: {} } as any;
      component['child'] = { userFieldsData: () => ({}) } as any;
      component['hasMandatory'] = true;
      component['isInvalidUF'] = true;

      (component as any).updateMandatoryFlags();

      expect(component['isInvalidUF']).toBeTrue();
    });

    // Verifies the method is a no-op when child is absent (UF never rendered).
    it('should not throw when child is absent', () => {
      component['extScreenData'] = { RootField: {} } as any;
      component['child'] = undefined;

      expect(() => (component as any).updateMandatoryFlags()).not.toThrow();
    });
  });

  // ======== navigateToUserFieldsTab ========
  describe('navigateToUserFieldsTab', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies the User Fields tab is activated when formTabs is resolved.
    it('should activate the User Fields tab and set the invalid flag', () => {
      const mockTabs = {
        tabs: [
          { heading: 'General', active: false },
          { heading: SurgeryTabHeaders.UserFields, active: false },
        ],
      };
      component['formTabs'] = mockTabs as any;
      component['invalidTabAndFields'] = new Map();

      (component as any).navigateToUserFieldsTab();

      expect(mockTabs.tabs[1].active).toBeTrue();
      expect(component['invalidTabAndFields'].has('UserFields')).toBeTrue();
    });

    // Verifies the deferred UF render is triggered when the tab is first shown.
    it('should trigger the deferred UF render when renderedUF is false', () => {
      const mockTabs = {
        tabs: [{ heading: SurgeryTabHeaders.UserFields, active: false }],
      };
      component['formTabs'] = mockTabs as any;
      component['invalidTabAndFields'] = new Map();
      component['renderedUF'] = false;

      (component as any).navigateToUserFieldsTab();

      expect(mockUIControlComponentService.saveOrTabDeferGeneric.value).toBeFalse();
      expect(component['renderedUF']).toBeTrue();
    });

    // Verifies nothing happens when formTabs is unset (ViewChild not resolved).
    it('should be a no-op when formTabs is absent', () => {
      component['formTabs'] = undefined;

      expect(() => (component as any).navigateToUserFieldsTab()).not.toThrow();
    });

    // Verifies nothing happens when the User Fields tab heading is not in the tab list.
    it('should be a no-op when no User Fields tab is found', () => {
      const mockTabs = { tabs: [{ heading: 'General', active: false }] };
      component['formTabs'] = mockTabs as any;
      component['invalidTabAndFields'] = new Map();

      (component as any).navigateToUserFieldsTab();

      expect(mockTabs.tabs[0].active).toBeFalse();
    });
  });

  // ======== scoreGrid — null array guard ========
  describe('scoreGrid null array guard', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies scoreGrid returns an empty pending array and does not throw when the named
    // form-array does not exist — guards the arr?.length ?? 0 fallback.
    it('should return an empty array and not throw when the grid control is absent', () => {
      let result: Promise<void>[];
      expect(() => {
        result = (component as any).scoreGrid('NonExistentGrid', 'NnisRiskFactor', false, true, '01:30', 1, 1, 1);
      }).not.toThrow();
      expect(result).toEqual([]);
    });
  });

  // ======== inquiry mode (SI) ========
  describe('inquiry mode (SI)', () => {
    beforeEach(async () => {
      TestBed.resetTestingModule();
      await configure('SI');
    });

    // Verifies the SI function code alone puts the form in inquiry mode.
    it('should derive inquiry mode from the SI function code', () => {
      initWithoutTracking();

      expect(component.isInquiryMode).toBeTrue();
    });

    // Verifies the Encounter grid is gated in inquiry mode even when the lookup succeeded.
    it('should gate the Encounter Procedures grid in inquiry mode', () => {
      initWithoutTracking();
      component.hasProcs = true;

      expect(component.encounterProcsReadOnly).toBeTrue();
    });

    // Verifies inquiry never keeps the record lock — SI must not hold ^MIDSURG.
    it('should release the lock in inquiry mode', () => {
      initWithoutTracking();
      component.surgery = mockSurgery();
      component.theData = component.surgery;
      component.surgeryOID = 77;

      (component as any).onAssignedField(false);

      expect(mockLockingService.removeLock).toHaveBeenCalledWith(5);
      expect(component.surgeryForm.disabled).toBeTrue();
    });

    // Verifies ngDoCheck's Inquiry-mode short-circuit: the dirty sweep never runs, so a merely
    // rendered (never edited) User Fields form can't flag the footer pill and trigger the
    // Sign Out "Unsaved Changes" toaster.
    it('should skip the dirty-tracking sweep in inquiry mode', () => {
      initWithoutTracking();
      component.theForm.markAsDirty();

      component.ngDoCheck();

      expect(mockOpenItemsService.setItemIsDirty).not.toHaveBeenCalled();
    });
  });

  describe('ngDoCheck', () => {
    beforeEach(() => initWithoutTracking());

    // Verifies non-inquiry mode is unaffected: the base dirty-tracking sweep still runs.
    it('should run the base dirty-tracking sweep outside inquiry mode', () => {
      component.isInquiryMode = false;
      component.theForm.markAsDirty();

      component.ngDoCheck();

      expect(mockOpenItemsService.setItemIsDirty).toHaveBeenCalledWith(component['footerItemIndex'], true);
    });
  });

  // ======== onTabSelect ========
  describe('onTabSelect', () => {
    beforeEach(async () => {
      TestBed.resetTestingModule();
      await configure('SE');
    });

    it('should capture the tab heading when user selects a tab', () => {
      initWithoutTracking();
      (component as any).isRestoringTab = false;
      const event = { heading: 'User Fields' };
      component.onTabSelect(event);
      expect((component as any).selectedTab).toBe('User Fields');
    });

    it('should not capture tab heading during restoration phase', () => {
      initWithoutTracking();
      (component as any).isRestoringTab = true;
      (component as any).selectedTab = 'User Fields';
      const event = { heading: 'General' };
      component.onTabSelect(event);
      expect((component as any).selectedTab).toBe('User Fields');
    });

    it('should handle event without heading property', () => {
      initWithoutTracking();
      (component as any).isRestoringTab = false;
      (component as any).selectedTab = 'General';
      component.onTabSelect({} as any);
      expect((component as any).selectedTab).toBe('General');
    });

    it('should handle null event', () => {
      initWithoutTracking();
      (component as any).isRestoringTab = false;
      (component as any).selectedTab = 'General';
      component.onTabSelect(null as any);
      expect((component as any).selectedTab).toBe('General');
    });
  });

  // ======== setActiveTab ========
  describe('setActiveTab', () => {
    beforeEach(async () => {
      TestBed.resetTestingModule();
      await configure('SE');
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
      initWithoutTracking();
      (component as any).selectedTab = 'User Fields';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeFalse();
      expect((component as any).formTabs.tabs[1].active).toBeTrue();
      expect((component as any).activeTabHeading).toBe('User Fields');
      expect((component as any).cd.detectChanges).toHaveBeenCalled();
    });

    it('should do nothing when selectedTab is not set', () => {
      initWithoutTracking();
      (component as any).selectedTab = '';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeTrue();
      expect((component as any).formTabs.tabs[1].active).toBeFalse();
    });

    it('should do nothing when formTabs is not available', () => {
      initWithoutTracking();
      (component as any).formTabs = undefined;
      (component as any).selectedTab = 'User Fields';
      expect(() => (component as any).setActiveTab()).not.toThrow();
    });

    it('should do nothing when tabs array is not available', () => {
      initWithoutTracking();
      (component as any).formTabs = { tabs: undefined };
      (component as any).selectedTab = 'User Fields';
      expect(() => (component as any).setActiveTab()).not.toThrow();
    });

    it('should handle when selectedTab does not match any tab', () => {
      initWithoutTracking();
      (component as any).selectedTab = 'NonExistentTab';
      (component as any).setActiveTab();
      expect((component as any).formTabs.tabs[0].active).toBeFalse();
      expect((component as any).formTabs.tabs[1].active).toBeFalse();
    });

    it('should deactivate all tabs before activating the target tab', () => {
      initWithoutTracking();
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
    beforeEach(async () => {
      TestBed.resetTestingModule();
      await configure('SE');
    });

    it('should capture active tab before cleanup', () => {
      initWithoutTracking();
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
      initWithoutTracking();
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
      initWithoutTracking();
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      (component as any).formTabs = undefined;
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  // ======== toggleDocumentSidebar ========
  describe('toggleDocumentSidebar', () => {
    beforeEach(async () => {
      await TestBed.resetTestingModule();
      await configure('SE');
    });

    it('should reset GenericUF to null and call super', () => {
      (component.toggleDocumentSidebar as jasmine.Spy).and.callThrough();
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'toggleDocumentSidebar');
      const nextSpy = spyOn(mockUIControlComponentService.GenericUF, 'next');
      component.toggleDocumentSidebar();
      expect(nextSpy).toHaveBeenCalledWith(null);
      expect(Object.getPrototypeOf(Object.getPrototypeOf(component)).toggleDocumentSidebar).toHaveBeenCalled();
    });
  });

  // ======== ngAfterViewInit ========
  describe('ngAfterViewInit tab restoration', () => {
    beforeEach(async () => {
      TestBed.resetTestingModule();
      await configure('SE');
    });

    it('should not call setActiveTab when selectedTab is empty', (done) => {
      initWithoutTracking();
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
      initWithoutTracking();
      const setActiveTabSpy = spyOn(component as any, 'setActiveTab');
      (component as any).selectedTab = 'User Fields';
      component.ngAfterViewInit();
      setTimeout(() => {
        expect(setActiveTabSpy).toHaveBeenCalled();
        expect((component as any).isRestoringTab).toBeFalse();
        done();
      }, 250);
    });
  });
});
