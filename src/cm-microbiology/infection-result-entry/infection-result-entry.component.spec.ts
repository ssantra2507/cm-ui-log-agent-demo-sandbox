import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { EventEmitter } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { UntypedFormArray, UntypedFormBuilder, Validators } from '@angular/forms';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router, convertToParamMap } from '@angular/router';
import { NgIdleKeepaliveModule } from '@ng-idle/keepalive';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrModule } from 'ngx-toastr';
import { of, throwError } from 'rxjs';
import {
  AccessLogAction,
  AuthService as ApiAuthService,
  CoreService as ApiCoreService,
  HelpService as ApiHelpService,
  PatientService as ApiPatientService,
  HomeService as ApiHomeService,
  EncounterService as ApiEncounterService,
  DocumentViewerService,
  DocumentListService,
  WorklistService,
  HCMService,
  QMService as ApiQMService,
  NeonatalService as ApiNeonatalService,
  RDEService,
  MidasFunctions,
  MicrobiologyResults,
  MicrobiologyResultsExtendedScreenTuple,
  MicroResultsList,
} from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Filefunctions } from 'src/cm-core/classes/filefunctions';
import { Navigation } from 'src/cm-core/classes/navigation';
import { EpisodeselectComponent } from 'src/cm-core/modal/episodeselect/episodeselect.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { DUPLICATE_RESULT_ID_MESSAGE, MicrobiologyTabs } from 'src/cm-model/microbiology';
import { CommentsObj } from 'src/cm-model/sidebarComments';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { DocumentService } from 'src/cm-services/core/document.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService, CoreService, PatientService } from 'src/cm-services/public-api';
import { MicrobiologyService } from 'src/cm-services/microbiology/microbiology.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { InfectionAttachedDialogComponent } from '../infection-attached-dialog/infection-attached-dialog.component';
import { InfectionResultEntryComponent } from './infection-result-entry.component';

