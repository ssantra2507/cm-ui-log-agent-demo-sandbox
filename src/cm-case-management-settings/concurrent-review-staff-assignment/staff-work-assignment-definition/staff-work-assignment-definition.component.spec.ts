import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { DictTerm, HCMAssignMethByRulesRule, HCMService } from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { CoreService } from 'src/cm-services/core/core.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MessageComponent } from 'src/cm-core/modal/message/message.component';
import { StaffWorkAssignmentDefinitionComponent } from './staff-work-assignment-definition.component';

describe('StaffWorkAssignmentDefinitionComponent', () => {
  let component: StaffWorkAssignmentDefinitionComponent;
  let fixture: ComponentFixture<StaffWorkAssignmentDefinitionComponent>;
  let hcmService: jasmine.SpyObj<HCMService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let coreService: jasmine.SpyObj<CoreService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let authService: jasmine.SpyObj<AuthenticationService>;
  let lockingService: jasmine.SpyObj<LockingService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let modalHidden$: Subject<unknown>;
  let modalRef: { onHidden: Subject<unknown>; content: { value?: string } | undefined };
  let rulesStatus$: BehaviorSubject<boolean>;
  let sidebar: {
    getAssignmentRulesSidebarStatus: jasmine.Spy;
    setAssignmentRulesSidebarStatus: jasmine.Spy;
    getAssignmentRulesDetails: jasmine.Spy;
    setAssignmentRulesDetails: jasmine.Spy;
    setFacilityAssignmentSidebarStatus: jasmine.Spy;
    getFacilityAssignmentDraft: jasmine.Spy;
    requestFacilityAssignmentValidation: jasmine.Spy;
    requestAssignmentRuleFlush: jasmine.Spy;
    assignmentRuleAdd$: Subject<void>;
    assignmentRuleAddFromLookup$: Subject<DictTerm[]>;
    assignmentRuleDelete$: Subject<number>;
    assignmentRuleDeleteSilent$: Subject<number>;
    assignmentRuleUpdate$: Subject<{ index: number; rule: HCMAssignMethByRulesRule }>;
  };

  const facilityDict = () => ({
    Results: {
      Dict: [
        { OID: 1, Name: 'Alpha', Code: 'A' },
        { OID: 2, DisplayValue: 'Beta' },
        { OID: 3 },
        { OID: 0, Name: 'Zero' },
      ],
    },
  });

  const assignments = (over: Record<string, unknown> = {}) => ({
    LockID: 10,
    Facilities: [
      {
        Facility: { OID: 1, Name: 'Alpha', Code: 'A' },
        Rules: [
          { AssignOID: 11, Rule: { OID: 100, Name: 'R1', Code: 'R1' }, Priority: '1', Active: true },
          { AssignOID: 12, Rule: { OID: 101, Name: 'R2' }, Priority: '2', Active: false },
          { AssignOID: 14, Rule: { OID: 103, Name: 'R4' }, Priority: '3', Active: false },
        ],
      },
      { Facility: { OID: 50, Name: 'Old' }, Rules: [{ AssignOID: 13, Rule: { OID: 102 }, Priority: '1', Active: true }] },
      { Facility: { OID: 0 } },
    ],
    ...over,
  });

  /** Mock of the shared configuration child screen. */
  const sharedScreen = (over: Record<string, unknown> = {}) =>
    ({
      isDirty: false,
      saveDisabled: false,
      saveIncomplete: false,
      reportUnanswered: jasmine.createSpy('reportUnanswered'),
      save: jasmine.createSpy('save').and.returnValue(of(1)),
      ...over,
    }) as never;

  /** Mock of the per-facility child screen. */
  const facilityScreen = (over: Record<string, unknown> = {}) =>
    ({
      isDirty: false,
      saveDisabled: false,
      validateForSave: jasmine.createSpy('validateForSave').and.returnValue(true),
      getDataToStore: jasmine.createSpy('getDataToStore').and.returnValue({ filterText: 'f', selectedFacilityOID: 3 }),
      save: jasmine.createSpy('save').and.returnValue(of(1)),
      ...over,
    }) as never;

  const rulesArray = (index: number) => component.facilitiesFormArray.at(index).get('Rules') as FormArray;

  /** Init in rules mode with data loaded. */
  const initRulesMode = () => {
    component.isActive = true;
    component.ngOnInit();
  };

  /** Init in assignment-field mode. */
  const initAssignmentMode = (multiple = false) => {
    coreService.getSiteParameter.and.returnValue(of('N') as never);
    hcmService.hCMStaffAssignMethodGet.and.returnValue(of({ MultipleAssignment: multiple }) as never);
    component.isActive = true;
    component.ngOnInit();
  };

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', [
      'hCMStaffAssignMethodGet',
      'hCMAssignMethByRulesGet',
      'hCMAssignMethByRulesSet',
    ]);
    hcmService.hCMAssignMethByRulesGet.and.returnValue(of(assignments()) as never);
    hcmService.hCMAssignMethByRulesSet.and.returnValue(of(1) as never);
    hcmService.hCMStaffAssignMethodGet.and.returnValue(of({ MultipleAssignment: false }) as never);

    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.callFake((() => of(facilityDict())) as never);

    coreService = jasmine.createSpyObj<CoreService>('CoreService', ['getSiteParameter']);
    coreService.getSiteParameter.and.returnValue(of('Y') as never);

    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'ErrorToast',
      'successToast',
    ]);
    authService = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', [
      'getSideBarState',
      'setSideBarState',
    ]);
    authService.getSideBarState.and.returnValue(false);
    lockingService = jasmine.createSpyObj<LockingService>('LockingService', ['removeLock']);

    modalHidden$ = new Subject();
    modalRef = { onHidden: modalHidden$, content: { value: undefined } };
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show']);
    modalService.show.and.callFake((() => modalRef) as never);

    rulesStatus$ = new BehaviorSubject<boolean>(false);
    sidebar = {
      getAssignmentRulesSidebarStatus: jasmine
        .createSpy('getAssignmentRulesSidebarStatus')
        .and.returnValue(rulesStatus$.asObservable()),
      setAssignmentRulesSidebarStatus: jasmine
        .createSpy('setAssignmentRulesSidebarStatus')
        .and.callFake((s: boolean) => rulesStatus$.next(s)),
      getAssignmentRulesDetails: jasmine.createSpy('getAssignmentRulesDetails').and.returnValue(of(null)),
      setAssignmentRulesDetails: jasmine.createSpy('setAssignmentRulesDetails'),
      setFacilityAssignmentSidebarStatus: jasmine.createSpy('setFacilityAssignmentSidebarStatus'),
      getFacilityAssignmentDraft: jasmine.createSpy('getFacilityAssignmentDraft').and.returnValue(null),
      requestFacilityAssignmentValidation: jasmine.createSpy('requestFacilityAssignmentValidation'),
      requestAssignmentRuleFlush: jasmine.createSpy('requestAssignmentRuleFlush'),
      assignmentRuleAdd$: new Subject<void>(),
      assignmentRuleAddFromLookup$: new Subject<DictTerm[]>(),
      assignmentRuleDelete$: new Subject<number>(),
      assignmentRuleDeleteSilent$: new Subject<number>(),
      assignmentRuleUpdate$: new Subject<{ index: number; rule: HCMAssignMethByRulesRule }>(),
    };

    await TestBed.configureTestingModule({
      imports: [StaffWorkAssignmentDefinitionComponent, ReactiveFormsModule],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: CoreService, useValue: coreService },
        { provide: ToastNotificationService, useValue: toastService },
        { provide: SidebarCommentsService, useValue: sidebar },
        { provide: AuthenticationService, useValue: authService },
        { provide: LockingService, useValue: lockingService },
        { provide: BsModalService, useValue: modalService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(StaffWorkAssignmentDefinitionComponent, {
        set: { template: '<div></div>', imports: [ReactiveFormsModule] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(StaffWorkAssignmentDefinitionComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE / ngOnInit', () => {
    it('should create with defaults and defer loading when inactive', () => {
      component.ngOnInit();
      expect(component).toBeTruthy();
      expect(component.facilitiesFormArray.length).toBe(0);
      expect(component.getFacilitiesControls()).toEqual([]);
      expect(coreService.getSiteParameter).not.toHaveBeenCalled();
      expect(component.assignmentModeResolved).toBeFalse();
      expect(component.facilityRulesVisible).toBeFalse();
    });

    it('should resolve rules mode and load the grid when active', () => {
      const modeSpy = jasmine.createSpy('mode');
      component.assignmentModeChange.subscribe(modeSpy);
      initRulesMode();
      expect(coreService.getSiteParameter).toHaveBeenCalledWith('HCM - PRIORITY RULE ASSIGNMENT');
      expect(component.priorityRuleAssignment).toBeTrue();
      expect(component.facilityRulesVisible).toBeTrue();
      expect(component.assignmentToggleVisible).toBeFalse();
      expect(modeSpy).toHaveBeenCalledWith(true);
      // Alpha, Beta, OID 3, plus "Old" not in the dictionary
      expect(component.facilitiesFormArray.length).toBe(4);
      expect(component.facilityRows.map((r) => r.name)).toEqual(['Alpha', 'Beta', '', 'Old']);
      expect(component.facilitiesFormArray.at(1).get('Facility').value).toEqual({ OID: 2, Name: 'Beta', Code: '' });
      expect(component.isInquiryMode).toBeFalse();
      expect(component.theForm.pristine).toBeTrue();
    });

    it('should treat a missing parameter as rules mode', () => {
      coreService.getSiteParameter.and.returnValue(of(null) as never);
      initRulesMode();
      expect(component.priorityRuleAssignment).toBeTrue();
    });

    it('should resolve assignment-field mode for N', () => {
      coreService.getSiteParameter.and.returnValue(of(' n ') as never);
      hcmService.hCMStaffAssignMethodGet.and.returnValue(of({ MultipleAssignment: true }) as never);
      component.isActive = true;
      component.ngOnInit();
      expect(component.priorityRuleAssignment).toBeFalse();
      expect(hcmService.hCMAssignMethByRulesGet).not.toHaveBeenCalled();
      expect(sidebar.setAssignmentRulesSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.multipleFacilityAssignments).toBeTrue();
      expect(component.assignmentToggleResolved).toBeTrue();
      expect(component.assignmentToggleVisible).toBeTrue();
      expect(component.facilityAssignmentVisible).toBeTrue();
      expect(component.sharedConfigurationVisible).toBeFalse();
    });

    it('should open on the shared page for a null assign method', () => {
      coreService.getSiteParameter.and.returnValue(of('N') as never);
      hcmService.hCMStaffAssignMethodGet.and.returnValue(of(null) as never);
      component.isActive = true;
      component.ngOnInit();
      expect(component.multipleFacilityAssignments).toBeFalse();
      expect(component.sharedConfigurationVisible).toBeTrue();
    });

    it('should toast when the toggle read fails and still resolve', () => {
      coreService.getSiteParameter.and.returnValue(of('N') as never);
      hcmService.hCMStaffAssignMethodGet.and.returnValue(throwError(() => new Error('x')) as never);
      component.isActive = true;
      component.ngOnInit();
      expect(component.assignmentToggleResolved).toBeTrue();
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Failed to load the assignment configuration',
        'Please try again.'
      );
    });
  });

  describe('ngOnDestroy / releaseLock', () => {
    it('should release the lock and close the drawer', () => {
      initRulesMode();
      component.selectFacility(0);
      component.ngOnDestroy();
      expect(lockingService.removeLock).toHaveBeenCalledWith(10);
      expect(sidebar.setAssignmentRulesSidebarStatus).toHaveBeenCalledWith(false);
      // suspended: selection kept
      expect(component.selectedFacilityIndex).toBe(0);
      component.releaseLock();
      expect(lockingService.removeLock).toHaveBeenCalledWith(0);
    });
  });

  describe('GRID', () => {
    beforeEach(() => initRulesMode());

    it('should filter rows by name', () => {
      component.filterText = ' AL ';
      expect(component.filteredFacilityRows.map((r) => r.name)).toEqual(['Alpha']);
      expect(component.totalCount).toBe(1);
    });

    it('should sort by facility descending', () => {
      component.sortAscending = false;
      expect(component.filteredFacilityRows.map((r) => r.name)).toEqual(['Old', 'Beta', 'Alpha', '']);
    });

    it('should sort by rule count with name tiebreak', () => {
      component.sortColumn = 'rules';
      expect(component.filteredFacilityRows.map((r) => r.name)).toEqual(['', 'Beta', 'Old', 'Alpha']);
    });

    it('facilityRows should fall back when controls lack values', () => {
      component.facilitiesFormArray.push(new FormGroup({}));
      const row = component.facilityRows[4];
      expect(row).toEqual({ index: 4, oid: 0, name: '', ruleCount: 0 });
    });

    it('should page rows', () => {
      for (let i = 0; i < 8; i++) {
        component.facilitiesFormArray.push(component['buildFacilityGroup']({ Facility: { OID: 200 + i, Name: 'Z' + i } }));
      }
      expect(component.pagedFacilityRows.length).toBe(10);
      component.currentPage = 2;
      expect(component.pagedFacilityRows.length).toBe(2);
    });

    it('sortIcon / sortDirection should reflect state', () => {
      expect(component.sortIcon('rules')).toBe('si-arrow-up-down');
      expect(component.sortIcon('facility')).toBe('si-arrow-up');
      expect(component.sortDirection('rules')).toBe('none');
      expect(component.sortDirection('facility')).toBe('ascending');
      component.sortAscending = false;
      expect(component.sortIcon('facility')).toBe('si-arrow-down');
      expect(component.sortDirection('facility')).toBe('descending');
    });

    it('toggleSort should flip or switch column', () => {
      component.currentPage = 2;
      component.toggleSort('facility');
      expect(component.sortAscending).toBeFalse();
      expect(component.currentPage).toBe(1);
      component.toggleSort('rules');
      expect(component.sortColumn).toBe('rules');
      expect(component.sortAscending).toBeTrue();
    });

    it('onFilterChange should set filter and reset page', () => {
      component.currentPage = 2;
      component.onFilterChange('abc');
      expect(component.filterText).toBe('abc');
      expect(component.currentPage).toBe(1);
      component.onFilterChange(null);
      expect(component.filterText).toBe('');
    });

    it('onPageChange should read page, current, default', () => {
      component.onPageChange({ detail: { page: 4 } } as CustomEvent);
      expect(component.currentPage).toBe(4);
      component.onPageChange({ detail: { current: 3 } } as CustomEvent);
      expect(component.currentPage).toBe(3);
      component.onPageChange({ detail: {} } as CustomEvent);
      expect(component.currentPage).toBe(1);
      component.currentPage = 5;
      component.onPageChange(null);
      expect(component.currentPage).toBe(1);
      component.onPageChange({} as CustomEvent);
      expect(component.currentPage).toBe(1);
    });

    it('clampPage should pull an out-of-range page back', () => {
      component.currentPage = 9;
      component['clampPage']();
      expect(component.currentPage).toBe(1);
    });
  });

  describe('MULTIPLE FACILITY TOGGLE', () => {
    beforeEach(() => initAssignmentMode(false));

    it('should switch on from a boolean', () => {
      component.onMultipleFacilityAssignmentsChange(true);
      expect(component.multipleFacilityAssignments).toBeTrue();
      expect(sidebar.setFacilityAssignmentSidebarStatus).not.toHaveBeenCalled();
      expect(component.assignmentSelectionChanged).toBeTrue();
    });

    it('should switch off from an event and keep grid state without its facility', () => {
      component.multipleFacilityAssignments = true;
      component.facilityAssignment = facilityScreen();
      component.onMultipleFacilityAssignmentsChange({ detail: false } as CustomEvent<boolean>);
      expect(component.multipleFacilityAssignments).toBeFalse();
      expect(sidebar.setFacilityAssignmentSidebarStatus).toHaveBeenCalledWith(false);
      expect(component.facilityAssignmentRestoreState).toEqual({ filterText: 'f', selectedFacilityOID: undefined });
    });

    it('should switch off without a grid and from a null event', () => {
      component.facilityAssignment = undefined;
      component.onMultipleFacilityAssignmentsChange(null);
      expect(component.multipleFacilityAssignments).toBeFalse();
      expect(component.facilityAssignmentRestoreState).toBeNull();
    });

    it('should not store state when the grid returns nothing', () => {
      component.facilityAssignment = facilityScreen({ getDataToStore: () => null });
      component.onMultipleFacilityAssignmentsChange(false);
      expect(component.facilityAssignmentRestoreState).toBeNull();
    });
  });

  describe('onTabActivated / onTabDeactivated', () => {
    it('should resolve the mode on first activation', () => {
      component.ngOnInit();
      component.onTabActivated();
      expect(coreService.getSiteParameter).toHaveBeenCalled();
      expect(component.assignmentModeResolved).toBeTrue();
    });

    it('should reload the rules grid when pristine', () => {
      initRulesMode();
      hcmService.hCMAssignMethByRulesGet.calls.reset();
      component.onTabActivated();
      expect(hcmService.hCMAssignMethByRulesGet).toHaveBeenCalled();
    });

    it('should not reload the rules grid when dirty', () => {
      initRulesMode();
      component.theForm.markAsDirty();
      hcmService.hCMAssignMethByRulesGet.calls.reset();
      component.onTabActivated();
      expect(hcmService.hCMAssignMethByRulesGet).not.toHaveBeenCalled();
    });

    it('should re-read the toggle in assignment mode when clean', () => {
      initAssignmentMode();
      hcmService.hCMStaffAssignMethodGet.calls.reset();
      component.onTabActivated();
      expect(hcmService.hCMStaffAssignMethodGet).toHaveBeenCalled();
    });

    it('should not re-read the toggle in assignment mode when dirty', () => {
      initAssignmentMode();
      component.multipleFacilityAssignments = true;
      hcmService.hCMStaffAssignMethodGet.calls.reset();
      component.onTabActivated();
      expect(hcmService.hCMStaffAssignMethodGet).not.toHaveBeenCalled();
    });

    it('onTabDeactivated should close both drawers and deselect', () => {
      initRulesMode();
      component.selectFacility(0);
      component.onTabDeactivated();
      expect(component.selectedFacilityIndex).toBeNull();
      expect(sidebar.setAssignmentRulesSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebar.setFacilityAssignmentSidebarStatus).toHaveBeenCalledWith(false);
    });
  });

  describe('PILL STATE', () => {
    it('getDataToStore before the toggle resolves uses the pending restore', () => {
      component.ngOnInit();
      expect(component.getDataToStore()).toEqual({
        filterText: '',
        sortColumn: 'facility',
        sortAscending: true,
        currentPage: 1,
        selectedFacilityOID: undefined,
        multipleFacilityAssignments: undefined,
        facilityAssignment: undefined,
      });
      component.assignDataFromStorage({ multipleFacilityAssignments: true, facilityAssignment: { filterText: 'q' } });
      const data = component.getDataToStore();
      expect(data.multipleFacilityAssignments).toBeTrue();
      expect(data.facilityAssignment).toEqual({ filterText: 'q', selectedFacilityOID: undefined });
    });

    it('getDataToStore after resolution uses the live toggle, selection and grid', () => {
      initAssignmentMode(true);
      component.facilityAssignment = facilityScreen();
      const data = component.getDataToStore();
      expect(data.multipleFacilityAssignments).toBeTrue();
      expect(data.facilityAssignment).toEqual({ filterText: 'f', selectedFacilityOID: 3 });
    });

    it('getDataToStore should include the selected facility', () => {
      initRulesMode();
      component.selectFacility(0);
      expect(component.getDataToStore().selectedFacilityOID).toBe(1);
    });

    it('assignDataFromStorage should ignore undefined', () => {
      component.ngOnInit();
      component.assignDataFromStorage(undefined);
      expect(component['restoreState']).toBeNull();
    });

    it('assignDataFromStorage on an inactive tab drops selections', () => {
      component.ngOnInit();
      component.assignDataFromStorage({
        filterText: 'al',
        sortColumn: 'rules',
        sortAscending: false,
        selectedFacilityOID: 1,
      });
      expect(component.filterText).toBe('al');
      expect(component.sortColumn).toBe('rules');
      expect(component.sortAscending).toBeFalse();
      expect(component['restoreState'].selectedFacilityOID).toBeUndefined();
      expect(component.facilityAssignmentRestoreState).toBeNull();
    });

    it('assignDataFromStorage on an active tab with loaded rows reselects the facility', () => {
      initRulesMode();
      authService.getSideBarState.and.returnValue(true);
      component.assignDataFromStorage({ selectedFacilityOID: 50, currentPage: 3 });
      expect(component.selectedFacilityIndex).toBe(3);
      expect(component.currentPage).toBe(1);
      expect(authService.setSideBarState).not.toHaveBeenCalled();
      expect(component['restoreState']).toBeNull();
    });

    it('assignDataFromStorage keeps defaults and ignores an unknown facility', () => {
      initRulesMode();
      component.assignDataFromStorage({ selectedFacilityOID: 777 });
      expect(component.selectedFacilityIndex).toBeNull();
      expect(component.filterText).toBe('');
      expect(component.sortColumn).toBe('facility');
      expect(component.sortAscending).toBeTrue();
      component.assignDataFromStorage({});
      expect(component.selectedFacilityIndex).toBeNull();
    });

    it('assignDataFromStorage applies the toggle immediately once resolved', () => {
      initAssignmentMode(false);
      component.assignDataFromStorage({ multipleFacilityAssignments: true });
      expect(component.multipleFacilityAssignments).toBeTrue();
      expect(component.assignmentSelectionChanged).toBeTrue();
    });

    it('a restore held before load is applied when the grid loads', () => {
      component.isActive = true;
      // build form without loading, then restore, then load
      coreService.getSiteParameter.and.returnValue(new Subject() as never);
      component.ngOnInit();
      component.assignDataFromStorage({ selectedFacilityOID: 1, multipleFacilityAssignments: false });
      expect(component['restoreState']).not.toBeNull();
      component['loadAssignMethByRules']();
      expect(component.selectedFacilityIndex).toBe(0);
      expect(component['restoreState']).toBeNull();
    });

    it('a pending toggle is applied when the toggle read lands', () => {
      coreService.getSiteParameter.and.returnValue(new Subject() as never);
      component.isActive = true;
      component.ngOnInit();
      component.assignDataFromStorage({ multipleFacilityAssignments: true });
      hcmService.hCMStaffAssignMethodGet.and.returnValue(of({ MultipleAssignment: false }) as never);
      component['readAssignmentToggle']();
      expect(component.multipleFacilityAssignments).toBeTrue();
      expect(component['restoreMultipleFacilityAssignments']).toBeNull();
    });

    it('applyRestoreState should do nothing without a state', () => {
      initRulesMode();
      component['restoreState'] = null;
      component.currentPage = 1;
      component['applyRestoreState']();
      expect(component.currentPage).toBe(1);
    });
  });

  describe('SELECTION / DRAWER', () => {
    beforeEach(() => initRulesMode());

    it('selectedFacility should be null for no or invalid index', () => {
      expect(component.selectedFacility).toBeNull();
      component.selectedFacilityIndex = 99;
      expect(component.selectedFacility).toBeNull();
    });

    it('selectFacility should ignore an invalid index', () => {
      component.selectFacility(99);
      expect(component.selectedFacilityIndex).toBeNull();
      expect(sidebar.setAssignmentRulesDetails).not.toHaveBeenCalled();
    });

    it('openOrUpdate should do nothing without a selected facility', () => {
      component['openOrUpdateAssignmentRulesSidebar']();
      expect(sidebar.setAssignmentRulesDetails).not.toHaveBeenCalled();
    });

    it('selectFacility should open the drawer with active rules first and renumbered inactive rules', () => {
      component.selectFacility(0);
      expect(authService.setSideBarState).toHaveBeenCalledWith(true, false);
      expect(sidebar.setAssignmentRulesSidebarStatus).toHaveBeenCalledWith(true);
      const details = sidebar.setAssignmentRulesDetails.calls.mostRecent().args[0];
      expect(details.facilityName).toBe('Alpha');
      expect(details.isReadOnly).toBeFalse();
      expect(details.rules.map((r: HCMAssignMethByRulesRule) => r.Priority)).toEqual(['1', '999', '1000']);
      expect(rulesArray(0).at(1).get('Priority').value).toBe('999');
      expect(sidebar.getAssignmentRulesDetails).toHaveBeenCalled();
    });

    it('should not reopen an already enabled drawer', () => {
      component.selectFacility(0);
      sidebar.setAssignmentRulesSidebarStatus.calls.reset();
      component.selectFacility(1);
      expect(sidebar.setAssignmentRulesSidebarStatus).not.toHaveBeenCalled();
    });

    it('closing the drawer by the user clears the selection', () => {
      component.selectFacility(0);
      rulesStatus$.next(false);
      expect(component.selectedFacilityIndex).toBeNull();
      // closing again with nothing selected is a no-op
      rulesStatus$.next(false);
      expect(component.selectedFacilityIndex).toBeNull();
    });

    it('should keep the selected facility on reload', () => {
      component.selectFacility(3);
      component['loadAssignMethByRules']();
      expect(component.selectedFacilityIndex).toBe(3);
    });

    it('should drop the selection on reload when the facility disappears', () => {
      component.selectFacility(3);
      hcmService.hCMAssignMethByRulesGet.and.returnValue(of(assignments({ Facilities: [] })) as never);
      component['loadAssignMethByRules']();
      expect(component.selectedFacilityIndex).toBeNull();
    });
  });

  describe('SIDEBAR RULE EDITS', () => {
    beforeEach(() => initRulesMode());

    it('should ignore edits with no selection', () => {
      sidebar.assignmentRuleAdd$.next();
      sidebar.assignmentRuleAddFromLookup$.next([{ OID: 500 }]);
      sidebar.assignmentRuleDelete$.next(0);
      sidebar.assignmentRuleDeleteSilent$.next(0);
      sidebar.assignmentRuleUpdate$.next({ index: 0, rule: { Priority: '5' } });
      expect(component.theForm.dirty).toBeFalse();
    });

    it('should ignore edits in inquiry mode', () => {
      component.selectFacility(0);
      component.isInquiryMode = true;
      sidebar.assignmentRuleAdd$.next();
      sidebar.assignmentRuleAddFromLookup$.next([{ OID: 500 }]);
      sidebar.assignmentRuleDelete$.next(0);
      sidebar.assignmentRuleDeleteSilent$.next(0);
      sidebar.assignmentRuleUpdate$.next({ index: 0, rule: { Priority: '5' } });
      expect(rulesArray(0).length).toBe(3);
      expect(component.theForm.dirty).toBeFalse();
    });

    it('should add an empty rule', () => {
      component.selectFacility(1);
      sidebar.assignmentRuleAdd$.next();
      expect(rulesArray(1).length).toBe(1);
      expect(rulesArray(1).at(0).value).toEqual({ AssignOID: 0, Rule: null, Priority: '999', Active: false });
      expect(rulesArray(1).at(0).errors).toEqual({ ruleRowIncomplete: true });
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should add rules from lookup skipping existing ones', () => {
      component.selectFacility(0);
      sidebar.assignmentRuleAddFromLookup$.next([{ OID: 100 }, { OID: 500, Name: 'New' }]);
      expect(rulesArray(0).length).toBe(4);
      expect(rulesArray(0).at(3).get('Rule').value).toEqual({ OID: 500, Name: 'New' });
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should add from lookup when existing rules have no Rule term', () => {
      component.selectFacility(1);
      sidebar.assignmentRuleAdd$.next();
      sidebar.assignmentRuleAddFromLookup$.next([{ OID: 600 }]);
      expect(rulesArray(1).length).toBe(2);
    });

    it('should delete a rule and refresh the drawer', () => {
      component.selectFacility(0);
      sidebar.setAssignmentRulesDetails.calls.reset();
      sidebar.assignmentRuleDelete$.next(0);
      expect(rulesArray(0).length).toBe(2);
      expect(sidebar.setAssignmentRulesDetails).toHaveBeenCalled();
    });

    it('should delete a rule silently', () => {
      component.selectFacility(0);
      sidebar.setAssignmentRulesDetails.calls.reset();
      sidebar.assignmentRuleDeleteSilent$.next(0);
      expect(rulesArray(0).length).toBe(2);
      expect(sidebar.setAssignmentRulesDetails).not.toHaveBeenCalled();
      expect(component.theForm.dirty).toBeTrue();
    });

    it('should update a rule', () => {
      component.selectFacility(0);
      sidebar.assignmentRuleUpdate$.next({ index: 0, rule: { Priority: '7' } });
      expect(rulesArray(0).at(0).get('Priority').value).toBe('7');
      expect(component.theForm.dirty).toBeTrue();
    });
  });

  describe('FORM BUILDERS / VALIDATOR', () => {
    beforeEach(() => component.ngOnInit());

    it('ruleRowValidator branches', () => {
      const v = (value: Record<string, unknown>) => component['ruleRowValidator'](component['fb'].group(value));
      expect(v({ AssignOID: [5], Rule: [null] })).toBeNull();
      expect(v({ Rule: [null] })).toEqual({ ruleRowIncomplete: true });
      expect(v({ AssignOID: [0] })).toEqual({ ruleRowIncomplete: true });
      expect(v({ AssignOID: [0], Rule: [{ OID: 0 }] })).toEqual({ ruleRowIncomplete: true });
      expect(v({ AssignOID: [0], Rule: [{ OID: 3 }] })).toBeNull();
    });

    it('buildFacilityGroup with no facility', () => {
      const group = component['buildFacilityGroup']();
      expect(group.get('Facility').value).toBeNull();
      expect((group.get('Rules') as FormArray).length).toBe(0);
    });
  });

  describe('getFacilityTerms', () => {
    beforeEach(() => component.ngOnInit());

    it('should cache facility terms', () => {
      let first: unknown[];
      component['getFacilityTerms']().subscribe((t) => (first = t));
      expect(first.length).toBe(3);
      dictionaryService.getDictionary.calls.reset();
      component['getFacilityTerms']().subscribe();
      expect(dictionaryService.getDictionary).not.toHaveBeenCalled();
    });

    it('should handle a response without Dict', () => {
      dictionaryService.getDictionary.and.returnValue(of(null) as never);
      let terms: unknown[];
      component['getFacilityTerms']().subscribe((t) => (terms = t));
      expect(terms).toEqual([]);
    });

    it('should toast and return empty on error', () => {
      dictionaryService.getDictionary.and.returnValue(throwError(() => new Error('x')) as never);
      let terms: unknown[];
      component['getFacilityTerms']().subscribe((t) => (terms = t));
      expect(terms).toEqual([]);
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load facilities', 'Please try again.');
    });
  });

  describe('LOAD / LOCK', () => {
    it('should toast on load error', () => {
      hcmService.hCMAssignMethByRulesGet.and.returnValue(throwError(() => new Error('x')) as never);
      initRulesMode();
      expect(toastService.ErrorToast).toHaveBeenCalledWith(
        'Failed to load Staff Work Assignment Definitions',
        'Please try again.'
      );
    });

    it('should go read-only and prompt when the record is locked (null response)', () => {
      hcmService.hCMAssignMethByRulesGet.and.returnValue(of(null) as never);
      initRulesMode();
      expect(component.isInquiryMode).toBeTrue();
      expect(component.theForm.disabled).toBeTrue();
      expect(component.facilitiesFormArray.length).toBe(3);
      const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(modalService.show.calls.mostRecent().args[0]).toBe(MessageComponent);
      expect(options.initialState.message).toBe(
        'The record is open in entry mode by another user and cannot be edited.'
      );
      expect(component.saveDisabled).toBeTrue();
    });

    it('should use the lock message and emit lockCancelled on Cancel', () => {
      hcmService.hCMAssignMethByRulesGet.and.returnValue(
        of(assignments({ LockID: 0, LockMessage: 'Locked by Bob' })) as never
      );
      const cancelled = jasmine.createSpy('cancelled');
      component.lockCancelled.subscribe(cancelled);
      initRulesMode();
      const options = modalService.show.calls.mostRecent().args[1] as { initialState: { message: string } };
      expect(options.initialState.message).toBe('Locked by Bob');
      modalRef.content.value = 'Cancel';
      modalHidden$.next(null);
      expect(cancelled).toHaveBeenCalled();
    });

    it('should not emit lockCancelled on Open as Read-Only', () => {
      hcmService.hCMAssignMethByRulesGet.and.returnValue(of(assignments({ LockID: 0 })) as never);
      const cancelled = jasmine.createSpy('cancelled');
      component.lockCancelled.subscribe(cancelled);
      initRulesMode();
      modalRef.content.value = 'oaro';
      modalHidden$.next(null);
      expect(cancelled).not.toHaveBeenCalled();
    });

    it('should emit lockCancelled when the modal has no content', () => {
      modalRef.content = undefined;
      hcmService.hCMAssignMethByRulesGet.and.returnValue(of(assignments({ LockID: 0 })) as never);
      const cancelled = jasmine.createSpy('cancelled');
      component.lockCancelled.subscribe(cancelled);
      initRulesMode();
      modalHidden$.next(null);
      expect(cancelled).toHaveBeenCalled();
    });

    it('should re-enable the form when a later read holds the lock', () => {
      hcmService.hCMAssignMethByRulesGet.and.returnValue(of(assignments({ LockID: 0 })) as never);
      initRulesMode();
      expect(component.theForm.disabled).toBeTrue();
      hcmService.hCMAssignMethByRulesGet.and.returnValue(of(assignments()) as never);
      component['loadAssignMethByRules']();
      expect(component.theForm.enabled).toBeTrue();
      expect(component.isInquiryMode).toBeFalse();
    });
  });

  describe('isDirty / saveDisabled', () => {
    it('rules mode: dirty follows the form, saveDisabled follows inquiry/validity', () => {
      initRulesMode();
      expect(component.isDirty).toBeFalse();
      expect(component.saveDisabled).toBeFalse();
      component.theForm.markAsDirty();
      expect(component.isDirty).toBeTrue();
      component.selectFacility(1);
      sidebar.assignmentRuleAdd$.next();
      expect(component.saveDisabled).toBeTrue();
    });

    it('shared mode without a screen', () => {
      initAssignmentMode(false);
      component.sharedConfiguration = undefined;
      expect(component.isDirty).toBeFalse();
      expect(component.saveDisabled).toBeTrue();
      component.multipleFacilityAssignments = true;
      expect(component.saveDisabled).toBeFalse(); // selection changed
      component['savedMultipleFacilityAssignments'] = true;
      component.facilityAssignment = undefined;
      expect(component.saveDisabled).toBeTrue();
    });

    it('shared mode follows the shared screen', () => {
      initAssignmentMode(false);
      component.sharedConfiguration = sharedScreen({ isDirty: true, saveDisabled: true });
      expect(component.isDirty).toBeTrue();
      expect(component.saveDisabled).toBeTrue();
    });

    it('shared mode with a changed selection uses saveIncomplete', () => {
      initAssignmentMode(true);
      component.multipleFacilityAssignments = false;
      component.sharedConfiguration = sharedScreen({ saveIncomplete: true });
      expect(component.assignmentSelectionChanged).toBeTrue();
      expect(component.isDirty).toBeTrue();
      expect(component.saveDisabled).toBeTrue();
      component.sharedConfiguration = undefined;
      expect(component.saveDisabled).toBeTrue();
      component.sharedConfiguration = sharedScreen({ saveIncomplete: false });
      expect(component.saveDisabled).toBeFalse();
    });

    it('multiple mode follows the facility screen', () => {
      initAssignmentMode(true);
      component.facilityAssignment = facilityScreen({ saveDisabled: true, isDirty: true });
      expect(component.isDirty).toBeTrue();
      expect(component.saveDisabled).toBeTrue();
    });
  });

  describe('SAVE (rules mode)', () => {
    beforeEach(() => initRulesMode());

    it('should not save in inquiry mode', () => {
      component.isInquiryMode = true;
      component.save();
      expect(hcmService.hCMAssignMethByRulesSet).not.toHaveBeenCalled();
    });

    it('should mark touched and not save when invalid', () => {
      component.selectFacility(1);
      sidebar.assignmentRuleAdd$.next();
      component.save();
      expect(hcmService.hCMAssignMethByRulesSet).not.toHaveBeenCalled();
      expect(component.theForm.touched).toBeTrue();
    });

    it('should build the payload, toast, reload and emit', () => {
      // extra rules on Beta exercising the row filter and priority mapping
      const beta = rulesArray(1);
      beta.push(component['buildRuleGroup']({ AssignOID: 0, Rule: { OID: -1 }, Priority: '', Active: false }));
      beta.push(component['buildRuleGroup']({ AssignOID: 0, Rule: { OID: 7, Name: 'N' }, Priority: '', Active: false }));
      beta.at(1).get('Priority').setValue(null);
      beta.push(component['buildRuleGroup']({ AssignOID: 21, Rule: null, Priority: '4', Active: false }));
      // a facility row with OID 0 is skipped
      component.facilitiesFormArray.push(
        component['buildFacilityGroup']({ Facility: { OID: 0 }, Rules: [{ AssignOID: 1, Rule: { OID: 1 } }] })
      );
      const done = jasmine.createSpy('done');
      component.saveComplete.subscribe(done);
      hcmService.hCMAssignMethByRulesGet.calls.reset();

      component.save();

      const request = hcmService.hCMAssignMethByRulesSet.calls.mostRecent().args[0];
      expect(request.LockID).toBe(10);
      expect(request.Facilities.map((f) => f.Facility.OID)).toEqual([1, 2, 50]);
      expect(request.Facilities[0].Facility).toEqual({ OID: 1, Name: 'Alpha', Code: 'A' });
      expect(request.Facilities[0].Rules[0]).toEqual({
        AssignOID: 11,
        Rule: { OID: 100, Name: 'R1', Code: 'R1' },
        Priority: '1',
        Active: true,
      });
      const betaRules = request.Facilities[1].Rules;
      expect(betaRules.length).toBe(2);
      expect(betaRules[0]).toEqual({ AssignOID: 0, Rule: { OID: 7, Name: 'N', Code: undefined }, Priority: '0', Active: false });
      expect(betaRules[1].AssignOID).toBe(21);
      expect(betaRules[1].Priority).toBe('4');
      expect(betaRules[1].Rule.Name).toBeUndefined();
      expect(toastService.successToast).toHaveBeenCalled();
      expect(hcmService.hCMAssignMethByRulesGet).toHaveBeenCalled();
      expect(done).toHaveBeenCalledWith(false);
    });

    it('should not reload on save and close', () => {
      const done = jasmine.createSpy('done');
      component.saveComplete.subscribe(done);
      hcmService.hCMAssignMethByRulesGet.calls.reset();
      component.save(true);
      expect(hcmService.hCMAssignMethByRulesGet).not.toHaveBeenCalled();
      expect(done).toHaveBeenCalledWith(true);
    });

    it('should toast an error with and without a message', () => {
      hcmService.hCMAssignMethByRulesSet.and.returnValue(throwError(() => ({ message: 'boom' })) as never);
      component.save();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save', 'boom');
      hcmService.hCMAssignMethByRulesSet.and.returnValue(throwError(() => null) as never);
      component.save();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save', 'An error occurred');
    });

    it('triggerSave should flush and save on the next tick', fakeAsync(() => {
      component.triggerSave(true);
      expect(sidebar.requestAssignmentRuleFlush).toHaveBeenCalled();
      expect(hcmService.hCMAssignMethByRulesSet).not.toHaveBeenCalled();
      tick();
      expect(hcmService.hCMAssignMethByRulesSet).toHaveBeenCalled();
    }));

    it('triggerSave should default to not closing', fakeAsync(() => {
      const done = jasmine.createSpy('done');
      component.saveComplete.subscribe(done);
      component.triggerSave();
      tick();
      expect(done).toHaveBeenCalledWith(false);
    }));
  });

  describe('SAVE (assignment-field mode)', () => {
    let done: jasmine.Spy;

    const answerModal = (value: string) => {
      modalRef.content.value = value;
      modalHidden$.next(null);
    };

    beforeEach(() => {
      done = jasmine.createSpy('done');
    });

    it('shared: reports unanswered fields and stops', () => {
      initAssignmentMode(false);
      component.saveComplete.subscribe(done);
      const screen = sharedScreen({ saveIncomplete: true });
      component.sharedConfiguration = screen;
      component.save();
      expect((screen as { reportUnanswered: jasmine.Spy }).reportUnanswered).toHaveBeenCalled();
      expect(done).not.toHaveBeenCalled();
    });

    it('shared: nothing to save emits only on save and close', () => {
      initAssignmentMode(false);
      component.saveComplete.subscribe(done);
      component.sharedConfiguration = sharedScreen({ saveDisabled: true });
      component.save(false);
      expect(done).not.toHaveBeenCalled();
      component.save(true);
      expect(done).toHaveBeenCalledWith(true);
    });

    it('shared: no screen at all passes validation and is disabled', () => {
      initAssignmentMode(false);
      component.saveComplete.subscribe(done);
      component.sharedConfiguration = undefined;
      component.triggerSave(true);
      expect(done).toHaveBeenCalledWith(true);
    });

    it('shared: clean but enabled writes directly', () => {
      initAssignmentMode(false);
      component.saveComplete.subscribe(done);
      const screen = sharedScreen();
      component.sharedConfiguration = screen;
      component.triggerSave();
      expect(modalService.show).not.toHaveBeenCalled();
      expect((screen as { save: jasmine.Spy }).save).toHaveBeenCalled();
      expect(toastService.successToast).toHaveBeenCalled();
      expect(done).toHaveBeenCalledWith(false);
    });

    it('shared: dirty confirms first and writes on Yes', () => {
      initAssignmentMode(false);
      component.saveComplete.subscribe(done);
      const screen = sharedScreen({ isDirty: true });
      component.sharedConfiguration = screen;
      component.save(true);
      expect(modalService.show).toHaveBeenCalled();
      expect((screen as { save: jasmine.Spy }).save).not.toHaveBeenCalled();
      answerModal('Yes');
      expect((screen as { save: jasmine.Spy }).save).toHaveBeenCalled();
      expect(done).toHaveBeenCalledWith(true);
    });

    it('shared: dirty confirm answered No writes nothing', () => {
      initAssignmentMode(false);
      const screen = sharedScreen({ isDirty: true });
      component.sharedConfiguration = screen;
      component.save();
      answerModal('No');
      expect((screen as { save: jasmine.Spy }).save).not.toHaveBeenCalled();
    });

    it('shared: confirm dismissed without content writes nothing', () => {
      initAssignmentMode(false);
      const screen = sharedScreen({ isDirty: true });
      component.sharedConfiguration = screen;
      modalRef.content = undefined;
      component.save();
      modalHidden$.next(null);
      expect((screen as { save: jasmine.Spy }).save).not.toHaveBeenCalled();
    });

    it('multiple: a changed selection saves through the facility grid and records it', () => {
      initAssignmentMode(false);
      component.saveComplete.subscribe(done);
      component.multipleFacilityAssignments = true;
      const screen = facilityScreen();
      component.facilityAssignment = screen;
      component.save();
      answerModal('Yes');
      expect((screen as { save: jasmine.Spy }).save).toHaveBeenCalled();
      expect(component.assignmentSelectionChanged).toBeFalse();
    });

    it('multiple: grid validation failure stops the save', () => {
      initAssignmentMode(true);
      const screen = facilityScreen({ validateForSave: jasmine.createSpy('v').and.returnValue(false) });
      component.facilityAssignment = screen;
      component.save();
      expect((screen as { save: jasmine.Spy }).save).not.toHaveBeenCalled();
      expect(sidebar.requestFacilityAssignmentValidation).not.toHaveBeenCalled();
    });

    it('multiple: an open drawer with both fields empty asks for validation', () => {
      initAssignmentMode(true);
      sidebar.getFacilityAssignmentDraft.and.returnValue({
        index: 0,
        numberOfAssignVars: 1,
        firstAssignment: null,
        secondAssignment: null,
      });
      const screen = facilityScreen();
      component.facilityAssignment = screen;
      component.save();
      expect(sidebar.requestFacilityAssignmentValidation).toHaveBeenCalled();
      expect((screen as { save: jasmine.Spy }).save).not.toHaveBeenCalled();
    });

    it('multiple: an answered drawer passes validation', () => {
      initAssignmentMode(true);
      component.saveComplete.subscribe(done);
      sidebar.getFacilityAssignmentDraft.and.returnValue({
        index: 0,
        numberOfAssignVars: 2,
        firstAssignment: null,
        secondAssignment: 5,
      });
      component.facilityAssignment = facilityScreen({ isDirty: true });
      component.save();
      answerModal('Yes');
      expect(done).toHaveBeenCalledWith(false);
      sidebar.getFacilityAssignmentDraft.and.returnValue({
        index: 0,
        numberOfAssignVars: 1,
        firstAssignment: 5,
        secondAssignment: null,
      });
      expect(component['facilityAssignmentUnanswered']).toBeFalse();
    });

    it('multiple: no grid passes validation and is disabled', () => {
      initAssignmentMode(true);
      component.saveComplete.subscribe(done);
      component.facilityAssignment = undefined;
      component.save(true);
      expect(done).toHaveBeenCalledWith(true);
    });

    it('writeAssignMethod should return without a screen', () => {
      initAssignmentMode(false);
      component.sharedConfiguration = undefined;
      component['writeAssignMethod'](false);
      expect(toastService.successToast).not.toHaveBeenCalled();
    });

    it('writeAssignMethod should toast errors with and without a message', () => {
      initAssignmentMode(false);
      component.sharedConfiguration = sharedScreen({
        save: jasmine.createSpy('save').and.returnValue(throwError(() => ({ message: 'nope' }))),
      });
      component['writeAssignMethod'](false);
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save', 'nope');
      component.sharedConfiguration = sharedScreen({
        save: jasmine.createSpy('save').and.returnValue(throwError(() => undefined)),
      });
      component['writeAssignMethod'](false);
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save', 'An error occurred');
    });
  });
});
