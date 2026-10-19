import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { HCMService, HCMStaffAssignMethodAssignment } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { FacilityAssignmentUpdate, SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { FacilityAssignmentDefinitionComponent } from './facility-assignment-definition.component';

describe('FacilityAssignmentDefinitionComponent', () => {
  let component: FacilityAssignmentDefinitionComponent;
  let fixture: ComponentFixture<FacilityAssignmentDefinitionComponent>;
  let hcmService: jasmine.SpyObj<HCMService>;
  let dictionaryService: jasmine.SpyObj<DictionaryService>;
  let authService: jasmine.SpyObj<AuthenticationService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let sidebarStatus$: BehaviorSubject<boolean>;
  let update$: Subject<FacilityAssignmentUpdate>;
  let sidebarMock: {
    getFacilityAssignmentSidebarStatus: jasmine.Spy;
    setFacilityAssignmentSidebarStatus: jasmine.Spy;
    setFacilityAssignmentDetails: jasmine.Spy;
    requestFacilityAssignmentValidation: jasmine.Spy;
    facilityAssignmentUpdate$: Subject<FacilityAssignmentUpdate>;
  };

  const optionsResponse = {
    Results: {
      Dict: [
        { OID: 5, Name: 'Location', Code: 'LOC' },
        { OID: 6, Name: 'Attending Physician', Code: 'ATT' },
      ],
    },
  };
  const facilitiesResponse = {
    Results: {
      Dict: [
        { OID: 1, Name: 'Alpha', Code: 'A' },
        { OID: 2, Name: 'Beta', Code: 'B' },
        { OID: 3, Name: 'Gamma', Code: 'G' },
      ],
    },
  };

  const assignMethod = (over: Record<string, unknown> = {}) => ({
    MultipleAssignment: true,
    Assignments: [
      {
        Facility: { OID: 1, Name: 'Alpha', Code: 'A' },
        SingleAssignment: { OID: 5, Name: 'Location' },
        FirstAssignment: { OID: 0, Name: null },
        SecondAssignment: { OID: 0, Name: null },
      },
      {
        Facility: { OID: 2, Name: 'Beta', Code: 'B' },
        SingleAssignment: { OID: 0, Name: null },
        FirstAssignment: { OID: 5, Name: 'Location' },
        SecondAssignment: { OID: 6 },
      },
      { Facility: { OID: 0, Name: 'Bad' } },
      {
        Facility: { OID: 99, Name: 'Deactivated', Code: 'D' },
        SingleAssignment: { OID: 6, Name: 'Attending Physician' },
      },
    ],
    ...over,
  });

  const setup = () => {
    fixture = TestBed.createComponent(FacilityAssignmentDefinitionComponent);
    component = fixture.componentInstance;
  };

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', ['hCMStaffAssignMethodGet', 'hCMStaffAssignMethodSet']);
    hcmService.hCMStaffAssignMethodGet.and.returnValue(of(assignMethod()) as never);
    hcmService.hCMStaffAssignMethodSet.and.returnValue(of(1) as never);

    dictionaryService = jasmine.createSpyObj<DictionaryService>('DictionaryService', ['getDictionary']);
    dictionaryService.getDictionary.and.callFake(((dictNum: unknown) =>
      of(dictNum === DictionaryEnum.Facilities ? facilitiesResponse : optionsResponse)) as never);

    authService = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', [
      'getSideBarState',
      'setSideBarState',
    ]);
    authService.getSideBarState.and.returnValue(false);

    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'ErrorToast',
      'successToast',
    ]);

    sidebarStatus$ = new BehaviorSubject<boolean>(false);
    update$ = new Subject<FacilityAssignmentUpdate>();
    sidebarMock = {
      getFacilityAssignmentSidebarStatus: jasmine
        .createSpy('getFacilityAssignmentSidebarStatus')
        .and.returnValue(sidebarStatus$.asObservable()),
      setFacilityAssignmentSidebarStatus: jasmine.createSpy('setFacilityAssignmentSidebarStatus'),
      setFacilityAssignmentDetails: jasmine.createSpy('setFacilityAssignmentDetails'),
      requestFacilityAssignmentValidation: jasmine.createSpy('requestFacilityAssignmentValidation'),
      facilityAssignmentUpdate$: update$,
    };

    await TestBed.configureTestingModule({
      imports: [FacilityAssignmentDefinitionComponent],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: DictionaryService, useValue: dictionaryService },
        { provide: SidebarCommentsService, useValue: sidebarMock },
        { provide: AuthenticationService, useValue: authService },
        { provide: ToastNotificationService, useValue: toastService },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    spyOn(console, 'warn');
    setup();
  });

  describe('INITIAL STATE', () => {
    it('should create with defaults', () => {
      expect(component).toBeTruthy();
      expect(component.loaded).toBeFalse();
      expect(component.selectedIndex).toBeNull();
      expect(component.saveDisabled).toBeFalse();
      expect(component.isDirty).toBeFalse();
    });
  });

  describe('ngOnInit / load', () => {
    it('should load facilities merged with stored assignments', () => {
      fixture.detectChanges();
      expect(component.loaded).toBeTrue();
      expect(component.assignmentOptions.length).toBe(2);
      // 3 dictionary facilities + 1 deactivated stored facility
      expect(component.facilities.length).toBe(4);
      expect(component.facilities[2].Facility).toEqual({ OID: 3, Name: 'Gamma', Code: 'G' });
      expect(component.facilities[3].Facility.OID).toBe(99);
      expect(component.selectedIndex).toBeNull();
      expect(component.filterText).toBe('');
      expect(component.sortColumn).toBe('facility');
      expect(component.sortAscending).toBeTrue();
    });

    it('should render rows in the template', () => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelectorAll('tr.facility-table-row').length).toBe(4);
    });

    it('should ignore stored assignments when MultipleAssignment is false', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(of(assignMethod({ MultipleAssignment: false })) as never);
      fixture.detectChanges();
      expect(component.facilities.length).toBe(3);
      expect(component.facilities[0].SingleAssignment).toBeUndefined();
    });

    it('should handle missing Assignments and null response', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(of({ MultipleAssignment: true }) as never);
      fixture.detectChanges();
      expect(component.facilities.length).toBe(3);

      hcmService.hCMStaffAssignMethodGet.and.returnValue(of(null) as never);
      component['load']();
      expect(component.facilities.length).toBe(3);
    });

    it('should restore filter, sort, page and selected facility', () => {
      authService.getSideBarState.and.returnValue(true);
      component.restoreState = {
        filterText: '',
        sortColumn: 'assignment',
        sortAscending: false,
        currentPage: 5,
        selectedFacilityOID: 2,
      };
      fixture.detectChanges();
      expect(component.sortColumn).toBe('assignment');
      expect(component.sortAscending).toBeFalse();
      expect(component.selectedIndex).toBe(1);
      expect(component.currentPage).toBe(1); // clamped
      expect(authService.setSideBarState).not.toHaveBeenCalled();
      expect(sidebarMock.setFacilityAssignmentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ index: 1, facilityOID: 2, numberOfAssignVars: 2, firstAssignment: 5, secondAssignment: 6 })
      );
      expect(component.restoreState).toBeNull();
    });

    it('should not select when restored facility is not found', () => {
      component.restoreState = { selectedFacilityOID: 12345 };
      fixture.detectChanges();
      expect(component.selectedIndex).toBeNull();
      expect(component.currentPage).toBe(1);
    });

    it('should keep the currently selected facility across reloads', () => {
      fixture.detectChanges();
      component.selectedIndex = 3;
      component['load']();
      expect(component.selectedIndex).toBe(3);
    });

    it('should toast on load error', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(throwError(() => new Error('x')) as never);
      fixture.detectChanges();
      expect(component.loaded).toBeTrue();
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Failed to load facility assignments', 'Please try again.');
    });
  });

  describe('getDataToStore', () => {
    beforeEach(() => fixture.detectChanges());

    it('should return grid state without a selection', () => {
      expect(component.getDataToStore()).toEqual({
        filterText: '',
        sortColumn: 'facility',
        sortAscending: true,
        currentPage: 1,
        selectedFacilityOID: undefined,
      });
    });

    it('should include the selected facility OID', () => {
      component.selectedIndex = 1;
      expect(component.getDataToStore().selectedFacilityOID).toBe(2);
    });
  });

  describe('ngOnDestroy', () => {
    it('should close the drawer but keep the selection', () => {
      fixture.detectChanges();
      component.selectFacility(0);
      component.ngOnDestroy();
      expect(sidebarMock.setFacilityAssignmentSidebarStatus).toHaveBeenCalledWith(false);
      expect(sidebarMock.setFacilityAssignmentDetails).toHaveBeenCalledWith(null);
      // the status emission after suspending does not clear the selection
      sidebarStatus$.next(false);
      expect(component.selectedIndex).toBe(0);
    });
  });

  describe('GRID', () => {
    beforeEach(() => fixture.detectChanges());

    it('should build rows with labels and fallbacks', () => {
      component.facilities.push({} as HCMStaffAssignMethodAssignment);
      const rows = component.rows;
      expect(rows[0].assignment).toBe('Location');
      // Second assignment carries only an OID -> label read from options
      expect(rows[1].assignment).toBe('Location · Attending Physician');
      expect(rows[2].assignment).toBe('');
      expect(rows[4]).toEqual({ index: 4, oid: 0, name: '', assignment: '' });
    });

    it('should drop a field label not found in options', () => {
      component.facilities[2].FirstAssignment = { OID: 777 };
      component.facilities[2].SecondAssignment = { OID: 5, Name: 'Location' };
      expect(component.rows[2].assignment).toBe('Location');
    });

    it('should filter by name', () => {
      component.filterText = '  BET ';
      expect(component.filteredRows.map((r) => r.name)).toEqual(['Beta']);
      expect(component.totalCount).toBe(1);
    });

    it('should sort by facility descending', () => {
      component.sortAscending = false;
      expect(component.filteredRows.map((r) => r.name)).toEqual(['Gamma', 'Deactivated', 'Beta', 'Alpha']);
    });

    it('should sort by assignment with name as tiebreaker', () => {
      component.sortColumn = 'assignment';
      component.facilities[2].SingleAssignment = { OID: 5, Name: 'Location' };
      expect(component.filteredRows.map((r) => r.name)).toEqual(['Deactivated', 'Alpha', 'Gamma', 'Beta']);
    });

    it('should page rows', () => {
      for (let i = 0; i < 12; i++) {
        component.facilities.push({ Facility: { OID: 100 + i, Name: 'Z' + String(i).padStart(2, '0') } });
      }
      expect(component.pagedRows.length).toBe(10);
      component.currentPage = 2;
      expect(component.pagedRows.length).toBe(6);
    });

    it('sortIcon should reflect state', () => {
      expect(component.sortIcon('assignment')).toBe('si-arrow-up-down');
      expect(component.sortIcon('facility')).toBe('si-arrow-up');
      component.sortAscending = false;
      expect(component.sortIcon('facility')).toBe('si-arrow-down');
    });

    it('sortDirection should reflect state', () => {
      expect(component.sortDirection('assignment')).toBe('none');
      expect(component.sortDirection('facility')).toBe('ascending');
      component.sortAscending = false;
      expect(component.sortDirection('facility')).toBe('descending');
    });

    it('toggleSort should flip direction on same column and reset on new column', () => {
      component.currentPage = 3;
      component.toggleSort('facility');
      expect(component.sortAscending).toBeFalse();
      expect(component.currentPage).toBe(1);
      component.toggleSort('assignment');
      expect(component.sortColumn).toBe('assignment');
      expect(component.sortAscending).toBeTrue();
    });

    it('onFilterChange should set the filter and reset page', () => {
      component.currentPage = 2;
      component.onFilterChange('al');
      expect(component.filterText).toBe('al');
      expect(component.currentPage).toBe(1);
      component.onFilterChange(null);
      expect(component.filterText).toBe('');
    });

    it('onPageChange should read page, current or default', () => {
      component.onPageChange({ detail: { page: 3 } } as CustomEvent);
      expect(component.currentPage).toBe(3);
      component.onPageChange({ detail: { current: 2 } } as CustomEvent);
      expect(component.currentPage).toBe(2);
      component.onPageChange({ detail: {} } as CustomEvent);
      expect(component.currentPage).toBe(1);
      component.currentPage = 4;
      component.onPageChange(null);
      expect(component.currentPage).toBe(1);
      component.onPageChange({} as CustomEvent);
      expect(component.currentPage).toBe(1);
    });
  });

  describe('DRAWER', () => {
    beforeEach(() => fixture.detectChanges());

    it('selectFacility should ignore an invalid index', () => {
      sidebarMock.setFacilityAssignmentDetails.calls.reset();
      component.selectFacility(42);
      expect(component.selectedIndex).toBeNull();
      expect(sidebarMock.setFacilityAssignmentDetails).not.toHaveBeenCalled();
    });

    it('openOrUpdateSidebar should do nothing without a facility', () => {
      sidebarMock.setFacilityAssignmentDetails.calls.reset();
      component.selectedIndex = null;
      component['openOrUpdateSidebar']();
      expect(sidebarMock.setFacilityAssignmentDetails).not.toHaveBeenCalled();
    });

    it('should open a single-field facility and the sidebar', () => {
      component.selectFacility(0);
      expect(authService.setSideBarState).toHaveBeenCalledWith(true, false);
      expect(sidebarMock.setFacilityAssignmentSidebarStatus).toHaveBeenCalledWith(true);
      expect(sidebarMock.setFacilityAssignmentDetails).toHaveBeenCalledWith({
        index: 0,
        facilityOID: 1,
        facilityName: 'Alpha',
        numberOfAssignVars: 1,
        firstAssignment: 5,
        secondAssignment: null,
        assignmentOptions: component.assignmentOptions,
      });
    });

    it('should not reopen an already open sidebar', () => {
      sidebarStatus$.next(true);
      sidebarMock.setFacilityAssignmentSidebarStatus.calls.reset();
      component.selectFacility(1);
      expect(sidebarMock.setFacilityAssignmentSidebarStatus).not.toHaveBeenCalled();
    });

    it('should open an unconfigured facility with empty fields', () => {
      component.selectFacility(2);
      expect(sidebarMock.setFacilityAssignmentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ numberOfAssignVars: 1, firstAssignment: null, secondAssignment: null })
      );
    });

    it('should open a facility missing Facility term with fallbacks', () => {
      component.facilities.push({ FirstAssignment: { OID: 5 } } as HCMStaffAssignMethodAssignment);
      component.selectFacility(4);
      expect(sidebarMock.setFacilityAssignmentDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({
          facilityOID: 0,
          facilityName: '',
          numberOfAssignVars: 2,
          firstAssignment: 5,
          secondAssignment: null,
        })
      );
    });

    it('should clear the selection when the user closes the drawer', () => {
      component.selectFacility(0);
      sidebarMock.setFacilityAssignmentDetails.calls.reset();
      sidebarStatus$.next(false);
      expect(component.selectedIndex).toBeNull();
      expect(sidebarMock.setFacilityAssignmentDetails).toHaveBeenCalledWith(null);
    });

    it('should keep the selection while the drawer opens', () => {
      component.selectFacility(0);
      sidebarStatus$.next(true);
      expect(component.selectedIndex).toBe(0);
    });
  });

  describe('UPDATES FROM DRAWER', () => {
    beforeEach(() => fixture.detectChanges());

    it('should ignore an update for an unknown facility', () => {
      update$.next({ index: 50, numberOfAssignVars: 1, firstAssignment: 5, secondAssignment: null });
      expect(component.isDirty).toBeFalse();
    });

    it('should drop an update that changes nothing', () => {
      update$.next({ index: 0, numberOfAssignVars: 1, firstAssignment: 5, secondAssignment: null });
      expect(component.isDirty).toBeFalse();
      update$.next({ index: 1, numberOfAssignVars: 2, firstAssignment: 5, secondAssignment: 6 });
      expect(component.isDirty).toBeFalse();
    });

    it('should treat missing stored terms as zero', () => {
      update$.next({ index: 2, numberOfAssignVars: 1, firstAssignment: null, secondAssignment: null });
      expect(component.isDirty).toBeFalse();
    });

    it('should apply a single-field update', () => {
      update$.next({ index: 2, numberOfAssignVars: 1, firstAssignment: 6, secondAssignment: 5 });
      expect(component.isDirty).toBeTrue();
      expect(component.facilities[2].SingleAssignment).toEqual({ OID: 6, Name: 'Attending Physician' });
      expect(component.facilities[2].FirstAssignment).toEqual({ OID: 0, Name: null });
      expect(component.facilities[2].SecondAssignment).toEqual({ OID: 0, Name: null });
    });

    it('should apply a two-field update', () => {
      update$.next({ index: 0, numberOfAssignVars: 2, firstAssignment: 6, secondAssignment: 5 });
      expect(component.isDirty).toBeTrue();
      expect(component.facilities[0].SingleAssignment).toEqual({ OID: 0, Name: null });
      expect(component.facilities[0].FirstAssignment).toEqual({ OID: 6, Name: 'Attending Physician' });
      expect(component.facilities[0].SecondAssignment).toEqual({ OID: 5, Name: 'Location' });
    });

    it('sameTerm should compare OIDs with missing as zero', () => {
      expect(component['sameTerm'](undefined, { OID: 0 })).toBeTrue();
      expect(component['sameTerm']({ OID: 1 }, undefined)).toBeFalse();
    });
  });

  describe('VALIDATION', () => {
    beforeEach(() => fixture.detectChanges());

    it('should pass when every facility is complete or empty', () => {
      expect(component.validateForSave()).toBeTrue();
      expect(sidebarMock.requestFacilityAssignmentValidation).not.toHaveBeenCalled();
    });

    it('should reveal and select an incomplete facility hidden by the filter', () => {
      for (let i = 0; i < 12; i++) {
        component.facilities.push({ Facility: { OID: 100 + i, Name: 'A' + String(i).padStart(2, '0') } });
      }
      component.facilities[2].FirstAssignment = { OID: 5, Name: 'Location' };
      component.filterText = 'beta';
      expect(component.validateForSave()).toBeFalse();
      expect(component.filterText).toBe('');
      // Gamma sorts after A00..A11, Alpha, Beta, Deactivated -> position 15 -> page 2
      expect(component.currentPage).toBe(2);
      expect(component.selectedIndex).toBe(2);
      expect(sidebarMock.requestFacilityAssignmentValidation).toHaveBeenCalled();
    });

    it('should keep the filter when the incomplete facility is visible', () => {
      component.facilities[2].SecondAssignment = { OID: 5 };
      component.filterText = 'gam';
      expect(component.validateForSave()).toBeFalse();
      expect(component.filterText).toBe('gam');
      expect(component.currentPage).toBe(1);
    });

    it('revealFacility should fall back to page 1 for an unknown index', () => {
      component.currentPage = 3;
      component.filterText = 'x';
      component['revealFacility'](999);
      expect(component.filterText).toBe('');
      expect(component.currentPage).toBe(1);
    });

    it('assignmentIncomplete should handle undefined', () => {
      expect(component['assignmentIncomplete'](undefined)).toBeFalse();
    });
  });

  describe('SAVE', () => {
    beforeEach(() => fixture.detectChanges());

    it('getConfiguration should include only configured facilities', () => {
      const config = component.getConfiguration();
      expect(config.MultipleAssignment).toBeTrue();
      expect(config.Assignments.map((a) => a.Facility.OID)).toEqual([1, 2, 99]);
    });

    it('save should post and reload', () => {
      component['dirty'] = true;
      hcmService.hCMStaffAssignMethodGet.calls.reset();
      let result: number;
      component.save().subscribe((r) => (result = r));
      expect(hcmService.hCMStaffAssignMethodSet).toHaveBeenCalledWith(component.getConfiguration());
      expect(result).toBe(1);
      expect(component.isDirty).toBeFalse();
      expect(hcmService.hCMStaffAssignMethodGet).toHaveBeenCalled();
    });

    it('clampPage should leave a valid page alone', () => {
      component.currentPage = 1;
      component['clampPage']();
      expect(component.currentPage).toBe(1);
    });
  });

  describe('TEMPLATE', () => {
    it('should show the loading text before the first read returns', () => {
      hcmService.hCMStaffAssignMethodGet.and.returnValue(new Subject() as never);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('Loading facilities...');
    });

    it('should show no facilities available when none exist', () => {
      dictionaryService.getDictionary.and.returnValue(of({ Results: { Dict: [] } }) as never);
      hcmService.hCMStaffAssignMethodGet.and.returnValue(of({ MultipleAssignment: false }) as never);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain('No facilities are available.');
    });
  });
});