describe('InfectionResultEntryComponent', () => {
  let component: InfectionResultEntryComponent;
  let fixture: ComponentFixture<InfectionResultEntryComponent>;
  let httpMock: HttpTestingController;
  let modalService: BsModalService;
  let sidebarService: SidebarCommentsService;
  let toastService: ToastNotificationService;
  let spinner: NgxSpinnerService;
  let router: Router;
  let helpService: HelpService;
  let uiControlService: UIControlComponentService;
  let authService: AuthenticationService;
  let fb: UntypedFormBuilder;
  let accessLogService: jasmine.SpyObj<AccessLogService>;

  // Mutable route stub so inquiry-mode (MICI) and episode-OID branches can be re-driven
  let routeStub: {
    snapshot: { paramMap: ReturnType<typeof convertToParamMap>; queryParamMap: ReturnType<typeof convertToParamMap> };
  };

  // Saved originals so the sidebar-registration tests can exercise the real methods
  let originalRegisterForSidebarDoc: () => void;
  let originalRegisterForSidebarComments: () => void;

  /** Every MicrobiologyService call is spied — no HTTP reaches the generated client. */
  const microbiologyServiceMock = {
    getMicroResults: jasmine.createSpy('getMicroResults'),
    getMicroResult: jasmine.createSpy('getMicroResult'),
    getMicroResultByID: jasmine.createSpy('getMicroResultByID'),
    getMicroResultByOID: jasmine.createSpy('getMicroResultByOID'),
    setMicroResult: jasmine.createSpy('setMicroResult'),
    getNextMicroResultID: jasmine.createSpy('getNextMicroResultID'),
  };

  /** Minimal saved micro-result; override only what a test cares about. */
  const buildResult = (over: Partial<MicrobiologyResults> = {}): MicrobiologyResults =>
    ({
      OID: 10,
      PatientOID: 1,
      EncounterOID: 1,
      ResultID: 'MR010',
      CollectDate: '2026-01-15',
      CollectTime: '09:30',
      Organisms: [],
      Response: [],
      AttachedEpisodes: [],
      ImportedEpisodes: [],
      ...over,
    } as MicrobiologyResults);

  const setRouteParams = (params: Record<string, string>): void => {
    routeStub.snapshot.paramMap = convertToParamMap(params);
  };

  /**
   * Rebuilds the whole `@if (moduleInitialized())` subtree so a state change made from a test
   * renders from scratch in a single pass. Flipping a flag the tab children read back (isInquiryMode,
   * invalidTabAndFields) and then re-checking the existing view trips dev-mode NG0100.
   */
  const rerenderModule = (): void => {
    component.moduleInitialized.set(false);
    fixture.detectChanges();
    component.moduleInitialized.set(true);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    Object.values(microbiologyServiceMock).forEach((spy) => spy.calls.reset());
    microbiologyServiceMock.getMicroResults.and.returnValue(of({ Results: [] } as MicroResultsList));
    microbiologyServiceMock.getMicroResult.and.returnValue(
      of({ Data: buildResult(), ExtScreenData: null } as MicrobiologyResultsExtendedScreenTuple)
    );
    microbiologyServiceMock.getMicroResultByID.and.returnValue(of({} as MicrobiologyResults));
    microbiologyServiceMock.getMicroResultByOID.and.returnValue(of({ Results: [] } as MicroResultsList));
    microbiologyServiceMock.setMicroResult.and.returnValue(of(true));
    microbiologyServiceMock.getNextMicroResultID.and.returnValue(of('MR100'));

    routeStub = {
      snapshot: {
        paramMap: convertToParamMap({ PatientOID: '1', EncounterOID: '1', FunctionCode: 'MICE' }),
        queryParamMap: convertToParamMap({}),
      },
    };

    // CmCoreModule is required because the tab templates use real ControlValueAccessors
    // (cm-text/cm-date/cm-dictionary/cm-comment) — NO_ERRORS_SCHEMA cannot satisfy
    // formControlName (NG01203). Its DI chain needs the generated API services below; this is
    // the same provider set as src/cm-case-management/avoidable-denied/avoidable-denied.component.spec.ts.
    await TestBed.configureTestingModule({
      imports: [
        InfectionResultEntryComponent,
        CmCoreModule,
        HttpClientTestingModule,
        NgIdleKeepaliveModule.forRoot(),
        ToastrModule.forRoot(),
      ],
      providers: [
        ApiAuthService,
        ApiCoreService,
        ApiHelpService,
        ApiPatientService,
        ApiHomeService,
        ApiEncounterService,
        WorklistService,
        DocumentViewerService,
        DocumentListService,
        HCMService,
        // LockingService (reached via OpenitemsService) injects the generated QMService for
        // obstetricsLockCheck; without it the whole DI chain from HelpService fails NG0201.
        ApiQMService,
        RDEService,
        Router,
        { provide: ActivatedRoute, useValue: routeStub },
        BsModalService,
        BsModalRef,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        RDEService,
        CMValidators,
        { provide: MicrobiologyService, useValue: microbiologyServiceMock },
        { provide: ApiQMService, useValue: jasmine.createSpyObj('QMService', ['getObstetricsLockStatus']) },
        // LockingService also injects the generated NeonatalService for neonatalLockCheck — same
        // NG0201 chain as ApiQMService above (the generated services come from ApiModule, which
        // this TestBed does not import).
        {
          provide: ApiNeonatalService,
          useValue: jasmine.createSpyObj('NeonatalService', ['getNeonatalLockStatus']),
        },
        // DictionaryService (via CmCoreModule's dictionary-lookup controls) injects
        // ApiDictionaryService — same NG0201/NG0200 chain as above.
        { provide: ApiDictionaryService, useValue: {} },
        // RDEService and RdeService are needed by cm-tab-user-fields
        { provide: RDEService, useValue: jasmine.createSpyObj('RDEService', ['getUserFormLibrary', 'getUserForm']) },
        { provide: RdeService, useValue: jasmine.createSpyObj('RdeService', ['getRdeFormStateParams']) },
        // AccessLogService is needed for audit logging in modulecomponent base class
        {
          provide: AccessLogService,
          useValue: jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']),
        },
        provideNoopAnimations(),
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    sidebarService = TestBed.inject(SidebarCommentsService);
    toastService = TestBed.inject(ToastNotificationService);
    spinner = TestBed.inject(NgxSpinnerService);
    router = TestBed.inject(Router);
    helpService = TestBed.inject(HelpService);
    uiControlService = TestBed.inject(UIControlComponentService);
    authService = TestBed.inject(AuthenticationService);
    fb = TestBed.inject(UntypedFormBuilder);
    accessLogService = TestBed.inject(AccessLogService) as jasmine.SpyObj<AccessLogService>;
    // Configure default return values for AccessLogService methods
    accessLogService.setAccessLogAction.and.returnValue({
      GenericID: null,
      EncounterOID: null,
      PatientOID: null,
      FunctionCode: null,
      NonPatientName: null,
      FocusName: null,
    } as any);
    accessLogService.addAuditLog.and.returnValue(of(1));

    // Prevent pending HTTP from beforeOnInit()'s toPromise() calls (avoids NG0205)
    const patientSvc = TestBed.inject(PatientService);
    spyOn(patientSvc, 'getPatDemo').and.returnValue(
      of({ Info: { EpisodeOID: 0, PatientOID: 1, EncounterOID: 1, Name: 'Doe,Jane' } } as never)
    );
    const coreSvc = TestBed.inject(CoreService);
    spyOn(coreSvc, 'getFunctionDefn').and.returnValue(of({} as never));
    spyOn(coreSvc, 'extendedScreenAppVarsGet').and.returnValue(of({ AppVars: [] } as never));
    // countOfList() runs on every detail-view init — keep it off the wire
    spyOn(TestBed.inject(DocumentService), 'documentCount').and.returnValue(of(0));

    fixture = TestBed.createComponent(InfectionResultEntryComponent);
    component = fixture.componentInstance;

    // Default stub so setInquiryMode() (reached via initializeDetailView's LockID===0 read-only
    // fallback) has a pill to read componentKey off; individual tests override with spyOn as needed.
    spyOn(component['openItemsService'], 'getItem').and.returnValue({ componentKey: 'MICE|1|1' } as never);

    // The component resolves BsModalService from its own standalone environment injector, which
    // is NOT the TestBed root instance — read it off the component so the onHidden emitter the
    // tests drive is the same one the component subscribed to.
    modalService = component['modalService'];

    // Save originals BEFORE stubbing so the sidebar tests can restore the real methods.
    // Direct assignment (not spyOn) survives Jasmine's per-test spy cleanup, so the
    // ngAfterViewInit timer cannot call the real method after fixture.destroy():
    // registerForSidebarDocument would raise NG0205 (HTTP through a destroyed injector) and
    // registerForSidebarComments would hang Zone.js on its BehaviorSubject subscription.
    originalRegisterForSidebarDoc = component.registerForSidebarDocument.bind(component);
    originalRegisterForSidebarComments = component.registerForSidebarComments.bind(component);
    (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument = () => {};
    (component as unknown as { registerForSidebarComments: () => void }).registerForSidebarComments = () => {};

    fixture.detectChanges();
    await fixture.whenStable();
    httpMock
      .match(() => true)
      .forEach((req) => {
        try {
          req.flush(null);
        } catch {
          /* already handled */
        }
      });
    await new Promise((resolve) => setTimeout(resolve, 100));
  });

  afterEach(() => {
    try {
      component?.ngOnDestroy();
    } catch {
      /* teardown is not under test */
    }
    if (component?.subSink) {
      try {
        component.subSink.unsubscribe();
      } catch {
        /* already unsubscribed */
      }
    }
    try {
      httpMock?.verify({ ignoreCancelled: true });
    } catch {
      /* CmCoreModule children may leave background requests */
    }
    try {
      fixture?.destroy();
    } catch {
      /* teardown of CmCoreModule children is not under test */
    }
  });

  // INITIAL STATE
  describe('INITIAL STATE', () => {
    // Verifies the component instantiates and completes its async ngOnInit
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies the reactive form built by getReactiveForm() is exposed as microResultForm
    it('should expose microResultForm as the inherited theForm', () => {
      expect(component.microResultForm).toBe(component.theForm);
    });

    // Verifies all four top-level form groups/arrays from createForm() exist
    it('should build the General/Organisms/Comments/Files structure', () => {
      expect(component.microResultForm.get('GeneralTab')).toBeTruthy();
      expect(component.microResultForm.get('OrganismsTab.Organisms')).toBeTruthy();
      expect(component.microResultForm.get('CommentsTab.Comments')).toBeTruthy();
      expect(component.microResultForm.get('Files')).toBeTruthy();
    });

    // Verifies no episode OID on the route lands on the add-new path, which initialises the module
    it('should initialise a new result when no EpisodeOID is on the route', () => {
      expect(component.moduleInitialized()).toBeTrue();
      expect(component.showDetailView()).toBeTrue();
      expect(component.selectedResult()?.OID).toBe(0);
      expect(component.selectedResult()?.ResultID).toBe('MR100');
    });

    // Verifies a brand-new result is neither interfaced nor has interface/responses tabs
    it('should leave the conditional tab flags off for a new result', () => {
      expect(component.isInterfaced()).toBeFalse();
      expect(component.showInterfaceTab()).toBeFalse();
      expect(component.showResponsesTab()).toBeFalse();
      expect(component.canViewAttached()).toBeFalse();
    });

    // Verifies the Organisms @defer gate and the User Fields gate both start closed
    it('should not have loaded the deferred Organisms or User Fields content yet', () => {
      expect(component.hasSelectedOrganismsTab()).toBeFalse();
      expect(component.loadedUserFields()).toBeFalse();
      expect(component.extScreenDataSig()).toBeNull();
    });

    // Verifies the document sidebar and document-generation selection start unset
    it('should default documentSidebarEnabled to false and documentGenerateSelected to null', () => {
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(component.documentGenerateSelected).toBeNull();
    });

    // Verifies the tabs enum is exposed to the template for the invalid-tab icons
    it('should expose the MicrobiologyTabs enum', () => {
      expect(component.MicrobiologyTabs).toBe(MicrobiologyTabs);
    });

    // Verifies the saveOnly flag starts undefined
    it('should default saveOnly to undefined', () => {
      expect(component.saveOnly).toBeUndefined();
    });
  });

  // PUBLIC METHODS — ngOnInit
  describe('ngOnInit()', () => {
    // Verifies MICE (entry) leaves inquiry mode off
    it('should not be in inquiry mode for the MICE function code', () => {
      expect(component.isInquiryMode).toBeFalse();
    });

    // Verifies MICI (inquiry) switches the whole form to read-only mode
    it('should set inquiry mode for the MICI function code', async () => {
      setRouteParams({ PatientOID: '1', EncounterOID: '1', FunctionCode: 'MICI' });

      await component.ngOnInit();

      expect(component.isInquiryMode).toBeTrue();
    });

    // Verifies documents stay registered under the entry code (MICE) even in inquiry mode —
    // the functionCode?.endsWith('I') branch
    it('should resolve the edit function code for document registration in inquiry mode', async () => {
      setRouteParams({ PatientOID: '1', EncounterOID: '1', FunctionCode: 'MICI' });
      const spy = spyOn(authService.cmFunctions, 'getEditFromView').and.returnValue('MICE');

      await component.ngOnInit();

      expect(spy).toHaveBeenCalledWith('MICI' as never);
      expect(component.functionCodeDocumentList).toBe('MICE' as never);
    });

    // Verifies the endsWith('I') false branch keeps the route's own function code
    it('should keep the route function code for document registration in entry mode', () => {
      expect(component.functionCodeDocumentList).toBe('MICE' as never);
    });

    // Verifies the Create-infection-episode permission gate is read from the 'IE' security check
    it('should enable Create infection episode when the IE permission is granted', async () => {
      spyOn(authService, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(true);

      await component.ngOnInit();

      expect(component.canCreateInfection()).toBeTrue();
    });

    // Verifies the permission gate stays closed when the IE check fails
    it('should disable Create infection episode when the IE permission is denied', async () => {
      spyOn(authService, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);

      await component.ngOnInit();

      expect(component.canCreateInfection()).toBeFalse();
    });

    // Verifies the IE check is made with the worklist-aware argument set
    it('should check the IE permission including worklist security', async () => {
      const spy = spyOn(authService, 'hasFunctionOrWorklistFunctionSecurity').and.returnValue(false);

      await component.ngOnInit();

      expect(spy).toHaveBeenCalledWith('IE' as never, true, false, true, false);
    });

    // Verifies moduleInfo is built from the route for the Generate-documents child
    it('should build moduleInfo from the route params with a page size of 5', () => {
      expect(component.moduleInfo).toEqual(
        jasmine.objectContaining({
          functionCode: 'MICE',
          EncounterOID: '1',
          PatientOID: '1',
          PageSize: 5,
        })
      );
    });
  });

  describe('ngAfterViewInit()', () => {
    // Verifies the document sidebar registration happens synchronously
    it('should register for the document sidebar', () => {
      const spy = jasmine.createSpy('registerForSidebarDocument');
      (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument = spy;
      spyOn(component['cd'], 'detectChanges');

      component.ngAfterViewInit();

      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies a previously open comment sidebar is re-raised first and only then registered, so the
    // status subscription replays this record's `true` instead of the outgoing module's `false`
    it('should re-raise and then register the comment sidebar when it was previously open', fakeAsync(() => {
      const commentStatusSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const registerSpy = jasmine.createSpy('registerForSidebarComments');
      (component as unknown as { registerForSidebarComments: () => void }).registerForSidebarComments = registerSpy;
      (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument = () => {};
      spyOn(component['cd'], 'detectChanges');
      component.sidebarEnabled = true;

      component.ngAfterViewInit();
      tick(100);

      // The sidebar status may be set to false (e.g. from the base class or document sidebar registration)
      // before being re-raised to true inside the setTimeout — verify the final `true` call is present.
      expect(commentStatusSpy).toHaveBeenCalledWith(true);
      expect(registerSpy).toHaveBeenCalledTimes(1);
      expect(component.sidebarEnabled).toBeTrue();
    }));

    // Verifies that re-opening the comment sidebar also restores the comment value from the selected result
    it('should restore the comment value from the selected result when re-raising the sidebar', fakeAsync(() => {
      spyOn(sidebarService, 'setCommentSidebarStatus');
      (component as unknown as { registerForSidebarComments: () => void }).registerForSidebarComments = () => {};
      (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument = () => {};
      spyOn(component['cd'], 'detectChanges');
      component.sidebarEnabled = true;
      component.selectedResult.set(buildResult({ Comments: 'Restored comment' }));

      component.ngAfterViewInit();
      tick(100);

      expect(component.microResultForm.get('CommentsTab.Comments').value).toBe('Restored comment');
    }));

    // Verifies a closed comment sidebar still registers for sidebar comments (but does not re-raise
    // the status) — registerForSidebarComments runs inside the setTimeout regardless of sidebarEnabled
    it('should not re-raise the comment sidebar when it was closed but still register', fakeAsync(() => {
      const commentStatusSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const registerSpy = jasmine.createSpy('registerForSidebarComments');
      (component as unknown as { registerForSidebarComments: () => void }).registerForSidebarComments = registerSpy;
      (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument = () => {};
      spyOn(component['cd'], 'detectChanges');
      component.sidebarEnabled = false;

      component.ngAfterViewInit();
      tick(100);

      expect(commentStatusSpy).not.toHaveBeenCalled();
      expect(registerSpy).toHaveBeenCalledTimes(1);
    }));

    // Verifies a previously open document sidebar is reopened on pill restore
    it('should reopen the document sidebar when it was previously open', () => {
      const documentStatusSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument = () => {};
      spyOn(component['cd'], 'detectChanges');
      component.documentSidebarEnabled = true;

      component.ngAfterViewInit();

      expect(documentStatusSpy).toHaveBeenCalledWith(true);
    });

    // Verifies the base class's unconditional selectTab(0) is corrected synchronously to the tab the
    // pill was left on, rather than visibly flashing General before jumping.
    it('should re-select the restored tab when the initial index is not General', () => {
      (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument = () => {};
      (component as unknown as { registerForSidebarComments: () => void }).registerForSidebarComments = () => {};
      spyOn(component['cd'], 'detectChanges');
      const selectTabSpy = spyOn(component, 'selectTab');
      component.initialActiveTabIndex.set(2);

      component.ngAfterViewInit();

      expect(selectTabSpy).toHaveBeenCalledWith(2);
    });
  });

  describe('ngOnDestroy()', () => {
    // Verifies an open comment sidebar is closed when the pill is closed
    it('should close the comment sidebar when it is open', () => {
      const spy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component.sidebarEnabled = true;

      component.ngOnDestroy();

      expect(spy).toHaveBeenCalledWith(false);
    });

    // Verifies an open document sidebar is closed when the pill is closed
    it('should close the document sidebar when it is open', () => {
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.documentSidebarEnabled = true;

      component.ngOnDestroy();

      expect(spy).toHaveBeenCalledWith(false);
    });

    // Verifies neither sidebar is touched when both were already closed
    it('should not touch the sidebars when both are closed', () => {
      const commentSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const documentSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;

      component.ngOnDestroy();

      expect(commentSpy).not.toHaveBeenCalled();
      expect(documentSpy).not.toHaveBeenCalled();
    });

    // Verifies a pill closed via the "remove document details" path (onClosePillRemoveDocDetails
    // already ran once and set this flag) finishes that cleanup on the way out.
    it('should finish document-list cleanup when finalCleanUpForDocList is set', () => {
      const cleanupSpy = spyOn(component, 'onClosePillRemoveDocDetails');
      component['finalCleanUpForDocList'] = true;
      component.storageKey = 'storage-key-1';

      component.ngOnDestroy();

      expect(cleanupSpy).toHaveBeenCalledWith('storage-key-1');
    });

    // Verifies the normal close path (flag never set) skips that extra cleanup
    it('should not run document-list cleanup when finalCleanUpForDocList is not set', () => {
      const cleanupSpy = spyOn(component, 'onClosePillRemoveDocDetails');
      component['finalCleanUpForDocList'] = false;

      component.ngOnDestroy();

      expect(cleanupSpy).not.toHaveBeenCalled();
    });

    it('should close open modals when the user has been logged out', () => {
      spyOn(authService, 'isUserLoggedIn').and.returnValue(false);
      spyOn(modalService, 'getModalsCount').and.returnValue(1);
      const hideSpy = spyOn(modalService, 'hide');

      component.ngOnDestroy();

      expect(hideSpy).toHaveBeenCalledWith();
    });

    it('should leave open modals alone on an ordinary navigation', () => {
      spyOn(authService, 'isUserLoggedIn').and.returnValue(true);
      spyOn(modalService, 'getModalsCount').and.returnValue(1);
      const hideSpy = spyOn(modalService, 'hide');

      component.ngOnDestroy();

      expect(hideSpy).not.toHaveBeenCalled();
    });
  });

  describe('onAssignedField()', () => {
    // Verifies beforeOnInit()'s unconditional assignFields(false) call is a no-op before
    // loadTheData()'s async fetch has actually populated theData — otherwise the base
    // onAssignedField() would post a blank Access entry with no patient/facility.
    it('should skip the base implementation when theData has not loaded yet and not from storage', () => {
      component.theData = undefined;
      const patchSpy = spyOn(component.theForm, 'patchValue');
      const accessLogSpy = spyOn(component as any, 'accessLogAdd');

      component['onAssignedField'](false);

      expect(patchSpy).not.toHaveBeenCalled();
      expect(accessLogSpy).not.toHaveBeenCalled();
    });

    // Verifies the real Access entry still fires once theData has actually arrived
    // (onResultLoaded() for existing results).
    it('should run the base implementation once theData has loaded', () => {
      component.theData = buildResult({ OID: 10 });
      const patchSpy = spyOn(component.theForm, 'patchValue');
      const accessLogSpy = spyOn(component as any, 'accessLogAdd');

      component['onAssignedField'](false);

      expect(patchSpy).toHaveBeenCalledWith(component.theData);
      expect(accessLogSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies a restore from session storage always runs the base implementation, even before
    // theData has loaded, since fromStorage carries its own already-populated data path.
    it('should run the base implementation when restoring from storage regardless of theData', () => {
      component.theData = undefined;
      const patchSpy = spyOn(component.theForm, 'patchValue');

      component['onAssignedField'](true);

      expect(patchSpy).toHaveBeenCalledWith(component.theData);
    });
  });

  describe('saveForm()', () => {
    // Verifies the abstract save hook routes to the module's own save
    it('should delegate to saveResult', () => {
      const spy = spyOn(component, 'saveResult');

      component.saveForm();

      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('cleanUpForm()', () => {
    // Verifies closing the form clears the detail view and both result caches
    it('should reset the detail view, selection and results list', () => {
      component.showDetailView.set(true);
      component.selectedResult.set(buildResult());
      component.resultsList.set([buildResult()]);

      component['cleanUpForm']();

      expect(component.showDetailView()).toBeFalse();
      expect(component.selectedResult()).toBeNull();
      expect(component.resultsList()).toEqual([]);
    });
  });

  // SESSION STORAGE
  describe('SESSION STORAGE — getDataToStore()', () => {
    // Verifies in-progress form edits are merged into the stored entity before persisting
    it('should merge the current form values when a result is selected', () => {
      const spy = spyOn(component as never, 'buildData').and.callThrough();

      const stored = component['getDataToStore']();

      expect(spy).toHaveBeenCalledTimes(1);
      expect(stored).toEqual(jasmine.objectContaining({ theData: component.selectedResult() }));
    });

    // Verifies the `if (selectedResult())` false branch skips the merge
    it('should not merge form values when no result is selected', () => {
      component.selectedResult.set(null);
      const spy = spyOn(component as never, 'buildData');

      const stored = component['getDataToStore']() as { theData: MicrobiologyResults };

      expect(spy).not.toHaveBeenCalled();
      expect(stored.theData).toBeNull();
    });

    // Verifies user-field data and patient demographics travel with the pill entity
    it('should include the extended screen data and patient in the stored entity', () => {
      component.extScreenDataSig.set({ FormOID: 7 } as never);

      const stored = component['getDataToStore']() as {
        extScreenData: unknown;
        patient: unknown;
      };

      expect(stored.extScreenData).toEqual({ FormOID: 7 } as never);
      expect(stored.patient).toBe(component.patient);
    });

    // Verifies an in-progress, unsaved User Fields edit is captured before the pill is torn down —
    // regression coverage for a bug where navigating home and back reverted User Fields edits because
    // buildData() never pulled the live value off the child UserFieldsComponent's own form before the
    // stale extScreenDataSig snapshot (set only when the record was first loaded) got written to session
    // storage on ngOnDestroy.
    it('should pull the live User Fields edit off the child component into extScreenDataSig', () => {
      component.extScreenDataSig.set({ FormOID: 7, Data: [{ FieldID: 'F1', DisplayValue: 'Original' }] } as never);
      const editedExtScreen = { FormOID: 7, Data: [{ FieldID: 'F1', DisplayValue: 'Edited' }] };
      component.child = { userFieldsData: () => editedExtScreen } as never;

      const stored = component['getDataToStore']() as { extScreenData: unknown };

      expect(stored.extScreenData).toBe(editedExtScreen);
      expect(component.extScreenDataSig()).toBe(editedExtScreen);
    });

    // Verifies the merge tolerates no User Fields child having been rendered yet (e.g. a result with
    // no ExtScreenID, or navigating away before the tab's content ever mounted)
    it('should leave extScreenDataSig untouched when there is no child User Fields component', () => {
      const original = { FormOID: 7 };
      component.extScreenDataSig.set(original as never);
      component.child = undefined;

      const stored = component['getDataToStore']() as { extScreenData: unknown };

      expect(stored.extScreenData).toBe(original as never);
    });

    // Verifies unsaved General-tab edits survive the round trip through buildData()
    it('should carry unsaved General tab edits into the stored result', () => {
      component.microResultForm.get('GeneralTab').patchValue({
        ResultID: 'EDITED',
        CollectRoom: '12B',
        OrderNumber: 'ORD-9',
      });

      const stored = component['getDataToStore']() as { theData: MicrobiologyResults };

      expect(stored.theData.ResultID).toBe('EDITED');
      expect(stored.theData.CollectRoom).toBe('12B');
      expect(stored.theData.OrderNumber).toBe('ORD-9');
    });

    // Verifies the Result status field and its date/time (sourced from the StatusDate/StatusTime
    // controls) round-trip into the stored result, so switching pills/re-saving doesn't drop them
    it('should carry ResultStatus and its date/time into the stored result', () => {
      component.microResultForm.get('GeneralTab').patchValue({
        ResultStatus: 'Final',
        StatusDate: '2026-03-01',
        StatusTime: '09:00',
      });

      const stored = component['getDataToStore']() as { theData: MicrobiologyResults };

      expect(stored.theData.ResultStatus).toBe('Final');
      expect(stored.theData.ResultStatusDate).toBe('2026-03-01');
      expect(stored.theData.ResultStatusTime).toBe('9:00 AM');
    });

    // Verifies comments and organisms are picked up from their own tabs
    it('should carry the comments and organisms into the stored result', () => {
      component.microResultForm.get('CommentsTab').patchValue({ Comments: 'Contact isolation' });
      const organisms = component.microResultForm.get('OrganismsTab.Organisms') as UntypedFormArray;
      organisms.push(fb.control({ Organism: { Name: 'E coli' } }));

      const stored = component['getDataToStore']() as { theData: MicrobiologyResults };

      expect(stored.theData.Comments).toBe('Contact isolation');
      expect(stored.theData.Organisms.length).toBe(1);
    });

    // Verifies disabled controls are still captured — interfaced results disable the General tab
    it('should capture disabled General tab controls via getRawValue', () => {
      component.microResultForm.get('GeneralTab').patchValue({ CollectRoom: '4A' });
      component.microResultForm.get('GeneralTab').disable();

      const stored = component['getDataToStore']() as { theData: MicrobiologyResults };

      expect(stored.theData.CollectRoom).toBe('4A');
    });

    // Verifies that buildData preserves LockID from the current selected result
    it('should preserve LockID when building data for storage', () => {
      component.selectedResult.set(buildResult({ LockID: 789 }));

      const stored = component['getDataToStore']() as { theData: MicrobiologyResults };

      expect(stored.theData.LockID).toBe(789);
    });

    // Verifies that buildData preserves OID from the current selected result
    it('should preserve OID when building data for storage', () => {
      component.selectedResult.set(buildResult({ OID: 42 }));

      const stored = component['getDataToStore']() as { theData: MicrobiologyResults };

      expect(stored.theData.OID).toBe(42);
    });

    // Verifies that buildData preserves LockMessage from the current selected result
    it('should preserve LockMessage when building data for storage', () => {
      component.selectedResult.set(buildResult({ LockMessage: 'Locked by User X' }));

      const stored = component['getDataToStore']() as { theData: MicrobiologyResults };

      expect(stored.theData.LockMessage).toBe('Locked by User X');
    });

    // Verifies that buildData syncs theData with the updated selectedResult
    it('should sync theData with selectedResult after building data', () => {
      component.selectedResult.set(buildResult({ OID: 99, LockID: 888 }));
      component.microResultForm.get('GeneralTab').patchValue({ ResultID: 'SYNC-TEST' });

      component['getDataToStore']();

      expect(component.theData?.OID).toBe(99);
      expect(component.theData?.LockID).toBe(888);
      expect(component.theData?.ResultID).toBe('SYNC-TEST');
    });

    // Verifies that sidebar states are included in the stored entity
    it('should store sidebar states in the storage entity', () => {
      component.lastCommentStatus = true;
      component.lastDocumentStatus = true;
      component.isInvalidDocSidebar = true;

      const stored = component['getDataToStore']() as {
        commentSidebarState: boolean;
        documentSidebarState: boolean;
        isInvalidDocSidebar: boolean;
      };

      expect(stored.commentSidebarState).toBeTrue();
      expect(stored.documentSidebarState).toBeTrue();
      expect(stored.isInvalidDocSidebar).toBeTrue();
    });

    // Verifies the form's dirty state is captured so assignDataFromStorage can restore it later
    it('should store the form dirty state in the storage entity', () => {
      component.microResultForm.get('GeneralTab.ResultID').markAsDirty();

      const stored = component['getDataToStore']() as { isDirty: boolean };

      expect(stored.isDirty).toBeTrue();
    });

    it('should store isDirty as false when the form is pristine', () => {
      component.microResultForm.markAsPristine();

      const stored = component['getDataToStore']() as { isDirty: boolean };

      expect(stored.isDirty).toBeFalse();
    });

    // Verifies the Organisms tab's selected row is persisted, so the pill reopens on the same
    // organism (and its Lab antimicrobial list) instead of falling back to the first one
    it('should store the organism index reported by the Organisms tab', () => {
      component.onOrganismSelectionChanged(2);

      const stored = component['getDataToStore']() as { selectedOrganismIndex: number };

      expect(stored.selectedOrganismIndex).toBe(2);
    });

    // Verifies the unvisited-tab default: nothing selected is stored as -1, which the child
    // then treats as "pre-select the first organism"
    it('should store -1 as the organism index when the tab never reported a selection', () => {
      const stored = component['getDataToStore']() as { selectedOrganismIndex: number };

      expect(stored.selectedOrganismIndex).toBe(-1);
    });
  });

  describe('SESSION STORAGE — assignDataFromStorage()', () => {
    // Verifies the null guard returns before touching any state
    it('should return early when there is no stored data', () => {
      component.moduleInitialized.set(false);

      component['assignDataFromStorage'](null);

      expect(component.moduleInitialized()).toBeFalse();
    });

    // Verifies a restored result re-opens the detail view
    it('should restore the detail view from a stored result', () => {
      component.showDetailView.set(false);
      component.moduleInitialized.set(false);

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.moduleInitialized()).toBeTrue();
      expect(component.showDetailView()).toBeTrue();
      expect(component.selectedResult()?.OID).toBe(10);
      expect(component.theData?.OID).toBe(10);
    });

    // Verifies the interfaced flag and its tab are restored from InterfaceTransaction
    it('should restore the interfaced flag and interface tab', () => {
      component['assignDataFromStorage']({
        theData: buildResult({ InterfaceTransaction: 'MSH|TEST' }),
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.isInterfaced()).toBeTrue();
      expect(component.showInterfaceTab()).toBeTrue();
    });

    // Verifies the Responses tab is restored only when responses exist
    it('should restore the responses tab when the result has responses', () => {
      component['assignDataFromStorage']({
        theData: buildResult({ Response: [{ ResponseText: 'x' }] as never }),
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.showResponsesTab()).toBeTrue();
    });

    // Verifies an empty Response array keeps the tab hidden
    it('should keep the responses tab hidden for an empty response array', () => {
      component['assignDataFromStorage']({
        theData: buildResult({ Response: [] }),
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.showResponsesTab()).toBeFalse();
    });

    // Verifies View Attached needs both the IE permission and the attach/import flag
    it('should enable View Attached when the permission and attach flag are both present', () => {
      component.canCreateInfection.set(true);

      component['assignDataFromStorage']({
        theData: buildResult({ AttachImportFlag: 'Y' }),
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.canViewAttached()).toBeTrue();
    });

    // Verifies the permission half of the gate
    it('should disable View Attached without the IE permission', () => {
      component.canCreateInfection.set(false);

      component['assignDataFromStorage']({
        theData: buildResult({ AttachImportFlag: 'Y' }),
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.canViewAttached()).toBeFalse();
    });

    // Verifies the attach-flag half of the gate
    it('should disable View Attached without the attach flag', () => {
      component.canCreateInfection.set(true);

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.canViewAttached()).toBeFalse();
    });

    // Verifies restored user fields skip the lazy fetch by marking themselves loaded
    it('should restore the extended screen data and mark user fields loaded', () => {
      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: { FormOID: 3 },
        patient: null,
      } as never);

      expect(component.extScreenDataSig()).toEqual({ FormOID: 3 } as never);
      expect(component.extScreenData).toEqual({ FormOID: 3 } as never);
      expect(component.loadedUserFields()).toBeTrue();
    });

    // Verifies the stored organism row is handed to the Organisms tab on restore (home navigation),
    // and that the live copy is seeded too — the tab may never be opened on this visit, and
    // getDataToStore() must still write the selection back rather than clearing it
    it('should restore the selected organism index for the Organisms tab', () => {
      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
        selectedOrganismIndex: 3,
      } as never);

      expect(component.restoredOrganismIndex).toBe(3);
      expect((component['getDataToStore']() as { selectedOrganismIndex: number }).selectedOrganismIndex).toBe(3);
    });

    // Verifies the `?? -1` fallback for a pill stored before this field existed
    it('should default the restored organism index to -1 when none was stored', () => {
      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.restoredOrganismIndex).toBe(-1);
    });

    // Verifies the `if (storedData.extScreenData)` false branch leaves user fields unloaded
    it('should leave user fields unloaded when no extended screen data was stored', () => {
      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.loadedUserFields()).toBeFalse();
    });

    // Verifies the `if (result)` false branch: the module initialises but no detail view opens
    it('should not open the detail view when the stored result is null', () => {
      component.showDetailView.set(false);
      const spinnerSpy = spyOn(spinner, 'hide');

      component['assignDataFromStorage']({
        theData: null,
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.moduleInitialized()).toBeTrue();
      expect(component.showDetailView()).toBeFalse();
      expect(component.isLoading).toBeFalse();
      expect(spinnerSpy).toHaveBeenCalled();
    });

    // Verifies the document count is re-registered on restore. Comment-sidebar registration
    // happens later in ngAfterViewInit() (gated by sidebarEnabled), not here.
    it('should re-register the document count on restore', () => {
      const docSpy = spyOn(component as never, 'initDocumentList');

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
      } as never);

      expect(docSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies that the form stays enabled in entry mode (MICE) after pill restore
    it('should keep the form enabled in entry mode after restoring from storage', () => {
      component.isInquiryMode = false;

      component['assignDataFromStorage']({
        theData: buildResult({ LockID: 0 }),
        extScreenData: null,
        patient: null,
        isInquiryMode: false,
      } as never);

      const generalTab = component.microResultForm.get('GeneralTab');
      expect(generalTab.enabled).toBeTrue();
      expect(component.isInquiryMode).toBeFalse();
    });

    // Verifies that the form is disabled in inquiry mode after pill restore.
    // setInquiryMode() re-derives isInquiryMode from functionCode === MICI, so the route's
    // functionCode must agree with the stored isInquiryMode flag (as it always does in real
    // navigation — the MICI route is what produces an isInquiryMode: true pill in the first place).
    // It also updates the footer pill text, which reads the open item's componentKey.
    it('should disable the form in inquiry mode after restoring from storage', () => {
      setRouteParams({ PatientOID: '1', EncounterOID: '1', FunctionCode: 'MICI' }); // Set inquiry function code
      component.functionCode = 'MICI' as never;
      (component['openItemsService'].getItem as jasmine.Spy).and.returnValue({ componentKey: 'MICI|1|1' } as never);

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
        isInquiryMode: true,
      } as never);

      expect(component.microResultForm.disabled).toBeTrue();
      expect(component.isInquiryMode).toBeTrue();
    });

    // Verifies that an interfaced result disables general tab but keeps comments enabled
    it('should disable general tab but enable comments for an interfaced result after pill restore', () => {
      component.isInquiryMode = false;
      component.functionCode = 'MICE' as never;

      component['assignDataFromStorage']({
        theData: buildResult({ InterfaceTransaction: 'MSH|TEST' }),
        extScreenData: null,
        patient: null,
        isInquiryMode: false,
      } as never);

      const generalTab = component.microResultForm.get('GeneralTab');
      const commentsTab = component.microResultForm.get('CommentsTab');
      // FormGroup.disabled is computed from its children (true only when ALL are disabled),
      // so re-enabling ResultReviewStatus flips the group's own `.disabled` back to false —
      // assert on a disabled sibling field instead, as the populateForm() unit test does.
      expect(generalTab.get('ResultID').disabled).toBeTrue();
      expect(generalTab.get('ResultReviewStatus').enabled).toBeTrue();
      expect(commentsTab.enabled).toBeTrue();
    });

    // Verifies that inquiry mode is NOT restored when function code is MICE (entry mode)
    it('should not restore inquiry mode when function code is MICE', () => {
      setRouteParams({ PatientOID: '1', EncounterOID: '1', FunctionCode: 'MICE' });
      component.isInquiryMode = false;

      component['assignDataFromStorage']({
        theData: buildResult({ LockID: 0 }),
        extScreenData: null,
        patient: null,
        isInquiryMode: true, // Stored as inquiry mode
      } as never);

      // Should NOT restore inquiry mode because function code is MICE
      expect(component.isInquiryMode).toBeFalse();
      expect(component.microResultForm.get('GeneralTab').enabled).toBeTrue();
    });

    // Verifies that inquiry mode IS restored when function code is MICI (inquiry mode)
    it('should restore inquiry mode when function code is MICI', () => {
      setRouteParams({ PatientOID: '1', EncounterOID: '1', FunctionCode: 'MICI' });
      component.functionCode = 'MICI' as never;
      (component['openItemsService'].getItem as jasmine.Spy).and.returnValue({ componentKey: 'MICI|1|1' } as never);

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
        isInquiryMode: true,
      } as never);

      expect(component.isInquiryMode).toBeTrue();
      expect(component.microResultForm.disabled).toBeTrue();
    });

    // Verifies that sidebar states are restored from storage
    it('should restore sidebar states from storage', () => {
      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
        commentSidebarState: true,
        documentSidebarState: true,
        isInvalidDocSidebar: true,
      } as never);

      expect(component.sidebarEnabled).toBeTrue();
      expect(component.documentSidebarEnabled).toBeTrue();
      expect(component.isInvalidDocSidebar).toBeTrue();
    });

    // Verifies that sidebar states default to false when not in storage
    it('should default sidebar states to false when not in storage', () => {
      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
      } as never);

      expect(component.sidebarEnabled).toBeFalse();
      expect(component.documentSidebarEnabled).toBeFalse();
      expect(component.isInvalidDocSidebar).toBeFalse();
    });

    // Regression: navigating Home and back re-populates the form (dirtying every control) — restore
    // must re-mark it dirty when the user had unsaved edits, or the footer pill's dirty icon vanishes
    // even though nothing was saved.
    it('should re-mark the form and footer pill dirty when the stored data had unsaved edits', () => {
      const dirtySpy = spyOn(component['openItemsService'], 'setItemIsDirty');

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
        isDirty: true,
      } as never);

      expect(component.microResultForm.dirty).toBeTrue();
      expect(component.isDirty).toBeTrue();
      expect(dirtySpy).toHaveBeenCalledWith(component.footerItemIndex, true);
    });

    // Verifies the pristine path still runs (and clears any stale footer flag) when there were no edits
    it('should leave the form pristine and clear the footer pill when there were no unsaved edits', () => {
      const dirtySpy = spyOn(component['openItemsService'], 'setItemIsDirty');

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
        isDirty: false,
      } as never);

      expect(component.microResultForm.pristine).toBeTrue();
      expect(component.isDirty).toBeFalse();
      expect(dirtySpy).toHaveBeenCalledWith(component.footerItemIndex, false);
    });
  });

  describe('loadTheData()', () => {
    // Verifies a deep link with an episode OID loads that result directly
    it('should load the result by OID when the route carries an EpisodeOID', () => {
      setRouteParams({ PatientOID: '1', EncounterOID: '1', EpisodeOID: '55', FunctionCode: 'MICE' });
      const spy = spyOn(component, 'loadResultByOID');

      component['loadTheData']();

      expect(spy).toHaveBeenCalledOnceWith(55);
    });

    // Verifies no episode OID falls through to the add-new path
    it('should add a new result when the route has no EpisodeOID', () => {
      const spy = spyOn(component, 'addNewResult');

      component['loadTheData']();

      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies an EpisodeOID of 0 is treated as "no episode", not as a real OID
    it('should add a new result when the EpisodeOID is 0', () => {
      setRouteParams({ PatientOID: '1', EncounterOID: '1', EpisodeOID: '0', FunctionCode: 'MICE' });
      const addSpy = spyOn(component, 'addNewResult');
      const loadSpy = spyOn(component, 'loadResultByOID');

      component['loadTheData']();

      expect(addSpy).toHaveBeenCalledTimes(1);
      expect(loadSpy).not.toHaveBeenCalled();
    });
  });

  describe('getTabReferences()', () => {
    // Verifies every validated General-tab field maps to the General tab index,
    // which is what processInvalidSave() uses to navigate to the first invalid tab
    it('should map all validated fields to the General tab', () => {
      const refs = component.getTabReferences();

      expect(refs.ByField).toEqual({
        ResultID: MicrobiologyTabs.General,
        CollectDate: MicrobiologyTabs.General,
        CollectTime: MicrobiologyTabs.General,
        CollectRoom: MicrobiologyTabs.General,
        CultureSite: MicrobiologyTabs.General,
        OrderNumber: MicrobiologyTabs.General,
        ReceivedDate: MicrobiologyTabs.General,
        ReceivedTime: MicrobiologyTabs.General,
        ResultStatus: MicrobiologyTabs.General,
        StatusDate: MicrobiologyTabs.General,
        StatusTime: MicrobiologyTabs.General,
        Organisms: MicrobiologyTabs.Organisms,
      });
    });

    // Verifies no ByTab mapping is published — validation is field-driven for this form
    it('should not publish a ByTab mapping', () => {
      expect(component.getTabReferences().ByTab).toBeUndefined();
    });
  });

  // RxJS / ASYNC
  describe('loadSelectionGrid()', () => {
    // Verifies the encounter guard: no encounter means nothing to select from, so add a new result
    it('should add a new result when the encounter OID is missing', () => {
      setRouteParams({ PatientOID: '1', FunctionCode: 'MICE' });
      const spy = spyOn(component, 'addNewResult');

      component.loadSelectionGrid();

      expect(spy).toHaveBeenCalledTimes(1);
      expect(component.isLoading).toBeFalse();
      expect(microbiologyServiceMock.getMicroResults).not.toHaveBeenCalled();
    });

    // Verifies the same guard for a zero encounter OID
    it('should add a new result when the encounter OID is 0', () => {
      setRouteParams({ PatientOID: '1', EncounterOID: '0', FunctionCode: 'MICE' });
      const spy = spyOn(component, 'addNewResult');

      component.loadSelectionGrid();

      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies inquiry mode never auto-creates a result when the guard trips
    it('should not add a new result in inquiry mode when the encounter OID is missing', () => {
      setRouteParams({ PatientOID: '1', FunctionCode: 'MICI' });
      component.isInquiryMode = true;
      const spy = spyOn(component, 'addNewResult');

      component.loadSelectionGrid();

      expect(spy).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies existing results open the standard episode-selection popup
    it('should open episode selection when the encounter has results', () => {
      microbiologyServiceMock.getMicroResults.and.returnValue(of({ Results: [buildResult()] } as MicroResultsList));
      const spy = spyOn(component as never, 'openEpisodeSelection');

      component.loadSelectionGrid();

      expect(component.resultsList().length).toBe(1);
      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies an encounter with no results goes straight to a new result
    it('should add a new result when the encounter has no results', () => {
      microbiologyServiceMock.getMicroResults.and.returnValue(of({ Results: [] } as MicroResultsList));
      const addSpy = spyOn(component, 'addNewResult');
      const modalSpy = spyOn(component as never, 'openEpisodeSelection');

      component.loadSelectionGrid();

      expect(addSpy).toHaveBeenCalledTimes(1);
      expect(modalSpy).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies inquiry mode with no results leaves the form empty rather than creating one
    it('should not add a new result in inquiry mode when the encounter has no results', () => {
      microbiologyServiceMock.getMicroResults.and.returnValue(of({ Results: [] } as MicroResultsList));
      component.isInquiryMode = true;
      const spy = spyOn(component, 'addNewResult');

      component.loadSelectionGrid();

      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies a null/empty response body is normalised to an empty list
    it('should normalise a missing Results collection to an empty list', () => {
      microbiologyServiceMock.getMicroResults.and.returnValue(of(null as never));
      spyOn(component, 'addNewResult');

      component.loadSelectionGrid();

      expect(component.resultsList()).toEqual([]);
    });

    // Verifies the API error path still lets the user start a new result
    it('should add a new result when the results fetch fails', () => {
      microbiologyServiceMock.getMicroResults.and.returnValue(throwError(() => new Error('down')));
      const spy = spyOn(component, 'addNewResult');

      component.loadSelectionGrid();

      expect(spy).toHaveBeenCalledTimes(1);
      expect(component.isLoading).toBeFalse();
    });

    // Verifies the error path respects inquiry mode
    it('should not add a new result in inquiry mode when the results fetch fails', () => {
      microbiologyServiceMock.getMicroResults.and.returnValue(throwError(() => new Error('down')));
      component.isInquiryMode = true;
      const spy = spyOn(component, 'addNewResult');

      component.loadSelectionGrid();

      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies the detail view is hidden while the grid loads
    it('should hide the detail view while loading', () => {
      microbiologyServiceMock.getMicroResults.and.returnValue(of({ Results: [buildResult()] } as MicroResultsList));
      spyOn(component as never, 'openEpisodeSelection');
      component.showDetailView.set(true);

      component.loadSelectionGrid();

      expect(component.showDetailView()).toBeFalse();
    });
  });

  describe('buildEpisodeLUResults()', () => {
    // Verifies the popup caption and the seven column headers the grid renders
    it('should build the caption and column headers', () => {
      component.resultsList.set([]);

      const built = component['buildEpisodeLUResults']();

      expect(built.Caption).toBe('Microbiology results');
      expect(built.ColumnHeaders.length).toBe(8);
      expect(built.ColumnHeaders[0]).toBe('Collect date/time');
      expect(built.ColumnHeaders[6]).toBe('Review status');
      expect(built.ColumnHeaders[7]).toBe('Attach/Import');
    });

    // Verifies patient/encounter identity comes from the route
    it('should carry the function code and route identifiers', () => {
      component.resultsList.set([]);

      const built = component['buildEpisodeLUResults']();

      expect(built.PatientOID).toBe(1);
      expect(built.EncounterOID).toBe(1);
      expect(built.FunctionCode).toBe('MICE' as never);
    });

    // Verifies collect date and time are combined into a single display column
    it('should combine the collect date and time', () => {
      component.resultsList.set([buildResult({ CollectDate: '2026-01-15', CollectTime: '09:30' })]);

      expect(component['buildEpisodeLUResults']().Episodes[0].Fields[0]).toBe('2026-01-15 09:30');
    });

    // Verifies the date-only case is trimmed rather than left with a trailing space
    it('should trim the collect column when there is no collect time', () => {
      component.resultsList.set([buildResult({ CollectDate: '2026-01-15', CollectTime: null })]);

      expect(component['buildEpisodeLUResults']().Episodes[0].Fields[0]).toBe('2026-01-15');
    });

    // Verifies the ternary's false branch produces an empty column, not 'undefined'
    it('should render an empty collect column when there is no collect date', () => {
      component.resultsList.set([buildResult({ CollectDate: null, CollectTime: '09:30' })]);

      expect(component['buildEpisodeLUResults']().Episodes[0].Fields[0]).toBe('');
    });

    // Verifies dictionary columns fall back to an empty string when unset
    it('should render empty dictionary columns when the terms are missing', () => {
      component.resultsList.set([buildResult()]);

      const fields = component['buildEpisodeLUResults']().Episodes[0].Fields;

      expect(fields[1]).toBe('');
      expect(fields[2]).toBe('');
      expect(fields[6]).toBe('');
    });

    // Verifies dictionary names are used when present
    it('should render dictionary names when the terms are present', () => {
      component.resultsList.set([
        buildResult({
          DiagnosticTest: { Name: 'Culture' } as never,
          CultureSource: { Name: 'Wound' } as never,
          ResultReviewStatus: { Name: 'Reviewed' } as never,
        }),
      ]);

      const fields = component['buildEpisodeLUResults']().Episodes[0].Fields;

      expect(fields[1]).toBe('Culture');
      expect(fields[2]).toBe('Wound');
      expect(fields[6]).toBe('Reviewed');
    });

    // Verifies several organisms are joined into one comma-separated column
    it('should join multiple organism names', () => {
      component.resultsList.set([
        buildResult({
          Organisms: [{ Organism: { Name: 'E coli' } }, { Organism: { Name: 'S aureus' } }] as never,
        }),
      ]);

      expect(component['buildEpisodeLUResults']().Episodes[0].Fields[3]).toBe('E coli, S aureus');
    });

    // Verifies organisms without a name are filtered out rather than joined as blanks
    it('should filter out organisms with no name', () => {
      component.resultsList.set([
        buildResult({
          Organisms: [{ Organism: {} }, { Organism: { Name: 'S aureus' } }] as never,
        }),
      ]);

      expect(component['buildEpisodeLUResults']().Episodes[0].Fields[3]).toBe('S aureus');
    });

    // Verifies the `|| ''` fallback for a result with no organisms at all
    it('should render an empty organism column when there are no organisms', () => {
      component.resultsList.set([buildResult({ Organisms: null })]);

      expect(component['buildEpisodeLUResults']().Episodes[0].Fields[3]).toBe('');
    });

    // Verifies the last-update column combines the last-update date and time
    it('should combine the last update date and time for the last update column', () => {
      component.resultsList.set([buildResult({ LastUpdateDate: '2026-01-16', LastUpdateTime: '11:00' })]);

      expect(component['buildEpisodeLUResults']().Episodes[0].Fields[5]).toBe('2026-01-16 11:00');
    });

    // Verifies the last-update ternary's false branch
    it('should render an empty last update column when there is no last update date', () => {
      component.resultsList.set([buildResult({ LastUpdateDate: null })]);

      expect(component['buildEpisodeLUResults']().Episodes[0].Fields[5]).toBe('');
    });

    // Verifies the `|| ''` fallback when the last update date exists but the time does not
    it('should render just the last update date when there is no last update time', () => {
      component.resultsList.set([buildResult({ LastUpdateDate: '2026-01-16', LastUpdateTime: null })]);

      expect(component['buildEpisodeLUResults']().Episodes[0].Fields[5]).toBe('2026-01-16');
    });

    // Verifies rows are not marked secured — micro results are not sub-level secured here
    it('should mark rows as not secured and carry the OID', () => {
      component.resultsList.set([buildResult({ OID: 42 })]);

      const episode = component['buildEpisodeLUResults']().Episodes[0];

      expect(episode.OID).toBe(42);
      expect(episode.IsSecured).toBeFalse();
    });
  });

  describe('openEpisodeSelection()', () => {
    // Verifies the 'NEW' selection navigates with episodeOID=0
    it('should navigate with episodeOID=0 when the popup returns NEW', () => {
      const mockModalRef = { content: { formResult: 'NEW' }, hide: jasmine.createSpy('hide') };
      spyOn(modalService, 'show').and.returnValue(mockModalRef as never);
      const navigationSpy = spyOn(Navigation.prototype, 'navigate');

      component['openEpisodeSelection']({ Episodes: [] } as never);
      modalService.onHidden.emit(null);

      expect(navigationSpy).toHaveBeenCalledOnceWith(
        'MICE',
        1,
        1,
        0,
        '',
        null,
        jasmine.objectContaining({ content: jasmine.objectContaining({ formResult: 'NEW' }) }),
        {},
        0
      );
    });

    // Verifies a chosen row navigates with that result's OID
    it('should navigate with the selected result OID', () => {
      const mockModalRef = { content: { formResult: { OID: 77 } }, hide: jasmine.createSpy('hide') };
      spyOn(modalService, 'show').and.returnValue(mockModalRef as never);
      const navigationSpy = spyOn(Navigation.prototype, 'navigate');

      component['openEpisodeSelection']({ Episodes: [] } as never);
      modalService.onHidden.emit(null);

      expect(navigationSpy).toHaveBeenCalledOnceWith(
        'MICE',
        1,
        1,
        77,
        '',
        null,
        jasmine.objectContaining({ content: jasmine.objectContaining({ formResult: { OID: 77 } }) }),
        {},
        0
      );
    });

    // Verifies a row with no OID defaults to 0
    it('should navigate with episodeOID=0 when the selected row has no OID', () => {
      const mockModalRef = { content: { formResult: {} }, hide: jasmine.createSpy('hide') };
      spyOn(modalService, 'show').and.returnValue(mockModalRef as never);
      const navigationSpy = spyOn(Navigation.prototype, 'navigate');

      component['openEpisodeSelection']({ Episodes: [] } as never);
      modalService.onHidden.emit(null);

      expect(navigationSpy).toHaveBeenCalledOnceWith(
        'MICE',
        1,
        1,
        0,
        '',
        null,
        jasmine.objectContaining({ content: jasmine.any(Object) }),
        {},
        0
      );
    });

    // Verifies cancelling the popup closes the module, matching the other modules
    it('should cancel the form when the popup is dismissed', () => {
      spyOn(modalService, 'show').and.returnValue({ content: { formResult: null } } as never);
      const spy = spyOn(component, 'cancelForm');

      component['openEpisodeSelection']({ Episodes: [] } as never);
      modalService.onHidden.emit(null);

      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies the popup receives the patient/encounter context when a patient is loaded
    it('should pass the patient and encounter context to the popup', () => {
      const spy = spyOn(modalService, 'show').and.returnValue({ content: {} } as never);
      component.patient = { Info: { PatientOID: 1, EncounterOID: 2, Name: 'Doe,Jane' } } as never;

      component['openEpisodeSelection']({ Episodes: [] } as never);

      const initialState = (spy.calls.mostRecent().args[1] as { initialState: Record<string, unknown> }).initialState;
      expect(spy.calls.mostRecent().args[0]).toBe(EpisodeselectComponent as never);
      expect(initialState.patient).toEqual(jasmine.objectContaining({ OID: 1, Name: 'Doe,Jane' }));
      expect(initialState.encounter).toEqual(jasmine.objectContaining({ OID: 2 }));
    });

    // Verifies the `patient?.Info` false branch passes nulls instead of throwing
    it('should pass null patient and encounter when no patient is loaded', () => {
      const spy = spyOn(modalService, 'show').and.returnValue({ content: {} } as never);
      component.patient = null;

      component['openEpisodeSelection']({ Episodes: [] } as never);

      const initialState = (spy.calls.mostRecent().args[1] as { initialState: Record<string, unknown> }).initialState;
      expect(initialState.patient).toBeNull();
      expect(initialState.encounter).toBeNull();
    });

    // Verifies the spinner is released before the popup takes over
    it('should stop the loading indicator before showing the popup', () => {
      spyOn(modalService, 'show').and.returnValue({ content: {} } as never);
      const spinnerSpy = spyOn(spinner, 'hide');
      component.isLoading = true;

      component['openEpisodeSelection']({ Episodes: [] } as never);

      expect(component.isLoading).toBeFalse();
      expect(spinnerSpy).toHaveBeenCalled();
    });
  });

  describe('loadResultByOID() / onResultSelected()', () => {
    // Verifies loading by OID forwards the current mode so locks are honoured
    it('should fetch the result with the current inquiry mode', () => {
      const spy: jasmine.Spy = spyOn(component as never, 'fetchResultWithExtScreen');
      component.isInquiryMode = true;

      component.loadResultByOID(33);

      expect(spy).toHaveBeenCalledOnceWith(33, true);
    });

    // Verifies a grid row selection loads that row
    it('should fetch the selected row', () => {
      const spy: jasmine.Spy = spyOn(component as never, 'fetchResultWithExtScreen');

      component.onResultSelected(buildResult({ OID: 12 }));

      expect(spy).toHaveBeenCalledOnceWith(12, false);
    });

    // Verifies the null guard on the selection handler
    it('should ignore a null selection', () => {
      const spy = spyOn(component as never, 'fetchResultWithExtScreen');

      component.onResultSelected(null);

      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies a row without an OID (an unsaved row) is ignored
    it('should ignore a selection with no OID', () => {
      const spy = spyOn(component as never, 'fetchResultWithExtScreen');

      component.onResultSelected(buildResult({ OID: 0 }));

      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('fetchResultWithExtScreen()', () => {
    // Verifies the ext-screen and full-result calls are issued in parallel and merged
    it('should fetch the extended screen and results list together', () => {
      const spy = spyOn(component as never, 'onResultLoaded');
      microbiologyServiceMock.getMicroResults.and.returnValue(of({ Results: [buildResult()] } as MicroResultsList));

      component['fetchResultWithExtScreen'](10, false);

      expect(microbiologyServiceMock.getMicroResult).toHaveBeenCalledWith(1, 10, false);
      expect(microbiologyServiceMock.getMicroResults).toHaveBeenCalledWith(1);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(component.isLoading).toBeFalse();
    });

    // Verifies inquiry mode is forwarded to the lock-aware endpoint
    it('should forward inquiry mode to the extended screen call', () => {
      spyOn(component as never, 'onResultLoaded');

      component['fetchResultWithExtScreen'](10, true);

      expect(microbiologyServiceMock.getMicroResult).toHaveBeenCalledWith(1, 10, true);
    });

    // Verifies a failed fetch clears the loading state instead of hanging the form
    it('should clear the loading state when the parallel fetch fails', () => {
      microbiologyServiceMock.getMicroResult.and.returnValue(throwError(() => new Error('down')));
      const spy = spyOn(component as never, 'onResultLoaded');
      component.isLoading = true;

      component['fetchResultWithExtScreen'](10, false);

      expect(spy).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies that inquiry mode parameter is passed through to API call
    it('should pass inquiry mode parameter to getMicroResult API call', () => {
      spyOn(component as never, 'onResultLoaded');

      component['fetchResultWithExtScreen'](10, true);

      expect(microbiologyServiceMock.getMicroResult).toHaveBeenCalledWith(1, 10, true);
    });

    // Verifies that entry mode (false) is properly passed to API
    it('should pass entry mode (false) to getMicroResult API call', () => {
      spyOn(component as never, 'onResultLoaded');

      component['fetchResultWithExtScreen'](10, false);

      expect(microbiologyServiceMock.getMicroResult).toHaveBeenCalledWith(1, 10, false);
    });

    // Verifies that duplicate fetches are prevented by the _fetchInProgress flag
    it('should prevent duplicate fetches when a fetch is already in progress', () => {
      component['_fetchInProgress'] = true;

      component['fetchResultWithExtScreen'](10, false);

      expect(microbiologyServiceMock.getMicroResults).not.toHaveBeenCalled();
      component['_fetchInProgress'] = false;
    });

    // Verifies that the _fetchInProgress flag is cleared after successful fetch
    it('should clear the _fetchInProgress flag after successful fetch', () => {
      spyOn(component as never, 'onResultLoaded');

      component['fetchResultWithExtScreen'](10, false);

      expect(component['_fetchInProgress']).toBeFalse();
    });

    // Verifies that the _fetchInProgress flag is cleared after failed fetch
    it('should clear the _fetchInProgress flag after failed fetch', () => {
      microbiologyServiceMock.getMicroResult.and.returnValue(throwError(() => new Error('down')));

      component['fetchResultWithExtScreen'](10, false);

      expect(component['_fetchInProgress']).toBeFalse();
    });
  });

  describe('onResultLoaded()', () => {
    beforeEach(() => {
      spyOn(component['cd'], 'detectChanges');
    });

    // Verifies the merge keeps the full field data and overlays the ext-screen lock info
    it('should merge the full result data with the extended screen lock info', () => {
      const full = buildResult({ OID: 10, CollectRoom: '9C' });
      const extScreen = {
        Data: { OID: 10, LockID: 99, ExtScreenID: 'MICRO1' },
      } as MicrobiologyResultsExtendedScreenTuple;

      component['onResultLoaded'](extScreen, { Results: [full] } as MicroResultsList, 10);

      expect(component.selectedResult()?.CollectRoom).toBe('9C');
      expect(component.selectedResult()?.LockID).toBe(99);
      expect(component.selectedResult()?.ExtScreenID).toBe('MICRO1');
    });

    // Verifies a just-saved comment survives the post-save refresh even when the list projection does
    // not carry Comments — losing it there is what made saved comments look like they never persisted
    it('should keep the comment from the single-result response when the list row has none', () => {
      const full = buildResult({ OID: 10, Comments: undefined });
      const extScreen = {
        Data: { OID: 10, Comments: '--- header ---\nSaved note', LockID: 99 },
      } as MicrobiologyResultsExtendedScreenTuple;

      component['onResultLoaded'](extScreen, { Results: [full] } as MicroResultsList, 10);

      expect(component.selectedResult()?.Comments).toBe('--- header ---\nSaved note');
    });

    // Verifies the list row still wins when it does carry a comment
    it('should keep the comment from the list row when it has one', () => {
      const full = buildResult({ OID: 10, Comments: 'From list' });
      const extScreen = {
        Data: { OID: 10, Comments: 'Stale', LockID: 99 },
      } as MicrobiologyResultsExtendedScreenTuple;

      component['onResultLoaded'](extScreen, { Results: [full] } as MicroResultsList, 10);

      expect(component.selectedResult()?.Comments).toBe('From list');
    });

    // Verifies a results list without the requested OID falls back to the ext-screen payload
    it('should fall back to the extended screen data when the OID is not in the list', () => {
      const extScreen = { Data: buildResult({ OID: 10, CollectRoom: 'EXT' }) };

      component['onResultLoaded'](
        extScreen as MicrobiologyResultsExtendedScreenTuple,
        { Results: [buildResult({ OID: 999 })] } as MicroResultsList,
        10
      );

      expect(component.selectedResult()?.CollectRoom).toBe('EXT');
    });

    // Verifies the merge is skipped entirely when no results list is supplied
    it('should use the extended screen data when no results list is supplied', () => {
      const extScreen = { Data: buildResult({ CollectRoom: 'EXT' }) };

      component['onResultLoaded'](extScreen as MicrobiologyResultsExtendedScreenTuple);

      expect(component.selectedResult()?.CollectRoom).toBe('EXT');
    });

    // Verifies the merge is skipped when no OID is supplied (0 must not match a row)
    it('should skip the merge when no OID is supplied', () => {
      const extScreen = { Data: buildResult({ CollectRoom: 'EXT' }) };

      component['onResultLoaded'](
        extScreen as MicrobiologyResultsExtendedScreenTuple,
        { Results: [buildResult({ CollectRoom: 'LIST' })] } as MicroResultsList
      );

      expect(component.selectedResult()?.CollectRoom).toBe('EXT');
    });

    // Verifies the `if (!result) return;` guard stops before the detail view is built
    it('should return early when the response carries no data', () => {
      const spy = spyOn(component as never, 'initializeDetailView');

      component['onResultLoaded'](null);

      expect(component.selectedResult()).toBeUndefined();
      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies an unlocked record proceeds to build the detail view
    it('should initialise the detail view when the record is not locked', () => {
      const spy = spyOn(component as never, 'initializeDetailView');

      component['onResultLoaded']({
        Data: buildResult(),
      } as MicrobiologyResultsExtendedScreenTuple);

      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies the Access Log patient/encounter identity patch applies when the merged result is
    // missing PatientOID (the ext-screen/list DTOs do not always carry these OIDs)
    it('should patch PatientOID onto the loaded result when the API omitted it', () => {
      spyOn(component as never, 'initializeDetailView');
      const extScreen = { Data: { OID: 10, PatientOID: undefined, EncounterOID: 1 } };

      component['onResultLoaded'](extScreen as never);

      expect(component.selectedResult()?.PatientOID).toBe(1);
    });

    // Verifies the same patch for EncounterOID
    it('should patch EncounterOID onto the loaded result when the API omitted it', () => {
      spyOn(component as never, 'initializeDetailView');
      const extScreen = { Data: { OID: 10, PatientOID: 1, EncounterOID: undefined } };

      component['onResultLoaded'](extScreen as never);

      expect(component.selectedResult()?.EncounterOID).toBe(1);
    });

    // Verifies theData is kept in sync for the pill/session machinery
    it('should keep theData in sync with the selected result', () => {
      spyOn(component as never, 'initializeDetailView');

      component['onResultLoaded']({
        Data: buildResult({ OID: 21 }),
      } as MicrobiologyResultsExtendedScreenTuple);

      expect(component.theData?.OID).toBe(21);
    });

    // Verifies LockID preservation during merge when API doesn't return one
    it('should preserve existing LockID during merge when API response has no LockID', () => {
      spyOn(component as never, 'initializeDetailView');
      component.theData = buildResult({ OID: 10, LockID: 123 });
      const full = buildResult({ OID: 10, CollectRoom: '9C' });
      const extScreen = {
        Data: { OID: 10, LockID: null, ExtScreenID: 'MICRO1' },
      } as MicrobiologyResultsExtendedScreenTuple;

      component['onResultLoaded'](extScreen, { Results: [full] } as MicroResultsList, 10);

      expect(component.selectedResult()?.LockID).toBe(123);
      expect(component.theData?.LockID).toBe(123);
    });

    // Verifies LockID preservation when no merge happens and API doesn't return one
    it('should preserve existing LockID when no merge happens and API response has no LockID', () => {
      spyOn(component as never, 'initializeDetailView');
      component.theData = buildResult({ OID: 10, LockID: 456 });
      const extScreen = {
        Data: buildResult({ OID: 10, CollectRoom: 'EXT', LockID: null }),
      } as MicrobiologyResultsExtendedScreenTuple;

      component['onResultLoaded'](extScreen);

      expect(component.selectedResult()?.LockID).toBe(456);
      expect(component.theData?.LockID).toBe(456);
    });

    // Verifies new LockID is used when API returns one during merge
    it('should use new LockID from API during merge when provided', () => {
      spyOn(component as never, 'initializeDetailView');
      component.theData = buildResult({ OID: 10, LockID: 123 });
      const full = buildResult({ OID: 10, CollectRoom: '9C' });
      const extScreen = {
        Data: { OID: 10, LockID: 789, ExtScreenID: 'MICRO1' },
      } as MicrobiologyResultsExtendedScreenTuple;

      component['onResultLoaded'](extScreen, { Results: [full] } as MicroResultsList, 10);

      expect(component.selectedResult()?.LockID).toBe(789);
      expect(component.theData?.LockID).toBe(789);
    });

    // Verifies LockID is not added when neither API nor theData has one
    it('should not add LockID when neither API response nor theData has one', () => {
      spyOn(component as never, 'initializeDetailView');
      component.theData = buildResult({ OID: 10, LockID: null });
      const extScreen = {
        Data: buildResult({ OID: 10, CollectRoom: 'EXT', LockID: null }),
      } as MicrobiologyResultsExtendedScreenTuple;

      component['onResultLoaded'](extScreen);

      expect(component.selectedResult()?.LockID).toBeNull();
      expect(component.theData?.LockID).toBeNull();
    });

    // Verifies LockID preservation works when theData exists but result list merge happens
    it('should preserve existing LockID during result list merge when API has undefined LockID', () => {
      spyOn(component as never, 'initializeDetailView');
      component.theData = buildResult({ OID: 10, LockID: 555 });
      const full = buildResult({ OID: 10, CollectRoom: '9C', LockID: undefined });
      const extScreen = {
        Data: { OID: 10, LockID: undefined, ExtScreenID: 'MICRO1' },
      } as MicrobiologyResultsExtendedScreenTuple;

      component['onResultLoaded'](extScreen, { Results: [full] } as MicroResultsList, 10);

      expect(component.selectedResult()?.LockID).toBe(555);
      expect(component.theData?.LockID).toBe(555);
    });

    // Verifies the default (logAccess=true) path logs the "opened this record" Access entry —
    // the normal load-by-navigation case.
    it('should log an Access entry by default', () => {
      spyOn(component as never, 'initializeDetailView');
      const accessLogSpy = spyOn(component as never, 'accessLogAdd');

      component['onResultLoaded']({ Data: buildResult({ OID: 10 }) } as MicrobiologyResultsExtendedScreenTuple);

      expect(accessLogSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies logAccess=false suppresses the Access entry — used by refreshCurrentResult()'s
    // post-save re-fetch, where persistResult()/persistResultAndClose() already logged the
    // Create/Modify entry for that same Save via logSaveModify().
    it('should not log an Access entry when logAccess is false', () => {
      spyOn(component as never, 'initializeDetailView');
      const accessLogSpy = spyOn(component as never, 'accessLogAdd');

      component['onResultLoaded'](
        { Data: buildResult({ OID: 10 }) } as MicrobiologyResultsExtendedScreenTuple,
        undefined,
        undefined,
        false
      );

      expect(accessLogSpy).not.toHaveBeenCalled();
    });

    // Verifies formState is derived from the loaded record — Medical History's Create-vs-Modify
    // approach — so a saved record's later save is correctly audited as Modify.
    it('should set formState to Modify when the loaded result has an OID', () => {
      spyOn(component as never, 'initializeDetailView');

      component['onResultLoaded']({ Data: buildResult({ OID: 10 }) } as MicrobiologyResultsExtendedScreenTuple);

      expect(component['formState']).toBe('Modify');
    });

    // Verifies a record with no OID (theoretical — onResultLoaded is only reached for existing
    // results) still resolves formState consistently rather than leaving it stale.
    it('should set formState to New when the loaded result has no OID', () => {
      spyOn(component as never, 'initializeDetailView');

      component['onResultLoaded']({ Data: { ...buildResult(), OID: 0 } } as MicrobiologyResultsExtendedScreenTuple);

      expect(component['formState']).toBe('New');
    });
  });

  describe('initializeDetailView()', () => {
    beforeEach(() => {
      spyOn(component['cd'], 'detectChanges');
    });

    // Verifies the detail view opens with the module marked initialised
    it('should open the detail view', () => {
      component.selectedResult.set(buildResult());
      component.showDetailView.set(false);
      component.moduleInitialized.set(false);

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.moduleInitialized()).toBeTrue();
      expect(component.showDetailView()).toBeTrue();
    });

    // Verifies episodeOID is adopted from the loaded result
    it('should adopt the OID of the loaded result as the episode OID', () => {
      component.selectedResult.set(buildResult({ OID: 55 }));

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.episodeOID).toBe(55);
    });

    // Verifies the `|| this.episodeOID` fallback: a result with no OID (e.g. reached this branch
    // before a save has ever stored one) must not blank out an episode OID already held.
    it('should keep the existing episode OID when the loaded result has none', () => {
      component['episodeOID'] = 33;
      component.selectedResult.set(buildResult({ OID: 0 }));

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.episodeOID).toBe(33);
    });

    // Verifies an interfaced result reveals the Interface Transaction tab
    it('should reveal the interface tab for an interfaced result', () => {
      component.selectedResult.set(buildResult({ InterfaceTransaction: 'MSH|TEST' }));

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.isInterfaced()).toBeTrue();
      expect(component.showInterfaceTab()).toBeTrue();
    });

    // Verifies a manually entered result keeps the Interface tab hidden
    it('should keep the interface tab hidden for a non-interfaced result', () => {
      component.selectedResult.set(buildResult());

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.isInterfaced()).toBeFalse();
      expect(component.showInterfaceTab()).toBeFalse();
    });

    // Verifies the Responses tab appears only when responses came back
    it('should reveal the responses tab when responses exist', () => {
      component.selectedResult.set(buildResult({ Response: [{ ResponseText: 'x' }] as never }));

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.showResponsesTab()).toBeTrue();
    });

    // Verifies the View Attached gate combines the permission and the attach flag
    it('should enable View Attached with the permission and attach flag', () => {
      component.canCreateInfection.set(true);
      component.selectedResult.set(buildResult({ AttachImportFlag: 'Y' }));

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.canViewAttached()).toBeTrue();
    });

    // Verifies the freshly loaded form is pristine so the dirty guard does not fire
    it('should leave the form pristine and hide the spinner', () => {
      const spinnerSpy = spyOn(spinner, 'hide');
      component.selectedResult.set(buildResult());
      component.microResultForm.markAsDirty();

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.microResultForm.pristine).toBeTrue();
      expect(spinnerSpy).toHaveBeenCalled();
    });

    // Verifies inquiry mode locks the freshly loaded form to read-only
    it('should set the form to inquiry mode when isInquiryMode is true', () => {
      const spy = spyOn(ModuleComponent.prototype, 'setInquiryMode' as never);
      component.selectedResult.set(buildResult());
      component.isInquiryMode = true;

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies the form stays editable in entry mode (isInquiryMode false)
    // A saved result (OID > 0) with no LockID now falls back to read-only regardless of
    // isInquiryMode — the cross-module IE/II access fallback added alongside this test's original
    // intent (see initializeDetailView()'s `result?.OID > 0 && !result?.LockID` branch). Give the
    // result a real LockID so entry mode's "leave it editable" behaviour is what's actually exercised.
    it('should leave the form editable when isInquiryMode is false', () => {
      const spy = spyOn(ModuleComponent.prototype, 'setInquiryMode' as never);
      component.selectedResult.set(buildResult({ LockID: 123 }));
      component.isInquiryMode = false;

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies the comment sidebar and document count are wired for the loaded result
    it('should register the comment sidebar and document count', () => {
      const commentSpy = jasmine.createSpy('registerForSidebarComments');
      (component as unknown as { registerForSidebarComments: () => void }).registerForSidebarComments = commentSpy;
      const docSpy = spyOn(component as never, 'initDocumentList');
      component.selectedResult.set(buildResult());

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(commentSpy).toHaveBeenCalledTimes(1);
      expect(docSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies the first user-fields load stores the data without retriggering the control
    it('should store the extended screen data on first load without retriggering', () => {
      const spy = spyOn(uiControlService, 'setRetrigger');
      component.selectedResult.set(buildResult());
      component.loadedUserFields.set(false);

      component['initializeDetailView']({
        ExtScreenData: { FormOID: 5 },
      } as MicrobiologyResultsExtendedScreenTuple);

      expect(component.extScreenDataSig()).toEqual({ FormOID: 5 } as never);
      expect(component.loadedUserFields()).toBeTrue();
      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies the `if (response?.ExtScreenData)` false branch leaves the signal alone
    it('should leave the extended screen signal untouched when no user fields came back', () => {
      component.selectedResult.set(buildResult());
      component.extScreenDataSig.set(null);

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.extScreenDataSig()).toBeNull();
      expect(component.loadedUserFields()).toBeFalse();
    });

    // Verifies that form is enabled when there's a valid lock in entry mode
    it('should enable the form when there is a valid lock in entry mode', () => {
      const spy = spyOn(ModuleComponent.prototype, 'setInquiryMode' as never);
      component.selectedResult.set(buildResult({ LockID: 123 }));
      component.isInquiryMode = false;
      setRouteParams({ PatientOID: '1', EncounterOID: '1', FunctionCode: 'MICE' });

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.isInquiryMode).toBeFalse();
      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies that inquiry mode is set when isInquiryMode flag is true
    it('should set inquiry mode when isInquiryMode flag is true', () => {
      const spy = spyOn<any>(ModuleComponent.prototype, 'setInquiryMode');
      component.selectedResult.set(buildResult({ LockID: 123 }));
      component.isInquiryMode = true;
      setRouteParams({ PatientOID: '1', EncounterOID: '1', FunctionCode: 'MICI' });

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.isInquiryMode).toBeTrue();
      expect(spy).toHaveBeenCalledWith(
        component.selectedResult(),
        MidasFunctions.MICI,
        MidasFunctions.MICE,
        component.microResultForm,
        'Microbiology Result Entry - Read-Only'
      );
    });

    // Verifies that inquiry mode is not set when isInquiryMode flag is false
    it('should not set inquiry mode when isInquiryMode flag is false', () => {
      const spy = spyOn<any>(ModuleComponent.prototype, 'setInquiryMode');
      component.selectedResult.set(buildResult({ LockID: 123 }));
      component.isInquiryMode = false;
      setRouteParams({ PatientOID: '1', EncounterOID: '1', FunctionCode: 'MICE' });

      component['initializeDetailView']({} as MicrobiologyResultsExtendedScreenTuple);

      expect(component.isInquiryMode).toBeFalse();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  // FORM VALIDATION
  describe('FORM VALIDATION — populateForm()', () => {
    // Verifies the null guard so a cleared selection cannot throw
    it('should return early when there is no selected result', () => {
      component.selectedResult.set(null);

      expect(() => component['populateForm']()).not.toThrow();
    });

    // Verifies every General-tab control is patched from the loaded result
    it('should patch the General tab from the result', () => {
      component.selectedResult.set(
        buildResult({
          ResultID: 'MR777',
          CollectDate: '2026-02-01',
          CollectTime: '08:15',
          CollectRoom: '3B',
          CultureSite: 'Left arm',
          OrderNumber: 'ORD-1',
          ReceivedDate: '2026-02-02',
          ReceivedTime: '10:00',
          ResultStatus: 'Final',
        })
      );

      component['populateForm']();
      const general = component.microResultForm.get('GeneralTab').getRawValue();

      expect(general.ResultID).toBe('MR777');
      expect(general.CollectDate).toBe('2026-02-01');
      expect(general.CollectRoom).toBe('3B');
      expect(general.CultureSite).toBe('Left arm');
      expect(general.OrderNumber).toBe('ORD-1');
      expect(general.ReceivedDate).toBe('2026-02-02');
      expect(general.ResultStatus).toBe('Final');
      // The rendered cm-time controls normalise the patched value to `h:mm A`
      expect(general.CollectTime).toBe('8:15 AM');
      expect(general.ReceivedTime).toBe('10:00 AM');
    });

    // Verifies the status date/time controls are named StatusDate/StatusTime but sourced
    // from the API's ResultStatusDate/ResultStatusTime fields
    it('should map ResultStatusDate/Time onto the StatusDate/StatusTime controls', () => {
      component.selectedResult.set(buildResult({ ResultStatusDate: '2026-02-03', ResultStatusTime: '13:45' }));

      component['populateForm']();
      const general = component.microResultForm.get('GeneralTab').getRawValue();

      expect(general.StatusDate).toBe('2026-02-03');
      // The rendered cm-time control normalises the patched value to `h:mm A`
      expect(general.StatusTime).toBe('1:45 PM');
    });

    // Verifies missing text fields become '' and missing dictionary fields become null
    it('should fall back to empty strings and nulls for missing fields', () => {
      component.selectedResult.set({ OID: 1 } as MicrobiologyResults);

      component['populateForm']();
      const general = component.microResultForm.get('GeneralTab').getRawValue();

      expect(general.ResultID).toBe('');
      expect(general.CollectDate).toBe('');
      expect(general.CollectLocation).toBeNull();
      expect(general.CultureSource).toBeNull();
      expect(general.DiagnosticTest).toBeNull();
      expect(general.OrderingProvider).toBeNull();
      expect(general.ResultReviewStatus).toBeNull();
    });

    // Verifies the comments tab is patched from the result
    it('should patch the comments tab', () => {
      component.selectedResult.set(buildResult({ Comments: 'MRSA precautions' }));

      component['populateForm']();

      expect(component.microResultForm.get('CommentsTab.Comments').value).toBe('MRSA precautions');
    });

    // Verifies missing comments become an empty string, not undefined
    it('should patch an empty comment when the result has none', () => {
      component.selectedResult.set(buildResult({ Comments: null }));

      component['populateForm']();

      expect(component.microResultForm.get('CommentsTab.Comments').value).toBe('');
    });

    // Verifies one Files control is created per attachment
    it('should build one Files control per attachment', () => {
      component.selectedResult.set(
        buildResult({
          Files: [
            { File: { OID: 5, Name: 'a.pdf', Code: '' } },
            { File: { OID: 6, Name: 'b.pdf', Code: '' } },
          ] as never,
        })
      );

      component['populateForm']();
      const files = component.microResultForm.get('Files') as UntypedFormArray;

      expect(files.length).toBe(2);
      expect(files.at(0).value.File.OID).toBe(5);
    });

    // Verifies a single empty placeholder is kept when there are no attachments,
    // which is what Filefunctions needs to open the attach dialog
    it('should keep a single empty Files placeholder when there are no attachments', () => {
      component.selectedResult.set(buildResult({ Files: [] }));

      component['populateForm']();
      const files = component.microResultForm.get('Files') as UntypedFormArray;

      expect(files.length).toBe(1);
      expect(files.at(0).value.File.OID).toBe(0);
    });

    // Verifies an attachment with no File object still yields a usable placeholder value
    it('should substitute a placeholder for an attachment with no File object', () => {
      component.selectedResult.set(buildResult({ Files: [{}] as never }));

      component['populateForm']();
      const files = component.microResultForm.get('Files') as UntypedFormArray;

      expect(files.at(0).value.File).toEqual({ OID: 0, Code: '', Name: '' });
    });

    // Verifies an interfaced result is read-only except Review Status and Comments
    it('should disable the General tab except Review Status for an interfaced result', () => {
      component.selectedResult.set(buildResult({ InterfaceTransaction: 'MSH|TEST' }));
      component.isInterfaced.set(true);

      component['populateForm']();

      expect(component.microResultForm.get('GeneralTab.ResultID').disabled).toBeTrue();
      expect(component.microResultForm.get('GeneralTab.ResultReviewStatus').enabled).toBeTrue();
      expect(component.microResultForm.get('CommentsTab').enabled).toBeTrue();
    });

    // Verifies a manually entered result stays fully editable
    it('should enable the General tab for a non-interfaced result', () => {
      component.microResultForm.get('GeneralTab').disable();
      component.selectedResult.set(buildResult());
      component.isInterfaced.set(false);

      component['populateForm']();

      expect(component.microResultForm.get('GeneralTab').enabled).toBeTrue();
    });

    // Verifies Result ID is mandatory only on an editable, non-interfaced result
    it('should make Result ID mandatory in entry mode on a non-interfaced result', () => {
      component.selectedResult.set(buildResult({ ResultID: '' }));
      component.isInterfaced.set(false);
      component.isInquiryMode = false;

      component['populateForm']();

      expect(component.microResultForm.get('GeneralTab.ResultID').hasError('required')).toBeTrue();
    });

    // Verifies the interfaced branch clears the mandatory (the lab owns the ID)
    it('should clear the Result ID mandatory for an interfaced result', () => {
      component.selectedResult.set(buildResult({ ResultID: '', InterfaceTransaction: 'MSH' }));
      component.isInterfaced.set(true);
      component.isInquiryMode = false;

      component['populateForm']();

      // The interfaced branch disables the General tab, so assert on the error itself
      expect(component.microResultForm.get('GeneralTab.ResultID').hasError('required')).toBeFalse();
    });

    // Verifies the inquiry branch clears the mandatory (nothing can be saved).
    // The form is also disabled in inquiry mode, so `.valid` reads false regardless
    // of validators (Angular reports disabled controls as status DISABLED, not VALID) —
    // assert on the error itself, as the interfaced-branch test above does.
    it('should clear the Result ID mandatory in inquiry mode', () => {
      component.selectedResult.set(buildResult({ ResultID: '' }));
      component.isInterfaced.set(false);
      component.isInquiryMode = true;

      component['populateForm']();

      expect(component.microResultForm.get('GeneralTab.ResultID').hasError('required')).toBeFalse();
    });
  });

  // Cache-invalid characters (^, ~, \) must be rejected on the free-text General tab fields,
  // matching the shared noInvalidCacheCharacters() rule used across the other modules.
  describe('FORM VALIDATION — invalid cache characters', () => {
    const freeTextFields = ['CultureSite', 'CollectRoom', 'OrderNumber', 'ResultStatus'];

    freeTextFields.forEach((field) => {
      // Verifies each character is reported individually so the message names it
      ['^', '~', '\\'].forEach((char) => {
        it(`should reject '${char}' in ${field}`, () => {
          const control = component.microResultForm.get(`GeneralTab.${field}`);
          control.setValue(`abc${char}def`);

          expect(control.hasError('invalidCacheCharacters')).toBeTrue();
          expect(control.errors.invalidCacheCharacters).toBe(char);
        });
      });

      // Verifies ordinary text is accepted
      it(`should accept plain text in ${field}`, () => {
        const control = component.microResultForm.get(`GeneralTab.${field}`);
        control.setValue('Left lower lobe 12');

        expect(control.valid).toBeTrue();
      });

      // Verifies an empty value is not flagged — none of these fields are mandatory
      it(`should accept an empty ${field}`, () => {
        const control = component.microResultForm.get(`GeneralTab.${field}`);
        control.setValue('');

        expect(control.valid).toBeTrue();
      });

      // Verifies an invalid character blocks the save, so the user is forced to correct it
      it(`should invalidate the form when ${field} contains an invalid character`, () => {
        component.microResultForm.get(`GeneralTab.${field}`).setValue('a^b');

        expect(component.microResultForm.invalid).toBeTrue();
      });
    });

    // Verifies multiple offending characters are listed together in the message
    it('should list every offending character in the error message', () => {
      const control = component.microResultForm.get('GeneralTab.CultureSite');
      control.setValue('a^b~c');

      expect(control.errors.invalidCacheCharacters).toBe('^ or ~');
    });

    // The comment is typed in the shared side panel, which rejects the same characters. The module-side
    // control has to carry the validator too, because that is what the toolbar guards read (Document
    // list / Comments) — mirrors Quality Management's `_Abstract`.
    ['^', '~', '\\'].forEach((char) => {
      it(`should reject '${char}' in the sidebar comment`, () => {
        const control = component.microResultForm.get('CommentsTab.Comments');
        control.setValue(`note${char}text`);

        expect(control.hasError('invalidCacheCharacters')).toBeTrue();
        expect(control.errors.invalidCacheCharacters).toBe(char);
        expect(component.microResultForm.invalid).toBeTrue();
      });
    });

    // Verifies a stored secure comment (header lines and all) is accepted
    it('should accept a plain comment', () => {
      const control = component.microResultForm.get('CommentsTab.Comments');
      control.setValue('--- 01/15/2026 09:30 by ABC ---\nCulture reviewed with the lab.');

      expect(control.valid).toBeTrue();
    });

    // Verifies the $C(4) marker cm-comment prefixes to an unsaved secure comment is not flagged —
    // buildSavePayload() strips it, so it must not make the form unsaveable in the meantime
    it('should accept the marker a secure comment carries while it is being edited', () => {
      const control = component.microResultForm.get('CommentsTab.Comments');
      control.setValue(`${String.fromCharCode(4)}--- 01/15/2026 09:30 by ABC ---\nNew note`);

      expect(control.valid).toBeTrue();
    });

    // Verifies an empty comment is not flagged — comments are never mandatory
    it('should accept an empty comment', () => {
      const control = component.microResultForm.get('CommentsTab.Comments');
      control.setValue('');

      expect(control.valid).toBeTrue();
    });
  });

  // A new Result ID must not collide with a result that already exists on the selection popup.
  describe('FORM VALIDATION — duplicate Result ID', () => {
    /** The debounce applied to the field-level uniqueness check. */
    const DEBOUNCE_MS = 300;

    /** Types a Result ID and lets the debounced uniqueness check run. */
    const enterResultID = (resultID: string): void => {
      component.microResultForm.get('GeneralTab.ResultID').setValue(resultID);
      tick(DEBOUNCE_MS);
    };

    /** Loads a saved result into the form and restarts the Result ID watcher on the loaded value. */
    const loadResult = (result: MicrobiologyResults): void => {
      component.selectedResult.set(result);
      component['populateForm']();
      // populateForm() patches the form, which emits on valueChanges. Re-subscribing afterwards drops
      // the debounce timer that emission started outside the test's fake async zone, where tick() cannot
      // reach it — otherwise the first value typed by a test reuses that unreachable timer.
      component.subSink.unsubscribe();
      component['watchResultIDChanges']();
    };

    beforeEach(() => {
      // A saved result being edited — its own Result ID must never be reported as a duplicate.
      // The date is in the entry format the syntax validator accepts, so the form is valid to save.
      loadResult(buildResult({ OID: 10, ResultID: 'MR010', CollectDate: '01/15/2026' }));
    });

    // Verifies an ID already assigned to another result is flagged while the user types
    it('should flag a Result ID that belongs to another result', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(buildResult({ OID: 99, ResultID: 'MR099' })));

      enterResultID('MR099');

      expect(microbiologyServiceMock.getMicroResultByID).toHaveBeenCalledWith('MR099');
      expect(component.duplicateResultID()).toBeTrue();
      expect(component.microResultForm.get('GeneralTab.ResultID').errors.message).toBe(DUPLICATE_RESULT_ID_MESSAGE);
      expect(component.microResultForm.invalid).toBeTrue();
    }));

    // Verifies the check is debounced so it does not fire on every keystroke
    it('should not call the lookup before the debounce elapses', fakeAsync(() => {
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR0');
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR09');
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR099');

      expect(microbiologyServiceMock.getMicroResultByID).not.toHaveBeenCalled();

      tick(DEBOUNCE_MS);

      expect(microbiologyServiceMock.getMicroResultByID).toHaveBeenCalledOnceWith('MR099');
    }));

    // Verifies the ID of the result being edited is not reported as a duplicate of itself
    it('should not flag the Result ID of the result being edited', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(buildResult({ OID: 10, ResultID: 'MR011' })));

      enterResultID('MR011');

      expect(component.duplicateResultID()).toBeFalse();
      expect(component.microResultForm.get('GeneralTab.ResultID').errors).toBeNull();
    }));

    // Verifies the value loaded into the form is never sent to the lookup
    it('should not check the Result ID that was just loaded into the form', fakeAsync(() => {
      component.selectedResult.set(buildResult({ OID: 12, ResultID: 'MR012' }));
      component['populateForm']();
      tick(DEBOUNCE_MS);

      expect(microbiologyServiceMock.getMicroResultByID).not.toHaveBeenCalled();
    }));

    // Verifies an unknown ID is accepted
    it('should accept a Result ID that is not in use', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of({} as MicrobiologyResults));

      enterResultID('MR900');

      expect(component.duplicateResultID()).toBeFalse();
    }));

    // Verifies the duplicate flag is cleared once the user corrects the ID
    it('should clear the duplicate error when the ID is corrected', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(buildResult({ OID: 99, ResultID: 'MR099' })));
      enterResultID('MR099');
      expect(component.duplicateResultID()).toBeTrue();

      microbiologyServiceMock.getMicroResultByID.and.returnValue(of({} as MicrobiologyResults));
      enterResultID('MR900');

      expect(component.duplicateResultID()).toBeFalse();
      expect(component.microResultForm.get('GeneralTab.ResultID').errors).toBeNull();
    }));

    // Verifies a cleared ID is not looked up — the required validator reports it instead
    it('should not look up a blank Result ID', fakeAsync(() => {
      enterResultID('');

      expect(microbiologyServiceMock.getMicroResultByID).not.toHaveBeenCalled();
      expect(component.duplicateResultID()).toBeFalse();
    }));

    // Verifies a failed lookup does not block the user
    it('should not flag a duplicate when the lookup fails', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(throwError(() => new Error('down')));

      enterResultID('MR099');

      expect(component.duplicateResultID()).toBeFalse();
    }));

    // Verifies a Save clicked before the debounce elapses is still blocked
    it('should block the save when the pre-save check finds a duplicate', () => {
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave');
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(buildResult({ OID: 99, ResultID: 'MR099' })));
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR099');

      component.saveResult();

      expect(component.duplicateResultID()).toBeTrue();
      expect(processInvalidSaveSpy).toHaveBeenCalledOnceWith(MicrobiologyTabs);
      expect(microbiologyServiceMock.setMicroResult).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies Save & close is guarded by the same pre-save check
    it('should block save & close when the pre-save check finds a duplicate', () => {
      const processInvalidSaveSpy = spyOn(component, 'processInvalidSave');
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(buildResult({ OID: 99, ResultID: 'MR099' })));
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR099');

      component.saveAndClose();

      expect(processInvalidSaveSpy).toHaveBeenCalledOnceWith(MicrobiologyTabs);
      expect(microbiologyServiceMock.setMicroResult).not.toHaveBeenCalled();
    });

    // Verifies a queued document request is dropped when the save is blocked
    it('should reset the document generation selection when the save is blocked', () => {
      spyOn(component, 'processInvalidSave');
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(buildResult({ OID: 99, ResultID: 'MR099' })));
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR099');
      component.documentGenerateSelected = 'singleDocument';

      component.saveResult();

      expect(component.documentGenerateSelected).toBeNull();
    });

    // Verifies the createInfectionAfterSave flag is reset when duplicate Result ID is detected
    it('should reset the createInfectionAfterSave flag when the save is blocked by duplicate Result ID', () => {
      spyOn(component, 'processInvalidSave');
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(buildResult({ OID: 99, ResultID: 'MR099' })));
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR099');
      component['createInfectionAfterSave'] = true;

      component.saveResult();

      expect(component['createInfectionAfterSave']).toBeFalse();
      expect(microbiologyServiceMock.setMicroResult).not.toHaveBeenCalled();
    });

    // Verifies a unique ID reaches the API
    it('should save when the pre-save check confirms the ID is free', () => {
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR900');
      spyOn(component as never, 'refreshCurrentResult');

      component.saveResult();

      expect(microbiologyServiceMock.getMicroResultByID).toHaveBeenCalledWith('MR900');
      expect(microbiologyServiceMock.setMicroResult).toHaveBeenCalledTimes(1);
    });

    // Verifies an interfaced (read-only) Result ID is never checked for uniqueness — the save itself
    // is refused here so the assertion isolates the pre-save duplicate check from the unrelated
    // post-save resolveSavedResultOID() lookup (auditSuccessfulSave), which always runs by Result ID
    // regardless of the field's read-only state.
    it('should not check the Result ID when it is read-only', fakeAsync(() => {
      spyOn(component as never, 'refreshCurrentResult');
      microbiologyServiceMock.setMicroResult.and.returnValue(of(false));
      component.isInterfaced.set(true);
      component['populateForm']();
      microbiologyServiceMock.getMicroResultByID.calls.reset();

      component.saveResult();
      tick(DEBOUNCE_MS);

      expect(microbiologyServiceMock.getMicroResultByID).not.toHaveBeenCalled();
    }));
  });

  describe('addNewResult()', () => {
    // Verifies the next Result ID is pulled from the API and seeded into the new result
    it('should seed the new result with the generated Result ID', () => {
      microbiologyServiceMock.getNextMicroResultID.and.returnValue(of('MR555'));

      component.addNewResult();

      expect(component.selectedResult()?.ResultID).toBe('MR555');
    });

    // Verifies a blank generated ID is normalised to an empty string
    it('should fall back to an empty Result ID when the API returns nothing', () => {
      microbiologyServiceMock.getNextMicroResultID.and.returnValue(of(null));

      component.addNewResult();

      expect(component.selectedResult()?.ResultID).toBe('');
    });

    // Verifies the form still opens when the ID endpoint is unavailable
    it('should still open the form with an empty Result ID when the API fails', () => {
      microbiologyServiceMock.getNextMicroResultID.and.returnValue(throwError(() => new Error('404')));

      component.addNewResult();

      expect(component.selectedResult()?.ResultID).toBe('');
      expect(component.showDetailView()).toBeTrue();
    });
  });

  describe('loadExtScreenDataForNewResult()', () => {
    it('should load and expose extended screen data for a new result', () => {
      const extScreenData = { FormOID: 42 } as never;
      microbiologyServiceMock.getMicroResult.and.returnValue(
        of({ Data: buildResult({ OID: 0 }), ExtScreenData: extScreenData } as MicrobiologyResultsExtendedScreenTuple)
      );

      component['loadExtScreenDataForNewResult']();

      expect(component.extScreenDataSig()).toEqual(extScreenData);
      expect(component.extScreenData).toEqual(extScreenData);
      expect(component.loadedUserFields()).toBeTrue();
      expect(microbiologyServiceMock.getMicroResult).toHaveBeenCalledWith(1, 0, component.isInquiryMode);
    });

    // AB#UF-retention: GetMicroResult(oid=0) hands back a temp, session-scoped ExtScreenID that the
    // User Fields values are saved under. Unlike onResultLoaded() for an existing record, nothing else
    // stamps this identity onto selectedResult()/theData for a brand-new record — without it, the save
    // payload posts ExtScreenID blank, the server never persists a permanent key, and every later
    // GetMicroResult(oid=<newOID>) mints a fresh, unrelated ExtScreenID that finds no saved data.
    it('should stamp the temp ExtScreenID from Data onto selectedResult() and theData', () => {
      component.selectedResult.set(buildResult({ OID: 0, ExtScreenID: undefined }));
      microbiologyServiceMock.getMicroResult.and.returnValue(
        of({
          Data: buildResult({ OID: 0, ExtScreenID: '37223.1' }),
          ExtScreenData: { FormOID: 42 } as never,
        } as MicrobiologyResultsExtendedScreenTuple)
      );

      component['loadExtScreenDataForNewResult']();

      expect(component.selectedResult()?.ExtScreenID).toBe('37223.1');
      expect(component.theData?.ExtScreenID).toBe('37223.1');
    });

    // A response whose "dummy" Data carries no ExtScreenID must not blank out one already held —
    // only a genuine, non-empty identity is worth stamping.
    it('should leave an existing ExtScreenID untouched when the response carries none', () => {
      component.selectedResult.set(buildResult({ OID: 0, ExtScreenID: '37223.1' }));
      microbiologyServiceMock.getMicroResult.and.returnValue(
        of({
          Data: buildResult({ OID: 0, ExtScreenID: undefined }),
          ExtScreenData: { FormOID: 42 } as never,
        } as MicrobiologyResultsExtendedScreenTuple)
      );

      component['loadExtScreenDataForNewResult']();

      expect(component.selectedResult()?.ExtScreenID).toBe('37223.1');
    });

    // If the response arrives with no selectedResult() to stamp onto (e.g. the record was cleared out
    // from under the in-flight call), the write must be skipped rather than fabricating a result.
    it('should not fabricate a selectedResult() when none is set', () => {
      component.selectedResult.set(null);
      microbiologyServiceMock.getMicroResult.and.returnValue(
        of({
          Data: buildResult({ OID: 0, ExtScreenID: '37223.1' }),
          ExtScreenData: { FormOID: 42 } as never,
        } as MicrobiologyResultsExtendedScreenTuple)
      );

      component['loadExtScreenDataForNewResult']();

      expect(component.selectedResult()).toBeNull();
    });
  });

  describe('initNewResult()', () => {
    // Verifies a new result is keyed to the route's patient/encounter with OID 0
    it('should build an unsaved result for the route patient and encounter', () => {
      component['initNewResult']('MR900');

      expect(component.selectedResult()).toEqual(
        jasmine.objectContaining({
          OID: 0,
          PatientOID: 1,
          EncounterOID: 1,
          ResultID: 'MR900',
          Organisms: [],
          Response: [],
          AttachedEpisodes: [],
          ImportedEpisodes: [],
        })
      );
      expect(component.theData?.OID).toBe(0);
    });

    // Verifies a new result has no conditional tabs and cannot view attachments
    it('should clear the conditional tab and attachment flags', () => {
      component.isInterfaced.set(true);
      component.showInterfaceTab.set(true);
      component.showResponsesTab.set(true);
      component.canViewAttached.set(true);

      component['initNewResult']('MR900');

      expect(component.isInterfaced()).toBeFalse();
      expect(component.showInterfaceTab()).toBeFalse();
      expect(component.showResponsesTab()).toBeFalse();
      expect(component.canViewAttached()).toBeFalse();
    });

    // Verifies documents are generated against episode 0 until the result is saved
    it('should reset the moduleInfo episode OID to 0', () => {
      component.moduleInfo.EpisodeOID = '99';

      component['initNewResult']('MR900');

      expect(component.moduleInfo.EpisodeOID).toBe('0');
    });

    // Verifies the `if (this.moduleInfo)` guard when ngOnInit has not run yet
    it('should not throw when moduleInfo has not been built', () => {
      component.moduleInfo = null;

      expect(() => component['initNewResult']('MR900')).not.toThrow();
    });

    // Verifies formState starts at New independently for every new result, rather than carrying
    // over Modify from a previously saved result opened earlier in the same session — the audit
    // action (logSaveModify) reads this flag to decide Create vs Modify.
    it('should set formState to New', () => {
      component['formState'] = 'Modify';

      component['initNewResult']('MR900');

      expect(component['formState']).toBe('New');
    });

    // Verifies the new form opens clean so the unsaved-changes guard stays quiet
    it('should open a pristine detail view and stop loading', () => {
      component.microResultForm.markAsDirty();
      component.isLoading = true;

      component['initNewResult']('MR900');

      expect(component.microResultForm.pristine).toBeTrue();
      expect(component.showDetailView()).toBeTrue();
      expect(component.moduleInitialized()).toBeTrue();
      expect(component.isLoading).toBeFalse();
    });
  });

  describe('initDocumentList()', () => {
    // Verifies the document-count query is keyed to the entry function code and the route's
    // patient/encounter identity. The result's own OID plays no part here — FocusOID is always
    // left null; only setDocumentStorageKey() (below) is keyed off episodeOID.
    it('should build the document count query from the current result', () => {
      component.selectedResult.set(buildResult({ OID: 17 }));

      component['initDocumentList']();

      expect(component.valueData).toEqual(
        jasmine.objectContaining({
          FunctionCode: 'MICE',
          PatientOID: 1,
          EncounterOID: 1,
          FocusOID: null,
        })
      );
    });

    // Verifies FocusOID stays null for an unsaved result too — ReporTrackDocumentListQuery has no
    // per-episode field for initDocumentList() to populate from the result at all.
    it('should use a null focus OID for an unsaved result', () => {
      component.selectedResult.set(buildResult({ OID: 0 }));

      component['initDocumentList']();

      expect((component.valueData as { FocusOID: number }).FocusOID).toBeNull();
    });

    // Verifies the documentList FormArray the sidebar binds to is created once
    it('should add the documentList form array when it is missing', () => {
      (component.theForm as unknown as { removeControl: (n: string) => void }).removeControl('documentList');

      component['initDocumentList']();

      expect(component.theForm.get('documentList')).toBeTruthy();
    });

    // Verifies an existing documentList is left in place, keeping any loaded rows
    it('should keep an existing documentList form array', () => {
      component['initDocumentList']();
      const first = component.theForm.get('documentList');

      component['initDocumentList']();

      expect(component.theForm.get('documentList')).toBe(first);
    });

    // Verifies the per-result session storage key used by the document sidebar. initDocumentList()
    // does not read episodeOID off selectedResult() itself (only initializeDetailView() does that,
    // via `this.episodeOID = result.OID || this.episodeOID`), so the field is set directly here to
    // exercise setDocumentStorageKey() the same way a real load path would leave it.
    it('should build the document storage key from patient, encounter and result', () => {
      component.selectedResult.set(buildResult({ OID: 17 }));
      component['episodeOID'] = 17;

      component['initDocumentList']();

      expect(component.storageKey).toBe('docList_1_1_17');
    });

    // Verifies an unsaved result keys its documents under episode 0
    it('should build the storage key with 0 for an unsaved result', () => {
      component.selectedResult.set(buildResult({ OID: 0 }));

      component['initDocumentList']();

      expect(component.storageKey).toBe('docList_1_1_0');
    });

    // Verifies the count is refreshed so the Document list button shows a number
    it('should refresh the document count', () => {
      const spy = spyOn(component, 'countOfList');

      component['initDocumentList']();

      expect(spy).toHaveBeenCalledTimes(1);
    });
  });

  describe('countOfList()', () => {
    // countOfList() itself only updates documentLength/change detection and clears the
    // countOfDocument trigger — reopening the document sidebar on a refresh is handled by
    // ngAfterViewInit() (see 'should reopen the document sidebar when it was previously open'
    // above), not by countOfList(). Confirmed via `git log -p --follow` on the component: the
    // sidebarCommentService.setDocumentSidebarStatus(true) call that used to live inside
    // countOfList()'s documentCount(...).subscribe() callback (gated by a since-removed
    // isDoclistOpen flag) was deliberately removed in a refactor.
    it('should update document length and not reopen the sidebar when it is closed', fakeAsync(() => {
      const documentService = TestBed.inject(DocumentService);
      const markForCheckSpy = spyOn(component['cd'], 'markForCheck');
      const detectChangesSpy = spyOn(component['cd'], 'detectChanges');
      const documentStatusSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');

      (documentService.documentCount as jasmine.Spy).and.returnValue(of(7));
      component.documentSidebarEnabled = false;

      component.countOfList();
      tick();

      expect(component.documentLength).toBe(7);
      expect(markForCheckSpy).toHaveBeenCalled();
      expect(detectChangesSpy).toHaveBeenCalled();
      expect(documentStatusSpy).not.toHaveBeenCalledWith(true);
    }));
  });

  describe('storageListener()', () => {
    it('should refresh document count and mark the document list as updated for doc-updated events', () => {
      const countSpy = spyOn(component, 'countOfList');
      const listSpy = spyOn(component['coreService'].listOfDocument, 'set');

      component.selectedResult.set(buildResult({ OID: 27 }));
      component['episodeOID'] = 27;
      component.documentSidebarEnabled = true;

      component.storageListener(new StorageEvent('storage', { key: 'doc-updated' }));

      expect(component.storageKey).toBe('docList_1_1_27');
      expect(countSpy).toHaveBeenCalledWith(component.valueData);
      expect(listSpy).toHaveBeenCalledWith(true);
      expect(component.documentSidebarEnabled).toBeTrue();
    });

    it('should ignore unrelated storage events', () => {
      const countSpy = spyOn(component, 'countOfList');
      const listSpy = spyOn(component['coreService'].listOfDocument, 'set');

      component.storageListener(new StorageEvent('storage', { key: 'other-key' }));

      expect(countSpy).not.toHaveBeenCalled();
      expect(listSpy).not.toHaveBeenCalled();
    });
  });

  describe('ngDoCheck()', () => {
    it('should mark the footer item dirty when the form is dirty', () => {
      const dirtySpy = spyOn(component['openItemsService'], 'setItemIsDirty');
      const handleSpy = spyOn(component['openItemsService'], 'handleDirtyStatus');

      component.microResultForm.markAsDirty();
      component.ngDoCheck();

      expect(dirtySpy).toHaveBeenCalledWith(component.footerItemIndex, true);
      expect(handleSpy).toHaveBeenCalledWith(component.child, component.footerItemIndex);
    });

    it('should not mark the footer item dirty when the form is pristine', () => {
      const dirtySpy = spyOn(component['openItemsService'], 'setItemIsDirty');
      const handleSpy = spyOn(component['openItemsService'], 'handleDirtyStatus');

      component.microResultForm.markAsPristine();
      component.ngDoCheck();

      expect(dirtySpy).not.toHaveBeenCalled();
      expect(handleSpy).toHaveBeenCalledWith(component.child, component.footerItemIndex);
    });
  });

  describe('saveResult()', () => {
    let processInvalidSaveSpy: jasmine.Spy;
    let refreshSpy: jasmine.Spy;

    beforeEach(() => {
      processInvalidSaveSpy = spyOn(component, 'processInvalidSave');
      refreshSpy = spyOn(component as never, 'refreshCurrentResult');
    });

    // Verifies an invalid form is blocked and routed to the first invalid tab
    it('should block the save and process the invalid form', () => {
      component.microResultForm.get('GeneralTab.ResultID').setValue('');

      component.saveResult();

      expect(processInvalidSaveSpy).toHaveBeenCalledOnceWith(MicrobiologyTabs);
      expect(microbiologyServiceMock.setMicroResult).not.toHaveBeenCalled();
    });

    // Verifies the shared comment control is told the form was saved. The control clears the
    // Old_<id>_<function>_<patient>_<encounter>_<episode>_<n> session entries holding each old secure
    // comment's IsEditMode flag, so a comment opened with the pencil comes back LOCKED next time the
    // record is opened. Infection Control raises this at the top of saveForm(), before validation.
    it('should signal the comment control that the form was saved', () => {
      const saveClickedSpy = spyOn(TestBed.inject(RulesService), 'setclikedsaveformStatus');

      component.saveResult();

      expect(saveClickedSpy).toHaveBeenCalledWith(true);
    });

    // Verifies a queued document generation is dropped when validation fails
    it('should reset the document generation selection on a validation failure', () => {
      component.microResultForm.get('GeneralTab.ResultID').setValue('');
      component.documentGenerateSelected = 'singleDocument';

      component.saveResult();

      expect(component.documentGenerateSelected).toBeNull();
    });

    // Verifies the createInfectionAfterSave flag is reset when validation fails
    it('should reset the createInfectionAfterSave flag on a validation failure', () => {
      component.microResultForm.get('GeneralTab.ResultID').setValue('');
      component['createInfectionAfterSave'] = true;

      component.saveResult();

      expect(component['createInfectionAfterSave']).toBeFalse();
    });

    // Verifies stale invalid-tab markers are cleared before revalidating
    it('should clear the previous invalid tab markers', () => {
      component.invalidTabAndFields.set('General', new Set(['ResultID']));
      component.microResultForm.get('GeneralTab.ResultID').setValue('');

      component.saveResult();

      expect(component.invalidTabAndFields.has('General')).toBeFalse();
    });

    // Verifies a bad row in the Organisms grid marks the Organisms tab invalid, the same way a bad
    // GeneralTab field marks General — regression test for the tab never lighting up because
    // getTabReferences() had no ByField entry for the Organisms FormArray.
    it('should mark the Organisms tab invalid when an organism row is invalid', () => {
      processInvalidSaveSpy.and.callThrough();
      const organisms = component.microResultForm.get('OrganismsTab.Organisms') as UntypedFormArray;
      organisms.push(fb.control('', Validators.required));

      component.saveResult();

      expect(component.isTabValid('Organisms')).toBeFalse();
      expect(microbiologyServiceMock.setMicroResult).not.toHaveBeenCalled();
    });

    // Verifies invalid user fields block the save even when the main form is valid
    it('should block the save when the user fields cannot be saved', () => {
      component.child = { canSave: false, theForm: { invalid: false } } as never;

      component.saveResult();

      expect(processInvalidSaveSpy).toHaveBeenCalledOnceWith(MicrobiologyTabs);
      expect(microbiologyServiceMock.setMicroResult).not.toHaveBeenCalled();
    });

    // Verifies a comment Cache cannot store never reaches the API
    it('should block the save when the sidebar comment contains an invalid character', () => {
      spyOn(toastService, 'genericToast');
      component.microResultForm.get('CommentsTab.Comments').setValue('Culture reviewed ^ lab');

      component.saveResult();

      expect(microbiologyServiceMock.setMicroResult).not.toHaveBeenCalled();
    });

    // Verifies the user is told why. The comment is not on a tab, so processInvalidSave() adds nothing to
    // invalidTabAndFields and its own toast stays silent — Save would otherwise look like a dead click.
    it('should report a problem when only the comment is invalid', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      component.microResultForm.get('CommentsTab.Comments').setValue('Culture reviewed ^ lab');

      component.saveResult();

      expect(toastSpy).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    // Verifies the extra toast is suppressed when processInvalidSave() already reported a tab
    it('should not report a second problem when another field is invalid too', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      processInvalidSaveSpy.and.callFake(() => component.invalidTabAndFields.set('General', new Set(['ResultID'])));
      component.microResultForm.get('GeneralTab.CollectRoom').setValue('Room ^ 2');
      component.microResultForm.get('CommentsTab.Comments').setValue('Culture reviewed ^ lab');

      component.saveResult();

      expect(toastSpy).not.toHaveBeenCalled();
    });

    // Verifies an invalid user-fields form blocks the save
    it('should block the save when the user fields form is invalid', () => {
      component.child = { canSave: true, theForm: { invalid: true } } as never;
      component.documentGenerateSelected = 'groupDocument';

      component.saveResult();

      expect(processInvalidSaveSpy).toHaveBeenCalledOnceWith(MicrobiologyTabs);
      expect(component.documentGenerateSelected).toBeNull();
    });

    // Verifies the createInfectionAfterSave flag is reset when user fields validation fails
    it('should reset the createInfectionAfterSave flag when user fields form is invalid', () => {
      component.child = { canSave: false, theForm: { invalid: true } } as never;
      component['createInfectionAfterSave'] = true;

      component.saveResult();

      expect(component['createInfectionAfterSave']).toBeFalse();
      expect(microbiologyServiceMock.setMicroResult).not.toHaveBeenCalled();
    });

    // Verifies a valid form is sent to the API and the success toast is shown
    it('should save a valid form and confirm with a toast', () => {
      const toastSpy = spyOn(toastService, 'successToast');

      component.saveResult();

      expect(microbiologyServiceMock.setMicroResult).toHaveBeenCalledTimes(1);
      expect(toastSpy).toHaveBeenCalledTimes(1);
      expect(component.isDirty).toBeFalse();
      expect(component.microResultForm.pristine).toBeTrue();
      expect(refreshSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies the saved record is re-read in place rather than reopening the selection popup
    it('should refresh the current result rather than reloading the selection grid', () => {
      const gridSpy = spyOn(component, 'loadSelectionGrid');

      component.saveResult();

      expect(refreshSpy).toHaveBeenCalledTimes(1);
      expect(gridSpy).not.toHaveBeenCalled();
    });

    // Product decision (AB#1746690 comment thread — same behaviour required for Infection Control):
    // reopening a record already open in THIS browser must redirect to that open pill, not a fresh
    // one. rewriteURL() re-keys the pill/URL to the real OID and must run BEFORE the reload, mirroring
    // infection-ctrl.component.ts's identical fix.
    it('should re-key the pill/URL before refreshing the current result', () => {
      // refreshSpy (stubbed in the outer beforeEach) must still be a no-op when rewriteURL fires,
      // proving rewriteURL runs first rather than after the reload.
      const rewriteSpy = spyOn<any>(component, 'rewriteURL').and.callFake(() => {
        expect(refreshSpy).not.toHaveBeenCalled();
      });

      component.saveResult();

      expect(rewriteSpy).toHaveBeenCalledTimes(1);
      expect(refreshSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies the document sidebar closes on save so the refreshed data is visible,
    // while the comment sidebar is intentionally left open (user may want to keep editing comments)
    it('should close the document sidebar but keep the comment sidebar open on a successful save', () => {
      const commentSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const documentSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = true;

      component.saveResult();

      expect(commentSpy).not.toHaveBeenCalled();
      expect(documentSpy).toHaveBeenCalledWith(false);
    });

    // Verifies a closed document sidebar is left alone
    it('should not close the document sidebar when it is already closed', () => {
      const documentSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.documentSidebarEnabled = false;

      component.saveResult();

      expect(documentSpy).not.toHaveBeenCalled();
    });

    // Verifies a single-document request runs after the save and skips the refresh
    it('should generate a single document after the save', () => {
      const generate = {
        loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
        loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
      };
      (component as unknown as { generateDocumentsComponent: () => unknown }).generateDocumentsComponent = () =>
        generate;
      component.documentGenerateSelected = 'singleDocument';

      component.saveResult();

      expect(generate.loadSingleDocument).toHaveBeenCalledTimes(1);
      expect(generate.loadGroupDocument).not.toHaveBeenCalled();
      expect(component.documentGenerateSelected).toBeNull();
      expect(refreshSpy).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies a document-group request runs after the save
    it('should generate a document group after the save', () => {
      const generate = {
        loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
        loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
      };
      (component as unknown as { generateDocumentsComponent: () => unknown }).generateDocumentsComponent = () =>
        generate;
      component.documentGenerateSelected = 'groupDocument';

      component.saveResult();

      expect(generate.loadGroupDocument).toHaveBeenCalledTimes(1);
      expect(refreshSpy).not.toHaveBeenCalled();
    });

    // Verifies the newly saved episode OID reaches the document generator
    it('should update the moduleInfo episode OID before generating documents', () => {
      (component as unknown as { generateDocumentsComponent: () => unknown }).generateDocumentsComponent = () => ({
        loadSingleDocument: () => undefined,
        loadGroupDocument: () => undefined,
      });
      component.selectedResult.set(buildResult({ OID: 31 }));
      component.documentGenerateSelected = 'singleDocument';

      component.saveResult();

      expect(component.moduleInfo.EpisodeOID).toBe('31');
    });

    // Verifies a first save made from Generate single document adopts the OID Cache assigned. This
    // branch returns before the reload, so without the lookup the new result kept OID 0 — the
    // document was registered against episode 0 and the next save saw its own record as another one.
    it('should adopt the stored OID when a new result is saved from a document request', () => {
      (component as unknown as { generateDocumentsComponent: () => unknown }).generateDocumentsComponent = () => ({
        loadSingleDocument: () => undefined,
        loadGroupDocument: () => undefined,
      });
      component.selectedResult.set(buildResult({ OID: 0, ResultID: 'MR100' }));
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR100');
      // First lookup is the pre-save uniqueness check (ID still free); the second runs after the save
      // has stored the record, so it reports the OID Cache assigned to it.
      let lookups = 0;
      microbiologyServiceMock.getMicroResultByID.and.callFake(() =>
        of(lookups++ === 0 ? ({} as MicrobiologyResults) : buildResult({ OID: 501, ResultID: 'MR100' }))
      );
      component.documentGenerateSelected = 'singleDocument';

      component.saveResult();

      expect(component.selectedResult().OID).toBe(501);
      expect(component.episodeOID).toBe(501);
      expect(component.moduleInfo.EpisodeOID).toBe('501');
    });

    // Verifies the reported defect: generating a group document straight after a single document on a
    // brand-new entry must not report the Result ID the first save just stored as already assigned.
    it('should not report a duplicate Result ID for a second document request on a new result', () => {
      const generate = {
        loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
        loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
      };
      (component as unknown as { generateDocumentsComponent: () => unknown }).generateDocumentsComponent = () =>
        generate;
      component.selectedResult.set(buildResult({ OID: 0, ResultID: 'MR100' }));
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR100');
      // Cache holds the record under OID 501 from the moment the first save returns.
      let stored = false;
      microbiologyServiceMock.setMicroResult.and.callFake(() => {
        stored = true;
        return of(true);
      });
      microbiologyServiceMock.getMicroResultByID.and.callFake(() =>
        of(stored ? buildResult({ OID: 501, ResultID: 'MR100' }) : ({} as MicrobiologyResults))
      );

      component.validateForm('singleDocument');
      component.validateForm('groupDocument');

      expect(component.duplicateResultID()).toBeFalse();
      expect(processInvalidSaveSpy).not.toHaveBeenCalled();
      expect(microbiologyServiceMock.setMicroResult).toHaveBeenCalledTimes(2);
      expect(generate.loadSingleDocument).toHaveBeenCalledTimes(1);
      expect(generate.loadGroupDocument).toHaveBeenCalledTimes(1);
    });

    // Verifies a save the server declines is reported instead of silently leaving the old values up
    it('should report a save the server refused', () => {
      const toastSpy = spyOn(toastService, 'ErrorToast');
      microbiologyServiceMock.setMicroResult.and.returnValue(of(false));

      component.saveResult();

      expect(toastSpy).toHaveBeenCalledTimes(1);
      expect(refreshSpy).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies the optional-chained viewChild cannot throw before the child renders
    it('should not throw when the document generator is not rendered', () => {
      (component as unknown as { generateDocumentsComponent: () => unknown }).generateDocumentsComponent = () =>
        undefined;
      component.documentGenerateSelected = 'singleDocument';

      expect(() => component.saveResult()).not.toThrow();
      expect(component.documentGenerateSelected).toBeNull();
    });

    // Verifies an unrecognised document selection falls through without generating
    it('should not generate anything for an unknown document selection', () => {
      const generate = {
        loadSingleDocument: jasmine.createSpy('loadSingleDocument'),
        loadGroupDocument: jasmine.createSpy('loadGroupDocument'),
      };
      (component as unknown as { generateDocumentsComponent: () => unknown }).generateDocumentsComponent = () =>
        generate;
      component.documentGenerateSelected = 'somethingElse';

      component.saveResult();

      expect(generate.loadSingleDocument).not.toHaveBeenCalled();
      expect(generate.loadGroupDocument).not.toHaveBeenCalled();
      expect(refreshSpy).not.toHaveBeenCalled();
    });

    // Verifies proceedToCreateInfection is called after save when createInfectionAfterSave flag is set
    it('should proceed to create infection episode after successful save when flag is set', () => {
      const proceedSpy = spyOn<any>(component, 'proceedToCreateInfection');
      component['createInfectionAfterSave'] = true;

      component.saveResult();

      expect(proceedSpy).toHaveBeenCalledTimes(1);
      expect(component['createInfectionAfterSave']).toBeFalse();
      expect(refreshSpy).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies success toast is shown when creating infection episode after save
    it('should show success toast before proceeding to create infection episode', () => {
      const toastSpy = spyOn(toastService, 'successToast');
      const proceedSpy = spyOn<any>(component, 'proceedToCreateInfection');
      component['createInfectionAfterSave'] = true;

      component.saveResult();

      expect(toastSpy).toHaveBeenCalledTimes(1);
      expect(proceedSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies createInfectionAfterSave flag is reset on API error
    it('should reset createInfectionAfterSave flag on API error', () => {
      microbiologyServiceMock.setMicroResult.and.returnValue(throwError(() => new Error('500')));
      component['createInfectionAfterSave'] = true;

      component.saveResult();

      expect(component['createInfectionAfterSave']).toBeFalse();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies createInfectionAfterSave takes precedence over normal refresh
    it('should not refresh current result when creating infection episode after save', () => {
      component['createInfectionAfterSave'] = true;

      component.saveResult();

      expect(refreshSpy).not.toHaveBeenCalled();
    });

    // Verifies a rejected save (API returned false) stops the spinner without a toast
    it('should stop loading without a toast when the API reports failure', () => {
      microbiologyServiceMock.setMicroResult.and.returnValue(of(false));
      const toastSpy = spyOn(toastService, 'successToast');

      component.saveResult();

      expect(toastSpy).not.toHaveBeenCalled();
      expect(refreshSpy).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies an API error clears both the loading state and the queued document request
    it('should reset the document selection and stop loading on an API error', () => {
      microbiologyServiceMock.setMicroResult.and.returnValue(throwError(() => new Error('500')));
      component.documentGenerateSelected = 'singleDocument';

      component.saveResult();

      expect(component.documentGenerateSelected).toBeNull();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies the invalid-save highlight is cleared once the form validates
    it('should clear submittedInvalid on a valid save', () => {
      component.submittedInvalid = true;

      component.saveResult();

      expect(component.submittedInvalid).toBeFalse();
    });

    // Verifies saveOnly is set to 1 (save only, don't close) when saving
    it('should set saveOnly to 1 to keep the form open after save', () => {
      component.saveOnly = undefined;

      component.saveResult();

      expect(component.saveOnly).toBe(1);
    });

    // Verifies the Access Log identity patch fills in a missing PatientOID before saving
    it('should patch a missing PatientOID onto theData before saving', () => {
      component.theData = { ...component.theData, PatientOID: undefined } as never;

      component.saveResult();

      expect(component.theData?.PatientOID).toBe(1);
    });

    // Verifies the same patch for EncounterOID
    it('should patch a missing EncounterOID onto theData before saving', () => {
      component.theData = { ...component.theData, EncounterOID: undefined } as never;

      component.saveResult();

      expect(component.theData?.EncounterOID).toBe(1);
    });

    // Verifies the saveOnly flag is passed to the API in the save payload
    it('should include saveOnly in the save payload', () => {
      component.saveResult();

      const payload = microbiologyServiceMock.setMicroResult.calls.mostRecent().args[0];
      expect(payload.SaveOnly).toBe(1);
    });
  });

  describe('refreshCurrentResult()', () => {
    // Verifies a resolved OID (the caller — auditSuccessfulSave() — already resolved it via
    // resolveSavedResultOID(), so it is not re-resolved here) triggers the re-fetch.
    // logAccess=false: the Create/Modify entry for this Save was already logged by logSaveModify() —
    // this refetch must not log a second, spurious Access entry.
    it('should re-fetch the record at the given OID without logging a second Access entry', () => {
      const spy: jasmine.Spy = spyOn(component as never, 'fetchResultWithExtScreen');

      component['refreshCurrentResult'](77);

      expect(spy).toHaveBeenCalledOnceWith(77, false, false);
    });

    // Verifies the no-identity path (resolveSavedResultOID resolved to 0) just clears the loading
    // state without ever re-fetching — no OID means the save could not be tied to a record.
    it('should stop loading without re-fetching when the resolved OID is 0', () => {
      const spy = spyOn(component as never, 'fetchResultWithExtScreen');
      component.isLoading = true;

      component['refreshCurrentResult'](0);

      expect(spy).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });
  });

  describe('rewriteURL()', () => {
    // Mirrors infection-ctrl.component.ts's identical helper (product decision, AB#1746690 comment
    // thread): re-keys the pill's componentKey/route and the address bar to the record's real,
    // server-assigned OID once a brand-new result has been saved for the first time, so a later
    // reopen of this record in THIS browser matches the still-open pill instead of falling through
    // to a fresh lock check against a pill nothing knows is already open.
    let mockUrlTree: { root: { children: { primary: { segments: { path: string }[] } } } };

    beforeEach(() => {
      component.functionCode = 'MICE' as MidasFunctions;
      component.patientOID = 1;
      component.encounterOID = 1;
      component.episodeOID = 999;

      // Route shape: /microbiology/microresult/:FunctionCode/:EncounterOID/:PatientOID/:EpisodeOID
      // — EpisodeOID is the LAST segment, still 0 from the pre-save route.
      mockUrlTree = {
        root: { children: { primary: { segments: [{ path: 'microbiology' }, { path: 'microresult' }, { path: 'MICE' }, { path: '1' }, { path: '1' }, { path: '0' }] } } },
      };
      spyOn(router, 'parseUrl').and.returnValue(mockUrlTree as never);
      spyOn(router, 'serializeUrl').and.returnValue('/microbiology/microresult/MICE/1/1/999');
      spyOn(component['location'], 'go');
      spyOn(component, 'updateMyFooter');
      // A real pill entry already exists at footerItemIndex (registered during ngOnInit) — reset it
      // to a known state so the assertions below are unambiguous about what rewriteURL() wrote.
      component['openItemsService'].cmItemList.OpenItems[component.footerItemIndex] = {
        route: '',
        componentKey: '',
      } as never;
    });

    it('should replace the last URL segment with the real episode OID', () => {
      component['rewriteURL']();

      const segments = mockUrlTree.root.children.primary.segments;
      expect(segments[segments.length - 1].path).toBe('999');
    });

    it('should re-key the pill route and componentKey to the real OID', () => {
      component['rewriteURL']();

      const rewrittenItem = component['openItemsService'].cmItemList.OpenItems[component.footerItemIndex];
      expect(rewrittenItem.componentKey).toBe('MICE|1|1|999');
      expect(rewrittenItem.route).toBe('/microbiology/microresult/MICE/1/1/999');
    });

    it('should update the footer with the re-keyed componentKey', () => {
      component['rewriteURL']();

      expect(component.updateMyFooter).toHaveBeenCalledWith({ componentKey: 'MICE|1|1|999' });
    });

    it('should push the rewritten URL onto the browser location without a full navigation', () => {
      component['rewriteURL']();

      expect(component['location'].go).toHaveBeenCalledWith('/microbiology/microresult/MICE/1/1/999');
    });

    it('should do nothing when the current URL tree has no segments', () => {
      (router.parseUrl as jasmine.Spy).and.returnValue({ root: { children: { primary: null } } } as never);

      expect(() => component['rewriteURL']()).not.toThrow();
      expect(component.updateMyFooter).not.toHaveBeenCalled();
      expect(component['location'].go).not.toHaveBeenCalled();
    });
  });

  describe('logSaveModify()', () => {
    // Verifies a brand-new record (formState still 'New', set by initNewResult()) is audited as
    // Create — mirrors Medical History's Create-vs-Modify approach.
    it('should log a Create action when formState is New', () => {
      component['formState'] = 'New';
      component.theData = buildResult({ OID: 0 });

      component['logSaveModify']();

      expect(accessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(component.accessLog.Action).toBe(AccessLogAction.Create);
    });

    // Verifies every subsequent save of the same record is audited as Modify
    it('should log a Modify action when formState is not New', () => {
      component['formState'] = 'Modify';
      component.theData = buildResult({ OID: 10 });

      component['logSaveModify']();

      expect(component.accessLog.Action).toBe(AccessLogAction.Modify);
    });

    // Verifies the audit entry carries DataSaved=true and the saved record's OID
    it('should mark the audit entry as saved and carry the record OID', () => {
      component['formState'] = 'New';
      component.theData = buildResult({ OID: 42 });

      component['logSaveModify']();

      expect(component.accessLog.DataSaved).toBeTrue();
      expect(component.accessLog.OID).toBe(42);
    });

    // Verifies formState flips to Modify after the first save, so a second save on the same
    // pill (without navigating away) is audited as Modify rather than Create again.
    it('should flip formState to Modify after logging', () => {
      component['formState'] = 'New';
      component.theData = buildResult({ OID: 0 });

      component['logSaveModify']();

      expect(component['formState']).toBe('Modify');
    });
  });

  describe('auditSuccessfulSave()', () => {
    // Verifies the saved-OID resolution runs and is applied before the caller's continuation fires
    it('should resolve and apply the saved OID before invoking the callback', () => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(buildResult({ OID: 88, ResultID: 'MR088' })));
      component.selectedResult.set(buildResult({ OID: 0, ResultID: 'MR088' }));
      const afterAudit = jasmine.createSpy('afterAudit');

      component['auditSuccessfulSave'](afterAudit);

      expect(component.selectedResult().OID).toBe(88);
      expect(afterAudit).toHaveBeenCalledTimes(1);
    });

    // Verifies the same Access Log identity patch that used to run in persistResult() before the
    // save still backfills PatientOID/EncounterOID — now it runs after the OID is resolved.
    it('should backfill a missing PatientOID/EncounterOID from the route before auditing', () => {
      component.theData = { ...buildResult({ ResultID: '' }), PatientOID: undefined, EncounterOID: undefined };
      const afterAudit = jasmine.createSpy('afterAudit');

      component['auditSuccessfulSave'](afterAudit);

      expect(component.theData.PatientOID).toBe(1);
      expect(component.theData.EncounterOID).toBe(1);
    });

    // Verifies an audit-log failure must not block the UI — the data save itself already
    // succeeded by the time this runs.
    it('should still invoke the callback when the audit log write fails', () => {
      component.theData = buildResult({ ResultID: '' });
      accessLogService.addAuditLog.and.returnValue(throwError(() => new Error('audit down')));
      const afterAudit = jasmine.createSpy('afterAudit');

      component['auditSuccessfulSave'](afterAudit);

      expect(afterAudit).toHaveBeenCalledTimes(1);
    });
  });

  describe('saveAndClose()', () => {
    let processInvalidSaveSpy: jasmine.Spy;
    let cancelFormSpy: jasmine.Spy;

    beforeEach(() => {
      processInvalidSaveSpy = spyOn(component, 'processInvalidSave');
      cancelFormSpy = spyOn(component, 'cancelForm');
    });

    // Verifies Save & close never triggers document generation
    it('should clear any queued document generation', () => {
      component.documentGenerateSelected = 'singleDocument';

      component.saveAndClose();

      expect(component.documentGenerateSelected).toBeNull();
    });

    // Same as saveResult(): the comment control has to hear about the save so previously entered
    // secure comments are not left flagged as "being edited" in session storage.
    it('should signal the comment control that the form was saved', () => {
      const saveClickedSpy = spyOn(TestBed.inject(RulesService), 'setclikedsaveformStatus');

      component.saveAndClose();

      expect(saveClickedSpy).toHaveBeenCalledWith(true);
    });

    // Verifies an invalid form blocks the save and keeps the pill open
    it('should block the save and keep the form open when it is invalid', () => {
      component.microResultForm.get('GeneralTab.ResultID').setValue('');

      component.saveAndClose();

      expect(processInvalidSaveSpy).toHaveBeenCalledOnceWith(MicrobiologyTabs);
      expect(microbiologyServiceMock.setMicroResult).not.toHaveBeenCalled();
      expect(cancelFormSpy).not.toHaveBeenCalled();
    });

    // Verifies invalid user fields block Save & close
    it('should block the save when the user fields cannot be saved', () => {
      component.child = { canSave: false, theForm: { invalid: false } } as never;

      component.saveAndClose();

      expect(processInvalidSaveSpy).toHaveBeenCalledOnceWith(MicrobiologyTabs);
      expect(cancelFormSpy).not.toHaveBeenCalled();
    });

    // Verifies an invalid comment blocks Save & close, keeps the pill open and says why
    it('should block Save & close and report the problem when the comment is invalid', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      component.microResultForm.get('CommentsTab.Comments').setValue('Culture reviewed ^ lab');

      component.saveAndClose();

      expect(microbiologyServiceMock.setMicroResult).not.toHaveBeenCalled();
      expect(cancelFormSpy).not.toHaveBeenCalled();
      expect(toastSpy).toHaveBeenCalledOnceWith('Cannot Save Form', 'One or more problems found', 'error');
    });

    // Verifies an invalid user-fields form blocks Save & close
    it('should block the save when the user fields form is invalid', () => {
      component.child = { canSave: true, theForm: { invalid: true } } as never;

      component.saveAndClose();

      expect(processInvalidSaveSpy).toHaveBeenCalledOnceWith(MicrobiologyTabs);
    });

    // Verifies a successful Save & close confirms and then closes the pill
    it('should save, confirm and close the form', () => {
      const toastSpy = spyOn(toastService, 'successToast');

      component.saveAndClose();

      expect(microbiologyServiceMock.setMicroResult).toHaveBeenCalledTimes(1);
      expect(toastSpy).toHaveBeenCalledTimes(1);
      expect(component.isDirty).toBeFalse();
      expect(cancelFormSpy).toHaveBeenCalledTimes(1);
      expect(component.isLoading).toBeFalse();
    });

    // Verifies the Access Log identity patch fills in a missing PatientOID before saving & closing
    it('should patch a missing PatientOID onto theData before saving and closing', () => {
      component.theData = { ...component.theData, PatientOID: undefined } as never;

      component.saveAndClose();

      expect(component.theData?.PatientOID).toBe(1);
    });

    // Verifies the same patch for EncounterOID
    it('should patch a missing EncounterOID onto theData before saving and closing', () => {
      component.theData = { ...component.theData, EncounterOID: undefined } as never;

      component.saveAndClose();

      expect(component.theData?.EncounterOID).toBe(1);
    });

    // Verifies both sidebars close on Save & close
    it('should close both sidebars', () => {
      const commentSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const documentSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = true;

      component.saveAndClose();

      expect(commentSpy).toHaveBeenCalledWith(false);
      expect(documentSpy).toHaveBeenCalledWith(false);
    });

    // Verifies a rejected save keeps the form open so the user can retry
    it('should keep the form open when the API reports failure', () => {
      microbiologyServiceMock.setMicroResult.and.returnValue(of(false));

      component.saveAndClose();

      expect(cancelFormSpy).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies an API error keeps the form open and stops the spinner
    it('should keep the form open and stop loading on an API error', () => {
      microbiologyServiceMock.setMicroResult.and.returnValue(throwError(() => new Error('500')));

      component.saveAndClose();

      expect(cancelFormSpy).not.toHaveBeenCalled();
      expect(component.isLoading).toBeFalse();
    });

    // Verifies saveOnly is set to null (save and close) when using Save & Close
    it('should set saveOnly to null to close the form after save', () => {
      component.saveOnly = 1;

      component.saveAndClose();

      expect(component.saveOnly).toBeNull();
    });

    // Verifies the saveOnly flag is passed as null to the API
    it('should include saveOnly as null in the save payload', () => {
      component.saveAndClose();

      const payload = microbiologyServiceMock.setMicroResult.calls.mostRecent().args[0];
      expect(payload.SaveOnly).toBeNull();
    });
  });

  describe('validateForm()', () => {
    // Verifies the Generate-documents child's request is recorded and then saved
    it('should record the document selection and save', () => {
      const spy = spyOn(component, 'saveResult');

      component.validateForm('singleDocument');

      expect(component.documentGenerateSelected).toBe('singleDocument');
      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies a group-document request is recorded the same way
    it('should record a group document selection', () => {
      spyOn(component, 'saveResult');

      component.validateForm('groupDocument');

      expect(component.documentGenerateSelected).toBe('groupDocument');
    });
  });

  describe('buildSavePayload()', () => {
    // Verifies only real attachments are sent — the empty placeholder must not be saved
    it('should send only attachments with a real OID', () => {
      const files = component.microResultForm.get('Files') as UntypedFormArray;
      files.clear();
      files.push(fb.control({ File: { OID: 0, Name: '', Code: '' } }));
      files.push(fb.control({ File: { OID: 8, Name: 'report.pdf', Code: 'RPT' } }));

      const payload = component['buildSavePayload']();

      expect(payload.Data.Files.length).toBe(1);
      expect(payload.Data.Files[0]).toEqual({ File: { OID: 8, Name: 'report.pdf', Code: 'RPT' } });
    });

    // Verifies a missing attachment code is normalised to an empty string
    it('should default a missing attachment code to an empty string', () => {
      const files = component.microResultForm.get('Files') as UntypedFormArray;
      files.clear();
      files.push(fb.control({ File: { OID: 9, Name: 'x.pdf' } }));

      expect(component['buildSavePayload']().Data.Files[0].File.Code).toBe('');
    });

    // Verifies null/absent file entries are filtered rather than crashing the save
    it('should ignore null attachment entries', () => {
      const files = component.microResultForm.get('Files') as UntypedFormArray;
      files.clear();
      files.push(fb.control(null));

      expect(component['buildSavePayload']().Data.Files.length).toBe(0);
    });

    // Verifies the current form values are merged into the payload
    it('should merge the current form values into the payload', () => {
      component.microResultForm.get('GeneralTab').patchValue({ ResultID: 'MR123', CollectRoom: '7A' });

      const payload = component['buildSavePayload']();

      expect(payload.Data.ResultID).toBe('MR123');
      expect(payload.Data.CollectRoom).toBe('7A');
    });

    // Verifies no user-fields payload is sent when the child is not rendered
    it('should send null user field data when the child is absent', () => {
      component.child = null;

      expect(component['buildSavePayload']().ExtScreenData).toBeNull();
    });

    // Verifies the user-fields child contributes its own payload
    it('should collect the user field data from the child', () => {
      const extScreen = { FormOID: 12 };
      component.child = { userFieldsData: () => extScreen } as never;

      expect(component['buildSavePayload']().ExtScreenData).toBe(extScreen as never);
    });

    // Verifies the in-progress secure comment marker ($C(4)) is removed before posting — Cache rejects it
    it('should strip the secure comment marker from the comment before saving', () => {
      component.secureComments = true;
      component.microResultForm
        .get('CommentsTab.Comments')
        .setValue(`${String.fromCharCode(4)}--- Nurse 01/01/2026 ---\nCulture reviewed`);

      const payload = component['buildSavePayload']();

      expect(payload.Data.Comments).toBe('--- Nurse 01/01/2026 ---\nCulture reviewed');
    });

    // Verifies a non-secure comment is posted untouched
    it('should leave a non-secure comment untouched', () => {
      component.secureComments = false;
      component.microResultForm.get('CommentsTab.Comments').setValue('Culture reviewed');

      expect(component['buildSavePayload']().Data.Comments).toBe('Culture reviewed');
    });

    // Verifies secured user-field comments are cleaned up too
    it('should clean up the secure comment marker in the user fields payload', () => {
      const coreSvc = TestBed.inject(CoreService);
      const spy = spyOn(coreSvc, 'cleanupSecureCommentsFrom');
      const extScreen = { FormOID: 12 };
      component.child = { userFieldsData: () => extScreen } as never;

      component['buildSavePayload']();

      expect(spy).toHaveBeenCalledWith(extScreen as never);
    });

    // Verifies the SaveOnly flag is included in the payload
    it('should include the SaveOnly flag in the payload', () => {
      component.saveOnly = 1;

      const payload = component['buildSavePayload']();

      expect(payload.SaveOnly).toBe(1);
    });

    // Verifies SaveOnly can be null (save and close mode)
    it('should include SaveOnly as null when closing after save', () => {
      component.saveOnly = null;

      const payload = component['buildSavePayload']();

      expect(payload.SaveOnly).toBeNull();
    });

    // Verifies SaveOnly defaults to undefined when not set
    it('should include SaveOnly as undefined when not explicitly set', () => {
      component.saveOnly = undefined;

      const payload = component['buildSavePayload']();

      expect(payload.SaveOnly).toBeUndefined();
    });
  });

  describe('AttachFiles() / CountFiles()', () => {
    // Verifies the shared attach dialog is opened against the whole micro form
    it('should open the attachment dialog for the Microbiology form', () => {
      const spy = spyOn(Filefunctions.prototype, 'AttachFile');

      component.AttachFiles();

      expect(spy).toHaveBeenCalledTimes(1);
      const args = spy.calls.mostRecent().args;
      expect(args[0]).toBe(component.microResultForm);
      expect(args[2]).toBeFalse();
      expect(args[3]).toBe('Microbiology');
      expect(args[4]).toBe(modalService);
    });

    // Verifies inquiry mode opens the dialog read-only
    it('should open the attachment dialog read-only in inquiry mode', () => {
      const spy = spyOn(Filefunctions.prototype, 'AttachFile');
      component.isInquiryMode = true;

      component.AttachFiles();

      expect(spy.calls.mostRecent().args[2]).toBeTrue();
    });

    // Verifies the button caption count ignores the empty placeholder control
    it('should not count the empty attachment placeholder', () => {
      expect(component.CountFiles()).toBe(0);
    });

    // Verifies real attachments are counted
    it('should count attachments with a real OID', () => {
      const files = component.microResultForm.get('Files') as UntypedFormArray;
      files.clear();
      files.push(fb.control({ File: { OID: 3, Name: 'a.pdf', Code: '' } }));
      files.push(fb.control({ File: { OID: 4, Name: 'b.pdf', Code: '' } }));

      expect(component.CountFiles()).toBe(2);
    });

    // Verifies the guard returns 0 before the form exists
    it('should return 0 when there is no form', () => {
      component.microResultForm = null;

      expect(component.CountFiles()).toBe(0);
    });
  });

  describe('viewAttachedEpisodes()', () => {
    // D-2: legacy LoadData() refuses to open and warns rather than doing nothing (the AttachImportFlag
    // "I"-only case would otherwise leave the button an enabled-but-silent dead click).
    it('should warn instead of opening the dialog when there are no attached episodes', () => {
      const spy = spyOn(modalService, 'show').and.returnValue({ content: {} } as never);
      component.selectedResult.set(buildResult({ AttachedEpisodes: [] }));

      component.viewAttachedEpisodes();

      expect(spy.calls.mostRecent().args[0]).toBe(MessageComponent as never);
      const options = spy.calls.mostRecent().args[1] as { initialState: Record<string, unknown> };
      expect(options.initialState.message).toContain(
        'Microbiology results are not attached to any Infection Control episodes.'
      );
    });

    // Verifies the null guard on the attached-episodes collection also warns
    it('should warn when the attached episodes are missing', () => {
      const spy = spyOn(modalService, 'show').and.returnValue({ content: {} } as never);
      component.selectedResult.set(buildResult({ AttachedEpisodes: null }));

      component.viewAttachedEpisodes();

      expect(spy.calls.mostRecent().args[0]).toBe(MessageComponent as never);
    });

    // Verifies the dialog receives the attached and imported episodes plus the patient name + enc start date (D-3)
    it('should open the dialog with the attached and imported episodes', () => {
      const spy = spyOn(modalService, 'show').and.returnValue({
        content: {},
        onHidden: new EventEmitter<void>(),
      } as never);
      component.patient = { Info: { Name: 'Doe,Jane', EncStartDate: '1/2/2026' } } as never;
      component.selectedResult.set(
        buildResult({
          AttachedEpisodes: [{ OID: 1 }] as never,
          ImportedEpisodes: [{ OID: 2 }] as never,
        })
      );

      component.viewAttachedEpisodes();

      expect(spy.calls.mostRecent().args[0]).toBe(InfectionAttachedDialogComponent as never);
      const initialState = (spy.calls.mostRecent().args[1] as { initialState: Record<string, unknown> }).initialState;
      expect(initialState.attachedEpisodes).toEqual([{ OID: 1 }] as never);
      expect(initialState.importedEpisodes).toEqual([{ OID: 2 }] as never);
      expect(initialState.patientInfo).toBe('Doe,Jane 1/2/2026');
    });

    // Verifies the `?? []` fallback for a result with no imported episodes
    it('should pass an empty imported list when there are none', () => {
      const spy = spyOn(modalService, 'show').and.returnValue({
        content: {},
        onHidden: new EventEmitter<void>(),
      } as never);
      component.selectedResult.set(
        buildResult({ AttachedEpisodes: [{ OID: 1 }] as never, ImportedEpisodes: null }),
      );

      component.viewAttachedEpisodes();

      const initialState = (spy.calls.mostRecent().args[1] as { initialState: Record<string, unknown> }).initialState;
      expect(initialState.importedEpisodes).toEqual([]);
    });

    // Verifies the `?? ''` fallback when no patient is loaded
    it('should pass an empty patient name when no patient is loaded', () => {
      const spy = spyOn(modalService, 'show').and.returnValue({
        content: {},
        onHidden: new EventEmitter<void>(),
      } as never);
      component.patient = null;
      component.selectedResult.set(buildResult({ AttachedEpisodes: [{ OID: 1 }] as never }));

      component.viewAttachedEpisodes();

      const initialState = (spy.calls.mostRecent().args[1] as { initialState: Record<string, unknown> }).initialState;
      expect(initialState.patientInfo).toBe('');
    });

    // D-7: choosing an episode traverses through the Navigation class, not a raw router.navigate — it
    // restores already-open-pill activation and markTraversal(). Assert on the Navigation call itself
    // rather than the router, since Navigation owns everything downstream of it (lock/pill checks).
    it('should traverse to the selected infection episode via Navigation, targeting II', () => {
      const onHidden = new EventEmitter<void>();
      spyOn(modalService, 'show').and.returnValue({ content: { selectedEpisodeOID: 88 }, onHidden } as never);
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ AttachedEpisodes: [{ OID: 1 }] as never }));

      component.viewAttachedEpisodes();
      onHidden.emit();

      expect(navSpy).toHaveBeenCalledOnceWith(MidasFunctions.II, 5, 6, 88, '', null, null, null, null);
    });

    // Verifies the `|| 0` fallbacks when the patient context is missing
    it('should traverse with zero patient and encounter when no patient is loaded', () => {
      const onHidden = new EventEmitter<void>();
      spyOn(modalService, 'show').and.returnValue({ content: { selectedEpisodeOID: 88 }, onHidden } as never);
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      component.patient = null;
      component.selectedResult.set(buildResult({ AttachedEpisodes: [{ OID: 1 }] as never }));

      component.viewAttachedEpisodes();
      onHidden.emit();

      expect(navSpy).toHaveBeenCalledOnceWith(MidasFunctions.II, 0, 0, 88, '', null, null, null, null);
    });

    // Verifies closing the dialog without a selection does not traverse
    it('should not traverse when the dialog is dismissed without a selection', () => {
      const onHidden = new EventEmitter<void>();
      spyOn(modalService, 'show').and.returnValue({ content: {}, onHidden } as never);
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      component.selectedResult.set(buildResult({ AttachedEpisodes: [{ OID: 1 }] as never }));

      component.viewAttachedEpisodes();
      onHidden.emit();

      expect(navSpy).not.toHaveBeenCalled();
    });

    // Verifies the closeFormAfterSelection param triggers cleanupPage before navigating
    it('should close the microbiology form before navigating when closeFormAfterSelection is true', () => {
      const onHidden = new EventEmitter<void>();
      spyOn(modalService, 'show').and.returnValue({ content: { selectedEpisodeOID: 88 }, onHidden } as never);
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      const cleanupSpy = spyOn(component, 'cleanupPage' as never);
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ AttachedEpisodes: [{ OID: 1 }] as never }));

      component.viewAttachedEpisodes(true);
      onHidden.emit();

      expect(cleanupSpy).toHaveBeenCalledTimes(1);
      expect(navSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies the default (false) does not close the form before navigating
    it('should not close the microbiology form when closeFormAfterSelection is false', () => {
      const onHidden = new EventEmitter<void>();
      spyOn(modalService, 'show').and.returnValue({ content: { selectedEpisodeOID: 88 }, onHidden } as never);
      spyOn(Navigation.prototype, 'navigate');
      const cleanupSpy = spyOn(component, 'cleanupPage' as never);
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ AttachedEpisodes: [{ OID: 1 }] as never }));

      component.viewAttachedEpisodes(false);
      onHidden.emit();

      expect(cleanupSpy).not.toHaveBeenCalled();
    });

    // D-8: prefers the per-modal onHidden over the service-level emitter — a stray emission on the
    // shared service-level Subject (e.g. from another modal closing) must not trigger this traverse.
    it('should read the result from the per-modal onHidden, not the service-level emitter', () => {
      const onHidden = new EventEmitter<void>();
      spyOn(modalService, 'show').and.returnValue({ content: { selectedEpisodeOID: 88 }, onHidden } as never);
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ AttachedEpisodes: [{ OID: 1 }] as never }));

      component.viewAttachedEpisodes();
      // A spurious service-level emission (e.g. from an unrelated modal) must not fire the traverse.
      modalService.onHidden.emit(null);
      expect(navSpy).not.toHaveBeenCalled();

      onHidden.emit();
      expect(navSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('viewAttachedEpisodesWithSave() — Bug fix: prevent saves in inquiry mode or on pristine forms', () => {
    // Verifies inquiry mode opens the dialog directly without saving (Bug 1 fix)
    it('should open the dialog directly when in inquiry mode without saving', () => {
      const viewSpy = spyOn(component, 'viewAttachedEpisodes');
      const saveSpy = spyOn(component, 'saveResult');
      component.isInquiryMode = true;
      component.microResultForm.markAsDirty();
      component.selectedResult.set(
        buildResult({
          AttachedEpisodes: [{ OID: 100, Date: '01/01/2024', Infection: { Name: 'Test' } }] as never,
        })
      );

      component.viewAttachedEpisodesWithSave();

      expect(viewSpy).toHaveBeenCalledOnceWith(false, true);
      expect(saveSpy).not.toHaveBeenCalled();
    });

    // Verifies pristine form opens the dialog directly without saving (Bug 1 fix)
    it('should open the dialog directly when form is pristine without saving', () => {
      const viewSpy = spyOn(component, 'viewAttachedEpisodes');
      const saveSpy = spyOn(component, 'saveResult');
      component.isInquiryMode = false;
      component.microResultForm.markAsPristine();
      component['isDirty'] = false;
      component.selectedResult.set(
        buildResult({
          AttachedEpisodes: [{ OID: 100, Date: '01/01/2024', Infection: { Name: 'Test' } }] as never,
        })
      );

      component.viewAttachedEpisodesWithSave();

      expect(viewSpy).toHaveBeenCalledOnceWith(false, true);
      expect(saveSpy).not.toHaveBeenCalled();
    });

    // Verifies dirty form in edit mode calls saveResult (expected behavior)
    it('should call saveResult when form is dirty and not in inquiry mode', () => {
      const viewSpy = spyOn(component, 'viewAttachedEpisodes');
      const saveSpy = spyOn(component, 'saveResult');
      component.isInquiryMode = false;
      component.microResultForm.markAsDirty();
      component['isDirty'] = true;
      component.selectedResult.set(
        buildResult({
          AttachedEpisodes: [{ OID: 100, Date: '01/01/2024', Infection: { Name: 'Test' } }] as never,
        })
      );

      component.viewAttachedEpisodesWithSave();

      expect(saveSpy).toHaveBeenCalledOnceWith();
      expect(viewSpy).not.toHaveBeenCalled(); // Dialog opens after save in success handler
    });

    // Verifies the viewAttachedAfterSave flag is set when saving
    it('should set viewAttachedAfterSave flag and params when triggering save', () => {
      spyOn(component, 'saveResult');
      component.isInquiryMode = false;
      component.microResultForm.markAsDirty();

      component.viewAttachedEpisodesWithSave();

      expect(component['viewAttachedAfterSave']).toBeTrue();
      expect(component['viewAttachedParams']).toEqual({ closeForm: false, readonly: true });
    });
  });

  describe('cancelResult()', () => {
    // Verifies the comment panel survives the cancel click: cm-comment lives inside the shell's
    // `@if (showComments)` block and is what clears the old-comment IsEditMode session entries when
    // cancelForm() raises formcancelclickedStatus, so closing the panel here would destroy the
    // listener before Discard/Cancel is answered and leave edited comments unlocked. ngOnDestroy
    // closes it once the page actually leaves.
    it('should leave the comment sidebar open for cancelForm to resolve', () => {
      const spy = spyOn(sidebarService, 'setCommentSidebarStatus');
      spyOn(component, 'cancelForm');
      component.sidebarEnabled = true;

      component.cancelResult();

      expect(spy).not.toHaveBeenCalled();
      expect(component.sidebarEnabled).toBeTrue();
    });

    // Verifies the document panel is likewise left to ngOnDestroy
    it('should leave the document sidebar open for cancelForm to resolve', () => {
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      spyOn(component, 'cancelForm');
      component.documentSidebarEnabled = true;

      component.cancelResult();

      expect(spy).not.toHaveBeenCalled();
      expect(component.documentSidebarEnabled).toBeTrue();
    });

    // Verifies the shared cancel flow (dirty check + pill close) is invoked
    it('should run the standard cancel flow', () => {
      const spy = spyOn(component, 'cancelForm');

      component.cancelResult();

      expect(spy).toHaveBeenCalledOnceWith(component.theForm, component.theData, component.accessLog);
    });
  });

  describe('createInfectionEpisode() / loadHelpDocument()', () => {
    /** navigateToInfectionEpisode delegates to the Navigation class which requires full DI setup
     *  (cmFunctions, LockingService lock-check HTTP calls). Spy on the private method to isolate the
     *  component's own decision logic from the navigation plumbing. */
    let navigateSpy: jasmine.Spy;

    beforeEach(() => {
      navigateSpy = spyOn<any>(component, 'navigateToInfectionEpisode');
    });

    // Verifies Create infection episode navigates straight to a blank episode when nothing is attached
    it('should navigate to a new (EpisodeOID 0) infection episode when there is no attached episode', () => {
      const modalSpy = spyOn(modalService, 'show');
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ AttachImportFlag: '' }));

      component.createInfectionEpisode();

      expect(navigateSpy).toHaveBeenCalledWith(false, true);
      expect(modalSpy).not.toHaveBeenCalled();
    });

    // Verifies the `|| 0` fallbacks when the patient context is missing
    it('should navigate with zero patient and encounter when no patient is loaded', () => {
      component.patient = null;
      component.selectedResult.set(buildResult({ AttachImportFlag: '' }));

      component.createInfectionEpisode();

      expect(navigateSpy).toHaveBeenCalledWith(false, true);
    });

    // Verifies the confirmation dialog appears when the result is already attached to an episode
    it('should show the Midas confirmation dialog when a single episode is attached', () => {
      const modalSpy = spyOn(modalService, 'show').and.returnValue({ content: {} } as never);
      component.selectedResult.set(buildResult({ AttachImportFlag: 'A' }));

      component.createInfectionEpisode();

      expect(navigateSpy).not.toHaveBeenCalled();
      expect(modalSpy.calls.mostRecent().args[0]).toBe(MessageComponent as never);
      const options = modalSpy.calls.mostRecent().args[1] as { initialState: Record<string, unknown> };
      expect(options.initialState.title).toBe('Midas');
      expect(options.initialState.message).toContain(
        'The microbiology result is attached to an infection control episode.'
      );
    });

    // Verifies the confirmation dialog also appears for the multi-attachment flag
    it('should show the confirmation dialog when the flag contains "A+"', () => {
      const modalSpy = spyOn(modalService, 'show').and.returnValue({ content: {} } as never);
      component.selectedResult.set(buildResult({ AttachImportFlag: 'A+' }));

      component.createInfectionEpisode();

      const options = modalSpy.calls.mostRecent().args[1] as { initialState: Record<string, unknown> };
      expect(options.initialState.message).toContain(
        'The microbiology result is attached to an infection control episode.'
      );
    });

    // Verifies choosing "Yes" always creates a brand-new episode (legacy always sets EpisodeOID to 0
    // here, InfectionResult.vb:1137 — never reuses an already-attached episode)
    it('should navigate to a new infection episode when the user selects Yes', () => {
      spyOn(modalService, 'show').and.returnValue({ content: { value: 'Yes' } } as never);
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ AttachImportFlag: 'A' }));

      component.createInfectionEpisode();
      modalService.onHidden.emit(null);

      expect(navigateSpy).toHaveBeenCalledWith(false, true);
    });

    // Verifies choosing "Review" opens the attached-episodes dialog instead of navigating to a new episode
    it('should open the attached episodes dialog when the user selects Review', () => {
      spyOn(modalService, 'show').and.returnValue({ content: { value: 'Review' } } as never);
      const viewSpy = spyOn(component, 'viewAttachedEpisodes');
      component.selectedResult.set(buildResult({ AttachImportFlag: 'A' }));

      component.createInfectionEpisode();
      modalService.onHidden.emit(null);

      expect(viewSpy).toHaveBeenCalledTimes(1);
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    // Verifies choosing "No" aborts without navigating anywhere
    it('should do nothing when the user selects No', () => {
      spyOn(modalService, 'show').and.returnValue({ content: { value: 'No' } } as never);
      const viewSpy = spyOn(component, 'viewAttachedEpisodes');
      component.selectedResult.set(buildResult({ AttachImportFlag: 'A' }));

      component.createInfectionEpisode();
      modalService.onHidden.emit(null);

      expect(navigateSpy).not.toHaveBeenCalled();
      expect(viewSpy).not.toHaveBeenCalled();
    });

    // Verifies validation errors block navigation when form is dirty and invalid
    it('should not navigate when form is dirty and invalid', () => {
      const processInvalidSpy = spyOn<any>(component, 'processInvalidSave');
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ AttachImportFlag: '' }));
      component.microResultForm.markAsDirty();
      // Make Result ID invalid (required field)
      component.microResultForm.get('GeneralTab.ResultID').setValue('');
      component.microResultForm.get('GeneralTab.ResultID').markAsTouched();

      component.createInfectionEpisode();

      expect(navigateSpy).not.toHaveBeenCalled();
      expect(processInvalidSpy).toHaveBeenCalledOnceWith(MicrobiologyTabs);
      expect(component['createInfectionAfterSave']).toBeFalse();
    });

    // Verifies form is saved before navigating when dirty and valid
    it('should save the form before navigating when form is dirty and valid', () => {
      microbiologyServiceMock.setMicroResult.and.returnValue(of(true));
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ OID: 10, ResultID: 'MR010', AttachImportFlag: '' }));
      component.microResultForm.markAsDirty();
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR010');

      component.createInfectionEpisode();

      // Flag is reset to false after successful save completes synchronously
      expect(component['createInfectionAfterSave']).toBeFalse();
      expect(microbiologyServiceMock.setMicroResult).toHaveBeenCalled();
      expect(navigateSpy).toHaveBeenCalledWith(false, true);
    });

    // Verifies createInfectionAfterSave flag is reset on save failure
    it('should reset createInfectionAfterSave flag when save fails', () => {
      microbiologyServiceMock.setMicroResult.and.returnValue(throwError(() => new Error('Save failed')));
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ OID: 10, ResultID: 'MR010', AttachImportFlag: '' }));
      component.microResultForm.markAsDirty();
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR010');

      component.createInfectionEpisode();

      expect(microbiologyServiceMock.setMicroResult).toHaveBeenCalled();
      expect(component['createInfectionAfterSave']).toBeFalse();
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    // Verifies duplicate Result ID blocks navigation
    it('should not navigate when Result ID is duplicate', fakeAsync(() => {
      const processInvalidSpy = spyOn<any>(component, 'processInvalidSave');
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(buildResult({ OID: 999, ResultID: 'MR999' })));
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ OID: 10, ResultID: 'MR010', AttachImportFlag: '' }));
      component.microResultForm.markAsDirty();
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR999'); // Duplicate ID

      component.createInfectionEpisode();
      tick(350); // Wait for debounce + async check

      expect(processInvalidSpy).toHaveBeenCalledWith(MicrobiologyTabs);
      expect(navigateSpy).not.toHaveBeenCalled();
      expect(component['createInfectionAfterSave']).toBeFalse();
    }));

    // Verifies form is saved and then shows confirmation dialog when AttachImportFlag is set
    it('should save the form and show confirmation dialog when dirty with AttachImportFlag', () => {
      const modalSpy = spyOn(modalService, 'show').and.returnValue({ content: {} } as never);
      microbiologyServiceMock.setMicroResult.and.returnValue(of(true));
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ OID: 10, ResultID: 'MR010', AttachImportFlag: 'A' }));
      component.microResultForm.markAsDirty();
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR010');

      component.createInfectionEpisode();

      expect(microbiologyServiceMock.setMicroResult).toHaveBeenCalled();
      expect(modalSpy.calls.mostRecent().args[0]).toBe(MessageComponent as never);
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    // Verifies user fields validation is checked before navigation
    it('should not navigate when user fields form is invalid', () => {
      const processInvalidSpy = spyOn<any>(component, 'processInvalidSave');
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ AttachImportFlag: '' }));
      component.microResultForm.markAsDirty();
      component.microResultForm.get('GeneralTab.ResultID').setValue('MR010');
      // Mock invalid user fields child form
      component.child = { canSave: false, theForm: { invalid: true } } as any;

      component.createInfectionEpisode();

      expect(navigateSpy).not.toHaveBeenCalled();
      expect(processInvalidSpy).toHaveBeenCalledOnceWith(MicrobiologyTabs);
      expect(component['createInfectionAfterSave']).toBeFalse();
    });

    // Verifies Help opens the same online help page as the header icon
    it('should open the online help document', () => {
      const spy = spyOn(helpService, 'loadHelpDocument');

      component.loadHelpDocument();

      expect(spy).toHaveBeenCalledOnceWith('');
    });
  });

  describe('navigateToInfectionEpisode()', () => {
    // Verifies the readonly param opens in II (inquiry) mode
    it('should navigate with II function code when readonly is true', () => {
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;

      component['navigateToInfectionEpisode'](true, false);

      expect(navSpy).toHaveBeenCalledOnceWith(MidasFunctions.II, 5, 6, 0, '', null, null, null, null);
    });

    // Verifies the non-readonly param opens in IE (edit) mode
    it('should navigate with IE function code when readonly is false', () => {
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;

      component['navigateToInfectionEpisode'](false, false);

      expect(navSpy).toHaveBeenCalledOnceWith(MidasFunctions.IE, 5, 6, 0, '', null, null, null, null);
    });

    // Verifies the closeForm param triggers cleanupPage before navigating
    it('should call cleanupPage when closeForm is true', () => {
      spyOn(Navigation.prototype, 'navigate');
      const cleanupSpy = spyOn(component, 'cleanupPage' as never);
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.theData = buildResult({ LockID: 42 });

      component['navigateToInfectionEpisode'](false, true);

      expect(cleanupSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies no cleanup when closeForm is false
    it('should not call cleanupPage when closeForm is false', () => {
      spyOn(Navigation.prototype, 'navigate');
      const cleanupSpy = spyOn(component, 'cleanupPage' as never);
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;

      component['navigateToInfectionEpisode'](false, false);

      expect(cleanupSpy).not.toHaveBeenCalled();
    });

    // Verifies the `|| 0` fallbacks when the patient context is missing
    it('should navigate with zero patient and encounter when no patient is loaded', () => {
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      component.patient = null;

      component['navigateToInfectionEpisode'](false, false);

      expect(navSpy).toHaveBeenCalledOnceWith(MidasFunctions.IE, 0, 0, 0, '', null, null, null, null);
    });
  });

  describe('proceedToCreateInfection() — navigation after successful save', () => {
    // NOTE: This method is only called after a successful save, so the form is guaranteed to be valid.
    // Validation tests are in saveResult() tests, not here.

    // Verifies review mode (inquiry) navigates to IC in readonly mode without closing the form
    it('should navigate to IC in readonly mode when in inquiry mode', () => {
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      const cleanupSpy = spyOn(component, 'cleanupPage' as never);
      component.isInquiryMode = true;
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      const result = buildResult({ OID: 10 });
      component.selectedResult.set(result);

      component['proceedToCreateInfection']();

      expect(navSpy).toHaveBeenCalledOnceWith(
        MidasFunctions.II,
        5,
        6,
        0,
        '',
        null,
        null,
        { fromMicrobiology: true, microResult: result },
        null
      );
      expect(cleanupSpy).not.toHaveBeenCalled();
    });

    // Verifies host-launched mode also uses the readonly/review path
    it('should navigate to IC in readonly mode when host-launched', () => {
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      component.isInquiryMode = false;
      component.hostLaunched.set(true);
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      const result = buildResult({ OID: 10 });
      component.selectedResult.set(result);

      component['proceedToCreateInfection']();

      expect(navSpy).toHaveBeenCalledOnceWith(
        MidasFunctions.II,
        5,
        6,
        0,
        '',
        null,
        null,
        { fromMicrobiology: true, microResult: result },
        null
      );
    });

    // Verifies a new form closes the form and navigates in edit mode
    it('should close the form and navigate in edit mode for a new result', () => {
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      const cleanupSpy = spyOn(component, 'cleanupPage' as never);
      component.isInquiryMode = false;
      component.hostLaunched.set(false);
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ OID: 0, ResultID: 'MR001' }));

      component['proceedToCreateInfection']();

      expect(cleanupSpy).toHaveBeenCalledTimes(1);
      expect(navSpy).toHaveBeenCalledOnceWith(MidasFunctions.IE, 5, 6, 0, '', null, null, null, null);
    });

    // Verifies an existing form without attachment closes and navigates in edit mode
    it('should close the form and navigate in edit mode for an existing result without attachment', () => {
      const navSpy = spyOn(Navigation.prototype, 'navigate');
      const cleanupSpy = spyOn(component, 'cleanupPage' as never);
      component.isInquiryMode = false;
      component.hostLaunched.set(false);
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      const result = buildResult({ OID: 10, ResultID: 'MR010', AttachImportFlag: '' });
      component.selectedResult.set(result);

      component['proceedToCreateInfection']();

      expect(cleanupSpy).toHaveBeenCalledTimes(1);
      expect(navSpy).toHaveBeenCalledOnceWith(
        MidasFunctions.IE,
        5,
        6,
        0,
        '',
        null,
        null,
        { fromMicrobiology: true, microResult: result },
        null
      );
    });

    // Verifies "Review" opens viewAttachedEpisodes WITHOUT closing the form (same as "View attached & imported" button)
    it('should open attached episodes without closing form when user selects Review', () => {
      spyOn(modalService, 'show').and.returnValue({ content: { value: 'Review' } } as never);
      const viewSpy = spyOn(component, 'viewAttachedEpisodes');
      component.isInquiryMode = false;
      component.hostLaunched.set(false);
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ OID: 10, AttachImportFlag: 'A' }));

      component['proceedToCreateInfection']();
      modalService.onHidden.emit(null);

      expect(viewSpy).toHaveBeenCalledWith(false); // closeFormAfterSelection = false
    });

    // Verifies "Yes" always creates a brand-new episode (legacy always sets EpisodeOID to 0 here,
    // InfectionResult.vb:1137 — never reuses an already-attached episode)
    it('should navigate to a new IC episode when user selects Yes on attached dialog', () => {
      spyOn(modalService, 'show').and.returnValue({ content: { value: 'Yes' } } as never);
      const navigateSpy = spyOn<any>(component, 'navigateToInfectionEpisode');
      component.isInquiryMode = false;
      component.hostLaunched.set(false);
      component.patient = { Info: { PatientOID: 5, EncounterOID: 6 } } as never;
      component.selectedResult.set(buildResult({ OID: 10, AttachImportFlag: 'A' }));

      component['proceedToCreateInfection']();
      modalService.onHidden.emit(null);

      expect(navigateSpy).toHaveBeenCalledWith(false, true);
    });

    // Verifies the confirmation dialog uses a single message regardless of attachment count
    it('should show a single confirmation message for attached results', () => {
      const modalSpy = spyOn(modalService, 'show').and.returnValue({ content: {} } as never);
      component.isInquiryMode = false;
      component.hostLaunched.set(false);
      component.selectedResult.set(buildResult({ OID: 10, AttachImportFlag: 'A+' }));

      component['proceedToCreateInfection']();

      const options = modalSpy.calls.mostRecent().args[1] as { initialState: Record<string, unknown> };
      expect(options.initialState.message).toContain(
        'The microbiology result is attached to an infection control episode.'
      );
    });
  });

  // TEMPLATE INTERACTIONS
  describe('selectedTabWithInfo()', () => {
    // Verifies the active tab name is tracked for the User Fields child binding
    it('should track the active tab name', () => {
      component.selectedTabWithInfo({ detail: { name: 'General' } });

      expect(component.activeTabName).toBe('General');
    });

    // Verifies the optional-chained event cannot throw
    it('should not throw for an event with no detail', () => {
      expect(() => component.selectedTabWithInfo(null)).not.toThrow();
      expect(component.activeTabName).toBeUndefined();
    });

    // Verifies selecting the Organisms tab opens its @defer block
    it('should open the deferred Organisms block when its tab is selected', () => {
      component.selectedTabWithInfo({ detail: { name: 'Organisms / Antibiotics' } });

      expect(component.hasSelectedOrganismsTab()).toBeTrue();
    });

    // Verifies the @defer gate stays latched once opened
    it('should keep the Organisms block open after switching away', () => {
      component.selectedTabWithInfo({ detail: { name: 'Organisms / Antibiotics' } });
      component.selectedTabWithInfo({ detail: { name: 'General' } });

      expect(component.hasSelectedOrganismsTab()).toBeTrue();
    });

    // loadedUserFields is now driven only by the data-load paths (initializeDetailView,
    // loadExtScreenDataForNewResult, assignDataFromStorage) — selecting the tab must not touch it.
    // Rendering of <cm-tab-user-fields> is gated in the template on extScreenDataSig()?.RootField,
    // matching Infection Control.
    it('should not toggle loadedUserFields when selecting the User Fields tab', () => {
      component.extScreenDataSig.set({ FormOID: 1 } as never);
      component.loadedUserFields.set(false);

      component.selectedTabWithInfo({ detail: { name: 'User Fields' } });

      expect(component.loadedUserFields()).toBeFalse();
    });

    // Verifies an unrelated tab leaves both lazy gates alone
    it('should leave the lazy gates alone for an unrelated tab', () => {
      component.extScreenDataSig.set({ FormOID: 1 } as never);

      component.selectedTabWithInfo({ detail: { name: 'Interface transaction' } });

      expect(component.hasSelectedOrganismsTab()).toBeFalse();
      expect(component.loadedUserFields()).toBeFalse();
    });

    // Verifies switching tabs closes the comment sidebar when it is open
    it('should close the comment sidebar when switching tabs', () => {
      const commentSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component.sidebarEnabled = true;

      component.selectedTabWithInfo({ detail: { name: 'General' } });

      expect(commentSpy).toHaveBeenCalledWith(false);
    });

    // Verifies switching tabs closes the document sidebar when it is open
    it('should close the document sidebar when switching tabs', () => {
      const documentSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.documentSidebarEnabled = true;

      component.selectedTabWithInfo({ detail: { name: 'General' } });

      expect(documentSpy).toHaveBeenCalledWith(false);
    });

    // Verifies sidebars are not touched when they are already closed
    it('should not touch sidebars when they are already closed', () => {
      const commentSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const documentSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;

      component.selectedTabWithInfo({ detail: { name: 'General' } });

      expect(commentSpy).not.toHaveBeenCalled();
      expect(documentSpy).not.toHaveBeenCalled();
    });

    // Verifies the deferred cm-tab-user-fields build is explicitly triggered on first selection —
    // mirrors loadUFOnSelect in Infection Control.
    it('should trigger the deferred user fields build on first selection', () => {
      const deferSpy = spyOn(uiControlService.saveOrTabDeferGeneric, 'next');
      component.extScreenDataSig.set({ FormOID: 1 } as never);

      component.selectedTabWithInfo({ detail: { name: 'User Fields' } });

      expect(deferSpy).toHaveBeenCalledWith(false);
      expect(deferSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies re-selecting the tab does not re-trigger the deferred build
    it('should not re-trigger the deferred user fields build on subsequent selections', () => {
      component.extScreenDataSig.set({ FormOID: 1 } as never);
      component.selectedTabWithInfo({ detail: { name: 'User Fields' } });
      const deferSpy = spyOn(uiControlService.saveOrTabDeferGeneric, 'next');

      component.selectedTabWithInfo({ detail: { name: 'User Fields' } });

      expect(deferSpy).not.toHaveBeenCalled();
    });

    // Verifies an unrelated tab does not trigger the deferred user fields build
    it('should not trigger the deferred user fields build for an unrelated tab', () => {
      const deferSpy = spyOn(uiControlService.saveOrTabDeferGeneric, 'next');
      component.extScreenDataSig.set({ FormOID: 1 } as never);

      component.selectedTabWithInfo({ detail: { name: 'Interface transaction' } });

      expect(deferSpy).not.toHaveBeenCalled();
    });
  });

  describe('setSecureCommentsSettings()', () => {
    // Verifies the secured flag is looked up under the name registered in ^MIDIC(2077,"B")
    it('should look the setting up by the microbiology comment field name', async () => {
      const coreSvc = TestBed.inject(CoreService);
      const spy = spyOn(coreSvc, 'getSecureComment').and.returnValue(of({ Secured: true } as never));

      await component['setSecureCommentsSettings']();

      expect(spy).toHaveBeenCalledWith('MICROBIOLOGYRESULTS.COMMENTS');
    });

    // Verifies the secured flag from the API response is stored
    it('should store the secured flag from the API response', async () => {
      const coreSvc = TestBed.inject(CoreService);
      spyOn(coreSvc, 'getSecureComment').and.returnValue(of({ Secured: true } as never));

      await component['setSecureCommentsSettings']();

      expect(component['secureComments']).toBeTrue();
    });

    // Verifies a response without the flag leaves the field unsecured rather than throwing
    it('should leave secureComments false when the response has no Secured field', async () => {
      const coreSvc = TestBed.inject(CoreService);
      spyOn(coreSvc, 'getSecureComment').and.returnValue(of({} as never));

      await component['setSecureCommentsSettings']();

      expect(component['secureComments']).toBeFalse();
    });

    // Verifies a failed lookup resolves as unsecured rather than rejecting - beforeOnInit() awaits this,
    // so a rejection would abort the whole module load
    it('should resolve as unsecured rather than rejecting when the API call fails', async () => {
      const coreSvc = TestBed.inject(CoreService);
      spyOn(coreSvc, 'getSecureComment').and.returnValue(throwError(() => new Error('lookup failed')));

      await expectAsync(component['setSecureCommentsSettings']()).toBeResolved();

      expect(component['secureComments']).toBeFalse();
    });
  });

  describe('toggleCommentSidebar()', () => {
    // Verifies an invalid comment blocks closing the sidebar so the text is not lost
    it('should refuse to close the sidebar while the comment is invalid', () => {
      const spy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const comments = component.microResultForm.get('CommentsTab.Comments');
      comments.setValidators(() => ({ required: true }));
      comments.updateValueAndValidity();
      component.sidebarEnabled = true;

      component.toggleCommentSidebar();

      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies a valid comment allows the sidebar to close
    it('should close the sidebar when the comment is valid', () => {
      const spy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component.sidebarEnabled = true;

      component.toggleCommentSidebar();

      expect(spy).toHaveBeenCalledOnceWith(false);
    });

    // Verifies the sidebar opens from the closed state
    it('should open the sidebar when it is closed', () => {
      const spy = spyOn(sidebarService, 'setCommentSidebarStatus');
      component.sidebarEnabled = false;

      component.toggleCommentSidebar();

      expect(spy).toHaveBeenCalledOnceWith(true);
    });

    // Verifies opening the comment sidebar is blocked while the document sidebar has an invalid document list
    it('should refuse to open the comment sidebar while the document list is invalid', () => {
      const commentSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const documentList = component.microResultForm.get('documentList');
      documentList.setValidators(() => ({ required: true }));
      documentList.updateValueAndValidity();
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;

      component.toggleCommentSidebar();

      expect(commentSpy).not.toHaveBeenCalled();
    });

    // Verifies the two sidebars are mutually exclusive
    it('should close the document sidebar when opening the comment sidebar', () => {
      const documentSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      spyOn(sidebarService, 'setCommentSidebarStatus');
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;

      component.toggleCommentSidebar();

      expect(documentSpy).toHaveBeenCalledOnceWith(false);
    });

    // Verifies no document sidebar call is made when it was already closed
    it('should not touch the document sidebar when it is already closed', () => {
      const documentSpy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      spyOn(sidebarService, 'setCommentSidebarStatus');
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = false;

      component.toggleCommentSidebar();

      expect(documentSpy).not.toHaveBeenCalled();
    });

    // Verifies inquiry mode can always toggle — there is nothing to invalidate
    it('should toggle in inquiry mode even with an invalid comment', () => {
      const spy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const comments = component.microResultForm.get('CommentsTab.Comments');
      comments.setValidators(() => ({ required: true }));
      comments.updateValueAndValidity();
      comments.disable();
      component.sidebarEnabled = true;
      component.isInquiryMode = true;

      component.toggleCommentSidebar();

      expect(spy).toHaveBeenCalledOnceWith(false);
    });
  });

  describe('toggleDocumentSidebar()', () => {
    beforeEach(() => {
      // Restore the real subscription so setDocumentSidebarStatus() calls latch documentSidebarEnabled
      (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument =
        originalRegisterForSidebarDoc;
      component.registerForSidebarDocument();
    });

    // Verifies the override opens the document sidebar from the closed state
    it('should open the document sidebar when it is closed', () => {
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.documentSidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(spy).toHaveBeenCalledOnceWith(true);
    });

    // Verifies the comment sidebar closes when the document sidebar opens
    it('should close the comment sidebar when opening the document sidebar', () => {
      const commentSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.documentSidebarEnabled = false;
      component.sidebarEnabled = true;

      component.toggleDocumentSidebar();

      expect(commentSpy).toHaveBeenCalledOnceWith(false);
    });

    // Verifies an open document sidebar with a valid list closes again
    it('should close the document sidebar when the document list is valid', () => {
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component['initDocumentList']();
      component.documentSidebarEnabled = true;

      component.toggleDocumentSidebar();

      expect(spy).toHaveBeenCalledOnceWith(false);
    });

    // Verifies an invalid comment blocks toggling the document sidebar (first OR operand)
    it('should refuse to toggle while the comment sidebar has an invalid comment', () => {
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      const comments = component.microResultForm.get('CommentsTab.Comments');
      comments.setValidators(() => ({ required: true }));
      comments.updateValueAndValidity();
      component.sidebarEnabled = true;
      component.documentSidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies an invalid document list blocks closing and latches isInvalidDocSidebar for persistence
    it('should refuse to close and flag isInvalidDocSidebar when the document list is invalid', () => {
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      const documentList = component.microResultForm.get('documentList');
      documentList.setValidators(() => ({ required: true }));
      documentList.updateValueAndValidity();
      component.sidebarEnabled = false;
      component.documentSidebarEnabled = true;

      component.toggleDocumentSidebar();

      expect(spy).not.toHaveBeenCalled();
      expect(component['isInvalidDocSidebar']).toBeTrue();
    });

    // Verifies the invalid flag is cleared once the sidebar is allowed to toggle again
    it('should clear isInvalidDocSidebar once the sidebar can toggle', () => {
      component['isInvalidDocSidebar'] = true;
      component.documentSidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(component['isInvalidDocSidebar']).toBeFalse();
    });

    // Verifies the live status subscription latches the flag when the sidebar reports open
    it('should adopt the open state reported by the sidebar service', () => {
      component.documentSidebarEnabled = false;

      component.toggleDocumentSidebar();

      expect(component.documentSidebarEnabled).toBeTrue();
    });
  });

  /**
   * The "Document list" toolbar button goes through the inherited documentListToast(), which only
   * handles the empty-list toast before delegating to toggleDocumentSidebar(). An invalid comment must
   * stop the document panel from replacing the comment panel that is showing the error — the same guard
   * Quality Management applies (quality-management.component.ts:419 → :433).
   */
  describe('documentListToast() — invalid comment guard', () => {
    beforeEach(() => {
      // Restore the real subscription so setDocumentSidebarStatus() calls latch documentSidebarEnabled
      (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument =
        originalRegisterForSidebarDoc;
      component.registerForSidebarDocument();
      // Documents exist, so the empty-list toast is out of the way
      component.documentLength = 3;
    });

    // Verifies a comment holding a character Cache cannot store keeps the document list closed
    it('should not open the document list while the comment is invalid', () => {
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.sidebarEnabled = true;
      component.microResultForm.get('CommentsTab.Comments').setValue('Culture reviewed ^ lab');

      component.documentListToast();

      expect(spy).not.toHaveBeenCalled();
      expect(component.documentSidebarEnabled).toBeFalse();
    });

    // Verifies the comment panel stays open — it is what shows the error the user has to correct
    it('should leave the comment sidebar open while the comment is invalid', () => {
      const commentSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.sidebarEnabled = true;
      component.microResultForm.get('CommentsTab.Comments').setValue('Culture reviewed ~ lab');

      component.documentListToast();

      expect(commentSpy).not.toHaveBeenCalled();
      expect(component.sidebarEnabled).toBeTrue();
    });

    // Verifies the guard releases as soon as the offending character is removed
    it('should open the document list once the comment is corrected', () => {
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      const comments = component.microResultForm.get('CommentsTab.Comments');
      component.sidebarEnabled = true;
      comments.setValue('Culture reviewed ^ lab');
      comments.setValue('Culture reviewed with lab');

      component.documentListToast();

      expect(spy).toHaveBeenCalledOnceWith(true);
    });

    // Verifies a read-only form is never blocked — inquiry mode disables the whole form
    it('should open the document list when the comments control is disabled', () => {
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      const comments = component.microResultForm.get('CommentsTab.Comments');
      component.sidebarEnabled = true;
      comments.setValue('Culture reviewed ^ lab');
      comments.disable();

      component.documentListToast();

      expect(spy).toHaveBeenCalledOnceWith(true);
    });

    // Verifies the guard only applies while the comment panel is open (QM checks the same flag)
    it('should open the document list when the comment panel is closed', () => {
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.sidebarEnabled = false;
      component.microResultForm.get('CommentsTab.Comments').setValue('Culture reviewed \\ lab');

      component.documentListToast();

      expect(spy).toHaveBeenCalledOnceWith(true);
    });

    // Verifies the empty-list toast still wins — no document panel to guard in the first place
    it('should still warn instead of opening anything when there are no documents', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      const spy = spyOn(sidebarService, 'setDocumentSidebarStatus');
      component.documentLength = 0;
      component.sidebarEnabled = true;
      component.microResultForm.get('CommentsTab.Comments').setValue('Culture reviewed ^ lab');

      component.documentListToast();

      expect(toastSpy).toHaveBeenCalledTimes(1);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('registerForSidebarComments()', () => {
    beforeEach(() => {
      (component as unknown as { registerForSidebarComments: () => void }).registerForSidebarComments =
        originalRegisterForSidebarComments;
    });

    // Verifies opening the sidebar pushes the current comment text into it
    it('should publish the comment details when the sidebar opens', () => {
      const spy = spyOn(sidebarService, 'setCommentDetails');
      component.selectedResult.set(buildResult({ OID: 10, Comments: 'Existing note' }));
      component.microResultForm.get('CommentsTab.Comments').setValue('Existing note');

      component.registerForSidebarComments();
      sidebarService.setCommentSidebarStatus(true);

      expect(component.sidebarEnabled).toBeTrue();
      expect(spy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          commentsData: 'Existing note',
          id: 'sidebarComment',
          inSidebar: true,
          showNewCommentLabel: true,
          isInquiryMode: false,
          hasOldComments: true,
        })
      );
    });

    // Verifies an empty comment is reported as having no history
    it('should report no old comments when the field is empty', () => {
      const spy = spyOn(sidebarService, 'setCommentDetails');
      component.microResultForm.get('CommentsTab.Comments').setValue('');

      component.registerForSidebarComments();
      sidebarService.setCommentSidebarStatus(true);

      expect(spy.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ hasOldComments: false }));
    });

    // Verifies closing the sidebar only clears the flag, without republishing details
    it('should not publish details when the sidebar closes', () => {
      component.registerForSidebarComments();
      sidebarService.setCommentSidebarStatus(true);
      const spy = spyOn(sidebarService, 'setCommentDetails');

      sidebarService.setCommentSidebarStatus(false);

      expect(component.sidebarEnabled).toBeFalse();
      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies text typed in the sidebar is patched back into the form
    it('should patch text edited in the sidebar back into the form', () => {
      component.registerForSidebarComments();

      sidebarService.setCommentDetails('Typed in sidebar');

      expect(component.microResultForm.get('CommentsTab.Comments').value).toBe('Typed in sidebar');
    });

    // Verifies the filter ignores the outbound CommentsObj payload, which would blank the field
    it('should ignore the outbound comment details object', () => {
      component.microResultForm.get('CommentsTab.Comments').setValue('Keep me');
      component.registerForSidebarComments();

      sidebarService.setCommentDetails({ commentsData: 'other', id: 'sidebarComment' } as never);

      expect(component.microResultForm.get('CommentsTab.Comments').value).toBe('Keep me');
    });

    // Verifies the panel is published as secure once the site setting says so
    it('should publish the comment as secure when the setting is enabled', () => {
      const spy = spyOn(sidebarService, 'setCommentDetails');
      component.secureComments = true;
      component.secureOverride = true;

      component.registerForSidebarComments();
      sidebarService.setCommentSidebarStatus(true);

      expect(spy.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({ isSecure: true, overrideSecure: true })
      );
    });

    // Verifies no comment-template dropdown is offered — templates do not apply to this module
    it('should not offer the comment template selection', () => {
      const spy = spyOn(sidebarService, 'setCommentDetails');

      component.registerForSidebarComments();
      sidebarService.setCommentSidebarStatus(true);

      const details = spy.calls.mostRecent().args[0] as CommentsObj;
      expect(details.showTemplateSelection).toBeUndefined();
      expect(details.templateOrigin).toBeUndefined();
      expect(details.filterTemplates).toBeUndefined();
      expect(details.templateFunction).toBeUndefined();
    });

    // Verifies a second call (e.g. from the post-save reload) does not create a duplicate
    // subscription that would re-publish/re-dirty the comment field behind markAsPristine()
    it('should not re-register when called again after the initial registration', () => {
      const spy = spyOn(sidebarService, 'setCommentDetails');
      component.microResultForm.get('CommentsTab.Comments').setValue('Existing note');

      component.registerForSidebarComments();
      component.registerForSidebarComments();
      sidebarService.setCommentSidebarStatus(true);

      expect(spy).toHaveBeenCalledTimes(1);
    });

    // Verifies the record identity is published as strings so the sidebar's old-comment session keys
    // are not shared with every other module
    it('should pass the record identity so the sidebar comment keys are not shared across modules', () => {
      const spy = spyOn(sidebarService, 'setCommentDetails');
      component.functionCode = MidasFunctions.MICE;
      component.patientOID = 123;
      component.encounterOID = 456;
      component.episodeOID = 789;

      component.registerForSidebarComments();
      sidebarService.setCommentSidebarStatus(true);

      expect(spy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          functionCode: MidasFunctions.MICE,
          patientOID: '123',
          encounterOID: '456',
          episodeOID: '789',
        })
      );
    });

    // Verifies the panel is left exactly as the user left it after a Save-only refresh: the reload
    // re-enters registerForSidebarComments(), which must neither republish nor rebuild the shared
    // control, so a comment being typed is not replaced by the stored text mid-edit
    it('should not republish the panel when the record is reloaded after Save', () => {
      component.microResultForm.get('CommentsTab.Comments').setValue('Existing note');
      component.registerForSidebarComments();
      sidebarService.setCommentSidebarStatus(true);
      const statusSpy = spyOn(sidebarService, 'setCommentSidebarStatus');
      const detailsSpy = spyOn(sidebarService, 'setCommentDetails');

      component.registerForSidebarComments();

      expect(statusSpy).not.toHaveBeenCalled();
      expect(detailsSpy).not.toHaveBeenCalled();
    });
  });

  describe('registerForSidebarDocument()', () => {
    beforeEach(() => {
      (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument =
        originalRegisterForSidebarDoc;
    });

    // Verifies opening the document sidebar publishes the list and its context.
    // registerForSidebarDocument() reads `this.episodeOID` directly — it is not derived from
    // selectedResult() here, so it is set explicitly (as initializeDetailView() would from a real load).
    it('should publish the document details when the sidebar opens', () => {
      const spy = spyOn(sidebarService, 'setDocumentDetails');
      component['initDocumentList']();
      component.selectedResult.set(buildResult({ OID: 23 }));
      component['episodeOID'] = 23;

      component.registerForSidebarDocument();
      sidebarService.setDocumentSidebarStatus(true);

      expect(component.documentSidebarEnabled).toBeTrue();
      expect(spy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          patientOID: 1,
          encounterOID: 1,
          formOID: null,
          episodeOID: 23,
          functionCode: 'MICE',
          isInquiryMode: false,
          id: 'sidebarDocument',
        })
      );
    });

    // Verifies an unsaved result publishes a null episode OID
    it('should publish a null episode OID for an unsaved result', () => {
      const spy = spyOn(sidebarService, 'setDocumentDetails');
      component.selectedResult.set(buildResult({ OID: 0 }));

      component.registerForSidebarDocument();
      sidebarService.setDocumentSidebarStatus(true);

      expect(spy.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ episodeOID: null }));
    });

    // Verifies closing the sidebar only clears the flag
    it('should not publish details when the sidebar closes', () => {
      component.registerForSidebarDocument();
      sidebarService.setDocumentSidebarStatus(true);
      const spy = spyOn(sidebarService, 'setDocumentDetails');

      sidebarService.setDocumentSidebarStatus(false);

      expect(component.documentSidebarEnabled).toBeFalse();
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('TEMPLATE INTERACTIONS', () => {
    // Verifies the initialised detail view renders without error
    it('should render the detail view without error', () => {
      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the interfaced rendering path (extra Interface Transaction tab)
    it('should render without error for an interfaced result', () => {
      component.selectedResult.set(buildResult({ InterfaceTransaction: 'MSH|TEST' }));
      component.isInterfaced.set(true);
      component.showInterfaceTab.set(true);

      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the responses rendering path (extra Responses tab)
    it('should render without error when the responses tab is shown', () => {
      component.selectedResult.set(buildResult({ Response: [{ ResponseText: 'x' }] as never }));
      component.showResponsesTab.set(true);

      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the read-only inquiry rendering path (Close instead of Save).
    // The subtree is rebuilt so the new mode renders in one pass — mutating a flag the tab
    // children feed back into mid-render trips dev-mode NG0100 on the very next check.
    it('should render without error in inquiry mode', () => {
      component.isInquiryMode = true;

      expect(() => rerenderModule()).not.toThrow();
    });

    // Verifies the Create-infection-episode button path renders
    it('should render without error when the infection episode button is available', () => {
      component.canCreateInfection.set(true);
      component.canViewAttached.set(true);

      expect(() => fixture.detectChanges()).not.toThrow();
    });

    // Verifies the invalid-tab warning icons render after an invalid save
    it('should render without error with invalid tab markers', () => {
      component.invalidTabAndFields.set('General', new Set(['ResultID']));
      component.submittedInvalid = true;

      expect(() => rerenderModule()).not.toThrow();
      expect(component.isTabValid('General')).toBeFalse();
    });

    // Verifies the pre-initialised state renders nothing rather than an empty shell
    it('should render nothing before the module is initialised', () => {
      component.moduleInitialized.set(false);
      fixture.detectChanges();

      expect(fixture.nativeElement.querySelector('sympl-tabs')).toBeNull();
    });
  });

  describe('constructor countEffect', () => {
    // Verifies the effect calls countOfList when the trigger flips truthy and valueData is populated
    it('should call countOfList when countOfDocument flips truthy', () => {
      const coreSvc = TestBed.inject(CoreService);
      const spy = spyOn(component, 'countOfList');

      coreSvc.countOfDocument?.set(true);
      TestBed.flushEffects();

      expect(spy).toHaveBeenCalledWith(component.valueData);
    });

    // Verifies the effect does nothing while the trigger is falsy
    it('should not call countOfList while countOfDocument is falsy', () => {
      const coreSvc = TestBed.inject(CoreService);
      const spy = spyOn(component, 'countOfList');

      coreSvc.countOfDocument?.set(false);
      TestBed.flushEffects();

      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('getVisibleTabKeys()', () => {
    // Verifies the baseline order with neither conditional tab shown
    it('should list General, Organisms and UserFields when no conditional tab is shown', () => {
      component.showInterfaceTab.set(false);
      component.showResponsesTab.set(false);

      expect(component['getVisibleTabKeys']()).toEqual(['General', 'Organisms', 'UserFields']);
    });

    // Verifies the Interface tab is inserted when shown
    it('should insert Interface when showInterfaceTab is true', () => {
      component.showInterfaceTab.set(true);
      component.showResponsesTab.set(false);

      expect(component['getVisibleTabKeys']()).toEqual(['General', 'Organisms', 'Interface', 'UserFields']);
    });

    // Verifies the Responses tab is inserted when shown
    it('should insert Responses when showResponsesTab is true', () => {
      component.showInterfaceTab.set(false);
      component.showResponsesTab.set(true);

      expect(component['getVisibleTabKeys']()).toEqual(['General', 'Organisms', 'Responses', 'UserFields']);
    });

    // Verifies both conditional tabs are inserted, in order, when both are shown
    it('should insert both Interface and Responses when both are shown', () => {
      component.showInterfaceTab.set(true);
      component.showResponsesTab.set(true);

      expect(component['getVisibleTabKeys']()).toEqual(['General', 'Organisms', 'Interface', 'Responses', 'UserFields']);
    });
  });

  describe('resolveInitialActiveTabIndex()', () => {
    // Verifies an errored tab takes priority over the last-viewed heading
    it('should return the index of an errored tab ahead of the last viewed heading', () => {
      component.invalidTabAndFields.set('Organisms', new Set(['Organisms']));

      const index = component['resolveInitialActiveTabIndex']('General');

      expect(index).toBe(1);
    });

    // Verifies the last-viewed heading resolves to its tab's index when nothing is errored
    it('should resolve the last viewed heading to its tab index', () => {
      component.showInterfaceTab.set(true);

      const index = component['resolveInitialActiveTabIndex']('Interface transaction');

      expect(index).toBe(2);
    });

    // Verifies an unrecognised heading falls back to General (0)
    it('should fall back to General when the heading is not recognised', () => {
      const index = component['resolveInitialActiveTabIndex']('Some unknown heading');

      expect(index).toBe(0);
    });

    // Verifies no heading at all also falls back to General
    it('should fall back to General when no heading is supplied', () => {
      const index = component['resolveInitialActiveTabIndex']();

      expect(index).toBe(0);
    });
  });

  describe('loadUFOnSelect()', () => {
    // Verifies the deferred build fires exactly once on first selection
    it('should trigger the generic defer on first selection', () => {
      const spy = spyOn(uiControlService.saveOrTabDeferGeneric, 'next');
      component['renderedUF'] = false;

      component['loadUFOnSelect'](true);

      expect(spy).toHaveBeenCalledWith(false);
      expect(component['renderedUF']).toBeTrue();
    });

    // Verifies a restored pill that had already visited User Fields consumes storedRenderedUf as
    // bookkeeping ONLY — it must NOT re-emit into saveOrTabDeferGeneric. UserFieldsComponent's own
    // ngOnInit() already runs an unconditional finishInit() using the formRawData bound at creation
    // time (the restored/edited extScreenDataSig snapshot); emitting `true` here as well raced that
    // natural init via UserFieldsComponent's `tabUFLoadedForModule && !UFloadedReady` branch (which has
    // no guard on GenericUF/UFLoadedForModule), triggering a premature second finishInit that clobbered
    // the just-restored edits back to stale values.
    it('should consume storedRenderedUf without re-emitting on a restored pill', () => {
      const spy = spyOn(uiControlService.saveOrTabDeferGeneric, 'next');
      component['renderedUF'] = true;
      component['storedRenderedUf'] = true;

      component['loadUFOnSelect'](true);

      expect(spy).not.toHaveBeenCalled();
      expect(component['storedRenderedUf']).toBeFalse();
    });

    // Verifies the actual restore path: a pill destroyed and recreated on home navigation gets a
    // brand-new component instance, so renderedUF is always false here — only storedRenderedUf (restored
    // from session storage) tells loadUFOnSelect this tab was already visited. Must still take the
    // storedRenderedUf branch (bookkeeping only, no re-emit), not the first-visit one, or a second,
    // spurious "first-ever render" signal would be sent for a tab that was already rendered before.
    it('should consume storedRenderedUf without re-emitting even when renderedUF is still false', () => {
      const spy = spyOn(uiControlService.saveOrTabDeferGeneric, 'next');
      component['renderedUF'] = false;
      component['storedRenderedUf'] = true;

      component['loadUFOnSelect'](true);

      expect(spy).not.toHaveBeenCalled();
      expect(component['storedRenderedUf']).toBeFalse();
      expect(component['renderedUF']).toBeTrue();
    });

    // Verifies selecting a different tab (e falsy) does nothing
    it('should do nothing when the tab selected is not User Fields', () => {
      const spy = spyOn(uiControlService.saveOrTabDeferGeneric, 'next');
      component['renderedUF'] = false;
      component['storedRenderedUf'] = true;

      component['loadUFOnSelect'](false);

      expect(spy).not.toHaveBeenCalled();
    });

    // Verifies a User Fields tab selection with neither flag set does nothing further
    it('should do nothing when User Fields is already rendered and nothing was restored', () => {
      const spy = spyOn(uiControlService.saveOrTabDeferGeneric, 'next');
      component['renderedUF'] = true;
      component['storedRenderedUf'] = false;

      component['loadUFOnSelect'](true);

      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('processInvalidSave() override', () => {
    // Verifies the click-through only steps in when User Fields is the (only) invalid tab
    it('should click the User Fields tab button when it is the only invalid tab', () => {
      const button = document.createElement('button');
      button.innerText = 'User Fields';
      const clickSpy = spyOn(button, 'click');
      component.invalidTabAndFields.set('UserFields', new Set(['SomeField']));
      component['cmAlloyTabs'] = {
        nativeElement: { querySelectorAll: () => [button] },
      } as never;

      component.processInvalidSave(MicrobiologyTabs, false);

      expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies the base navigation is left alone when General is also invalid — its own DOM
    // position always matches the fixed enum index, so no re-resolution is needed
    it('should not click User Fields when the General tab is also invalid', () => {
      const button = document.createElement('button');
      button.innerText = 'User Fields';
      const clickSpy = spyOn(button, 'click');
      component.invalidTabAndFields.set('UserFields', new Set(['SomeField']));
      component.microResultForm.get('GeneralTab.ResultID').setValue('');
      component.microResultForm.get('GeneralTab.ResultID').markAsTouched();
      component['cmAlloyTabs'] = {
        nativeElement: { querySelectorAll: () => [button] },
      } as never;

      component.processInvalidSave(MicrobiologyTabs, false);

      expect(clickSpy).not.toHaveBeenCalled();
    });

    // Verifies nothing happens when User Fields is not among the invalid tabs at all
    it('should not click anything when User Fields is not invalid', () => {
      const button = document.createElement('button');
      button.innerText = 'User Fields';
      const clickSpy = spyOn(button, 'click');
      component.invalidTabAndFields.clear();
      component['cmAlloyTabs'] = {
        nativeElement: { querySelectorAll: () => [button] },
      } as never;

      expect(() => component.processInvalidSave(MicrobiologyTabs, false)).not.toThrow();
      expect(clickSpy).not.toHaveBeenCalled();
    });

    // Verifies the optional-chained DOM lookup cannot throw when the tabs element is absent
    it('should not throw when cmAlloyTabs is not rendered', () => {
      component.invalidTabAndFields.set('UserFields', new Set(['SomeField']));
      component['cmAlloyTabs'] = undefined;

      expect(() => component.processInvalidSave(MicrobiologyTabs, false)).not.toThrow();
    });
  });

  describe('assignDataFromStorage() — additional branches', () => {
    // Verifies a fresh "More…" deep link's own host param takes priority over a stored one
    it('should not restore the stored host flag when a fresh host query param is present', () => {
      routeStub.snapshot.queryParamMap = convertToParamMap({ host: '1' });
      component.hostLaunched.set(false);

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
        hostLaunched: true,
      } as never);

      expect(component.hostLaunched()).toBeFalse();
    });

    // Verifies the stored host flag IS restored on a genuine pill switch-back — no fresh `?host=`
    // on the restore URL, so the stored marker takes over.
    it('should restore the stored host flag when there is no fresh host query param', () => {
      routeStub.snapshot.queryParamMap = convertToParamMap({});
      component.hostLaunched.set(false);

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
        hostLaunched: true,
      } as never);

      expect(component.hostLaunched()).toBeTrue();
    });

    // Verifies the `else if (storedData.loadedUserFields)` branch marks user fields loaded
    // even when no extended screen data object itself was stored
    it('should mark user fields loaded from the loadedUserFields flag when no extended screen data was stored', () => {
      component.loadedUserFields.set(false);

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
        loadedUserFields: true,
      } as never);

      expect(component.loadedUserFields()).toBeTrue();
      expect(component.extScreenDataSig()).toBeNull();
    });

    // Verifies the restored Organisms tab latches the deferred-content gate open
    it('should latch the Organisms defer gate open when restoring on the Organisms tab', () => {
      component.hasSelectedOrganismsTab.set(false);

      component['assignDataFromStorage']({
        theData: buildResult(),
        extScreenData: null,
        patient: null,
        selectedTab: 'Organisms / Antibiotics',
      } as never);

      expect(component.hasSelectedOrganismsTab()).toBeTrue();
    });
  });

  describe('reportInvalidComment()', () => {
    // Verifies a disabled (e.g. read-only) invalid comment never raises the toast
    it('should not toast when the comment control is disabled', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      const comments = component.microResultForm.get('CommentsTab.Comments');
      comments.setValue('bad ^ char');
      comments.disable();

      component['reportInvalidComment']();

      expect(toastSpy).not.toHaveBeenCalled();
    });

    // Verifies an enabled, valid comment never raises the toast
    it('should not toast when the comment control is valid', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      component.microResultForm.get('CommentsTab.Comments').setValue('fine');

      component['reportInvalidComment']();

      expect(toastSpy).not.toHaveBeenCalled();
    });
  });

  describe('applySavedResultOID()', () => {
    // Verifies a falsy OID is a no-op
    it('should do nothing when the OID is falsy', () => {
      component.selectedResult.set(buildResult({ OID: 5 }));
      component.episodeOID = 5;

      component['applySavedResultOID'](0);

      expect(component.selectedResult().OID).toBe(5);
      expect(component.episodeOID).toBe(5);
    });

    // Verifies the current result is left alone (and not re-cloned) when the OID already matches
    it('should not rebuild the selected result when the OID already matches', () => {
      const current = buildResult({ OID: 77 });
      component.selectedResult.set(current);

      component['applySavedResultOID'](77);

      expect(component.selectedResult()).toBe(current);
    });

    // Verifies the guard survives a null current result
    it('should not throw when there is no current selected result', () => {
      component.selectedResult.set(null);

      expect(() => component['applySavedResultOID'](12)).not.toThrow();
      expect(component.episodeOID).toBe(12);
    });

    // Verifies moduleInfo is updated when present
    it('should update moduleInfo.EpisodeOID when moduleInfo exists', () => {
      component.moduleInfo = { EpisodeOID: '0' } as never;

      component['applySavedResultOID'](55);

      expect(component.moduleInfo.EpisodeOID).toBe('55');
    });

    // Verifies the guard survives a null moduleInfo
    it('should not throw when moduleInfo has not been built', () => {
      component.moduleInfo = null;

      expect(() => component['applySavedResultOID'](55)).not.toThrow();
    });
  });

  describe('buildData()', () => {
    // Verifies the guard returns early — and does not throw — with no current selected result
    it('should return early when there is no current selected result', () => {
      component.selectedResult.set(null);
      const theDataBefore = component.theData;

      expect(() => component['buildData']()).not.toThrow();
      expect(component.theData).toBe(theDataBefore);
    });
  });

  describe('watchResultIDChanges()', () => {
    // Verifies the guard returns early when the ResultID control is missing from the form
    it('should return early when the GeneralTab.ResultID control is missing', () => {
      const generalTab = component.microResultForm.get('GeneralTab') as never as { removeControl: (n: string) => void };
      generalTab.removeControl('ResultID');

      expect(() => component['watchResultIDChanges']()).not.toThrow();
    });
  });

  describe('isThisEncounter()', () => {
    // Verifies a result reporting no encounter is accepted regardless of the current encounter
    it('should accept a result with no reported EncounterOID', () => {
      component['encounterOID'] = 5;

      expect(component['isThisEncounter']({ EncounterOID: 0 } as never)).toBeTrue();
    });

    // Verifies acceptance when this component has no encounter context of its own
    it('should accept any result when there is no current encounter context', () => {
      component['encounterOID'] = 0;

      expect(component['isThisEncounter']({ EncounterOID: 42 } as never)).toBeTrue();
    });

    // Verifies a matching encounter is accepted
    it('should accept a result belonging to the same encounter', () => {
      component['encounterOID'] = 5;

      expect(component['isThisEncounter']({ EncounterOID: 5 } as never)).toBeTrue();
    });

    // Verifies a mismatched encounter is rejected
    it('should reject a result belonging to a different encounter', () => {
      component['encounterOID'] = 5;

      expect(component['isThisEncounter']({ EncounterOID: 999 } as never)).toBeFalse();
    });
  });

  describe('isAnotherResult() — via the duplicate Result ID lookup', () => {
    // Verifies a lookup that resolves to null/undefined (no record at all) is treated as unique,
    // exercising the `existing?.OID ?? 0` fallback when the lookup response itself is absent
    it('should treat a null lookup response as not a duplicate', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(null));

      component.microResultForm.get('GeneralTab.ResultID').setValue('MR900');
      tick(300);

      expect(component.duplicateResultID()).toBeFalse();
    }));

    // Exercises the `this.selectedResult()?.OID ?? 0` fallback when nothing is selected yet
    it('should treat the looked-up result as another result when nothing is selected', () => {
      component.selectedResult.set(null);

      const result = component['isAnotherResult'](buildResult({ OID: 5, ResultID: 'MR900' }), 'MR900');

      expect(result).toBeTrue();
    });

    // Exercises the `(existing.ResultID ?? '').trim()` fallback when the lookup response has no ResultID
    it('should not flag a duplicate when the looked-up result has no ResultID', () => {
      component.selectedResult.set(buildResult({ OID: 1 }));

      const result = component['isAnotherResult']({ OID: 5 } as MicrobiologyResults, 'MR900');

      expect(result).toBeFalse();
    });
  });

  describe('currentResultID (private getter)', () => {
    // Exercises the `(resultID ?? '').trim()` fallback when the control holds a null value
    it('should return an empty string when the control value is null', () => {
      component.microResultForm.get('GeneralTab.ResultID').setValue(null);

      expect(component['currentResultID']).toBe('');
    });
  });

  describe('resolveSavedResultOID()', () => {
    // Exercises `this.selectedResult()?.OID ?? 0` and `(this.selectedResult()?.ResultID ?? '').trim()`
    // when nothing is selected — falls back to OID 0 without ever calling the lookup.
    it('should resolve to 0 without a lookup when nothing is selected', fakeAsync(() => {
      component.selectedResult.set(null);
      let resolved: number;

      component['resolveSavedResultOID']().subscribe((oid) => (resolved = oid));

      expect(resolved).toBe(0);
      expect(microbiologyServiceMock.getMicroResultByID).not.toHaveBeenCalled();
    }));

    // Verifies the resolution follows the SAVED Result ID rather than the OID the form was loaded
    // with — re-reading the pre-save OID after a Result ID change showed the record as it was
    // before the rename, so the General tab silently reverted to the old Result ID.
    it('should resolve to the OID the saved Result ID now points at', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of(buildResult({ OID: 77, ResultID: 'MR077' })));
      component.selectedResult.set(buildResult({ OID: 44, ResultID: 'MR077' }));
      let resolved: number;

      component['resolveSavedResultOID']().subscribe((oid) => (resolved = oid));

      expect(microbiologyServiceMock.getMicroResultByID).toHaveBeenCalledOnceWith('MR077');
      expect(resolved).toBe(77);
    }));

    // Verifies an unresolvable lookup still falls back to the OID already held
    it('should fall back to the loaded OID when the lookup finds nothing', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of({} as MicrobiologyResults));
      component.selectedResult.set(buildResult({ OID: 44, ResultID: 'MR044' }));
      let resolved: number;

      component['resolveSavedResultOID']().subscribe((oid) => (resolved = oid));

      expect(resolved).toBe(44);
    }));

    // Verifies the Result ID lookup is global, so a record another encounter claimed must not
    // re-point this pill at another patient's result
    it('should ignore a looked-up result that belongs to another encounter', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(
        of(buildResult({ OID: 77, ResultID: 'MR077', EncounterOID: 999 }))
      );
      component.selectedResult.set(buildResult({ OID: 44, ResultID: 'MR077' }));
      let resolved: number;

      component['resolveSavedResultOID']().subscribe((oid) => (resolved = oid));

      expect(resolved).toBe(44);
    }));

    // Verifies a first save (no OID yet) locates the record by its Result ID
    it('should look the result up by Result ID when there is no OID yet', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(of({ OID: 66 }));
      component.selectedResult.set(buildResult({ OID: 0, ResultID: 'MR066' }));
      let resolved: number;

      component['resolveSavedResultOID']().subscribe((oid) => (resolved = oid));

      expect(microbiologyServiceMock.getMicroResultByID).toHaveBeenCalledOnceWith('MR066');
      expect(resolved).toBe(66);
    }));

    // Verifies a failed lookup falls back to the OID already held rather than erroring out
    it('should fall back to the loaded OID when the lookup fails', fakeAsync(() => {
      microbiologyServiceMock.getMicroResultByID.and.returnValue(throwError(() => new Error('down')));
      component.selectedResult.set(buildResult({ OID: 44, ResultID: 'MR066' }));
      let resolved: number;

      component['resolveSavedResultOID']().subscribe((oid) => (resolved = oid));

      expect(resolved).toBe(44);
    }));

    // Verifies the no-identity path resolves to 0 without ever calling the lookup
    it('should resolve to 0 without a lookup when there is neither an OID nor a Result ID', fakeAsync(() => {
      component.selectedResult.set(buildResult({ OID: 0, ResultID: '' }));
      let resolved: number;

      component['resolveSavedResultOID']().subscribe((oid) => (resolved = oid));

      expect(resolved).toBe(0);
      expect(microbiologyServiceMock.getMicroResultByID).not.toHaveBeenCalled();
    }));
  });

  describe('logSaveModify() — nullish fallback', () => {
    // Exercises the `this.theData?.OID ?? null` fallback when theData has not loaded
    it('should log a null OID when theData is absent', () => {
      component.theData = undefined;
      component['formState'] = 'New';

      component['logSaveModify']();

      expect(component.accessLog.OID).toBeNull();
    });
  });

  describe('duplicateResultIDValidator() — defensive optional call', () => {
    // The optional call guards the one-time window before the duplicateResultID field initialiser has
    // run (createForm() executes from the base class constructor). Verifies the validator degrades to
    // "no error" rather than throwing if it is ever invoked with the signal not yet assigned.
    it('should not throw and report no error when duplicateResultID is not yet initialised', () => {
      const original = component.duplicateResultID;
      (component as unknown as { duplicateResultID: unknown }).duplicateResultID = undefined;

      const validatorFn = component['duplicateResultIDValidator']();
      let result: unknown;
      expect(() => (result = validatorFn({} as never))).not.toThrow();
      expect(result).toBeNull();

      (component as unknown as { duplicateResultID: unknown }).duplicateResultID = original;
    });
  });

  describe('processInvalidSave() — User Fields button not found', () => {
    // Verifies the optional-chained click cannot throw when no button matches the User Fields heading
    it('should not throw when no tab button matches the User Fields heading', () => {
      const button = document.createElement('button');
      button.innerText = 'General';
      component.invalidTabAndFields.set('UserFields', new Set(['SomeField']));
      component['cmAlloyTabs'] = {
        nativeElement: { querySelectorAll: () => [button] },
      } as never;

      expect(() => component.processInvalidSave(MicrobiologyTabs, false)).not.toThrow();
    });
  });

  describe('initializeDetailView() / loadExtScreenDataForNewResult() — assignFields re-run', () => {
    beforeEach(() => {
      spyOn(component['cd'], 'detectChanges');
    });

    // Verifies assignFields is re-run once the real ExtScreenID is known, for an existing result.
    // fromStorage=true here: onResultLoaded() already logs the Access entry for this same "opened an
    // existing record" event, so passing true suppresses a duplicate Access audit entry.
    it('should re-run assignFields when the extended screen data arrives for an existing result', () => {
      const spy = spyOn(component, 'assignFields');
      component.selectedResult.set(buildResult());

      component['initializeDetailView']({
        ExtScreenData: { FormOID: 9, ExtScreenID: 'MICRO1' },
      } as MicrobiologyResultsExtendedScreenTuple);

      expect(spy).toHaveBeenCalledWith(true);
    });

    // Verifies assignFields(false) is re-run once the real ExtScreenID is known, for a brand-new result
    it('should re-run assignFields when the extended screen data arrives for a new result', () => {
      const spy = spyOn(component, 'assignFields');
      microbiologyServiceMock.getMicroResult.and.returnValue(
        of({
          Data: buildResult({ OID: 0 }),
          ExtScreenData: { FormOID: 9, ExtScreenID: 'MICRO1' },
        } as MicrobiologyResultsExtendedScreenTuple)
      );

      component['loadExtScreenDataForNewResult']();

      expect(spy).toHaveBeenCalledWith(false);
    });
  });

  describe('loadExtScreenDataForNewResult() — no data branch', () => {
    // Verifies the `if (response?.ExtScreenData)` false branch leaves user fields unloaded
    it('should leave the extended screen signal untouched when the API returns no user fields', () => {
      microbiologyServiceMock.getMicroResult.and.returnValue(
        of({ Data: buildResult({ OID: 0 }), ExtScreenData: null } as MicrobiologyResultsExtendedScreenTuple)
      );
      component.extScreenDataSig.set(null);
      component.loadedUserFields.set(false);

      component['loadExtScreenDataForNewResult']();

      expect(component.extScreenDataSig()).toBeNull();
      expect(component.loadedUserFields()).toBeFalse();
    });
  });

  // ERROR HANDLING
  describe('ERROR HANDLING', () => {
    // Verifies the document-list toast warns instead of opening an empty sidebar
    it('should warn instead of opening the sidebar when there are no documents', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar');
      component.documentLength = 0;

      component.documentListToast();

      expect(toastSpy).toHaveBeenCalledTimes(1);
      expect(toggleSpy).not.toHaveBeenCalled();
    });

    // Verifies the sidebar opens when documents exist
    it('should open the document sidebar when documents exist', () => {
      const toastSpy = spyOn(toastService, 'genericToast');
      const toggleSpy = spyOn(component, 'toggleDocumentSidebar');
      component.documentLength = 3;

      component.documentListToast();

      expect(toggleSpy).toHaveBeenCalledTimes(1);
      expect(toastSpy).not.toHaveBeenCalled();
    });
  });
});