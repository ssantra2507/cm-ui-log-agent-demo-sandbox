/// <reference types="jasmine" />
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { of, Subject, throwError } from 'rxjs';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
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

  /**
   * The component loads the whole set once (`getAllDocumentGroups`) and filters, sorts and pages it in
   * memory, so a "page" of rows is just an array — there is no server envelope to build.
   */
  const rows = (...names: Array<[string, string]>) =>
    names.map(([groupName, functionName]) => ({ groupName, functionName }));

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

    mockReportingService.getAllDocumentGroups.and.returnValue(of(rows(['Alpha Group', 'Risk Entry'])));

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

    it('should load the whole group list once and show the first page of it', () => {
      fixture.detectChanges();
      expect(mockReportingService.getAllDocumentGroups).toHaveBeenCalled();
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

    it('should hold the page size at the fixed design value of 10', () => {
      fixture.detectChanges();
      expect(component.pageSize()).toBe(10);
    });

    it('should expose the page count derived from the total row count', () => {
      const many = Array.from({ length: 25 }, (_, i) => ({ groupName: `G${i}`, functionName: '' }));
      mockReportingService.getAllDocumentGroups.and.returnValue(of(many));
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

    it('should restore the search term and page from session storage', () => {
      withExistingPill({ functionCode: 'RTGD', searchTerm: 'beta', pageNumber: 4 });
      fixture.detectChanges();
      expect(component.searchTerm()).toBe('beta');
      expect(component.currentPage()).toBe(4);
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
  });

  describe('search', () => {
    beforeEach(() => fixture.detectChanges());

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

    it('should reset to page 1 when searching', () => {
      component.currentPage.set(4);
      component.searchTerm.set('alpha');
      component.onSearch();
      expect(component.currentPage()).toBe(1);
    });

    // Enter is handled by sympl-search-box's own `search` output, so the template binding is what
    // is asserted here rather than a component-level keydown handler.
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
    /** Seed the in-memory master list the component filters, sorts and pages from. */
    const seed = (...names: Array<[string, string]>) => {
      mockReportingService.getAllDocumentGroups.and.returnValue(of(rows(...names)));
      fixture.detectChanges();
    };

    // Paging only moves the slice window — every row is already in memory, so no refetch.
    it('should move the slice window without refetching', () => {
      const many = Array.from({ length: 25 }, (_, i) => ({
        groupName: `G${String(i).padStart(2, '0')}`,
        functionName: '',
      }));
      mockReportingService.getAllDocumentGroups.and.returnValue(of(many));
      fixture.detectChanges();
      mockReportingService.getAllDocumentGroups.calls.reset();
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 3 } }) as any);
      expect(component.currentPage()).toBe(3);
      expect(component.groups().map((r) => r.groupName)).toEqual(['G20', 'G21', 'G22', 'G23', 'G24']);
      expect(mockReportingService.getAllDocumentGroups).not.toHaveBeenCalled();
    });

    it('should sort case-insensitively ascending on the first header click', () => {
      seed(['beta', ''], ['Alpha', '']);
      component.onHeaderClick('groupName');
      expect(component.sortField).toBe('groupName');
      expect(component.sortOrder).toBe(1);
      expect(component.groups().map((r) => r.groupName)).toEqual(['Alpha', 'beta']);
    });

    it('should reverse the order when the same header is clicked again', () => {
      seed(['beta', ''], ['Alpha', '']);
      component.onHeaderClick('groupName');
      component.onHeaderClick('groupName');
      expect(component.sortOrder).toBe(-1);
      expect(component.groups().map((r) => r.groupName)).toEqual(['beta', 'Alpha']);
    });

    it('should reset to ascending when a different header is clicked', () => {
      seed(['beta', 'z'], ['Alpha', 'a']);
      component.onHeaderClick('groupName');
      component.onHeaderClick('groupName');
      expect(component.sortOrder).toBe(-1);
      component.onHeaderClick('functionName');
      expect(component.sortField).toBe('functionName');
      expect(component.sortOrder).toBe(1);
      expect(component.groups().map((r) => r.groupName)).toEqual(['Alpha', 'beta']);
    });

    it('should return to page 1 when the sort changes', () => {
      const many = Array.from({ length: 25 }, (_, i) => ({ groupName: `G${i}`, functionName: '' }));
      mockReportingService.getAllDocumentGroups.and.returnValue(of(many));
      fixture.detectChanges();
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 3 } }) as any);
      component.onHeaderClick('groupName');
      expect(component.currentPage()).toBe(1);
    });

    // `applySort` early-returns a copy when no field has been chosen yet.
    it('should leave row order alone while no sort field is set', () => {
      seed(['beta', ''], ['Alpha', '']);
      const before = component.groups();
      const sorted = (component as any).applySort(before);
      expect(sorted.map((r: any) => r.groupName)).toEqual(before.map((r) => r.groupName));
      // A copy, not the same array reference — the signal must see a new value.
      expect(sorted).not.toBe(before);
    });

    it('should treat missing field values as empty and hold equal rows steady', () => {
      seed(['Alpha', 'same'], ['Beta', undefined as unknown as string], ['Gamma', 'same']);
      component.onHeaderClick('functionName');
      // The undefined value sorts first as ''; the two 'same' rows compare equal and keep their order.
      expect(component.groups().map((r) => r.groupName)).toEqual(['Beta', 'Alpha', 'Gamma']);
    });
  });

  describe('in-memory search', () => {
    const seed = (...names: Array<[string, string]>) => {
      mockReportingService.getAllDocumentGroups.and.returnValue(of(rows(...names)));
      fixture.detectChanges();
    };

    it('should filter the list against the master copy without refetching', () => {
      seed(['Alpha Group', ''], ['Beta Group', '']);
      mockReportingService.getAllDocumentGroups.calls.reset();
      component.onSearchChange('alpha');
      expect(component.groups().map((r) => r.groupName)).toEqual(['Alpha Group']);
      expect(mockReportingService.getAllDocumentGroups).not.toHaveBeenCalled();
    });

    it('should restore the full unfiltered list when the search box is cleared', () => {
      seed(['Alpha Group', ''], ['Beta Group', '']);
      component.onSearchChange('alpha');
      component.onSearchCleared();
      expect(component.searchTerm()).toBe('');
      expect(component.groups().length).toBe(2);
    });

    it('should keep the active filter across a reload', () => {
      seed(['Alpha Group', ''], ['Beta Group', '']);
      component.onSearchChange('beta');
      component.loadGroups();
      expect(component.groups().map((r) => r.groupName)).toEqual(['Beta Group']);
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

    it('should close, toast and reload after a save', () => {
      component.onNewDefinition();
      mockReportingService.getAllDocumentGroups.calls.reset();
      component.onSheetSaved();
      expect(component.sheetOpen()).toBeFalse();
      expect(component.sheetData()).toBeNull();
      expect(mockToastService.successToast).toHaveBeenCalled();
      expect(mockReportingService.getAllDocumentGroups).toHaveBeenCalled();
    });
  });

  /**
   * AB#1722252 issue 1 — the footer pill's save badge.
   *
   * The badge renders purely off the open-item's `isDirty` prop, and this screen extends `OpenComponent`,
   * which does none of `ModuleComponent`'s automatic dirty bookkeeping — so the Sheet's `dirtyChanged`
   * output is the only thing that can set it.
   */
  describe('pill dirty badge (AB#1722252 issue 1)', () => {
    beforeEach(() => fixture.detectChanges());

    it('should mark the pill dirty when the sheet reports unsaved changes', () => {
      component.footerItemIndex = 5;
      component.onSheetDirtyChanged(true);
      expect(mockOpenitemsService.setItemIsDirty).toHaveBeenCalledWith(5, true);
    });

    /**
     * The clear path is the one a naive fix breaks: `updateMyFooter` gates every field on truthiness
     * (`opencomponent.ts`:187 `if (parameters.isDirty)`), so `false` would be a silent no-op there. This
     * asserts the flag actually reaches the service as `false`.
     */
    it('should clear the pill dirty flag when the sheet reports no changes', () => {
      component.footerItemIndex = 5;
      component.onSheetDirtyChanged(false);
      expect(mockOpenitemsService.setItemIsDirty).toHaveBeenCalledWith(5, false);
    });

    it('should clear the badge when the sheet is closed', () => {
      component.footerItemIndex = 5;
      component.onNewDefinition();
      component.onSheetDirtyChanged(true);
      mockOpenitemsService.setItemIsDirty.calls.reset();
      component.onSheetClosed();
      expect(mockOpenitemsService.setItemIsDirty).toHaveBeenCalledWith(5, false);
    });

    it('should clear the badge when the sheet is saved', () => {
      component.footerItemIndex = 5;
      component.onNewDefinition();
      mockOpenitemsService.setItemIsDirty.calls.reset();
      component.onSheetSaved();
      expect(mockOpenitemsService.setItemIsDirty).toHaveBeenCalledWith(5, false);
    });

    // Deleting the group an open Sheet is editing force-closes it, so the badge must come off too.
    it('should clear the badge when a delete force-closes the open sheet', () => {
      component.footerItemIndex = 5;
      mockReportingService.getDocumentGroup.and.returnValue(
        of({ GroupName: 'Alpha Group', Items: [] } as any)
      );
      component.onRowClick({ groupName: 'Alpha Group', functionName: '' });
      component.onSheetDirtyChanged(true);
      mockOpenitemsService.setItemIsDirty.calls.reset();
      mockReportingService.deleteDocumentGroup.and.returnValue(of(true));
      const hidden = new Subject<any>();
      showSpy.and.returnValue({ content: { value: 'Delete' }, onHidden: hidden });
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      hidden.next(null);
      expect(component.sheetOpen()).toBeFalse();
      expect(mockOpenitemsService.setItemIsDirty).toHaveBeenCalledWith(5, false);
    });
  });

  /**
   * AB#1722252 issue 2 — the drawer, and the edits in it, must survive a navigate-away-and-back.
   *
   * The template's `@if (sheetOpen())` destroys the Sheet, so nothing survives in memory; the state has to
   * round-trip through the pill's session storage.
   */
  describe('sheet state round-trip (AB#1722252 issue 2)', () => {
    const sheetState = {
      groupName: 'Alpha Group',
      functionTerm: { Name: 'Risk Entry' } as any,
      focusTerm: null,
      functionCode: 'RSKE',
      documents: [{ DocumentName: 'Doc A' } as any],
      submittedInvalid: true,
      documentsError: '',
      isDirty: true,
    };

    it('should persist the open sheet, its mode, its group and its edits', () => {
      fixture.detectChanges();
      component.onNewDefinition();
      component.onSheetStateChanged(sheetState);
      const stored = (component as any).getDataToStore();
      expect(stored.sheetOpen).toBeTrue();
      expect(stored.sheetMode).toBe('create');
      expect(stored.sheetState).toEqual(sheetState);
    });

    it('should persist the group name an edit-mode sheet was open on', () => {
      fixture.detectChanges();
      mockReportingService.getDocumentGroup.and.returnValue(
        of({ GroupName: 'Alpha Group', Items: [] } as any)
      );
      component.onRowClick({ groupName: 'Alpha Group', functionName: 'Risk Entry' });
      component.onSheetStateChanged(sheetState);
      const stored = (component as any).getDataToStore();
      expect(stored.sheetMode).toBe('edit');
      expect(stored.sheetGroupName).toBe('Alpha Group');
    });

    // A closed drawer must persist no state, or a later restore would re-open a Sheet the user dismissed.
    it('should persist no sheet state when the drawer is closed', () => {
      fixture.detectChanges();
      component.onNewDefinition();
      component.onSheetStateChanged(sheetState);
      component.onSheetClosed();
      const stored = (component as any).getDataToStore();
      expect(stored.sheetOpen).toBeFalse();
      expect(stored.sheetState).toBeNull();
    });

    it('should re-open the drawer with the persisted edits on a pill restore', () => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'RTGD',
        searchTerm: '',
        pageNumber: 1,
        sheetOpen: true,
        sheetMode: 'edit',
        sheetGroupName: 'Alpha Group',
        sheetState: sheetState,
      } as any);
      fixture.detectChanges();
      expect(component.sheetOpen()).toBeTrue();
      expect(component.sheetMode()).toBe('edit');
      expect(component.sheetData()?.restoredState).toEqual(sheetState);
      expect(component.sheetData()?.group?.GroupName).toBe('Alpha Group');
    });

    /**
     * Re-fetching on restore would race the restore and overwrite the user's edits with the stored record
     * — the same destructive identity re-seed that made issue 3 lossy.
     */
    it('should NOT re-fetch the group when restoring an edit-mode drawer', () => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'RTGD',
        searchTerm: '',
        pageNumber: 1,
        sheetOpen: true,
        sheetMode: 'edit',
        sheetGroupName: 'Alpha Group',
        sheetState: sheetState,
      } as any);
      fixture.detectChanges();
      expect(mockReportingService.getDocumentGroup).not.toHaveBeenCalled();
    });

    it('should restore a create-mode drawer with no group', () => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'RTGD',
        searchTerm: '',
        pageNumber: 1,
        sheetOpen: true,
        sheetMode: 'create',
        sheetState: { ...sheetState, groupName: 'Brand New' },
      } as any);
      fixture.detectChanges();
      expect(component.sheetMode()).toBe('create');
      expect(component.sheetData()?.group).toBeNull();
    });

    it('should leave the drawer closed when the stored state has no open sheet', () => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'RTGD',
        searchTerm: '',
        pageNumber: 1,
      } as any);
      fixture.detectChanges();
      expect(component.sheetOpen()).toBeFalse();
    });

    // `sheetMode`/`sheetState` can be absent on a state written by an older build of this screen.
    it('should default the mode to create when the stored state omits it', () => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      spyOn(component, 'getStoredData').and.returnValue({
        functionCode: 'RTGD',
        searchTerm: '',
        pageNumber: 1,
        sheetOpen: true,
      } as any);
      fixture.detectChanges();
      expect(component.sheetOpen()).toBeTrue();
      expect(component.sheetMode()).toBe('create');
      expect(component.sheetData()?.restoredState).toBeNull();
    });

    it('should not inherit a previous sheet state when a new definition is opened', () => {
      fixture.detectChanges();
      component.onSheetStateChanged(sheetState);
      component.onNewDefinition();
      const stored = (component as any).getDataToStore();
      expect(stored.sheetState).toBeNull();
    });
  });

  /**
   * AB#1722252 issue 3 — clicking the row the drawer is already open on closes it.
   *
   * Routed through the Sheet's own `onCancel()` so the existing unsaved-changes confirm still fires; a
   * toggle that just dropped `sheetOpen` would be a silent-data-loss path.
   */
  describe('row re-click toggle (AB#1722252 issue 3)', () => {
    /**
     * Stand in for the live child, which is removed from this TestBed's imports.
     *
     * `getStateForStorage` is stubbed alongside `onCancel` because `getDataToStore` consults the live
     * Sheet first, and it runs from `ngOnDestroy` — so a stub without it throws during fixture cleanup.
     */
    const withSheetStub = () => {
      const stub = {
        onCancel: jasmine.createSpy('onCancel'),
        getStateForStorage: jasmine.createSpy('getStateForStorage').and.returnValue(null),
      };
      spyOn(component as any, 'groupSheet').and.returnValue(stub);
      return stub;
    };

    beforeEach(() => {
      fixture.detectChanges();
      mockReportingService.getDocumentGroup.and.returnValue(
        of({ GroupName: 'Alpha Group', FunctionName: 'Risk Entry', Items: [] } as any)
      );
    });

    it('should close through the sheet cancel path on a second click of the same row', () => {
      component.onRowClick({ groupName: 'Alpha Group', functionName: 'Risk Entry' });
      const stub = withSheetStub();
      component.onRowClick({ groupName: 'Alpha Group', functionName: 'Risk Entry' });
      expect(stub.onCancel).toHaveBeenCalled();
    });

    it('should not re-fetch the group on the closing click', () => {
      component.onRowClick({ groupName: 'Alpha Group', functionName: 'Risk Entry' });
      withSheetStub();
      mockReportingService.getDocumentGroup.calls.reset();
      component.onRowClick({ groupName: 'Alpha Group', functionName: 'Risk Entry' });
      expect(mockReportingService.getDocumentGroup).not.toHaveBeenCalled();
    });

    it('should re-open on a click of a DIFFERENT row rather than toggling shut', () => {
      component.onRowClick({ groupName: 'Alpha Group', functionName: 'Risk Entry' });
      const stub = withSheetStub();
      mockReportingService.getDocumentGroup.and.returnValue(
        of({ GroupName: 'Beta Group', Items: [] } as any)
      );
      component.onRowClick({ groupName: 'Beta Group', functionName: '' });
      expect(stub.onCancel).not.toHaveBeenCalled();
      expect(component.sheetOpen()).toBeTrue();
      expect(component.sheetData()?.group?.GroupName).toBe('Beta Group');
    });

    // A create-mode drawer is on no row at all, so a row click opens that row instead of toggling.
    it('should open the row when the drawer is in create mode', () => {
      component.onNewDefinition();
      const stub = withSheetStub();
      component.onRowClick({ groupName: 'Alpha Group', functionName: 'Risk Entry' });
      expect(stub.onCancel).not.toHaveBeenCalled();
      expect(component.sheetMode()).toBe('edit');
    });

    // Defensive: if the view reference is gone the toggle still closes, just without the confirm.
    it('should close directly when no live sheet reference is available', () => {
      component.onRowClick({ groupName: 'Alpha Group', functionName: 'Risk Entry' });
      spyOn(component as any, 'groupSheet').and.returnValue(undefined);
      component.onRowClick({ groupName: 'Alpha Group', functionName: 'Risk Entry' });
      expect(component.sheetOpen()).toBeFalse();
      expect(component.sheetData()).toBeNull();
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

    it('should delete when the confirm returns Delete', () => {
      mockReportingService.deleteDocumentGroup.and.returnValue(of(true));
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ detail: 'delete' }, { groupName: 'Alpha Group', functionName: '' });
      expect(showSpy).toHaveBeenCalled();
      hidden.next(null);
      expect(mockReportingService.deleteDocumentGroup).toHaveBeenCalledWith('Alpha Group');
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Alpha Group deleted.', undefined, 'success');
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

    it('should store the search term and page for pill restore', () => {
      component.searchTerm.set('alpha');
      component.currentPage.set(3);
      const state = (component as any).getDataToStore();
      expect(state).toEqual({
        functionCode: 'RTGD',
        searchTerm: 'alpha',
        pageNumber: 3,
        // Sheet fields are always present; with no drawer open they carry the closed defaults.
        sheetOpen: false,
        sheetMode: 'create',
        sheetGroupName: '',
        sheetState: null,
      });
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
