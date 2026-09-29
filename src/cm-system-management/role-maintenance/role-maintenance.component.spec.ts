import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { RoleMaintenanceComponent } from './role-maintenance.component';
import { RoleMaintenanceService } from 'src/cm-services/core/role-maintenance.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { AuthenticationService, OpenitemsService, PatientService, LockingService } from 'src/cm-services/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  RoleMaintenanceGetResponse,
  RoleMaintenanceResetResponse,
  RoleMaintenanceStorageEntity,
} from 'src/cm-model/role-maintenance';
import {
  RoleMaintenanceTestIds,
  RoleMaintenanceRowTestIds,
} from './role-maintenance.testids';

describe('RoleMaintenanceComponent', () => {
  let component: RoleMaintenanceComponent;
  let fixture: ComponentFixture<RoleMaintenanceComponent>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockModalService: jasmine.SpyObj<BsModalService>;
  let mockRoleMaintenanceService: jasmine.SpyObj<RoleMaintenanceService>;
  let mockLockingService: jasmine.SpyObj<LockingService>;
  let mockAccessLogService: jasmine.SpyObj<AccessLogService>;
  let mockAuthenticationService: jasmine.SpyObj<AuthenticationService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockSpinnerService: jasmine.SpyObj<NgxSpinnerService>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockOpenitemsService: any;
  let mockFieldRulesService: any;
  let mockSessionStorage: any;

  const mockGetResponse: RoleMaintenanceGetResponse = {
    Roles: [
      { RoleID: 'ADMN', RoleName: 'Administrator', LastReset: null },
      { RoleID: 'NURS', RoleName: 'Nursing Staff', LastReset: '2026-09-20T10:30:00Z' },
      { RoleID: 'PHYS', RoleName: 'Physician', LastReset: '2026-08-15T14:20:00Z' },
    ],
    TotalCount: 3,
    LockID: 12345,
    LockMessage: '',
  };

  const mockResetResponse: RoleMaintenanceResetResponse = {
    AffectedRoleCount: 2,
    AffectedUserCount: 25,
    ResetTimestamp: '2026-09-24T15:45:00Z',
  };

  beforeEach(async () => {
    const pillCloseSubject = new Subject<any>();

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockModalService = jasmine.createSpyObj('BsModalService', ['show', 'hide', 'getModalsCount']);
    mockModalService.onHidden = new EventEmitter<any>();
    mockRoleMaintenanceService = jasmine.createSpyObj('RoleMaintenanceService', [
      'getRoles',
      'resetRoleSecurity',
    ]);
    mockLockingService = jasmine.createSpyObj('LockingService', ['removeLock']);
    mockAccessLogService = jasmine.createSpyObj('AccessLogService', ['addAuditLog']);
    mockAccessLogService.addAuditLog.and.returnValue(of(123));
    mockAuthenticationService = jasmine.createSpyObj('AuthenticationService', ['isUserLoggedIn'], {
      loggedIn: true,
    });
    mockAuthenticationService.isUserLoggedIn.and.returnValue(true);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', [
      'genericToast',
      'ErrorToast',
    ]);
    mockSpinnerService = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockPatientService = jasmine.createSpyObj('PatientService', ['clearPatient']);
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
    mockOpenitemsService.pillTabSwitch = new Subject<any>();
    mockOpenitemsService.accessArray = [];

    // Default return values for OpenComponent base class methods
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

    // Default spy return values
    mockRoleMaintenanceService.getRoles.and.returnValue(of(mockGetResponse));

    await TestBed.configureTestingModule({
      imports: [RoleMaintenanceComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: BsModalService, useValue: mockModalService },
        { provide: RoleMaintenanceService, useValue: mockRoleMaintenanceService },
        { provide: LockingService, useValue: mockLockingService },
        { provide: AccessLogService, useValue: mockAccessLogService },
        { provide: AuthenticationService, useValue: mockAuthenticationService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: NgxSpinnerService, useValue: mockSpinnerService },
        { provide: HelpService, useValue: mockHelpService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: OpenitemsService, useValue: mockOpenitemsService },
        { provide: FieldRulesService, useValue: mockFieldRulesService },
        { provide: SessionStorageService, useValue: mockSessionStorage },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(RoleMaintenanceComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('INITIAL STATE', () => {
    it('should have empty allRoles array', () => {
      expect(component.allRoles).toEqual([]);
    });

    it('should have empty filteredRoles array', () => {
      expect(component.filteredRoles).toEqual([]);
    });

    it('should have empty displayedRoles array', () => {
      expect(component.displayedRoles).toEqual([]);
    });

    it('should have empty selectedRoleIDs set', () => {
      expect(component.selectedRoleIDs.size).toBe(0);
    });

    it('should have empty searchText', () => {
      expect(component.searchText).toBe('');
    });

    it('should have empty sortField', () => {
      expect(component.sortField).toBe('');
    });

    it('should have sortOrder as 1 (ascending)', () => {
      expect(component.sortOrder).toBe(1);
    });

    it('should have loading as true', () => {
      expect(component.loading).toBe(true);
    });

    it('should have initialized as false', () => {
      expect(component.initialized).toBe(false);
    });

    it('should have currentPage as 1', () => {
      expect(component.currentPage).toBe(1);
    });

    it('should have pageSize as 10', () => {
      expect(component.pageSize).toBe(10);
    });

    it('should have totalCount as 0', () => {
      expect(component.totalCount).toBe(0);
    });

    it('should have totalPages as 0', () => {
      expect(component.totalPages).toBe(0);
    });

    it('should have hadSelection as false', () => {
      expect(component.hadSelection).toBeFalse();
    });
  });

  describe('ngOnInit', () => {
    it('should clear patient context on init', () => {
      component.ngOnInit();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    it('should call getRoles on init', () => {
      component.ngOnInit();
      expect(mockRoleMaintenanceService.getRoles).toHaveBeenCalled();
    });

    it('should restore search text from stored data', () => {
      const storedData: RoleMaintenanceStorageEntity = {
        selectedRoleIDs: ['ADMN', 'NURS'],
        searchText: 'test search',
        currentPage: 2,
        pageSize: 25,
        allRoles: mockGetResponse.Roles,
        sortField: '',
        sortOrder: 1,
      };
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);

      component.ngOnInit();

      expect(component.searchText).toBe('test search');
    });

    it('should restore selected role IDs from stored data', () => {
      const storedData: RoleMaintenanceStorageEntity = {
        selectedRoleIDs: ['ADMN', 'NURS', 'PHYS'],
        searchText: '',
        currentPage: 1,
        pageSize: 10,
        allRoles: mockGetResponse.Roles,
        sortField: '',
        sortOrder: 1,
      };
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);

      component.ngOnInit();

      expect(component.selectedRoleIDs.size).toBe(3);
      expect(component.selectedRoleIDs.has('ADMN')).toBeTrue();
      expect(component.selectedRoleIDs.has('NURS')).toBeTrue();
      expect(component.selectedRoleIDs.has('PHYS')).toBeTrue();
    });

    it('should restore currentPage and pageSize from stored data', () => {
      const storedData: RoleMaintenanceStorageEntity = {
        selectedRoleIDs: [],
        searchText: '',
        currentPage: 2,
        pageSize: 2,
        allRoles: [],
        sortField: '',
        sortOrder: 1,
      };
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);

      component.ngOnInit();

      expect(component.currentPage).toBe(2);
      expect(component.pageSize).toBe(2);
    });

    it('should restore sortField and sortOrder from stored data', () => {
      const storedData: RoleMaintenanceStorageEntity = {
        selectedRoleIDs: [],
        searchText: '',
        currentPage: 1,
        pageSize: 10,
        allRoles: mockGetResponse.Roles,
        sortField: 'RoleName',
        sortOrder: -1,
      };
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);

      component.ngOnInit();

      expect(component.sortField).toBe('RoleName');
      expect(component.sortOrder).toBe(-1);
    });

    it('should subscribe to pill close events', () => {
      component.ngOnInit();

      // Verify subscription was created (SubSink internal state check)
      expect(component['subSink']).toBeDefined();
    });
  });

  describe('loadRoles', () => {
    it('should set loading to true before API call', () => {
      const rolesSubject = new Subject<any>();
      mockRoleMaintenanceService.getRoles.and.returnValue(rolesSubject.asObservable());
      component.loading = false;
      component.ngOnInit();
      expect(component.loading).toBeTrue();
      rolesSubject.next(mockGetResponse);
      rolesSubject.complete();
    });

    it('should show spinner before API call', () => {
      component.ngOnInit();
      expect(mockSpinnerService.show).toHaveBeenCalled();
    });

    it('should populate allRoles and displayedRoles on success', () => {
      component.ngOnInit();

      expect(component.allRoles.length).toBe(3);
      expect(component.displayedRoles.length).toBe(3);
      expect(component.loading).toBeFalse();
    });

    it('should set initialized to true after roles are loaded', () => {
      component.ngOnInit();
      expect(component.initialized).toBeTrue();
    });

    it('should store lockID from response', () => {
      component.ngOnInit();
      expect(component['lockID']).toBe(12345);
    });

    it('should post the entry access log after successful load (no lock)', () => {
      component.ngOnInit();
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(mockAccessLogService.addAuditLog.calls.mostRecent().args[0].EntryLog).toBeTrue();
    });

    it('should store accessLogId from the entry log response', () => {
      mockAccessLogService.addAuditLog.and.returnValue(of(456));
      component.ngOnInit();
      expect(component['accessLogId']).toBe(456);
    });

    it('should post a fresh entry log when the pill is restored (previous visit was closed on destroy)', () => {
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      component.ngOnInit();
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      expect(mockAccessLogService.addAuditLog.calls.mostRecent().args[0].EntryLog).toBeTrue();
    });

    it('should not post an entry log when the form is locked', () => {
      mockRoleMaintenanceService.getRoles.and.returnValue(of({ ...mockGetResponse, LockMessage: 'Locked' }));
      component.ngOnInit();
      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should hide spinner on success', () => {
      component.ngOnInit();
      expect(mockSpinnerService.hide).toHaveBeenCalled();
    });

    it('should show lock modal and navigate away when LockMessage is present', () => {
      const blockedResponse: RoleMaintenanceGetResponse = {
        ...mockGetResponse,
        LockMessage: 'User Definition is currently open',
      };
      mockRoleMaintenanceService.getRoles.and.returnValue(of(blockedResponse));

      component.ngOnInit();

      expect(mockModalService.show).toHaveBeenCalled();
      expect(component.initialized).toBeFalse();
    });

    it('should navigate to home when lock modal is hidden', () => {
      const blockedResponse: RoleMaintenanceGetResponse = {
        ...mockGetResponse,
        LockMessage: 'User Definition is currently open',
      };
      mockRoleMaintenanceService.getRoles.and.returnValue(of(blockedResponse));

      component.ngOnInit();

      (mockModalService.onHidden as EventEmitter<any>).emit();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should fetch all roles when totalCount exceeds pageSize', () => {
      const firstPageResponse: RoleMaintenanceGetResponse = {
        ...mockGetResponse,
        TotalCount: 50,
      };
      const allRolesResponse: RoleMaintenanceGetResponse = {
        ...mockGetResponse,
        Roles: [
          ...mockGetResponse.Roles,
          { RoleID: 'TECH', RoleName: 'Technician', LastReset: null },
        ],
        TotalCount: 50,
      };
      mockRoleMaintenanceService.getRoles.and.returnValues(
        of(firstPageResponse),
        of(allRolesResponse)
      );

      component.ngOnInit();

      expect(mockRoleMaintenanceService.getRoles).toHaveBeenCalledTimes(2);
      expect(mockRoleMaintenanceService.getRoles).toHaveBeenCalledWith(1, 50);
      expect(component.allRoles.length).toBe(4);
    });

    it('should fall back to first page data when second fetch fails', () => {
      const firstPageResponse: RoleMaintenanceGetResponse = {
        ...mockGetResponse,
        TotalCount: 50,
      };
      mockRoleMaintenanceService.getRoles.and.returnValues(
        of(firstPageResponse),
        throwError(() => new Error('Network error'))
      );

      component.ngOnInit();

      expect(component.allRoles.length).toBe(3);
      expect(component.initialized).toBeTrue();
    });

    it('should show error toast on API failure', () => {
      mockRoleMaintenanceService.getRoles.and.returnValue(
        throwError(() => new Error('Network error'))
      );

      component.ngOnInit();

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'Failed to load roles',
        jasmine.any(String)
      );
      expect(component.loading).toBeFalse();
    });

    it('should hide spinner on API failure', () => {
      mockRoleMaintenanceService.getRoles.and.returnValue(
        throwError(() => new Error('Network error'))
      );

      component.ngOnInit();

      expect(mockSpinnerService.hide).toHaveBeenCalled();
    });
  });

  describe('applyFilterAndPaginate', () => {
    beforeEach(() => {
      component.allRoles = mockGetResponse.Roles;
    });

    it('should show all roles when search text is empty', () => {
      component.searchText = '';
      component.applyFilterAndPaginate();

      expect(component.filteredRoles.length).toBe(3);
      expect(component.displayedRoles.length).toBe(3);
    });

    it('should filter roles by RoleID', () => {
      component.searchText = 'ADMN';
      component.applyFilterAndPaginate();

      expect(component.filteredRoles.length).toBe(1);
      expect(component.filteredRoles[0].RoleID).toBe('ADMN');
    });

    it('should filter roles by RoleName', () => {
      component.searchText = 'Nursing';
      component.applyFilterAndPaginate();

      expect(component.filteredRoles.length).toBe(1);
      expect(component.filteredRoles[0].RoleName).toBe('Nursing Staff');
    });

    it('should be case-insensitive', () => {
      component.searchText = 'physician';
      component.applyFilterAndPaginate();

      expect(component.filteredRoles.length).toBe(1);
      expect(component.filteredRoles[0].RoleName).toBe('Physician');
    });

    it('should trim search text', () => {
      component.searchText = '  ADMN  ';
      component.applyFilterAndPaginate();

      expect(component.filteredRoles.length).toBe(1);
    });

    it('should update totalCount based on filtered results', () => {
      component.searchText = 'ADMN';
      component.applyFilterAndPaginate();

      expect(component.totalCount).toBe(1);
    });

    it('should calculate totalPages correctly', () => {
      component.pageSize = 2;
      component.searchText = '';
      component.applyFilterAndPaginate();

      expect(component.totalPages).toBe(2); // 3 roles / 2 per page = 2 pages
    });

    it('should slice displayedRoles based on current page and pageSize', () => {
      component.pageSize = 2;
      component.currentPage = 1;
      component.searchText = '';
      component.applyFilterAndPaginate();

      expect(component.displayedRoles.length).toBe(2);
    });

    it('should show remaining roles on the last page', () => {
      component.pageSize = 2;
      component.currentPage = 2;
      component.searchText = '';
      component.applyFilterAndPaginate();

      expect(component.displayedRoles.length).toBe(1);
    });

    it('should reset currentPage if it exceeds totalPages', () => {
      component.pageSize = 10;
      component.currentPage = 5;
      component.searchText = '';
      component.applyFilterAndPaginate();

      expect(component.currentPage).toBe(1);
    });

    it('should apply sort when sortField is set', () => {
      component.sortField = 'RoleName';
      component.sortOrder = -1;
      component.searchText = '';
      component.applyFilterAndPaginate();

      expect(component.filteredRoles[0].RoleName).toBe('Physician');
      expect(component.filteredRoles[2].RoleName).toBe('Administrator');
    });
  });

  describe('onSearchChange', () => {
    it('should reset currentPage to 1', () => {
      component.currentPage = 3;
      component.allRoles = mockGetResponse.Roles;
      component.onSearchChange();
      expect(component.currentPage).toBe(1);
    });

    it('should call applyFilterAndPaginate', () => {
      spyOn(component, 'applyFilterAndPaginate');
      component.onSearchChange();
      expect(component.applyFilterAndPaginate).toHaveBeenCalled();
    });
  });

  describe('onSearchValueChange', () => {
    it('should update searchText from CustomEvent detail', () => {
      const event = { detail: 'new search' } as CustomEvent<string>;
      component.onSearchValueChange(event);
      expect(component.searchText).toBe('new search');
    });

    it('should set searchText to empty string when detail is null', () => {
      component.searchText = 'old';
      const event = { detail: null } as any;
      component.onSearchValueChange(event);
      expect(component.searchText).toBe('');
    });

    it('should set searchText to empty string when event is null', () => {
      component.searchText = 'old';
      component.onSearchValueChange(null as any);
      expect(component.searchText).toBe('');
    });
  });

  describe('customSort', () => {
    beforeEach(() => {
      component.allRoles = mockGetResponse.Roles;
    });

    it('should sort by RoleID ascending', () => {
      component.customSort({ field: 'RoleID', order: 1 } as any);

      expect(component.displayedRoles[0].RoleID).toBe('ADMN');
      expect(component.displayedRoles[1].RoleID).toBe('NURS');
      expect(component.displayedRoles[2].RoleID).toBe('PHYS');
    });

    it('should sort by RoleID descending', () => {
      component.customSort({ field: 'RoleID', order: -1 } as any);

      expect(component.displayedRoles[0].RoleID).toBe('PHYS');
      expect(component.displayedRoles[1].RoleID).toBe('NURS');
      expect(component.displayedRoles[2].RoleID).toBe('ADMN');
    });

    it('should sort by RoleName ascending', () => {
      component.customSort({ field: 'RoleName', order: 1 } as any);

      expect(component.displayedRoles[0].RoleName).toBe('Administrator');
      expect(component.displayedRoles[1].RoleName).toBe('Nursing Staff');
      expect(component.displayedRoles[2].RoleName).toBe('Physician');
    });

    it('should sort by RoleName descending', () => {
      component.customSort({ field: 'RoleName', order: -1 } as any);

      expect(component.displayedRoles[0].RoleName).toBe('Physician');
      expect(component.displayedRoles[1].RoleName).toBe('Nursing Staff');
      expect(component.displayedRoles[2].RoleName).toBe('Administrator');
    });

    it('should update sortField and sortOrder', () => {
      component.customSort({ field: 'RoleName', order: -1 } as any);

      expect(component.sortField).toBe('RoleName');
      expect(component.sortOrder).toBe(-1);
    });
  });

  describe('toggleRoleSelection', () => {
    it('should add role to selection when not selected', () => {
      component.toggleRoleSelection('ADMN');
      expect(component.selectedRoleIDs.has('ADMN')).toBeTrue();
    });

    it('should remove role from selection when already selected', () => {
      component.selectedRoleIDs.add('ADMN');
      component.toggleRoleSelection('ADMN');
      expect(component.selectedRoleIDs.has('ADMN')).toBeFalse();
    });

    it('should set hadSelection to true when selecting a role', () => {
      expect(component.hadSelection).toBeFalse();
      component.toggleRoleSelection('ADMN');
      expect(component.hadSelection).toBeTrue();
    });

    it('should keep hadSelection true after deselecting a role', () => {
      component.toggleRoleSelection('ADMN');
      component.toggleRoleSelection('ADMN');
      expect(component.hadSelection).toBeTrue();
    });
  });

  describe('isSelected', () => {
    it('should return true when role is selected', () => {
      component.selectedRoleIDs.add('ADMN');
      expect(component.isSelected('ADMN')).toBeTrue();
    });

    it('should return false when role is not selected', () => {
      expect(component.isSelected('ADMN')).toBeFalse();
    });
  });

  describe('toggleAllSelection', () => {
    beforeEach(() => {
      component.filteredRoles = mockGetResponse.Roles;
    });

    it('should select all filtered roles when none are selected', () => {
      component.toggleAllSelection();
      expect(component.selectedRoleIDs.size).toBe(3);
      expect(component.selectedRoleIDs.has('ADMN')).toBeTrue();
      expect(component.selectedRoleIDs.has('NURS')).toBeTrue();
      expect(component.selectedRoleIDs.has('PHYS')).toBeTrue();
    });

    it('should deselect all filtered roles when all are selected', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      component.selectedRoleIDs.add('PHYS');

      component.toggleAllSelection();

      expect(component.selectedRoleIDs.size).toBe(0);
    });

    it('should select all filtered roles when some are selected', () => {
      component.selectedRoleIDs.add('ADMN');

      component.toggleAllSelection();

      expect(component.selectedRoleIDs.size).toBe(3);
    });

    it('should set hadSelection to true when selecting all roles', () => {
      expect(component.hadSelection).toBeFalse();
      component.toggleAllSelection();
      expect(component.hadSelection).toBeTrue();
    });

    it('should keep hadSelection true after deselecting all roles', () => {
      component.toggleAllSelection();
      component.toggleAllSelection();
      expect(component.hadSelection).toBeTrue();
    });
  });

  describe('areAllFilteredSelected', () => {
    beforeEach(() => {
      component.filteredRoles = mockGetResponse.Roles;
    });

    it('should return true when all filtered roles are selected', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      component.selectedRoleIDs.add('PHYS');
      expect(component.areAllFilteredSelected()).toBeTrue();
    });

    it('should return false when some filtered roles are not selected', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      expect(component.areAllFilteredSelected()).toBeFalse();
    });

    it('should return false when no filtered roles are selected', () => {
      expect(component.areAllFilteredSelected()).toBeFalse();
    });

    it('should return false when filteredRoles is empty', () => {
      component.filteredRoles = [];
      expect(component.areAllFilteredSelected()).toBeFalse();
    });
  });

  describe('areAllVisibleSelected', () => {
    it('should delegate to areAllFilteredSelected', () => {
      component.filteredRoles = mockGetResponse.Roles;
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      component.selectedRoleIDs.add('PHYS');
      expect(component.areAllVisibleSelected()).toBeTrue();
    });

    it('should return false when not all filtered roles are selected', () => {
      component.filteredRoles = mockGetResponse.Roles;
      component.selectedRoleIDs.add('ADMN');
      expect(component.areAllVisibleSelected()).toBeFalse();
    });
  });

  describe('areSomeVisibleSelected', () => {
    beforeEach(() => {
      component.filteredRoles = mockGetResponse.Roles;
    });

    it('should return true when some but not all filtered roles are selected', () => {
      component.selectedRoleIDs.add('ADMN');
      expect(component.areSomeVisibleSelected()).toBeTrue();
    });

    it('should return false when all filtered roles are selected', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      component.selectedRoleIDs.add('PHYS');
      expect(component.areSomeVisibleSelected()).toBeFalse();
    });

    it('should return false when no filtered roles are selected', () => {
      expect(component.areSomeVisibleSelected()).toBeFalse();
    });

    it('should return false when filteredRoles is empty', () => {
      component.filteredRoles = [];
      expect(component.areSomeVisibleSelected()).toBeFalse();
    });
  });

  describe('selectedCount', () => {
    it('should return the number of selected roles', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      expect(component.selectedCount).toBe(2);
    });

    it('should return 0 when no roles are selected', () => {
      expect(component.selectedCount).toBe(0);
    });
  });

  describe('onPageChange', () => {
    beforeEach(() => {
      component.allRoles = mockGetResponse.Roles;
      component.applyFilterAndPaginate();
    });

    it('should update currentPage and pageSize from event detail', () => {
      spyOn(component, 'applyFilterAndPaginate');
      const event = { detail: { page: 2, pageSize: 5 } } as CustomEvent<any>;
      component.onPageChange(event);

      expect(component.currentPage).toBe(2);
      expect(component.pageSize).toBe(5);
      expect(component.applyFilterAndPaginate).toHaveBeenCalled();
    });

    it('should call applyFilterAndPaginate after page change', () => {
      spyOn(component, 'applyFilterAndPaginate');
      const event = { detail: { page: 1, pageSize: 25 } } as CustomEvent<any>;
      component.onPageChange(event);

      expect(component.applyFilterAndPaginate).toHaveBeenCalled();
    });
  });

  describe('formatLastReset', () => {
    it('should return em dash for null date', () => {
      expect(component.formatLastReset(null)).toBe('\u2014');
    });

    it('should format valid date string', () => {
      const result = component.formatLastReset('2026-09-20T10:30:00Z');
      expect(result).toContain('Sep');
      expect(result).toContain('20');
      expect(result).toContain('2026');
    });

    it('should return em dash for invalid date string', () => {
      expect(component.formatLastReset('invalid-date')).toBe('\u2014');
    });
  });

  describe('confirmReset', () => {
    it('should not show toast on initial state when no roles are selected and hadSelection is false', () => {
      component.confirmReset();

      expect(mockToastService.genericToast).not.toHaveBeenCalled();
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should show warning toast when no roles are selected and hadSelection is true', () => {
      component.hadSelection = true;
      component.confirmReset();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'No roles selected.',
        '',
        'warning'
      );
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should open ConfirmResetModal with selectedCount', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');

      component.confirmReset();

      expect(mockModalService.show).toHaveBeenCalled();
      const modalCall = mockModalService.show.calls.mostRecent();
      const modalOptions = modalCall.args[1];
      expect(modalOptions.initialState?.['selectedCount']).toBe(2);
    });

    it('should execute reset when user confirms', () => {
      component.selectedRoleIDs.add('ADMN');
      mockRoleMaintenanceService.resetRoleSecurity.and.returnValue(of(mockResetResponse));

      const modalRef = { content: { confirmed: true } } as any;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmReset();

      (mockModalService.onHidden as EventEmitter<any>).emit();

      expect(mockRoleMaintenanceService.resetRoleSecurity).toHaveBeenCalledWith(['ADMN']);
    });

    it('should not execute reset when user cancels', () => {
      component.selectedRoleIDs.add('ADMN');

      const modalRef = { content: { confirmed: false } } as any;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmReset();

      (mockModalService.onHidden as EventEmitter<any>).emit();

      expect(mockRoleMaintenanceService.resetRoleSecurity).not.toHaveBeenCalled();
    });
  });

  describe('executeReset', () => {
    beforeEach(() => {
      component.allRoles = [...mockGetResponse.Roles];
      component.filteredRoles = [...mockGetResponse.Roles];
      component.displayedRoles = [...mockGetResponse.Roles];
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      mockRoleMaintenanceService.resetRoleSecurity.and.returnValue(of(mockResetResponse));
    });

    it('should call resetRoleSecurity with selected role IDs', () => {
      component['executeReset']();

      expect(mockRoleMaintenanceService.resetRoleSecurity).toHaveBeenCalledWith(
        jasmine.arrayContaining(['ADMN', 'NURS'])
      );
    });

    it('should show spinner during reset', () => {
      component['executeReset']();
      expect(mockSpinnerService.show).toHaveBeenCalled();
    });

    it('should set dataSaved to true on success without posting an audit row', () => {
      component['executeReset']();
      expect(component['dataSaved']).toBeTrue();
      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should show success toast on completion', () => {
      component['executeReset']();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Security reset complete',
        jasmine.stringContaining('2 role(s)'),
        'success'
      );
    });

    it('should update LastReset timestamps for affected roles', () => {
      component['executeReset']();

      const roleADMN = component.allRoles.find((r) => r.RoleID === 'ADMN');
      const roleNURS = component.allRoles.find((r) => r.RoleID === 'NURS');
      expect(roleADMN?.LastReset).toBe('2026-09-24T15:45:00Z');
      expect(roleNURS?.LastReset).toBe('2026-09-24T15:45:00Z');
    });

    it('should clear selection after successful reset', () => {
      component['executeReset']();

      expect(component.selectedRoleIDs.size).toBe(0);
    });

    it('should call applyFilterAndPaginate to refresh display', () => {
      spyOn(component, 'applyFilterAndPaginate');
      component['executeReset']();
      expect(component.applyFilterAndPaginate).toHaveBeenCalled();
    });

    it('should show error toast on failure', () => {
      mockRoleMaintenanceService.resetRoleSecurity.and.returnValue(
        throwError(() => new Error('Reset failed'))
      );

      component['executeReset']();

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith(
        'Reset failed',
        jasmine.stringContaining('Selection has been preserved')
      );
    });

    it('should leave dataSaved false and post no audit row when the reset fails', () => {
      mockRoleMaintenanceService.resetRoleSecurity.and.returnValue(
        throwError(() => new Error('Reset failed'))
      );

      component['executeReset']();

      expect(component['dataSaved']).toBeFalse();
      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should preserve selection on error', () => {
      mockRoleMaintenanceService.resetRoleSecurity.and.returnValue(
        throwError(() => new Error('Reset failed'))
      );

      component['executeReset']();

      expect(component.selectedRoleIDs.size).toBe(2);
    });

    it('should hide spinner on error', () => {
      mockRoleMaintenanceService.resetRoleSecurity.and.returnValue(
        throwError(() => new Error('Reset failed'))
      );

      component['executeReset']();

      expect(mockSpinnerService.hide).toHaveBeenCalled();
    });
  });

  describe('onHelp', () => {
    it('should call helpService.loadHelpDocument', () => {
      component.onHelp();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('');
    });
  });

  describe('cancelForm', () => {
    it('should leave the exit access log to ngOnDestroy', () => {
      component['accessLogId'] = 123;
      spyOn(component as any, 'purgeSelf');

      component.cancelForm();

      expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
    });

    it('should release lock before navigating', () => {
      component['lockID'] = 999;
      spyOn(component as any, 'getReturnRoute').and.returnValue('/dashboard');
      spyOn(component as any, 'purgeSelf');

      component.cancelForm();

      expect(mockLockingService.removeLock).toHaveBeenCalledWith(999);
    });

    it('should navigate to return route', () => {
      spyOn(component as any, 'getReturnRoute').and.returnValue('/dashboard');
      spyOn(component as any, 'purgeSelf');

      component.cancelForm();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/dashboard']);
    });

    it('should navigate to home when no return route', () => {
      spyOn(component as any, 'getReturnRoute').and.returnValue(null);
      spyOn(component as any, 'purgeSelf');

      component.cancelForm();

      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should call purgeSelf', () => {
      spyOn(component as any, 'purgeSelf');
      component.cancelForm();
      expect(component['purgeSelf']).toHaveBeenCalled();
    });
  });

  describe('getDataToStore', () => {
    it('should return storage entity with selected roles, search text, pagination, sort, and allRoles', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      component.searchText = 'test';
      component.currentPage = 3;
      component.pageSize = 25;
      component.allRoles = mockGetResponse.Roles;
      component.sortField = 'RoleName';
      component.sortOrder = -1;

      const data = component['getDataToStore']();

      expect(data.selectedRoleIDs).toEqual(jasmine.arrayContaining(['ADMN', 'NURS']));
      expect(data.searchText).toBe('test');
      expect(data.currentPage).toBe(3);
      expect(data.pageSize).toBe(25);
      expect(data.allRoles).toEqual(mockGetResponse.Roles);
      expect(data.sortField).toBe('RoleName');
      expect(data.sortOrder).toBe(-1);
    });

    it('should return defaults when no state is set', () => {
      component.searchText = '';

      const data = component['getDataToStore']();

      expect(data.selectedRoleIDs).toEqual([]);
      expect(data.searchText).toBe('');
      expect(data.currentPage).toBe(1);
      expect(data.pageSize).toBe(10);
      expect(data.allRoles).toEqual([]);
      expect(data.sortField).toBe('');
      expect(data.sortOrder).toBe(1);
    });

    it('should not persist access-log state (each visit logs its own entry/exit pair)', () => {
      component['accessLogId'] = 321;
      component['dataSaved'] = true;

      const data = component['getDataToStore']() as any;

      expect(data.accessLogId).toBeUndefined();
      expect(data.dataSaved).toBeUndefined();
    });
  });

  describe('ngOnDestroy', () => {
    it('should post the exit log closing the entry row on destroy', () => {
      component['accessLogId'] = 123;
      component['dataSaved'] = true;
      spyOn(component as any, 'saveDataToSessionStorage');
      component.ngOnDestroy();
      expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      const log = mockAccessLogService.addAuditLog.calls.mostRecent().args[0];
      expect(log.EntryLog).toBeFalse();
      expect(log.OID).toBe(123);
      expect(log.DataSaved).toBeTrue();
    });

    it('should release lock on destroy', () => {
      component['lockID'] = 555;
      spyOn(component as any, 'saveDataToSessionStorage');
      component.ngOnDestroy();
      expect(mockLockingService.removeLock).toHaveBeenCalledWith(555);
    });

    it('should not call removeLock when lockID is 0', () => {
      component['lockID'] = 0;
      spyOn(component as any, 'saveDataToSessionStorage');
      component.ngOnDestroy();
      expect(mockLockingService.removeLock).not.toHaveBeenCalled();
    });

    it('should save data to session storage', () => {
      spyOn(component as any, 'saveDataToSessionStorage');
      component.ngOnDestroy();
      expect(component['saveDataToSessionStorage']).toHaveBeenCalled();
    });

    it('should call parent ngOnDestroy', () => {
      spyOn(Object.getPrototypeOf(Object.getPrototypeOf(component)), 'ngOnDestroy');
      component.ngOnDestroy();
      // Verify component cleanup completes without errors
      expect(component).toBeTruthy();
    });
  });

  describe('AUDIT LOGGING', () => {
    const lastLog = () => mockAccessLogService.addAuditLog.calls.mostRecent().args[0];

    describe('logEntry', () => {
      it('should post an entry log with no Action, no saved data and OID 0', () => {
        component['logEntry']();
        expect(lastLog().Action).toBeNull();
        expect(lastLog().EntryLog).toBeTrue();
        expect(lastLog().DataSaved).toBeFalse();
        expect(lastLog().OID).toBe(0);
        expect(lastLog().FunctionCode).toBe('ROLEMT');
        expect(lastLog().GenericID).toBe('');
      });

      it('should zero patient, encounter and employee OIDs', () => {
        component['logEntry']();
        expect(lastLog().PatientOID).toBe(0);
        expect(lastLog().EncounterOID).toBe(0);
        expect(lastLog().EmployeeOID).toBe(0);
        expect(lastLog().IncorrectPatientOID).toBe(0);
      });

      it('should store accessLogId from response', () => {
        mockAccessLogService.addAuditLog.and.returnValue(of(789));
        component['logEntry']();
        expect(component['accessLogId']).toBe(789);
      });

      it('should close its own row when the entry ID arrives after the page was destroyed', () => {
        const entry$ = new Subject<number>();
        mockAccessLogService.addAuditLog.and.returnValues(entry$.asObservable(), of(0));
        spyOn(component as any, 'saveDataToSessionStorage');
        component['logEntry']();
        component.ngOnDestroy();
        expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);

        entry$.next(555);

        expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(2);
        expect(lastLog().EntryLog).toBeFalse();
        expect(lastLog().OID).toBe(555);
      });

      it('should handle logEntry error gracefully', () => {
        mockAccessLogService.addAuditLog.and.returnValue(throwError(() => new Error('Log failed')));
        expect(() => component['logEntry']()).not.toThrow();
      });
    });

    describe('logExit', () => {
      it('should not post when accessLogId is 0', () => {
        component['accessLogId'] = 0;
        component['logExit']();
        expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
      });

      it('should not post when user is not logged in', () => {
        component['accessLogId'] = 123;
        mockAuthenticationService.isUserLoggedIn.and.returnValue(false);
        (Object.getOwnPropertyDescriptor(mockAuthenticationService, 'loggedIn')?.get as jasmine.Spy)?.and?.returnValue(false);
        component['logExit']();
        expect(mockAccessLogService.addAuditLog).not.toHaveBeenCalled();
      });

      it('should close the entry row: EntryLog false, OID = accessLogId, no Action', () => {
        component['accessLogId'] = 123;
        component['logExit']();
        expect(lastLog().EntryLog).toBeFalse();
        expect(lastLog().OID).toBe(123);
        expect(lastLog().Action).toBeNull();
        expect(lastLog().DataSaved).toBeFalse();
        expect(lastLog().FunctionCode).toBe('ROLEMT');
      });

      it('should set DataSaved true when a reset succeeded this visit', () => {
        component['accessLogId'] = 123;
        component['dataSaved'] = true;
        component['logExit']();
        expect(lastLog().DataSaved).toBeTrue();
      });

      it('should post the exit log only once', () => {
        component['accessLogId'] = 123;
        component['logExit']();
        component['logExit']();
        expect(mockAccessLogService.addAuditLog).toHaveBeenCalledTimes(1);
      });

      it('should handle logExit error gracefully', () => {
        component['accessLogId'] = 123;
        mockAccessLogService.addAuditLog.and.returnValue(throwError(() => new Error('Log failed')));
        expect(() => component['logExit']()).not.toThrow();
      });
    });

    it('should write one entry and one linked exit for open, reset, reset, close', () => {
      mockAccessLogService.addAuditLog.and.returnValue(of(900));
      component.ngOnInit();
      component.selectedRoleIDs = new Set(['ADMN']);
      mockRoleMaintenanceService.resetRoleSecurity.and.returnValue(of(mockResetResponse));
      component['executeReset']();
      component.selectedRoleIDs = new Set(['NURS']);
      component['executeReset']();
      spyOn(component as any, 'purgeSelf');
      component.cancelForm();
      // cancelForm navigates away, which destroys the component
      component.ngOnDestroy();

      const logs = mockAccessLogService.addAuditLog.calls.allArgs().map((args) => args[0]);
      expect(logs.length).toBe(2);
      expect(logs[0].EntryLog).toBeTrue();
      expect(logs[1].EntryLog).toBeFalse();
      expect(logs[1].OID).toBe(900);
      expect(logs[1].DataSaved).toBeTrue();
    });
  });

  describe('INTEGRATION SCENARIOS', () => {
    it('should handle complete workflow: load, search, select, and reset', () => {
      // Load roles
      component.ngOnInit();
      expect(component.allRoles.length).toBe(3);

      // Search
      component.searchText = 'ST';
      component.applyFilterAndPaginate();
      expect(component.filteredRoles.length).toBe(2);

      // Select
      component.toggleRoleSelection('ADMN');
      component.toggleRoleSelection('NURS');
      expect(component.selectedCount).toBe(2);

      // Reset
      mockRoleMaintenanceService.resetRoleSecurity.and.returnValue(of(mockResetResponse));
      component['executeReset']();
      expect(component.selectedCount).toBe(0);
    });

    it('should handle pill close event', () => {
      spyOn(component, 'cancelForm');

      component.ngOnInit();

      const pillIndex = component['footerItemIndex'];
      mockOpenitemsService.pillCloseEvent.next({ id: pillIndex });

      expect(component.cancelForm).toHaveBeenCalled();
    });

    it('should not cancel on pill close event for different pill', () => {
      spyOn(component, 'cancelForm');

      component.ngOnInit();

      const pillIndex = component['footerItemIndex'];
      mockOpenitemsService.pillCloseEvent.next({ id: pillIndex + 999 });

      expect(component.cancelForm).not.toHaveBeenCalled();
    });

    it('should handle search with pagination: search resets to first page', () => {
      component.ngOnInit();
      component.currentPage = 2;

      component.searchText = 'ADMN';
      component.onSearchChange();

      expect(component.currentPage).toBe(1);
      expect(component.filteredRoles.length).toBe(1);
    });
  });

  describe('Test IDs', () => {
    it('should export all expected container and header test IDs', () => {
      expect(RoleMaintenanceTestIds.container).toBe('role-maintenance-container');
      expect(RoleMaintenanceTestIds.pageTitle).toBe('role-maintenance-page-title');
      expect(RoleMaintenanceTestIds.readOnlyBadge).toBe('role-maintenance-read-only-badge');
      expect(RoleMaintenanceTestIds.readOnlyIcon).toBe('role-maintenance-read-only-icon');
      expect(RoleMaintenanceTestIds.readOnlyMessage).toBe('role-maintenance-read-only-message');
    });

    it('should export instruction text test ID', () => {
      expect(RoleMaintenanceTestIds.instructionText).toBe('role-maintenance-instruction-text');
    });

    it('should export all search toolbar test IDs', () => {
      expect(RoleMaintenanceTestIds.searchToolbar).toBe('role-maintenance-search-toolbar');
      expect(RoleMaintenanceTestIds.searchInput).toBe('role-maintenance-search-input');
      expect(RoleMaintenanceTestIds.searchIcon).toBe('role-maintenance-search-icon');
      expect(RoleMaintenanceTestIds.searchClearBtn).toBe('role-maintenance-search-clear-btn');
      expect(RoleMaintenanceTestIds.selectedBadge).toBe('role-maintenance-selected-badge');
    });

    it('should export loading state test IDs', () => {
      expect(RoleMaintenanceTestIds.loadingContainer).toBe('role-maintenance-loading-container');
      expect(RoleMaintenanceTestIds.loadingText).toBe('role-maintenance-loading-text');
    });

    it('should export all role grid test IDs', () => {
      expect(RoleMaintenanceTestIds.roleGrid).toBe('role-maintenance-role-grid');
      expect(RoleMaintenanceTestIds.roleGridContainer).toBe('role-maintenance-role-grid-container');
      expect(RoleMaintenanceTestIds.roleGridHeader).toBe('role-maintenance-role-grid-header');
      expect(RoleMaintenanceTestIds.roleGridBody).toBe('role-maintenance-role-grid-body');
    });

    it('should export all table header test IDs', () => {
      expect(RoleMaintenanceTestIds.selectAllCheckbox).toBe('role-maintenance-select-all-checkbox');
      expect(RoleMaintenanceTestIds.roleIdHeader).toBe('role-maintenance-role-id-header');
      expect(RoleMaintenanceTestIds.roleIdSortIcon).toBe('role-maintenance-role-id-sort-icon');
      expect(RoleMaintenanceTestIds.roleNameHeader).toBe('role-maintenance-role-name-header');
      expect(RoleMaintenanceTestIds.roleNameSortIcon).toBe('role-maintenance-role-name-sort-icon');
      expect(RoleMaintenanceTestIds.lastResetHeader).toBe('role-maintenance-last-reset-header');
    });

    it('should export all table row test IDs', () => {
      expect(RoleMaintenanceTestIds.roleRow).toBe('role-maintenance-role-row');
      expect(RoleMaintenanceTestIds.roleRowCheckbox).toBe('role-maintenance-role-row-checkbox');
      expect(RoleMaintenanceTestIds.roleRowCode).toBe('role-maintenance-role-row-code');
      expect(RoleMaintenanceTestIds.roleRowName).toBe('role-maintenance-role-row-name');
      expect(RoleMaintenanceTestIds.roleRowLastReset).toBe('role-maintenance-role-row-last-reset');
    });

    it('should export empty state and action button test IDs', () => {
      expect(RoleMaintenanceTestIds.emptyRow).toBe('role-maintenance-empty-row');
      expect(RoleMaintenanceTestIds.emptyStateMessage).toBe('role-maintenance-empty-state-message');
      expect(RoleMaintenanceTestIds.bottomActionBar).toBe('role-maintenance-bottom-action-bar');
      expect(RoleMaintenanceTestIds.resetBtn).toBe('role-maintenance-reset-btn');
      expect(RoleMaintenanceTestIds.cancelBtn).toBe('role-maintenance-cancel-btn');
    });

    it('should generate row-specific test IDs via RoleMaintenanceRowTestIds', () => {
      const rowIds = RoleMaintenanceRowTestIds('ADMN');
      expect(rowIds.row).toBe('role-maintenance-role-row-ADMN');
      expect(rowIds.checkbox).toBe('role-maintenance-role-row-checkbox-ADMN');
      expect(rowIds.code).toBe('role-maintenance-role-row-code-ADMN');
      expect(rowIds.name).toBe('role-maintenance-role-row-name-ADMN');
      expect(rowIds.lastReset).toBe('role-maintenance-role-row-last-reset-ADMN');
    });

    it('should generate unique row test IDs for different roles', () => {
      const adminIds = RoleMaintenanceRowTestIds('ADMN');
      const nursIds = RoleMaintenanceRowTestIds('NURS');
      expect(adminIds.row).not.toBe(nursIds.row);
      expect(adminIds.checkbox).not.toBe(nursIds.checkbox);
    });
  });
});
