import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EventEmitter } from '@angular/core';
import { NgxSpinnerService } from 'ngx-spinner';
import { BehaviorSubject, EMPTY, of, Subject, throwError } from 'rxjs';
import moment from 'moment';
import { MessageBoardComponent } from './message-board.component';
import { MessageBoardService } from 'src/cm-services/message-board/message-board.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService, CoreService, PatientService, OpenitemsService } from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { HelpService } from 'src/cm-help/service/help.service';

describe('MessageBoardComponent', () => {
  let component: MessageBoardComponent;
  let fixture: ComponentFixture<MessageBoardComponent>;
  let mockMessageBoardService: jasmine.SpyObj<MessageBoardService>;
  let mockSidebarCommentService: any;
  let sidebarStatus: BehaviorSubject<boolean>;
  let messageBoardSaved: Subject<void>;
  let messageBoardCloseDeclined: Subject<void>;
  let messageBoardDirtyChanged: Subject<boolean>;
  let mockAuthService: any;
  let mockPatientService: any;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockOpenItems: any;
  let mockAccessLogService: any;
  let mockCoreService: any;
  let mockSpinner: jasmine.SpyObj<NgxSpinnerService>;
  let mockLoaderService: { isLoading: BehaviorSubject<boolean> };

  const mockDefinitions = {
    Definitions: [
      {
        ReferenceID: 1,
        Subject: 'Test Message 1',
        EndDate: '12/31/2026',
        EndTime: '23:59',
        From: { OID: 100, Name: 'Admin' },
        SendToAll: true,
      },
      {
        ReferenceID: 2,
        Subject: 'Test Message 2',
        EndDate: '11/30/2026',
        EndTime: '17:00',
        From: { OID: 200, Name: 'Smith, J' },
        SendToAll: false,
      },
    ],
  };

  beforeEach(async () => {
    mockMessageBoardService = jasmine.createSpyObj('MessageBoardService', [
      'getMessageBoardDefinitions',
      'deleteMessageBoardMessages',
      'getMessageBoardRecipient',
      'setupMessageBoardRecipientDLU',
    ]);
    sidebarStatus = new BehaviorSubject<boolean>(false);
    messageBoardSaved = new Subject<void>();
    messageBoardCloseDeclined = new Subject<void>();
    messageBoardDirtyChanged = new Subject<boolean>();
    mockSidebarCommentService = {
      showMessageBoardSidebar: sidebarStatus,
      messageBoardSaved$: messageBoardSaved.asObservable(),
      messageBoardCloseDeclined$: messageBoardCloseDeclined.asObservable(),
      messageBoardDirtyChanged$: messageBoardDirtyChanged.asObservable(),
      getMessageBoardSidebarStatus: jasmine
        .createSpy('getMessageBoardSidebarStatus')
        .and.callFake(() => sidebarStatus.asObservable()),
      setMessageBoardSidebarStatus: jasmine
        .createSpy('setMessageBoardSidebarStatus')
        .and.callFake((state: boolean) => sidebarStatus.next(state)),
      setMessageBoardDetails: jasmine.createSpy('setMessageBoardDetails'),
      requestCloseMessageBoardSidebar: jasmine.createSpy('requestCloseMessageBoardSidebar'),
      notifyMessageBoardSaved: jasmine.createSpy('notifyMessageBoardSaved'),
      notifyMessageBoardCloseDeclined: jasmine.createSpy('notifyMessageBoardCloseDeclined'),
      setMessageBoardFormSnapshot: jasmine.createSpy('setMessageBoardFormSnapshot'),
      getMessageBoardFormSnapshot: jasmine.createSpy('getMessageBoardFormSnapshot').and.returnValue(null),
      clearMessageBoardFormSnapshot: jasmine.createSpy('clearMessageBoardFormSnapshot'),
    };

    mockAuthService = {
      getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 100 }),
      hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFunctionOrWorklistFunctionSecurity').and.returnValue(true),
      isAppModeCM: jasmine.createSpy('isAppModeCM').and.returnValue(true),
      isUserLoggedIn: jasmine.createSpy('isUserLoggedIn').and.returnValue(true),
      loggedIn: true,
    };
    mockPatientService = {
      clearPatient: jasmine.createSpy('clearPatient'),
    };
    mockAccessLogService = {
      addAuditLog: jasmine.createSpy('addAuditLog').and.returnValue(of(42)),
    };
    mockCoreService = {
      getFunctionDefn: jasmine
        .createSpy('getFunctionDefn')
        .and.returnValue(of({ Code: 'MBME', LogAccessEntryGenerically: true, LogAccessExitGenerically: true })),
    };
    mockModalService = jasmine.createSpyObj('BsModalService', ['show']);
    mockModalService.onHidden = new EventEmitter<any>();
    mockRouter = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']);
    (mockRouter as any).currentNavigation = jasmine.createSpy().and.returnValue(null);
    (mockRouter as any).routeReuseStrategy = { shouldReuseRoute: () => true };

    mockOpenItems = {
      getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(5),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      removeItem: jasmine.createSpy('removeItem'),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
      selectItem: jasmine.createSpy('selectItem'),
      pillCloseEvent: new Subject(),
      getItemByProp: jasmine.createSpy('getItemByProp'),
      getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(-1),
      getItemProp: jasmine.createSpy('getItemProp'),
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      setItemName: jasmine.createSpy('setItemName'),
      setItemDescription: jasmine.createSpy('setItemDescription'),
      getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
      initializeItemList: jasmine.createSpy('initializeItemList'),
      accessArray: [],
      markTraversal: jasmine.createSpy('markTraversal'),
    };

    mockSpinner = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide', 'getSpinner']);
    mockSpinner.getSpinner.and.returnValue(EMPTY);
    mockLoaderService = { isLoading: new BehaviorSubject<boolean>(false) };

    mockMessageBoardService.getMessageBoardDefinitions.and.returnValue(of(mockDefinitions));
    mockMessageBoardService.deleteMessageBoardMessages.and.returnValue(of(true));
    mockMessageBoardService.getMessageBoardRecipient.and.returnValue(of(null));

    await TestBed.configureTestingModule({
      imports: [MessageBoardComponent],
      providers: [
        { provide: MessageBoardService, useValue: mockMessageBoardService },
        { provide: SidebarCommentsService, useValue: mockSidebarCommentService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: CoreService, useValue: mockCoreService },
        { provide: LoaderService, useValue: mockLoaderService },
        { provide: NgxSpinnerService, useValue: mockSpinner },
        { provide: BsModalService, useValue: mockModalService },
        { provide: Router, useValue: mockRouter },
        { provide: OpenitemsService, useValue: mockOpenItems },
        {
          provide: HelpService,
          useValue: { loadHelpDocument: jasmine.createSpy('loadHelpDocument') },
        },
        {
          provide: SessionStorageService,
          useValue: {
            getItem: jasmine.createSpy('getItem'),
            getItemAsValue: jasmine.createSpy('getItemAsValue'),
            getItemAsString: jasmine.createSpy('getItemAsString'),
            setItem: jasmine.createSpy('setItem'),
            removeItem: jasmine.createSpy('removeItem'),
          },
        },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ FunctionCode: 'MBALL' }) },
          },
        },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      // CmCoreModule's ModalModule.forRoot() shadows the BsModalService provider above.
      .overrideProvider(BsModalService, { useValue: mockModalService })
      .compileComponents();

    fixture = TestBed.createComponent(MessageBoardComponent);
    component = fixture.componentInstance;
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // INITIAL STATE
  // ─────────────────────────────────────────────────────────────────────────────
  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should default selectedFilter to all before ngOnInit narrows it for non-MBALL users', () => {
      expect(component.selectedFilter()).toBe('all');
    });

    it('should default includeExpired to false', () => {
      expect(component.includeExpired()).toBeFalse();
    });

    it('should default searchText to empty', () => {
      expect(component.searchInputValue()).toBe('');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // ngOnInit
  // ─────────────────────────────────────────────────────────────────────────────
  describe('ngOnInit', () => {
    it('should call clearPatient on init (CF-030)', () => {
      fixture.detectChanges();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    it('should check MBALL security on init using the auth-functions-only overload (mirrors legacy HasFunctionSecurity)', () => {
      fixture.detectChanges();
      // checkAuth=true, checkWorklist=false, checkEditFromView=false, moduleFunction=false
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith(
        'MBALL',
        true,
        false,
        false,
        false
      );
    });

    it('should load messages on init', () => {
      fixture.detectChanges();
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalled();
    });

    it('should set hasMBALL to true for users with MBALL', () => {
      fixture.detectChanges();
      expect(component.hasMBALL()).toBeTrue();
    });

    it('should set hasMBALL to false for users without MBALL', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      fixture.detectChanges();
      expect(component.hasMBALL()).toBeFalse();
    });

    it('should never request getAll=true on init for users without MBALL (API returns 401 for that scope)', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      fixture.detectChanges();
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalledWith(
        false, false, false
      );
      expect(mockMessageBoardService.getMessageBoardDefinitions).not.toHaveBeenCalledWith(
        true, jasmine.anything(), jasmine.anything()
      );
    });

    it('should request getAll=true on init for users with MBALL', () => {
      fixture.detectChanges();
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalledWith(
        true, false, false
      );
    });

    it('should populate messages after successful load', () => {
      fixture.detectChanges();
      expect(component.messages().length).toBe(2);
    });

    it('should handle empty response', () => {
      mockMessageBoardService.getMessageBoardDefinitions.and.returnValue(of(null));
      fixture.detectChanges();
      expect(component.messages()).toEqual([]);
    });

    it('should handle load error', () => {
      mockMessageBoardService.getMessageBoardDefinitions.and.returnValue(
        throwError(() => new Error('Load error'))
      );
      fixture.detectChanges();
      expect(component.messages()).toEqual([]);
      expect(component.isLoading()).toBeFalse();
    });

    it('should reload messages when messageBoardSaved$ emits', () => {
      fixture.detectChanges();
      mockMessageBoardService.getMessageBoardDefinitions.calls.reset();
      messageBoardSaved.next();
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalled();
    });

    it('should update pill dirty state when messageBoardDirtyChanged$ emits', () => {
      fixture.detectChanges();
      messageBoardDirtyChanged.next(true);
      expect(mockOpenItems.setItemIsDirty).toHaveBeenCalledWith(
        component.footerItemIndex,
        true
      );
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // isExpired
  // ─────────────────────────────────────────────────────────────────────────────
  describe('isExpired', () => {
    it('should return false when message is null', () => {
      expect(component.isExpired(null as any)).toBeFalse();
    });

    it('should return false when EndDate is absent', () => {
      expect(component.isExpired({} as any)).toBeFalse();
    });

    it('should return true when EndDate is in the past (M/d/yyyy)', () => {
      expect(component.isExpired({ EndDate: '1/1/2020' } as any)).toBeTrue();
    });

    it('should combine EndDate and EndTime — expired when the time earlier today has passed', () => {
      const past = new Date(Date.now() - 60 * 60 * 1000); // 1 hour ago
      const endDate = `${past.getMonth() + 1}/${past.getDate()}/${past.getFullYear()}`;
      const endTime = moment(past).format('h:mm A');
      expect(component.isExpired({ EndDate: endDate, EndTime: endTime } as any)).toBeTrue();
    });

    it('should combine EndDate and EndTime — not expired when the time later today has not passed', () => {
      const future = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now
      const endDate = `${future.getMonth() + 1}/${future.getDate()}/${future.getFullYear()}`;
      const endTime = moment(future).format('h:mm A');
      expect(component.isExpired({ EndDate: endDate, EndTime: endTime } as any)).toBeFalse();
    });

    it('should return false when EndDate is in the future', () => {
      expect(component.isExpired({ EndDate: '12/31/2099', EndTime: '11:59 PM' } as any)).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // formatTime
  // ─────────────────────────────────────────────────────────────────────────────
  describe('formatTime', () => {
    it('should return empty string for undefined', () => {
      expect(component.formatTime(undefined)).toBe('');
    });

    it('should return empty string for empty string', () => {
      expect(component.formatTime('')).toBe('');
    });

    it('should return as-is when already contains AM', () => {
      expect(component.formatTime('9:30 AM')).toBe('9:30 AM');
    });

    it('should return as-is when already contains PM', () => {
      expect(component.formatTime('5:30 PM')).toBe('5:30 PM');
    });

    it('should return as-is when contains lowercase am', () => {
      expect(component.formatTime('9:30 am')).toBe('9:30 am');
    });

    it('should return as-is when contains lowercase pm', () => {
      expect(component.formatTime('5:30 pm')).toBe('5:30 pm');
    });

    it('should convert 24h morning time (08:30) to 8:30 AM', () => {
      expect(component.formatTime('08:30')).toBe('8:30 AM');
    });

    it('should convert midnight (00:30) to 12:30 AM', () => {
      expect(component.formatTime('00:30')).toBe('12:30 AM');
    });

    it('should convert noon (12:00) to 12:00 PM', () => {
      expect(component.formatTime('12:00')).toBe('12:00 PM');
    });

    it('should convert afternoon hour (13:45) to 1:45 PM', () => {
      expect(component.formatTime('13:45')).toBe('1:45 PM');
    });

    it('should return as-is when input has no colon separator', () => {
      expect(component.formatTime('1730')).toBe('1730');
    });

    it('should handle HH:mm:ss format using only HH and mm', () => {
      expect(component.formatTime('14:30:00')).toBe('2:30 PM');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // filteredMessages (computed)
  // ─────────────────────────────────────────────────────────────────────────────
  describe('filteredMessages', () => {
    beforeEach(() => fixture.detectChanges());

    it('should return all messages when search is empty', () => {
      expect(component.filteredMessages().length).toBe(2);
    });

    it('should filter messages by subject when search term is set', () => {
      component.searchInputValue.set('Message 1');
      expect(component.filteredMessages().length).toBe(1);
      expect(component.filteredMessages()[0].Subject).toBe('Test Message 1');
    });

    it('should be case-insensitive when filtering', () => {
      component.searchInputValue.set('test message');
      expect(component.filteredMessages().length).toBe(2);
    });

    it('should trim whitespace from search term', () => {
      component.searchInputValue.set('  Message 2  ');
      expect(component.filteredMessages().length).toBe(1);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // customSort
  // ─────────────────────────────────────────────────────────────────────────────
  describe('customSort', () => {
    beforeEach(() => {
      fixture.detectChanges();
      component.messages.set([
        { Subject: 'Beta', EndDate: '9/15/2026', From: { OID: 1, Name: 'Admin' } } as any,
        { Subject: 'Alpha', EndDate: '12/1/2026', From: { OID: 2, Name: 'Baker' } } as any,
        { Subject: 'Gamma', EndDate: null, From: null } as any,
      ]);
    });

    it('should sort by string field ascending', () => {
      component.customSort({ field: 'Subject', order: 1 } as any);
      expect(component.messages().map(m => m.Subject)).toEqual(['Alpha', 'Beta', 'Gamma']);
    });

    it('should sort by string field descending', () => {
      component.customSort({ field: 'Subject', order: -1 } as any);
      expect(component.messages().map(m => m.Subject)).toEqual(['Gamma', 'Beta', 'Alpha']);
    });

    it('should sort by date field ascending (null dates sort first)', () => {
      component.customSort({ field: 'EndDate', order: 1 } as any);
      const dates = component.messages().map(m => m.EndDate);
      expect(dates[0]).toBeNull();
      expect(dates[1]).toBe('9/15/2026');
      expect(dates[2]).toBe('12/1/2026');
    });

    it('should sort by date field descending', () => {
      component.customSort({ field: 'EndDate', order: -1 } as any);
      const dates = component.messages().map(m => m.EndDate);
      expect(dates[0]).toBe('12/1/2026');
      expect(dates[1]).toBe('9/15/2026');
      expect(dates[2]).toBeNull();
    });

    it('should sort by nested field path (From.Name)', () => {
      // Only use rows that have a From.Name so null-From ordering doesn't affect indices
      component.messages.set([
        { Subject: 'Beta', EndDate: '9/15/2026', From: { OID: 2, Name: 'Baker' } } as any,
        { Subject: 'Alpha', EndDate: '12/1/2026', From: { OID: 1, Name: 'Admin' } } as any,
      ]);
      component.customSort({ field: 'From.Name', order: 1 } as any);
      expect(component.messages()[0].From?.Name).toBe('Admin');
      expect(component.messages()[1].From?.Name).toBe('Baker');
    });

    it('should update sortField and sortOrder', () => {
      component.customSort({ field: 'Subject', order: -1 } as any);
      expect(component.sortField).toBe('Subject');
      expect(component.sortOrder).toBe(-1);
    });
  });

  describe('ACCESS LOG', () => {
    const loggedRows = () => mockAccessLogService.addAuditLog.calls.allArgs().map((args: any[]) => args[0]);

    it('should read the MBME function definition on init', () => {
      fixture.detectChanges();

      expect(mockCoreService.getFunctionDefn).toHaveBeenCalledWith('MBME');
    });

    it('should log an entry row with no action under MBME even when routed as MBALL', () => {
      fixture.detectChanges();

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(loggedRows()[0]).toEqual(
        jasmine.objectContaining({
          FunctionCode: 'MBME',
          Action: null,
          EntryLog: true,
          DataSaved: false,
          OID: 0,
          GenericID: null,
          PatientOID: 0,
          EncounterOID: 0,
          NonPatientName: '',
        })
      );
      expect(component['accessLogId']).toBe(42);
    });

    it('should log an unsaved exit row on destroy, closing out the entry id', () => {
      fixture.detectChanges();
      fixture.destroy();

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(2);
      expect(loggedRows()[1]).toEqual(
        jasmine.objectContaining({
          FunctionCode: 'MBME',
          Action: null,
          EntryLog: false,
          DataSaved: false,
          OID: 42,
        })
      );
    });

    it('should close the entry as saved and open a new entry when a message is saved', () => {
      fixture.detectChanges();
      mockAccessLogService.addAuditLog.and.returnValue(of(43));

      messageBoardSaved.next();

      const rows = loggedRows();
      expect(rows.length).toBe(3);
      expect(rows[1]).toEqual(
        jasmine.objectContaining({ FunctionCode: 'MBME', Action: null, EntryLog: false, DataSaved: true, OID: 42 })
      );
      expect(rows[2]).toEqual(
        jasmine.objectContaining({ FunctionCode: 'MBME', Action: null, EntryLog: true, DataSaved: false, OID: 0 })
      );
      expect(component['accessLogId']).toBe(43);
    });

    it('should close the post-save entry as unsaved on destroy', () => {
      fixture.detectChanges();
      mockAccessLogService.addAuditLog.and.returnValue(of(43));
      messageBoardSaved.next();

      fixture.destroy();

      const rows = loggedRows();
      expect(rows.length).toBe(4);
      expect(rows[3]).toEqual(jasmine.objectContaining({ EntryLog: false, DataSaved: false, OID: 43 }));
    });

    it('should close the post-save entry when its id arrives after destroy', () => {
      fixture.detectChanges();
      const pendingEntry = new Subject<number>();
      mockAccessLogService.addAuditLog.and.returnValue(pendingEntry);
      messageBoardSaved.next();

      fixture.destroy();
      expect(loggedRows().length).toBe(3);

      mockAccessLogService.addAuditLog.and.returnValue(of(0));
      pendingEntry.next(43);

      const rows = loggedRows();
      expect(rows.length).toBe(4);
      expect(rows[3]).toEqual(
        jasmine.objectContaining({ FunctionCode: 'MBME', Action: null, EntryLog: false, DataSaved: false, OID: 43 })
      );
    });

    it('should close the initial entry when its id arrives after destroy', () => {
      const pendingEntry = new Subject<number>();
      mockAccessLogService.addAuditLog.and.returnValue(pendingEntry);
      fixture.detectChanges();

      fixture.destroy();
      expect(loggedRows().length).toBe(1);

      mockAccessLogService.addAuditLog.and.returnValue(of(0));
      pendingEntry.next(42);

      const rows = loggedRows();
      expect(rows.length).toBe(2);
      expect(rows[1]).toEqual(jasmine.objectContaining({ EntryLog: false, DataSaved: false, OID: 42 }));
    });

    it('should not close a late entry id when the user logged out before it arrived', () => {
      const pendingEntry = new Subject<number>();
      mockAccessLogService.addAuditLog.and.returnValue(pendingEntry);
      fixture.detectChanges();
      mockAuthService.isUserLoggedIn.and.returnValue(false);
      mockAuthService.loggedIn = false;

      fixture.destroy();
      pendingEntry.next(42);

      expect(loggedRows().length).toBe(1);
    });

    it('should not log anything when the definition disables entry logging', () => {
      mockCoreService.getFunctionDefn.and.returnValue(
        of({ Code: 'MBME', LogAccessEntryGenerically: false, LogAccessExitGenerically: true })
      );
      fixture.detectChanges();
      messageBoardSaved.next();
      fixture.destroy();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should not log exit rows when the definition disables exit logging', () => {
      mockCoreService.getFunctionDefn.and.returnValue(
        of({ Code: 'MBME', LogAccessEntryGenerically: true, LogAccessExitGenerically: false })
      );
      fixture.detectChanges();
      fixture.destroy();

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(loggedRows()[0].EntryLog).toBeTrue();
    });

    it('should not log anything when the function definition fails to load', () => {
      mockCoreService.getFunctionDefn.and.returnValue(throwError(() => new Error('defn failed')));
      fixture.detectChanges();
      fixture.destroy();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should not log a row when a message is deleted', () => {
      fixture.detectChanges();
      mockAccessLogService.addAuditLog.calls.reset();
      mockModalService.show.and.returnValue({ content: { value: 'Delete' } } as any);

      component.deleteMessage(mockDefinitions.Definitions[0] as any);
      mockModalService.onHidden.emit();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should not log an exit row when no entry id was ever captured', () => {
      mockAccessLogService.addAuditLog.and.returnValue(throwError(() => new Error('log failed')));
      fixture.detectChanges();
      mockAccessLogService.addAuditLog.calls.reset();

      fixture.destroy();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should not log an exit row when the user is not logged in', () => {
      fixture.detectChanges();
      mockAccessLogService.addAuditLog.calls.reset();
      mockAuthService.isUserLoggedIn.and.returnValue(false);
      mockAuthService.loggedIn = false;

      fixture.destroy();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });
  });

  describe('Filter state management', () => {
    beforeEach(() => fixture.detectChanges());

    it('should update filter and reload on onFilterChange', () => {
      mockMessageBoardService.getMessageBoardDefinitions.calls.reset();
      component.onFilterChange('all');
      expect(component.selectedFilter()).toBe('all');
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalledWith(
        true, false, false
      );
    });

    it('should request sentToYou from the server when filter is sentToYou', () => {
      mockMessageBoardService.getMessageBoardDefinitions.calls.reset();
      component.onFilterChange('sentToYou');
      // AB#1766490: filtering is now resolved server-side via the sentToYou flag
      // (getAll=false, sentToYou=true) instead of fetching all and narrowing client-side.
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalledWith(
        false, true, false
      );
    });

    it('should request neither getAll nor sentToYou when filter is sentByYou', () => {
      mockMessageBoardService.getMessageBoardDefinitions.calls.reset();
      component.onFilterChange('sentByYou');
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalledWith(
        false, false, false
      );
    });

    it('should pass includeExpired through with sentToYou', () => {
      component.selectedFilter.set('sentToYou');
      mockMessageBoardService.getMessageBoardDefinitions.calls.reset();
      component.onIncludeExpiredChange(true);
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalledWith(
        false, true, true
      );
    });

    it('should update includeExpired and reload', () => {
      mockMessageBoardService.getMessageBoardDefinitions.calls.reset();
      component.onIncludeExpiredChange(true);
      expect(component.includeExpired()).toBeTrue();
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalled();
    });

    it('should update searchText and filter client-side without refetching', () => {
      mockMessageBoardService.getMessageBoardDefinitions.calls.reset();
      component.onSearchInputChange('test');
      expect(component.searchInputValue()).toBe('test');
      expect(mockMessageBoardService.getMessageBoardDefinitions).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // loadMessages – expired client-side filter branches
  // ─────────────────────────────────────────────────────────────────────────────
  describe('loadMessages – expired client-side filter', () => {
    beforeEach(() => fixture.detectChanges());

    it('should exclude expired messages client-side when filter is all and includeExpired is false', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const expiredDateStr = `${yesterday.getMonth() + 1}/${yesterday.getDate()}/${yesterday.getFullYear()}`;

      mockMessageBoardService.getMessageBoardDefinitions.and.returnValue(of({
        Definitions: [
          { Subject: 'Active', EndDate: '12/31/2099', SendToAll: false },
          { Subject: 'Expired', EndDate: expiredDateStr, SendToAll: false },
          { Subject: 'No EndDate', SendToAll: false },
        ],
      }));
      component.selectedFilter.set('all');
      component.includeExpired.set(false);
      component.loadMessages();

      expect(component.messages().length).toBe(2);
      expect(component.messages().some(m => m.Subject === 'Expired')).toBeFalse();
    });

    it('should include expired messages when includeExpired is true', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const expiredDateStr = `${yesterday.getMonth() + 1}/${yesterday.getDate()}/${yesterday.getFullYear()}`;

      mockMessageBoardService.getMessageBoardDefinitions.and.returnValue(of({
        Definitions: [
          { Subject: 'Active', EndDate: '12/31/2099' },
          { Subject: 'Expired', EndDate: expiredDateStr },
        ],
      }));
      component.selectedFilter.set('all');
      component.includeExpired.set(true);
      component.loadMessages();

      expect(component.messages().length).toBe(2);
    });

    it('should exclude expired messages client-side for sentByYou when includeExpired is false', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const expiredDateStr = `${yesterday.getMonth() + 1}/${yesterday.getDate()}/${yesterday.getFullYear()}`;

      mockMessageBoardService.getMessageBoardDefinitions.and.returnValue(of({
        Definitions: [
          { Subject: 'Active', EndDate: '12/31/2099' },
          { Subject: 'Expired', EndDate: expiredDateStr },
        ],
      }));
      component.selectedFilter.set('sentByYou');
      component.includeExpired.set(false);
      component.loadMessages();

      // Client-side filter now enforces expiry for every filter, not just getAll=true
      expect(component.messages().length).toBe(1);
      expect(component.messages().some(m => m.Subject === 'Expired')).toBeFalse();
    });

    it('should include expired messages for sentByYou when includeExpired is true', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const expiredDateStr = `${yesterday.getMonth() + 1}/${yesterday.getDate()}/${yesterday.getFullYear()}`;

      mockMessageBoardService.getMessageBoardDefinitions.and.returnValue(of({
        Definitions: [
          { Subject: 'Active', EndDate: '12/31/2099' },
          { Subject: 'Expired', EndDate: expiredDateStr },
        ],
      }));
      component.selectedFilter.set('sentByYou');
      component.includeExpired.set(true);
      component.loadMessages();

      expect(component.messages().length).toBe(2);
    });

    it('should render the server-filtered set for sentToYou without client-side recipient narrowing', () => {
      // AB#1766490: the Cache server method now returns only messages sent to the current
      // user, so the component no longer narrows by recipient OID client-side. Every
      // (non-expired) definition the server returns is displayed as-is.
      mockMessageBoardService.getMessageBoardDefinitions.and.returnValue(of({
        Definitions: [
          {
            Subject: 'Broadcast',
            EndDate: '12/31/2099',
            SendToAll: true,
            Recipients: [],
          },
          {
            Subject: 'Targeted To Me',
            EndDate: '12/31/2099',
            SendToAll: false,
            Recipients: [{ Recipient: { OID: 100 } }],
          },
        ],
      }));
      component.selectedFilter.set('sentToYou');
      component.includeExpired.set(false);
      component.loadMessages();

      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalledWith(
        false, true, false
      );
      expect(component.messages().length).toBe(2);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Side panel operations
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Side panel operations', () => {
    beforeEach(() => fixture.detectChanges());

    it('should open create panel with correct parameters', () => {
      component.openCreatePanel();
      expect(mockSidebarCommentService.setMessageBoardSidebarStatus).toHaveBeenCalledWith(true);
      expect(mockSidebarCommentService.setMessageBoardDetails).toHaveBeenCalledWith({
        message: null,
        recipients: [],
        isCreateMode: true,
        id: 'sidebarMessageBoard',
      });
    });

    it('should open the edit panel with the selected message and its recipients', () => {
      const testDef = { ...mockDefinitions.Definitions[0], Recipients: [] };
      component.openEditPanel(testDef as any);
      expect(mockSidebarCommentService.setMessageBoardSidebarStatus).toHaveBeenCalledWith(true);
      expect(mockSidebarCommentService.setMessageBoardDetails).toHaveBeenCalledWith({
        message: testDef,
        recipients: [],
        isCreateMode: false,
        viewOnly: false,
        id: 'sidebarMessageBoard',
      });
    });

    it('should open the panel in view-only mode when the "Sent to you" filter is active', () => {
      component.selectedFilter.set('sentToYou');
      const testDef = { ...mockDefinitions.Definitions[0], Recipients: [] };
      component.openEditPanel(testDef as any);
      expect(mockSidebarCommentService.setMessageBoardDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ viewOnly: true })
      );
    });

    it('should open the panel in view-only mode for a message the user cannot modify', () => {
      component.hasMBALL.set(false);
      const testDef = { ...mockDefinitions.Definitions[0], From: { OID: 999 }, Recipients: [] };
      component.openEditPanel(testDef as any);
      expect(mockSidebarCommentService.setMessageBoardDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ viewOnly: true })
      );
    });

    it('should default to empty recipients array when definition has no Recipients', () => {
      const def = { ...mockDefinitions.Definitions[0] } as any;
      delete def.Recipients;
      component.openEditPanel(def);
      expect(mockSidebarCommentService.setMessageBoardDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ recipients: [] })
      );
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // deleteMessage
  // ─────────────────────────────────────────────────────────────────────────────
  describe('deleteMessage', () => {
    beforeEach(() => fixture.detectChanges());

    it('should show a confirmation modal', () => {
      mockModalService.show.and.returnValue({ content: null } as any);
      component.deleteMessage(mockDefinitions.Definitions[0] as any);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should call deleteMessageBoardMessages when user confirms Delete', () => {
      mockModalService.show.and.returnValue({ content: { value: 'Delete' } } as any);
      component.deleteMessage(mockDefinitions.Definitions[0] as any);
      mockModalService.onHidden.emit();
      expect(mockMessageBoardService.deleteMessageBoardMessages).toHaveBeenCalledWith(
        [mockDefinitions.Definitions[0] as any]
      );
    });

    it('should reload messages after a successful delete', () => {
      mockModalService.show.and.returnValue({ content: { value: 'Delete' } } as any);
      mockMessageBoardService.getMessageBoardDefinitions.calls.reset();
      component.deleteMessage(mockDefinitions.Definitions[0] as any);
      mockModalService.onHidden.emit();
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalled();
    });

    it('should NOT call deleteMessageBoardMessages when user cancels', () => {
      mockModalService.show.and.returnValue({ content: { value: 'Cancel' } } as any);
      component.deleteMessage(mockDefinitions.Definitions[0] as any);
      mockModalService.onHidden.emit();
      expect(mockMessageBoardService.deleteMessageBoardMessages).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Authorization
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Authorization', () => {
    beforeEach(() => fixture.detectChanges());

    it('should return true for isAuthor when user is the message author', () => {
      const message = { From: { OID: 100 } };
      expect(component.isAuthor(message as any)).toBeTrue();
    });

    it('should return false for isAuthor when user is not the message author', () => {
      const message = { From: { OID: 999 } };
      expect(component.isAuthor(message as any)).toBeFalse();
    });

    it('should allow modify for author', () => {
      const message = { From: { OID: 100 } };
      expect(component.canModify(message as any)).toBeTrue();
    });

    it('should allow modify for non-author with MBALL', () => {
      const message = { From: { OID: 999 } };
      expect(component.canModify(message as any)).toBeTrue();
    });

    it('should deny modify for non-author without MBALL', () => {
      component.hasMBALL.set(false);
      const message = { From: { OID: 999 } };
      expect(component.canModify(message as any)).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Session Storage State
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Session Storage State', () => {
    beforeEach(() => fixture.detectChanges());

    it('should return current filter state from getDataToStore', () => {
      component.selectedFilter.set('all');
      component.includeExpired.set(true);
      component.searchInputValue.set('foo');
      const data = component['getDataToStore']() as any;
      expect(data.selectedFilter).toBe('all');
      expect(data.includeExpired).toBeTrue();
      expect(data.searchText).toBe('foo');
    });

    it('should set pendingEntry to undefined when no form snapshot exists', () => {
      mockSidebarCommentService.getMessageBoardFormSnapshot.and.returnValue(null);
      const data = component['getDataToStore']() as any;
      expect(data.pendingEntry).toBeUndefined();
    });

    it('should include the snapshot in pendingEntry when the entry panel has one', () => {
      const snapshot = { isCreateMode: true, subject: 'draft' } as any;
      mockSidebarCommentService.getMessageBoardFormSnapshot.and.returnValue(snapshot);
      const data = component['getDataToStore']() as any;
      expect(data.pendingEntry).toBe(snapshot);
    });

    it('should restore selectedFilter, includeExpired, and searchText from storage', () => {
      const storedState = { selectedFilter: 'all', includeExpired: true, searchText: 'hello' };
      spyOn(component as any, 'getStoredData').and.returnValue(storedState);
      component['assignDataFromStorage']();
      expect(component.selectedFilter()).toBe('all');
      expect(component.includeExpired()).toBeTrue();
      expect(component.searchInputValue()).toBe('hello');
    });

    it('should not change defaults when storedData is null', () => {
      // `fixture.detectChanges()` in this describe's `beforeEach` already ran ngOnInit with the outer
      // mock's `hasFunctionOrWorklistFunctionSecurity` returning true, so hasMBALL is true and
      // selectedFilter stays at its field-initializer default ('all') rather than narrowing to
      // 'sentByYou' — a null storedData must leave that untouched.
      spyOn(component as any, 'getStoredData').and.returnValue(null);
      component['assignDataFromStorage']();
      expect(component.selectedFilter()).toBe('all');
      expect(component.includeExpired()).toBeFalse();
    });

    it('should fall back to sentByYou when restoring an "all" filter for a user without MBALL (Scenario 16)', () => {
      component.hasMBALL.set(false);
      spyOn(component as any, 'getStoredData').and.returnValue({ selectedFilter: 'all' });
      component['assignDataFromStorage']();
      expect(component.selectedFilter()).toBe('sentByYou');
    });

    it('should reopen sidebar when pendingEntry is present in stored state', () => {
      const snapshot = { isCreateMode: true, recipients: [], subject: 'draft' } as any;
      const storedState = { selectedFilter: 'sentByYou', pendingEntry: snapshot };
      spyOn(component as any, 'getStoredData').and.returnValue(storedState);
      component['assignDataFromStorage']();
      expect(mockSidebarCommentService.setMessageBoardFormSnapshot).toHaveBeenCalledWith(snapshot);
      expect(mockSidebarCommentService.setMessageBoardSidebarStatus).toHaveBeenCalledWith(true);
      expect(mockSidebarCommentService.setMessageBoardDetails).toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // isSentToCurrentUser (private) — AB#1764753
  // ─────────────────────────────────────────────────────────────────────────────
  describe('isSentToCurrentUser', () => {
    // mockAuthService.getUser() returns { OID: 100 }
    beforeEach(() => fixture.detectChanges());

    it('should return false when the user is the author (regardless of recipient status)', () => {
      const msg = { From: { OID: 100 }, SendToAll: true, Recipients: [] } as any;
      expect(component['isSentToCurrentUser'](msg)).toBeFalse();
    });

    it('should return true when SendToAll is true and the user is not the author', () => {
      const msg = { From: { OID: 999 }, SendToAll: true, Recipients: [] } as any;
      expect(component['isSentToCurrentUser'](msg)).toBeTrue();
    });

    it('should return true when the user is an explicit recipient and not the author', () => {
      const msg = {
        From: { OID: 999 },
        SendToAll: false,
        Recipients: [{ Recipient: { OID: 100 } }],
      } as any;
      expect(component['isSentToCurrentUser'](msg)).toBeTrue();
    });

    it('should return false when not the author, not SendToAll, and not in Recipients', () => {
      const msg = {
        From: { OID: 999 },
        SendToAll: false,
        Recipients: [{ Recipient: { OID: 200 } }],
      } as any;
      expect(component['isSentToCurrentUser'](msg)).toBeFalse();
    });

    it('should return false when not the author and Recipients is undefined', () => {
      const msg = { From: { OID: 999 }, SendToAll: false } as any;
      expect(component['isSentToCurrentUser'](msg)).toBeFalse();
    });

    it('should return false when not the author and Recipients is an empty array', () => {
      const msg = { From: { OID: 999 }, SendToAll: false, Recipients: [] } as any;
      expect(component['isSentToCurrentUser'](msg)).toBeFalse();
    });

    it('should return false when the user is both the author and an explicit recipient (author wins)', () => {
      const msg = {
        From: { OID: 100 },
        SendToAll: false,
        Recipients: [{ Recipient: { OID: 100 } }],
      } as any;
      expect(component['isSentToCurrentUser'](msg)).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // isViewOnly – ALL-tab fix (AB#1764753)
  // ─────────────────────────────────────────────────────────────────────────────
  describe('isViewOnly – ALL-tab received-message guard (AB#1764753)', () => {
    beforeEach(() => fixture.detectChanges());

    it('should be view-only in ALL tab for a broadcast message the user did not author', () => {
      component.selectedFilter.set('all');
      const msg = { From: { OID: 999 }, SendToAll: true, Recipients: [] } as any;
      expect(component.isViewOnly(msg)).toBeTrue();
    });

    it('should be view-only in ALL tab for an explicitly targeted message the user did not author', () => {
      component.selectedFilter.set('all');
      const msg = {
        From: { OID: 999 },
        SendToAll: false,
        Recipients: [{ Recipient: { OID: 100 } }],
      } as any;
      expect(component.isViewOnly(msg)).toBeTrue();
    });

    it('should NOT be view-only in ALL tab for a message the user authored (Edit/Delete available)', () => {
      component.selectedFilter.set('all');
      const msg = { From: { OID: 100 }, SendToAll: false, Recipients: [] } as any;
      expect(component.isViewOnly(msg)).toBeFalse();
    });

    it('should be view-only in ALL tab even for an MBALL user who is a recipient but not the author', () => {
      // hasMBALL is already true (set in beforeEach via mockAuthService)
      component.selectedFilter.set('all');
      const msg = { From: { OID: 999 }, SendToAll: true, Recipients: [] } as any;
      expect(component.isViewOnly(msg)).toBeTrue();
    });

    it('should NOT be view-only in ALL tab for an MBALL user who IS the author', () => {
      component.selectedFilter.set('all');
      const msg = { From: { OID: 100 }, SendToAll: false, Recipients: [] } as any;
      expect(component.isViewOnly(msg)).toBeFalse();
    });

    it('should be view-only in SENT TO YOU tab regardless of authorship (existing guard unchanged)', () => {
      component.selectedFilter.set('sentToYou');
      const ownMsg = { From: { OID: 100 }, SendToAll: false, Recipients: [] } as any;
      expect(component.isViewOnly(ownMsg)).toBeTrue();
    });

    it('should be view-only in SENT BY YOU tab for a message the user cannot modify (no MBALL, not author)', () => {
      component.selectedFilter.set('sentByYou');
      component.hasMBALL.set(false);
      const msg = { From: { OID: 999 }, SendToAll: false, Recipients: [] } as any;
      expect(component.isViewOnly(msg)).toBeTrue();
    });

    it('should NOT be view-only in SENT BY YOU tab for the author with MBALL', () => {
      component.selectedFilter.set('sentByYou');
      const msg = { From: { OID: 100 }, SendToAll: false, Recipients: [] } as any;
      expect(component.isViewOnly(msg)).toBeFalse();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // onHelp
  // ─────────────────────────────────────────────────────────────────────────────
  describe('onHelp', () => {
    it('should call loadHelpDocument with empty string', () => {
      fixture.detectChanges();
      const helpService = TestBed.inject(HelpService);
      component.onHelp();
      expect(helpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // Module exit
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Module exit', () => {
    beforeEach(() => fixture.detectChanges());

    it('should exit immediately when the entry panel is closed', fakeAsync(() => {
      component.onCancel();
      tick(100);
      expect(mockSidebarCommentService.requestCloseMessageBoardSidebar).not.toHaveBeenCalled();
      expect(mockSidebarCommentService.setMessageBoardSidebarStatus).toHaveBeenCalledWith(false);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    }));

    it('should ask the entry panel to close first and not exit until it does', fakeAsync(() => {
      component.openCreatePanel();
      mockRouter.navigate.calls.reset();

      component.onCancel();
      tick(100);
      expect(mockSidebarCommentService.requestCloseMessageBoardSidebar).toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();

      sidebarStatus.next(false);
      tick(100);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    }));

    it('should abandon the exit when the entry panel declines to close', fakeAsync(() => {
      component.openCreatePanel();
      mockRouter.navigate.calls.reset();

      component.onCancel();
      messageBoardCloseDeclined.next();
      tick(100);
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    }));

    it('should not exit when the panel is closed by its own X after a declined exit', fakeAsync(() => {
      component.openCreatePanel();
      mockRouter.navigate.calls.reset();

      component.onCancel();
      messageBoardCloseDeclined.next();
      sidebarStatus.next(false);
      tick(100);
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    }));

    it('should route the footer pill X through the same exit path', fakeAsync(() => {
      component.openCreatePanel();
      mockRouter.navigate.calls.reset();

      mockOpenItems.pillCloseEvent.next({ id: component.footerItemIndex, closeDirtyForm: false });
      tick(100);
      expect(mockSidebarCommentService.requestCloseMessageBoardSidebar).toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    }));

    it('should navigate to the return route when one is available', fakeAsync(() => {
      spyOn(component as any, 'getReturnRoute').and.returnValue('/other-module');
      component.onCancel();
      tick(100);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/other-module']);
    }));

    it('should fall back to /home when return route is empty', fakeAsync(() => {
      spyOn(component as any, 'getReturnRoute').and.returnValue('');
      component.onCancel();
      tick(100);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    }));
  });
});
