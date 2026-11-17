/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ReporTrackGroupDefinitionComponent } from './repor-track-group-definition.component';
import { GroupSheetComponent } from './group-sheet/group-sheet.component';

describe('ReporTrackGroupDefinitionComponent', () => {
  let component: ReporTrackGroupDefinitionComponent;
  let fixture: ComponentFixture<ReporTrackGroupDefinitionComponent>;
  let mockOpenitemsService: any;
  let mockRouter: jasmine.SpyObj<Router>;
  /**
   * The component resolves the real BsModalService: CmCoreModule imports ModalModule.forRoot(), and
   * an NgModule imported by a standalone component contributes its providers to that component's own
   * injector — which beats both the TestBed provider and TestBed.inject(BsModalService). So the spy
   * goes on the instance the component actually holds, after createComponent.
   */
  let showSpy: jasmine.Spy;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockReportingService: jasmine.SpyObj<ReportingService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockSidebarService: jasmine.SpyObj<SidebarCommentsService>;

  beforeEach(async () => {
    mockOpenitemsService = {
      pillCloseEvent: new Subject<any>(),
      getItemList: jasmine.createSpy('getItemList').and.returnValue([{ Name: 'Home', Route: '/home' }]),
      registerItem: jasmine.createSpy('registerItem').and.returnValue(1),
      removeItem: jasmine.createSpy('removeItem'),
      getItemIndexByProp: jasmine.createSpy('getItemIndexByProp').and.returnValue(-1),
      selectItem: jasmine.createSpy('selectItem'),
      setItemRoute: jasmine.createSpy('setItemRoute'),
      getTraversalIndex: jasmine.createSpy('getTraversalIndex').and.returnValue(0),
      getPreviousAvailablePill: jasmine.createSpy('getPreviousAvailablePill').and.returnValue(0),
      getItemProp: jasmine.createSpy('getItemProp').and.returnValue('/home'),
      // The only writer of the open-item `isDirty` prop the footer's save badge renders from.
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      accessArray: [],
    };

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockReportingService = jasmine.createSpyObj('ReportingService', [
      'getAllDocumentGroups',
      'getDocumentGroups',
      'getDocumentGroup',
      'deleteDocumentGroup',
      'primeGroupLookups',
    ]);
    mockReportingService.primeGroupLookups.and.returnValue(of(undefined));
    mockToastService = jasmine.createSpyObj('ToastNotificationService', [
      'successToast',
      'ErrorToast',
      'genericToast',
    ]);
    mockPatientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'clearNonPatient']);
    const scheduleCloseRequest$ = new Subject<void>();
    mockSidebarService = jasmine.createSpyObj('SidebarCommentsService', ['setScheduleSidebarStatus']);
    (mockSidebarService as any).scheduleCloseRequest$ = scheduleCloseRequest$;

    mockReportingService.getAllDocumentGroups.and.returnValue(
      of([{ groupName: 'Alpha Group', functionName: 'Risk Entry' }])
    );
    // Not used by this component — stubbed only so the "never called" assertions have a spy to check.
    mockReportingService.getDocumentGroups.and.returnValue(
      of([{ groupName: 'Alpha Group', functionName: 'Risk Entry' }] as any)
    );

    await TestBed.configureTestingModule({
      imports: [ReporTrackGroupDefinitionComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: OpenitemsService, useValue: mockOpenitemsService },
        { provide: Router, useValue: mockRouter },
        { provide: HelpService, useValue: mockHelpService },
        { provide: ReportingService, useValue: mockReportingService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: SidebarCommentsService, useValue: mockSidebarService },
        { provide: ActivatedRoute, useValue: { snapshot: { params: { FunctionCode: 'RTGD' } } } },
      ],
    })
      .overrideComponent(ReporTrackGroupDefinitionComponent, {
        remove: { imports: [GroupSheetComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ReporTrackGroupDefinitionComponent);
    component = fixture.componentInstance;
    showSpy = spyOn((component as unknown as { modalService: BsModalService }).modalService, 'show');
    // OpenComponent touches sessionStorage on destroy.
    (component as any).sessionStorage = {
      setItem: () => {},
      removeItem: () => {},
      getItemAsValue: () => null,
      getItemAsString: () => null,
    };
  });

  it('should create the component', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should set functionCode from the route snapshot', () => {
      fixture.detectChanges();
      expect(component.functionCode()).toBe('RTGD');
    });

    it('should call getAllDocumentGroups (not getDocumentGroups) on load', () => {
      fixture.detectChanges();
      expect(mockReportingService.getAllDocumentGroups).toHaveBeenCalled();
      expect(mockReportingService.getDocumentGroups).not.toHaveBeenCalled();
    });

    it('should populate groups and totalCount from the full in-memory list', () => {
      fixture.detectChanges();
      expect(component.groups().length).toBe(1);
      expect(component.totalCount()).toBe(1);
    });

    // Legacy FormDataLoad primes three session lookup sets before the list is usable, and the list call
    // is chained after them rather than fired in parallel.
    it('should prime the group lookups before loading the list', () => {
      fixture.detectChanges();
      expect(mockReportingService.primeGroupLookups).toHaveBeenCalled();
      expect(mockReportingService.getAllDocumentGroups).toHaveBeenCalled();
    });

    it('should surface a load failure as an error toast and empty the list', () => {
      mockReportingService.getAllDocumentGroups.and.returnValue(throwError(() => new Error('boom')));
      fixture.detectChanges();
      expect(component.groups()).toEqual([]);
      expect(component.totalCount()).toBe(0);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to load report groups');
    });

    it('should fall back to RTGD when the route carries no FunctionCode', () => {
      (component as any).route = { snapshot: { params: {} } };
      fixture.detectChanges();
      expect(component.functionCode()).toBe('RTGD');
    });

    it('should always keep pageSize at 10 regardless of the server response size', () => {
      mockReportingService.getAllDocumentGroups.and.returnValue(
        of([{ groupName: 'Alpha', functionName: '' }])
      );
      fixture.detectChanges();
      expect(component.pageSize()).toBe(10);
    });

    it('should derive pageCount from the total in-memory row count', () => {
      const rows = Array.from({ length: 25 }, (_, i) => ({ groupName: `Group ${i + 1}`, functionName: '' }));
      mockReportingService.getAllDocumentGroups.and.returnValue(of(rows));
      fixture.detectChanges();
      expect(component.totalCount()).toBe(25);
      expect(component.pageCount()).toBe(3);
      // Only the first page's slice is handed to p-table.
      expect(component.groups().length).toBe(10);
    });

    // A report group is a system-level definition, so a previous pill's patient banner must be dropped.
    it('should clear both the patient and non-patient header context', () => {
      fixture.detectChanges();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
      expect(mockPatientService.clearNonPatient).toHaveBeenCalled();
    });
  });

  describe('pill restore', () => {
    /** An existing pill is what makes getOrInitializePill report `foundPill`. */
    const withExistingPill = (stored: any) => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      spyOn(component, 'getStoredData').and.returnValue(stored);
    };

    it('should restore the search term and page from session storage without re-fetching from the server', () => {
      withExistingPill({ functionCode: 'RTGD', searchTerm: 'beta', pageNumber: 4 });
      fixture.detectChanges();
      expect(component.searchTerm()).toBe('beta');
      expect(component.currentPage()).toBe(4);
      // Page/search restoration is done in-memory — no extra server call beyond the single loadGroups().
      expect(mockReportingService.getDocumentGroups).not.toHaveBeenCalled();
    });

    it('should default the restored term and page when the stored values are empty', () => {
      withExistingPill({ functionCode: 'RTGD', searchTerm: null, pageNumber: 0 } as any);
      fixture.detectChanges();
      expect(component.searchTerm()).toBe('');
      expect(component.currentPage()).toBe(1);
    });

    it('should leave the defaults alone when the pill exists but has no stored data', () => {
      withExistingPill(null);
      fixture.detectChanges();
      expect(component.searchTerm()).toBe('');
      expect(component.currentPage()).toBe(1);
    });

    it('should purge itself and navigate away when its own pill is closed', () => {
      fixture.detectChanges();
      component.footerItemIndex = 7;
      mockOpenitemsService.pillCloseEvent.next({ id: 7 });
      expect(mockOpenitemsService.removeItem).toHaveBeenCalledWith(7);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should ignore a close event for a different pill', () => {
      fixture.detectChanges();
      component.footerItemIndex = 7;
      mockRouter.navigate.calls.reset();
      mockOpenitemsService.pillCloseEvent.next({ id: 99 });
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should ignore a null close event', () => {
      fixture.detectChanges();
      mockRouter.navigate.calls.reset();
      mockOpenitemsService.pillCloseEvent.next(null);
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    // AB#... — the pill's own X used to close unconditionally, bypassing the Sheet's unsaved-changes
    // confirm that every other Sheet-discarding transition (openRow, openNewDefinition) already goes
    // through via `requestDiscard`. `GroupSheetComponent` is removed from this component's imports for
    // this spec (see `overrideComponent` above), so the viewChild signal is stubbed directly here rather
    // than rendering a real Sheet.
    it("should gate the pill's own close behind the open Sheet's requestDiscard when a Sheet is open", () => {
      fixture.detectChanges();
      component.footerItemIndex = 7;
      const requestDiscard = jasmine.createSpy('requestDiscard'); // does not call proceed — dirty, modal shown
      (component as any).groupSheet = () => ({ requestDiscard });
      mockOpenitemsService.pillCloseEvent.next({ id: 7 });
      expect(requestDiscard).toHaveBeenCalled();
      expect(mockOpenitemsService.removeItem).not.toHaveBeenCalled();
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should close the pill once the open Sheet reports nothing to discard', () => {
      fixture.detectChanges();
      component.footerItemIndex = 7;
      (component as any).groupSheet = () => ({
        requestDiscard: (proceed: () => void) => proceed(),
      });
      mockOpenitemsService.pillCloseEvent.next({ id: 7 });
      expect(mockOpenitemsService.removeItem).toHaveBeenCalledWith(7);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    // AB#1724181 — sort state restore
    it('should restore sortField and sortOrder from session storage', () => {
      withExistingPill({ functionCode: 'RTGD', searchTerm: '', pageNumber: 1, sortField: 'groupName', sortOrder: -1 });
      fixture.detectChanges();
      expect(component.sortField()).toBe('groupName');
      expect(component.sortOrder()).toBe(-1);
    });

    it('should apply the restored sort to the API response on load', () => {
      const rows = [
        { groupName: 'Zebra', functionName: '' },
        { groupName: 'Alpha', functionName: '' },
      ];
      mockReportingService.getAllDocumentGroups.and.returnValue(of(rows));
      withExistingPill({ functionCode: 'RTGD', searchTerm: '', pageNumber: 1, sortField: 'groupName', sortOrder: 1 });
      fixture.detectChanges();
      expect(component.groups().map((r) => r.groupName)).toEqual(['Alpha', 'Zebra']);
    });

    it('should default sortField to empty string and sortOrder to 1 when absent from stored data', () => {
      withExistingPill({ functionCode: 'RTGD', searchTerm: '', pageNumber: 1 });
      fixture.detectChanges();
      expect(component.sortField()).toBe('');
      expect(component.sortOrder()).toBe(1);
    });
  });

  describe('search', () => {
    const threeRows = [
      { groupName: 'Alpha Group', functionName: 'Risk Entry' },
      { groupName: 'Beta Group', functionName: '' },
      { groupName: 'Gamma', functionName: '' },
    ];

    beforeEach(() => {
      mockReportingService.getAllDocumentGroups.and.returnValue(of(threeRows));
      fixture.detectChanges();
    });

    // onSearchChange event-normalisation -------------------------------------------------

    it('should read the value from a CustomEvent detail', () => {
      component.onSearchChange(new CustomEvent('symplvalue', { detail: 'alpha' }));
      expect(component.searchTerm()).toBe('alpha');
    });

    it('should read a plain string', () => {
      component.onSearchChange('beta');
      expect(component.searchTerm()).toBe('beta');
    });

    it('should read the value from a native input event target', () => {
      const input = document.createElement('input');
      input.value = 'gamma';
      component.onSearchChange({ target: input } as unknown as Event);
      expect(component.searchTerm()).toBe('gamma');
    });

    it('should fall back to an empty term when the event carries neither detail nor target', () => {
      component.searchTerm.set('stale');
      component.onSearchChange({} as Event);
      expect(component.searchTerm()).toBe('');
    });

    it('should coerce a null CustomEvent detail to an empty term', () => {
      component.onSearchChange(new CustomEvent('symplvalue', { detail: null }));
      expect(component.searchTerm()).toBe('');
    });

    // onSearch — in-memory filtering, no API call ----------------------------------------

    it('should filter rows in-memory and reset to page 1 — no API call', () => {
      mockReportingService.getAllDocumentGroups.calls.reset();
      component.currentPage.set(3);
      component.searchTerm.set('alpha');
      component.onSearch();
      expect(component.currentPage()).toBe(1);
      expect(component.groups().length).toBe(1);
      expect(component.groups()[0].groupName).toBe('Alpha Group');
      expect(mockReportingService.getAllDocumentGroups).not.toHaveBeenCalled();
      expect(mockReportingService.getDocumentGroups).not.toHaveBeenCalled();
    });

    it('should restore all rows when the search term is cleared via onSearch', () => {
      component.searchTerm.set('alpha');
      component.onSearch();
      component.searchTerm.set('');
      component.onSearch();
      expect(component.groups().length).toBe(3);
      expect(component.totalCount()).toBe(3);
    });

    it('should filter case-insensitively', () => {
      component.searchTerm.set('ALPHA');
      component.onSearch();
      expect(component.groups().length).toBe(1);
      expect(component.groups()[0].groupName).toBe('Alpha Group');
    });

    // onSearchChange calls onSearch on every keystroke (live-as-you-type) ---------------

    it('should filter immediately when onSearchChange receives each new character', () => {
      component.onSearchChange('alpha');
      expect(component.groups().length).toBe(1);
      expect(component.groups()[0].groupName).toBe('Alpha Group');
    });

    it('should restore all rows when onSearchChange receives an empty string', () => {
      component.onSearchChange('alpha');
      component.onSearchChange('');
      expect(component.groups().length).toBe(3);
    });

    // onSearchCleared --------------------------------------------------------------------

    it('should restore all rows from rawGroups on clear, reset page, make no API call', () => {
      mockReportingService.getAllDocumentGroups.calls.reset();
      component.searchTerm.set('alpha');
      component.onSearch();
      component.currentPage.set(2);
      component.onSearchCleared();
      expect(component.searchTerm()).toBe('');
      expect(component.currentPage()).toBe(1);
      expect(component.groups().length).toBe(3);
      expect(component.totalCount()).toBe(3);
      expect(mockReportingService.getAllDocumentGroups).not.toHaveBeenCalled();
    });

    // template bindings ------------------------------------------------------------------

    it('should search when the search box emits `search`', () => {
      const spy = spyOn(component, 'onSearch');
      const box = fixture.nativeElement.querySelector('sympl-search-box');
      box.dispatchEvent(new CustomEvent('search', { detail: { key: 'alpha' } }));
      expect(spy).toHaveBeenCalled();
    });

    it('should search when the magnifier button is clicked', () => {
      const spy = spyOn(component, 'onSearch');
      fixture.nativeElement.querySelector('button.search-trigger').click();
      expect(spy).toHaveBeenCalled();
    });

    it('should label the search box instead of using a placeholder', () => {
      const box = fixture.nativeElement.querySelector('sympl-search-box');
      expect(box.getAttribute('label')).toBe('Search by name');
      expect(box.getAttribute('placeholder')).toBeNull();
    });
  });

  describe('paging and sorting', () => {
    const twelveRows = Array.from({ length: 12 }, (_, i) => ({
      groupName: `Group ${String(i + 1).padStart(2, '0')}`,
      functionName: '',
    }));

    beforeEach(() => {
      mockReportingService.getAllDocumentGroups.and.returnValue(of(twelveRows));
      fixture.detectChanges();
    });

    // onPageChange — slice, no API call --------------------------------------------------

    it('should update currentPage and slice groups without calling the server', () => {
      mockReportingService.getAllDocumentGroups.calls.reset();
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } }) as any);
      expect(component.currentPage()).toBe(2);
      expect(component.groups().length).toBe(2); // 12 rows, page 2 → rows 11-12
      expect(mockReportingService.getAllDocumentGroups).not.toHaveBeenCalled();
      expect(mockReportingService.getDocumentGroups).not.toHaveBeenCalled();
    });

    it('should show first-page slice on page 1', () => {
      expect(component.groups().length).toBe(10);
      expect(component.groups()[0].groupName).toBe('Group 01');
    });

    it('should show the correct remainder slice on the last page', () => {
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } }) as any);
      expect(component.groups().length).toBe(2);
      expect(component.groups()[0].groupName).toBe('Group 11');
    });

    it('should keep totalCount equal to the full in-memory list length', () => {
      expect(component.totalCount()).toBe(12);
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 2 } }) as any);
      expect(component.totalCount()).toBe(12); // slice changes; total stays the same
    });

    // onHeaderClick — sort decoupled from p-table ----------------------------------------

    it('should sort the full list ascending on first click and reset to page 1', () => {
      // seed unsorted: put a Z-row first via a different backing list
      const unordered = [
        { groupName: 'Zebra', functionName: '' },
        { groupName: 'Alpha', functionName: '' },
        { groupName: 'Mango', functionName: '' },
      ];
      mockReportingService.getAllDocumentGroups.and.returnValue(of(unordered));
      component.loadGroups();
      component.currentPage.set(2);

      component.onHeaderClick('groupName');

      expect(component.sortField()).toBe('groupName');
      expect(component.sortOrder()).toBe(1);
      expect(component.currentPage()).toBe(1);
      expect(component.groups().map((r) => r.groupName)).toEqual(['Alpha', 'Mango', 'Zebra']);
    });

    it('should toggle to descending on a second click on the same column', () => {
      const rows = [
        { groupName: 'Zebra', functionName: '' },
        { groupName: 'Alpha', functionName: '' },
      ];
      mockReportingService.getAllDocumentGroups.and.returnValue(of(rows));
      component.loadGroups();

      component.onHeaderClick('groupName');
      component.onHeaderClick('groupName');

      expect(component.sortOrder()).toBe(-1);
      expect(component.groups().map((r) => r.groupName)).toEqual(['Zebra', 'Alpha']);
    });

    it('should reset to ascending when a different column is clicked', () => {
      component.sortField.set('groupName');
      component.sortOrder.set(-1);
      component.onHeaderClick('functionName');
      expect(component.sortField()).toBe('functionName');
      expect(component.sortOrder()).toBe(1);
    });

    it('should sort case-insensitively', () => {
      const rows = [
        { groupName: 'beta', functionName: '' },
        { groupName: 'Alpha', functionName: '' },
      ];
      mockReportingService.getAllDocumentGroups.and.returnValue(of(rows));
      component.loadGroups();
      component.onHeaderClick('groupName');
      expect(component.groups().map((r) => r.groupName)).toEqual(['Alpha', 'beta']);
    });

    it('should sort the full list before slicing — not just the current page', () => {
      // 12-row list already set in beforeEach; sort descending so Group 12 becomes row 1
      component.onHeaderClick('groupName');  // asc
      component.onHeaderClick('groupName');  // desc → Group 12, 11, 10 … on page 1
      expect(component.groups()[0].groupName).toBe('Group 12');
      expect(component.groups().length).toBe(10);
      expect(component.totalCount()).toBe(12);
    });

    it('should make no API call when sorting', () => {
      mockReportingService.getAllDocumentGroups.calls.reset();
      component.onHeaderClick('groupName');
      expect(mockReportingService.getAllDocumentGroups).not.toHaveBeenCalled();
    });

    it('should treat missing field values as empty strings while sorting', () => {
      const rows = [
        { groupName: 'Alpha', functionName: 'same' },
        { groupName: 'Beta', functionName: undefined as unknown as string },
        { groupName: 'Gamma', functionName: 'same' },
      ];
      mockReportingService.getAllDocumentGroups.and.returnValue(of(rows));
      component.loadGroups();
      component.onHeaderClick('functionName');
      // undefined coerces to '' and sorts before 'same'; equal rows keep relative order
      expect(component.groups().map((r) => r.groupName)).toEqual(['Beta', 'Alpha', 'Gamma']);
    });

    // AB#1724181 — getDataToStore() round-trip ------------------------------------------

    it('should include the active sortField and sortOrder in getDataToStore()', () => {
      component.onHeaderClick('groupName');
      component.onHeaderClick('groupName'); // toggle to descending
      const state = (component as any).getDataToStore();
      expect(state.sortField).toBe('groupName');
      expect(state.sortOrder).toBe(-1);
    });

    // search + sort interaction ----------------------------------------------------------

    it('should apply sort to filtered results after search', () => {
      const rows = [
        { groupName: 'Beta Group', functionName: '' },
        { groupName: 'Alpha Group', functionName: '' },
        { groupName: 'Unrelated', functionName: '' },
      ];
      mockReportingService.getAllDocumentGroups.and.returnValue(of(rows));
      component.loadGroups();

      component.onHeaderClick('groupName');
      component.searchTerm.set('group');
      component.onSearch();

      expect(component.groups().map((r) => r.groupName)).toEqual(['Alpha Group', 'Beta Group']);
      expect(component.totalCount()).toBe(2);
    });

    it('should preserve active sort when loadGroups reloads after a save/delete', () => {
      component.sortField.set('groupName');
      component.sortOrder.set(-1);

      const fresh = [
        { groupName: 'Zebra', functionName: '' },
        { groupName: 'Alpha', functionName: '' },
      ];
      mockReportingService.getAllDocumentGroups.and.returnValue(of(fresh));
      component.loadGroups();

      expect(component.groups()[0].groupName).toBe('Zebra'); // descending preserved
    });
  });

  describe('sheet', () => {
    beforeEach(() => fixture.detectChanges());

    it('should open in create mode with no group', () => {
      component.onNewDefinition();
      expect(component.sheetOpen()).toBeTrue();
      expect(component.sheetMode()).toBe('create');
      expect(component.sheetData()).toEqual({ mode: 'create', group: null });
    });

    it('should open in edit mode with the loaded group', () => {
      const group = { GroupName: 'Alpha Group', FunctionName: 'Risk Entry', Items: [] };
      mockReportingService.getDocumentGroup.and.returnValue(of(group));
      component.onRowClick({ groupName: 'Alpha Group', functionName: 'Risk Entry' });
      expect(mockReportingService.getDocumentGroup).toHaveBeenCalledWith('Alpha Group');
      expect(component.sheetMode()).toBe('edit');
      expect(component.sheetData()).toEqual({ mode: 'edit', group });
      expect(component.sheetOpen()).toBeTrue();
    });

    it('should toast but leave the optimistically-opened sheet open when the fetch fails', () => {
      // onRowClick opens the sheet with a seed group before the fetch resolves (see its own doc
      // comment) so the click gets instant feedback — the error handler only toasts, it does not close.
      mockReportingService.getDocumentGroup.and.returnValue(throwError(() => new Error('boom')));
      component.onRowClick({ groupName: 'Alpha Group', functionName: '' });
      expect(component.sheetOpen()).toBeTrue();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to open Alpha Group');
    });

    it('should synthesize an empty group when the server returns nothing', () => {
      mockReportingService.getDocumentGroup.and.returnValue(of(null as any));
      component.onRowClick({ groupName: 'Alpha Group', functionName: '' });
      expect(component.sheetData()).toEqual({
        mode: 'edit',
        group: { GroupName: 'Alpha Group', Items: [] },
      });
      expect(component.sheetOpen()).toBeTrue();
    });

    it('should clear the sheet data when closed without saving', () => {
      component.onNewDefinition();
      mockReportingService.getAllDocumentGroups.calls.reset();
      component.onSheetClosed();
      expect(component.sheetOpen()).toBeFalse();
      expect(component.sheetData()).toBeNull();
      expect(mockToastService.successToast).not.toHaveBeenCalled();
      expect(mockReportingService.getAllDocumentGroups).not.toHaveBeenCalled();
    });

    it('should close, toast, and reload the full in-memory list after a save', () => {
      component.onNewDefinition();
      mockReportingService.getAllDocumentGroups.calls.reset();
      component.onSheetSaved();
      expect(component.sheetOpen()).toBeFalse();
      expect(component.sheetData()).toBeNull();
      expect(mockToastService.successToast).toHaveBeenCalled();
      expect(mockReportingService.getAllDocumentGroups).toHaveBeenCalled();
    });

    // AB#1721820-B — sidebar mutual exclusion
    it('should call setScheduleSidebarStatus(true) when opening via New Definition', () => {
      mockSidebarService.setScheduleSidebarStatus.calls.reset();
      component.onNewDefinition();
      expect(mockSidebarService.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should call setScheduleSidebarStatus(true) when opening via row click', () => {
      mockReportingService.getDocumentGroup.and.returnValue(of({ GroupName: 'Alpha Group', Items: [] } as any));
      mockSidebarService.setScheduleSidebarStatus.calls.reset();
      component.onRowClick({ groupName: 'Alpha Group', functionName: '' });
      expect(mockSidebarService.setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    it('should call setScheduleSidebarStatus(false) when the sheet is closed', () => {
      component.onNewDefinition();
      mockSidebarService.setScheduleSidebarStatus.calls.reset();
      component.onSheetClosed();
      expect(mockSidebarService.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should call setScheduleSidebarStatus(false) on save (which routes through onSheetClosed)', () => {
      component.onNewDefinition();
      mockSidebarService.setScheduleSidebarStatus.calls.reset();
      component.onSheetSaved();
      expect(mockSidebarService.setScheduleSidebarStatus).toHaveBeenCalledWith(false);
    });

    it('should close the sheet when scheduleCloseRequest$ emits while the sheet is open', () => {
      component.onNewDefinition();
      expect(component.sheetOpen()).toBeTrue();
      (mockSidebarService as any).scheduleCloseRequest$.next();
      expect(component.sheetOpen()).toBeFalse();
    });

    it('should not throw when scheduleCloseRequest$ emits while the sheet is closed', () => {
      expect(component.sheetOpen()).toBeFalse();
      expect(() => (mockSidebarService as any).scheduleCloseRequest$.next()).not.toThrow();
    });
  });

  describe('delete', () => {
    beforeEach(() => fixture.detectChanges());

    /** Build a modal ref whose confirm resolves to `value`. */
    const modalRefWith = (value: string | undefined) => {
      const hidden = new Subject<any>();
      const ref: any = { content: value === undefined ? {} : { value }, onHidden: hidden };
      showSpy.and.returnValue(ref);
      return hidden;
    };

    it('should delete when the confirm returns Delete and reload via getAllDocumentGroups', () => {
      mockReportingService.deleteDocumentGroup.and.returnValue(of(true));
      mockReportingService.getAllDocumentGroups.calls.reset();
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      expect(showSpy).toHaveBeenCalled();
      hidden.next(null);
      expect(mockReportingService.deleteDocumentGroup).toHaveBeenCalledWith('Alpha Group');
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Deleted successfully', 'Alpha Group deleted.', 'success');
      expect(mockReportingService.getAllDocumentGroups).toHaveBeenCalled();
    });

    // CF-008 — the cancel branch must not run the success path.
    it('should NOT delete when the confirm is cancelled', () => {
      const hidden = modalRefWith('Cancel');
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      hidden.next(null);
      expect(mockReportingService.deleteDocumentGroup).not.toHaveBeenCalled();
    });

    it('should NOT delete when the modal is dismissed without a value', () => {
      const hidden = modalRefWith(undefined);
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      hidden.next(null);
      expect(mockReportingService.deleteDocumentGroup).not.toHaveBeenCalled();
    });

    it('should ignore menu keys other than delete', () => {
      component.onRowMenu({ detail: 'something-else' }, { groupName: 'Alpha Group', functionName: '' });
      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should ignore a menu event with no detail', () => {
      component.onRowMenu({}, { groupName: 'Alpha Group', functionName: '' });
      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should ignore a null menu event', () => {
      component.onRowMenu(null as any, { groupName: 'Alpha Group', functionName: '' });
      expect(showSpy).not.toHaveBeenCalled();
    });

    it('should not step back a page when deleting the last row of page 1', () => {
      component.currentPage.set(1);
      component.groups.set([{ groupName: 'Alpha Group', functionName: '' }]);
      mockReportingService.deleteDocumentGroup.and.returnValue(of(true));
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      hidden.next(null);
      expect(component.currentPage()).toBe(1);
    });

    it('should stay on the page when rows remain after the delete', () => {
      component.currentPage.set(3);
      component.groups.set([
        { groupName: 'Alpha Group', functionName: '' },
        { groupName: 'Beta Group', functionName: '' },
      ]);
      mockReportingService.deleteDocumentGroup.and.returnValue(of(true));
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      hidden.next(null);
      expect(component.currentPage()).toBe(3);
    });

    it('should not toast success when the server refuses the delete', () => {
      mockReportingService.deleteDocumentGroup.and.returnValue(of(false));
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      hidden.next(null);
      expect(mockToastService.genericToast).not.toHaveBeenCalled();
    });

    it('should toast an error when the delete call fails', () => {
      mockReportingService.deleteDocumentGroup.and.returnValue(throwError(() => new Error('boom')));
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      hidden.next(null);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to delete Alpha Group');
    });

    it('should not delete when the modal ref exposes no content', () => {
      const hidden = new Subject<any>();
      showSpy.and.returnValue({ content: null, onHidden: hidden });
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      hidden.next(null);
      expect(mockReportingService.deleteDocumentGroup).not.toHaveBeenCalled();
    });

    // A modal ref without onHidden must not throw — the optional chain is the guard.
    it('should tolerate a modal ref with no onHidden stream', () => {
      showSpy.and.returnValue({ content: { value: 'Delete' } });
      expect(() =>
        component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' })
      ).not.toThrow();
      expect(mockReportingService.deleteDocumentGroup).not.toHaveBeenCalled();
    });

    it('should carry the legacy confirm text into the modal', () => {
      modalRefWith('Cancel');
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      const options = showSpy.calls.mostRecent().args[1] as any;
      expect(options.initialState.title).toBe('Delete Report Group');
      expect(options.initialState.message).toContain('Document group Alpha Group will be permanently deleted.');
      expect(options.initialState.responseButtons.map((b: any) => b.value)).toEqual(['Cancel', 'Delete']);
    });

    it('should step back a page when the last row of a later page is removed', () => {
      component.currentPage.set(2);
      component.groups.set([{ groupName: 'Alpha Group', functionName: '' }]);
      mockReportingService.deleteDocumentGroup.and.returnValue(of(true));
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      hidden.next(null);
      expect(component.currentPage()).toBe(1);
    });

    it('should toast an error when the server refuses the delete', () => {
      mockReportingService.deleteDocumentGroup.and.returnValue(of(false));
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      hidden.next(null);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to delete Alpha Group');
    });
  });

  describe('help and teardown', () => {
    beforeEach(() => fixture.detectChanges());

    it('should load the help document', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('ReporTrackGroupDefn_RTGD');
    });

    it('should store the search term, page, and sort state for pill restore', () => {
      component.searchTerm.set('alpha');
      component.currentPage.set(3);
      component.sortField.set('functionName');
      component.sortOrder.set(-1);
      const state = (component as any).getDataToStore();
      expect(state).toEqual({
        functionCode: 'RTGD',
        searchTerm: 'alpha',
        pageNumber: 3,
        sortField: 'functionName',
        sortOrder: -1,
        cachedGroups: [],
        // Sheet fields are always present; with no drawer open they carry the closed defaults.
        sheetOpen: false,
        sheetMode: 'create',
        sheetGroupName: '',
        sheetState: null,
      });
    });

    it('should include default sortField/sortOrder in getDataToStore() when no sort has been applied', () => {
      const state = (component as any).getDataToStore();
      expect(state.sortField).toBe('');
      expect(state.sortOrder).toBe(1);
    });

    it('should return a portalled menu to its host on destroy', () => {
      const host = document.createElement('sympl-quick-menu');
      const menu = document.createElement('sympl-contextual-menu');
      host.appendChild(menu);
      document.body.appendChild(host);
      component.portalMenu({ target: menu } as unknown as Event);
      expect(menu.parentElement).toBe(document.body);
      component.ngOnDestroy();
      expect(menu.parentElement).toBe(host);
      host.remove();
    });

    it('should persist the pill state on destroy', () => {
      const setItem = jasmine.createSpy('setItem');
      (component as any).sessionStorage = {
        setItem,
        removeItem: () => {},
        getItemAsValue: () => null,
        getItemAsString: () => null,
      };
      component.footerItemIndex = 3;
      component.searchTerm.set('alpha');
      component.currentPage.set(2);
      component.ngOnDestroy();
      expect(setItem).toHaveBeenCalledWith(
        'OpenItems|3',
        jasmine.objectContaining({ functionCode: 'RTGD', searchTerm: 'alpha', pageNumber: 2 })
      );
    });

    it('should destroy cleanly when no menu was portalled', () => {
      expect(() => component.ngOnDestroy()).not.toThrow();
    });
  });

  describe('quick-menu portalling', () => {
    let host: HTMLElement;
    let menu: HTMLElement;

    /** A `sympl-quick-menu` holding its `sympl-contextual-menu`, attached so `closest(...)` works. */
    const makeMenu = () => {
      const h = document.createElement('sympl-quick-menu');
      const m = document.createElement('sympl-contextual-menu');
      h.appendChild(m);
      document.body.appendChild(h);
      return { h, m };
    };

    beforeEach(() => {
      fixture.detectChanges();
      const made = makeMenu();
      host = made.h;
      menu = made.m;
    });

    afterEach(() => {
      host.remove();
      menu.remove();
    });

    it('should move the menu to document.body when opened', () => {
      component.portalMenu({ target: menu } as unknown as Event);
      expect(menu.parentElement).toBe(document.body);
    });

    it('should return a still-open menu to its host before portalling a second row', () => {
      const second = makeMenu();
      component.portalMenu({ target: menu } as unknown as Event);
      component.portalMenu({ target: second.m } as unknown as Event);
      // Row one is put back rather than left detached on body.
      expect(menu.parentElement).toBe(host);
      expect(second.m.parentElement).toBe(document.body);
      component.unportalMenu({ target: second.h } as unknown as Event);
      second.h.remove();
      second.m.remove();
    });

    it('should ignore an event whose target has no quick-menu ancestor', () => {
      const orphan = document.createElement('div');
      document.body.appendChild(orphan);
      component.portalMenu({ target: orphan } as unknown as Event);
      expect((component as any).activePortal).toBeNull();
      orphan.remove();
    });

    it('should ignore an event with no target at all', () => {
      component.portalMenu({} as Event);
      expect((component as any).activePortal).toBeNull();
    });

    it('should ignore a quick-menu that holds no contextual menu', () => {
      const empty = document.createElement('sympl-quick-menu');
      document.body.appendChild(empty);
      component.portalMenu({ target: empty } as unknown as Event);
      expect((component as any).activePortal).toBeNull();
      empty.remove();
    });

    it('should return the menu to the host resolved from the close event', () => {
      component.portalMenu({ target: menu } as unknown as Event);
      component.unportalMenu({ target: host } as unknown as Event);
      expect(menu.parentElement).toBe(host);
      expect((component as any).activePortal).toBeNull();
    });

    /**
     * Once on document.body the menu is no longer a descendant of its quick-menu, so `closest(...)`
     * returns null and the recorded host is the only way back.
     */
    it('should fall back to the recorded host when the close event resolves nothing', () => {
      component.portalMenu({ target: menu } as unknown as Event);
      component.unportalMenu({ target: menu } as unknown as Event);
      expect(menu.parentElement).toBe(host);
      expect((component as any).activePortal).toBeNull();
    });

    it('should fall back to the recorded host when the close event has no target', () => {
      component.portalMenu({ target: menu } as unknown as Event);
      component.unportalMenu({} as Event);
      expect(menu.parentElement).toBe(host);
    });

    it('should fall back to the recorded host on a null close event', () => {
      component.portalMenu({ target: menu } as unknown as Event);
      component.unportalMenu(null as any);
      expect(menu.parentElement).toBe(host);
    });

    it('should do nothing when closing with no menu portalled', () => {
      expect(() => component.unportalMenu({ target: host } as unknown as Event)).not.toThrow();
      expect((component as any).activePortal).toBeNull();
    });
  });
});
