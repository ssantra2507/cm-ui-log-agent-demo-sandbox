import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { EventEmitter } from '@angular/core';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { MessageBoardComponent } from './message-board.component';
import { MessageBoardService } from 'src/cm-services/message-board/message-board.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService, PatientService, OpenitemsService } from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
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

  const mockDefinitions = {
    Definitions: [
      {
        ReferenceID: 1,
        Subject: 'Test Message 1',
        EndDate: '2026-12-31',
        EndTime: '23:59',
        From: { OID: 100, DisplayValue: 'Admin' },
        SendToAll: true,
      },
      {
        ReferenceID: 2,
        Subject: 'Test Message 2',
        EndDate: '2026-11-30',
        EndTime: '17:00',
        From: { OID: 200, DisplayValue: 'Smith, J' },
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
    }).compileComponents();

    fixture = TestBed.createComponent(MessageBoardComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE', () => {
    it('should create the component', () => {
      expect(component).toBeTruthy();
    });

    it('should default selectedFilter to sentByYou', () => {
      expect(component.selectedFilter()).toBe('sentByYou');
    });

    it('should default includeExpired to false', () => {
      expect(component.includeExpired()).toBeFalse();
    });

    it('should default searchText to empty', () => {
      expect(component.searchInputValue()).toBe('');
    });
  });

  describe('ngOnInit', () => {
    it('should call clearPatient on init (CF-030)', () => {
      fixture.detectChanges();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    it('should check MBALL security on init', () => {
      fixture.detectChanges();
      expect(mockAuthService.hasFunctionOrWorklistFunctionSecurity).toHaveBeenCalledWith('MBALL');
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
  });

  describe('ACCESS LOG', () => {
    it('should log an entry Access row on init and capture its id', () => {
      fixture.detectChanges();

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      const logged = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(logged.FunctionCode).toBe('MBALL');
      expect(logged.EntryLog).toBeTrue();
      expect(logged.OID).toBe(0);
      expect(component['accessLogId']).toBe(42);
    });

    it('should log an exit row on destroy, closing out the entry id', () => {
      fixture.detectChanges();
      fixture.destroy();

      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(2);
      const logged = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(logged.FunctionCode).toBe('MBALL');
      expect(logged.EntryLog).toBeFalse();
      expect(logged.OID).toBe(42);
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

    it('should fetch all messages then narrow client-side when filter is sentToYou', () => {
      mockMessageBoardService.getMessageBoardDefinitions.calls.reset();
      component.onFilterChange('sentToYou');
      expect(mockMessageBoardService.getMessageBoardDefinitions).toHaveBeenCalledWith(
        true, false, false
      );
      expect(component.messages().length).toBe(1);
      expect(component.messages()[0].Subject).toBe('Test Message 1');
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
      component.openEditPanel(testDef);
      expect(mockSidebarCommentService.setMessageBoardSidebarStatus).toHaveBeenCalledWith(true);
      expect(mockSidebarCommentService.setMessageBoardDetails).toHaveBeenCalledWith({
        message: testDef,
        recipients: [],
        isCreateMode: false,
        id: 'sidebarMessageBoard',
      });
    });
  });

  describe('Authorization (Scenarios 27-28)', () => {
    beforeEach(() => fixture.detectChanges());

    it('should return true for isAuthor when user is the message author', () => {
      const message = { From: { OID: 100 } };
      expect(component.isAuthor(message)).toBeTrue();
    });

    it('should return false for isAuthor when user is not the message author', () => {
      const message = { From: { OID: 999 } };
      expect(component.isAuthor(message)).toBeFalse();
    });

    it('should allow modify for author', () => {
      const message = { From: { OID: 100 } };
      expect(component.canModify(message)).toBeTrue();
    });

    it('should allow modify for non-author with MBALL', () => {
      const message = { From: { OID: 999 } };
      expect(component.canModify(message)).toBeTrue(); // hasMBALL is true
    });

    it('should deny modify for non-author without MBALL', () => {
      component.hasMBALL.set(false);
      const message = { From: { OID: 999 } };
      expect(component.canModify(message)).toBeFalse();
    });
  });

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
  });
});
