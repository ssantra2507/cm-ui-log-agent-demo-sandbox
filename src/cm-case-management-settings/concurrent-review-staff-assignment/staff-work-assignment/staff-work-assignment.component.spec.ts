import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of, Subject } from 'rxjs';
import { CoreService as ApiCoreService, HCMAssignWorkByRules, HCMService } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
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
    ]);
    hcmService.hCMAssignWorkByRulesGetRules.and.returnValue(of(getRulesResponse([FACILITY_OID])) as never);
    hcmService.hCMAssignWorkByRulesGetDef.and.returnValue(of(null) as never);
    hcmService.hCMAssignWorkByRulesGetProp.and.returnValue(of(null) as never);
    hcmService.hCMAssignWorkByRulesGetAssData.and.returnValue(of(null) as never);
    hcmService.hCMAssignMethByRulesGet.and.returnValue(of(null) as never);

    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.returnValue(of(employeeLookup) as never);

    sidebarCommentsService = jasmine.createSpyObj<SidebarCommentsService>(
      'SidebarCommentsService',
      ['setWorkAssignmentDetails', 'setWorkAssignmentSidebarStatus', 'getWorkAssignmentSidebarStatus'],
      {
        workAssignmentNavigate$: new Subject(),
        workAssignmentNodesChange$: new Subject(),
        workAssignmentFacilityChange$: new Subject(),
      }
    );
    sidebarCommentsService.getWorkAssignmentSidebarStatus.and.returnValue(of(false) as never);

    lockingService = jasmine.createSpyObj<LockingService>('LockingService', ['removeLock']);

    apiCoreService = jasmine.createSpyObj<ApiCoreService>('CoreService', ['unlockFunction', 'getSiteParameter']);
    apiCoreService.unlockFunction.and.returnValue(of('') as never);
    // Rules mode (`HCM - PRIORITY RULE ASSIGNMENT` = Y), the mode GetRules and its lock belong to.
    apiCoreService.getSiteParameter.and.returnValue(of('Y') as never);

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
        {
          provide: AuthenticationService,
          useValue: jasmine.createSpyObj<AuthenticationService>('AuthenticationService', [
            'getSideBarState',
            'setSideBarState',
          ]),
        },
        {
          provide: ToastNotificationService,
          useValue: jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
            'ErrorToast',
            'successToast',
            'genericToast',
          ]),
        },
        {
          provide: BsModalService,
          useValue: jasmine.createSpyObj<BsModalService>('BsModalService', ['show'], {
            onHidden: new EventEmitter(),
            onHide: new EventEmitter(),
          }),
        },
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

    it('gives back the lock a refresh left behind before reading the employee again', () => {
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState({ lockID: 99 });

      fixture.detectChanges();

      expect(apiCoreService.unlockFunction).toHaveBeenCalledWith({ LockID: 99 });
      expect(hcmService.hCMAssignWorkByRulesGetRules).toHaveBeenCalledWith(EMPLOYEE_OID);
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

  describe('leaving and returning to the tab', () => {
    let drawerStatus: BehaviorSubject<boolean>;

    beforeEach(() => {
      // The real service echoes the open/closed status back to its subscribers; the spy does the same here.
      drawerStatus = new BehaviorSubject<boolean>(false);
      sidebarCommentsService.getWorkAssignmentSidebarStatus.and.returnValue(drawerStatus.asObservable() as never);
      sidebarCommentsService.setWorkAssignmentSidebarStatus.and.callFake((status: boolean) => drawerStatus.next(status));
      store[WORK_ASSIGNMENT_STORAGE_KEY] = storedState();
      fixture.detectChanges();
    });

    it('closes the drawer on the way out', () => {
      component.onTabDeactivated();

      expect(drawerStatus.value).toBeFalse();
      expect(component.isActive).toBeFalse();
    });

    it('reopens the drawer on return when it was open as the tab was left', () => {
      expect(drawerStatus.value).toBeTrue();
      component.onTabDeactivated();
      sidebarCommentsService.setWorkAssignmentSidebarStatus.calls.reset();

      component.onTabActivated();

      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(true);
      expect(drawerStatus.value).toBeTrue();
    });

    it('keeps the drawer closed on return when the user had closed it', () => {
      // The user closes the drawer through the sidebar's own close button.
      drawerStatus.next(false);
      component.onTabDeactivated();
      sidebarCommentsService.setWorkAssignmentSidebarStatus.calls.reset();
      sidebarCommentsService.setWorkAssignmentDetails.calls.reset();

      component.onTabActivated();

      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).not.toHaveBeenCalledWith(true);
      expect(sidebarCommentsService.setWorkAssignmentDetails).not.toHaveBeenCalled();
      expect(drawerStatus.value).toBeFalse();
      expect(component.selectedEmployeeOID).toBe(EMPLOYEE_OID);
    });

    it('reopens again on a later return once the user has reopened the drawer', () => {
      drawerStatus.next(false);
      component.onTabDeactivated();
      component.onTabActivated();

      // Clicking the employee row puts the drawer back up.
      component.selectEmployee({ oid: EMPLOYEE_OID, code: '117', name: 'Awasthi,Deepak', department: '' });
      expect(drawerStatus.value).toBeTrue();
      component.onTabDeactivated();
      sidebarCommentsService.setWorkAssignmentSidebarStatus.calls.reset();

      component.onTabActivated();

      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('records nothing when called while another tab is already on screen', () => {
      component.onTabDeactivated();
      // A second tab change that does not involve this tab - its drawer is already closed.
      component.onTabDeactivated();
      sidebarCommentsService.setWorkAssignmentSidebarStatus.calls.reset();

      component.onTabActivated();

      expect(sidebarCommentsService.setWorkAssignmentSidebarStatus).toHaveBeenCalledWith(true);
    });
  });
});
