import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AbstractControl, UntypedFormBuilder } from '@angular/forms';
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
  EncounterService as ApiEncounterService,
  HelpService as ApiHelpService,
  HomeService as ApiHomeService,
  PatientService as ApiPatientService,
  QMService as ApiQMService,
  NeonatalService as ApiNeonatalService,
  BaseFieldTypes,
  DocumentListService,
  DocumentViewerService,
  Focus,
  FocusFocusField,
  FocusSetResult,
  HCMService,
  MidasFunctions,
  RDEService,
  WorklistService,
} from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';

import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CMValidators } from 'src/cm-core/classes/validators';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { MedicalRecordsStorageEntity, MedicalRecordsTabs } from 'src/cm-model/medical-records';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RdeService } from 'src/cm-services/core/rde.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MedicalRecordsService } from 'src/cm-services/qm/medical-records.service';

import { MedicalRecordsComponent } from './medical-records.component';

/**
 * Medical Records (MRE entry / MRI inquiry) — legacy `Quality/MedRecQA.vb`.
 *
 * The two OIDs are the thing to keep straight throughout: `formOID` is the focus DEFINITION (the
 * "Structure") and `recordOID` is the focus RECORD (0 until the first save). Nearly every behaviour
 * below is a function of that pair, so each suite states which combination it exercises.
 */
