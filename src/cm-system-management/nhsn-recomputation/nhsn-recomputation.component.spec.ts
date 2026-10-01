import { EventEmitter } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { convertToParamMap, ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { MidasFunctions } from 'projects/cm-midas-api';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import { MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { NhsnRecomputationService } from 'src/cm-services/system-management/nhsn-recomputation.service';
import {
  NHSN_RECOMPUTE_FAILED_MESSAGE,
  NHSN_RECOMPUTE_STARTED_MESSAGE,
  NhsnRecomputationComponent,
} from './nhsn-recomputation.component';
import { NhsnRecomputationTestIds } from './nhsn-recomputation.testids';

/**
 * Tests for 18.31 NHSN Recomputation (legacy `SystemManager/NNISRecompute.vb`, function code NHSN).
 *
 * The template is rendered for real (Alloy radio group included, since `formControlName` needs its value
 * accessor); only `cm-form-header` is left as an unknown element via the component's own
 * CUSTOM_ELEMENTS_SCHEMA — its `(helpRequested)` output is driven by dispatching the DOM event.
 */
describe('NhsnRecomputationComponent', () => {
  let component: NhsnRecomputationComponent;
  let fixture: ComponentFixture<NhsnRecomputationComponent>;

  let paramFunctionCode: string | null;
  let openItemsMock: jasmine.SpyObj<OpenitemsService> & { pillCloseEvent: EventEmitter<any>; accessArray: number[] };
  let sessionStorageMock: jasmine.SpyObj<SessionStorageService>;
  let routerMock: { navigate: jasmine.Spy; routeReuseStrategy: { shouldReuseRoute: any }; currentNavigation: jasmine.Spy };
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let authMock: { isUserLoggedIn: jasmine.Spy; loggedIn: boolean };
  let patientMock: jasmine.SpyObj<PatientService>;
  let helpMock: jasmine.SpyObj<HelpService>;
  let accessLogMock: jasmine.SpyObj<AccessLogService>;
  let nhsnMock: jasmine.SpyObj<NhsnRecomputationService>;
  let toastMock: jasmine.SpyObj<ToastNotificationService>;
  let fieldRulesMock: { showRules$: any; setShowRules: jasmine.Spy };

  /** Pill index the mock OpenitemsService hands out for this form. */
  const PILL_INDEX = 3;

  /** Makes getOrInitializePill resolve to an existing pill (true) or register a new one (false). */
  const setPillFound = (found: boolean): void => {
    openItemsMock.getItemIndexByProp.and.returnValue(found ? PILL_INDEX : -1);
  };

  const create = (): void => {
    fixture = TestBed.createComponent(NhsnRecomputationComponent);
    component = fixture.componentInstance;
  };

  const query = (testId: string): HTMLElement =>
    fixture.nativeElement.querySelector(`[data-testid="${testId}"]`);

  beforeEach(async () => {
    paramFunctionCode = 'NHSN';

    openItemsMock = Object.assign(
      jasmine.createSpyObj<OpenitemsService>('OpenitemsService', [
        'getItemList',
        'registerItem',
        'setItemRoute',
        'removeItem',
        'getItemIndexByProp',
        'selectItem',
        'getTraversalIndex',
        'getItemProp',
        'getPreviousAvailablePill',
      ]),
      { pillCloseEvent: new EventEmitter<any>(), accessArray: [] as number[] }
    );
    openItemsMock.getItemList.and.returnValue([{}] as any);
    openItemsMock.registerItem.and.returnValue(PILL_INDEX);
    openItemsMock.getTraversalIndex.and.returnValue(0);
    openItemsMock.getPreviousAvailablePill.and.returnValue(0);
    openItemsMock.getItemProp.and.returnValue('/home');
    setPillFound(false);

    sessionStorageMock = jasmine.createSpyObj<SessionStorageService>('SessionStorageService', [
      'getItemAsValue',
      'getItemAsString',
      'setItem',
      'removeItem',
    ]);
    sessionStorageMock.getItemAsValue.and.returnValue(null);
    sessionStorageMock.getItemAsString.and.returnValue(null);

    routerMock = {
      navigate: jasmine.createSpy('navigate'),
      routeReuseStrategy: { shouldReuseRoute: null },
      currentNavigation: jasmine.createSpy('currentNavigation').and.returnValue(null),
    };

    modalServiceMock = jasmine.createSpyObj<BsModalService>('BsModalService', ['show', 'getModalsCount', 'hide']);
    authMock = { isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true), loggedIn: false };
    patientMock = jasmine.createSpyObj<PatientService>('PatientService', ['clearPatient']);
    helpMock = jasmine.createSpyObj<HelpService>('HelpService', ['loadHelpDocument']);
    accessLogMock = jasmine.createSpyObj<AccessLogService>('AccessLogService', ['addAuditLog']);
    accessLogMock.addAuditLog.and.returnValue(of(42) as any);
    nhsnMock = jasmine.createSpyObj<NhsnRecomputationService>('NhsnRecomputationService', ['compute']);
    nhsnMock.compute.and.returnValue(of(true));
    toastMock = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast']);
    fieldRulesMock = { showRules$: of(false), setShowRules: jasmine.createSpy('setShowRules') };

    await TestBed.configureTestingModule({
      imports: [NhsnRecomputationComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              get paramMap() {
                return convertToParamMap(paramFunctionCode === null ? {} : { FunctionCode: paramFunctionCode });
              },
            },
          },
        },
        { provide: Router, useValue: routerMock },
        { provide: OpenitemsService, useValue: openItemsMock },
        { provide: SessionStorageService, useValue: sessionStorageMock },
        { provide: FieldRulesService, useValue: fieldRulesMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: AuthenticationService, useValue: authMock },
        { provide: PatientService, useValue: patientMock },
        { provide: HelpService, useValue: helpMock },
        { provide: AccessLogService, useValue: accessLogMock },
        { provide: NhsnRecomputationService, useValue: nhsnMock },
        { provide: ToastNotificationService, useValue: toastMock },
      ],
    })
      // cm-form-header drags in its own service graph; the component's CUSTOM_ELEMENTS_SCHEMA keeps the tag legal.
      .overrideComponent(NhsnRecomputationComponent, { remove: { imports: [FormHeaderComponent] } })
      .compileComponents();
  });

  afterEach(() => {
    // Detach the destroy hook's side effects from the next test.
    fixture?.destroy();
  });

  describe('INITIAL STATE', () => {
    beforeEach(() => create());

    // Title, default function code, legacy default mode (radAllScores.Checked = True) and idle Compute.
    it('should default to AllScores, NHSN and not computing before init', () => {
      expect(component.title).toBe('NHSN Recomputation');
      expect(component.functionCode).toBe(MidasFunctions.NHSN);
      expect(component['form'].controls.mode.value).toBe('AllScores');
      expect(component['computing']()).toBeFalse();
      expect(component['testIds']).toBe(NhsnRecomputationTestIds);
    });

    // The radio keys are the two server literals, in legacy order.
    it('should expose the two mode options keyed by NHSN_MODES', () => {
      expect(component['modeOptions']).toEqual([
        { key: 'AllScores', text: 'All Scores' },
        { key: 'MissingScoresOnly', text: 'Missing Scores Only' },
      ]);
    });
  });

  describe('ngOnInit', () => {
    // Function code comes from the :FunctionCode route param.
    it('should read the function code from the route', () => {
      paramFunctionCode = 'XNHS';
      create();
      fixture.detectChanges();
      expect(component.functionCode).toBe('XNHS' as MidasFunctions);
    });

    // Missing route param falls back to NHSN.
    it('should fall back to NHSN when the route has no FunctionCode', () => {
      paramFunctionCode = null;
      create();
      fixture.detectChanges();
      expect(component.functionCode).toBe(MidasFunctions.NHSN);
    });

    // Route reuse is disabled so a Favorite re-navigation re-runs ngOnInit.
    it('should override routeReuseStrategy.shouldReuseRoute to always return false', () => {
      create();
      fixture.detectChanges();
      expect(routerMock.routeReuseStrategy.shouldReuseRoute()).toBeFalse();
    });

    // CF-030: no patient header on this screen, so the patient context is cleared.
    it('should clear patient context', () => {
      create();
      fixture.detectChanges();
      expect(patientMock.clearPatient).toHaveBeenCalled();
    });

    // Pill registered with the form's title, empty description, NHSN route and function-code key.
    it('should register a new pill with the NHSN route when none exists', () => {
      create();
      fixture.detectChanges();
      expect(openItemsMock.registerItem).toHaveBeenCalledWith(
        'NHSN Recomputation',
        '',
        '/nhsn-recomputation/NHSN',
        'NHSN'
      );
      expect(component.footerItemIndex).toBe(PILL_INDEX);
    });

    // CF-034: entry access log posted once on a fresh open, system-level (all OIDs zero, GenericID = code).
    it('should post an entry access log and keep its id on a new pill', () => {
      create();
      fixture.detectChanges();

      expect(accessLogMock.addAuditLog).toHaveBeenCalledTimes(1);
      const log = accessLogMock.addAuditLog.calls.mostRecent().args[0];
      expect(log).toEqual(
        jasmine.objectContaining({
          FunctionCode: 'NHSN',
          Action: null,
          DataSaved: false,
          EntryLog: true,
          OID: 0,
          GenericID: 'NHSN',
          EncounterOID: 0,
          PatientOID: 0,
          EmployeeOID: 0,
          IncorrectPatientOID: 0,
          NonPatientName: null,
        })
      );
      expect(component['accessLogId']).toBe(42);
    });

    // Entry log failure is logged to the console and leaves accessLogId at 0.
    it('should log to console when the entry access log fails', () => {
      accessLogMock.addAuditLog.and.returnValue(throwError(() => new Error('boom')));
      const consoleSpy = spyOn(console, 'error');
      create();
      fixture.detectChanges();

      expect(consoleSpy).toHaveBeenCalledWith('Failed to create entry access log:', jasmine.any(Error));
      expect(component['accessLogId']).toBe(0);
    });

    // A pill restore is the same visit: no second entry log.
    it('should not post an entry access log when the pill already exists', () => {
      setPillFound(true);
      create();
      fixture.detectChanges();
      expect(accessLogMock.addAuditLog).not.toHaveBeenCalled();
      expect(openItemsMock.selectItem).toHaveBeenCalledWith(PILL_INDEX);
    });
  });

  describe('SESSION STORAGE', () => {
    // A stored valid mode is restored onto the control.
    it('should restore a valid stored mode on pill restore', () => {
      setPillFound(true);
      sessionStorageMock.getItemAsValue.and.returnValue({ Mode: 'MissingScoresOnly' } as any);
      create();
      fixture.detectChanges();
      expect(component['form'].controls.mode.value).toBe('MissingScoresOnly');
    });

    // A stale / corrupt stored mode is ignored — the legacy default stays.
    it('should keep AllScores when the stored mode is not a known literal', () => {
      setPillFound(true);
      sessionStorageMock.getItemAsValue.and.returnValue({ Mode: 'Everything' } as any);
      create();
      fixture.detectChanges();
      expect(component['form'].controls.mode.value).toBe('AllScores');
    });

    // Found pill but nothing stored — keeps the default without throwing.
    it('should keep AllScores when the pill exists but no data is stored', () => {
      setPillFound(true);
      create();
      fixture.detectChanges();
      expect(component['form'].controls.mode.value).toBe('AllScores');
    });

    // getDataToStore persists only the chosen mode.
    it('should return the current mode from getDataToStore', () => {
      create();
      component['form'].controls.mode.setValue('MissingScoresOnly');
      expect(component['getDataToStore']()).toEqual({ Mode: 'MissingScoresOnly' });
    });

    // On destroy the pill state is written to session storage under the pill key.
    it('should save the mode to session storage on destroy', () => {
      create();
      fixture.detectChanges();
      component['form'].controls.mode.setValue('MissingScoresOnly');
      fixture.destroy();

      expect(sessionStorageMock.setItem).toHaveBeenCalledWith(
        `OpenItems|${PILL_INDEX}`,
        jasmine.objectContaining({ Mode: 'MissingScoresOnly' })
      );
    });
  });

  describe('pillCloseEvent', () => {
    beforeEach(() => {
      create();
      fixture.detectChanges();
      spyOn(component, 'cancelForm').and.callThrough();
    });

    // CF-005: the pill ✕ for this pill closes the form.
    it('should cancel the form when the event targets this pill', () => {
      openItemsMock.pillCloseEvent.emit({ id: PILL_INDEX });
      expect(component.cancelForm).toHaveBeenCalled();
    });

    // Another pill's ✕ is ignored.
    it('should ignore close events for another pill', () => {
      openItemsMock.pillCloseEvent.emit({ id: PILL_INDEX + 1 });
      expect(component.cancelForm).not.toHaveBeenCalled();
    });

    // A null event is ignored.
    it('should ignore a null close event', () => {
      openItemsMock.pillCloseEvent.emit(null);
      expect(component.cancelForm).not.toHaveBeenCalled();
    });
  });

  describe('cancelForm', () => {
    // Close purges the pill and its storage, then returns to the previous route.
    it('should purge the pill and navigate to the return route', () => {
      create();
      fixture.detectChanges();
      component.cancelForm();

      expect(openItemsMock.removeItem).toHaveBeenCalledWith(PILL_INDEX);
      expect(sessionStorageMock.removeItem).toHaveBeenCalledWith(`OpenItems|${PILL_INDEX}`);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
    });
  });

  describe('onHelp', () => {
    // Opens the legacy help topic key.
    it('should load the NHSN help document', () => {
      create();
      component['onHelp']();
      expect(helpMock.loadHelpDocument).toHaveBeenCalledWith('NHSNRecomputation_NNISRecompute');
    });
  });

  describe('compute', () => {
    beforeEach(() => {
      create();
      fixture.detectChanges();
    });

    // Sends the selected mode and shows legacy's "Midas" info message on success.
    it('should call the service with the selected mode and show the started message', () => {
      component['form'].controls.mode.setValue('MissingScoresOnly');
      component['compute']();

      expect(nhsnMock.compute).toHaveBeenCalledOnceWith('MissingScoresOnly');
      expect(modalServiceMock.show).toHaveBeenCalledTimes(1);
      const [modalType, options] = modalServiceMock.show.calls.mostRecent().args;
      expect(modalType).toBe(MessageComponent);
      expect(options.class).toBe('message-dialog');
      expect(options.initialState).toEqual(
        jasmine.objectContaining({
          title: 'Midas',
          message: NHSN_RECOMPUTE_STARTED_MESSAGE.replace(/\n/g, '<br/>'),
          icon: MessageIcon.info,
        })
      );
      expect((options.initialState as any).responseButtons.length).toBe(1);
      expect(toastMock.genericToast).not.toHaveBeenCalled();
    });

    // A false result is not branched on — legacy ignores the Boolean.
    it('should still show the started message when the service returns false', () => {
      nhsnMock.compute.and.returnValue(of(false));
      component['compute']();
      expect(modalServiceMock.show).toHaveBeenCalledTimes(1);
    });

    // D-8: Compute is disabled while the POST is in flight and re-enabled when it completes.
    it('should set computing while in flight and reset it on completion', () => {
      const response$ = new Subject<boolean>();
      nhsnMock.compute.and.returnValue(response$);

      component['compute']();
      expect(component['computing']()).toBeTrue();

      response$.next(true);
      response$.complete();
      expect(component['computing']()).toBeFalse();
    });

    // A second click while in flight starts no second job.
    it('should ignore a second compute while one is in flight', () => {
      nhsnMock.compute.and.returnValue(new Subject<boolean>());
      component['compute']();
      component['compute']();
      expect(nhsnMock.compute).toHaveBeenCalledTimes(1);
    });

    // An unknown mode is never sent — no fallback to AllScores.
    it('should not call the service when the mode is not a known literal', () => {
      component['form'].controls.mode.setValue('Everything' as any);
      component['compute']();
      expect(nhsnMock.compute).not.toHaveBeenCalled();
      expect(component['computing']()).toBeFalse();
    });

    // Error (incl. 403): error toast, no success message, choice intact, Compute re-enabled.
    it('should show an error toast and no message when the service fails', () => {
      nhsnMock.compute.and.returnValue(throwError(() => new Error('403')));
      component['form'].controls.mode.setValue('MissingScoresOnly');
      component['compute']();

      expect(toastMock.genericToast).toHaveBeenCalledWith(NHSN_RECOMPUTE_FAILED_MESSAGE, '', 'error');
      expect(modalServiceMock.show).not.toHaveBeenCalled();
      expect(component['form'].controls.mode.value).toBe('MissingScoresOnly');
      expect(component['computing']()).toBeFalse();
    });
  });

  describe('logExit (on destroy)', () => {
    // CF-034: exit log posted with the entry log's id when the user is still logged in.
    it('should post an exit access log with the entry log id', () => {
      create();
      fixture.detectChanges();
      accessLogMock.addAuditLog.calls.reset();
      fixture.destroy();

      expect(accessLogMock.addAuditLog).toHaveBeenCalledTimes(1);
      expect(accessLogMock.addAuditLog.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({
          FunctionCode: 'NHSN',
          Action: null,
          DataSaved: false,
          EntryLog: false,
          OID: 42,
          GenericID: 'NHSN',
          EncounterOID: 0,
          PatientOID: 0,
          EmployeeOID: 0,
          IncorrectPatientOID: 0,
          NonPatientName: null,
        })
      );
    });

    // Legacy ModuleBaseForm.FormClose sends DataSaved = m_bDataSaved, which is true once Compute has succeeded (D-10/D-12).
    it('should post DataSaved = true on the exit log after a successful compute', () => {
      create();
      fixture.detectChanges();
      component['compute']();
      accessLogMock.addAuditLog.calls.reset();
      fixture.destroy();

      expect(accessLogMock.addAuditLog).toHaveBeenCalledTimes(1);
      expect(accessLogMock.addAuditLog.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({ EntryLog: false, OID: 42, DataSaved: true })
      );
    });

    // A failed Compute saved nothing, so the exit log stays DataSaved = false.
    it('should keep DataSaved = false on the exit log when compute failed', () => {
      nhsnMock.compute.and.returnValue(throwError(() => new Error('403')));
      create();
      fixture.detectChanges();
      component['compute']();
      accessLogMock.addAuditLog.calls.reset();
      fixture.destroy();

      expect(accessLogMock.addAuditLog.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({ EntryLog: false, DataSaved: false })
      );
    });

    // The loggedIn flag alone is enough when isUserLoggedIn() is false.
    it('should post the exit log when only the loggedIn flag is set', () => {
      authMock.isUserLoggedIn.and.returnValue(false);
      authMock.loggedIn = true;
      create();
      fixture.detectChanges();
      accessLogMock.addAuditLog.calls.reset();
      fixture.destroy();

      expect(accessLogMock.addAuditLog).toHaveBeenCalledTimes(1);
    });

    // No exit log after logout.
    it('should skip the exit log when the user is logged out', () => {
      authMock.isUserLoggedIn.and.returnValue(false);
      authMock.loggedIn = false;
      create();
      fixture.detectChanges();
      accessLogMock.addAuditLog.calls.reset();
      fixture.destroy();

      expect(accessLogMock.addAuditLog).not.toHaveBeenCalled();
    });

    // No entry log id (pill restore) — nothing to close.
    it('should skip the exit log when there is no entry log id', () => {
      setPillFound(true);
      create();
      fixture.detectChanges();
      fixture.destroy();

      expect(accessLogMock.addAuditLog).not.toHaveBeenCalled();
    });

    // Exit log failure is logged to the console.
    it('should log to console when the exit access log fails', () => {
      create();
      fixture.detectChanges();
      accessLogMock.addAuditLog.and.returnValue(throwError(() => new Error('boom')));
      const consoleSpy = spyOn(console, 'error');
      fixture.destroy();

      expect(consoleSpy).toHaveBeenCalledWith('Failed to create exit access log:', jasmine.any(Error));
    });
  });

  describe('TEMPLATE INTERACTIONS', () => {
    beforeEach(() => {
      create();
      fixture.detectChanges();
    });

    // Every test hook in the testids file is rendered.
    it('should render every test id', () => {
      Object.values(NhsnRecomputationTestIds).forEach((id) => expect(query(id)).withContext(id).not.toBeNull());
    });

    // Compute button click starts the job.
    it('should compute when the Compute button is clicked', () => {
      query(NhsnRecomputationTestIds.computeButton).click();
      expect(nhsnMock.compute).toHaveBeenCalledOnceWith('AllScores');
    });

    // Compute button is disabled while computing.
    it('should bind the Compute button disabled state to computing()', () => {
      const button = query(NhsnRecomputationTestIds.computeButton) as HTMLElement & { disabled: boolean };
      expect(button.disabled).toBeFalsy();

      component['computing'].set(true);
      fixture.detectChanges();
      expect(button.disabled).toBeTrue();
    });

    // Close button click closes the form.
    it('should cancel the form when Close is clicked', () => {
      spyOn(component, 'cancelForm');
      query(NhsnRecomputationTestIds.closeButton).click();
      expect(component.cancelForm).toHaveBeenCalled();
    });

    // Header's (helpRequested) output opens help.
    it('should open help when the header emits helpRequested', () => {
      query(NhsnRecomputationTestIds.header).dispatchEvent(new CustomEvent('helpRequested'));
      expect(helpMock.loadHelpDocument).toHaveBeenCalledWith('NHSNRecomputation_NNISRecompute');
    });
  });
});

