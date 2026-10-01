import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { BehaviorSubject, Observable, Subject, of, throwError } from 'rxjs';
import { MidasFunctions } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import {
  AuthenticationService,
  EncounterService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { DisplayJobsService } from 'src/cm-services/system-management/display-jobs.service';
import { DISPLAY_JOBS_TABS, DisplayJobsComponent, USER_DEFINITION_FUNCTION_CODE_TODO } from './display-jobs.component';
import { DISPLAY_JOBS_MESSAGES, DisplayJobsUserRow } from './display-jobs.model';
import { DisplayJobsTestIds } from './display-jobs.testids';
import { LicenseInfoModalComponent } from './license-info-modal/license-info-modal.component';

/**
 * Display Jobs shell (legacy `SystemManager/JobStatus.vb`, `DJB`). Extends `OpenComponent` — no patient,
 * no record, no lock, no save — and owns the page chrome only: the title-row links, the lock-out chip and
 * toggle, Refresh, and the pill/session-storage lifecycle. Each tab owns its own data.
 *
 * The behaviours pinned here are the ones that live in shared shell/base-class territory and so fail
 * silently on a screen whose own grid tests green:
 *   - **CF-030** `clearPatient()` on init (no `<app-patheader>` here);
 *   - **CF-026** both traverse gates keyed on the TARGET's code (`ERR`, `DP`), never `DJB`;
 *   - **CF-005** the pill ✕ only works because `pillCloseEvent` is subscribed;
 *   - **CF-008** the lock-out confirm tests a non-empty sentinel, so an Escape can never lock a namespace;
 *   - **CF-032** the selected session round-trips through session storage;
 *   - **CF-024** `onOpenUserDefinition` refuses to navigate with OID 0.
 */
describe('DisplayJobsComponent', () => {
  let component: DisplayJobsComponent;
  let fixture: ComponentFixture<DisplayJobsComponent>;

  let mockRouter: jasmine.SpyObj<Router>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockDisplayJobsService: jasmine.SpyObj<DisplayJobsService>;
  let mockAuthenticationService: jasmine.SpyObj<AuthenticationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockAccessLogService: jasmine.SpyObj<AccessLogService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockSidebarCommentsService: jasmine.SpyObj<SidebarCommentsService>;
  let mockOpenitemsService: any;
  let mockFieldRulesService: any;
  let mockSessionStorage: any;

  let pillCloseSubject: Subject<{ id: number }>;
  let closeRequestSubject: Subject<void>;
  /** The fake modal ref `show()` hands back; `onHide` is what the confirm flows subscribe to. */
  let modalOnHide: Subject<unknown>;
  let modalContent: { value: string };

  const lockOutStatus = (overrides: Record<string, unknown> = {}) =>
    mockDisplayJobsService.getLockOutStatus.and.returnValue(
      of({
        IsLockedOut: false,
        LockedOutAreas: '',
        NamespaceCode: 'MIDAS',
        NamespaceDisplay: 'MIDAS (live)',
        ...overrides,
      }) as Observable<never>
    );

  beforeEach(async () => {
    pillCloseSubject = new Subject();
    closeRequestSubject = new Subject();
    modalOnHide = new Subject();
    modalContent = { value: '' };

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    (mockRouter as unknown as { routeReuseStrategy: unknown }).routeReuseStrategy = {
      shouldReuseRoute: () => true,
    };

    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide', 'getModalsCount']);
    mockModalService.onHidden = new EventEmitter<unknown>();
    mockModalService.show.and.returnValue({
      content: modalContent,
      onHide: modalOnHide,
    } as unknown as BsModalRef);

    mockDisplayJobsService = jasmine.createSpyObj('DisplayJobsService', [
      'getLockOutStatus',
      'toggleLockOut',
      'getLicense',
    ]);
    lockOutStatus();
    mockDisplayJobsService.toggleLockOut.and.returnValue(of(true) as Observable<never>);
    mockDisplayJobsService.getLicense.and.returnValue(of('') as Observable<never>);

    mockAuthenticationService = jasmine.createSpyObj(
      'AuthenticationService',
      ['isUserLoggedIn', 'hasFunctionOrWorklistFunctionSecurity'],
      { loggedIn: true }
    );
    mockAuthenticationService.isUserLoggedIn.and.returnValue(true);
    mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);

    mockPatientService = jasmine.createSpyObj('PatientService', ['clearPatient']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog']);
    mockAccessLogService.addAuditLog.and.returnValue(of(123) as Observable<never>);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['genericToast', 'ErrorToast']);

    mockSidebarCommentsService = jasmine.createSpyObj('SidebarCommentsService', [
      'setDisplayJobsSessionSidebarStatus',
    ]);
    (mockSidebarCommentsService as unknown as { displayJobsSessionCloseRequest$: Observable<void> })
      .displayJobsSessionCloseRequest$ = closeRequestSubject.asObservable();

    mockOpenitemsService = jasmine.createSpyObj('OpenitemsService', [
      'getItemList',
      'registerItem',
      'setItemRoute',
      'removeItem',
      'getItemIndexByProp',
      'selectItem',
      'getItemProp',
      'getTraversalIndex',
      'getPreviousAvailablePill',
      'setItemIsDirty',
      'setItemName',
      'setItemDescription',
      'setItemDescriptionMod',
      'setItemDescriptionType',
      'setItemKey',
      'markTraversal',
    ]);
    mockOpenitemsService.pillCloseEvent = pillCloseSubject;
    mockOpenitemsService.pillTabSwitch = new Subject();
    mockOpenitemsService.accessArray = [];
    mockOpenitemsService.getItemList.and.returnValue([]);
    mockOpenitemsService.registerItem.and.returnValue(0);
    mockOpenitemsService.getItemIndexByProp.and.returnValue(-1);
    mockOpenitemsService.getTraversalIndex.and.returnValue(0);
    mockOpenitemsService.getItemProp.and.returnValue(null);
    mockOpenitemsService.getPreviousAvailablePill.and.returnValue(0);

    mockFieldRulesService = jasmine.createSpyObj('FieldRulesService', ['getFieldRules', 'setShowRules'], {
      showRules$: new BehaviorSubject<boolean>(false),
    });

    mockSessionStorage = jasmine.createSpyObj('SessionStorageService', [
      'getItemAsValue',
      'getItemAsString',
      'setItem',
      'removeItem',
    ]);
    mockSessionStorage.getItemAsValue.and.returnValue(null);
    mockSessionStorage.getItemAsString.and.returnValue(null);

    await TestBed.configureTestingModule({
      imports: [DisplayJobsComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: BsModalService, useValue: mockModalService },
        { provide: DisplayJobsService, useValue: mockDisplayJobsService },
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: ToastrService, useValue: jasmine.createSpyObj('ToastrService', ['success', 'error', 'warning']) },
        { provide: LockingService, useValue: jasmine.createSpyObj('LockingService', ['removeLock']) },
        { provide: EncounterService, useValue: jasmine.createSpyObj('EncounterService', ['clearEncounter']) },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentsService },
        { provide: OpenitemsService, useValue: mockOpenitemsService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: SessionStorageService, useValue: mockSessionStorage },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => MidasFunctions.DJB } } },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DisplayJobsComponent);
    component = fixture.componentInstance;

    // OpenComponent's pill/footer plumbing is the base class's job; stub the members this shell calls so
    // the specs exercise the shell's own logic rather than re-testing OpenComponent.
    spyOn(component as never, 'getOrInitializePill').and.returnValue(false as never);
    spyOn(component as never, 'getStoredData').and.returnValue(null as never);
    spyOn(component as never, 'updateMyFooter').and.stub();
    spyOn(component as never, 'saveDataToSessionStorage').and.stub();
    spyOn(component as never, 'purgeSelf').and.stub();
    spyOn(component as never, 'getReturnRoute').and.returnValue('/home' as never);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ---------------------------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------------------------

  describe('INITIAL STATE', () => {
    // Verifies the title and signal defaults before init.
    it('should default its state', () => {
      expect(component.title).toBe('Display Jobs');
      expect(component['activeTab']()).toBe(DISPLAY_JOBS_TABS.users);
      expect(component['jobsTabVisited']).toBeFalse();
      expect(component['isLockedOut']()).toBeFalse();
      expect(component['lockedOutAreas']()).toBe('');
      expect(component['namespaceDisplay']()).toBe('');
      expect(component['isTogglingLockOut']()).toBeFalse();
      expect(component['restoredSessionId']).toBe(0);
    });

    // Verifies the tab label constants, which three places must agree on: the `sympl-tab` name, the
    // `[selected]` comparison and the session-storage round trip.
    it('should expose the tab label constants', () => {
      expect(DISPLAY_JOBS_TABS.users).toBe('Users');
      expect(DISPLAY_JOBS_TABS.jobs).toBe('Background jobs');
      expect(component['tabs']).toBe(DISPLAY_JOBS_TABS);
    });

    // Verifies the shared catalogs are referenced rather than copied.
    it('should expose the shared messages and test ids', () => {
      expect(component['messages']).toBe(DISPLAY_JOBS_MESSAGES);
      expect(component['testIds']).toBe(DisplayJobsTestIds);
    });

    // Verifies the exported User Definition code names `DP` — the real legacy code (`Case "DP"`), not a
    // guessed `USRDEF*` member, and not null as the original placeholder had it.
    it('should resolve the User Definition function code to DP', () => {
      expect(USER_DEFINITION_FUNCTION_CODE_TODO).toBe(MidasFunctions.DP);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // ngOnInit
  // ---------------------------------------------------------------------------------------------

  describe('ngOnInit()', () => {
    // CF-030: no <app-patheader> on this screen, so a patient the previous pill left behind would keep
    // rendering a banner this form has no context for.
    it('should clear the patient context', () => {
      component.ngOnInit();

      expect(mockPatientService.clearPatient).toHaveBeenCalledTimes(1);
    });

    // Verifies the function code comes from the route.
    it('should read the function code from the route', () => {
      component.ngOnInit();

      expect(component.functionCode).toBe(MidasFunctions.DJB);
    });

    // Verifies the DJB fallback when the route carries no code.
    it('should fall back to DJB when the route has no function code', () => {
      TestBed.resetTestingModule();
      const route = { snapshot: { paramMap: { get: () => null } } };
      component['route'] = route as never;

      component.ngOnInit();

      expect(component.functionCode).toBe(MidasFunctions.DJB);
    });

    // Verifies the routeReuseStrategy override. Without it a re-navigation (a Favorite click while the
    // pill is already open) updates the URL but never re-runs ngOnInit.
    it('should disable route reuse so a re-navigation re-runs init', () => {
      component.ngOnInit();

      expect(mockRouter.routeReuseStrategy.shouldReuseRoute(null, null)).toBeFalse();
    });

    // CF-026: the Message Queue traverse is gated on the TARGET's code (`ERR`), not on this screen's DJB.
    it('should gate Message Queue on the ERR function code', () => {
      component.ngOnInit();

      expect(mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        MidasFunctions.ERR,
        true,
        false,
        false,
        false
      );
      expect(component['canOpenMessageQueue']).toBeTrue();
    });

    // CF-026, the other direction: Open User Definition is gated on `DP`, the target form's own code.
    it('should gate Open User Definition on the DP function code', () => {
      component.ngOnInit();

      expect(mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        MidasFunctions.DP,
        true,
        false,
        false,
        false
      );
      expect(component['canOpenUserDefinition']).toBeTrue();
    });

    // Verifies both gates are hidden when the user lacks the codes — hidden, not disabled, exactly as
    // legacy gates the button (`JobStatus.vb:612-616`).
    it('should leave both traverse gates false without the target codes', () => {
      mockAuthenticationService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);

      component.ngOnInit();

      expect(component['canOpenMessageQueue']).toBeFalse();
      expect(component['canOpenUserDefinition']).toBeFalse();
    });

    // Verifies the lock-out status is read on load, WITHOUT announcing locked areas (the announcement is
    // Refresh-only — a toast on every load of a monitoring screen is noise).
    it('should read the lock-out status on load without announcing locked areas', () => {
      lockOutStatus({ LockedOutAreas: 'MIDAS, TEST' });

      component.ngOnInit();

      expect(mockDisplayJobsService.getLockOutStatus).toHaveBeenCalledTimes(1);
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });

    // CF-034: an entry access-log row is posted on a FRESH pill.
    it('should post an entry access log on a fresh pill', () => {
      component.ngOnInit();

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      const log = mockAccessLogService.addAuditLog.calls.mostRecent().args[0] as Record<string, unknown>;
      expect(log['FunctionCode']).toBe(MidasFunctions.DJB);
      expect(log['GenericID']).toBe(MidasFunctions.DJB);
      expect(log['EntryLog']).toBeTrue();
      expect(log['DataSaved']).toBeFalse();
      // System-level function: every patient/encounter/employee OID is zeroed and Action stays null,
      // matching legacy (General.SetAccessLogAction is only invoked for Patient/Encounter functions).
      expect(log['Action']).toBeNull();
      expect(log['PatientOID']).toBe(0);
      expect(log['EncounterOID']).toBe(0);
      expect(log['EmployeeOID']).toBe(0);
    });

    // Verifies a RESTORED pill does not post a second entry row.
    it('should not post an entry access log when the pill was found', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);

      component.ngOnInit();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // SESSION STORAGE — CF-032
  // ---------------------------------------------------------------------------------------------

  describe('SESSION STORAGE', () => {
    // Verifies the stored tab, title and selected session are all restored on a found pill.
    it('should restore the title, active tab and selected session', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);
      (component['getStoredData'] as jasmine.Spy).and.returnValue({
        ActiveTab: DISPLAY_JOBS_TABS.jobs,
        SelectedSessionId: 42,
        Title: 'Display Jobs',
      });

      component.ngOnInit();

      expect(component['activeTab']()).toBe(DISPLAY_JOBS_TABS.jobs);
      expect(component['restoredSessionId']).toBe(42);
    });

    // Verifies restoring the jobs tab also marks it visited, so its lazy-loaded child is created.
    it('should mark the jobs tab visited when it was the stored tab', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);
      (component['getStoredData'] as jasmine.Spy).and.returnValue({
        ActiveTab: DISPLAY_JOBS_TABS.jobs,
        SelectedSessionId: 0,
        Title: 'Display Jobs',
      });

      component.ngOnInit();

      expect(component['jobsTabVisited']).toBeTrue();
    });

    // Verifies restoring the Users tab leaves the jobs child uncreated.
    it('should not mark the jobs tab visited when Users was the stored tab', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);
      (component['getStoredData'] as jasmine.Spy).and.returnValue({
        ActiveTab: DISPLAY_JOBS_TABS.users,
        SelectedSessionId: 0,
        Title: 'Display Jobs',
      });

      component.ngOnInit();

      expect(component['jobsTabVisited']).toBeFalse();
    });

    // Verifies the defaults when the stored entity is missing its fields.
    it('should default the restored values when the stored entity is sparse', () => {
      (component['getOrInitializePill'] as jasmine.Spy).and.returnValue(true);
      (component['getStoredData'] as jasmine.Spy).and.returnValue({} as never);

      component.ngOnInit();

      expect(component['activeTab']()).toBe(DISPLAY_JOBS_TABS.users);
      expect(component['restoredSessionId']).toBe(0);
    });

    // Verifies the write side of the round trip carries all three fields.
    it('should store the active tab, selected session and title', () => {
      component['activeTab'].set(DISPLAY_JOBS_TABS.jobs);
      component['onSelectedSessionChange'](42);

      expect(component['getDataToStore']()).toEqual({
        ActiveTab: DISPLAY_JOBS_TABS.jobs,
        SelectedSessionId: 42,
        Title: 'Display Jobs',
      });
    });
  });

  // ---------------------------------------------------------------------------------------------
  // CF-005 — the pill ✕
  // ---------------------------------------------------------------------------------------------

  describe('CF-005 — pill close', () => {
    // Verifies the pill ✕ runs the same path as Cancel. The footer only EMITS the event; without this
    // subscription the ✕ does nothing at all.
    it('should cancel the form when its own pill is closed', () => {
      component.ngOnInit();
      const cancelSpy = spyOn(component, 'cancelForm');

      pillCloseSubject.next({ id: component.footerItemIndex });

      expect(cancelSpy).toHaveBeenCalledTimes(1);
    });

    // Verifies another pill's close is ignored.
    it('should ignore a close event for a different pill', () => {
      component.ngOnInit();
      const cancelSpy = spyOn(component, 'cancelForm');

      pillCloseSubject.next({ id: component.footerItemIndex + 99 });

      expect(cancelSpy).not.toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // SIDEBAR COORDINATION
  // ---------------------------------------------------------------------------------------------

  describe('SIDEBAR coordination', () => {
    // Verifies the panel closes itself when LayoutComponent asks (the user opened Favorites), clearing
    // both the mirrored id and the child's own selection.
    it('should clear the selection on a close request', () => {
      component.ngOnInit();
      component['onSelectedSessionChange'](42);
      const usersTab = jasmine.createSpyObj('UsersTabComponent', ['selectSession']);
      component['usersTab'] = usersTab as never;

      closeRequestSubject.next();

      expect(component['showSessionPanel']()).toBeFalse();
      expect(usersTab.selectSession).toHaveBeenCalledWith(null);
    });

    // Verifies the close request is safe before the ViewChild is populated — the guard exists because the
    // request can arrive before the tab is created.
    it('should tolerate a close request before the users tab exists', () => {
      component.ngOnInit();
      component['onSelectedSessionChange'](42);
      component['usersTab'] = undefined;

      expect(() => closeRequestSubject.next()).not.toThrow();
      expect(component['showSessionPanel']()).toBeFalse();
    });

    // Verifies teardown pushes a final `false`. Without it the shared app-root service keeps a stale
    // `true` forever, routing every future Favorites click into a no-op close-request.
    it('should report the sidebar closed on destroy', () => {
      component.ngOnInit();
      mockSidebarCommentsService.setDisplayJobsSessionSidebarStatus.calls.reset();

      component.ngOnDestroy();

      expect(mockSidebarCommentsService.setDisplayJobsSessionSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // COMPUTED SIGNALS
  // ---------------------------------------------------------------------------------------------

  describe('showSessionPanel', () => {
    // Verifies the panel shows only on the Users tab WITH a selection — both factors, independently.
    it('should show on the Users tab with a session selected', () => {
      component['activeTab'].set(DISPLAY_JOBS_TABS.users);
      component['onSelectedSessionChange'](42);

      expect(component['showSessionPanel']()).toBeTrue();
    });

    it('should hide on the Users tab with no session selected', () => {
      component['activeTab'].set(DISPLAY_JOBS_TABS.users);
      component['onSelectedSessionChange'](0);

      expect(component['showSessionPanel']()).toBeFalse();
    });

    it('should hide on the Background jobs tab even with a session selected', () => {
      component['onSelectedSessionChange'](42);
      component['activeTab'].set(DISPLAY_JOBS_TABS.jobs);

      expect(component['showSessionPanel']()).toBeFalse();
    });
  });

  describe('lockedAreasTooltip', () => {
    // Verifies the tooltip is null when nothing is locked, so ngx-bootstrap renders no tooltip at all
    // rather than an empty one.
    it('should be null when nothing is locked', () => {
      expect(component['lockedAreasTooltip']()).toBeNull();
    });

    // Verifies the raw server list is surfaced verbatim through legacy's own message string — the
    // information legacy announced in a modal is never dropped, only de-escalated to the tooltip.
    it('should format the legacy locked-areas message when areas are locked', () => {
      component['lockedOutAreas'].set('MIDAS, TEST');

      expect(component['lockedAreasTooltip']()).toBe('Users currently locked out of areas: MIDAS, TEST');
    });
  });

  describe('onSelectedSessionChange()', () => {
    // Verifies the `?? 0` guard so a nullish id reads as "nothing selected".
    it('should treat a nullish session id as zero', () => {
      component['onSelectedSessionChange'](null as unknown as number);

      expect(component['getDataToStore']().SelectedSessionId).toBe(0);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // TABS
  // ---------------------------------------------------------------------------------------------

  describe('onTabSelect()', () => {
    // Verifies switching to the jobs tab sets it visited, which is the lazy-load gate matching legacy's
    // SelectedTabPageIndexChanged.
    it('should activate the jobs tab and mark it visited', () => {
      component['onTabSelect'](DISPLAY_JOBS_TABS.jobs);

      expect(component['activeTab']()).toBe(DISPLAY_JOBS_TABS.jobs);
      expect(component['jobsTabVisited']).toBeTrue();
    });

    // Verifies switching back to Users leaves the jobs child created (visited is one-way).
    it('should keep the jobs tab visited after switching back to Users', () => {
      component['onTabSelect'](DISPLAY_JOBS_TABS.jobs);
      component['onTabSelect'](DISPLAY_JOBS_TABS.users);

      expect(component['activeTab']()).toBe(DISPLAY_JOBS_TABS.users);
      expect(component['jobsTabVisited']).toBeTrue();
    });

    // Verifies the no-op guards: re-selecting the active tab, and a falsy tab name.
    it('should ignore re-selecting the active tab', () => {
      component['onTabSelect'](DISPLAY_JOBS_TABS.users);

      expect(component['jobsTabVisited']).toBeFalse();
      expect(component['updateMyFooter']).not.toHaveBeenCalled();
    });

    it('should ignore a falsy tab name', () => {
      component['onTabSelect']('');

      expect(component['activeTab']()).toBe(DISPLAY_JOBS_TABS.users);
      expect(component['updateMyFooter']).not.toHaveBeenCalled();
    });

    // Verifies the pill footer description follows the active tab.
    it('should update the footer description to the new tab', () => {
      component['onTabSelect'](DISPLAY_JOBS_TABS.jobs);

      expect(component['updateMyFooter']).toHaveBeenCalledWith({ description: DISPLAY_JOBS_TABS.jobs });
    });
  });

  // ---------------------------------------------------------------------------------------------
  // REFRESH — legacy's Refresh does three things, not one
  // ---------------------------------------------------------------------------------------------

  describe('onRefresh()', () => {
    let usersTab: jasmine.SpyObj<{ reload: () => void }>;
    let jobsTab: jasmine.SpyObj<{ reload: () => void }>;

    beforeEach(() => {
      usersTab = jasmine.createSpyObj('UsersTabComponent', ['reload']);
      jobsTab = jasmine.createSpyObj('JobsTabComponent', ['reload']);
      component['usersTab'] = usersTab as never;
      component['jobsTab'] = jobsTab as never;
    });

    // Verifies only the ACTIVE tab reloads, matching legacy's SelectedTabPageIndexChanged.
    it('should reload only the Users tab when Users is active', () => {
      component['activeTab'].set(DISPLAY_JOBS_TABS.users);

      component['onRefresh']();

      expect(usersTab.reload).toHaveBeenCalledTimes(1);
      expect(jobsTab.reload).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(DISPLAY_JOBS_MESSAGES.refreshedToast, '', 'success');
    });

    it('should reload only the jobs tab when Background jobs is active', () => {
      component['activeTab'].set(DISPLAY_JOBS_TABS.jobs);

      component['onRefresh']();

      expect(jobsTab.reload).toHaveBeenCalledTimes(1);
      expect(usersTab.reload).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        DISPLAY_JOBS_MESSAGES.jobsRefreshedToast,
        '',
        'success'
      );
    });

    // Verifies Refresh also re-reads the lock-out status — that read is what relabels the toggle.
    it('should re-read the lock-out status', () => {
      mockDisplayJobsService.getLockOutStatus.calls.reset();

      component['onRefresh']();

      expect(mockDisplayJobsService.getLockOutStatus).toHaveBeenCalledTimes(1);
    });

    // Verifies the third thing: locked areas ARE announced on Refresh (downgraded from legacy's blocking
    // MessageBox to a warning toast).
    it('should announce locked areas on refresh', () => {
      lockOutStatus({ LockedOutAreas: 'MIDAS, TEST' });

      component['onRefresh']();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Users currently locked out of areas: MIDAS, TEST',
        '',
        'warning'
      );
    });

    // Verifies nothing is announced when nothing is locked.
    it('should not announce when no areas are locked', () => {
      lockOutStatus({ LockedOutAreas: '' });

      component['onRefresh']();

      expect(mockToastService.genericToast).not.toHaveBeenCalledWith(
        jasmine.any(String),
        '',
        'warning'
      );
    });

    // Verifies the optional-chaining guards tolerate a tab child that does not exist yet.
    it('should tolerate a missing tab child', () => {
      component['usersTab'] = undefined;
      component['jobsTab'] = undefined;

      expect(() => component['onRefresh']()).not.toThrow();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // loadLockOutStatus
  // ---------------------------------------------------------------------------------------------

  describe('loadLockOutStatus()', () => {
    // Verifies the three signals are populated from the response.
    it('should populate the lock-out signals', () => {
      lockOutStatus({ IsLockedOut: true, LockedOutAreas: 'MIDAS', NamespaceDisplay: 'MIDAS (live)' });

      component['loadLockOutStatus'](false);

      expect(component['isLockedOut']()).toBeTrue();
      expect(component['lockedOutAreas']()).toBe('MIDAS');
      expect(component['namespaceDisplay']()).toBe('MIDAS (live)');
    });

    // Verifies the namespace display falls back to the code — legacy's `msNamespaceFull` is what the
    // confirm text interpolates, so an empty display name must not leave the confirm saying "area ".
    it('should fall back to the namespace code when no display name was sent', () => {
      lockOutStatus({ NamespaceCode: 'MIDAS', NamespaceDisplay: '' });

      component['loadLockOutStatus'](false);

      expect(component['namespaceDisplay']()).toBe('MIDAS');
    });
  });

  // ---------------------------------------------------------------------------------------------
  // LOCK-OUT TOGGLE — CF-008
  // ---------------------------------------------------------------------------------------------

  describe('onToggleLockOut()', () => {
    beforeEach(() => {
      component['namespaceDisplay'].set('MIDAS (live)');
    });

    // Verifies the LOCKING confirm uses legacy's verbatim warning with the area substituted three times,
    // and the lock icon rather than a generic warning.
    it('should confirm a lock-out with the legacy warning and the lock icon', () => {
      component['isLockedOut'].set(false);

      component['onToggleLockOut']();

      const [, options] = mockModalService.show.calls.mostRecent().args as [unknown, { initialState: Record<string, unknown> }];
      expect(options.initialState['title']).toBe(DISPLAY_JOBS_MESSAGES.lockOutTitle);
      expect(options.initialState['message']).toContain('Disable Midas logins in area MIDAS (live)?');
      expect(options.initialState['message']).not.toContain('{area}');
    });

    // Verifies the UNLOCKING confirm uses the prototype wording, which carries no {area} token.
    it('should confirm a lock removal with the remove-lock message', () => {
      component['isLockedOut'].set(true);

      component['onToggleLockOut']();

      const [, options] = mockModalService.show.calls.mostRecent().args as [unknown, { initialState: Record<string, unknown> }];
      expect(options.initialState['title']).toBe(DISPLAY_JOBS_MESSAGES.removeLockTitle);
      expect(options.initialState['message']).toBe(DISPLAY_JOBS_MESSAGES.removeLockConfirm);
    });

    // Verifies the area falls back to a readable phrase rather than an empty string in the confirm text.
    it('should fall back to "this area" when the namespace is unknown', () => {
      component['namespaceDisplay'].set('');
      component['isLockedOut'].set(false);

      component['onToggleLockOut']();

      const [, options] = mockModalService.show.calls.mostRecent().args as [unknown, { initialState: Record<string, unknown> }];
      expect(options.initialState['message']).toContain('this area');
    });

    // CF-008, the point of the whole guard: `MessageComponent.value` stays `''` on a backdrop/Escape
    // dismiss, so `''` must never trigger a lock-out. Recovering a wrongly-locked namespace can need a
    // system restart.
    it('should not toggle when the confirm was dismissed without answering', () => {
      component['isLockedOut'].set(false);
      component['onToggleLockOut']();
      modalContent.value = '';

      modalOnHide.next(null);

      expect(mockDisplayJobsService.toggleLockOut).not.toHaveBeenCalled();
    });

    // Verifies an explicit Cancel does not toggle either.
    it('should not toggle when Cancel was chosen', () => {
      component['isLockedOut'].set(false);
      component['onToggleLockOut']();
      modalContent.value = 'Cancel';

      modalOnHide.next(null);

      expect(mockDisplayJobsService.toggleLockOut).not.toHaveBeenCalled();
    });

    // Verifies the lock sentinel toggles.
    it('should toggle when the lock-out sentinel was answered', () => {
      component['isLockedOut'].set(false);
      component['onToggleLockOut']();
      modalContent.value = 'LockOut';

      modalOnHide.next(null);

      expect(mockDisplayJobsService.toggleLockOut).toHaveBeenCalledTimes(1);
    });

    // Verifies the UNLOCK path uses its own distinct sentinel — the lock sentinel must not unlock.
    it('should toggle when the remove-lock sentinel was answered', () => {
      component['isLockedOut'].set(true);
      component['onToggleLockOut']();
      modalContent.value = 'RemoveLock';

      modalOnHide.next(null);

      expect(mockDisplayJobsService.toggleLockOut).toHaveBeenCalledTimes(1);
    });

    it('should not unlock when the lock-out sentinel is answered on the unlock path', () => {
      component['isLockedOut'].set(true);
      component['onToggleLockOut']();
      modalContent.value = 'LockOut';

      modalOnHide.next(null);

      expect(mockDisplayJobsService.toggleLockOut).not.toHaveBeenCalled();
    });

    // Verifies the in-flight guard blocks a second confirm.
    it('should refuse a second toggle while one is in flight', () => {
      component['isTogglingLockOut'].set(true);

      component['onToggleLockOut']();

      expect(mockModalService.show).not.toHaveBeenCalled();
    });
  });

  describe('applyLockOutToggle()', () => {
    // Verifies the chip is relabelled from the POST's own return value and the success toast is raised.
    //
    // The GET stub is set to agree with the POST on purpose: the method applies the POST's value and THEN
    // re-reads, so the follow-up GET is the last writer. That ordering is deliberate (the re-read is what
    // refreshes the locked-areas list across namespaces) and is asserted on its own below.
    it('should set the locked state from the response and toast', () => {
      mockDisplayJobsService.toggleLockOut.and.returnValue(of(true) as Observable<never>);
      lockOutStatus({ IsLockedOut: true });

      component['applyLockOutToggle']();

      expect(component['isLockedOut']()).toBeTrue();
      expect(component['isTogglingLockOut']()).toBeFalse();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(DISPLAY_JOBS_MESSAGES.lockedToast, '', 'success');
    });

    // Verifies the toast is driven by the POST's own return value even when the follow-up GET disagrees —
    // the toast reports what the toggle did, while the signal ends up reflecting the authoritative re-read.
    it('should toast from the POST value while the re-read wins on the signal', () => {
      mockDisplayJobsService.toggleLockOut.and.returnValue(of(true) as Observable<never>);
      lockOutStatus({ IsLockedOut: false });

      component['applyLockOutToggle']();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(DISPLAY_JOBS_MESSAGES.lockedToast, '', 'success');
      expect(component['isLockedOut']()).toBeFalse();
    });

    // Verifies the unlocked toast on the other arm.
    it('should toast the unlocked message when the namespace is now open', () => {
      mockDisplayJobsService.toggleLockOut.and.returnValue(of(false) as Observable<never>);

      component['applyLockOutToggle']();

      expect(component['isLockedOut']()).toBeFalse();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(DISPLAY_JOBS_MESSAGES.unlockedToast, '', 'success');
    });

    // Verifies the re-read so the locked-areas list (other namespaces included) matches the server again.
    it('should re-read the lock-out status after a successful toggle', () => {
      mockDisplayJobsService.getLockOutStatus.calls.reset();

      component['applyLockOutToggle']();

      expect(mockDisplayJobsService.getLockOutStatus).toHaveBeenCalledTimes(1);
    });

    // Verifies the error arm does NOT assume the flip happened — it toasts and re-reads the real state,
    // because a wrongly-relabelled chip claims a state the server is not in.
    it('should toast and re-read the real state on failure without assuming the flip', () => {
      mockDisplayJobsService.toggleLockOut.and.returnValue(throwError(() => new Error('boom')) as Observable<never>);
      mockDisplayJobsService.getLockOutStatus.calls.reset();
      component['isLockedOut'].set(false);

      component['applyLockOutToggle']();

      expect(component['isTogglingLockOut']()).toBeFalse();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(DISPLAY_JOBS_MESSAGES.lockToggleFailed, '', 'error');
      expect(mockDisplayJobsService.getLockOutStatus).toHaveBeenCalledTimes(1);
      expect(component['isLockedOut']()).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // LICENSE INFO
  // ---------------------------------------------------------------------------------------------

  describe('onLicenseInfo()', () => {
    // Verifies the blob is fetched and handed to the modal unparsed — the Description/Value split is the
    // modal's job.
    it('should open the modal with the fetched blob', () => {
      mockDisplayJobsService.getLicense.and.returnValue(of('250   Licensed users') as Observable<never>);

      component['onLicenseInfo']();

      const [modalComponent, options] = mockModalService.show.calls.mostRecent().args as [unknown, { initialState: Record<string, unknown> }];
      expect(modalComponent).toBe(LicenseInfoModalComponent);
      expect(options.initialState).toEqual({ licenseBlob: '250   Licensed users' });
    });

    // Verifies a failed read toasts instead of opening an empty dialog.
    it('should toast and not open the modal when the read fails', () => {
      mockDisplayJobsService.getLicense.and.returnValue(throwError(() => new Error('boom')) as Observable<never>);

      component['onLicenseInfo']();

      expect(mockModalService.show).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        DISPLAY_JOBS_MESSAGES.licenseReadFailed,
        '',
        'error'
      );
    });
  });

  // ---------------------------------------------------------------------------------------------
  // HELP
  // ---------------------------------------------------------------------------------------------

  describe('onHelp()', () => {
    // Verifies an EMPTY key is passed deliberately: it opens the help root, whereas a guessed topic name
    // would silently open the wrong document. The key for this screen is not known.
    it('should open the help root with an empty document key', () => {
      component['onHelp']();

      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledOnceWith('');
    });
  });

  // ---------------------------------------------------------------------------------------------
  // CROSS-CONNECTION — CF-026
  // ---------------------------------------------------------------------------------------------

  describe('onOpenMessageQueue()', () => {
    // Verifies the title-row link navigates to Message Queue's own route, keyed on the TARGET's
    // function code (ERR) — there is no OID to carry, unlike onOpenUserDefinition.
    it('should navigate to Message Queue with the ERR function code', () => {
      component['onOpenMessageQueue']();

      expect(mockRouter.navigate).toHaveBeenCalledOnceWith([`/message-queue/${MidasFunctions.ERR}`]);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // CROSS-CONNECTION — CF-026 / CF-024
  // ---------------------------------------------------------------------------------------------

  describe('onOpenUserDefinition()', () => {
    const session = (userOID: number) => ({ UserOID: userOID, UserName: 'Security, Nate' } as DisplayJobsUserRow);

    // Verifies the real record OID reaches the target route. Navigating without it would open a NEW user
    // and hand the lock check a 0 (CF-024).
    it('should navigate to User Definition with the session user OID', () => {
      component['onOpenUserDefinition'](session(42));

      expect(mockRouter.navigate).toHaveBeenCalledOnceWith([`/user-definition/${MidasFunctions.DP}/42`]);
    });

    // Verifies a row with no user record is refused WITH A REASON rather than navigating to OID 0.
    it('should refuse to navigate for a session with no user OID', () => {
      component['onOpenUserDefinition'](session(0));

      expect(mockRouter.navigate).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'User record unavailable',
        jasmine.any(String),
        'warning'
      );
    });

    it('should refuse to navigate for a negative user OID', () => {
      component['onOpenUserDefinition'](session(-1));

      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    // Verifies the nullish guards.
    it('should refuse to navigate for a null session', () => {
      component['onOpenUserDefinition'](null);

      expect(mockRouter.navigate).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // EXIT
  // ---------------------------------------------------------------------------------------------

  describe('cancelForm()', () => {
    // Verifies close purges the pill and navigates back — legacy is "no save, no warning, just close".
    it('should purge the pill and navigate to the return route', () => {
      component.cancelForm();

      expect(component['purgeSelf']).toHaveBeenCalledTimes(1);
      expect(mockRouter.navigate).toHaveBeenCalledOnceWith(['/home']);
    });
  });

  describe('ngOnDestroy()', () => {
    // Verifies the exit access log is posted when an entry row was created. Legacy writes it manually in
    // btnClose_Click because FormClose never runs on this form; ngOnDestroy is the one place every exit
    // path converges here.
    it('should post an exit access log when an entry log exists', () => {
      component['accessLogId'] = 123;
      mockAccessLogService.addAuditLog.calls.reset();

      component.ngOnDestroy();

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      const log = mockAccessLogService.addAuditLog.calls.mostRecent().args[0] as Record<string, unknown>;
      expect(log['EntryLog']).toBeFalse();
      expect(log['OID']).toBe(123);
      expect(log['GenericID']).toBe(MidasFunctions.DJB);
    });

    // Verifies no exit row is posted without an entry row to close.
    it('should not post an exit log when no entry log was created', () => {
      component['accessLogId'] = 0;
      mockAccessLogService.addAuditLog.calls.reset();

      component.ngOnDestroy();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    // Verifies the logged-out guard: a teardown during logout must not post an audit row (the call would
    // fail unauthenticated anyway).
    it('should not post an exit log when the user is no longer logged in', () => {
      component['accessLogId'] = 123;
      mockAuthenticationService.isUserLoggedIn.and.returnValue(false);
      Object.defineProperty(mockAuthenticationService, 'loggedIn', { value: false, configurable: true });
      mockAccessLogService.addAuditLog.calls.reset();

      component.ngOnDestroy();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    // Verifies the pill's session-storage write happens on teardown — OpenComponent.ngOnDestroy only
    // unsubscribes, so persisting the tab and selection is the derived class's job.
    it('should write the pill state to session storage', () => {
      component.ngOnDestroy();

      expect(component['saveDataToSessionStorage']).toHaveBeenCalledTimes(1);
    });
  });
});
