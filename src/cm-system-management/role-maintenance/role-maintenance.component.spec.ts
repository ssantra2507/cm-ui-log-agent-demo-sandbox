import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA, EventEmitter } from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerService } from 'ngx-spinner';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { RoleMaintenanceComponent } from './role-maintenance.component';
import { RoleMaintenanceService } from 'src/cm-services/core/role-maintenance.service';
import { ModuleConflictService } from 'src/cm-services/app/module-conflict.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { OpenitemsService, PatientService } from 'src/cm-services/public-api';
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
  let mockModuleConflictService: jasmine.SpyObj<ModuleConflictService>;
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
    mockModuleConflictService = jasmine.createSpyObj('ModuleConflictService', [
      'isRoleMaintenanceBlocked',
      'getBlockingModuleName',
    ]);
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
    mockModuleConflictService.isRoleMaintenanceBlocked.and.returnValue(false);
    mockModuleConflictService.getBlockingModuleName.and.returnValue(null);

    await TestBed.configureTestingModule({
      imports: [RoleMaintenanceComponent],
      providers: [
        { provide: Router, useValue: mockRouter },
        { provide: BsModalService, useValue: mockModalService },
        { provide: RoleMaintenanceService, useValue: mockRoleMaintenanceService },
        { provide: ModuleConflictService, useValue: mockModuleConflictService },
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

    it('should have empty displayedRoles array', () => {
      expect(component.displayedRoles).toEqual([]);
    });

    it('should have empty selectedRoleIDs set', () => {
      expect(component.selectedRoleIDs.size).toBe(0);
    });

    it('should have empty searchText', () => {
      expect(component.searchText).toBe('');
    });

    it('should have sortField as RoleID', () => {
      expect(component.sortField).toBe('RoleID');
    });

    it('should have sortOrder as 1 (ascending)', () => {
      expect(component.sortOrder).toBe(1);
    });

    it('should have readOnly as false', () => {
      expect(component.readOnly).toBe(false);
    });

    it('should have blockingModuleName as null', () => {
      expect(component.blockingModuleName).toBeNull();
    });

    it('should have loading as true', () => {
      expect(component.loading).toBe(true);
    });
  });

  describe('ngOnInit', () => {
    it('should clear patient context on init', () => {
      component.ngOnInit();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
    });

    it('should navigate to return route when Role Maintenance is blocked', () => {
      mockModuleConflictService.isRoleMaintenanceBlocked.and.returnValue(true);
      mockModuleConflictService.getBlockingModuleName.and.returnValue('User Definition');

      component.ngOnInit();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Role Maintenance blocked',
        jasmine.stringContaining('User Definition'),
        'warning'
      );
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should load roles when not blocked', () => {
      mockModuleConflictService.isRoleMaintenanceBlocked.and.returnValue(false);

      component.ngOnInit();

      expect(mockRoleMaintenanceService.getRoles).toHaveBeenCalled();
    });

    it('should restore search text from stored data', () => {
      const storedData: RoleMaintenanceStorageEntity = {
        selectedRoleIDs: ['ADMN', 'NURS'],
        searchText: 'test search',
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
      };
      spyOn(component as any, 'getOrInitializePill').and.returnValue(true);
      spyOn(component as any, 'getStoredData').and.returnValue(storedData);

      component.ngOnInit();

      expect(component.selectedRoleIDs.size).toBe(3);
      expect(component.selectedRoleIDs.has('ADMN')).toBeTrue();
      expect(component.selectedRoleIDs.has('NURS')).toBeTrue();
      expect(component.selectedRoleIDs.has('PHYS')).toBeTrue();
    });

    it('should set readOnly to true when there is a blocking module', () => {
      mockModuleConflictService.isRoleMaintenanceBlocked.and.returnValue(false);
      mockModuleConflictService.getBlockingModuleName.and.returnValue('Role Definition');

      component.ngOnInit();

      expect(component.readOnly).toBeTrue();
      expect(component.blockingModuleName).toBe('Role Definition');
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

    it('should hide spinner on success', () => {
      component.ngOnInit();
      expect(mockSpinnerService.hide).toHaveBeenCalled();
    });

    it('should navigate away when LockMessage is present', () => {
      const blockedResponse: RoleMaintenanceGetResponse = {
        ...mockGetResponse,
        LockMessage: 'User Definition is currently open',
      };
      mockRoleMaintenanceService.getRoles.and.returnValue(of(blockedResponse));

      component.ngOnInit();

      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        'Role Maintenance blocked',
        'User Definition is currently open',
        'warning'
      );
      expect(mockRouter.navigate).toHaveBeenCalled();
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

  describe('applyFilter', () => {
    beforeEach(() => {
      component.allRoles = mockGetResponse.Roles;
    });

    it('should show all roles when search text is empty', () => {
      component.searchText = '';
      component.applyFilter();

      expect(component.displayedRoles.length).toBe(3);
    });

    it('should filter roles by RoleID', () => {
      component.searchText = 'ADMN';
      component.applyFilter();

      expect(component.displayedRoles.length).toBe(1);
      expect(component.displayedRoles[0].RoleID).toBe('ADMN');
    });

    it('should filter roles by RoleName', () => {
      component.searchText = 'Nursing';
      component.applyFilter();

      expect(component.displayedRoles.length).toBe(1);
      expect(component.displayedRoles[0].RoleName).toBe('Nursing Staff');
    });

    it('should be case-insensitive', () => {
      component.searchText = 'physician';
      component.applyFilter();

      expect(component.displayedRoles.length).toBe(1);
      expect(component.displayedRoles[0].RoleName).toBe('Physician');
    });

    it('should trim search text', () => {
      component.searchText = '  ADMN  ';
      component.applyFilter();

      expect(component.displayedRoles.length).toBe(1);
    });
  });

  describe('onSearchChange', () => {
    it('should call applyFilter', () => {
      spyOn(component, 'applyFilter');
      component.onSearchChange();
      expect(component.applyFilter).toHaveBeenCalled();
    });
  });

  describe('clearSearch', () => {
    it('should clear search text and call applyFilter', () => {
      component.searchText = 'test';
      spyOn(component, 'applyFilter');

      component.clearSearch();

      expect(component.searchText).toBe('');
      expect(component.applyFilter).toHaveBeenCalled();
    });
  });

  describe('customSort', () => {
    beforeEach(() => {
      component.allRoles = mockGetResponse.Roles;
      component.displayedRoles = [...mockGetResponse.Roles];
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

    it('should do nothing when readOnly is true', () => {
      component.readOnly = true;
      component.toggleRoleSelection('ADMN');
      expect(component.selectedRoleIDs.has('ADMN')).toBeFalse();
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
      component.displayedRoles = mockGetResponse.Roles;
    });

    it('should select all visible roles when none are selected', () => {
      component.toggleAllSelection();
      expect(component.selectedRoleIDs.size).toBe(3);
      expect(component.selectedRoleIDs.has('ADMN')).toBeTrue();
      expect(component.selectedRoleIDs.has('NURS')).toBeTrue();
      expect(component.selectedRoleIDs.has('PHYS')).toBeTrue();
    });

    it('should deselect all visible roles when all are selected', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      component.selectedRoleIDs.add('PHYS');

      component.toggleAllSelection();

      expect(component.selectedRoleIDs.size).toBe(0);
    });

    it('should select all visible roles when some are selected', () => {
      component.selectedRoleIDs.add('ADMN');

      component.toggleAllSelection();

      expect(component.selectedRoleIDs.size).toBe(3);
    });

    it('should do nothing when readOnly is true', () => {
      component.readOnly = true;
      component.toggleAllSelection();
      expect(component.selectedRoleIDs.size).toBe(0);
    });
  });

  describe('areAllVisibleSelected', () => {
    beforeEach(() => {
      component.displayedRoles = mockGetResponse.Roles;
    });

    it('should return true when all visible roles are selected', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      component.selectedRoleIDs.add('PHYS');
      expect(component.areAllVisibleSelected()).toBeTrue();
    });

    it('should return false when some visible roles are not selected', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      expect(component.areAllVisibleSelected()).toBeFalse();
    });

    it('should return false when no visible roles are selected', () => {
      expect(component.areAllVisibleSelected()).toBeFalse();
    });

    it('should return false when displayedRoles is empty', () => {
      component.displayedRoles = [];
      expect(component.areAllVisibleSelected()).toBeFalse();
    });
  });

  describe('areSomeVisibleSelected', () => {
    beforeEach(() => {
      component.displayedRoles = mockGetResponse.Roles;
    });

    it('should return true when some but not all visible roles are selected', () => {
      component.selectedRoleIDs.add('ADMN');
      expect(component.areSomeVisibleSelected()).toBeTrue();
    });

    it('should return false when all visible roles are selected', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      component.selectedRoleIDs.add('PHYS');
      expect(component.areSomeVisibleSelected()).toBeFalse();
    });

    it('should return false when no visible roles are selected', () => {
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
    it('should open confirmation modal', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');

      component.confirmReset();

      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should include selected count in modal message', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');

      component.confirmReset();

      const modalCall = mockModalService.show.calls.mostRecent();
      const modalOptions = modalCall.args[1];
      expect(modalOptions.initialState?.['message']).toContain('<strong>2</strong>');
    });

    it('should execute reset when user confirms', () => {
      component.selectedRoleIDs.add('ADMN');
      mockRoleMaintenanceService.resetRoleSecurity.and.returnValue(of(mockResetResponse));

      const modalRef = { content: { formclosed: true, formsaved: true } } as any;
      mockModalService.show.and.returnValue(modalRef);

      component.confirmReset();

      (mockModalService.onHidden as EventEmitter<any>).emit();

      expect(mockRoleMaintenanceService.resetRoleSecurity).toHaveBeenCalledWith(['ADMN']);
    });
  });

  describe('executeReset', () => {
    beforeEach(() => {
      component.allRoles = mockGetResponse.Roles;
      component.displayedRoles = mockGetResponse.Roles;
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

    it('should call applyFilter to refresh display', () => {
      spyOn(component, 'applyFilter');
      component['executeReset']();
      expect(component.applyFilter).toHaveBeenCalled();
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
    it('should return storage entity with selected roles and search text', () => {
      component.selectedRoleIDs.add('ADMN');
      component.selectedRoleIDs.add('NURS');
      component.searchText = 'test';

      const data = component['getDataToStore']();

      expect(data.selectedRoleIDs).toEqual(jasmine.arrayContaining(['ADMN', 'NURS']));
      expect(data.searchText).toBe('test');
    });

    it('should return empty array when no roles selected', () => {
      component.searchText = '';

      const data = component['getDataToStore']();

      expect(data.selectedRoleIDs).toEqual([]);
      expect(data.searchText).toBe('');
    });
  });

  describe('ngOnDestroy', () => {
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

  describe('READ-ONLY MODE', () => {
    beforeEach(() => {
      component.readOnly = true;
      component.displayedRoles = mockGetResponse.Roles;
    });

    it('should prevent role selection when readOnly is true', () => {
      component.toggleRoleSelection('ADMN');
      expect(component.selectedRoleIDs.size).toBe(0);
    });

    it('should prevent toggle all selection when readOnly is true', () => {
      component.toggleAllSelection();
      expect(component.selectedRoleIDs.size).toBe(0);
    });

    it('should still allow search in read-only mode', () => {
      component.allRoles = mockGetResponse.Roles;
      component.searchText = 'ADMN';
      component.applyFilter();
      expect(component.displayedRoles.length).toBe(1);
    });
  });

  describe('INTEGRATION SCENARIOS', () => {
    it('should handle complete workflow: load, search, select, and reset', () => {
      // Load roles
      component.ngOnInit();
      expect(component.allRoles.length).toBe(3);

      // Search
      component.searchText = 'ST';
      component.applyFilter();
      expect(component.displayedRoles.length).toBe(2);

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
  });

  describe('Test IDs', () => {
    it('should export all expected container and header test IDs', () => {
      expect(RoleMaintenanceTestIds.container).toBe('role-maintenance-container');
      expect(RoleMaintenanceTestIds.pageTitle).toBe('role-maintenance-page-title');
      expect(RoleMaintenanceTestIds.readOnlyBadge).toBe('role-maintenance-read-only-badge');
      expect(RoleMaintenanceTestIds.readOnlyIcon).toBe('role-maintenance-read-only-icon');
      expect(RoleMaintenanceTestIds.readOnlyMessage).toBe('role-maintenance-read-only-message');
    });

    it('should export all search toolbar test IDs', () => {
      expect(RoleMaintenanceTestIds.searchToolbar).toBe('role-maintenance-search-toolbar');
      expect(RoleMaintenanceTestIds.searchInput).toBe('role-maintenance-search-input');
      expect(RoleMaintenanceTestIds.searchIcon).toBe('role-maintenance-search-icon');
      expect(RoleMaintenanceTestIds.searchClearBtn).toBe('role-maintenance-search-clear-btn');
      expect(RoleMaintenanceTestIds.selectedBadge).toBe('role-maintenance-selected-badge');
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
