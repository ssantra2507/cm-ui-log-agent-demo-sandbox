import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { Observable, Subject, of, throwError } from 'rxjs';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DisplayJobsService, DisplayJobsUser } from 'src/cm-services/system-management/display-jobs.service';
import { DISPLAY_JOBS_MESSAGES, DisplayJobsUserStatus } from '../display-jobs.model';
import { SendMessageModalComponent } from '../send-message-modal/send-message-modal.component';
import { UsersTabComponent } from './users-tab.component';
import { UsersTabTestIds } from './users-tab.testids';

/**
 * Display Jobs -> Users tab (legacy `JobStatus` tab 1, `lvUsers`). Owns the fetch, the row selection, the
 * detail panel and the two per-session actions.
 *
 * The behaviours with real consequences, all covered below:
 *   - **CF-008 on Terminate.** `MessageComponent.value` stays `''` when the dialog is dismissed with
 *     Escape or the backdrop, so the confirm must test a distinct non-empty sentinel. Treating "no answer"
 *     as "yes" would log a user out on an accidental Escape.
 *   - **Selection re-validated against the re-fetch.** A session that has logged out (or was just
 *     terminated) must drop the selection, not leave the panel offering Terminate on a dead session.
 *   - **Broadcast vs single-user scope.** `sessionId` stays 0 for a broadcast; `allUsers` carries intent.
 *   - **Empty vs unread grid** stay distinct (`loadFailed`).
 */
