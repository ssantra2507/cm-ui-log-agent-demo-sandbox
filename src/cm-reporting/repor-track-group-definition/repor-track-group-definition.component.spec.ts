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

  const page = (rows: Array<{ groupName: string; functionName: string }>, totalCount = rows.length) => ({
    rows,
    totalCount,
    pageNumber: 1,
    pageSize: 10,
  });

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
      accessArray: [],
    };

    mockRouter = jasmine.createSpyObj('Router', ['navigate']);
    mockHelpService = jasmine.createSpyObj('HelpService', ['loadHelpDocument']);
    mockReportingService = jasmine.createSpyObj('ReportingService', [
      'getDocumentGroups',
      'getDocumentGroup',
      'deleteDocumentGroup',
    ]);
    mockToastService = jasmine.createSpyObj('ToastNotificationService', [
      'successToast',
      'ErrorToast',
      'genericToast',
    ]);

    mockReportingService.getDocumentGroups.and.returnValue(
      of(page([{ groupName: 'Alpha Group', functionName: 'Risk Entry' }]))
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

    it('should load the first page of groups', () => {
      fixture.detectChanges();
      expect(mockReportingService.getDocumentGroups).toHaveBeenCalledWith('', 1, 10);
      expect(component.groups().length).toBe(1);
      expect(component.totalCount()).toBe(1);
    });

    it('should surface a load failure as an error toast and empty the list', () => {
      mockReportingService.getDocumentGroups.and.returnValue(throwError(() => new Error('boom')));
      fixture.detectChanges();
      expect(component.groups()).toEqual([]);
      expect(component.totalCount()).toBe(0);
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to load report groups');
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

    it('should reset to page 1 when searching', () => {
      component.currentPage.set(4);
      component.searchTerm.set('alpha');
      component.onSearch();
      expect(component.currentPage()).toBe(1);
      expect(mockReportingService.getDocumentGroups).toHaveBeenCalledWith('alpha', 1, 10);
    });

    it('should search on Enter', () => {
      const spy = spyOn(component, 'onSearch');
      component.onSearchKeyDown({ key: 'Enter' } as KeyboardEvent);
      expect(spy).toHaveBeenCalled();
    });

    it('should not search on other keys', () => {
      const spy = spyOn(component, 'onSearch');
      component.onSearchKeyDown({ key: 'a' } as KeyboardEvent);
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('paging and sorting', () => {
    beforeEach(() => fixture.detectChanges());

    it('should load the requested page', () => {
      component.onPageChange(new CustomEvent('paginate', { detail: { page: 3 } }) as any);
      expect(component.currentPage()).toBe(3);
      expect(mockReportingService.getDocumentGroups).toHaveBeenCalledWith('', 3, 10);
    });

    it('should sort case-insensitively in both directions', () => {
      component.groups.set([
        { groupName: 'beta', functionName: '' },
        { groupName: 'Alpha', functionName: '' },
      ]);
      component.customSort({ field: 'groupName', order: 1 });
      expect(component.groups().map((r) => r.groupName)).toEqual(['Alpha', 'beta']);
      component.customSort({ field: 'groupName', order: -1 });
      expect(component.groups().map((r) => r.groupName)).toEqual(['beta', 'Alpha']);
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

    it('should toast and stay closed when the group cannot be opened', () => {
      mockReportingService.getDocumentGroup.and.returnValue(throwError(() => new Error('boom')));
      component.onRowClick({ groupName: 'Alpha Group', functionName: '' });
      expect(component.sheetOpen()).toBeFalse();
      expect(mockToastService.ErrorToast).toHaveBeenCalledWith('Unable to open Alpha Group');
    });

    it('should close, toast and reload after a save', () => {
      component.onNewDefinition();
      mockReportingService.getDocumentGroups.calls.reset();
      component.onSheetSaved();
      expect(component.sheetOpen()).toBeFalse();
      expect(component.sheetData()).toBeNull();
      expect(mockToastService.successToast).toHaveBeenCalled();
      expect(mockReportingService.getDocumentGroups).toHaveBeenCalled();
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
      expect(state).toEqual({ functionCode: 'RTGD', searchTerm: 'alpha', pageNumber: 3 });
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
  });
});
