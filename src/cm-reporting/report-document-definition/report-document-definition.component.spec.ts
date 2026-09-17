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
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { MenuService } from 'src/cm-services/core/menu.service';
import { ReportDocumentDefinitionComponent } from './report-document-definition.component';
import { ReportDocumentListComponent } from './report-document-list/report-document-list.component';

describe('ReportDocumentDefinitionComponent', () => {
  let component: ReportDocumentDefinitionComponent;
  let fixture: ComponentFixture<ReportDocumentDefinitionComponent>;
  /* eslint-disable @typescript-eslint/no-explicit-any */
  let mockOpenitemsService: any;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockHelpService: jasmine.SpyObj<HelpService>;
  let mockReportingService: jasmine.SpyObj<ReportingService>;
  let mockToastService: jasmine.SpyObj<ToastNotificationService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockAuthService: jasmine.SpyObj<AuthenticationService>;
  let mockMenuService: jasmine.SpyObj<MenuService>;

  const rows = [
    { name: 'Zebra report', reportType: 'ReporTrack Report' as const },
    { name: 'Alpha document', reportType: 'ReporTrack Document' as const },
    { name: 'Beta report', reportType: 'ReporTrack Report' as const },
  ];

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
      markTraversal: jasmine.createSpy('markTraversal'),
      accessArray: [],
    };

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockReportingService = jasmine.createSpyObj('ReportingService', [
      'loadReportDocumentList',
      'primeReportDocumentLookups',
    ]);
    mockReportingService.loadReportDocumentList.and.returnValue(of(rows));
    mockToastService = jasmine.createSpyObj('ToastNotificationService', ['ErrorToast', 'genericToast']);
    mockPatientService = jasmine.createSpyObj('PatientService', ['clearPatient', 'clearNonPatient']);
    mockAuthService = jasmine.createSpyObj('AuthenticationService', [
      'hasFunctionOrWorklistFunctionSecurity',
    ]);
    mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    mockMenuService = jasmine.createSpyObj('MenuService', ['openDefaultRouteFunction']);

    await TestBed.configureTestingModule({
      imports: [ReportDocumentDefinitionComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: OpenitemsService, useValue: mockOpenitemsService },
        { provide: Router, useValue: mockRouter },
        { provide: HelpService, useValue: mockHelpService },
        { provide: ReportingService, useValue: mockReportingService },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: AuthenticationService, useValue: mockAuthService },
        { provide: MenuService, useValue: mockMenuService },
        { provide: ActivatedRoute, useValue: { snapshot: { params: { FunctionCode: 'RPTRK' } } } },
        // `OpenComponent` takes BsModalService as a constructor parameter, but unlike 17.1's host this
        // component does NOT import CmCoreModule (whose `ModalModule.forRoot()` supplies the real service),
        // so nothing provides it and the real one resolves to NG0200. It is never used here — this screen
        // opens no modal — so a stub is the honest substitute.
        { provide: BsModalService, useValue: jasmine.createSpyObj('BsModalService', ['show', 'hide']) },
      ],
    })
      .overrideComponent(ReportDocumentDefinitionComponent, {
        // The grid child's constructor effect echoes its (possibly not-yet-bound) initialPage back through
        // viewStateChanged on first render, which would clobber a restored listPage — stripped so this spec
        // only ever sees the host's own signals.
        remove: { imports: [ReportDocumentListComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ReportDocumentDefinitionComponent);
    component = fixture.componentInstance;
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

  // CF-030 — BOTH clears, not one. A System-level screen has no patient and no non-patient context, and a
  // stale value in either leaves the next patient-scoped screen showing the wrong header.
  describe('CF-030 patient context', () => {
    it('should clear BOTH patient and non-patient context on init', () => {
      fixture.detectChanges();
      expect(mockPatientService.clearPatient).toHaveBeenCalled();
      expect(mockPatientService.clearNonPatient).toHaveBeenCalled();
    });
  });

  // CF-005 — the footer only EMITS pill-close; nothing happens unless this component subscribes.
  describe('CF-005 pill close', () => {
    it('should tear down the pill and navigate away when its own pill emits close', () => {
      fixture.detectChanges();
      mockOpenitemsService.pillCloseEvent.next({ id: component.footerItemIndex });
      expect(mockOpenitemsService.removeItem).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalled();
    });

    it('should ignore a close event for a DIFFERENT pill', () => {
      fixture.detectChanges();
      mockRouter.navigate.calls.reset();
      mockOpenitemsService.pillCloseEvent.next({ id: component.footerItemIndex + 99 });
      expect(mockRouter.navigate).not.toHaveBeenCalled();
    });
  });

  describe('load states (D-17)', () => {
    it('should route the list through loadReportDocumentList, which primes before either lookup', () => {
      fixture.detectChanges();
      expect(mockReportingService.loadReportDocumentList).toHaveBeenCalledTimes(1);
      expect(component.rows().length).toBe(3);
      expect(component.loadFailed()).toBeFalse();
      expect(component.loading()).toBeFalse();
    });

    it('should surface a failed prime as load-FAILED with no rows, never as an empty list', () => {
      mockReportingService.loadReportDocumentList.and.returnValue(throwError(() => new Error('401')));
      fixture.detectChanges();
      expect(component.loadFailed()).toBeTrue();
      expect(component.rows().length).toBe(0);
      expect(mockToastService.ErrorToast).toHaveBeenCalled();
    });

    it('should report a successful empty read as NOT failed', () => {
      mockReportingService.loadReportDocumentList.and.returnValue(of([]));
      fixture.detectChanges();
      expect(component.loadFailed()).toBeFalse();
      expect(component.rows().length).toBe(0);
    });
  });

  describe('the single filter predicate', () => {
    beforeEach(() => fixture.detectChanges());

    it('should keep the result count and the grid row set in agreement', () => {
      expect(component.resultCount()).toBe(component.filteredRows().length);
      component.onSearchChange('report');
      expect(component.resultCount()).toBe(component.filteredRows().length);
      expect(component.filteredRows().length).toBe(2);
    });

    it('should filter by name only, not by type text', () => {
      component.onSearchChange('document');
      // Matches the NAME "Alpha document" only — not the two rows whose TYPE contains "Document".
      expect(component.filteredRows().map((r) => r.name)).toEqual(['Alpha document']);
    });

    it('should filter on the REPORT chip', () => {
      component.onFilterChange('REPORT');
      expect(component.filteredRows().every((r) => r.reportType === 'ReporTrack Report')).toBeTrue();
      expect(component.filteredRows().length).toBe(2);
    });

    it('should filter on the DOCUMENT chip', () => {
      component.onFilterChange('DOCUMENT');
      expect(component.filteredRows().map((r) => r.name)).toEqual(['Alpha document']);
    });

    it('should combine the search term and the chip', () => {
      component.onFilterChange('REPORT');
      component.onSearchChange('beta');
      expect(component.filteredRows().map((r) => r.name)).toEqual(['Beta report']);
      expect(component.resultCountLabel()).toBe('1 result');
    });

    it('should clear the term on the search box clear event', () => {
      component.onSearchChange('beta');
      component.onSearchCleared();
      expect(component.searchTerm()).toBe('');
      expect(component.filteredRows().length).toBe(3);
    });
  });

  // Every affordance resolves the TARGET's code, never RPTRK (CF-026), and absence HIDES it.
  describe('CF-026 per-code affordance gating', () => {
    it('should hide every gated affordance when only RPTRK is held', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => code === 'RPTRK');
      fixture.detectChanges();
      expect(component.canOpenFileStructureExplorer()).toBeFalse();
      expect(component.canOpenDefinition()).toBeFalse();
      expect(component.canDuplicate()).toBeFalse();
      expect(component.canExport()).toBeFalse();
      expect(component.canDelete()).toBeFalse();
      expect(component.canImport()).toBeFalse();
    });

    it('should never resolve an affordance against RPTRK', () => {
      fixture.detectChanges();
      const codes = mockAuthService.hasFunctionOrWorklistFunctionSecurity.calls
        .allArgs()
        .map((args) => args[0]);
      expect(codes).not.toContain('RPTRK');
      expect(codes).toEqual(['FSE', 'RPD', 'RTKI', 'RTKE', 'RTKD']);
    });

    it('should show Open/Duplicate only for a holder of RPD', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) => code === 'RPD');
      fixture.detectChanges();
      expect(component.canOpenDefinition()).toBeTrue();
      expect(component.canDuplicate()).toBeTrue();
      expect(component.canDelete()).toBeFalse();
    });
  });

  describe('cross-connections (CF-026)', () => {
    beforeEach(() => fixture.detectChanges());

    it('should traverse to File Structure Explorer with the TARGET code FSE', () => {
      component.openFileStructureExplorer();
      expect(mockOpenitemsService.markTraversal).toHaveBeenCalled();
      expect(mockMenuService.openDefaultRouteFunction).toHaveBeenCalledWith(
        jasmine.objectContaining({ FunctionCode: 'FSE', ClickAction: 'openDefaultRouteFunction' })
      );
    });

    /**
     * The inverse of the assertion this spec used to make. Opening a row once traversed to `RPD` (User
     * Report Definition) — a different legacy screen with no record slot on its route, so the selection was
     * silently discarded and the user landed on an unrelated list. Both Open and Create now target the
     * Create Definition editor, which is not built yet, so the correct behaviour is a stub and NO traverse.
     */
    it('should NOT traverse to User Report Definition on Open', () => {
      component.onRowAction({ action: 'open', row: rows[0] });
      expect(mockMenuService.openDefaultRouteFunction).not.toHaveBeenCalled();
      expect(mockToastService.genericToast).toHaveBeenCalled();
    });
  });

  describe('stubbed actions', () => {
    beforeEach(() => fixture.detectChanges());

    it('should warn rather than fail for each unimplemented row action', () => {
      (['duplicate', 'export', 'delete'] as const).forEach((action) => {
        mockToastService.genericToast.calls.reset();
        component.onRowAction({ action, row: rows[0] });
        expect(mockToastService.genericToast).toHaveBeenCalled();
        expect(mockToastService.ErrorToast).not.toHaveBeenCalled();
      });
    });

    it('should warn for Import and for each Create option', () => {
      component.onImport();
      component.onCreateOptionSelected(new CustomEvent('selected', { detail: 'report' }));
      component.onCreateOptionSelected(new CustomEvent('selected', { detail: 'document' }));
      expect(mockToastService.genericToast).toHaveBeenCalledTimes(3);
    });
  });

  describe('Create menu', () => {
    beforeEach(() => fixture.detectChanges());

    it('should offer exactly the two definition types the list unions', () => {
      expect(component.createMenuItems.map((item) => item.key)).toEqual(['report', 'document']);
      expect(component.createMenuItems.map((item) => item.text)).toEqual([
        'Report definition',
        'Document definition',
      ]);
    });

    it('should toggle open on click and anchor the flyout to the button that was clicked', () => {
      const button = document.createElement('button');
      component.onCreateMenuToggle({ currentTarget: button } as unknown as Event);

      expect(component.createMenuVisible()).toBeTrue();
      expect(component.createMenuTarget()).toBe(button);

      component.onCreateMenuToggle({ currentTarget: button } as unknown as Event);
      expect(component.createMenuVisible()).toBeFalse();
    });

    /** Alloy emits `menuClose` for an outside click and for Escape; both must leave the chevron reset. */
    it('should close on menuClose', () => {
      component.onCreateMenuToggle({ currentTarget: document.createElement('button') } as unknown as Event);
      component.onCreateMenuClosed();
      expect(component.createMenuVisible()).toBeFalse();
    });

    it('should close itself when an option is chosen', () => {
      component.onCreateMenuToggle({ currentTarget: document.createElement('button') } as unknown as Event);
      component.onCreateOptionSelected(new CustomEvent('selected', { detail: 'document' }));
      expect(component.createMenuVisible()).toBeFalse();
    });
  });

  describe('pill state', () => {
    beforeEach(() => fixture.detectChanges());

    it('should store the whole restorable view state', () => {
      component.onSearchChange('beta');
      component.onFilterChange('REPORT');
      component.onListViewStateChanged({ pageNumber: 3, sortField: 'reportType', sortOrder: -1 });
      expect((component as any).getDataToStore()).toEqual({
        searchTerm: 'beta',
        typeFilter: 'REPORT',
        pageNumber: 3,
        sortField: 'reportType',
        sortOrder: -1,
      });
    });

    it('should take no record lock — FeatureLevel.System has no record OID', () => {
      expect((component as any).dataLockId).toBeNull();
    });
  });

  describe('help', () => {
    it('should load this screen own help document', () => {
      fixture.detectChanges();
      component.loadHelpDocument();
      expect(mockHelpService.loadHelpDocument).toHaveBeenCalledWith('ReporTrack_RPTRK');
    });
  });
});