describe('UsersTabComponent', () => {
  let component: UsersTabComponent;
  let fixture: ComponentFixture<UsersTabComponent>;
  let displayJobsServiceMock: jasmine.SpyObj<DisplayJobsService>;
  let modalServiceMock: jasmine.SpyObj<BsModalService>;
  let toastServiceMock: jasmine.SpyObj<ToastNotificationService>;

  /** The fake modal ref `show()` hands back; `onHide` is what the terminate flow subscribes to. */
  let modalOnHide: Subject<unknown>;
  let modalContent: { value: string };

  const userFixture = (overrides: Partial<DisplayJobsUser> = {}): DisplayJobsUser => ({
    IPAddress: '10.0.0.1',
    IdleTime: 0,
    IdleTimeDisplay: '0 min',
    LoginTime: '08:00',
    Namespace: 'MIDAS',
    PID: '1344',
    Server: 'SRV01',
    SessionID: 1,
    UserCode: 'AAA',
    UserName: 'Aaa, User',
    UserOID: 10,
    Workstation: 'WS01',
    ...overrides,
  });

  /** Points `getUsers()` at a synchronous success emission. */
  const usersReturn = (users: DisplayJobsUser[], servers: string[] = ['SRV01']) =>
    displayJobsServiceMock.getUsers.and.returnValue(
      of({ NamespaceCode: 'MIDAS', NamespaceDisplay: 'MIDAS', Servers: servers, Users: users }) as Observable<never>
    );

  const terminateReturns = (result: { OK: boolean; ErrorMessage?: string }) =>
    displayJobsServiceMock.terminateSession.and.returnValue(
      of({ ErrorMessage: '', ...result }) as Observable<never>
    );

  beforeEach(async () => {
    displayJobsServiceMock = jasmine.createSpyObj<DisplayJobsService>('DisplayJobsService', [
      'getUsers',
      'terminateSession',
    ]);
    toastServiceMock = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', ['genericToast']);

    modalOnHide = new Subject<unknown>();
    modalContent = { value: '' };
    modalServiceMock = jasmine.createSpyObj<BsModalService>('BsModalService', ['show']);
    modalServiceMock.show.and.returnValue({
      content: modalContent,
      onHide: modalOnHide,
    } as unknown as BsModalRef);

    usersReturn([]);
    terminateReturns({ OK: true });

    await TestBed.configureTestingModule({
      imports: [UsersTabComponent],
      providers: [
        { provide: DisplayJobsService, useValue: displayJobsServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: ToastNotificationService, useValue: toastServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UsersTabComponent);
    component = fixture.componentInstance;
  });

  // ---------------------------------------------------------------------------------------------
  // INITIAL STATE
  // ---------------------------------------------------------------------------------------------

  describe('INITIAL STATE', () => {
    it('should create', () => {
      expect(component).toBeTruthy();
    });

    // Verifies the signal defaults. `loadFailed` false is what keeps the empty state reading as "none
    // logged in" rather than "read failed".
    it('should default its signals', () => {
      expect(component['rows']()).toEqual([]);
      expect(component['isLoading']()).toBeFalse();
      expect(component['loadFailed']()).toBeFalse();
      expect(component['selectedStatus']()).toBeNull();
      expect(component.selectedSession()).toBeNull();
      expect(component.isBusy()).toBeFalse();
    });

    // Verifies the restored-selection input defaults to "nothing selected".
    it('should default restoredSessionId to 0', () => {
      expect(component.restoredSessionId).toBe(0);
    });

    // Verifies the default sort matches the column the grid opens on.
    it('should default the sort to UserName ascending', () => {
      expect(component['sortField']()).toBe('UserName');
      expect(component['sortOrder']()).toBe(1);
    });

    // Verifies the shared catalogs are referenced rather than copied.
    it('should expose the shared enum, messages and test ids', () => {
      expect(component['statuses']).toBe(DisplayJobsUserStatus);
      expect(component['messages']).toBe(DISPLAY_JOBS_MESSAGES);
      expect(component['testIds']).toBe(UsersTabTestIds);
    });

    // Verifies the deprecated local copy stays false — the panel reads the SHELL's input, not this one,
    // and the field is kept only so its removal would be a decision rather than a silent drop.
    it('should keep the deprecated local canOpenUserDefinition false', () => {
      expect(component['canOpenUserDefinition']).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // RxJS / ASYNC — load
  // ---------------------------------------------------------------------------------------------

  describe('ngOnInit()', () => {
    // Verifies init fetches and projects every session through toUserRow, so the derived Status is present.
    it('should load the sessions and derive their status', () => {
      usersReturn([userFixture({ IdleTime: 5 }), userFixture({ SessionID: 2, IdleTime: 90 }), userFixture({ SessionID: 3, IdleTime: 300 })]);

      component.ngOnInit();

      const rows = component['rows']();
      expect(rows.length).toBe(3);
      expect(rows[0].status).toBe(DisplayJobsUserStatus.active);
      expect(rows[1].status).toBe(DisplayJobsUserStatus.idle);
      expect(rows[2].status).toBe(DisplayJobsUserStatus.inactive);
    });

    // Verifies the loading flag is cleared on success.
    it('should clear the loading flag on success', () => {
      component.ngOnInit();

      expect(component['isLoading']()).toBeFalse();
    });

    // Verifies a restored session id re-selects that row — but only after the fetch resolved.
    it('should re-select the restored session when it still exists', () => {
      usersReturn([userFixture({ SessionID: 1 }), userFixture({ SessionID: 2, UserName: 'Bbb, User' })]);
      component.restoredSessionId = 2;

      component.ngOnInit();

      expect(component.selectedSession()?.SessionID).toBe(2);
    });

    // Verifies a restored session that has since logged out does NOT leave the panel describing a row the
    // grid no longer has.
    it('should clear the selection when the restored session is gone', () => {
      usersReturn([userFixture({ SessionID: 1 })]);
      component.restoredSessionId = 99;

      component.ngOnInit();

      expect(component.selectedSession()).toBeNull();
    });

    // Verifies no selection is made when nothing was restored.
    it('should select nothing when no session was restored', () => {
      usersReturn([userFixture({ SessionID: 1 })]);
      component.restoredSessionId = 0;

      component.ngOnInit();

      expect(component.selectedSession()).toBeNull();
    });
  });

  describe('ERROR HANDLING', () => {
    beforeEach(() => {
      displayJobsServiceMock.getUsers.and.returnValue(throwError(() => new Error('boom')) as Observable<never>);
    });

    // Verifies the failure flag, the cleared rows and the dropped selection.
    it('should set loadFailed, clear the rows and clear the selection on error', () => {
      component.ngOnInit();

      expect(component['loadFailed']()).toBeTrue();
      expect(component['rows']()).toEqual([]);
      expect(component.selectedSession()).toBeNull();
      expect(component['isLoading']()).toBeFalse();
    });

    // Verifies the catalog's string is used for the toast.
    it('should raise an error toast with the catalog string', () => {
      component.ngOnInit();

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(DISPLAY_JOBS_MESSAGES.usersReadFailed, '', 'error');
    });

    // Verifies a later good reload clears the flag, so the error does not stick for the session.
    it('should clear loadFailed on a subsequent successful reload', () => {
      component.ngOnInit();
      expect(component['loadFailed']()).toBeTrue();

      usersReturn([userFixture()]);
      component.reload();

      expect(component['loadFailed']()).toBeFalse();
    });
  });

  describe('reload()', () => {
    // Verifies a refresh KEEPS the current selection when that session is still logged in.
    it('should keep the selection when the session still exists', () => {
      usersReturn([userFixture({ SessionID: 1 }), userFixture({ SessionID: 2 })]);
      component.ngOnInit();
      component.selectSession(component['rows']()[1]);

      component.reload();

      expect(component.selectedSession()?.SessionID).toBe(2);
    });

    // Verifies a refresh DROPS the selection when that session has gone — the re-fetch is the authority.
    it('should drop the selection when the session has logged out', () => {
      usersReturn([userFixture({ SessionID: 1 }), userFixture({ SessionID: 2 })]);
      component.ngOnInit();
      component.selectSession(component['rows']()[1]);

      usersReturn([userFixture({ SessionID: 1 })]);
      component.reload();

      expect(component.selectedSession()).toBeNull();
    });

    // Verifies reload with nothing selected asks for no selection.
    it('should select nothing when nothing was selected', () => {
      usersReturn([userFixture({ SessionID: 1 })]);
      component.ngOnInit();

      component.reload();

      expect(component.selectedSession()).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // COMPUTED SIGNALS
  // ---------------------------------------------------------------------------------------------

  describe('COMPUTED SIGNALS', () => {
    beforeEach(() => {
      usersReturn([
        userFixture({ SessionID: 1, IdleTime: 5 }),
        userFixture({ SessionID: 2, IdleTime: 10 }),
        userFixture({ SessionID: 3, IdleTime: 90 }),
        userFixture({ SessionID: 4, IdleTime: 300 }),
      ]);
      component.ngOnInit();
    });

    // Verifies each bucket count, which is what the summary cards show.
    it('should count each status bucket', () => {
      expect(component['activeCount']()).toBe(2);
      expect(component['idleCount']()).toBe(1);
      expect(component['inactiveCount']()).toBe(1);
    });

    // Verifies all counts are 0 for an empty grid.
    it('should report zero counts for an empty grid', () => {
      usersReturn([]);
      component.reload();

      expect(component['activeCount']()).toBe(0);
      expect(component['idleCount']()).toBe(0);
      expect(component['inactiveCount']()).toBe(0);
    });

    // Verifies filteredRows returns EVERY row with no filter (the null branch).
    it('should return every row when no filter is set', () => {
      expect(component['selectedStatus']()).toBeNull();
      expect(component['filteredRows']().length).toBe(4);
    });

    // Verifies filteredRows narrows to the selected bucket.
    it('should narrow the rows to the selected bucket', () => {
      component['onCardClick'](DisplayJobsUserStatus.active);

      expect(component['filteredRows']().length).toBe(2);
      expect(component['filteredRows']().every((row) => row.status === DisplayJobsUserStatus.active)).toBeTrue();
    });

    // Verifies a bucket with no members filters to an empty list rather than falling back to everything.
    it('should return an empty list for a bucket with no members', () => {
      usersReturn([userFixture({ SessionID: 1, IdleTime: 5 })]);
      component.reload();
      component['onCardClick'](DisplayJobsUserStatus.inactive);

      expect(component['filteredRows']()).toEqual([]);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // SELECTION
  // ---------------------------------------------------------------------------------------------

  describe('selectSession()', () => {
    // Verifies the selection is reported up so it survives a pill switch.
    it('should emit the selected session id', () => {
      const spy = jasmine.createSpy('selectedSessionChange');
      component.selectedSessionChange.subscribe(spy);

      component.selectSession(userFixture({ SessionID: 5 }) as never);

      expect(spy).toHaveBeenCalledOnceWith(5);
    });

    // Verifies clearing emits 0 rather than null/undefined, which is what the stored shape expects.
    it('should emit 0 when the selection is cleared', () => {
      const spy = jasmine.createSpy('selectedSessionChange');
      component.selectedSessionChange.subscribe(spy);

      component.selectSession(null);

      expect(spy).toHaveBeenCalledOnceWith(0);
      expect(component.selectedSession()).toBeNull();
    });
  });

  describe('onRowClick()', () => {
    beforeEach(() => {
      usersReturn([userFixture({ SessionID: 1 }), userFixture({ SessionID: 2 })]);
      component.ngOnInit();
    });

    // Verifies clicking an unselected row selects it.
    it('should select an unselected row', () => {
      component['onRowClick'](component['rows']()[0]);

      expect(component.selectedSession()?.SessionID).toBe(1);
    });

    // Verifies clicking the SELECTED row again clears it — the panel can be closed from the grid too.
    it('should clear the selection when the selected row is clicked again', () => {
      component['onRowClick'](component['rows']()[0]);
      component['onRowClick'](component['rows']()[0]);

      expect(component.selectedSession()).toBeNull();
    });

    // Verifies clicking a different row switches rather than clears.
    it('should switch the selection to a different row', () => {
      component['onRowClick'](component['rows']()[0]);
      component['onRowClick'](component['rows']()[1]);

      expect(component.selectedSession()?.SessionID).toBe(2);
    });
  });

  // ---------------------------------------------------------------------------------------------
  // FILTER CARDS
  // ---------------------------------------------------------------------------------------------

  describe('onCardClick() / clearFilter()', () => {
    // Verifies a card applies its bucket.
    it('should apply the clicked bucket', () => {
      component['onCardClick'](DisplayJobsUserStatus.idle);

      expect(component['selectedStatus']()).toBe(DisplayJobsUserStatus.idle);
    });

    // Verifies clicking the active card clears the filter (D-20's toggle behaviour).
    it('should clear the filter when the active card is clicked again', () => {
      component['onCardClick'](DisplayJobsUserStatus.idle);
      component['onCardClick'](DisplayJobsUserStatus.idle);

      expect(component['selectedStatus']()).toBeNull();
    });

    // Verifies clicking a different card switches the bucket rather than clearing.
    it('should switch to a different bucket', () => {
      component['onCardClick'](DisplayJobsUserStatus.idle);
      component['onCardClick'](DisplayJobsUserStatus.active);

      expect(component['selectedStatus']()).toBe(DisplayJobsUserStatus.active);
    });

    // Verifies the explicit clear.
    it('should clear the filter outright', () => {
      component['onCardClick'](DisplayJobsUserStatus.inactive);

      component['clearFilter']();

      expect(component['selectedStatus']()).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // MESSAGE ACTIONS — the scope split
  // ---------------------------------------------------------------------------------------------

  describe('onMessageUser()', () => {
    // Verifies the dialog opens with the single-user scope and the row's own id and name.
    it('should open the dialog scoped to the selected session', () => {
      component['onMessageUser'](userFixture({ SessionID: 77, UserName: 'Security, Nate' }) as never);

      expect(modalServiceMock.show).toHaveBeenCalledTimes(1);
      const [modalComponent, options] = modalServiceMock.show.calls.mostRecent().args as [unknown, { initialState: Record<string, unknown> }];
      expect(modalComponent).toBe(SendMessageModalComponent);
      expect(options.initialState).toEqual({
        allUsers: false,
        sessionId: 77,
        userName: 'Security, Nate',
        server: '',
      });
    });

    // Verifies the guard: no dialog without a positive session id, so a broadcast can never be reached
    // through the single-user affordance.
    it('should not open the dialog without a session id', () => {
      component['onMessageUser'](userFixture({ SessionID: 0 }) as never);

      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should not open the dialog for a null row', () => {
      component['onMessageUser'](null);

      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });
  });

  describe('onMessageAllUsers()', () => {
    // Verifies the broadcast scope: `allUsers` true and `sessionId` left at 0, so a defaulted id can never
    // *become* a broadcast by accident — the flag carries the intent.
    it('should open the dialog as a broadcast with a zero session id', () => {
      usersReturn([userFixture()], ['SRV01']);
      component.ngOnInit();

      component['onMessageAllUsers']();

      const [, options] = modalServiceMock.show.calls.mostRecent().args as [unknown, { initialState: Record<string, unknown> }];
      expect(options.initialState['allUsers']).toBeTrue();
      expect(options.initialState['sessionId']).toBe(0);
      expect(options.initialState['userName']).toBe('');
    });

    // Verifies the server is scoped only when the namespace has EXACTLY one — the only unambiguous case.
    it('should scope the broadcast when there is exactly one server', () => {
      usersReturn([userFixture()], ['SRV01']);
      component.ngOnInit();

      component['onMessageAllUsers']();

      const [, options] = modalServiceMock.show.calls.mostRecent().args as [unknown, { initialState: Record<string, unknown> }];
      expect(options.initialState['server']).toBe('SRV01');
    });

    // Verifies several servers leave the scope to the server's own "all" (D-18).
    it('should not scope the broadcast when there are several servers', () => {
      usersReturn([userFixture()], ['SRV01', 'SRV02']);
      component.ngOnInit();

      component['onMessageAllUsers']();

      const [, options] = modalServiceMock.show.calls.mostRecent().args as [unknown, { initialState: Record<string, unknown> }];
      expect(options.initialState['server']).toBe('');
    });

    // Verifies no servers also leaves the scope unset.
    it('should not scope the broadcast when there are no servers', () => {
      usersReturn([userFixture()], []);
      component.ngOnInit();

      component['onMessageAllUsers']();

      const [, options] = modalServiceMock.show.calls.mostRecent().args as [unknown, { initialState: Record<string, unknown> }];
      expect(options.initialState['server']).toBe('');
    });
  });

  // ---------------------------------------------------------------------------------------------
  // TERMINATE — CF-008
  // ---------------------------------------------------------------------------------------------

  describe('onTerminateSession()', () => {
    const row = () => userFixture({ SessionID: 77, UserName: 'Security, Nate' }) as never;

    // Verifies the confirm dialog is opened with the warning icon and the recipient's name substituted.
    it('should open the confirm dialog naming the session owner', () => {
      component['onTerminateSession'](row());

      expect(modalServiceMock.show).toHaveBeenCalledTimes(1);
      const [modalComponent, options] = modalServiceMock.show.calls.mostRecent().args as [unknown, { initialState: Record<string, unknown> }];
      expect(modalComponent).toBe(MessageComponent);
      expect(options.initialState['title']).toBe(DISPLAY_JOBS_MESSAGES.terminateTitle);
      expect(options.initialState['message']).toBe('Security, Nate will be logged out immediately. Their account will not be affected.');
    });

    // Verifies the guards: no confirm without a session id, and none while a terminate is already running.
    it('should not open the dialog without a session id', () => {
      component['onTerminateSession'](userFixture({ SessionID: 0 }) as never);

      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should not open the dialog for a null row', () => {
      component['onTerminateSession'](null);

      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    it('should not open the dialog while already busy', () => {
      component.isBusy.set(true);

      component['onTerminateSession'](row());

      expect(modalServiceMock.show).not.toHaveBeenCalled();
    });

    // CF-008, the whole point: a dialog dismissed with Escape/backdrop leaves `value` as `''`, and that
    // must NOT terminate. This is the test that would have caught "no answer" being read as "yes".
    it('should not terminate when the dialog was dismissed without answering', () => {
      component['onTerminateSession'](row());
      modalContent.value = '';
      modalOnHide.next(null);

      expect(displayJobsServiceMock.terminateSession).not.toHaveBeenCalled();
    });

    // Verifies an explicit Cancel does not terminate either.
    it('should not terminate when Cancel was chosen', () => {
      component['onTerminateSession'](row());
      modalContent.value = 'Cancel';
      modalOnHide.next(null);

      expect(displayJobsServiceMock.terminateSession).not.toHaveBeenCalled();
    });

    // Verifies the confirm sentinel DOES terminate, with the row's session id.
    it('should terminate when the confirm sentinel was answered', () => {
      component['onTerminateSession'](row());
      modalContent.value = 'Terminate';
      modalOnHide.next(null);

      expect(displayJobsServiceMock.terminateSession).toHaveBeenCalledOnceWith(77);
    });
  });

  describe('terminate() — result handling', () => {
    const confirmTerminate = () => {
      component['onTerminateSession'](userFixture({ SessionID: 77, UserName: 'Security, Nate' }) as never);
      modalContent.value = 'Terminate';
      modalOnHide.next(null);
    };

    // Verifies a success toasts the owner's name and clears the busy flag.
    it('should toast the owner and clear busy on success', () => {
      terminateReturns({ OK: true });

      confirmTerminate();

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'Session for Security, Nate has been terminated.',
        '',
        'success'
      );
      expect(component.isBusy()).toBeFalse();
    });

    // Verifies the list is RE-READ after a successful terminate rather than the row being removed locally:
    // the flag is a *request* to the session, and only the server knows whether it is gone yet.
    it('should re-read the session list after a successful terminate', () => {
      terminateReturns({ OK: true });
      component.ngOnInit();
      displayJobsServiceMock.getUsers.calls.reset();

      confirmTerminate();

      expect(displayJobsServiceMock.getUsers).toHaveBeenCalledTimes(1);
      expect(component.selectedSession()).toBeNull();
    });

    // CF-008 again: `OK` is the only success signal. An `OK: false` with an EMPTY message must still be a
    // failure, with a fallback string rather than an empty toast.
    it('should treat OK false with an empty error as a failure and use the fallback text', () => {
      terminateReturns({ OK: false, ErrorMessage: '' });

      confirmTerminate();

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith(
        'The session could not be terminated.',
        '',
        'error'
      );
    });

    // Verifies the server's own message is preferred when present.
    it('should surface the server error message when present', () => {
      terminateReturns({ OK: false, ErrorMessage: 'Session already gone.' });

      confirmTerminate();

      expect(toastServiceMock.genericToast).toHaveBeenCalledWith('Session already gone.', '', 'error');
    });

    // Verifies a failure does NOT re-read the list — nothing changed server-side.
    it('should not re-read the list after a failed terminate', () => {
      terminateReturns({ OK: false, ErrorMessage: 'Nope.' });
      component.ngOnInit();
      displayJobsServiceMock.getUsers.calls.reset();

      confirmTerminate();

      expect(displayJobsServiceMock.getUsers).not.toHaveBeenCalled();
    });

    // Verifies the busy flag is cleared even on failure, so the panel's actions come back.
    it('should clear the busy flag on failure', () => {
      terminateReturns({ OK: false, ErrorMessage: 'Nope.' });

      confirmTerminate();

      expect(component.isBusy()).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------------------------
  // GRID PLUMBING
  // ---------------------------------------------------------------------------------------------

  describe('trackBySessionId()', () => {
    // Verifies rows are keyed on SessionID so a re-fetch does not rebuild every row (and the selection
    // survives the diff).
    it('should key a row on its session id', () => {
      expect(component['trackBySessionId'](0, userFixture({ SessionID: 42 }) as never)).toBe(42);
    });

    // Verifies the index fallback for a null row — `?? index`, not `|| index`, so session 0 is not
    // silently swapped for the index.
    it('should fall back to the index for a null row', () => {
      expect(component['trackBySessionId'](3, null)).toBe(3);
    });
  });

  describe('onSort()', () => {
    // Verifies the sort signals track the grid event, since the header icons are driven from them.
    it('should record the sorted field and order', () => {
      component['onSort']({ field: 'IdleTime', order: -1 });

      expect(component['sortField']()).toBe('IdleTime');
      expect(component['sortOrder']()).toBe(-1);
    });

    it('should record an ascending sort', () => {
      component['onSort']({ field: 'Namespace', order: 1 });

      expect(component['sortField']()).toBe('Namespace');
      expect(component['sortOrder']()).toBe(1);
    });
  });
});
