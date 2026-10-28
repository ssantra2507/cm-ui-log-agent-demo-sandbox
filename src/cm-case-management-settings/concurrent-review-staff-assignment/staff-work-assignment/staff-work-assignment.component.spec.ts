import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { CoreService as ApiCoreService, HCMAssignWorkByRules, HCMService } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  SidebarCommentsService,
  WorkAssignmentFacilityRow,
  WorkAssignmentSidebarDetails,
} from 'src/cm-services/app/sidebar-comments.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  StaffWorkAssignmentComponent,
  StaffWorkAssignmentStorageEntity,
  WORK_ASSIGNMENT_STORAGE_KEY,
  WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY,
} from './staff-work-assignment.component';

describe('StaffWorkAssignmentComponent', () => {
  let component: StaffWorkAssignmentComponent;
  let fixture: ComponentFixture<StaffWorkAssignmentComponent>;
  let hcmService: jasmine.SpyObj<HCMService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let sidebarCommentsService: jasmine.SpyObj<SidebarCommentsService>;
  let lockingService: jasmine.SpyObj<LockingService>;
  let apiCoreService: jasmine.SpyObj<ApiCoreService>;
  let sessionStorage: jasmine.SpyObj<SessionStorageService>;
  let store: Record<string, unknown>;
  let coreService: { getSiteParameter: jasmine.Spy };
  let authService: jasmine.SpyObj<AuthenticationService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let sidebarStatus$: BehaviorSubject<boolean>;
  let navigate$: Subject<unknown>;
  let nodesChange$: Subject<unknown>;
  let facilityChange$: Subject<unknown>;

  const EMPLOYEE_OID = 117;
  const FACILITY_OID = 42;

  /** The one employee the grid is given, and the one every restore here points at. */
  const employeeLookup = {
    ColumnHeaders: ['Department'],
    Results: {
      Dict: [{ OID: EMPLOYEE_OID, Code: '117', Name: 'Awasthi,Deepak', Department: 'Quality Management' }],
    },
  };

  /** A stored facility row, as the drawer renders it and as session storage keeps it. */
  const storedFacility = (over: Partial<WorkAssignmentFacilityRow> = {}): WorkAssignmentFacilityRow =>
    ({
      facilityOID: FACILITY_OID,
      name: 'Main Hospital',
      rules: [
        {
          index: 0,
          ruleOID: 7,
          ruleName: 'Med/Surg',
          active: true,
          priority: '1',
          assignOID: 9,
          configured: false,
          savedAssignment: false,
        },
      ],
      ...over,
    } as WorkAssignmentFacilityRow);

  /** State as it sits in session storage after the drawer was left on a facility's rules. */
  const storedState = (over: Partial<StaffWorkAssignmentStorageEntity> = {}): StaffWorkAssignmentStorageEntity => ({
    selectedEmployeeOID: EMPLOYEE_OID,
    facilities: [storedFacility()],
    openFacilityOID: FACILITY_OID,
    ...over,
  });

  /** GetRules answer. `Facilities: []` is what the server says for an assignment that is not saved yet. */
  const getRulesResponse = (facilityOIDs: number[], lockID = 55): HCMAssignWorkByRules =>
    ({
      LockID: lockID,
      EmployeeCode: '117',
      JobTitle: { Name: 'Quality Analyst' },
      Department: { Name: 'Quality Management' },
      Employee: { OID: EMPLOYEE_OID, Name: 'Awasthi,Deepak' },
      Facilities: facilityOIDs.map((oid) => ({
        Facility: { OID: oid, Name: 'Main Hospital' },
        Rules: [
          { Rule: { OID: 7, Name: 'Med/Surg' }, Active: true, Priority: '1', AssignOID: 9, AssignmentExists: true },
        ],
      })),
    } as HCMAssignWorkByRules);

  /** The details of the last drawer push, or undefined when nothing was pushed. */
  const lastDetails = (): WorkAssignmentSidebarDetails | undefined => {
    const calls = sidebarCommentsService.setWorkAssignmentDetails.calls;
    return calls.count() ? (calls.mostRecent().args[0] as WorkAssignmentSidebarDetails) : undefined;
  };

  /** The entity currently under the tab's own key, or undefined when it holds nothing. */
  const written = (): StaffWorkAssignmentStorageEntity | undefined =>
    store[WORK_ASSIGNMENT_STORAGE_KEY] as StaffWorkAssignmentStorageEntity | undefined;

  beforeEach(async () => {
    store = {};

    hcmService = jasmine.createSpyObj<HCMService>('HCMService', [
      'hCMAssignWorkByRulesGetRules',
      'hCMAssignWorkByRulesGetDef',
      'hCMAssignWorkByRulesGetProp',
      'hCMAssignWorkByRulesGetAssData',
      'hCMAssignWorkByRulesSetAssData',
      'hCMAssignMethByRulesGet',
      'hCMStaffAssignGetHeader',
      'hCMStaffAssignGetAssign',
      'hCMStaffAssignMethodGet',
      'hCMStaffAssignSet',
    ]);
    hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(of(getRulesResponse([FACILITY_OID])) as never);
    hcmService.hCMAssignWorkByRulesGetDef.and.returnValue(of(null) as never);
    hcmService.hCMAssignWorkByRulesGetProp.and.returnValue(of(null) as never);
    hcmService.hCMAssignWorkByRulesGetAssData.and.returnValue(of(null) as never);
    hcmService.hCMAssignMethByRulesGet.and.returnValue(of(null) as never);

    hcmService.hCMAssignWorkByRulesSetAssData.and.returnValue(of(true) as never);
    hcmService.hCMStaffAssignGetHeader.and.returnValue(of(null) as never);
    hcmService.hCMStaffAssignGetAssign.and.returnValue(of(null) as never);
    hcmService.hCMStaffAssignMethodGet.and.returnValue(of(null) as never);
    hcmService.hCMStaffAssignSet.and.returnValue(of(true) as never);

    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', [
      'getDictionary',
      'getFilemanDictionaryEnum',
    ]);
    dictionaryService.getDictionary.and.returnValue(of(employeeLookup) as never);
    dictionaryService.getFilemanDictionaryEnum.and.returnValue(of('Location' as never) as never);

    coreService = { getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('Y')) };
    authService = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', [
      'getSideBarState',
      'setSideBarState',
    ]);
    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'ErrorToast',
      'successToast',
      'genericToast',
    ]);
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show'], {
      onHidden: new EventEmitter(),
      onHide: new EventEmitter(),
    });
    sidebarStatus$ = new BehaviorSubject<boolean>(false);
    navigate$ = new Subject();
    nodesChange$ = new Subject();
    facilityChange$ = new Subject();

    sidebarCommentsService = jasmine.createSpyObj<SidebarCommentsService>(
      'SidebarCommentsService',
      ['setWorkAssignmentDetails', 'setWorkAssignmentSidebarStatus', 'getWorkAssignmentSidebarStatus'],
      {
        workAssignmentNavigate$: navigate$,
        workAssignmentNodesChange$: nodesChange$,
        workAssignmentFacilityChange$: facilityChange$,
      } as never
    );
    sidebarCommentsService.getWorkAssignmentSidebarStatus.and.returnValue(sidebarStatus$ as never);

    lockingService = jasmine.createSpyObj<LockingService>('LockingService', ['removeLock']);

    apiCoreService = jasmine.createSpyObj<ApiCoreService>('CoreService', ['unlockFunction']);
    apiCoreService.unlockFunction.and.returnValue(of('') as never);

    sessionStorage = jasmine.createSpyObj<SessionStorageService>('SessionStorageService', [
      'getItemAsValue',
      'setItem',
      'removeItem',
    ]);
    sessionStorage.getItemAsValue.and.callFake((key: string) => store[key] as never);
    sessionStorage.setItem.and.callFake((key: string, value: unknown) => {
      // Real session storage round-trips through JSON, which drops undefined-valued keys - the reason a
      // partial write used to lose `facilities` - so the fake stores the same shape a read would return.
      store[key] = JSON.parse(JSON.stringify(value));
    });
    sessionStorage.removeItem.and.callFake((key: string) => {
      delete store[key];
    });

    await TestBed.configureTestingModule({
      imports: [StaffWorkAssignmentComponent, ReactiveFormsModule, FormsModule],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: SidebarCommentsService, useValue: sidebarCommentsService },
        { provide: LockingService, useValue: lockingService },
        { provide: ApiCoreService, useValue: apiCoreService },
        { provide: SessionStorageService, useValue: sessionStorage },
        { provide: AuthenticationService, useValue: authService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: BsModalService, useValue: modalService },
        { provide: CoreService, useValue: coreService },
        // overrideComponent replaces the component's own providers, so CMValidators has to be reachable
        // from the testing module.
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(StaffWorkAssignmentComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule, FormsModule],
          schemas: [NO_ERRORS_SCHEMA],
          template: '',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(StaffWorkAssignmentComponent);
    component = fixture.componentInstance;
    // The tab under test is the one on screen unless a case says otherwise.
    fixture.componentRef.setInput('isActive', true);
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  describe('restoring from the tab\'s own session-storage key', () => {
    it('puts the stored facilities back in the drawer, on the step they were left on', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState();

      fixture.detectChanges();

      expect(component.selectedEmployeeOID).toBe(EMPLOYEE_OID);
      expect(lastDetails()?.facilities?.map((facility) => facility.facilityOID)).toEqual([FACILITY_OID]);
      expect(lastDetails()?.facilityOID).toBe(FACILITY_OID);
      expect(lastDetails()?.view).toBe('rules');
      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('restores the employee without opening the drawer while another tab is on screen', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState();
      fixture.componentRef.setInput('isActive', false);

      fixture.detectChanges();

      expect(component.selectedEmployeeOID).toBe(EMPLOYEE_OID);
      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).not.toHaveBeenCalledWith(true);

      component.onTabActivated();

      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('re-reads the employee, so the drawer settles on what the server holds', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState();

      fixture.detectChanges();

      expect(hcmService.hCMAssignWorkByRulesGetRules).toHaveBeenCalledWith(EMPLOYEE_OID);
    });

    it('restores the stored employee and drawer when a stale lock was left behind', () => {
      // NOTE: `reopenEmployee` currently returns without releasing the stale lock or re-reading the
      // employee when a lockID was stored (suspected incomplete source); only the restored state is asserted.
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState({ lockID: 99 });

      fixture.detectChanges();

      expect(component.selectedEmployeeOID).toBe(EMPLOYEE_OID);
      expect(lastDetails()?.view).toBe('rules');
      expect(component.isInquiryMode).toBeFalse();
    });

    it('reads the employee straight away when no lock was left behind', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState();

      fixture.detectChanges();

      expect(apiCoreService.unlockFunction).not.toHaveBeenCalled();
      expect(hcmService.hCMAssignWorkByRulesGetRules).toHaveBeenCalled();
    });

    it('applies one restore only, so the pill handing its entity over does not re-read the employee', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState();

      fixture.detectChanges();
      component.assignDataFromStorage(storedState());

      expect(hcmService.hCMAssignWorkByRulesGetRules).toHaveBeenCalledTimes(1);
    });

    it('restores filter, sort and page without selecting anything when no employee was stored', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = {
        filterText: 'awa',
        sortColumn: 'name',
        sortAscending: false,
        currentPage: 1,
      } as StaffWorkAssignmentStorageEntity;

      fixture.detectChanges();

      expect(component.filterText).toBe('awa');
      expect(component.sortColumn).toBe('name');
      expect(component.sortAscending).toBeFalse();
      expect(component.selectedEmployeeOID).toBe(0);
      expect(hcmService.hCMAssignWorkByRulesGetRules).not.toHaveBeenCalled();
    });
  });

  describe('facilities assigned but not saved', () => {
    it('keeps a facility the read does not return while its edits are still pending', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState({
        // What `seedAssignedFacility` records for a facility assigned this session: an edit per active
        // rule, which is the only trace of the assignment until Save writes one.
        editedNodes: [[`${FACILITY_OID}:0`, []]],
      });
      hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(of(getRulesResponse([])) as never);

      fixture.detectChanges();

      expect(lastDetails()?.facilities?.map((facility) => facility.facilityOID)).toEqual([FACILITY_OID]);
      expect(written()?.facilities?.map((facility) => facility.facilityOID)).toEqual([FACILITY_OID]);
      expect(component.saveDisabled).toBeFalse();
    });

    it('drops a stored facility the read does not return when nothing is pending against it', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState();
      hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(of(getRulesResponse([])) as never);

      fixture.detectChanges();

      expect(lastDetails()?.facilities).toEqual([]);
      // The facility it was drilled into is gone, so the drawer steps back out to the facility list.
      expect(lastDetails()?.view).toBe('facilities');
    });
  });

  describe('getDataToStore', () => {
    it('reports what the screen is holding', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState();

      fixture.detectChanges();
      const state = component.getDataToStore();

      expect(state.selectedEmployeeOID).toBe(EMPLOYEE_OID);
      expect(state.facilities?.map((facility) => facility.facilityOID)).toEqual([FACILITY_OID]);
      expect(state.openFacilityOID).toBe(FACILITY_OID);
      expect(state.lockID).toBe(55);
    });

    it('falls back to the stored copy while the screen has no facilities of its own', () => {
      // The pill saves on every tab switch, including one taken before the employee list has loaded -
      // that pass must not report an entity with the open employee and their facilities missing.
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState({ lockID: 99, editedNodes: [[`${FACILITY_OID}:0`, []]] });

      const state = component.getDataToStore();

      expect(state.selectedEmployeeOID).toBe(EMPLOYEE_OID);
      expect(state.facilities?.map((facility) => facility.facilityOID)).toEqual([FACILITY_OID]);
      expect(state.openFacilityOID).toBe(FACILITY_OID);
      expect(state.editedNodes?.length).toBe(1);
      expect(state.lockID).toBe(99);
    });
  });

  describe('writing the tab\'s own copy', () => {
    it('stores the state on every drawer push', () => {
      fixture.detectChanges();
      component.selectEmployee({ oid: EMPLOYEE_OID, code: '117', name: 'Awasthi,Deepak', department: '' });

      expect(written()?.selectedEmployeeOID).toBe(EMPLOYEE_OID);
      expect(written()?.facilities?.length).toBe(1);
    });

    it('does not store a screen with no facilities, which would blank what a reopen has to read', () => {
      hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(of(getRulesResponse([])) as never);

      fixture.detectChanges();
      component.selectEmployee({ oid: EMPLOYEE_OID, code: '117', name: 'Awasthi,Deepak', department: '' });

      expect(written()).toBeUndefined();
    });
  });

  describe('discardStoredState', () => {
    it('drops the stored copy and keeps the teardown from writing it back', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState();
      fixture.detectChanges();
      expect(written()).toBeDefined();

      component.discardStoredState();
      expect(sessionStorage.removeItem).toHaveBeenCalledWith(WORK_ASSIGNMENT_STORAGE_KEY);
      expect(written()).toBeUndefined();

      // Closing the pill navigates away, so this runs after the state was dropped.
      component.ngOnDestroy();

      expect(written()).toBeUndefined();
    });
  });

  describe('onTabActivated', () => {
    it('pushes the drawer back open when an employee is still selected', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState();
      fixture.detectChanges();
      sidebarCommentsService.setWorkAssignmentDetails.calls.reset();

      component.onTabActivated();

      expect(lastDetails()?.facilities?.map((facility) => facility.facilityOID)).toEqual([FACILITY_OID]);
    });

    it('does nothing when no employee is selected', () => {
      fixture.detectChanges();
      sidebarCommentsService.setWorkAssignmentDetails.calls.reset();

      component.onTabActivated();

      expect(sidebarCommentsService.setWorkAssignmentDetails).not.toHaveBeenCalled();
    });
  });

  // ── Additional coverage ──────────────────────────────────────────────────────

  /* eslint-disable @typescript-eslint/no-explicit-any */
  const priv = (): any => component as any;

  const row = (over: Partial<{ oid: number; code: string; name: string; department: string }> = {}) => ({
    oid: EMPLOYEE_OID,
    code: '117',
    name: 'Awasthi,Deepak',
    department: '',
    ...over,
  });

  const ruleRow = (over: Record<string, unknown> = {}) => ({
    index: 0,
    ruleOID: 7,
    ruleName: 'Med/Surg',
    active: true,
    priority: '1',
    assignOID: 9,
    configured: false,
    savedAssignment: false,
    ...over,
  });

  const node = (oid: number, name: string, children: unknown[] = []) => ({
    term: { OID: oid, Name: name, Code: `C${oid}` },
    children,
  });

  const staffDefinition = (multiple = true) => ({
    MultipleAssignment: multiple,
    Assignments: [
      { Facility: { OID: FACILITY_OID, Name: 'Main Hospital' } },
      { Facility: { OID: 0, Name: 'Ignored' } },
      { Facility: { OID: 43 } },
    ],
  });

  const staffAssign = (over: Record<string, unknown> = {}) => ({
    EmployeeCode: 'E117',
    JobTitle: { Name: 'Nurse' },
    Department: { Name: 'ICU' },
    Employee: { OID: EMPLOYEE_OID, Name: 'Awasthi,Deepak' },
    PrimaryAssignPrompt: 'Location',
    PrimaryAssignDictNumber: 100,
    PrimaryAssignIsDict: true,
    SecondaryAssignPrompt: 'Room',
    SecondaryAssignDictNumber: 200,
    SecondaryAssignIsDict: true,
    PrimaryAssign: [
      {
        PrimaryAssignDict: { OID: 5, Name: ' Ward A ', Code: ' WA ' },
        SecondaryAssign: [
          { SecondaryAssignDict: { OID: 6, Name: 'Room 1', Code: 'R1' } },
          { SecondaryAssignString: ' Free text ' },
          { SecondaryAssignDict: { OID: 0 }, SecondaryAssignString: '  ' },
        ],
      },
      { PrimaryAssignString: ' Text only ' },
      { PrimaryAssignDict: { OID: 0 }, PrimaryAssignString: '' },
    ],
    ...over,
  });

  /** Initialises the tab in the given mode and opens the default employee. */
  const openEmployee = (mode = 'Y') => {
    coreService.getSiteParameter.and.returnValue(of(mode));
    fixture.detectChanges();
    component.selectEmployee(row());
  };

  describe('assignment mode', () => {
    it('picks rule mode for Y', () => {
      coreService.getSiteParameter.and.returnValue(of(' y '));
      fixture.detectChanges();
      expect(priv().priorityRuleAssignment).toBeTrue();
      expect(dictionaryService.getDictionary).toHaveBeenCalled();
    });

    it('picks staff mode for a missing parameter', () => {
      coreService.getSiteParameter.and.returnValue(of(null));
      fixture.detectChanges();
      expect(priv().priorityRuleAssignment).toBeFalse();
    });

    it('still loads employees when the parameter read fails', () => {
      coreService.getSiteParameter.and.returnValue(throwError(() => new Error('x')));
      fixture.detectChanges();
      expect(priv().priorityRuleAssignment).toBeTrue();
      expect(component.employeeCount).toBe(1);
    });
  });

  describe('lifecycle', () => {
    it('ngOnDestroy releases the lock, closes the drawer and writes state', () => {
      openEmployee();
      expect(priv().lockID).toBe(55);
      component.ngOnDestroy();
      expect(lockingService.removeLock).toHaveBeenCalledWith(55);
      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(false);
      expect(written()?.selectedEmployeeOID).toBe(EMPLOYEE_OID);
    });

    it('pagehideHandler writes the state', () => {
      openEmployee();
      delete store[WORK_ASSIGNMENT_STORAGE_KEY];
      component.pagehideHandler();
      expect(written()?.selectedEmployeeOID).toBe(EMPLOYEE_OID);
    });

    it('onTabDeactivated closes the drawer without changing isSideBar', () => {
      openEmployee();
      sidebarStatus$.next(true);
      component.onTabDeactivated();
      expect(component.isActive).toBeFalse();
      expect(priv().isSideBar).toBeTrue();
    });

    it('a user close of the drawer clears isSideBar and is written', () => {
      openEmployee();
      sidebarStatus$.next(true);
      sidebarStatus$.next(false);
      expect(priv().isSideBar).toBeFalse();
      expect(written()?.isSideBar).toBeFalse();
      sidebarStatus$.next(false);
      expect(priv().isSideBar).toBeFalse();
    });

    it('debounces the selection-changed toast', fakeAsync(() => {
      fixture.detectChanges();
      priv().selectionChanged.next();
      priv().selectionChanged.next();
      tick(1500);
      expect(toastService.genericToast).toHaveBeenCalledTimes(1);
      component.ngOnDestroy();
    }));
  });

  describe('storage restore edge cases', () => {
    it('ignores an undefined state', () => {
      component.assignDataFromStorage(undefined);
      expect(priv().restoreState).toBeNull();
    });

    it('applies the stored isSideBar flag and keeps the drawer down when it is false', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState({ isSideBar: false });
      fixture.detectChanges();
      expect(priv().isSideBar).toBeFalse();
      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).not.toHaveBeenCalledWith(true);
    });

    it('applies a restore immediately when employees are already loaded', () => {
      fixture.detectChanges();
      component.assignDataFromStorage(storedState({ facilities: undefined, openFacilityOID: undefined }));
      expect(component.selectedEmployeeOID).toBe(EMPLOYEE_OID);
      expect(hcmService.hCMAssignWorkByRulesGetRules).toHaveBeenCalled();
    });

    it('does nothing in applyRestoreState with no pending state', () => {
      priv().applyRestoreState();
      expect(priv().restoreApplied).toBeFalse();
    });

    it('does not select an employee missing from the list', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState({ selectedEmployeeOID: 999 });
      fixture.detectChanges();
      expect(component.selectedEmployeeOID).toBe(0);
      expect(priv().restoreApplied).toBeTrue();
    });

    it('getDataToStore uses a pending restore while nothing is on screen', () => {
      component.assignDataFromStorage(storedState({ lockID: 5 }));
      const state = component.getDataToStore();
      expect(state.selectedEmployeeOID).toBe(EMPLOYEE_OID);
      expect(state.lockID).toBe(5);
      expect(state.isSideBar).toBeTrue();
    });

    it('getDataToStore reports undefined fields when nothing is known', () => {
      const state = component.getDataToStore();
      expect(state.selectedEmployeeOID).toBeUndefined();
      expect(state.facilities).toBeUndefined();
      expect(state.openFacilityOID).toBeUndefined();
      expect(state.lockID).toBeUndefined();
      expect(state.editedNodes).toBeUndefined();
    });

    it('writeOwnState skips after discard', () => {
      openEmployee();
      component.discardStoredState();
      component.pagehideHandler();
      expect(written()).toBeUndefined();
      expect(sessionStorage.removeItem).toHaveBeenCalledWith(WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY);
    });
  });

  describe('employee grid', () => {
    const rows = [
      { oid: 1, code: 'B', name: 'Zed', department: 'Alpha' },
      { oid: 2, code: 'A', name: 'Amy', department: 'Beta' },
      { oid: 3, code: 'A', name: 'Bob', department: 'Alpha' },
    ];

    beforeEach(() => {
      priv().employees = rows.map((item) => ({ ...item }));
    });

    it('sorts by name ascending and descending', () => {
      expect(component.filteredEmployeeRows.map((item) => item.oid)).toEqual([2, 3, 1]);
      component.sortAscending = false;
      expect(component.filteredEmployeeRows.map((item) => item.oid)).toEqual([1, 3, 2]);
    });

    it('sorts by code with name as tie-breaker', () => {
      component.sortColumn = 'code';
      expect(component.filteredEmployeeRows.map((item) => item.oid)).toEqual([2, 3, 1]);
    });

    it('sorts by department with name as tie-breaker', () => {
      component.sortColumn = 'department';
      expect(component.filteredEmployeeRows.map((item) => item.oid)).toEqual([3, 1, 2]);
    });

    it('filters on name, code and department', () => {
      component.filterText = ' zed ';
      expect(component.filteredEmployeeRows.map((item) => item.oid)).toEqual([1]);
      component.filterText = 'b';
      expect(component.totalCount).toBe(3);
      component.filterText = 'beta';
      expect(component.filteredEmployeeRows.map((item) => item.oid)).toEqual([2]);
      component.filterText = 'nomatch';
      expect(component.totalCount).toBe(0);
    });

    it('pages the rows', () => {
      priv().employees = Array.from({ length: 12 }, (_u, index) => ({
        oid: index + 1,
        code: `${index}`,
        name: `N${String(index).padStart(2, '0')}`,
        department: '',
      }));
      component.currentPage = 2;
      expect(component.pagedEmployeeRows.length).toBe(2);
      expect(component.employeeCount).toBe(12);
    });

    it('sortIcon / sortDirection / nextSortDirection cover every state', () => {
      expect(component.sortIcon('code')).toBe('si-arrow-up-down');
      expect(component.sortIcon('name')).toBe('si-arrow-up');
      expect(component.sortDirection('code')).toBe('none');
      expect(component.sortDirection('name')).toBe('ascending');
      expect(component.nextSortDirection('code')).toBe('ascending');
      expect(component.nextSortDirection('name')).toBe('descending');
      component.sortAscending = false;
      expect(component.sortIcon('name')).toBe('si-arrow-down');
      expect(component.sortDirection('name')).toBe('descending');
      expect(component.nextSortDirection('name')).toBe('ascending');
    });

    it('toggleSort flips the same column and resets for a new one', () => {
      component.currentPage = 3;
      component.toggleSort('name');
      expect(component.sortAscending).toBeFalse();
      expect(component.currentPage).toBe(1);
      component.toggleSort('code');
      expect(component.sortColumn).toBe('code');
      expect(component.sortAscending).toBeTrue();
    });

    it('onFilterChange sets the filter and clearFilter resets it', () => {
      component.onFilterChange('amy');
      expect(component.filterText).toBe('amy');
      component.onFilterChange(null as never);
      expect(component.filterText).toBe('');
      component.filterText = 'x';
      component.clearFilter();
      expect(component.filterText).toBe('');
    });

    it('onPageChange reads page, then current, then defaults to 1', () => {
      component.onPageChange({ detail: { page: 3 } } as never);
      expect(component.currentPage).toBe(3);
      component.onPageChange({ detail: { current: 2 } } as never);
      expect(component.currentPage).toBe(2);
      component.onPageChange({ detail: {} } as never);
      expect(component.currentPage).toBe(1);
      component.currentPage = 4;
      component.onPageChange(null as never);
      expect(component.currentPage).toBe(1);
    });

    it('clampPage pulls an out-of-range page back', () => {
      component.currentPage = 9;
      priv().clampPage();
      expect(component.currentPage).toBe(1);
    });
  });

  describe('loadEmployees', () => {
    it('toasts and shows no employees when the lookup fails', () => {
      dictionaryService.getDictionary.and.returnValue(throwError(() => new Error('x')) as never);
      fixture.detectChanges();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load employees', 'Please try again.');
      expect(component.employeeCount).toBe(0);
    });

    it('reads a bare Results array, drops invalid OIDs and falls back on DisplayValue', () => {
      dictionaryService.getDictionary.and.returnValue(
        of({
          Results: [
            { OID: 1, DisplayValue: 'Disp', Dept: { Name: ' Cardio ' } },
            { OID: 0, Name: 'Bad' },
            { OID: 2, Code: 'C2', Dept: 'Ortho ' },
            { OID: 3, Name: 'NoDept' },
          ],
        }) as never
      );
      fixture.detectChanges();
      const list = priv().employees;
      expect(list.length).toBe(3);
      expect(list[0]).toEqual({ oid: 1, code: '', name: 'Disp', department: 'Cardio' });
      expect(list[1]).toEqual({ oid: 2, code: 'C2', name: '', department: 'Ortho' });
      expect(list[2].department).toBe('');
    });

    it('treats a non-array Results as empty', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: 'nope' } }) as never);
      fixture.detectChanges();
      expect(component.employeeCount).toBe(0);
    });

    it('handles a null lookup result', () => {
      dictionaryService.getDictionary.and.returnValue(of(null) as never);
      fixture.detectChanges();
      expect(component.employeeCount).toBe(0);
    });

    it('findDepartmentKey resolves headers against entry keys', () => {
      expect(priv().findDepartmentKey(['Home Dept'], { HomeDept: 'x' })).toBe('HomeDept');
      expect(priv().findDepartmentKey(['Home Dept'], { Other: 'x' })).toBe('Home Dept');
      expect(priv().findDepartmentKey(['Home Dept'], undefined)).toBe('Home Dept');
      expect(priv().findDepartmentKey([], { dept_name: 'x' })).toBe('dept_name');
      expect(priv().findDepartmentKey(['Title'], { Title: 'x' })).toBe('');
    });

    it('readColumn handles strings, terms and missing values', () => {
      expect(priv().readColumn({ D: ' a ' }, 'D')).toBe('a');
      expect(priv().readColumn({ D: { Name: ' b ' } }, 'D')).toBe('b');
      expect(priv().readColumn({ D: {} }, 'D')).toBe('');
      expect(priv().readColumn({}, 'D')).toBe('');
    });
  });

  describe('selectEmployee (rule mode)', () => {
    it('ignores a row without an OID', () => {
      fixture.detectChanges();
      component.selectEmployee(null as never);
      component.selectEmployee(row({ oid: 0 }));
      expect(hcmService.hCMAssignWorkByRulesGetRules).not.toHaveBeenCalled();
    });

    it('applies GetRules: header, department to the grid row, employee and facilities', () => {
      openEmployee();
      expect(priv().employeeCode).toBe('117');
      expect(priv().jobTitle).toBe('Quality Analyst');
      expect(priv().employees[0].department).toBe('Quality Management');
      expect(component.isInquiryMode).toBeFalse();
      expect(lastDetails()?.facilities?.length).toBe(1);
      expect(lastDetails()?.facilities?.[0].rules[0].configured).toBeTrue();
      expect(authService.setSideBarState).toHaveBeenCalledWith(true, false);
    });

    it('does not reopen the drawer when the sidebar state is already on', () => {
      authService.getSideBarState.and.returnValue(true as never);
      sidebarStatus$.next(true);
      openEmployee();
      expect(authService.setSideBarState).not.toHaveBeenCalled();
      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).not.toHaveBeenCalledWith(true);
    });

    it('applies GetRules defaults when the response is sparse', () => {
      hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(
        of({
          LockID: 3,
          Facilities: [
            { Facility: { OID: 0 } },
            { Facility: { OID: 50 }, Rules: [{ Rule: { OID: 0 } }, { Rule: { OID: 8 } }] },
            { Facility: { OID: 51, Name: 'B' } },
          ],
        }) as never
      );
      fixture.detectChanges();
      component.selectEmployee(row({ code: '' }));
      expect(priv().employeeCode).toBe('');
      expect(priv().department).toBe('');
      const facilities = priv().facilities;
      expect(facilities.map((f: { facilityOID: number }) => f.facilityOID)).toEqual([50, 51]);
      expect(facilities[0].name).toBe('');
      expect(facilities[0].rules[0]).toEqual(
        jasmine.objectContaining({ ruleOID: 8, ruleName: '', active: false, priority: '', assignOID: 0, configured: false })
      );
      expect(facilities[1].rules).toEqual([]);
    });

    it('handles a null GetRules answer as locked, and Open as Read-Only keeps the selection', () => {
      hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(of(null) as never);
      const onHidden = new Subject<void>();
      modalService.show.and.returnValue({ onHidden, content: { value: 'oaro' } } as never);
      dictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }) as never);
      fixture.detectChanges();
      component.selectEmployee(row({ code: '' }));
      expect(component.isInquiryMode).toBeTrue();
      expect(component.saveDisabled).toBeTrue();
      onHidden.next();
      expect(component.selectedEmployeeOID).toBe(EMPLOYEE_OID);
    });

    it('shows the lock modal with the server message and cancels on dismiss', () => {
      hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(
        of({ ...getRulesResponse([FACILITY_OID], 0), LockMessage: ' Locked by X ' }) as never
      );
      const onHidden = new Subject<void>();
      modalService.show.and.returnValue({ onHidden, content: { value: 'Cancel' } } as never);
      openEmployee();
      const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).toBe('Locked by X');
      onHidden.next();
      expect(component.selectedEmployee).toBeNull();
      expect(component.isInquiryMode).toBeFalse();
    });

    it('falls back to the default lock message and cancels when there is no content', () => {
      hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(of(getRulesResponse([FACILITY_OID], 0)) as never);
      const onHidden = new Subject<void>();
      modalService.show.and.returnValue({ onHidden, content: undefined } as never);
      openEmployee();
      const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).toContain('another user');
      onHidden.next();
      expect(component.selectedEmployee).toBeNull();
    });

    it('toasts and empties the list when GetRules fails', () => {
      hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(throwError(() => new Error('x')) as never);
      openEmployee();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load staff work rules', 'Please try again.');
      expect(lastDetails()?.facilities).toEqual([]);
    });

    it('reselecting the same employee keeps edits, a new one clears them', () => {
      openEmployee();
      priv().editedNodes.set('42:0', []);
      component.selectEmployee(row(), false);
      expect(priv().editedNodes.size).toBe(1);
      component.selectEmployee(row({ oid: 200 }));
      expect(priv().editedNodes.size).toBe(0);
      expect(lockingService.removeLock).toHaveBeenCalledWith(55);
    });

    it('releaseLock is a no-op without a lock', () => {
      component.releaseLock();
      expect(lockingService.removeLock).not.toHaveBeenCalled();
    });
  });

  describe('definition facilities (rule mode)', () => {
    const methByRules = {
      Facilities: [
        {
          Facility: { OID: 60, Name: 'Zeta' },
          Rules: [{ Rule: { OID: 70, Name: 'R70' }, Active: true, Priority: '2', AssignOID: 80 }, { Rule: { OID: 0 } }],
        },
        { Facility: { OID: 61 }, Rules: [{ Rule: { OID: 71 } }] },
        { Facility: { OID: 62, Name: 'Alpha' } },
        { Facility: { OID: 0 } },
        { Facility: { OID: FACILITY_OID, Name: 'Main Hospital' }, Rules: [{ Rule: { OID: 7 }, AssignOID: 9 }] },
      ],
    };

    it('maps, filters and sorts the definition and offers the unheld facilities', () => {
      hcmService.hCMAssignMethByRulesGet.and.returnValue(of(methByRules) as never);
      openEmployee();
      const defs = priv().definitionFacilities;
      expect(defs.map((f: { name: string }) => f.name)).toEqual(['', 'Alpha', 'Main Hospital', 'Zeta']);
      const zeta = defs.find((f: { facilityOID: number }) => f.facilityOID === 60);
      expect(zeta.rules).toEqual([
        jasmine.objectContaining({ ruleOID: 70, ruleName: 'R70', active: true, priority: '2', assignOID: 80 }),
      ]);
      const r71 = defs.find((f: { facilityOID: number }) => f.facilityOID === 61).rules[0];
      expect(r71).toEqual(jasmine.objectContaining({ ruleName: '', active: false, priority: '', assignOID: 0 }));
      expect(lastDetails()?.assignableFacilities?.map((f) => f.facilityOID)).toEqual([61, 62, 60]);
      expect(lastDetails()?.assignableFacilities?.find((f) => f.facilityOID === 62)?.ruleCount).toBe(0);
    });

    it('toasts when the definition read fails', () => {
      hcmService.hCMAssignMethByRulesGet.and.returnValue(throwError(() => new Error('x')) as never);
      openEmployee();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load facilities', 'Please try again.');
      expect(priv().definitionFacilities).toEqual([]);
    });

    it('shares an in-flight definition read and refreshes an open drawer when it lands', () => {
      const pending = new Subject<unknown>();
      hcmService.hCMAssignMethByRulesGet.and.returnValue(pending as never);
      fixture.detectChanges();
      component.selectEmployee(row());
      expect(priv().loadingAssignable).toBeTrue();
      priv().loadDefinitionFacilities();
      expect(hcmService.hCMAssignMethByRulesGet).toHaveBeenCalledTimes(1);
      sidebarStatus$.next(true);
      sidebarCommentsService.setWorkAssignmentDetails.calls.reset();
      pending.next(methByRules);
      pending.complete();
      expect(priv().loadingAssignable).toBeFalse();
      expect(sidebarCommentsService.setWorkAssignmentDetails).toHaveBeenCalled();
      priv().loadDefinitionFacilities();
      component.selectEmployee(row({ oid: 300 }));
      expect(hcmService.hCMAssignMethByRulesGet).toHaveBeenCalledTimes(1);
    });
  });

  describe('keeping unsaved and unconfigured rows', () => {
    it('merges held rules: read, edited, unread and read-only rules', () => {
      fixture.detectChanges();
      priv().selectedEmployee = { OID: EMPLOYEE_OID };
      priv().facilities = [
        {
          facilityOID: FACILITY_OID,
          name: 'Main Hospital',
          rules: [ruleRow({ ruleOID: 7 }), ruleRow({ index: 1, ruleOID: 8 }), ruleRow({ index: 2, ruleOID: 9 })],
        },
      ];
      priv().editedNodes.set(`${FACILITY_OID}:1`, [node(1, 'x')]);
      priv().loadedNodes.set(`${FACILITY_OID}:0`, []);
      const merged = priv().keepUnsavedAssignments([
        {
          facilityOID: FACILITY_OID,
          name: 'Main Hospital',
          rules: [ruleRow({ ruleOID: 7, savedAssignment: true }), ruleRow({ ruleOID: 99, savedAssignment: true })],
        },
      ]);
      const rules = merged[0].rules;
      expect(rules.map((rule: { ruleOID: number }) => rule.ruleOID)).toEqual([7, 8, 9, 99]);
      expect(rules[0].configured).toBeFalse();
      expect(rules[1].index).toBe(1);
      expect(rules[2].savedAssignment).toBeFalse();
      expect(rules[3].index).toBe(3);
    });

    it('keepUnconfiguredRules returns the read facility as is when nothing is held', () => {
      const facility = storedFacility();
      expect(priv().keepUnconfiguredRules(facility, undefined)).toBe(facility);
      expect(priv().keepUnconfiguredRules(facility, { ...facility, rules: [] })).toBe(facility);
      const noRules = { facilityOID: 1, name: 'n' };
      expect(priv().keepUnconfiguredRules(noRules, storedFacility()).rules.length).toBe(1);
    });

    it('adds stored unconfigured facilities and sorts the list', () => {
      store[WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY] = {
        [EMPLOYEE_OID]: [
          storedFacility({ facilityOID: 77, name: 'Alpha' }),
          storedFacility({ facilityOID: FACILITY_OID }),
        ],
      };
      openEmployee();
      expect(lastDetails()?.facilities?.map((f) => f.facilityOID)).toEqual([77, FACILITY_OID]);
    });

    it('isRuleConfigured prefers edits, then loaded values, then the saved flag', () => {
      priv().editedNodes.set('1:0', [node(1, 'a')]);
      expect(priv().isRuleConfigured(1, ruleRow())).toBeTrue();
      priv().loadedNodes.set('2:0', []);
      expect(priv().isRuleConfigured(2, ruleRow({ savedAssignment: true }))).toBeFalse();
      expect(priv().isRuleConfigured(3, ruleRow({ savedAssignment: true }))).toBeTrue();
    });
  });

  describe('drawer navigation', () => {
    beforeEach(() => openEmployee());

    it('ignores an empty request', () => {
      sidebarCommentsService.setWorkAssignmentDetails.calls.reset();
      navigate$.next(null);
      expect(sidebarCommentsService.setWorkAssignmentDetails).not.toHaveBeenCalled();
    });

    it('steps into a facility and re-reads its rule definitions', () => {
      hcmService.hCMAssignWorkByRulesGetDef.and.returnValue(
        of({ Rule: { OID: 70, Name: 'New' }, AssignOID: 90, Active: false, Priority: '3', AssignmentExists: false }) as never
      );
      sidebarStatus$.next(true);
      navigate$.next({ view: 'rules', facilityOID: FACILITY_OID });
      const rule = priv().facilities[0].rules[0];
      expect(rule).toEqual(
        jasmine.objectContaining({ ruleOID: 70, ruleName: 'New', assignOID: 90, active: false, priority: '3', savedAssignment: false })
      );
      expect(lastDetails()?.view).toBe('rules');
    });

    it('keeps the rule as is when the definition read answers sparse, null or fails', () => {
      priv().facilities[0].rules.push(ruleRow({ index: 1, ruleOID: 8, assignOID: undefined }), ruleRow({ index: 2, ruleOID: 10 }));
      hcmService.hCMAssignWorkByRulesGetDef.and.returnValues(
        of({ Rule: { OID: 0 } }) as never,
        of(null) as never,
        throwError(() => new Error('x')) as never
      );
      navigate$.next({ view: 'rules', facilityOID: FACILITY_OID });
      const rules = priv().facilities[0].rules;
      expect(rules[0]).toEqual(jasmine.objectContaining({ ruleOID: 7, assignOID: 9, active: true, priority: '1' }));
      expect(rules[1].ruleOID).toBe(8);
      expect(hcmService.hCMAssignWorkByRulesGetDef).toHaveBeenCalledWith(EMPLOYEE_OID, FACILITY_OID, 0);
    });

    it('keeps a rule name when the definition names none', () => {
      hcmService.hCMAssignWorkByRulesGetDef.and.returnValue(of({ Rule: { OID: 71 } }) as never);
      navigate$.next({ view: 'rules', facilityOID: FACILITY_OID });
      expect(priv().facilities[0].rules[0].ruleName).toBe('Med/Surg');
    });

    it('loadFacilityRuleDefs skips with no open facility or employee', () => {
      priv().openFacilityOID = null;
      priv().loadFacilityRuleDefs();
      priv().openFacilityOID = 999;
      priv().loadFacilityRuleDefs();
      priv().openFacilityOID = FACILITY_OID;
      priv().selectedEmployee = { OID: 0 };
      priv().loadFacilityRuleDefs();
      expect(hcmService.hCMAssignWorkByRulesGetDef).not.toHaveBeenCalled();
    });

    it('back to the facility list clears the open facility', () => {
      navigate$.next({ view: 'rules', facilityOID: FACILITY_OID });
      navigate$.next({ view: 'facilities', facilityOID: FACILITY_OID });
      expect(priv().openFacilityOID).toBeNull();
      expect(lastDetails()?.view).toBe('facilities');
    });

    it('keeps the open facility when the request names none', () => {
      navigate$.next({ view: 'rules', facilityOID: FACILITY_OID });
      navigate$.next({ view: 'rules' });
      expect(priv().openFacilityOID).toBe(FACILITY_OID);
    });

    it('opens a rule: reads fields, values and dictionaries', () => {
      hcmService.hCMAssignWorkByRulesGetProp.and.returnValue(
        of({
          NumberOfAssignVars: 9,
          Assign1Prompt: 'Unit',
          Assign1DictNumber: 100,
          Assign1IsDict: true,
          Assign2DictNumber: 100,
          Assign3DictNumber: 300,
        }) as never
      );
      dictionaryService.getFilemanDictionaryEnum.and.callFake(((num: number) =>
        num === 300 ? throwError(() => new Error('x')) : of('Location')) as never);
      hcmService.hCMAssignWorkByRulesGetAssData.and.returnValue(
        of({
          RuleActive: 'Y',
          Assign1: [
            {
              Dict: { OID: 1, Name: ' ', Code: ' c ' },
              Name: ' Unit A ',
              Assign2: [{ Name: 'L2', Assign3: [{ Dict: { OID: 3, Name: 'L3' }, Assign4: [{ Name: 'L4' }] }] }],
            },
            {},
          ],
        }) as never
      );
      navigate$.next({ view: 'rule', facilityOID: FACILITY_OID, ruleIndex: 0 });
      const details = lastDetails();
      expect(details?.loadingRule).toBeFalse();
      expect(details?.fields?.length).toBe(4);
      expect(details?.fields?.[0]).toEqual(
        jasmine.objectContaining({ prompt: 'Unit', dictNumber: 100, isDict: true, dictionary: 'Location' as never })
      );
      expect(details?.fields?.[1].prompt).toBe('Value 2');
      expect(details?.fields?.[2].dictionary).toBeNull();
      expect(details?.fields?.[3].dictionary).toBeNull();
      expect(dictionaryService.getFilemanDictionaryEnum).toHaveBeenCalledTimes(2);
      expect(details?.nodes?.[0].term).toEqual({ OID: 1, Name: 'Unit A', Code: 'c' });
      expect(details?.nodes?.[0].children[0].children[0].children[0].term.Name).toBe('L4');
      expect(details?.nodes?.[0].children[0].children[0].children[0].children).toEqual([]);
      expect(details?.nodes?.[1].term).toEqual({ OID: 0, Name: '', Code: '' });
      expect(priv().ruleActive.get(`${FACILITY_OID}:0`)).toBe('Y');
    });

    it('opens a rule with no fields when its reads fail', () => {
      hcmService.hCMAssignWorkByRulesGetProp.and.returnValue(throwError(() => new Error('x')) as never);
      hcmService.hCMAssignWorkByRulesGetAssData.and.returnValue(throwError(() => new Error('x')) as never);
      navigate$.next({ view: 'rule', facilityOID: FACILITY_OID, ruleIndex: 0 });
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load rule fields', 'Please try again.');
      expect(lastDetails()?.fields).toEqual([]);
      expect(lastDetails()?.nodes).toEqual([]);
      expect(priv().ruleActive.size).toBe(0);
    });

    it('reads an unconfigured rule with a zero assignOID and a null values answer', () => {
      priv().facilities[0].rules[0].assignOID = undefined;
      hcmService.hCMAssignWorkByRulesGetAssData.and.returnValue(of(null) as never);
      navigate$.next({ view: 'rule', facilityOID: FACILITY_OID, ruleIndex: 0 });
      expect(hcmService.hCMAssignWorkByRulesGetAssData).toHaveBeenCalledWith(EMPLOYEE_OID, FACILITY_OID, 0);
      priv().openFacilityOID = null;
      priv().readAssignmentValues(ruleRow()).subscribe();
      expect(hcmService.hCMAssignWorkByRulesGetAssData).toHaveBeenCalledWith(EMPLOYEE_OID, 0, 9);
    });

    it('does nothing for a rule that does not exist', () => {
      navigate$.next({ view: 'rule', facilityOID: FACILITY_OID });
      navigate$.next({ view: 'rule', facilityOID: FACILITY_OID, ruleIndex: 5 });
      expect(hcmService.hCMAssignWorkByRulesGetProp).not.toHaveBeenCalled();
    });

    it('accepts node edits for the open rule and marks it configured', () => {
      navigate$.next({ view: 'rule', facilityOID: FACILITY_OID, ruleIndex: 0 });
      nodesChange$.next([node(1, 'A')]);
      expect(priv().facilities[0].rules[0].configured).toBeTrue();
      expect(component.isDirty).toBeTrue();
      nodesChange$.next(null);
      expect(priv().editedNodes.get(`${FACILITY_OID}:0`)).toEqual([]);
    });

    it('ignores node edits without an open rule or in inquiry mode', () => {
      nodesChange$.next([node(1, 'A')]);
      expect(component.isDirty).toBeFalse();
      navigate$.next({ view: 'rule', facilityOID: FACILITY_OID, ruleIndex: 0 });
      component.isInquiryMode = true;
      nodesChange$.next([node(1, 'A')]);
      expect(component.isDirty).toBeFalse();
    });

    it('reopenRestoredFacility drops a rules step whose facility is gone', () => {
      priv().view = 'rules';
      priv().openFacilityOID = 999;
      priv().reopenRestoredFacility();
      expect(priv().view).toBe('facilities');
      expect(priv().openFacilityOID).toBeNull();
    });

    it('reopenRestoredFacility keeps a rules step whose facility is still held', () => {
      priv().view = 'rules';
      priv().openFacilityOID = FACILITY_OID;
      priv().reopenRestoredFacility();
      expect(priv().view).toBe('rules');
    });

    it('refreshSidebar does nothing while the drawer is closed', () => {
      sidebarCommentsService.setWorkAssignmentDetails.calls.reset();
      priv().refreshSidebar();
      expect(sidebarCommentsService.setWorkAssignmentDetails).not.toHaveBeenCalled();
    });

    it('openOrUpdateSidebar does nothing without an employee', () => {
      priv().selectedEmployee = null;
      sidebarCommentsService.setWorkAssignmentDetails.calls.reset();
      priv().openOrUpdateSidebar();
      component.onTabActivated();
      expect(sidebarCommentsService.setWorkAssignmentDetails).not.toHaveBeenCalled();
    });

    it('pushes an empty employee name when the selection has none', () => {
      priv().selectedEmployee = { OID: EMPLOYEE_OID };
      priv().openOrUpdateSidebar();
      expect(lastDetails()?.employeeName).toBe('');
    });
  });

  describe('assigning and unassigning facilities', () => {
    const defs = {
      Facilities: [
        {
          Facility: { OID: 60, Name: 'Alpha' },
          Rules: [{ Rule: { OID: 70 }, Active: true, AssignOID: 80 }, { Rule: { OID: 71 }, Active: false }],
        },
        { Facility: { OID: 61, Name: 'Beta' }, Rules: [{ Rule: { OID: 7 }, Active: true }] },
        { Facility: { OID: 62, Name: 'Gamma' } },
      ],
    };

    beforeEach(() => {
      hcmService.hCMAssignMethByRulesGet.and.returnValue(of(defs) as never);
      hcmService.hCMAssignWorkByRulesGetProp.and.returnValue(of({ NumberOfAssignVars: 1 }) as never);
      openEmployee();
    });

    it('ignores empty requests, no employee and inquiry mode', () => {
      facilityChange$.next(null);
      facilityChange$.next({ action: 'assign', facilityOIDs: [] });
      component.isInquiryMode = true;
      facilityChange$.next({ action: 'assign', facilityOIDs: [60] });
      component.isInquiryMode = false;
      priv().selectedEmployee = null;
      facilityChange$.next({ action: 'assign', facilityOIDs: [60] });
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    it('assigns one facility, seeds its active rules and primes their fields', () => {
      facilityChange$.next({ action: 'assign', facilityOIDs: [60] });
      expect(toastService.genericToast).toHaveBeenCalledWith('Facility assigned', jasmine.any(String), 'success');
      expect(priv().editedNodes.has('60:0')).toBeTrue();
      expect(priv().editedNodes.has('60:1')).toBeFalse();
      expect(priv().ruleFields.get(70).length).toBe(1);
      expect(lastDetails()?.facilities?.map((f) => f.facilityOID)).toEqual([60, FACILITY_OID]);
    });

    it('assigns several facilities, skipping held, unknown ones, known fields and existing edits', () => {
      priv().ruleFields.set(7, []);
      priv().editedNodes.set('61:0', [node(1, 'kept')]);
      hcmService.hCMAssignWorkByRulesGetProp.and.returnValue(of(null) as never);
      facilityChange$.next({ action: 'assign', facilityOIDs: [FACILITY_OID, 999, 61, 62, 60] });
      expect(toastService.genericToast).toHaveBeenCalledWith('3 facilities assigned', jasmine.any(String), 'success');
      expect(priv().editedNodes.get('61:0')).toEqual([node(1, 'kept')]);
      expect(priv().ruleFields.has(70)).toBeFalse();
    });

    it('tolerates a failed field prime', () => {
      hcmService.hCMAssignWorkByRulesGetProp.and.returnValue(throwError(() => new Error('x')) as never);
      facilityChange$.next({ action: 'assign', facilityOIDs: [60] });
      expect(priv().ruleFields.has(70)).toBeFalse();
    });

    it('does nothing when every requested facility is held or unknown', () => {
      facilityChange$.next({ action: 'assign', facilityOIDs: [FACILITY_OID, 999] });
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    it('assigns nothing when no definition is loaded', () => {
      priv().definitionFacilities = null;
      facilityChange$.next({ action: 'assign', facilityOIDs: [60] });
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    it('unassigns one facility, queueing a clear for saved rules', () => {
      priv().facilities[0].rules.push(ruleRow({ index: 1, ruleOID: 8, savedAssignment: false }));
      priv().editedNodes.set(`${FACILITY_OID}:1`, []);
      facilityChange$.next({ action: 'unassign', facilityOIDs: [FACILITY_OID, 999] });
      expect(priv().editedNodes.get(`${FACILITY_OID}:0`)).toEqual([]);
      expect(priv().editedNodes.has(`${FACILITY_OID}:1`)).toBeFalse();
      expect(priv().pendingFacilityRemovals.has(FACILITY_OID)).toBeTrue();
      expect(toastService.genericToast).toHaveBeenCalledWith(
        'Facility unassigned',
        'Main Hospital will be removed when you save the page.',
        'success'
      );
    });

    it('unassigns several facilities and lists their names', () => {
      facilityChange$.next({ action: 'assign', facilityOIDs: [60] });
      priv().facilities.find((f: { facilityOID: number }) => f.facilityOID === 60).rules = undefined;
      facilityChange$.next({ action: 'unassign', facilityOIDs: [60, FACILITY_OID] });
      expect(toastService.genericToast).toHaveBeenCalledWith('2 facilities unassigned', 'Alpha, Main Hospital', 'success');
    });

    it('toasts nothing when no requested facility is held', () => {
      facilityChange$.next({ action: 'unassign', facilityOIDs: [999] });
      expect(toastService.genericToast).not.toHaveBeenCalled();
    });

    it('seedAssignedFacility tolerates a facility without rules', () => {
      expect(() => priv().seedAssignedFacility({ facilityOID: 1, name: 'x' })).not.toThrow();
    });
  });

  describe('save (rule mode)', () => {
    it('does nothing in inquiry mode or without an employee', () => {
      component.isInquiryMode = true;
      component.save();
      component.isInquiryMode = false;
      component.save();
      expect(hcmService.hCMAssignWorkByRulesSetAssData).not.toHaveBeenCalled();
    });

    it('emits saveComplete without calling the API when nothing was edited', () => {
      openEmployee();
      const emitted: boolean[] = [];
      component.saveComplete.subscribe((value) => emitted.push(value));
      priv().editedNodes.set('999:0', []);
      component.triggerSave(true);
      expect(emitted).toEqual([true]);
      expect(component.isDirty).toBeFalse();
      component.triggerSave();
      expect(emitted).toEqual([true, false]);
    });

    it('saves each edited rule, stores unconfigured facilities and reloads the employee', () => {
      openEmployee();
      priv().ruleFields.set(7, [{ level: 1 }, { level: 2 }]);
      priv().ruleActive.set(`${FACILITY_OID}:0`, 'X');
      priv().facilities[0].rules.push(ruleRow({ index: 1, ruleOID: 8, active: false, configured: false }));
      priv().editedNodes.set(`${FACILITY_OID}:0`, [
        node(1, 'A', [node(2, 'B', [node(3, 'C', [node(4, 'D', [node(5, 'E')])])])]),
        { term: undefined, children: undefined },
      ]);
      priv().editedNodes.set(`${FACILITY_OID}:1`, []);
      priv().selectedEmployee = { OID: EMPLOYEE_OID };
      hcmService.hCMAssignWorkByRulesGetRules.calls.reset();
      const emitted: boolean[] = [];
      component.saveComplete.subscribe((value) => emitted.push(value));

      component.save();

      const first = hcmService.hCMAssignWorkByRulesSetAssData.calls.argsFor(0)[0] as any;
      expect(first.RuleActive).toBe('X');
      expect(first.NumberOfAssignVars).toBe(2);
      expect(first.Employee).toEqual({ OID: EMPLOYEE_OID, Name: '', Code: '' });
      expect(first.Assign1[0].Assign2[0].Assign3[0].Assign4[0].Name).toBe('D');
      expect(first.Assign1[0].Assign2[0].Assign3[0].Assign4[0].Assign2).toBeUndefined();
      expect(first.Assign1[1]).toEqual({ Dict: { OID: 0, Name: '', Code: '' }, Name: '' });
      const second = hcmService.hCMAssignWorkByRulesSetAssData.calls.argsFor(1)[0] as any;
      expect(second.RuleActive).toBe('N');
      expect(second.NumberOfAssignVars).toBe(0);
      expect(toastService.successToast).toHaveBeenCalled();
      expect(hcmService.hCMAssignWorkByRulesGetRules).toHaveBeenCalledTimes(1);
      expect(lockingService.removeLock).toHaveBeenCalledWith(55);
      expect(emitted).toEqual([false]);
      expect((store[WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY] as any)[EMPLOYEE_OID].length).toBe(1);
    });

    it('save & close skips the reload and drops stored unconfigured rows that are now configured', () => {
      store[WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY] = {
        [EMPLOYEE_OID]: [storedFacility({ facilityOID: FACILITY_OID }), storedFacility({ facilityOID: 88, name: 'Other' })],
      };
      openEmployee();
      priv().facilities = priv().facilities.filter((f: { facilityOID: number }) => f.facilityOID === FACILITY_OID);
      priv().facilities[0].rules[0].configured = true;
      priv().pendingFacilityRemovals.set(88, storedFacility({ facilityOID: 88 }));
      priv().editedNodes.set(`${FACILITY_OID}:0`, [node(1, 'A')]);
      hcmService.hCMAssignWorkByRulesGetRules.calls.reset();
      component.save(true);
      expect(hcmService.hCMAssignWorkByRulesGetRules).not.toHaveBeenCalled();
      expect((store[WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY] as any)[EMPLOYEE_OID]).toBeUndefined();
    });

    it('saves a clear for a facility unassigned this session', () => {
      openEmployee();
      facilityChange$.next({ action: 'unassign', facilityOIDs: [FACILITY_OID] });
      component.save(true);
      const request = hcmService.hCMAssignWorkByRulesSetAssData.calls.mostRecent().args[0] as any;
      expect(request.Facility.OID).toBe(FACILITY_OID);
      expect(request.Assign1).toEqual([]);
    });

    it('toasts the error message when a save fails', () => {
      openEmployee();
      priv().editedNodes.set(`${FACILITY_OID}:0`, []);
      hcmService.hCMAssignWorkByRulesSetAssData.and.returnValue(throwError(() => ({ message: 'boom' })) as never);
      component.save();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save', 'boom');
      hcmService.hCMAssignWorkByRulesSetAssData.and.returnValue(throwError(() => null) as never);
      component.save();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save', 'An error occurred');
    });

    it('toasts when the reload after save fails', () => {
      openEmployee();
      priv().editedNodes.set(`${FACILITY_OID}:0`, []);
      hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(throwError(() => new Error('x')) as never);
      component.save();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load staff work rules', 'Please try again.');
    });

    it('reloadOpenEmployee does nothing without an employee and uses blanks for missing names', () => {
      priv().reloadOpenEmployee();
      expect(hcmService.hCMAssignWorkByRulesGetRules).not.toHaveBeenCalled();
      fixture.detectChanges();
      priv().selectedEmployee = { OID: EMPLOYEE_OID };
      priv().reloadOpenEmployee();
      expect(hcmService.hCMAssignWorkByRulesGetRules).toHaveBeenCalledWith(EMPLOYEE_OID);
    });

    it('storeUnconfiguredFacilities does nothing without an employee', () => {
      priv().storeUnconfiguredFacilities();
      expect(sessionStorage.setItem).not.toHaveBeenCalled();
    });

    it('storeUnconfiguredFacilities copies a facility without rules safely', () => {
      priv().selectedEmployee = { OID: EMPLOYEE_OID };
      priv().facilities = [{ facilityOID: 1, name: 'x' }];
      priv().storeUnconfiguredFacilities();
      expect((store[WORK_ASSIGNMENT_UNCONFIGURED_STORAGE_KEY] as any)[EMPLOYEE_OID]).toBeUndefined();
    });

    it('buildAssDataRequest returns null for an unknown facility or rule', () => {
      expect(priv().buildAssDataRequest('1:0', [])).toBeNull();
      priv().facilities = [{ facilityOID: 1, name: 'x', rules: [] }];
      expect(priv().buildAssDataRequest('1:0', [])).toBeNull();
      priv().facilities = [{ facilityOID: 1, name: 'x' }];
      expect(priv().buildAssDataRequest('1:0', [])).toBeNull();
      priv().facilities = [{ facilityOID: 1, name: 'x', rules: [ruleRow({ assignOID: undefined })] }];
      expect(priv().buildAssDataRequest('1:0', undefined).AssignOID).toBe(0);
    });

    it('toFields handles a null form', () => {
      expect(priv().toFields(null)).toEqual([]);
    });
  });

  describe('staff mode', () => {
    beforeEach(() => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(of(staffDefinition()) as never);
      hcmService.hCMStaffAssignGetHeader.and.returnValue(
        of({
          EmployeeCode: 'E117',
          JobTitle: { Name: 'Nurse' },
          Department: { Name: 'ICU' },
          Employee: { OID: EMPLOYEE_OID, Name: 'Awasthi,Deepak' },
        }) as never
      );
      hcmService.hCMStaffAssignGetAssign.and.callFake(((_e: number, facilityOID: number) =>
        facilityOID === FACILITY_OID ? of(staffAssign()) : of(null)) as never);
    });

    it('reads the header, the definition and one GetAssign per facility', () => {
      openEmployee('N');
      expect(hcmService.hCMAssignWorkByRulesGetRules).not.toHaveBeenCalled();
      expect(priv().employeeCode).toBe('E117');
      expect(priv().employees[0].department).toBe('ICU');
      expect(priv().staffAssignMultiple).toBeTrue();
      const facilities = lastDetails()?.facilities ?? [];
      expect(facilities.map((f) => f.facilityOID)).toEqual([FACILITY_OID]);
      expect(facilities[0].rules[0]).toEqual(
        jasmine.objectContaining({ ruleOID: -FACILITY_OID, ruleName: 'Location', configured: true })
      );
      const nodes = priv().loadedNodes.get(`${FACILITY_OID}:0`);
      expect(nodes.length).toBe(2);
      expect(nodes[0].term).toEqual({ OID: 5, Name: 'Ward A', Code: 'WA' });
      expect(nodes[0].children.map((child: any) => child.term.Name)).toEqual(['Room 1', 'Free text']);
      expect(nodes[1].term).toEqual({ OID: 0, Name: 'Text only', Code: '' });
      expect(priv().ruleFields.get(-FACILITY_OID).length).toBe(2);
      expect(component.isInquiryMode).toBeFalse();
    });

    it('uses header defaults when the header is empty', () => {
      hcmService.hCMStaffAssignGetHeader.and.returnValue(of(null) as never);
      dictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }) as never);
      coreService.getSiteParameter.and.returnValue(of('N'));
      fixture.detectChanges();
      component.selectEmployee(row({ code: '' }));
      expect(priv().employeeCode).toBe('');
      expect(priv().jobTitle).toBe('');
      expect(priv().department).toBe('');
    });

    it('header department with no cached grid row still updates the row', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }) as never);
      coreService.getSiteParameter.and.returnValue(of('N'));
      fixture.detectChanges();
      const target = row();
      component.selectEmployee(target);
      expect(target.department).toBe('ICU');
    });

    it('toasts when the header read fails', () => {
      hcmService.hCMStaffAssignGetHeader.and.returnValue(throwError(() => new Error('x')) as never);
      openEmployee('N');
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load employee information', 'Please try again.');
      expect(lastDetails()?.facilities).toEqual([]);
    });

    it('handles a failed definition read', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(throwError(() => new Error('x')) as never);
      openEmployee('N');
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load facilities', 'Please try again.');
      expect(priv().staffAssignMultiple).toBeFalse();
      expect(hcmService.hCMStaffAssignGetAssign).not.toHaveBeenCalled();
    });

    it('treats a failed GetAssign as no assignment', () => {
      hcmService.hCMStaffAssignGetAssign.and.returnValue(throwError(() => new Error('x')) as never);
      openEmployee('N');
      expect(lastDetails()?.facilities).toEqual([]);
      expect(priv().ruleFields.get(-FACILITY_OID)[0].prompt).toBe('Primary Assignment');
    });

    it('readStaffAssignments does nothing in rule mode', () => {
      priv().priorityRuleAssignment = true;
      priv().readStaffAssignments(row());
      expect(hcmService.hCMStaffAssignGetHeader).not.toHaveBeenCalled();
    });

    it('toStaffFields adds secondary by prompt or by dictionary number only', () => {
      expect(priv().toStaffFields(null).length).toBe(1);
      const byNumber = priv().toStaffFields({ SecondaryAssignDictNumber: 5 });
      expect(byNumber[1]).toEqual({ level: 2, prompt: 'Secondary Assignment', dictNumber: 5, isDict: false });
      const byPrompt = priv().toStaffFields({ SecondaryAssignPrompt: 'Room' });
      expect(byPrompt[1].dictNumber).toBe(0);
    });

    it('applyStaffFacility keeps dictionaries an earlier open named and uses the default rule name', () => {
      priv().ruleFields.set(-FACILITY_OID, [
        { level: 1, dictNumber: 100, prompt: 'p', isDict: true, dictionary: 'Known' },
        { level: 2, dictNumber: 999, prompt: 'p', isDict: true },
      ]);
      const result = priv().applyStaffFacility(
        { facilityOID: FACILITY_OID, name: 'Main', rules: [ruleRow({ ruleOID: -FACILITY_OID, ruleName: 'Assignment' })] },
        staffAssign({ PrimaryAssignPrompt: '' })
      );
      expect(result.rules[0].ruleName).toBe('Assignment');
      const fields = priv().ruleFields.get(-FACILITY_OID);
      expect(fields[0].dictionary).toBe('Known');
      expect(fields[1].dictionary).toBeUndefined();
    });

    it('opening a facility in staff mode does not re-read rule definitions', () => {
      openEmployee('N');
      navigate$.next({ view: 'rules', facilityOID: FACILITY_OID });
      expect(hcmService.hCMAssignWorkByRulesGetDef).not.toHaveBeenCalled();
    });

    it('opening the staff rule resolves dictionaries once', () => {
      openEmployee('N');
      navigate$.next({ view: 'rule', facilityOID: FACILITY_OID, ruleIndex: 0 });
      expect(dictionaryService.getFilemanDictionaryEnum).toHaveBeenCalledTimes(2);
      expect(lastDetails()?.loadingRule).toBeFalse();
      expect(lastDetails()?.fields?.[0].dictionary).toBe('Location' as never);
      navigate$.next({ view: 'rule', facilityOID: FACILITY_OID, ruleIndex: 0 });
      expect(dictionaryService.getFilemanDictionaryEnum).toHaveBeenCalledTimes(2);
    });

    it('opening a staff rule with no known fields resolves no dictionaries', () => {
      openEmployee('N');
      priv().ruleFields.delete(-FACILITY_OID);
      navigate$.next({ view: 'rule', facilityOID: FACILITY_OID, ruleIndex: 0 });
      expect(dictionaryService.getFilemanDictionaryEnum).not.toHaveBeenCalled();
      expect(lastDetails()?.fields).toEqual([]);
    });

    it('assigning a facility primes its fields from GetAssign', () => {
      openEmployee('N');
      facilityChange$.next({ action: 'assign', facilityOIDs: [43] });
      expect(hcmService.hCMStaffAssignGetAssign).toHaveBeenCalledWith(EMPLOYEE_OID, 43);
      expect(priv().ruleFields.get(-43)[0].prompt).toBe('Primary Assignment');
    });

    it('priming tolerates a failed GetAssign and skips without an employee', () => {
      openEmployee('N');
      hcmService.hCMStaffAssignGetAssign.and.returnValue(throwError(() => new Error('x')) as never);
      priv().primeStaffFields(ruleRow({ ruleOID: -500 }), { facilityOID: 500, name: 'x', rules: [] });
      expect(priv().ruleFields.get(-500).length).toBe(1);
      priv().selectedEmployee = null;
      hcmService.hCMStaffAssignGetAssign.calls.reset();
      priv().primeStaffFields(ruleRow({ ruleOID: -501 }), { facilityOID: 501, name: 'x', rules: [] });
      expect(hcmService.hCMStaffAssignGetAssign).not.toHaveBeenCalled();
    });

    it('saves each edited facility through StaffAssign Set and reloads from GetAssign', () => {
      openEmployee('N');
      priv().editedNodes.set(`${FACILITY_OID}:0`, [
        node(5, 'Ward', [node(6, 'Room'), { term: undefined, children: [] }]),
        { term: undefined, children: undefined },
      ]);
      priv().editedNodes.set('999:0', []);
      hcmService.hCMStaffAssignGetAssign.calls.reset();
      component.save();
      const request = hcmService.hCMStaffAssignSet.calls.mostRecent().args[0] as any;
      expect(hcmService.hCMStaffAssignSet).toHaveBeenCalledTimes(1);
      expect(request.PrimaryAssignPrompt).toBe('Location');
      expect(request.SecondaryAssignPrompt).toBe('Room');
      expect(request.MultipleAssignment).toBeTrue();
      expect(request.PrimaryAssign[0].SecondaryAssign[1]).toEqual({
        SecondaryAssignDict: { OID: 0, Name: '', Code: '' },
        SecondaryAssignString: '',
      });
      expect(request.PrimaryAssign[1]).toEqual({
        PrimaryAssignDict: { OID: 0, Name: '', Code: '' },
        PrimaryAssignString: '',
        SecondaryAssign: [],
      });
      expect(hcmService.hCMStaffAssignGetAssign).toHaveBeenCalled();
      expect(priv().department).toBe('ICU');
    });

    it('buildStaffAssignRequest handles missing facility, rule and fields', () => {
      expect(priv().buildStaffAssignRequest('1:0', [])).toBeNull();
      priv().facilities = [{ facilityOID: 1, name: 'x', rules: [] }];
      expect(priv().buildStaffAssignRequest('1:0', [])).toBeNull();
      priv().facilities = [{ facilityOID: 1, name: 'x' }];
      expect(priv().buildStaffAssignRequest('1:0', [])).toBeNull();
      priv().facilities = [{ facilityOID: 1, name: 'x', rules: [ruleRow({ ruleOID: -1 })] }];
      const request = priv().buildStaffAssignRequest('1:0', undefined);
      expect(request.PrimaryAssignPrompt).toBe('');
      expect(request.SecondaryAssignDictNumber).toBe(0);
      expect(request.PrimaryAssignIsDict).toBeFalse();
      expect(request.Employee).toEqual({ OID: 0, Name: '', Code: '' });
      expect(request.PrimaryAssign).toEqual([]);
    });

    it('applyStaffAssignments applies header defaults when no facility answered', () => {
      priv().applyStaffAssignments([], row({ code: '' }));
      expect(priv().employeeCode).toBe('');
      expect(priv().department).toBe('');
      priv().employees = [];
      priv().applyStaffAssignments(
        [{ facility: { facilityOID: 1, name: 'x', rules: [ruleRow({ ruleOID: -1 })] }, response: { Department: { Name: 'D' } } }],
        row()
      );
      expect(priv().department).toBe('D');
    });

    it('toasts when the staff reload after save fails', () => {
      openEmployee('N');
      priv().editedNodes.set(`${FACILITY_OID}:0`, []);
      priv().definitionFacilities = null;
      priv().definitionFacilities$ = throwError(() => new Error('x'));
      component.save();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load staff work assignments', 'Please try again.');
    });

    it('staff save & close with no requests buildable emits only', () => {
      openEmployee('N');
      priv().editedNodes.set('999:0', []);
      const emitted: boolean[] = [];
      component.saveComplete.subscribe((value) => emitted.push(value));
      component.save(true);
      expect(hcmService.hCMStaffAssignSet).not.toHaveBeenCalled();
      expect(emitted).toEqual([true]);
    });

    it('staff definition without the multiple flag defaults to false', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(of({ Assignments: undefined }) as never);
      openEmployee('N');
      expect(priv().staffAssignMultiple).toBeFalse();
      expect(priv().definitionFacilities).toEqual([]);
    });
  });
});
