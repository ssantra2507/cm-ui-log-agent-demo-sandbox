import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { HCMReschReviewCase, HCMService } from 'projects/cm-midas-api';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { PatientService } from 'src/cm-services/core/patient.service';
import { RescheduleReviewSaveRequest, SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { CMValidators } from 'src/cm-core/classes/validators';
import {
  RescheduleReviewsStorageEntity,
  StaffWorklistRescheduleReviewsComponent,
} from './staff-worklist-reschedule-reviews.component';

describe('StaffWorklistRescheduleReviewsComponent', () => {
  let component: StaffWorklistRescheduleReviewsComponent;
  let fixture: ComponentFixture<StaffWorklistRescheduleReviewsComponent>;
  let hcmService: jasmine.SpyObj<HCMService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let onHidden: EventEmitter<unknown>;
  let patientLookupDetails: BehaviorSubject<unknown>;
  let authService: jasmine.SpyObj<AuthenticationService>;
  let toastService: jasmine.SpyObj<ToastNotificationService>;
  let status$: Subject<boolean>;
  let save$: Subject<RescheduleReviewSaveRequest>;
  let draft$: Subject<RescheduleReviewSaveRequest>;
  let sidebar: {
    rescheduleReviewSave$: Subject<RescheduleReviewSaveRequest>;
    rescheduleReviewDraft$: Subject<RescheduleReviewSaveRequest>;
    getRescheduleReviewSidebarStatus: jasmine.Spy;
    setRescheduleReviewSidebarStatus: jasmine.Spy;
    setRescheduleReviewDetails: jasmine.Spy;
  };

  const buildCase = (over: Partial<HCMReschReviewCase> = {}): HCMReschReviewCase =>
    ({
      PatientName: 'Doe, John',
      EncounterNumber: 'E100',
      AssignedTo: { OID: 1, Name: 'Nurse A' },
      ReviewDate: '01/10/2026',
      ReschReason: null,
      Comments: '',
      ReviewOID: 10,
      ReviewSubOID: 1,
      EncounterOID: 100,
      PreviousReviewDate: '01/01/2026',
      ...over,
    }) as HCMReschReviewCase;

  const update = (over: Partial<RescheduleReviewSaveRequest> = {}): RescheduleReviewSaveRequest =>
    ({
      index: 0,
      rescheduleDate: '02/01/2026',
      reschReason: { OID: 7, Name: 'Reason' },
      comments: 'note',
      ...over,
    }) as RescheduleReviewSaveRequest;

  const init = (active = false): void => {
    component.isActive = active;
    fixture.detectChanges();
  };

  /** Loads the given cases through the normal options -> cases read. */
  const loadWith = (cases: HCMReschReviewCase[]): void => {
    hcmService.hCMReschReviewGet.and.returnValue(of({ Cases: cases }) as never);
    init(true);
  };

  beforeEach(async () => {
    hcmService = jasmine.createSpyObj<HCMService>('HCMService', [
      'hCMReschReviewGetOptions',
      'hCMReschReviewGet',
      'hCMReschReviewAddCase',
      'hCMReschReviewExists',
      'hCMReschReviewSet',
    ]);
    hcmService.hCMReschReviewGetOptions.and.returnValue(of({ ShowMD: true }) as never);
    hcmService.hCMReschReviewGet.and.returnValue(of({ Cases: [] }) as never);
    hcmService.hCMReschReviewSet.and.returnValue(of(1) as never);
    hcmService.hCMReschReviewExists.and.returnValue(of(false) as never);

    onHidden = new EventEmitter();
    modalService = jasmine.createSpyObj<BsModalService>('BsModalService', ['show'], {
      onHidden,
      onHide: new EventEmitter(),
    });
    patientLookupDetails = new BehaviorSubject<unknown>(null);
    authService = jasmine.createSpyObj<AuthenticationService>('AuthenticationService', [
      'getSideBarState',
      'setSideBarState',
    ]);
    authService.getSideBarState.and.returnValue(false);
    toastService = jasmine.createSpyObj<ToastNotificationService>('ToastNotificationService', [
      'ErrorToast',
      'genericToast',
    ]);
    status$ = new Subject<boolean>();
    save$ = new Subject();
    draft$ = new Subject();
    sidebar = {
      rescheduleReviewSave$: save$,
      rescheduleReviewDraft$: draft$,
      getRescheduleReviewSidebarStatus: jasmine.createSpy('getStatus').and.returnValue(status$.asObservable()),
      setRescheduleReviewSidebarStatus: jasmine.createSpy('setStatus').and.callFake((s: boolean) => status$.next(s)),
      setRescheduleReviewDetails: jasmine.createSpy('setDetails'),
    };

    await TestBed.configureTestingModule({
      imports: [StaffWorklistRescheduleReviewsComponent, ReactiveFormsModule, FormsModule],
      providers: [
        { provide: HCMService, useValue: hcmService },
        { provide: BsModalService, useValue: modalService },
        { provide: PatientService, useValue: { patientLookupDetails } },
        { provide: SidebarCommentsService, useValue: sidebar },
        { provide: AuthenticationService, useValue: authService },
        { provide: ToastNotificationService, useValue: toastService },
        CMValidators,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
      .overrideComponent(StaffWorklistRescheduleReviewsComponent, {
        set: {
          imports: [CommonModule, ReactiveFormsModule, FormsModule],
          schemas: [NO_ERRORS_SCHEMA],
          template: '',
        },
      })
      .compileComponents();

    fixture = TestBed.createComponent(StaffWorklistRescheduleReviewsComponent);
    component = fixture.componentInstance;
  });

  describe('INITIAL STATE / loading', () => {
    it('should create without loading while inactive', () => {
      init(false);
      expect(component).toBeTruthy();
      expect(component.cases.length).toBe(0);
      expect(hcmService.hCMReschReviewGetOptions).not.toHaveBeenCalled();
      expect(component.option()).toBe('ADD');
    });

    it('loads options and the default pool when active', () => {
      loadWith([buildCase()]);
      expect(component.options()).toEqual({ ShowMD: true } as never);
      expect(hcmService.hCMReschReviewGet).toHaveBeenCalledWith('ADD');
      expect(component.rows().length).toBe(1);
      expect(component.hasRows()).toBeTrue();
      expect(component.isDirty).toBeFalse();
    });

    it('stores null options when none come back', () => {
      hcmService.hCMReschReviewGetOptions.and.returnValue(of(undefined) as never);
      init(true);
      expect(component.options()).toBeNull();
    });

    it('toasts when options fail to load', () => {
      hcmService.hCMReschReviewGetOptions.and.returnValue(throwError(() => ({ message: 'x' })) as never);
      init(true);
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to load options', 'x');
      expect(hcmService.hCMReschReviewGet).not.toHaveBeenCalled();
    });

    it('toasts each non-empty lock message', () => {
      hcmService.hCMReschReviewGet.and.returnValue(of({ LockMessages: ['locked', '', null] }) as never);
      init(true);
      expect(toastService.ErrorToast).toHaveBeenCalledOnceWith('Lock conflict', 'locked');
      expect(component.rows().length).toBe(0);
    });

    it('handles a null cases response', () => {
      hcmService.hCMReschReviewGet.and.returnValue(of(null) as never);
      init(true);
      expect(component.rows().length).toBe(0);
      expect(component.getDataToStore()).toBeDefined();
    });

    it('clears the grid and toasts when cases fail to load', () => {
      hcmService.hCMReschReviewGet.and.returnValue(throwError(() => null) as never);
      init(true);
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to load reviews', undefined);
      expect(component.rows().length).toBe(0);
      expect(component.getDataToStore()).toBeUndefined();
    });

    it('onTabActivated triggers the first load once, then reopens the drawer', () => {
      init(false);
      component.onTabActivated();
      expect(hcmService.hCMReschReviewGetOptions).toHaveBeenCalledTimes(1);

      component.selectRow(0); // no rows yet - ignored
      component.onTabActivated();
      expect(hcmService.hCMReschReviewGetOptions).toHaveBeenCalledTimes(1);
    });

    it('createCaseGroup defaults every field for a null case', () => {
      init(false);
      const group = component['createCaseGroup'](null as never, null as never);
      expect(group.getRawValue()).toEqual({
        PatientName: '',
        EncounterNumber: '',
        AssignedTo: null,
        ReviewDate: '',
        RescheduleDate: '',
        ReschReason: null,
        Comments: '',
        ReviewOID: 0,
        ReviewSubOID: 0,
        EncounterOID: 0,
        PreviousReviewDate: '',
      });
    });
  });

  describe('isDirty / saveDisabled', () => {
    it('isDirty mirrors the dirty signal', () => {
      init(false);
      component.isDirty = true;
      expect(component.dirty()).toBeTrue();
      expect(component.isDirty).toBeTrue();
    });

    it('saveDisabled until dirty with rows', () => {
      loadWith([buildCase()]);
      expect(component.saveDisabled()).toBeTrue();
      component.isDirty = true;
      expect(component.saveDisabled()).toBeFalse();
    });

    it('saveDisabled when dirty but empty', () => {
      init(false);
      component.isDirty = true;
      expect(component.saveDisabled()).toBeTrue();
    });
  });

  describe('selectOption', () => {
    it('does nothing when the option is unchanged', () => {
      init(false);
      component.selectOption('ADD');
      expect(hcmService.hCMReschReviewGet).not.toHaveBeenCalled();
    });

    it('switches pool, closes the drawer and reloads', () => {
      init(false);
      component.selectOption('MD');
      expect(component.option()).toBe('MD');
      expect(sidebar.setRescheduleReviewSidebarStatus).toHaveBeenCalledWith(false);
      expect(hcmService.hCMReschReviewGet).toHaveBeenCalledWith('MD');
      expect(component.currentPage()).toBe(1);
    });
  });

  describe('session storage', () => {
    it('returns undefined before anything is loaded', () => {
      init(false);
      expect(component.getDataToStore()).toBeUndefined();
    });

    it('snapshots the loaded grid', () => {
      loadWith([buildCase()]);
      draft$.next(update());
      const stored = component.getDataToStore();
      expect(stored.option).toBe('ADD');
      expect(stored.cases.length).toBe(1);
      expect(stored.cases[0].RescheduleDate).toBe('');
      expect(stored.sortColumn).toBe('PatientName');
      expect(stored.sortAscending).toBeTrue();
      expect(stored.currentPage).toBe(1);
      expect(stored.selectedIndex).toBeNull();
      expect(stored.drafts).toEqual([update()]);
    });

    it('ignores an empty state', () => {
      init(false);
      component.assignDataFromStorage(undefined);
      expect(component.getDataToStore()).toBeUndefined();
    });

    it('restores the grid and reopens the drawer on the active tab', () => {
      init(false);
      component.isActive = true;
      const state: RescheduleReviewsStorageEntity = {
        option: 'CE',
        cases: [{ ...buildCase(), RescheduleDate: '03/01/2026' }, { ...buildCase({ PatientName: 'B' }), RescheduleDate: '' }],
        sortColumn: 'Status',
        sortAscending: false,
        currentPage: 1,
        selectedIndex: 1,
        drafts: [update({ index: 1, rescheduleDate: '04/04/2026', comments: 'draft' })],
      };
      component.assignDataFromStorage(state);

      expect(component.option()).toBe('CE');
      expect(component.sortColumn()).toBe('Status');
      expect(component.sortAscending()).toBeFalse();
      expect(component.rows().length).toBe(2);
      expect(component.isRescheduled(component.rows()[0])).toBeTrue();
      expect(component.selectedIndex()).toBe(1);
      expect(sidebar.setRescheduleReviewDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ index: 1, RescheduleDate: '04/04/2026', Comments: 'draft', Option: 'CE' })
      );

      // Restored grid wins over the initial load.
      component.onTabActivated();
      expect(hcmService.hCMReschReviewGetOptions).toHaveBeenCalled();
      expect(hcmService.hCMReschReviewGet).not.toHaveBeenCalled();
    });

    it('drops the selection when restored onto an inactive tab, defaulting missing fields', () => {
      init(false);
      component.assignDataFromStorage({ selectedIndex: 0 } as never);
      expect(component.option()).toBe('ADD');
      expect(component.sortColumn()).toBe('PatientName');
      expect(component.sortAscending()).toBeTrue();
      expect(component.currentPage()).toBe(1);
      expect(component.selectedIndex()).toBeNull();
      expect(component.getDataToStore().cases).toEqual([]);
    });

    it('defaults a missing selectedIndex to null on the active tab', () => {
      init(false);
      component.isActive = true;
      component.assignDataFromStorage({ cases: [{ ...buildCase(), RescheduleDate: '' }] } as never);
      expect(component.selectedIndex()).toBeNull();
      expect(sidebar.setRescheduleReviewDetails).not.toHaveBeenCalled();
    });

    it('drops a restored selection that points past the grid', () => {
      init(false);
      component.isActive = true;
      component.assignDataFromStorage({ cases: [], selectedIndex: 3 } as never);
      expect(component.selectedIndex()).toBeNull();
    });

    it('clamps a restored page beyond the last page', () => {
      init(false);
      component.assignDataFromStorage({ cases: [{ ...buildCase(), RescheduleDate: '' }], currentPage: 5 } as never);
      expect(component.currentPage()).toBe(1);
    });
  });

  describe('display helpers', () => {
    beforeEach(() => init(false));

    const group = (over: Partial<HCMReschReviewCase> = {}, resch = ''): FormGroup =>
      component['createCaseGroup'](buildCase(over), resch);

    it('assignedToName prefers Name, then Code, then empty', () => {
      expect(component.assignedToName(group())).toBe('Nurse A');
      expect(component.assignedToName(group({ AssignedTo: { OID: 1, Code: 'NA' } as never }))).toBe('NA');
      expect(component.assignedToName(group({ AssignedTo: { OID: 1 } as never }))).toBe('');
      expect(component.assignedToName(group({ AssignedTo: null }))).toBe('');
      expect(component.assignedToName(new FormGroup({}))).toBe('');
    });

    it('patientName returns the name or empty', () => {
      expect(component.patientName(group())).toBe('Doe, John');
      expect(component.patientName(new FormGroup({}))).toBe('');
    });

    it('isRescheduled reflects the RescheduleDate', () => {
      expect(component.isRescheduled(group())).toBeFalse();
      expect(component.isRescheduled(group({}, '02/02/2026'))).toBeTrue();
      expect(component.isRescheduled(new FormGroup({}))).toBeFalse();
    });

    it('effectiveReviewDate falls back from reschedule to review to previous to empty', () => {
      expect(component.effectiveReviewDate(group({}, '02/02/2026'))).toBe('02/02/2026');
      expect(component.effectiveReviewDate(group())).toBe('01/10/2026');
      expect(component.effectiveReviewDate(group({ ReviewDate: '' }))).toBe('01/01/2026');
      expect(component.effectiveReviewDate(new FormGroup({}))).toBe('');
    });
  });

  describe('sorting and paging', () => {
    const names = (): string[] => component.pagedRows().map((v) => v.group.get('PatientName')?.value);

    beforeEach(() => {
      loadWith([
        buildCase({ PatientName: 'Bravo', EncounterNumber: 'E2', AssignedTo: { Name: 'Zed' } as never, ReviewDate: '03/01/2026' }),
        buildCase({ PatientName: 'Alpha', EncounterNumber: 'E3', AssignedTo: { Name: 'Amy' } as never, ReviewDate: '01/01/2026' }),
        buildCase({ PatientName: 'Charlie', EncounterNumber: 'E1', AssignedTo: { Name: 'Max' } as never, ReviewDate: '02/01/2026' }),
      ]);
    });

    it('sorts by patient name by default', () => {
      expect(names()).toEqual(['Alpha', 'Bravo', 'Charlie']);
    });

    it('toggles direction on the active column and resets the page', () => {
      component.currentPage.set(2);
      component.toggleSort('PatientName');
      expect(component.sortAscending()).toBeFalse();
      expect(component.currentPage()).toBe(1);
      expect(names()).toEqual(['Charlie', 'Bravo', 'Alpha']);
    });

    it('sorts by encounter number', () => {
      component.toggleSort('EncounterNumber');
      expect(component.sortColumn()).toBe('EncounterNumber');
      expect(names()).toEqual(['Charlie', 'Bravo', 'Alpha']);
    });

    it('sorts by assigned to', () => {
      component.toggleSort('AssignedTo');
      expect(names()).toEqual(['Alpha', 'Charlie', 'Bravo']);
    });

    it('sorts by review date chronologically', () => {
      component.toggleSort('ReviewDate');
      expect(names()).toEqual(['Alpha', 'Charlie', 'Bravo']);
    });

    it('sorts by status', () => {
      component.cases.at(1).patchValue({ RescheduleDate: '05/05/2026' });
      component.toggleSort('Status');
      expect(names()[2]).toBe('Alpha');
    });

    it('treats missing text columns as empty when sorting', () => {
      component.cases.push(new FormGroup({}));
      component['syncRows']();
      expect(names()[0]).toBeUndefined();
    });

    it('toggleSort does nothing on an empty grid', () => {
      component.cases.clear();
      component['syncRows']();
      component.toggleSort('Status');
      expect(component.sortColumn()).toBe('PatientName');
    });

    it('sortIcon / sortDirection / nextSortDirection reflect state', () => {
      expect(component.sortIcon('Status')).toBe('si-arrow-up-down');
      expect(component.sortDirection('Status')).toBe('none');
      expect(component.nextSortDirection('Status')).toBe('ascending');
      expect(component.sortIcon('PatientName')).toBe('si-arrow-up');
      expect(component.sortDirection('PatientName')).toBe('ascending');
      expect(component.nextSortDirection('PatientName')).toBe('descending');
      component.sortAscending.set(false);
      expect(component.sortIcon('PatientName')).toBe('si-arrow-down');
      expect(component.sortDirection('PatientName')).toBe('descending');
      expect(component.nextSortDirection('PatientName')).toBe('ascending');
    });

    it('onPageChange reads page, then current, then defaults to 1', () => {
      component.onPageChange({ detail: { page: 3 } } as never);
      expect(component.currentPage()).toBe(3);
      component.onPageChange({ detail: { current: 2 } } as never);
      expect(component.currentPage()).toBe(2);
      component.onPageChange({ detail: {} } as never);
      expect(component.currentPage()).toBe(1);
      component.currentPage.set(4);
      component.onPageChange(null as never);
      expect(component.currentPage()).toBe(1);
    });

    it('pages through more than ten rows', () => {
      for (let i = 0; i < 10; i++) {
        component.cases.push(component['createCaseGroup'](buildCase({ PatientName: `Z${i}` })));
      }
      component['syncRows']();
      expect(component.pagedRows().length).toBe(10);
      component.currentPage.set(2);
      expect(component.pagedRows().length).toBe(3);
    });
  });

  describe('row selection and the drawer', () => {
    beforeEach(() => loadWith([buildCase(), buildCase({ PatientName: '', EncounterOID: 200 })]));

    it('ignores an index with no row', () => {
      component.selectRow(9);
      expect(component.selectedIndex()).toBeNull();
      expect(sidebar.setRescheduleReviewDetails).not.toHaveBeenCalled();
    });

    it('opens the drawer and the sidebar for a row', () => {
      component.selectRow(0);
      expect(component.selectedIndex()).toBe(0);
      expect(authService.setSideBarState).toHaveBeenCalledWith(true, false);
      expect(sidebar.setRescheduleReviewSidebarStatus).toHaveBeenCalledWith(true);
      expect(sidebar.setRescheduleReviewDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({
          title: 'Doe, John',
          index: 0,
          EncounterNo: 'E100',
          AssignedTo: 'Nurse A',
          ReviewDate: '01/10/2026',
          PreviousReviewDate: '01/01/2026',
          RescheduleDate: '',
          ReschReason: null,
          Comments: '',
          ReviewOID: 10,
          ReviewSubOID: 1,
          EncounterOID: 100,
          Option: 'ADD',
        })
      );
    });

    it('does not reopen the sidebar when it is already open and titles nameless rows', () => {
      authService.getSideBarState.and.returnValue(true);
      component.selectRow(1);
      expect(authService.setSideBarState).not.toHaveBeenCalled();
      expect(sidebar.setRescheduleReviewDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ title: 'Review Details' })
      );
    });

    it('fills every drawer field with defaults for a row without controls', () => {
      component.cases.push(new FormGroup({}));
      component['syncRows']();
      component.selectRow(2);
      expect(sidebar.setRescheduleReviewDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({
          EncounterNo: '',
          ReviewDate: '',
          PreviousReviewDate: '',
          RescheduleDate: '',
          ReschReason: null,
          Comments: '',
          ReviewOID: 0,
          ReviewSubOID: 0,
          EncounterOID: 0,
        })
      );
    });

    it('openRescheduleDrawer ignores a missing row', () => {
      component['openRescheduleDrawer'](9);
      expect(sidebar.setRescheduleReviewDetails).not.toHaveBeenCalled();
    });

    it('closes the drawer when the selected row is clicked again', () => {
      component.selectRow(0);
      component.selectRow(0);
      expect(component.selectedIndex()).toBeNull();
      expect(sidebar.setRescheduleReviewSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('a user closing the drawer drops the selection', () => {
      component.selectRow(0);
      status$.next(false);
      expect(component.selectedIndex()).toBeNull();
    });

    it('an open status keeps the selection', () => {
      component.selectRow(0);
      status$.next(true);
      expect(component.selectedIndex()).toBe(0);
    });

    it('a closed status with nothing selected changes nothing', () => {
      status$.next(false);
      expect(component.selectedIndex()).toBeNull();
    });

    it('leaving the tab keeps the selection and returning reopens the drawer', () => {
      component.selectRow(0);
      sidebar.setRescheduleReviewDetails.calls.reset();
      component.onTabDeactivated();
      expect(component.selectedIndex()).toBe(0);
      component.onTabActivated();
      expect(sidebar.setRescheduleReviewDetails).toHaveBeenCalledWith(jasmine.objectContaining({ index: 0 }));
    });

    it('returning with nothing selected opens nothing', () => {
      component.onTabActivated();
      expect(sidebar.setRescheduleReviewDetails).not.toHaveBeenCalled();
    });

    it('destroying the tab suspends the drawer without dropping the selection', () => {
      component.selectRow(0);
      component.ngOnDestroy();
      expect(component.selectedIndex()).toBe(0);
    });

    it('records drafts only for existing rows and shows them on reopen', () => {
      draft$.next(update({ index: 9 }));
      draft$.next(update({ index: 0, rescheduleDate: '06/06/2026', reschReason: null, comments: 'typed' }));
      expect(component.getDataToStore().drafts.length).toBe(1);
      component.selectRow(0);
      expect(sidebar.setRescheduleReviewDetails).toHaveBeenCalledWith(
        jasmine.objectContaining({ RescheduleDate: '06/06/2026', ReschReason: null, Comments: 'typed' })
      );
    });
  });

  describe('Reschedule from the drawer', () => {
    beforeEach(() => loadWith([buildCase(), buildCase({ EncounterOID: 0 })]));

    it('ignores an update for a missing row', () => {
      save$.next(update({ index: 9 }));
      expect(hcmService.hCMReschReviewSet).not.toHaveBeenCalled();
      expect(hcmService.hCMReschReviewExists).not.toHaveBeenCalled();
    });

    it('commits without a duplicate check when no date is entered', () => {
      save$.next(update({ rescheduleDate: undefined }));
      expect(hcmService.hCMReschReviewExists).not.toHaveBeenCalled();
      expect(hcmService.hCMReschReviewSet).toHaveBeenCalled();
      expect(component.cases.at(0).get('Comments').value).toBe('note');
      expect(toastService.genericToast).not.toHaveBeenCalled();
      expect(component.isDirty).toBeFalse();
    });

    it('commits without a duplicate check when the case has no encounter', () => {
      save$.next(update({ index: 1 }));
      expect(hcmService.hCMReschReviewExists).not.toHaveBeenCalled();
      expect(component.cases.at(1).get('RescheduleDate').value).toBe('02/01/2026');
      expect(toastService.genericToast).toHaveBeenCalledWith('Review Rescheduled', jasmine.any(String), 'success');
    });

    it('commits without a duplicate check when the date is unchanged', () => {
      component.cases.at(0).patchValue({ RescheduleDate: '02/01/2026' });
      save$.next(update());
      expect(hcmService.hCMReschReviewExists).not.toHaveBeenCalled();
      expect(hcmService.hCMReschReviewSet).toHaveBeenCalled();
    });

    it('checks for a duplicate and commits a new date', () => {
      draft$.next(update());
      component.selectRow(0);
      save$.next(update());
      expect(hcmService.hCMReschReviewExists).toHaveBeenCalledWith(100, '02-01-2026');
      expect(component.cases.at(0).get('RescheduleDate').value).toBe('02/01/2026');
      expect(component.cases.at(0).get('ReschReason').value).toEqual({ OID: 7, Name: 'Reason' });
      expect(component.selectedIndex()).toBeNull();
      expect(component.getDataToStore().drafts).toEqual([]);
      const payload = hcmService.hCMReschReviewSet.calls.mostRecent().args[0];
      expect(payload.Option).toBe('ADD');
      expect(payload.Cases[0].ReviewDate).toBe('02/01/2026');
      expect(payload.Cases[0].PreviousReviewDate).toBe('01/01/2026');
    });

    it('refuses a duplicate date', () => {
      hcmService.hCMReschReviewExists.and.returnValue(of(true) as never);
      save$.next(update());
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Duplicate reschedule date', jasmine.any(String));
      expect(hcmService.hCMReschReviewSet).not.toHaveBeenCalled();
      expect(component.cases.at(0).get('RescheduleDate').value).toBe('');
    });

    it('toasts when the duplicate check fails', () => {
      hcmService.hCMReschReviewExists.and.returnValue(throwError(() => ({ message: 'bad' })) as never);
      save$.next(update());
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to validate date', 'bad');
    });

    it('rolls the row back when the save fails', () => {
      hcmService.hCMReschReviewSet.and.returnValue(throwError(() => ({ message: 'nope' })) as never);
      draft$.next(update());
      save$.next(update());
      const row = component.cases.at(0);
      expect(row.get('RescheduleDate').value).toBe('');
      expect(row.get('Comments').value).toBe('');
      expect(row.get('ReschReason').value).toBeNull();
      expect(component.isDirty).toBeFalse();
      expect(component.getDataToStore().drafts.length).toBe(1);
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to save reschedule', 'nope');
    });

    it('commitReschedule and save tolerate a row without controls', () => {
      const empty = new FormGroup({});
      component.cases.push(empty);
      component['commitReschedule'](empty, null, '', '');
      const payload = hcmService.hCMReschReviewSet.calls.mostRecent().args[0];
      expect(payload.Cases[2]).toEqual({
        PatientName: undefined,
        EncounterNumber: undefined,
        AssignedTo: null,
        ReviewDate: '',
        ReschReason: null,
        ReviewOID: undefined,
        ReviewSubOID: undefined,
        EncounterOID: undefined,
        Comments: undefined,
        PreviousReviewDate: '',
      });
    });

    it('toCase keeps the loaded review date when nothing is rescheduled and backfills PreviousReviewDate', () => {
      const group = component['createCaseGroup'](buildCase({ PreviousReviewDate: '' }));
      const result = component['toCase'](group);
      expect(result.ReviewDate).toBe('01/10/2026');
      expect(result.PreviousReviewDate).toBe('01/10/2026');
    });
  });

  describe('selectReviews', () => {
    const details = (OID = 5, encOID = 300) => ({ OID, SelectedEncounter: { OID: encOID } });

    beforeEach(() => loadWith([buildCase({ EncounterOID: 100 })]));

    it('opens the encounter lookup', () => {
      component.selectReviews();
      expect(modalService.show).toHaveBeenCalledWith(PatientlookupComponent, jasmine.any(Object));
      const opts = modalService.show.calls.mostRecent().args[1] as { initialState: { cmFunction: { FunctionCode: string } } };
      expect(opts.initialState.cmFunction.FunctionCode).toBe('URE');
    });

    it('ignores the current value and incomplete selections, then adds the case', () => {
      hcmService.hCMReschReviewAddCase.and.returnValue(of(buildCase({ PatientName: 'Added', EncounterOID: 300 })) as never);
      component.selectReviews();
      patientLookupDetails.next({ OID: 5 });
      patientLookupDetails.next(null);
      expect(hcmService.hCMReschReviewAddCase).not.toHaveBeenCalled();

      patientLookupDetails.next(details());
      expect(hcmService.hCMReschReviewAddCase).toHaveBeenCalledWith(5, 300);
      expect(component.rows().length).toBe(2);
      expect(component.selectedIndex()).toBeNull();

      patientLookupDetails.next(details(6, 301));
      expect(hcmService.hCMReschReviewAddCase).toHaveBeenCalledTimes(1);
    });

    it('refuses an encounter that is already rescheduled', () => {
      component.cases.at(0).patchValue({ RescheduleDate: '02/02/2026' });
      component.selectReviews();
      patientLookupDetails.next(details(5, 100));
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to add review', 'This review has already been rescheduled.');
      expect(hcmService.hCMReschReviewAddCase).not.toHaveBeenCalled();
    });

    it('allows an encounter already in the grid but not rescheduled', () => {
      hcmService.hCMReschReviewAddCase.and.returnValue(of(buildCase()) as never);
      component.selectReviews();
      patientLookupDetails.next(details(5, 100));
      expect(hcmService.hCMReschReviewAddCase).toHaveBeenCalledWith(5, 100);
    });

    it('toasts the server message when the case cannot be added', () => {
      hcmService.hCMReschReviewAddCase.and.returnValue(of({ Message: 'No review' }) as never);
      component.selectReviews();
      patientLookupDetails.next(details());
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to add review', 'No review');
      expect(component.rows().length).toBe(1);
    });

    it('toasts a default message for an empty add result', () => {
      hcmService.hCMReschReviewAddCase.and.returnValue(of(null) as never);
      component.selectReviews();
      patientLookupDetails.next(details());
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to add review', 'The review could not be added.');
    });

    it('toasts when the add request fails', () => {
      hcmService.hCMReschReviewAddCase.and.returnValue(throwError(() => ({ message: 'err' })) as never);
      component.selectReviews();
      patientLookupDetails.next(details());
      expect(toastService.ErrorToast).toHaveBeenCalledWith('Unable to add review', 'err');
    });

    it('stops listening once the lookup is closed', () => {
      component.selectReviews();
      onHidden.emit();
      patientLookupDetails.next(details());
      expect(hcmService.hCMReschReviewAddCase).not.toHaveBeenCalled();
    });
  });
});