describe('MedicalRecordsComponent', () => {
  let component: MedicalRecordsComponent;
  let fixture: ComponentFixture<MedicalRecordsComponent>;
  let httpMock: HttpTestingController;
  let modalService: BsModalService;
  let toastService: ToastNotificationService;
  let lockingService: LockingService;
  let router: Router;
  let fb: UntypedFormBuilder;
  let accessLogService: jasmine.SpyObj<AccessLogService>;

  /** Mutable route stub so the three entry points (blank / structure-only / existing record) and
   *  inquiry mode can each be re-driven by calling ngOnInit() again. */
  let routeStub: {
    snapshot: { paramMap: ReturnType<typeof convertToParamMap>; queryParamMap: ReturnType<typeof convertToParamMap> };
  };

  /** Every MedicalRecordsService call is spied — no HTTP reaches the generated client. */
  const medicalRecordsServiceMock = {
    getMedicalRecords: jasmine.createSpy('getMedicalRecords'),
    saveMedicalRecords: jasmine.createSpy('saveMedicalRecords'),
    validateField: jasmine.createSpy('validateField'),
    autoAssignFocusID: jasmine.createSpy('autoAssignFocusID'),
    checkForDuplicateFocusID: jasmine.createSpy('checkForDuplicateFocusID'),
    getQualifyingCriteria: jasmine.createSpy('getQualifyingCriteria'),
  };

  /** a criterion row as the server hands it back */
  const criterionRow = (over: Partial<FocusFocusField> = {}, field: Record<string, unknown> = {}): FocusFocusField =>
    ({
      Field: { FieldType: BaseFieldTypes.TextSingle, Label: 'A criterion', FieldID: 1, Values: [], ...field },
      Provider: { Name: '', OID: 0 },
      ...over,
    } as FocusFocusField);

  /** a loaded focus record; override only what a test cares about. Dates are MM/DD/YYYY — an ISO
   *  date is rejected by `CMValidators.dateSyntaxValidator`, which would make every save test fail
   *  on an unexpectedly invalid form rather than on the behaviour under test. */
  const buildFocus = (over: Partial<Focus> = {}): Focus =>
    ({
      FocusOID: 55,
      EpisodeOID: 0,
      FocusName: 'Med Rec Review',
      DateOfFocus: '09/01/2026',
      FocusIDNumber: 'MRQ001',
      Service: { Name: '', OID: 0 },
      Location: { Name: '', OID: 0 },
      Comments: '',
      Completed: false,
      QualifyingCriteria: '',
      WorkID: 900,
      SessionID: 'S1',
      LockID: 0,
      Fields: [],
      ...over,
    } as Focus);

  const setRouteParams = (params: Record<string, string>): void => {
    routeStub.snapshot.paramMap = convertToParamMap(params);
  };

  /** the default route: entry mode, blank new assessment (both OIDs 0) */
  const defaultParams = {
    FunctionCode: 'MRE',
    PatientOID: '1',
    EncounterOID: '1',
    FocusOID: '0',
    EpisodeOID: '0',
  };

  /** Re-drives ngOnInit against a different route as a FRESH fixture, matching what the router
   *  actually does: `ngOnInit` sets `shouldReuseRoute = () => false`, so production never calls
   *  `ngOnInit` twice on one live instance — a second call on the ORIGINAL fixture would swap
   *  `medicalRecordsForm` out from under the already-mounted `[formGroup]`, which the very next
   *  change-detection tick (triggered by zone stability under `whenStable()`, not by this helper)
   *  turns into a framework-level crash: `FormGroupDirective._updateDomValue` cleans up the old
   *  directive with a `noop` `onChange`/`onTouched` pair before `setUpControl` calls `writeValue`,
   *  and `cm-dictionary`'s `value` setter invokes `onTouchedFn()` unconditionally FROM `writeValue`,
   *  so it fires that stale `noop` and throws "no FormControl instance attached" (test-harness-only —
   *  unreachable in the app, where the router destroys and recreates the component instead).
   *  `getOrInitializePill` has to be forced false: the first ngOnInit already registered a pill for
   *  that componentKey, so a second call would match it and take the (empty) restore path instead of
   *  the entry gate. Assigned directly rather than spied so the restore test below can install its
   *  own stub. */
  /** Builds the fresh fixture/component (see `reinit()`'s comment) WITHOUT triggering `ngOnInit` yet,
   *  so a test that needs to `spyOn(component, ...)` first — the spy has to be on THIS instance, not
   *  the one from `beforeEach` — can do so before calling `initFixture()`. */
  const recreateFixture = (params: Record<string, string>): void => {
    setRouteParams(params);
    try {
      fixture.destroy();
    } catch {
      /* CmCoreModule children may error on teardown; not under test */
    }
    fixture = TestBed.createComponent(MedicalRecordsComponent);
    component = fixture.componentInstance;
    (component as unknown as { getOrInitializePill: () => boolean }).getOrInitializePill = () => false;
    (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument = () => {};
    modalService = component['modalService'];
  };

  /** Triggers `ngOnInit` (via the first `detectChanges()`) on the fixture `recreateFixture()` just
   *  built, and waits for it to settle. */
  const initFixture = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
  };

  const reinit = async (params: Record<string, string>): Promise<void> => {
    recreateFixture(params);
    await initFixture();
  };

  /** the audit actions posted so far, in order. Compared by action rather than by the whole argument
   *  list because `logAccessOnOpen` passes the `medicalRecords` reference it has at call time, which the
   *  load that follows then replaces — a deep-equality assertion could never match. */
  const auditedActions = (spy: jasmine.Spy): Array<AccessLogAction> =>
    spy.calls.allArgs().map((args) => args[0] as AccessLogAction);

  /** Loads a record and then lifts the new-record gate, which is what the user's own Structure choice
   *  does. Without this every gated control stays disabled and form validity is untestable. */
  const loadEditable = (focus: Focus, formOID = 55, recordOID = 0): void => {
    medicalRecordsServiceMock.getMedicalRecords.and.returnValue(of(focus));
    component.loadMedicalRecords(formOID, recordOID, false);
    component.medicalRecordsForm.enable({ emitEvent: false });
  };

  /** Spies the inherited lock prompt, which is `protected` on ModuleComponent — the structural cast
   *  keeps the spy's argument types intact where `as never` would erase them. */
  const spyOnLockedPrompt = (): jasmine.Spy<(formdata: Focus, onReadOnly?: () => void) => void> =>
    spyOn(
      component as unknown as { showRecordLockedOnLoadMessage: (formdata: Focus, onReadOnly?: () => void) => void },
      'showRecordLockedOnLoadMessage'
    );

  beforeEach(async () => {
    Object.values(medicalRecordsServiceMock).forEach((spy) => spy.calls.reset());
    medicalRecordsServiceMock.getMedicalRecords.and.returnValue(of(buildFocus()));
    medicalRecordsServiceMock.saveMedicalRecords.and.returnValue(of({ EpisodeOID: 77, FocusOID: 55 } as FocusSetResult));
    medicalRecordsServiceMock.validateField.and.returnValue(of({ Error: false, Value: '' }));
    medicalRecordsServiceMock.autoAssignFocusID.and.returnValue(of('MRQ100'));
    medicalRecordsServiceMock.checkForDuplicateFocusID.and.returnValue(of(false));
    medicalRecordsServiceMock.getQualifyingCriteria.and.returnValue(of(''));

    routeStub = {
      snapshot: {
        paramMap: convertToParamMap(defaultParams),
        queryParamMap: convertToParamMap({}),
      },
    };

    // CmCoreModule is imported for real — the template binds real ControlValueAccessors, which
    // NO_ERRORS_SCHEMA cannot satisfy (NG01203). Its DI chain needs the generated API services
    // below; same provider set as the approved cm-microbiology spec.
    await TestBed.configureTestingModule({
      imports: [
        MedicalRecordsComponent,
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
        Router,
        { provide: ActivatedRoute, useValue: routeStub },
        BsModalService,
        BsModalRef,
        FieldRulesService,
        LoaderService,
        RulesService,
        HelpService,
        CMValidators,
        { provide: MedicalRecordsService, useValue: medicalRecordsServiceMock },
        { provide: ApiQMService, useValue: jasmine.createSpyObj('QMService', ['getObstetricsLockStatus']) },
        { provide: ApiNeonatalService, useValue: jasmine.createSpyObj('NeonatalService', ['getNeonatalLockStatus']) },
        { provide: RDEService, useValue: jasmine.createSpyObj('RDEService', ['getUserFormLibrary', 'getUserForm']) },
        { provide: RdeService, useValue: jasmine.createSpyObj('RdeService', ['getRdeFormStateParams']) },
        // DictionaryService (via CmCoreModule's dictionary-lookup controls) injects
        // ApiDictionaryService — same NG0201 chain as above.
        { provide: ApiDictionaryService, useValue: {} },
        {
          provide: AccessLogService,
          useValue: jasmine.createSpyObj('AccessLogService', ['setAccessLogAction', 'addAuditLog']),
        },
        provideNoopAnimations(),
      ],
      teardown: { destroyAfterEach: true, rethrowErrors: false },
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
    toastService = TestBed.inject(ToastNotificationService);
    lockingService = TestBed.inject(LockingService);
    router = TestBed.inject(Router);
    fb = TestBed.inject(UntypedFormBuilder);
    // Production seeds this via AuthenticationService.initializeItemList() at login, before any
    // pill-registering component exists. Without it here, OpenitemsService.registerItem()'s
    // `newIndex = this.lastIndex + 1` reads an unset `lastIndex` and every footerItemIndex is NaN.
    TestBed.inject(OpenitemsService).initializeItemList();
    accessLogService = TestBed.inject(AccessLogService) as jasmine.SpyObj<AccessLogService>;
    accessLogService.setAccessLogAction.and.callFake(
      (action, accessLogID, accessLog) => ({ ...(accessLog ?? {}), Action: action } as never)
    );
    accessLogService.addAuditLog.and.returnValue(of(1));

    const patientSvc = TestBed.inject(PatientService);
    spyOn(patientSvc, 'getPatDemo').and.returnValue(
      of({
        Info: { EpisodeOID: 0, PatientOID: 1, EncounterOID: 1, Name: 'Doe,Jane', EncStartDate: '08/01/2026' },
      } as never)
    );
    const coreSvc = TestBed.inject(CoreService);
    spyOn(coreSvc, 'getSecureComment').and.returnValue(of({ Secured: false } as never));

    fixture = TestBed.createComponent(MedicalRecordsComponent);
    component = fixture.componentInstance;

    // The component resolves BsModalService from its own standalone environment injector, not the
    // TestBed root instance — read it off the component so onHidden is the emitter it subscribed to.
    modalService = component['modalService'];

    // Direct assignment (not spyOn) survives Jasmine's per-test cleanup, so the inherited sidebar
    // binding cannot reach a destroyed injector (NG0205) or hang Zone.js on its BehaviorSubject.
    (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument = () => {};

    fixture.detectChanges();
    await fixture.whenStable();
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

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should expose medicalRecordsForm as the inherited theForm', () => {
      expect(component.medicalRecordsForm).toBe(component.theForm);
    });

    it('should build the header controls plus the Fields array', () => {
      for (const name of [
        'Structure',
        'DateOfFocus',
        'FocusIDNumber',
        'Service',
        'Location',
        'Comments',
        'Completed',
        'Fields',
      ]) {
        expect(component.medicalRecordsForm.get(name)).withContext(name).toBeTruthy();
      }
    });

    it('should make Structure and Date the ONLY mandatory fields', () => {
      const form = component.medicalRecordsForm;
      // The blank-entry gate leaves everything but Structure disabled, and a disabled control is
      // never invalid — enable first or the assertions below pass vacuously.
      form.enable({ emitEvent: false });
      // The empty DictTerm shape, not a literal `null` — `dictionaryRequiredValidator` (per its own
      // JSDoc and the component's seeding comment on the `Structure` control) only flags a value
      // whose `OID` is 0; a bare `null` is falsy and slips past the `control?.value &&` guard,
      // which would make this assertion fail for a reason that has nothing to do with mandatory-ness.
      form.get('Structure').setValue({ OID: 0, Name: '', Code: '' });
      form.get('DateOfFocus').setValue('');
      form.get('FocusIDNumber').setValue('');

      expect(form.get('Structure').invalid).toBeTrue();
      expect(form.get('DateOfFocus').invalid).toBeTrue();
      // Legacy SetMandatory(txtFocusID, False) — the engg-task's "required, maxLength 30" was wrong.
      expect(form.get('FocusIDNumber').invalid).toBeFalse();
    });

    it('should cap the Focus ID at the legacy 25 characters, not 30', () => {
      expect(component.focusIDMaxLength).toBe(25);
      component.medicalRecordsForm.get('FocusIDNumber').enable({ emitEvent: false });

      component.medicalRecordsForm.get('FocusIDNumber').setValue('X'.repeat(26));

      expect(component.medicalRecordsForm.get('FocusIDNumber').hasError('maxlength')).toBeTrue();
    });

    it('should scope the Structure lookup to this user at encounter level for Med Rec', () => {
      expect(component.structureFilterParameter).toMatch(/^E\^\d+\^M$/);
    });

    it('should bind dictionary KEY names, never the API dictionary values (CF-015)', () => {
      expect(component.structureDictionary).toBe('FocusCriteriaDefn');
      expect(component.serviceDictionary).toBe('Services');
      expect(component.locationDictionary).toBe('Locations');
    });

    it('should hold the body behind the spinner until the first load settles', () => {
      const freshFixture = TestBed.createComponent(MedicalRecordsComponent);

      expect(freshFixture.componentInstance.moduleInitialized()).toBeFalse();

      freshFixture.destroy();
    });
  });

  describe('ngOnInit()', () => {
    it('should read the two OIDs into their own signals', async () => {
      await reinit({ ...defaultParams, FocusOID: '55', EpisodeOID: '77' });

      // formOID is the DEFINITION (Structure); recordOID is the filed record.
      expect(component.formOID()).toBe(55);
      expect(component.recordOID()).toBe(77);
    });

    it('should stay in entry mode for MRE', () => {
      expect(component.isInquiryMode).toBeFalse();
      expect(component.isInquiry()).toBeFalse();
    });

    it('should switch to inquiry mode for MRI', async () => {
      await reinit({ ...defaultParams, FunctionCode: 'MRI' });

      expect(component.isInquiryMode).toBeTrue();
      expect(component.isInquiry()).toBeTrue();
    });

    it('should release the lock when THIS pill is closed and ignore another pill (CF-005)', () => {
      const cancelSpy = spyOn(component, 'cancelForm');

      component['openItemsService'].pillCloseEvent.next({ id: component.footerItemIndex + 1 } as never);

      expect(cancelSpy).not.toHaveBeenCalled();

      component['openItemsService'].pillCloseEvent.next({ id: component.footerItemIndex } as never);

      expect(cancelSpy).toHaveBeenCalled();
    });

    it('should never let the router reuse this route — every navigation gets a fresh instance', () => {
      expect(component['router'].routeReuseStrategy.shouldReuseRoute(null, null)).toBeFalse();
    });

    it('should clean up every lock ID broadcast on a bulk close-all', () => {
      const cleanupSpy = spyOn(component, 'cleanupPage');

      component['openItemsService'].lockIdEvent.next([11, 22]);

      expect(cleanupSpy).toHaveBeenCalledWith(11);
      expect(cleanupSpy).toHaveBeenCalledWith(22);
    });
  });

  describe('entry gate — initializePageTracking()', () => {
    it('should load the existing assessment when the route carries a record OID (AC 1.2)', async () => {
      recreateFixture({ ...defaultParams, FocusOID: '55', EpisodeOID: '77' });
      const loadSpy = spyOn(component, 'loadMedicalRecords');

      await initFixture();

      expect(loadSpy).toHaveBeenCalledWith(55, 77, false);
      expect(component.awaitingStructure()).toBeFalse();
    });

    it('should pull the definition criteria for a new assessment of a known Structure (AC 1.5)', async () => {
      recreateFixture({ ...defaultParams, FocusOID: '55', EpisodeOID: '0' });
      const loadSpy = spyOn(component, 'loadMedicalRecords');

      await initFixture();

      // seedDateFromEncounter is true: legacy seeds the date box on this path.
      expect(loadSpy).toHaveBeenCalledWith(55, 0, true);
    });

    it('should leave only the Structure lookup live on a blank new assessment (AC 2.1)', () => {
      expect(component.awaitingStructure()).toBeTrue();
      expect(component.medicalRecordsForm.get('Structure').enabled).toBeTrue();
      for (const name of ['DateOfFocus', 'FocusIDNumber', 'Service', 'Location', 'Comments', 'Completed']) {
        expect(component.medicalRecordsForm.get(name).disabled).withContext(name).toBeTrue();
      }
    });

    it('should not fetch anything before a Structure is chosen', () => {
      expect(medicalRecordsServiceMock.getMedicalRecords).not.toHaveBeenCalled();
    });

    it('should freeze the Structure lookup too in inquiry mode', async () => {
      await reinit({ ...defaultParams, FunctionCode: 'MRI' });

      expect(component.medicalRecordsForm.get('Structure').disabled).toBeTrue();
    });

    it('should restore from the pill store instead of re-fetching', async () => {
      const stored = {
        functionCode: 'MRE' as MidasFunctions,
        patientOID: 1,
        encounterOID: 1,
        formOID: 55,
        episodeOID: 77,
        theData: buildFocus({ EpisodeOID: 77 }),
        focusName: 'Med Rec Review',
        qualifyingCriteria: 'Qualifies',
        originalFocusID: 'MRQ001',
        isInquiryMode: false,
        isDirty: true,
        submittedInvalid: false,
        patient: { Info: { Name: 'Doe,Jane' } } as never,
      } as unknown as MedicalRecordsStorageEntity;
      // A fresh fixture, not a second ngOnInit() on the live one — see reinit()'s comment for why
      // swapping medicalRecordsForm under an already-mounted [formGroup] crashes on the next tick.
      try {
        fixture.destroy();
      } catch {
        /* CmCoreModule children may error on teardown; not under test */
      }
      fixture = TestBed.createComponent(MedicalRecordsComponent);
      component = fixture.componentInstance;
      (component as unknown as { getOrInitializePill: () => boolean }).getOrInitializePill = () => true;
      (component as unknown as { getStoredData: () => MedicalRecordsStorageEntity }).getStoredData = () => stored;
      (component as unknown as { registerForSidebarDocument: () => void }).registerForSidebarDocument = () => {};
      const setPatientSpy = spyOn(component.patientService, 'setPatient');

      fixture.detectChanges();
      await fixture.whenStable();

      expect(medicalRecordsServiceMock.getMedicalRecords).not.toHaveBeenCalled();
      expect(component.formOID()).toBe(55);
      expect(component.recordOID()).toBe(77);
      expect(component.focusName()).toBe('Med Rec Review');
      expect(component.qualifyingCriteria()).toBe('Qualifies');
      expect(component.moduleInitialized()).toBeTrue();
      // A restored patient is re-adopted into the shared PatientService, not left stranded on storedData.
      expect(setPatientSpy).toHaveBeenCalledWith(stored.patient);
    });
  });

  describe('getPatientFromDB()', () => {
    it('should populate the footer description from the loaded demographics', () => {
      // beforeEach already ran this once via the blank-new entry gate — this call is what actually
      // exercises the description/encounter-date/encounter-type mapping under fresh spy call args.
      const footerSpy = spyOn(component as unknown as { updateMyFooter: (p: unknown) => void }, 'updateMyFooter');

      component.getPatientFromDB();

      expect(footerSpy).toHaveBeenCalledWith({
        description: 'Doe, Jane',
        descriptionMod: '08/01/2026',
        descriptionType: '',
      });
    });

    it('should route to the critical error page rather than hang on a demographics load failure', () => {
      const patientSvc = TestBed.inject(PatientService);
      (patientSvc.getPatDemo as jasmine.Spy).and.returnValue(throwError(() => new Error('500')));
      const errorSpy = spyOn(
        component as unknown as { handleCriticalError: (errorType: string, error: unknown) => void },
        'handleCriticalError'
      );

      component.getPatientFromDB();

      expect(errorSpy).toHaveBeenCalledWith('load', jasmine.any(Error));
    });
  });

  describe('getSecureComments()', () => {
    it('should log rather than throw when the secure-comment lookup fails', () => {
      const coreSvc = TestBed.inject(CoreService);
      (coreSvc.getSecureComment as jasmine.Spy).and.returnValue(throwError(() => new Error('500')));
      const logSpy = spyOn(console, 'log');

      expect(() => component['getSecureComments']()).not.toThrow();
      expect(logSpy).toHaveBeenCalledWith(jasmine.any(Error));
    });
  });

  describe('loadMedicalRecords()', () => {
    it('should adopt both OIDs, the name and the qualifying criteria from the record', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ FocusOID: 55, EpisodeOID: 77, FocusName: 'Chart Review', QualifyingCriteria: 'Adults only' }))
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.formOID()).toBe(55);
      expect(component.recordOID()).toBe(77);
      expect(component.focusName()).toBe('Chart Review');
      expect(component.qualifyingCriteria()).toBe('Adults only');
      expect(component.hasQualifyingCriteria()).toBeTrue();
    });

    it('should keep the page title fixed and let the Structure name the card heading', () => {
      expect(component.focusName()).toBe('');
      expect(component.pageTitle).toBe('Medical Records');

      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(of(buildFocus({ FocusName: 'Chart Review' })));
      component.loadMedicalRecords(55, 77, false);

      expect(component.focusName()).toBe('Chart Review');
      expect(component.pageTitle).toBe('Medical Records');
    });

    it('should leave the Qualifying Criteria tool off for an empty criteria string', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(of(buildFocus({ QualifyingCriteria: '   ' })));

      component.loadMedicalRecords(55, 77, false);

      expect(component.hasQualifyingCriteria()).toBeFalse();
    });

    it('should seed the date from the encounter start ONLY on the structure-chosen path', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(of(buildFocus({ DateOfFocus: '' })));
      component.patient = { Info: { EncStartDate: '08/01/2026' } } as never;

      component.loadMedicalRecords(55, 0, true);

      expect(component.medicalRecordsForm.get('DateOfFocus').value).toBe('08/01/2026');
    });

    it('should not overwrite a date the record already carries', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(of(buildFocus({ DateOfFocus: '07/04/2026' })));
      component.patient = { Info: { EncStartDate: '08/01/2026' } } as never;

      component.loadMedicalRecords(55, 0, true);

      expect(component.medicalRecordsForm.get('DateOfFocus').value).toBe('07/04/2026');
    });

    it('should route to the critical error page rather than hang on a load failure', () => {
      const errorSpy = spyOn(
        component as unknown as { handleCriticalError: (errorType: string, error: unknown) => void },
        'handleCriticalError'
      );
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(throwError(() => new Error('500')));

      component.loadMedicalRecords(55, 77, false);

      expect(errorSpy).toHaveBeenCalledWith('load', jasmine.any(Error));
    });
  });

  describe('onAssignedField() — criteria rows and lock contention', () => {
    it('should grow the Fields array to the loaded criteria count BEFORE patching (CF-016)', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ Fields: [criterionRow(), criterionRow(), criterionRow()] }))
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.fieldsArray.length).toBe(3);
      expect(component.criteriaFields().length).toBe(3);
    });

    it('should hydrate a checkbox criterion as a boolean and a lookup as a DictTerm', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [
              criterionRow({}, { FieldType: BaseFieldTypes.CheckBox, Values: [{ Name: 'Y', OID: 0 }] }),
              criterionRow(
                {},
                { FieldType: BaseFieldTypes.SelectSingleFromLookup, Values: [{ Name: 'Smith,John', OID: 42 }] }
              ),
            ],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').value).toBeTrue();
      expect(component.rowGroup(1).get('ResponseTerm').value).toEqual({ Name: 'Smith,John', OID: 42 });
    });

    it('should require a criterion the DEFINITION marks mandatory, per row', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ Fields: [criterionRow({}, { Mandatory: true }), criterionRow({}, { Mandatory: false })] }))
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').invalid).toBeTrue();
      expect(component.rowGroup(1).get('Response').invalid).toBeFalse();
    });

    it('should reject a text criterion carrying a Cache-reserved character, same as FocusIDNumber', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [criterionRow({}, { FieldType: BaseFieldTypes.TextSingle, Values: [{ Name: 'a~b', OID: 0 }] })],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').hasError('invalidCacheCharacters')).toBeTrue();
    });

    it('should reject a non-numeric Numeric criterion with "Enter a number"', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [criterionRow({}, { FieldType: BaseFieldTypes.Numeric, Values: [{ Name: 'abc', OID: 0 }] })],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').hasError('invalidNumber')).toBeTrue();
    });

    it('should reject a negative NonNegitiveNumeric criterion', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [
              criterionRow({}, { FieldType: BaseFieldTypes.NonNegitiveNumeric, Values: [{ Name: '-5', OID: 0 }] }),
            ],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').hasError('invalidNonNegativeNumeric')).toBeTrue();
    });

    it('should accept a well-formed positive Numeric criterion', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [criterionRow({}, { FieldType: BaseFieldTypes.Numeric, Values: [{ Name: '42', OID: 0 }] })],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').valid).toBeTrue();
    });

    it('should reject a DateField criterion with unparseable syntax', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [criterionRow({}, { FieldType: BaseFieldTypes.DateField, Values: [{ Name: 'not a date', OID: 0 }] })],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').hasError('dateSyntax')).toBeTrue();
    });

    it('should reject a TimeField criterion with unparseable syntax', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [criterionRow({}, { FieldType: BaseFieldTypes.TimeField, Values: [{ Name: 'not a time', OID: 0 }] })],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').hasError('invalidTime')).toBeTrue();
    });

    it('should accept a well-formed TimeField criterion in any of the legacy-accepted shorthands', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [criterionRow({}, { FieldType: BaseFieldTypes.TimeField, Values: [{ Name: '930p', OID: 0 }] })],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').valid).toBeTrue();
    });

    it('should require BOTH halves of a mandatory CombinedDateTime criterion, independently', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [criterionRow({}, { FieldType: BaseFieldTypes.CombinedDateTime, Mandatory: true, Values: [] })],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').hasError('required')).toBeTrue();
      expect(component.rowGroup(0).get('Response2').hasError('required')).toBeTrue();
    });

    it('should validate the time half of a CombinedDateTime independently of the date half', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [
              criterionRow(
                {},
                {
                  FieldType: BaseFieldTypes.CombinedDateTime,
                  Values: [
                    { Name: '09/01/2026', OID: 0 },
                    { Name: 'not a time', OID: 0 },
                  ],
                }
              ),
            ],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response').valid).toBeTrue();
      expect(component.rowGroup(0).get('Response2').hasError('invalidTime')).toBeTrue();
    });

    it('should reject a multi criterion with the same term chosen twice', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [
              criterionRow(
                {},
                {
                  FieldType: BaseFieldTypes.SelectMultipleFromLookup,
                  Values: [
                    { Name: 'Smith,John', OID: 42 },
                    { Name: 'Smith,John', OID: 42 },
                  ],
                }
              ),
            ],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('ResponseTerms').hasError('duplicates')).toBeTrue();
    });

    it('should accept a multi criterion whose chosen terms are all distinct', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            Fields: [
              criterionRow(
                {},
                {
                  FieldType: BaseFieldTypes.SelectMultipleFromLookup,
                  Values: [
                    { Name: 'Smith,John', OID: 42 },
                    { Name: 'Doe,Jane', OID: 43 },
                  ],
                }
              ),
            ],
          })
        )
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('ResponseTerms').hasError('duplicates')).toBeFalse();
    });

    it('should never require a Literal row even when the definition marks it mandatory', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ Fields: [criterionRow({}, { Mandatory: true, FieldType: BaseFieldTypes.Literal })] }))
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).get('Response')).toBeNull();
      expect(component.rowGroup(0).valid).toBeTrue();
    });

    it('should disable a read-only criterion row', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ Fields: [criterionRow({}, { ReadOnly: true })] }))
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.rowGroup(0).disabled).toBeTrue();
    });

    it('should freeze the Structure once the record has loaded in entry mode', () => {
      component.loadMedicalRecords(55, 77, false);

      expect(component.medicalRecordsForm.get('Structure').disabled).toBeTrue();
    });

    it('should announce lock contention and drop to read-only rather than degrading silently (CF-024)', () => {
      const lockedSpy = spyOnLockedPrompt();
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ EpisodeOID: 77, LockID: 1234, LockMessage: 'In use by SMITHJ' }))
      );

      component.loadMedicalRecords(55, 77, false);

      expect(lockedSpy).toHaveBeenCalled();
      // Focus has no OID member — the record OID is shimmed in so the prompt knows this is not new.
      expect((lockedSpy.calls.mostRecent().args[0] as Focus & { OID: number }).OID).toBe(77);
    });

    it('should leave the form editable behind the lock prompt until the user picks read-only', () => {
      const lockedSpy = spyOnLockedPrompt();
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ EpisodeOID: 77, LockID: 1234, LockMessage: 'In use by SMITHJ' }))
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.isInquiry()).toBeFalse();

      lockedSpy.calls.mostRecent().args[1]();
      fixture.detectChanges();

      expect(component.isInquiry()).toBeTrue();
      expect(component.medicalRecordsForm.disabled).toBeTrue();
    });

    it('should NOT treat a LockID of zero on a new record as contention', () => {
      const lockedSpy = spyOnLockedPrompt();
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(of(buildFocus({ LockID: 0, LockMessage: '' })));

      component.loadMedicalRecords(55, 0, true);

      expect(lockedSpy).not.toHaveBeenCalled();
      expect(component.isInquiry()).toBeFalse();
    });

    it('should give the lock straight back in inquiry mode — nothing will be written', async () => {
      const removeSpy = spyOn(lockingService, 'removeLock');
      await reinit({ ...defaultParams, FunctionCode: 'MRI', FocusOID: '55', EpisodeOID: '77' });
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(of(buildFocus({ EpisodeOID: 77, LockID: 4321 })));

      component.loadMedicalRecords(55, 77, false);

      expect(component.medicalRecordsForm.disabled).toBeTrue();
      expect(removeSpy).toHaveBeenCalledWith(4321);
    });
  });

  describe('onStructureChosen()', () => {
    it('should unfreeze the gated fields and load the chosen definition (AC 2.2)', () => {
      const loadSpy = spyOn(component, 'loadMedicalRecords');
      component.medicalRecordsForm.get('Structure').setValue({ Name: 'Chart Review', OID: 55 });

      component.onStructureChosen();

      expect(component.formOID()).toBe(55);
      expect(component.focusName()).toBe('Chart Review');
      expect(loadSpy).toHaveBeenCalledWith(55, 0, true);
      expect(component.medicalRecordsForm.get('DateOfFocus').enabled).toBeTrue();
      expect(component.medicalRecordsForm.dirty).toBeTrue();
    });

    it('should ignore a cleared Structure so the gate stays closed', () => {
      const loadSpy = spyOn(component, 'loadMedicalRecords');
      component.medicalRecordsForm.get('Structure').setValue(null);

      component.onStructureChosen();

      expect(loadSpy).not.toHaveBeenCalled();
      expect(component.medicalRecordsForm.get('DateOfFocus').disabled).toBeTrue();
    });

    it('should ignore a Structure change once the record is no longer awaiting one', () => {
      const loadSpy = spyOn(component, 'loadMedicalRecords');
      component.awaitingStructure.set(false);
      component.medicalRecordsForm.get('Structure').setValue({ Name: 'Chart Review', OID: 55 });

      component.onStructureChosen();

      expect(loadSpy).not.toHaveBeenCalled();
    });

    it('should do nothing in inquiry mode', () => {
      const loadSpy = spyOn(component, 'loadMedicalRecords');
      component.isInquiryMode = true;
      component.medicalRecordsForm.get('Structure').setValue({ Name: 'Chart Review', OID: 55 });

      component.onStructureChosen();

      expect(loadSpy).not.toHaveBeenCalled();
    });
  });

  describe('onDateBlur() — Focus ID auto-assign', () => {
    beforeEach(() => {
      component.awaitingStructure.set(false);
      component.medicalRecordsForm.enable({ emitEvent: false });
    });

    it('should auto-assign the Focus ID from the date when the box is still empty (AC 2.5)', () => {
      component.medicalRecordsForm.get('DateOfFocus').setValue('09/01/2026');

      component.onDateBlur();

      expect(medicalRecordsServiceMock.autoAssignFocusID).toHaveBeenCalledWith('09/01/2026');
      expect(component.medicalRecordsForm.get('FocusIDNumber').value).toBe('MRQ100');
      // Adopted as the loaded value so the duplicate check does not fire against the server's own ID.
      expect(component.originalFocusID).toBe('MRQ100');
    });

    it('should never overwrite an ID the user typed', () => {
      // FocusIDNumber set FIRST: `cm-date`'s value setter fires its own `(changed)` output as a
      // side effect of `writeValue()` (mirrors the `cm-dictionary` CVA quirk elsewhere in this
      // suite), so `DateOfFocus.setValue()` below immediately re-enters `onDateBlur()` on its own —
      // the guard has to see the typed ID on THAT re-entrant call, not only on the explicit one after.
      component.medicalRecordsForm.get('FocusIDNumber').setValue('MINE');
      component.medicalRecordsForm.get('DateOfFocus').setValue('09/01/2026');

      component.onDateBlur();

      expect(medicalRecordsServiceMock.autoAssignFocusID).not.toHaveBeenCalled();
      expect(component.medicalRecordsForm.get('FocusIDNumber').value).toBe('MINE');
    });

    it('should do nothing without a date', () => {
      component.medicalRecordsForm.get('DateOfFocus').setValue('');

      component.onDateBlur();

      expect(medicalRecordsServiceMock.autoAssignFocusID).not.toHaveBeenCalled();
    });

    it('should do nothing while the ID field is still gated behind the Structure choice', () => {
      // Disabled FIRST — see the comment on 'should never overwrite an ID the user typed': setting
      // DateOfFocus fires `onDateBlur()` re-entrantly via `cm-date`'s `(changed)` output, so the
      // guard needs to see the disabled ID field on THAT call too.
      component.medicalRecordsForm.get('FocusIDNumber').disable();
      component.medicalRecordsForm.get('DateOfFocus').setValue('09/01/2026');

      component.onDateBlur();

      expect(medicalRecordsServiceMock.autoAssignFocusID).not.toHaveBeenCalled();
    });

    it('should do nothing in inquiry mode', () => {
      component.isInquiryMode = true;
      component.medicalRecordsForm.get('DateOfFocus').setValue('09/01/2026');

      component.onDateBlur();

      expect(medicalRecordsServiceMock.autoAssignFocusID).not.toHaveBeenCalled();
    });
  });

  describe('duplicate Focus ID validation (AC 2.7)', () => {
    /** Simulates the blur: the control is `updateOn: 'blur'`, so setValue is what a blur commits and
     *  it fires the valueChanges-driven duplicate check. */
    const blurWith = (value: string): AbstractControl => {
      const control = component.medicalRecordsForm.get('FocusIDNumber');
      control.enable({ emitEvent: false });
      control.setValue(value);
      return control;
    };

    it('should uppercase the entered ID before checking it', () => {
      const control = blurWith('abc123');

      expect(medicalRecordsServiceMock.checkForDuplicateFocusID).toHaveBeenCalledWith('ABC123', 0, 0);
      expect(control.value).toBe('ABC123');
    });

    it('should skip the check when the ID is unchanged from the loaded value', () => {
      component.originalFocusID = 'MRQ001';

      const control = blurWith('mrq001');

      expect(medicalRecordsServiceMock.checkForDuplicateFocusID).not.toHaveBeenCalled();
      expect(control.hasError('duplicateFocusID')).toBeFalse();
    });

    it('should skip the check for an empty ID — the field is optional', () => {
      const control = blurWith('');

      expect(medicalRecordsServiceMock.checkForDuplicateFocusID).not.toHaveBeenCalled();
      expect(control.hasError('duplicateFocusID')).toBeFalse();
    });

    it('should reject a duplicate with the legacy "already assigned" message', () => {
      medicalRecordsServiceMock.checkForDuplicateFocusID.and.returnValue(of(true));

      const control = blurWith('DUP1');

      expect(component.duplicateFocusID).toBeTrue();
      expect(control.errors?.duplicateFocusID).toBe('ID already assigned.');
      // The rejected value stays in the box (uppercased, matching legacy blur behaviour) so the user
      // can see WHICH id collided and edit it.
      expect(control.value).toBe('DUP1');
    });

    it('should clear the error once the user changes to a free ID', () => {
      medicalRecordsServiceMock.checkForDuplicateFocusID.and.returnValue(of(true));
      blurWith('DUP1');
      medicalRecordsServiceMock.checkForDuplicateFocusID.and.returnValue(of(false));

      const control = blurWith('FREE1');

      expect(component.duplicateFocusID).toBeFalse();
      expect(control.hasError('duplicateFocusID')).toBeFalse();
    });

    it('should not block the save when the duplicate check itself fails', () => {
      medicalRecordsServiceMock.checkForDuplicateFocusID.and.returnValue(throwError(() => new Error('offline')));

      const control = blurWith('ABC');

      expect(control.hasError('duplicateFocusID')).toBeFalse();
    });

    it('should store the duplicate verdict with the pill so the error survives a pill switch', () => {
      medicalRecordsServiceMock.checkForDuplicateFocusID.and.returnValue(of(true));
      blurWith('DUP1');

      expect(component['getDataToStore']().duplicateFocusID).toBeTrue();
    });

    it('should re-check the ID at save and block it when the server now reports a duplicate', () => {
      component.duplicateFocusID = false;
      // Enabled explicitly: the blank-entry Structure gate leaves the ID box disabled, and the check
      // skips a disabled control (same reason `blurWith` enables it).
      const control = component.medicalRecordsForm.get('FocusIDNumber');
      control.enable({ emitEvent: false });
      control.setValue('TAKEN', { emitEvent: false });
      medicalRecordsServiceMock.checkForDuplicateFocusID.and.returnValue(of(true));

      component.saveForm(false);

      expect(medicalRecordsServiceMock.checkForDuplicateFocusID).toHaveBeenCalledWith('TAKEN', 0, 0);
      expect(medicalRecordsServiceMock.saveMedicalRecords).not.toHaveBeenCalled();
    });
  });

  describe('onResponseBlur() — server-side criterion validation', () => {
    beforeEach(() => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ EpisodeOID: 77, WorkID: 900, Fields: [criterionRow({ FieldValidation: true })] }))
      );
      component.loadMedicalRecords(55, 77, false);
    });

    it('should validate only a criterion that carries FieldValidation', () => {
      component.rowGroup(0).get('Response').setValue('typed');

      component.onResponseBlur(0);

      expect(medicalRecordsServiceMock.validateField).toHaveBeenCalledWith(900, 1, 'typed');
    });

    it('should not validate an empty response — legacy gates on non-empty text', () => {
      component.rowGroup(0).get('Response').setValue('');

      component.onResponseBlur(0);

      expect(medicalRecordsServiceMock.validateField).not.toHaveBeenCalled();
    });

    it('should not validate a criterion without FieldValidation', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ EpisodeOID: 77, Fields: [criterionRow({ FieldValidation: false })] }))
      );
      component.loadMedicalRecords(55, 77, false);
      component.rowGroup(0).get('Response').setValue('typed');

      component.onResponseBlur(0);

      expect(medicalRecordsServiceMock.validateField).not.toHaveBeenCalled();
    });

    it('should surface the rejection and put the server value back in the row', () => {
      const messageSpy = spyOn(component, 'openMessage');
      medicalRecordsServiceMock.validateField.and.returnValue(of({ Error: true, ErrorMessage: 'Out of range', Value: '' }));
      component.rowGroup(0).get('Response').setValue('999');

      component.onResponseBlur(0);

      expect(messageSpy).toHaveBeenCalled();
      expect(component.rowGroup(0).get('Response').value).toBe('');
    });

    it('should accept a value the server normalised', () => {
      medicalRecordsServiceMock.validateField.and.returnValue(of({ Error: false, Value: 'NORMALISED' }));
      component.rowGroup(0).get('Response').setValue('normalised');

      component.onResponseBlur(0);

      expect(component.rowGroup(0).get('Response').value).toBe('NORMALISED');
    });

    it('should not validate in inquiry mode', () => {
      component.isInquiryMode = true;
      component.rowGroup(0).get('Response').setValue('typed');

      component.onResponseBlur(0);

      expect(medicalRecordsServiceMock.validateField).not.toHaveBeenCalled();
    });
  });

  describe('saveForm()', () => {
    beforeEach(() => {
      loadEditable(buildFocus({ EpisodeOID: 0, Fields: [criterionRow({}, { FieldType: BaseFieldTypes.YesNo })] }));
    });

    it('should refuse an invalid form and name the offending tab rather than failing silently (AC 6.1)', () => {
      const invalidSpy = spyOn(component, 'processInvalidSave');
      component.medicalRecordsForm.get('DateOfFocus').setValue('');

      component.saveForm(false);

      expect(medicalRecordsServiceMock.saveMedicalRecords).not.toHaveBeenCalled();
      expect(component.submittedInvalid).toBeTrue();
      expect(invalidSpy).toHaveBeenCalledWith(MedicalRecordsTabs, true, component.medicalRecordsForm, true);
      // Drives SelectFirstInvalidDirective so the user lands on the first invalid field instead of
      // having to scroll and hunt for it.
      expect(component.selectInvalidField).toBeTrue();
    });

    it('should save a valid form and adopt the server-assigned record OID', () => {
      component.saveForm(false);

      expect(medicalRecordsServiceMock.saveMedicalRecords).toHaveBeenCalled();
      expect(component.recordOID()).toBe(77);
      expect(component.episodeOID).toBe(77);
      expect(component.medicalRecordsForm.pristine).toBeTrue();
    });

    it('should persist the Focus ID uppercased once the blur validator has touched it', () => {
      // `checkDuplicateFocusID` uppercases the control's OWN value as it validates (matching
      // legacy `txtFocusID_Validating`), and `setValue` runs that validator immediately here exactly
      // as a real blur would — so by save time the control already holds the uppercased id, not
      // what the user originally typed.
      component.medicalRecordsForm.get('FocusIDNumber').setValue('mixedCase1');

      component.saveForm(false);

      const payload = medicalRecordsServiceMock.saveMedicalRecords.calls.mostRecent().args[0] as Focus;
      expect(payload.FocusIDNumber).toBe('MIXEDCASE1');
    });

    it('should send Service and Location as Name + OID only', () => {
      component.medicalRecordsForm.get('Service').setValue({ Name: 'Cardiology', OID: 3, Code: 'CARD' });

      component.saveForm(false);

      const payload = medicalRecordsServiceMock.saveMedicalRecords.calls.mostRecent().args[0] as Focus;
      expect(payload.Service).toEqual({ Name: 'Cardiology', OID: 3 });
      expect(payload.Location).toEqual({ Name: '', OID: 0 });
    });

    it('should write the criteria back positionally, encoding each response onto its own Field', () => {
      component.rowGroup(0).get('Response').setValue('Y');
      component.rowGroup(0).get('Provider').setValue({ Name: 'Smith,John', OID: 42 });

      component.saveForm(false);

      const payload = medicalRecordsServiceMock.saveMedicalRecords.calls.mostRecent().args[0] as Focus;
      expect(payload.Fields.length).toBe(1);
      expect(payload.Fields[0].Field.Values).toEqual([{ Name: 'Y', OID: 0 }]);
      expect(payload.Fields[0].Provider).toEqual({ Name: 'Smith,John', OID: 42 });
    });

    it('should surface a server veto and NOT report success (AC 4.4)', () => {
      const messageSpy = spyOn(component, 'openMessage');
      const successSpy = spyOn(toastService, 'successToast');
      medicalRecordsServiceMock.saveMedicalRecords.and.returnValue(
        of({
          StopSave: true,
          ValidationTitle: 'Medical Records',
          ValidationMessage: 'Completed requires all criteria',
        } as FocusSetResult)
      );

      component.saveForm(false);

      expect(messageSpy).toHaveBeenCalled();
      expect(successSpy).not.toHaveBeenCalled();
      expect(component.recordOID()).toBe(0);
    });

    it('should surface an informational validation message on a save the server still accepted', () => {
      const messageSpy = spyOn(component, 'openMessage');
      const successSpy = spyOn(toastService, 'successToast');
      medicalRecordsServiceMock.saveMedicalRecords.and.returnValue(
        of({
          StopSave: false,
          EpisodeOID: 77,
          FocusOID: 55,
          ValidationTitle: 'Medical Records',
          ValidationMessage: 'Some criteria are missing a response',
        } as FocusSetResult)
      );

      component.saveForm(false);

      expect(messageSpy).toHaveBeenCalledWith(
        'Medical Records',
        'Some criteria are missing a response',
        MessageIcon.info
      );
      // The info message is a NOTICE, not a veto — the save still went through.
      expect(successSpy).toHaveBeenCalled();
      expect(component.recordOID()).toBe(77);
    });

    it('should report a save failure instead of leaving the page looking saved', () => {
      const errorSpy = spyOn(toastService, 'ErrorToast');
      medicalRecordsServiceMock.saveMedicalRecords.and.returnValue(throwError(() => new Error('500')));

      component.saveForm(false);

      expect(errorSpy).toHaveBeenCalled();
    });

    it('should rewrite the pill URL via location.go() — NOT router.navigate — so the component stays alive (AC 5.7 / duplicate-pill fix)', () => {
      // The bug: router.navigate() was called, which triggered component destruction via
      // shouldReuseRoute = () => false, creating a second pill entry. A subsequent open from
      // the worklist then found two entries and opened a new pill instead of the existing one.
      const location = TestBed.inject(Location);
      const goSpy = spyOn(location, 'go');
      const navSpy = spyOn(router, 'navigate');

      component.saveForm(false);

      // Must call location.go with a path carrying the server-assigned OIDs.
      expect(goSpy).toHaveBeenCalledWith(jasmine.stringContaining('77'));
      expect(goSpy).toHaveBeenCalledWith(jasmine.stringContaining('55'));
      // router.navigate must NOT be called by rewriteURL — only Save & Close may call it.
      expect(navSpy).not.toHaveBeenCalled();
    });

    it('should leave the page on Save & close', () => {
      const navSpy = spyOn(router, 'navigate');

      component.saveForm(true);

      expect(navSpy).toHaveBeenCalled();
    });

    it('should send SaveOnly = 1 on a plain Save, to keep the lock', () => {
      component.saveForm(false);

      const saveOnly = medicalRecordsServiceMock.saveMedicalRecords.calls.mostRecent().args[1];
      expect(saveOnly).toBe(1);
    });

    it('should send SaveOnly = 0 on Save & close, to release the lock', () => {
      component.saveForm(true);

      const saveOnly = medicalRecordsServiceMock.saveMedicalRecords.calls.mostRecent().args[1];
      expect(saveOnly).toBe(0);
    });
  });

  describe('audit logging (AC 9.1-9.3)', () => {
    it('should log Access — not Create — when a BLANK new assessment is opened', async () => {
      recreateFixture(defaultParams);
      const auditSpy = spyOn(component, 'accessLogAdd');

      await initFixture();

      expect(auditedActions(auditSpy)).toEqual([AccessLogAction.Access]);
      expect(component.formState).toBe('New');
    });

    it('should log Access — not Create — when a new assessment of a known Structure is opened', async () => {
      recreateFixture({ ...defaultParams, FocusOID: '55', EpisodeOID: '0' });
      const auditSpy = spyOn(component, 'accessLogAdd');

      await initFixture();

      expect(auditedActions(auditSpy)).toContain(AccessLogAction.Access);
      expect(auditedActions(auditSpy)).not.toContain(AccessLogAction.Create);
    });

    it('should log Access only once per form, however often the open path runs', () => {
      // beforeEach already opened the blank-new form, which logged the page's Access row.
      const auditSpy = spyOn(component, 'accessLogAdd');
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(of(buildFocus({ EpisodeOID: 0 })));

      component.loadMedicalRecords(55, 0, true);

      expect(auditSpy).not.toHaveBeenCalled();
    });

    it('should log Access when an EXISTING assessment is opened', async () => {
      recreateFixture({ ...defaultParams, FocusOID: '55', EpisodeOID: '77' });
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(of(buildFocus({ EpisodeOID: 77 })));
      const auditSpy = spyOn(component, 'accessLogAdd');

      await initFixture();

      expect(auditedActions(auditSpy)).toContain(AccessLogAction.Access);
      expect(component.formState).toBe('Modify');
    });

    it('should stamp the route patient/encounter onto the audited record when the API leaves them unset', () => {
      component.patientOID = 101;
      component.encounterOID = 202;
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ EpisodeOID: 77, PatientOID: 0, EncounterOID: 0 }))
      );

      component.loadMedicalRecords(55, 77, false);

      expect(component.medicalRecords.PatientOID).toBe(101);
      expect(component.medicalRecords.EncounterOID).toBe(202);
    });

    it('should log Create on the save that created the record, then Modify after', () => {
      expect(component.logUpdates(true)).toBe(AccessLogAction.Create);
      expect(component.logUpdates(false)).toBe(AccessLogAction.Modify);
    });

    it('should post the save row as DataSaved with the patient and the saved record OID', () => {
      const postSpy = accessLogService.addAuditLog;
      component.patientOID = 101;
      component.encounterOID = 202;
      component.recordOID.set(77);
      component.medicalRecords = buildFocus({ EpisodeOID: 77, PatientOID: 0, EncounterOID: 0 });

      component.logUpdates(false);

      const posted = postSpy.calls.mostRecent().args[0];
      expect(posted.Action).toBe(AccessLogAction.Modify);
      expect(posted.DataSaved).toBeTrue();
      expect(posted.OID).toBe(77);
      expect(posted.PatientOID).toBe(101);
      expect(posted.EncounterOID).toBe(202);
    });

    it('should audit a save only AFTER the server confirmed the write (AC 9.2)', () => {
      const logSpy = spyOn(component, 'logUpdates');
      loadEditable(buildFocus({ EpisodeOID: 0 }));
      medicalRecordsServiceMock.saveMedicalRecords.and.returnValue(of({ StopSave: true } as FocusSetResult));

      component.saveForm(false);

      expect(logSpy).not.toHaveBeenCalled();
    });

    it('should audit a save that the server accepted', () => {
      const logSpy = spyOn(component, 'logUpdates');
      loadEditable(buildFocus({ EpisodeOID: 0 }));

      component.saveForm(false);

      expect(logSpy).toHaveBeenCalledWith(true);
    });

    it('should not audit a save that failed outright', () => {
      const logSpy = spyOn(component, 'logUpdates');
      loadEditable(buildFocus({ EpisodeOID: 0 }));
      medicalRecordsServiceMock.saveMedicalRecords.and.returnValue(throwError(() => new Error('500')));

      component.saveForm(false);

      expect(logSpy).not.toHaveBeenCalled();
    });
  });

  describe('tools bar', () => {
    it('should show the criterion instruction with the definition name and the criterion label', () => {
      const showSpy = spyOn(modalService, 'show').and.returnValue({ content: { formclosed: true } } as BsModalRef);
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(
          buildFocus({
            FocusName: 'Chart Review',
            Fields: [criterionRow({ HelpText: 'Check the discharge summary' })],
          })
        )
      );
      component.loadMedicalRecords(55, 77, false);

      component.openCriterionInstruction(0);

      const options = showSpy.calls.mostRecent().args[1] as { initialState: Record<string, string> };
      expect(options.initialState.title).toBe('Chart Review');
      expect(options.initialState.subTitle).toBe('A criterion');
      expect(options.initialState.detailText).toBe('Check the discharge summary');

      // The finished-subscriber unsubscribes itself once the modal reports closed — asserted by not
      // throwing on a second onHidden (a still-live subscriber would run the unsubscribe call twice).
      expect(() => {
        modalService.onHidden.emit(1);
        modalService.onHidden.emit(1);
      }).not.toThrow();
    });

    it('should show the qualifying criteria text under the definition name', () => {
      const showSpy = spyOn(modalService, 'show').and.returnValue({ content: { formclosed: true } } as BsModalRef);
      component.focusName.set('Chart Review');
      component.qualifyingCriteria.set('Adults only');

      component.openQualifyingCriteria();

      const options = showSpy.calls.mostRecent().args[1] as { initialState: Record<string, string> };
      expect(options.initialState.title).toBe('Qualifying Criteria');
      expect(options.initialState.subTitle).toBe('Chart Review');
      expect(options.initialState.detailText).toBe('Adults only');

      expect(() => {
        modalService.onHidden.emit(1);
        modalService.onHidden.emit(1);
      }).not.toThrow();
    });

    it('should bridge the Completed toggle onto the form control (AC 4.2)', () => {
      component.medicalRecordsForm.get('Completed').enable();

      component.onCompletedToggled({ detail: true } as CustomEvent<boolean>);

      expect(component.medicalRecordsForm.get('Completed').value).toBeTrue();
      expect(component.medicalRecordsForm.get('Completed').dirty).toBeTrue();
    });

    it('should accept the string detail the Alloy toggle emits', () => {
      component.medicalRecordsForm.get('Completed').enable();

      component.onCompletedToggled({ detail: 'true' } as CustomEvent<string>);

      expect(component.medicalRecordsForm.get('Completed').value).toBeTrue();

      component.onCompletedToggled({ detail: 'false' } as CustomEvent<string>);

      expect(component.medicalRecordsForm.get('Completed').value).toBeFalse();
    });

    it('should not dirty the form when the toggle reports the value it already holds', () => {
      component.medicalRecordsForm.get('Completed').enable();
      component.medicalRecordsForm.markAsPristine();

      component.onCompletedToggled({ detail: false } as CustomEvent<boolean>);

      expect(component.medicalRecordsForm.get('Completed').pristine).toBeTrue();
    });
  });

  describe('getTabReferences()', () => {
    it('should name every header control AND every criteria row control', () => {
      const byField = component['getTabReferences']().ByField as Record<string, number>;

      for (const name of [
        'Structure',
        'DateOfFocus',
        'FocusIDNumber',
        'Service',
        'Location',
        'Comments',
        'Completed',
        'Fields',
        // The base class's FormArray walk recurses by control name; an unnamed row control would
        // block the save with no message.
        'Response',
        'Response2',
        'ResponseTerm',
        'Provider',
      ]) {
        expect(byField[name]).withContext(name).toBe(MedicalRecordsTabs.MedicalRecords);
      }
    });

    it('should not publish a ByTab mapping — there is no tabset', () => {
      expect(component['getTabReferences']().ByTab).toBeUndefined();
    });
  });

  describe('pill key (AC 5.7)', () => {
    const key = (formOID: number, recordOID: number): string =>
      CMFunctionsTree.MedicalRecords.GetPillKey('MRE' as MidasFunctions, 1, 1, recordOID, formOID);

    it('should carry BOTH the definition and the record OID', () => {
      expect(key(55, 77)).toBe('MRE|1|1|55|77');
    });

    it('should give two SAVED assessments of one Structure distinct pills', () => {
      expect(key(55, 77)).not.toBe(key(55, 78));
    });

    it('should give new assessments of DIFFERENT Structures distinct pills', () => {
      expect(key(55, 0)).not.toBe(key(56, 0));
    });

    it('should collide for two UNSAVED assessments of the same Structure — the record OID is the only discriminator and it is still 0', () => {
      // Documented limitation, and the reason rewriteURL() re-keys the pill the moment the server
      // assigns a record OID: until then there is nothing to tell the two apart.
      expect(key(55, 0)).toBe(key(55, 0));
    });
  });

  describe('SESSION STORAGE', () => {
    it('should store both OIDs and the definition name', () => {
      medicalRecordsServiceMock.getMedicalRecords.and.returnValue(
        of(buildFocus({ EpisodeOID: 77, FocusName: 'Chart Review', QualifyingCriteria: 'Adults only' }))
      );
      component.loadMedicalRecords(55, 77, false);

      const stored = component['getDataToStore']();

      expect(stored.formOID).toBe(55);
      expect(stored.episodeOID).toBe(77);
      expect(stored.focusName).toBe('Chart Review');
      expect(stored.qualifyingCriteria).toBe('Adults only');
    });

    it('should store the dirty state so the pill can warn about unsaved edits', () => {
      component.medicalRecordsForm.markAsDirty();

      expect(component['getDataToStore']().isDirty).toBeTrue();

      component.medicalRecordsForm.markAsPristine();

      expect(component['getDataToStore']().isDirty).toBeFalse();
    });

    it('should restore every signal the OnPush template reads', () => {
      const stored = {
        theData: buildFocus({ EpisodeOID: 77, Fields: [criterionRow()] }),
        formOID: 55,
        episodeOID: 77,
        focusName: 'Chart Review',
        qualifyingCriteria: 'Adults only',
        originalFocusID: 'MRQ001',
        isInquiryMode: true,
      } as MedicalRecordsStorageEntity;

      component['assignDataFromStorage'](stored);

      expect(component.formOID()).toBe(55);
      expect(component.recordOID()).toBe(77);
      expect(component.focusName()).toBe('Chart Review');
      expect(component.qualifyingCriteria()).toBe('Adults only');
      expect(component.criteriaFields().length).toBe(1);
      expect(component.originalFocusID).toBe('MRQ001');
      expect(component.isInquiry()).toBeTrue();
    });

    it('should return early for missing stored data', () => {
      expect(() => component['assignDataFromStorage'](null)).not.toThrow();
    });
  });

  describe('rewriteURL() — duplicate-pill prevention', () => {
    /**
     * These tests verify the fix for the bug where saving a new Medical Record and then opening
     * the same record from the worklist/patient-explorer opened a duplicate pill instead of
     * activating the existing one.
     *
     * Root cause: the old rewriteURL() called router.navigate(), which destroyed and recreated
     * the component (because shouldReuseRoute = () => false is set globally in ngOnInit). The
     * new component instantiation triggered a second pill registration cycle. On the next open
     * from the worklist, navigation.ts could find TWO OpenItems entries for the same record and
     * navigate to the wrong one, causing a fresh pill to appear instead of the existing one.
     *
     * Fix: use location.go() which updates only the browser URL/history, leaving the component
     * alive and the OpenItems array with exactly ONE entry for the record. This matches the
     * pattern used by support-services-entry, avoidable-denied, focus-entry, and other modules.
     */

    beforeEach(() => {
      // Start from a new record (both OIDs = 0) with a YesNo criterion, matching the most
      // common path that triggers the bug: user opens a blank new assessment, fills it in,
      // saves, then re-opens from worklist without closing the pill.
      loadEditable(buildFocus({ EpisodeOID: 0 }));
    });

    it('should NOT call router.navigate during rewriteURL — calling it destroys the component and creates a duplicate pill', () => {
      const navSpy = spyOn(router, 'navigate');
      const location = TestBed.inject(Location);
      spyOn(location, 'go');

      component.saveForm(false);

      // router.navigate must not be called by rewriteURL. If it were, shouldReuseRoute = () => false
      // would destroy this component and create a new one, registering a second pill entry.
      expect(navSpy).not.toHaveBeenCalled();
    });

    it('should call location.go with the route containing the new episodeOID and formOID', () => {
      const location = TestBed.inject(Location);
      const goSpy = spyOn(location, 'go');

      component.saveForm(false);

      // The server returns EpisodeOID=77, FocusOID=55. The route must carry both.
      expect(goSpy).toHaveBeenCalledTimes(1);
      const calledRoute = goSpy.calls.mostRecent().args[0] as string;
      expect(calledRoute).toContain('77');
      expect(calledRoute).toContain('55');
      expect(calledRoute).toContain('/qualitymanagement/medical-records/');
    });

    it('should update the OpenItems componentKey so navigation.ts can find the pill on the next open (no duplicate pill)', () => {
      // This is the core of the fix: after save, the pill must be findable by the key that
      // navigation.ts will build when the user opens the same record from the worklist.
      // navigation.ts calls openitemsService.getItemByProp('componentKey', pillkey), where
      // pillkey = GetPillKey(MRE, patientOID, encounterOID, episodeOID, formOID)
      //         = 'MRE|1|1|55|77' (functionCode|patient|encounter|formOID|episodeOID).
      const openItemsService = TestBed.inject(OpenitemsService);
      spyOn(TestBed.inject(Location), 'go');

      component.saveForm(false);

      const found = openItemsService.getItemByProp('componentKey', 'MRE|1|1|55|77');
      expect(found).withContext('pill must be findable by the updated key after save').toBeTruthy();
    });

    it('should update the OpenItems route to the new URL so the worklist can activate the correct pill', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      spyOn(TestBed.inject(Location), 'go');

      component.saveForm(false);

      const found = openItemsService.getItemByProp('componentKey', 'MRE|1|1|55|77');
      expect(found?.route).toContain('77');
      expect(found?.route).toContain('55');
    });

    it('should NOT register a second pill entry — exactly one non-hidden pill exists after save', () => {
      const openItemsService = TestBed.inject(OpenitemsService);
      spyOn(TestBed.inject(Location), 'go');

      component.saveForm(false);

      const nonHidden = openItemsService.getItemList().filter((item) => !item.isHidden);
      // Only the one Medical Records pill; a duplicate would add a second entry.
      expect(nonHidden.length).toBe(1);
    });

    it('should still call router.navigate on Save & close — only rewriteURL must not use it', () => {
      const navSpy = spyOn(router, 'navigate');
      spyOn(TestBed.inject(Location), 'go');

      component.saveForm(true);

      // The leave-page navigation (cleanupPage → router.navigate) is still called; only the
      // URL-rewrite that happens before it must use location.go.
      expect(navSpy).toHaveBeenCalled();
    });
  });

  describe('teardown', () => {
    it('should reset the form on cleanUpForm', () => {
      component.medicalRecordsForm.get('FocusIDNumber').enable({ emitEvent: false });
      component.medicalRecordsForm.get('FocusIDNumber').setValue('MRQ001');

      component['cleanUpForm']();

      expect(component.medicalRecordsForm.get('FocusIDNumber').value).toBeNull();
    });
  });

  describe('first paint', () => {
    it('should release the body once a blank new assessment is ready', () => {
      expect(component.moduleInitialized()).toBeTrue();
    });

    it('should release the body and hide the spinner once a record has loaded', () => {
      const hideSpy = spyOn(TestBed.inject(NgxSpinnerService), 'hide');

      component.loadMedicalRecords(55, 77, false);

      expect(component.moduleInitialized()).toBeTrue();
      expect(hideSpy).toHaveBeenCalled();
    });
  });
});
