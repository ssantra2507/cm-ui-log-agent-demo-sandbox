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
import { UserReportDefinitionComponent } from './user-report-definition.component';
import { DefinitionDetailComponent } from './definition-detail/definition-detail.component';
import { DefinitionListComponent } from './definition-list/definition-list.component';
import { CrystalFileMaintenanceComponent } from './crystal-file-maintenance/crystal-file-maintenance.component';

describe('UserReportDefinitionComponent', () => {
  let component: UserReportDefinitionComponent;
  let fixture: ComponentFixture<UserReportDefinitionComponent>;
  let mockOpenitemsService: any;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockReportingService: jasmine.SpyObj<ReportingService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let showSpy: jasmine.Spy;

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
      setItemIsDirty: jasmine.createSpy('setItemIsDirty'),
      accessArray: [],
    };

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockReportingService = jasmine.createSpyObj('ReportingService', [
      'primeUserReportLookups',
      'primeCrystalReports',
      'getUserReportDefinitions',
      'getUserReportDefinition',
      'deleteUserReportDefinition',
      'releaseDefinitionLock',
    ]);
    mockReportingService.primeUserReportLookups.and.returnValue(of(true));
    mockReportingService.primeCrystalReports.and.returnValue(of(true));
    mockReportingService.getUserReportDefinitions.and.returnValue(of([]));
    mockReportingService.releaseDefinitionLock.and.returnValue(of(undefined as any));
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast']);
    mockPatientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'clearNonPatient']);

    await TestBed.configureTestingModule({
      imports: [UserReportDefinitionComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: OpenitemsService, useValue: mockOpenitemsService },
        { provide: Router, useValue: mockRouter },
        { provide: HelpService, useValue: mockHelpService },
        { provide: ReportingService, useValue: mockReportingService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: ActivatedRoute, useValue: { snapshot: { params: { FunctionCode: 'RPD' } } } },
      ],
    })
      .overrideComponent(UserReportDefinitionComponent, {
        // DefinitionListComponent's own constructor effect echoes its (possibly not-yet-bound) initialPage
        // back through viewStateChanged on first render, which would clobber a restored listPage — stripped
        // out here so this spec only ever sees the host's own signals.
        remove: { imports: [DefinitionDetailComponent, DefinitionListComponent, CrystalFileMaintenanceComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(UserReportDefinitionComponent);
    component = fixture.componentInstance;
    // CmCoreModule's ModalModule.forRoot() supplies the real BsModalService to the component's own
    // injector, ahead of any TestBed provider — so the spy goes on the instance the component actually holds.
    showSpy = spyOn((component as unknown as { modalService: BsModalService }).modalService, 'show');
    (component as any).sessionStorage = {
      setItem: () => {},
      removeItem: () => {},
      getItemAsValue: () => null,
      getItemAsString: () => null,
    };
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  describe('returnToList / listStale', () => {
    beforeEach(() => fixture.detectChanges());

    it('should NOT re-fetch the list on Cancel when nothing was saved', () => {
      mockReportingService.getUserReportDefinitions.calls.reset();
      component.onNewDefinition();
      component.onDetailClosed();
      expect(mockReportingService.getUserReportDefinitions).not.toHaveBeenCalled();
      expect(component.viewMode()).toBe('list');
    });

    it('should re-fetch the list once after a save, then not again on the next Cancel', () => {
      mockReportingService.getUserReportDefinitions.calls.reset();
      component.onDetailSaved({ oid: 5, close: true });
      expect(mockReportingService.getUserReportDefinitions).toHaveBeenCalledTimes(1);

      component.onNewDefinition();
      mockReportingService.getUserReportDefinitions.calls.reset();
      component.onDetailClosed();
      expect(mockReportingService.getUserReportDefinitions).not.toHaveBeenCalled();
    });

    it('should reset listStale after consuming it', () => {
      component.onDetailSaved({ oid: 5, close: true });
      mockReportingService.getUserReportDefinitions.calls.reset();
      component.onNewDefinition();
      component.onDetailClosed();
      expect(mockReportingService.getUserReportDefinitions).not.toHaveBeenCalled();
    });
  });

  describe('onFooterSave', () => {
    beforeEach(() => fixture.detectChanges());

    it('should forward true (Save & close) to detail().onSave', () => {
      const onSave = jasmine.createSpy('onSave');
      (component as any).detail = () => ({ onSave });
      component.onFooterSave(true);
      expect(onSave).toHaveBeenCalledWith(true);
    });

    it('should forward false (Save) to detail().onSave', () => {
      const onSave = jasmine.createSpy('onSave');
      (component as any).detail = () => ({ onSave });
      component.onFooterSave(false);
      expect(onSave).toHaveBeenCalledWith(false);
    });

    it('should coerce null (split-menu, no menu declared here) to Save, not Save & close', () => {
      const onSave = jasmine.createSpy('onSave');
      (component as any).detail = () => ({ onSave });
      component.onFooterSave(null);
      expect(onSave).toHaveBeenCalledWith(false);
    });

    it('should do nothing when no detail surface is mounted', () => {
      (component as any).detail = () => undefined;
      expect(() => component.onFooterSave(true)).not.toThrow();
    });
  });

  describe('existingRows binding', () => {
    it('should pass the loaded rows to cm-definition-detail as existingRows', () => {
      const rows = [{ oid: 1, name: 'A', code: '', reportType: '' } as any];
      mockReportingService.getUserReportDefinitions.and.returnValue(of(rows));
      fixture.detectChanges();
      component.onNewDefinition();
      fixture.detectChanges();

      const detailEl = fixture.nativeElement.querySelector('cm-definition-detail');
      expect(detailEl.existingRows).toEqual(rows);
    });
  });

  describe('Reports button removal', () => {
    beforeEach(() => fixture.detectChanges());

    it('should not render a Reports button in the page header', () => {
      const buttons = Array.from(fixture.nativeElement.querySelectorAll('sympl-tertiary-button')) as HTMLElement[];
      expect(buttons.some((b) => (b.getAttribute('text') ?? '') === 'Reports')).toBeFalse();
    });

    it('should still render Crystal File Maintenance and Help', () => {
      const buttons = Array.from(fixture.nativeElement.querySelectorAll('sympl-tertiary-button')) as HTMLElement[];
      const labels = buttons.map((b) => b.getAttribute('text'));
      expect(labels).toContain('Crystal File Maintenance');
      expect(labels).toContain('Help');
    });

    it('should not require MenuService or AuthenticationService to be provided', () => {
      // No provider for either was registered above; construction/init already succeeded in beforeEach.
      expect(component).toBeTruthy();
    });
  });

  describe('footer placement', () => {
    it('should render the footer only in detail view mode', () => {
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('cm-form-footer')).toBeNull();

      component.onNewDefinition();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('cm-form-footer')).not.toBeNull();
    });

    it('should place the footer as a sibling of .form-area, not inside it', () => {
      fixture.detectChanges();
      component.onNewDefinition();
      fixture.detectChanges();

      const formArea = fixture.nativeElement.querySelector('.form-area');
      const footer = fixture.nativeElement.querySelector('cm-form-footer');
      expect(formArea.contains(footer)).toBeFalse();
      expect(footer.parentElement).toBe(formArea.parentElement);
    });
  });

  describe('initialization', () => {
    it('should set functionCode from the route snapshot', () => {
      fixture.detectChanges();
      expect(component.functionCode()).toBe('RPD');
    });

    it('should fall back to RPD when the route carries no FunctionCode', () => {
      (component as any).route = { snapshot: { params: {} } };
      fixture.detectChanges();
      expect(component.functionCode()).toBe('RPD');
    });

    it('should clear both the patient and non-patient header context', () => {
      fixture.detectChanges();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
      expect(mockPatientService.clearNonPatient).toHaveBeenCalled();
    });

    it('should prime lookups before loading the list', () => {
      fixture.detectChanges();
      expect(mockReportingService.primeUserReportLookups).toHaveBeenCalled();
      expect(mockReportingService.getUserReportDefinitions).toHaveBeenCalled();
    });

    it('should surface a load failure as an error toast and empty the list', () => {
      mockReportingService.getUserReportDefinitions.and.returnValue(throwError(() => new Error('boom')));
      fixture.detectChanges();
      expect(component.rows()).toEqual([]);
      expect(component.loadFailed()).toBeTrue();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to load report definitions');
    });
  });

  describe('onListViewStateChanged', () => {
    it('should persist the search term and page number', () => {
      fixture.detectChanges();
      component.onListViewStateChanged({ searchTerm: 'alpha', pageNumber: 3, sortField: '', sortOrder: 1 });
      expect(component.listSearchTerm()).toBe('alpha');
      expect(component.listPage()).toBe(3);
    });

    it('should persist the sort column and direction', () => {
      fixture.detectChanges();
      component.onListViewStateChanged({ searchTerm: '', pageNumber: 1, sortField: 'name', sortOrder: -1 });
      expect(component.listSortField()).toBe('name');
      expect(component.listSortOrder()).toBe(-1);
    });
  });

  describe('onRowSelected', () => {
    beforeEach(() => fixture.detectChanges());

    it('should ignore a row with no oid', () => {
      mockReportingService.getUserReportDefinition.calls.reset();
      component.onRowSelected({ oid: 0 } as any);
      expect(mockReportingService.getUserReportDefinition).not.toHaveBeenCalled();
    });

    it('should open the record in edit mode and take its lock', () => {
      mockReportingService.getUserReportDefinition.and.returnValue(
        of({ OID: 42, LockID: 777, LockMessage: '' } as any)
      );
      component.onRowSelected({ oid: 42, name: 'A43' } as any);
      expect(component.viewMode()).toBe('detail');
      expect(component.detailData()).toEqual({ mode: 'edit', definition: { OID: 42, LockID: 777, LockMessage: '' } as any });
    });

    it('should surface LockMessage and NOT open the detail surface', () => {
      mockReportingService.getUserReportDefinition.and.returnValue(
        of({ OID: 42, LockID: 777, LockMessage: 'Locked by someone else' } as any)
      );
      component.onRowSelected({ oid: 42, name: 'A43' } as any);
      expect(component.viewMode()).toBe('list');
      expect(mockReportingService.releaseDefinitionLock).toHaveBeenCalledWith(777);
      expect(showSpy).toHaveBeenCalled();
    });

    it('should toast an error when the fetch fails', () => {
      mockReportingService.getUserReportDefinition.and.returnValue(throwError(() => new Error('boom')));
      component.onRowSelected({ oid: 42, name: 'A43' } as any);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to open A43');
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

    it('should delete on confirm and reload the list', () => {
      mockReportingService.deleteUserReportDefinition.and.returnValue(of({ Deleted: true } as any));
      mockReportingService.getUserReportDefinitions.calls.reset();
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ oid: 5, name: 'A43' } as any);
      hidden.next(null);
      expect(mockReportingService.deleteUserReportDefinition).toHaveBeenCalledWith(5);
      expect(mockToastService.genericToast).toHaveBeenCalledWith('Deleted successfully', 'A43 deleted.', 'success');
      expect(mockReportingService.getUserReportDefinitions).toHaveBeenCalled();
    });

    it('should NOT delete when the confirm is dismissed', () => {
      const hidden = modalRefWith('No');
      component.onRowMenu({ oid: 5, name: 'A43' } as any);
      hidden.next(null);
      expect(mockReportingService.deleteUserReportDefinition).not.toHaveBeenCalled();
    });

    it('should toast the server lock message rather than reload when LockAcquired is false', () => {
      mockReportingService.deleteUserReportDefinition.and.returnValue(
        of({ LockAcquired: false, Message: 'In use' } as any)
      );
      mockReportingService.getUserReportDefinitions.calls.reset();
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ oid: 5, name: 'A43' } as any);
      hidden.next(null);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to delete A43', 'In use');
      expect(mockReportingService.getUserReportDefinitions).not.toHaveBeenCalled();
    });

    it('should toast when the server refuses the delete', () => {
      mockReportingService.deleteUserReportDefinition.and.returnValue(of({ Deleted: false } as any));
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ oid: 5, name: 'A43' } as any);
      hidden.next(null);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to delete A43', 'Please try again.');
    });

    it('should toast when the delete call errors', () => {
      mockReportingService.deleteUserReportDefinition.and.returnValue(throwError(() => new Error('boom')));
      const hidden = modalRefWith('Delete');
      component.onRowMenu({ oid: 5, name: 'A43' } as any);
      hidden.next(null);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to delete A43');
    });
  });

  describe('detail lifecycle', () => {
    beforeEach(() => fixture.detectChanges());

    it('should forward dirty state to the pill badge', () => {
      component.footerItemIndex = 3;
      component.onDetailDirtyChanged(true);
      expect(mockOpenitemsService.setItemIsDirty).toHaveBeenCalledWith(3, true);
    });

    it('should re-fetch the saved record and stay in edit mode on a plain Save', () => {
      component.onNewDefinition();
      const savedDefn = { OID: 9, LockID: 888 } as any;
      mockReportingService.getUserReportDefinition.and.returnValue(of(savedDefn));

      component.onDetailSaved({ oid: 9, close: false });

      expect(mockReportingService.getUserReportDefinition).toHaveBeenCalledWith(9);
      expect(component.detailData()).toEqual({ mode: 'edit', definition: savedDefn });
      expect((component as any).lockId).toBe(888);
      expect((component as any).detailOid).toBe(9);
      // The surface stays open — must NOT fall through to returnToList.
      expect(component.viewMode()).toBe('detail');
    });

    it('should not call releaseDefinitionLock on the plain Save success path', () => {
      // `Set^mmUserReportDefn`:711 already released it server-side; calling release again could release a
      // lock someone else acquired in the interim.
      component.onNewDefinition();
      mockReportingService.getUserReportDefinition.and.returnValue(of({ OID: 9, LockID: 888 } as any));
      mockReportingService.releaseDefinitionLock.calls.reset();

      component.onDetailSaved({ oid: 9, close: false });

      expect(mockReportingService.releaseDefinitionLock).not.toHaveBeenCalled();
    });

    it('should surface a lock-contention message and return to list when the re-fetched record is already locked', () => {
      component.onNewDefinition();
      mockReportingService.getUserReportDefinition.and.returnValue(
        of({ OID: 9, LockID: 888, LockMessage: 'Locked by someone else' } as any)
      );

      component.onDetailSaved({ oid: 9, close: false });

      expect(mockReportingService.releaseDefinitionLock).toHaveBeenCalledWith(888);
      expect(showSpy).toHaveBeenCalled();
      expect(component.viewMode()).toBe('list');
    });

    it('should toast an error and return to list when the re-fetch fails on a plain Save', () => {
      component.onNewDefinition();
      mockReportingService.getUserReportDefinition.and.returnValue(throwError(() => new Error('boom')));

      component.onDetailSaved({ oid: 9, close: false });

      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to reload the saved record');
      expect(component.viewMode()).toBe('list');
    });

    it('should return to list without a re-fetch on Save & close', () => {
      mockReportingService.getUserReportDefinition.calls.reset();

      component.onDetailSaved({ oid: 9, close: true });

      expect(mockReportingService.getUserReportDefinition).not.toHaveBeenCalled();
      expect(component.viewMode()).toBe('list');
    });
  });

  describe('Crystal File Maintenance drawer', () => {
    beforeEach(() => fixture.detectChanges());

    it('should open the drawer', () => {
      component.onFileMaintenanceRequested();
      expect(component.drawerOpen()).toBeTrue();
    });

    it('should close the drawer and re-prime Crystal reports', () => {
      component.onFileMaintenanceRequested();
      component.onDrawerClosed();
      expect(component.drawerOpen()).toBeFalse();
      expect(mockReportingService.primeCrystalReports).toHaveBeenCalled();
    });

    it('should delegate Preview to the open detail surface', () => {
      const onPreview = jasmine.createSpy('onPreview');
      (component as any).detail = () => ({ onPreview });
      component.onPreview();
      expect(onPreview).toHaveBeenCalled();
    });

    // --- Drawer selection (AB#1807561 follow-up) ---------------------------------------------------

    /** Verifies a fresh, user-initiated open never carries over a prior selection. */
    it('should clear any leftover selection on a fresh open', () => {
      component.drawerSelection.set(['stale.rpt']);
      component.onFileMaintenanceRequested();
      expect(component.drawerSelection()).toEqual([]);
    });

    /** Verifies closing the drawer also drops whatever selection it was carrying. */
    it('should clear the selection on close', () => {
      component.onFileMaintenanceRequested();
      component.drawerSelection.set(['a.rpt']);
      component.onDrawerClosed();
      expect(component.drawerSelection()).toEqual([]);
    });

    /** Verifies the drawer's emitted selection is cached onto the host. */
    it('should cache the selection pushed up by onDrawerSelectionChanged', () => {
      component.onFileMaintenanceRequested();
      component.onDrawerSelectionChanged(['a.rpt', 'b.rpt']);
      expect(component.drawerSelection()).toEqual(['a.rpt', 'b.rpt']);
    });

    // --- Drawer search term (AB#1807561 reopen) ----------------------------------------------------

    /** Verifies a fresh, user-initiated open never carries over a prior search term. */
    it('should clear any leftover search term on a fresh open', () => {
      component.drawerSearchTerm.set('stale');
      component.onFileMaintenanceRequested();
      expect(component.drawerSearchTerm()).toBe('');
    });

    /** Verifies closing the drawer also drops whatever search term it was carrying. */
    it('should clear the search term on close', () => {
      component.onFileMaintenanceRequested();
      component.drawerSearchTerm.set('alpha');
      component.onDrawerClosed();
      expect(component.drawerSearchTerm()).toBe('');
    });

    /** Verifies the drawer's emitted search term is cached onto the host. */
    it('should cache the search term pushed up by onDrawerSearchTermChanged', () => {
      component.onFileMaintenanceRequested();
      component.onDrawerSearchTermChanged('alpha');
      expect(component.drawerSearchTerm()).toBe('alpha');
    });
  });

  describe('help and teardown', () => {
    beforeEach(() => fixture.detectChanges());

    it('should load the help document', () => {
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('UserReportDefn_RPD');
    });

    it('should purge itself and navigate away when its own pill is closed', () => {
      component.footerItemIndex = 7;
      mockOpenitemsService.pillCloseEvent.next({ id: 7 });
      expect(mockOpenitemsService.removeItem).toHaveBeenCalledWith(7);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should ignore a close event for a different pill', () => {
      component.footerItemIndex = 7;
      mockRouter.navigate.calls.reset();
      mockOpenitemsService.pillCloseEvent.next({ id: 99 });
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should expose the held lock as dataLockId while a detail surface is open', () => {
      component.onNewDefinition();
      mockReportingService.getUserReportDefinition.and.returnValue(
        of({ OID: 9, LockID: 555, LockMessage: '' } as any)
      );
      component.onRowSelected({ oid: 9, name: 'A' } as any);
      expect((component as any).dataLockId).toBe(555);
    });

    it('should report a null dataLockId when no lock is held', () => {
      expect((component as any).dataLockId).toBeNull();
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
      component.onNewDefinition();
      component.ngOnDestroy();
      expect(setItem).toHaveBeenCalledWith(
        'OpenItems|3',
        jasmine.objectContaining({ functionCode: 'RPD', viewMode: 'detail' })
      );
    });

    it('should persist the list page and sort on destroy so a pill switch keeps them', () => {
      const setItem = jasmine.createSpy('setItem');
      (component as any).sessionStorage = {
        setItem,
        removeItem: () => {},
        getItemAsValue: () => null,
        getItemAsString: () => null,
      };
      component.footerItemIndex = 3;
      component.onListViewStateChanged({ searchTerm: 'alpha', pageNumber: 2, sortField: 'code', sortOrder: -1 });
      component.ngOnDestroy();
      expect(setItem).toHaveBeenCalledWith(
        'OpenItems|3',
        jasmine.objectContaining({ searchTerm: 'alpha', pageNumber: 2, sortField: 'code', sortOrder: -1, viewMode: 'list' })
      );
    });
  });

  describe('pill restore', () => {
    const withExistingPill = (stored: any) => {
      mockOpenitemsService.getItemIndexByProp.and.returnValue(2);
      spyOn(component, 'getStoredData').and.returnValue(stored);
    };

    it('should leave the defaults alone when the pill exists but has no stored data', () => {
      withExistingPill(null);
      fixture.detectChanges();
      expect(component.viewMode()).toBe('list');
    });

    it('should restore search term and page from session storage', () => {
      withExistingPill({ functionCode: 'RPD', searchTerm: 'alpha', pageNumber: 4, viewMode: 'list' });
      fixture.detectChanges();
      expect(component.listSearchTerm()).toBe('alpha');
      expect(component.listPage()).toBe(4);
    });

    it('should restore the list sort column and direction from session storage', () => {
      withExistingPill({
        functionCode: 'RPD',
        searchTerm: '',
        pageNumber: 2,
        sortField: 'reportType',
        sortOrder: -1,
        viewMode: 'list',
      });
      fixture.detectChanges();
      expect(component.listSortField()).toBe('reportType');
      expect(component.listSortOrder()).toBe(-1);
    });

    it('should default to unsorted ascending for stored data saved before sort was persisted', () => {
      withExistingPill({ functionCode: 'RPD', searchTerm: '', pageNumber: 1, viewMode: 'list' });
      fixture.detectChanges();
      expect(component.listSortField()).toBe('');
      expect(component.listSortOrder()).toBe(1);
    });

    it('should re-open the detail surface from stored detailState without re-fetching or re-locking', () => {
      const detailState = { formValue: { name: 'A43' } } as any;
      withExistingPill({
        functionCode: 'RPD',
        searchTerm: '',
        pageNumber: 1,
        viewMode: 'detail',
        detailMode: 'edit',
        detailOid: 42,
        detailState,
        heldLockId: 999,
      });
      mockReportingService.getUserReportDefinition.calls.reset();
      fixture.detectChanges();
      expect(component.viewMode()).toBe('detail');
      expect(component.detailData()).toEqual({ mode: 'edit', definition: { OID: 42 } as any, restoredState: detailState });
      expect(mockReportingService.getUserReportDefinition).not.toHaveBeenCalled();
      expect((component as any).dataLockId).toBe(999);
    });

    it('should ignore stored data whose viewMode is not detail', () => {
      withExistingPill({ functionCode: 'RPD', searchTerm: '', pageNumber: 1, viewMode: 'list', detailState: { formValue: {} } });
      fixture.detectChanges();
      expect(component.viewMode()).toBe('list');
    });

    // --- Drawer restore (AB#1807561) -----------------------------------------------------------

    /** Verifies the drawer re-opens from stored data, independent of viewMode (the button is available on both surfaces). */
    it('should re-open the drawer from stored data while staying in list view', () => {
      withExistingPill({ functionCode: 'RPD', searchTerm: '', pageNumber: 1, viewMode: 'list', drawerOpen: true });
      fixture.detectChanges();
      expect(component.viewMode()).toBe('list');
      expect(component.drawerOpen()).toBeTrue();
    });

    /** Verifies the drawer stays closed when the stored flag is false or absent. */
    it('should leave the drawer closed when drawerOpen is not set', () => {
      withExistingPill({ functionCode: 'RPD', searchTerm: '', pageNumber: 1, viewMode: 'list' });
      fixture.detectChanges();
      expect(component.drawerOpen()).toBeFalse();
    });

    /** Verifies the rail broker is re-claimed on restore, exactly as a user-initiated open would. */
    it('should re-claim the sidebar rail when restoring an open drawer', () => {
      const setScheduleSidebarStatus = spyOn((component as any).sidebarService, 'setScheduleSidebarStatus');
      withExistingPill({ functionCode: 'RPD', searchTerm: '', pageNumber: 1, viewMode: 'list', drawerOpen: true });
      fixture.detectChanges();
      expect(setScheduleSidebarStatus).toHaveBeenCalledWith(true);
    });

    /** Verifies the drawer's selection follow-up round-trips alongside drawerOpen. */
    it('should restore the drawer selection alongside drawerOpen', () => {
      withExistingPill({
        functionCode: 'RPD',
        searchTerm: '',
        pageNumber: 1,
        viewMode: 'list',
        drawerOpen: true,
        drawerSelection: ['a.rpt', 'b.rpt'],
      });
      fixture.detectChanges();
      expect(component.drawerSelection()).toEqual(['a.rpt', 'b.rpt']);
    });

    /** Verifies a stored selection is NOT applied when the drawer itself wasn't open. */
    it('should ignore a stored drawer selection when drawerOpen is false', () => {
      withExistingPill({
        functionCode: 'RPD',
        searchTerm: '',
        pageNumber: 1,
        viewMode: 'list',
        drawerSelection: ['a.rpt'],
      });
      fixture.detectChanges();
      expect(component.drawerOpen()).toBeFalse();
      expect(component.drawerSelection()).toEqual([]);
    });

    /** Verifies the drawer's search term round-trips alongside drawerOpen (AB#1807561 reopen). */
    it('should restore the drawer search term alongside drawerOpen', () => {
      withExistingPill({
        functionCode: 'RPD',
        searchTerm: '',
        pageNumber: 1,
        viewMode: 'list',
        drawerOpen: true,
        drawerSearchTerm: 'alpha',
      });
      fixture.detectChanges();
      expect(component.drawerSearchTerm()).toBe('alpha');
    });

    /** Verifies a stored search term is NOT applied when the drawer itself wasn't open. */
    it('should ignore a stored drawer search term when drawerOpen is false', () => {
      withExistingPill({
        functionCode: 'RPD',
        searchTerm: '',
        pageNumber: 1,
        viewMode: 'list',
        drawerSearchTerm: 'alpha',
      });
      fixture.detectChanges();
      expect(component.drawerOpen()).toBeFalse();
      expect(component.drawerSearchTerm()).toBe('');
    });
  });

  describe('getDataToStore (drawer persistence, AB#1807561)', () => {
    beforeEach(() => fixture.detectChanges());

    /** Verifies the open drawer's state is captured for the next pill hide/restore. */
    it('should persist drawerOpen and drawerSelection when the drawer is open', () => {
      component.onFileMaintenanceRequested();
      component.onDrawerSelectionChanged(['a.rpt']);
      const stored = (component as any).getDataToStore();
      expect(stored.drawerOpen).toBeTrue();
      expect(stored.drawerSelection).toEqual(['a.rpt']);
    });

    /** Verifies a closed drawer persists as closed with no leftover selection. */
    it('should persist drawerOpen=false and an empty selection when the drawer is closed', () => {
      const stored = (component as any).getDataToStore();
      expect(stored.drawerOpen).toBeFalse();
      expect(stored.drawerSelection).toEqual([]);
    });

    /** Verifies the open drawer's search term is captured for the next pill hide/restore (AB#1807561 reopen). */
    it('should persist the drawer search term when the drawer is open', () => {
      component.onFileMaintenanceRequested();
      component.onDrawerSearchTermChanged('alpha');
      const stored = (component as any).getDataToStore();
      expect(stored.drawerSearchTerm).toBe('alpha');
    });

    /** Verifies a closed drawer persists with no leftover search term. */
    it('should persist an empty search term when the drawer is closed', () => {
      const stored = (component as any).getDataToStore();
      expect(stored.drawerSearchTerm).toBe('');
    });
  });

  describe('requestClosePill dirty guard (AB#1807562)', () => {
    /** Builds a minimal mock DefinitionDetailComponent surface with the two methods requestClosePill calls. */
    const makeDetail = () => {
      const savedSubject = new Subject<any>();
      return {
        requestDiscard: jasmine.createSpy('requestDiscard'),
        onSave: jasmine.createSpy('onSave'),
        saved: { subscribe: (fn: () => void) => savedSubject.subscribe(fn) },
        _savedSubject: savedSubject,
      };
    };

    beforeEach(() => fixture.detectChanges());

    it('should delegate to detail.requestDiscard when a detail surface is open', () => {
      const mockDetail = makeDetail();
      (component as any).detail = () => mockDetail;
      component.footerItemIndex = 7;
      mockOpenitemsService.pillCloseEvent.next({ id: 7 });
      expect(mockDetail.requestDiscard).toHaveBeenCalled();
      // closePill must not fire until the user picks an action
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });

    it('should call closePill when requestDiscard invokes the proceed (Discard Changes) callback', () => {
      const mockDetail = makeDetail();
      (component as any).detail = () => mockDetail;
      component.footerItemIndex = 7;
      mockOpenitemsService.pillCloseEvent.next({ id: 7 });
      // Simulate user clicking Discard Changes — invoke the first (proceed) callback
      const proceed: () => void = mockDetail.requestDiscard.calls.mostRecent().args[0];
      proceed();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });

    it('should call onSave(true) then closePill after saved emits when the save callback is invoked', () => {
      const mockDetail = makeDetail();
      (component as any).detail = () => mockDetail;
      component.footerItemIndex = 7;
      mockOpenitemsService.pillCloseEvent.next({ id: 7 });
      // Simulate user clicking Save Changes — invoke the second (save) callback
      const save: () => void = mockDetail.requestDiscard.calls.mostRecent().args[1];
      save();
      expect(mockDetail.onSave).toHaveBeenCalledWith(true);
      // closePill must not fire until saved emits
      expect(mockRouter.navigate).not.toHaveBeenCalled();
      // saved fires — the one-time subscriber closes the pill
      mockDetail._savedSubject.next({ oid: 9, close: true });
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/home']);
    });
  });
});
