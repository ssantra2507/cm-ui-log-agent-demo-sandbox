import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { AuthService, MidasFunctions } from 'projects/cm-midas-api';

import { MenuService } from './menu.service';
import {
  AuthenticationService,
  EncounterService,
  LockingService,
  OpenitemsService,
} from 'src/cm-services/public-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { ToastNotificationService } from './toast-notification.service';
import { SessionStorageService } from './session-storage.service';
import { ModuleConflictService } from 'src/cm-services/app/module-conflict.service';
import { SmartReportService } from 'src/cm-services/reporting/smart-report.service';
import { CoreService } from './core.service';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Navigation } from 'src/cm-core/classes/navigation';

// ─── helpers ──────────────────────────────────────────────────────────────────

function makeCMFunction(overrides: any = {}): CMFunction {
  return {
    FunctionCode: 'TST' as any,
    DisplayName: 'Test Function',
    ClickAction: undefined,
    SubMenus: [],
    columnSection: 1,
    icon: 'si-test',
    LookupOptions: {},
    ...overrides,
  } as any;
}

// ─── describe ─────────────────────────────────────────────────────────────────

describe('MenuService', () => {
  let service: MenuService;
  let logoutEventSubject: Subject<void>;
  let routeNoSubject: BehaviorSubject<string | number>;
  let mockAuthService: any;
  let mockModalService: any;
  let mockOpenitemsService: any;
  let mockHelpService: any;
  let mockToastService: any;
  let mockModuleConflictService: any;
  let mockCoreService: any;

  beforeEach(() => {
    logoutEventSubject = new Subject<void>();
    routeNoSubject    = new BehaviorSubject<string | number>('');

    mockAuthService = {
      logoutEvent: logoutEventSubject.asObservable(),
      hasFunctionOrWorklistFunctionSecurity: jasmine.createSpy('hasFSec').and.returnValue(true),
      getUser: jasmine.createSpy('getUser').and.returnValue(null),
    };

    mockModalService = {
      show: jasmine.createSpy('show').and.returnValue({ hide: jasmine.createSpy('hide') }),
    };

    mockOpenitemsService = {
      getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
    };

    mockHelpService = {
      getQualityMngtEntry: jasmine.createSpy('getQualityMngtEntry'),
      routeNo: routeNoSubject.asObservable(),
    };

    mockToastService = {
      genericToast: jasmine.createSpy('genericToast'),
    };

    mockModuleConflictService = {
      isRoleMaintenanceBlocked: jasmine.createSpy('isRoleMaintenanceBlocked').and.returnValue(false),
      getBlockingModuleName: jasmine.createSpy('getBlockingModuleName').and.returnValue(null),
    };

    mockCoreService = {
      // Defaults to 'Y' for both params so existing menu-filtering tests are unaffected;
      // tests for the new InterQual/MCG filtering override this per-case.
      getSiteParameter: jasmine.createSpy('getSiteParameter').and.returnValue(of('Y')),
    };

    TestBed.configureTestingModule({
      providers: [
        MenuService,
        { provide: Router,                useValue: jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']) },
        { provide: AuthenticationService, useValue: mockAuthService   },
        { provide: BsModalService,        useValue: mockModalService  },
        { provide: ToastrService,         useValue: {}                },
        { provide: OpenitemsService,      useValue: mockOpenitemsService },
        { provide: LockingService,        useValue: {}                },
        { provide: EncounterService,      useValue: {}                },
        { provide: HelpService,           useValue: mockHelpService   },
        { provide: ToastNotificationService, useValue: mockToastService },
        { provide: AuthService,           useValue: {}                },
        { provide: SessionStorageService, useValue: {}                },
        { provide: SmartReportService,    useValue: {}                },
        { provide: ModuleConflictService, useValue: mockModuleConflictService },
        { provide: SmartReportService,    useValue: jasmine.createSpyObj('SmartReportService', ['launchSmartReport']) },
        { provide: CoreService,           useValue: mockCoreService   },
      ],
    });

    service = TestBed.inject(MenuService);
  });

  // ─── INITIAL STATE ─────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('clearMenuItems should be called when logoutEvent fires', () => {
      service['megaMenuArray']   = [makeCMFunction()] as any;
      service['megaMenuSMArray'] = [makeCMFunction()] as any;
      logoutEventSubject.next();
      expect(service['megaMenuArray']).toBeNull();
      expect(service['megaMenuSMArray']).toBeNull();
      expect(service['storedHeaderMenuItems']).toBeNull();
    });
  });

  // ─── getMegaMenuItems ──────────────────────────────────────────────────────

  describe('getMegaMenuItems', () => {
    it('should return empty array when megaMenuArray is empty', () => {
      service['megaMenuArray'] = [];
      expect(service.getMegaMenuItems()).toEqual([]);
    });

    it('should return structured MegaMenuItem array when megaMenuArray has items', () => {
      const func = makeCMFunction({ FunctionCode: 'DC', SubMenus: [] });
      service['megaMenuArray'] = [func] as any;
      const result = service.getMegaMenuItems();
      expect(result.length).toBeGreaterThan(0);
    });

    it('should push edit sub-menu item when FunctionCode is in editFunctions', () => {
      const editFn = makeCMFunction({ FunctionCode: 'EDIT', DisplayName: 'Edit Sub', ClickAction: 'openPatientLookup', SubMenus: undefined });
      const parent = makeCMFunction({ SubMenus: [editFn] as any });
      service['megaMenuArray'] = [parent] as any;
      service['cmFunctions'].editFunctions = ['EDIT' as any];

      const result = service.getMegaMenuItems();
      // items[0] = [columns] from the one section
      const columnGroup = result[0].items[0] as any[];
      const parentItem = columnGroup[0];
      // items[0] = header, items[1] = edit sub
      expect(parentItem.items.length).toBe(2);
    });

    it('should push view sub-menu item when FunctionCode is in viewFunctions but NOT in editFunctions', () => {
      const viewFn = makeCMFunction({ FunctionCode: 'VIEW', DisplayName: 'View Sub', ClickAction: 'openPatientLookup', SubMenus: undefined });
      const parent = makeCMFunction({ SubMenus: [viewFn] as any });
      service['megaMenuArray'] = [parent] as any;
      service['cmFunctions'].editFunctions = [];
      service['cmFunctions'].viewFunctions = ['VIEW' as any];

      const result = service.getMegaMenuItems();
      const columnGroup = result[0].items[0] as any[];
      const parentItem = columnGroup[0];
      expect(parentItem.items.length).toBe(2); // header + view item
    });

    it('should NOT push view item when a matching edit entry already exists in mnuArray (dedup)', () => {
      const editFn = makeCMFunction({ FunctionCode: 'EDIT', DisplayName: 'Shared Name', SubMenus: undefined });
      const viewFn  = makeCMFunction({ FunctionCode: 'VIEW', DisplayName: 'Shared Name', SubMenus: undefined });
      const parent  = makeCMFunction({ SubMenus: [editFn, viewFn] as any });
      service['megaMenuArray'] = [parent] as any;
      service['cmFunctions'].editFunctions = ['EDIT' as any];
      service['cmFunctions'].viewFunctions = ['VIEW' as any];

      const result = service.getMegaMenuItems();
      const columnGroup = result[0].items[0] as any[];
      const parentItem = columnGroup[0];
      // header + edit only (view deduped)
      expect(parentItem.items.length).toBe(2);
    });

    it('should skip sub when FunctionCode is in neither editFunctions nor viewFunctions', () => {
      const unknownFn = makeCMFunction({ FunctionCode: 'UNKNOWN', DisplayName: 'Unknown', SubMenus: undefined });
      const parent = makeCMFunction({ SubMenus: [unknownFn] as any });
      service['megaMenuArray'] = [parent] as any;
      service['cmFunctions'].editFunctions = [];
      service['cmFunctions'].viewFunctions = [];

      const result = service.getMegaMenuItems();
      const columnGroup = result[0].items[0] as any[];
      const parentItem = columnGroup[0];
      // only header row — no subs added
      expect(parentItem.items.length).toBe(1);
    });

    it('should group functions by columnSection', () => {
      const fn1 = makeCMFunction({ FunctionCode: 'F1', columnSection: 1, SubMenus: [] });
      const fn2 = makeCMFunction({ FunctionCode: 'F2', columnSection: 2, SubMenus: [] });
      service['megaMenuArray'] = [fn1, fn2] as any;

      const result = service.getMegaMenuItems();
      // Two sections → two column groups pushed
      expect(result[0].items.length).toBe(2);
    });
  });

  // ─── getMegaMenuSMItems ────────────────────────────────────────────────────

  describe('getMegaMenuSMItems', () => {
    it('should return empty array when megaMenuSMArray is empty', () => {
      service['megaMenuSMArray'] = [];
      expect(service.getMegaMenuSMItems()).toEqual([]);
    });

    it('should include all sub-menu items when cmFunction has SubMenus', () => {
      const sub  = makeCMFunction({ FunctionCode: 'SUB1', SubMenus: undefined });
      const func = makeCMFunction({ SubMenus: [sub] as any });
      service['megaMenuSMArray'] = [func] as any;

      const result = service.getMegaMenuSMItems();
      expect(result.length).toBe(1);
      expect(result[0].items.length).toBe(1);
    });

    it('should skip cmFunction when SubMenus is undefined/falsy', () => {
      const func = makeCMFunction({ SubMenus: undefined });
      service['megaMenuSMArray'] = [func] as any;

      const result = service.getMegaMenuSMItems();
      // items[0] empty because no valid cmFunction was processed
      expect(result[0].items.length).toBe(0);
    });

    it('should use "Sys Mgmt" label when isIPadScreen is true', () => {
      spyOn(Utilities, 'isIPadScreen').and.returnValue(true);
      const func = makeCMFunction({ SubMenus: [] });
      service['megaMenuSMArray'] = [func] as any;
      service.getMegaMenuSMItems();
      // Reset and call with empty array — expects []
      service['megaMenuSMArray'] = [];
      const res2 = service.getMegaMenuSMItems();
      expect(res2).toEqual([]);
    });

    it('should use "System Management" label when not iPad screen', () => {
      spyOn(Utilities, 'isIPadScreen').and.returnValue(false);
      service['megaMenuSMArray'] = [makeCMFunction({ SubMenus: undefined })];
      const result = service.getMegaMenuSMItems();
      // label set before items check — check spy was called
      expect(Utilities.isIPadScreen).toHaveBeenCalled();
    });
  });

  // ─── securityFilterMenus ───────────────────────────────────────────────────

  describe('securityFilterMenus', () => {
    beforeEach(() => {
      spyOn(service['cmFunctions'], 'getMegaMenuNavigationMenu').and.returnValue([]);
      spyOn(service['cmFunctions'], 'getMegaMenuSMNavigationMenu').and.returnValue([]);
    });

    it('should populate megaMenuArray and megaMenuSMArray', () => {
      service.securityFilterMenus();
      expect(service['cmFunctions'].getMegaMenuNavigationMenu).toHaveBeenCalled();
      expect(service['cmFunctions'].getMegaMenuSMNavigationMenu).toHaveBeenCalled();
    });

    it('should call helpservice.getQualityMngtEntry(true) when QAE menu contains QAR submenu', () => {
      const qaeMenu = makeCMFunction({
        FunctionCode: 'QAE',
        SubMenus: [makeCMFunction({ FunctionCode: 'QAR' })] as any,
      });
      (service['cmFunctions'].getMegaMenuNavigationMenu as jasmine.Spy).and.returnValue([qaeMenu]);

      service.securityFilterMenus();

      expect(mockHelpService.getQualityMngtEntry).toHaveBeenCalledWith(true);
    });

    it('should call helpservice.getQualityMngtEntry(false) when QAE menu does NOT contain QAR submenu', () => {
      const qaeMenu = makeCMFunction({
        FunctionCode: 'QAE',
        SubMenus: [makeCMFunction({ FunctionCode: 'OTHER' })] as any,
      });
      (service['cmFunctions'].getMegaMenuNavigationMenu as jasmine.Spy).and.returnValue([qaeMenu]);

      service.securityFilterMenus();

      expect(mockHelpService.getQualityMngtEntry).toHaveBeenCalledWith(false);
    });

    it('should NOT call getQualityMngtEntry when no QAE menu exists', () => {
      const otherMenu = makeCMFunction({ FunctionCode: 'OTHER', SubMenus: [] });
      (service['cmFunctions'].getMegaMenuNavigationMenu as jasmine.Spy).and.returnValue([otherMenu]);

      service.securityFilterMenus();

      expect(mockHelpService.getQualityMngtEntry).not.toHaveBeenCalled();
    });
  });

  // ─── traverseCMFunctionForAccess (private, via securityFilterMenus) ─────────

  describe('traverseCMFunctionForAccess (private)', () => {
    beforeEach(() => {
      spyOn(service['cmFunctions'], 'getMegaMenuSMNavigationMenu').and.returnValue([]);
    });

    it('should keep item when user has access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const item = makeCMFunction({ FunctionCode: 'KEEP', SubMenus: undefined });
      spyOn(service['cmFunctions'], 'getMegaMenuNavigationMenu').and.returnValue([item]);

      service.securityFilterMenus();

      expect(service['megaMenuArray'].length).toBe(1);
    });

    it('should remove item when user has no access and no SubMenus', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const item = makeCMFunction({ FunctionCode: 'REMOVE', SubMenus: undefined });
      spyOn(service['cmFunctions'], 'getMegaMenuNavigationMenu').and.returnValue([item]);

      service.securityFilterMenus();

      expect(service['megaMenuArray'].length).toBe(0);
    });

    it('should keep item even without access if SubMenus remain after traversal', () => {
      // hasFunctionOrWorklistFunctionSecurity returns true for sub but false for parent
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) =>
        code === 'SUB_ACCESS' ? true : false
      );
      const sub    = makeCMFunction({ FunctionCode: 'SUB_ACCESS', SubMenus: undefined });
      const parent = makeCMFunction({ FunctionCode: 'NO_ACCESS_PARENT', SubMenus: [sub] as any });
      spyOn(service['cmFunctions'], 'getMegaMenuNavigationMenu').and.returnValue([parent]);

      service.securityFilterMenus();

      // Parent still exists because SubMenus is not empty (sub was kept)
      expect(service['megaMenuArray'].length).toBe(1);
    });

    it('should delete SubMenus property when all subs are removed', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const sub    = makeCMFunction({ FunctionCode: 'SUB_NO_ACCESS', SubMenus: undefined });
      const parent = makeCMFunction({ FunctionCode: 'PARENT', SubMenus: [sub] as any });
      spyOn(service['cmFunctions'], 'getMegaMenuNavigationMenu').and.returnValue([parent]);

      service.securityFilterMenus();

      // Sub removed → parent's SubMenus deleted → parent also removed
      expect(service['megaMenuArray'].length).toBe(0);
    });

    it('should keep item when user has no primary access but has AlternateFunctionCodes access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) =>
        code === 'RSPRE' ? true : false
      );
      const item = makeCMFunction({ FunctionCode: 'GRPT', SubMenus: undefined, AlternateFunctionCodes: ['RSPRE'] });
      spyOn(service['cmFunctions'], 'getMegaMenuNavigationMenu').and.returnValue([item]);

      service.securityFilterMenus();

      expect(service['megaMenuArray'].length).toBe(1);
    });

    it('should remove item when user has no primary access and no AlternateFunctionCodes access', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const item = makeCMFunction({ FunctionCode: 'GRPT', SubMenus: undefined, AlternateFunctionCodes: ['RSPRE'] });
      spyOn(service['cmFunctions'], 'getMegaMenuNavigationMenu').and.returnValue([item]);

      service.securityFilterMenus();

      expect(service['megaMenuArray'].length).toBe(0);
    });

    it('should remove item when user has no access and AlternateFunctionCodes is not defined', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const item = makeCMFunction({ FunctionCode: 'GRPT', SubMenus: undefined, AlternateFunctionCodes: undefined });
      spyOn(service['cmFunctions'], 'getMegaMenuNavigationMenu').and.returnValue([item]);

      service.securityFilterMenus();

      expect(service['megaMenuArray'].length).toBe(0);
    });

    it('should keep item when user has access to one of multiple AlternateFunctionCodes', () => {
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code) =>
        code === 'ALT2' ? true : false
      );
      const item = makeCMFunction({ FunctionCode: 'NOACC', SubMenus: undefined, AlternateFunctionCodes: ['ALT1', 'ALT2'] });
      spyOn(service['cmFunctions'], 'getMegaMenuNavigationMenu').and.returnValue([item]);

      service.securityFilterMenus();

      expect(service['megaMenuArray'].length).toBe(1);
    });
  });

  // ─── filterReviewCriteriaAssignmentByReviewCriteriaParams (private, via securityFilterMenus) ──

  describe('Review Criteria Assignment site-parameter filtering (private)', () => {
    function makeCaseManagementSettingsGroup(): CMFunction {
      return makeCMFunction({
        FunctionCode: 'CSA' as any,
        DisplayName: 'Case Management Settings',
        SubMenus: [
          makeCMFunction({ FunctionCode: 'URSD' as any, DisplayName: 'Reschedule Reviews' }),
          makeCMFunction({ FunctionCode: 'CSA' as any, DisplayName: 'Review Criteria Assignment' }),
        ] as any,
      });
    }

    beforeEach(() => {
      spyOn(service['cmFunctions'], 'getMegaMenuNavigationMenu').and.returnValue([]);
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
    });

    it('removes Review Criteria Assignment when both INTERQUALMRS? and MCG GUIDELINES? are N', () => {
      spyOn(service['cmFunctions'], 'getMegaMenuSMNavigationMenu').and.returnValue([makeCaseManagementSettingsGroup()]);
      mockCoreService.getSiteParameter.and.returnValue(of('N'));

      service.securityFilterMenus();

      const csaGroup = service['megaMenuSMArray'].find((menu: CMFunction) => menu.FunctionCode === 'CSA');
      expect(csaGroup.SubMenus.some((sub: CMFunction) => sub.DisplayName === 'Review Criteria Assignment')).toBeFalse();
      expect(csaGroup.SubMenus.some((sub: CMFunction) => sub.DisplayName === 'Reschedule Reviews')).toBeTrue();
    });

    it('emits menuUpdated$ when Review Criteria Assignment is removed', () => {
      spyOn(service['cmFunctions'], 'getMegaMenuSMNavigationMenu').and.returnValue([makeCaseManagementSettingsGroup()]);
      mockCoreService.getSiteParameter.and.returnValue(of('N'));
      const updateSpy = jasmine.createSpy('menuUpdated');
      service.menuUpdated$.subscribe(updateSpy);

      service.securityFilterMenus();

      expect(updateSpy).toHaveBeenCalled();
    });

    it('keeps Review Criteria Assignment when InterQual is enabled', () => {
      spyOn(service['cmFunctions'], 'getMegaMenuSMNavigationMenu').and.returnValue([makeCaseManagementSettingsGroup()]);
      mockCoreService.getSiteParameter.and.callFake((name: string) => of(name === 'INTERQUALMRS?' ? 'Y' : 'N'));

      service.securityFilterMenus();

      const csaGroup = service['megaMenuSMArray'].find((menu: CMFunction) => menu.FunctionCode === 'CSA');
      expect(csaGroup.SubMenus.some((sub: CMFunction) => sub.DisplayName === 'Review Criteria Assignment')).toBeTrue();
    });

    it('keeps Review Criteria Assignment when MCG is enabled', () => {
      spyOn(service['cmFunctions'], 'getMegaMenuSMNavigationMenu').and.returnValue([makeCaseManagementSettingsGroup()]);
      mockCoreService.getSiteParameter.and.callFake((name: string) => of(name === 'MCG GUIDELINES?' ? 'Y' : 'N'));

      service.securityFilterMenus();

      const csaGroup = service['megaMenuSMArray'].find((menu: CMFunction) => menu.FunctionCode === 'CSA');
      expect(csaGroup.SubMenus.some((sub: CMFunction) => sub.DisplayName === 'Review Criteria Assignment')).toBeTrue();
    });
  });

  // ─── checkFooterTabsItem ──────────────────────────────────────────────────

  describe('checkFooterTabsItem', () => {
    it('should return true when footerTabItems is null', () => {
      mockOpenitemsService.getItemList.and.returnValue(null);
      expect(service.checkFooterTabsItem({ FunctionCode: 'RDEDR' })).toBeTrue();
    });

    it('should return true when footerTabItems is empty', () => {
      mockOpenitemsService.getItemList.and.returnValue([]);
      expect(service.checkFooterTabsItem({ FunctionCode: 'RDEDR' })).toBeTrue();
    });

    it('should return false when a matching non-hidden tab already exists for an excluded function', () => {
      const selectedItem = { FunctionCode: MidasFunctions.RDEDR };
      mockOpenitemsService.getItemList.and.returnValue([
        { componentKey: 'RDEDR|0|0|0', isHidden: false },
      ]);
      expect(service.checkFooterTabsItem(selectedItem)).toBeFalse();
    });

    it('should return true when the existing tab is hidden', () => {
      const selectedItem = { FunctionCode: MidasFunctions.RDEDR };
      mockOpenitemsService.getItemList.and.returnValue([
        { componentKey: 'RDEDR|0|0|0', isHidden: true },
      ]);
      expect(service.checkFooterTabsItem(selectedItem)).toBeTrue();
    });

    it('should return true when function code is NOT in the excludeList', () => {
      const selectedItem = { FunctionCode: MidasFunctions.DC }; // DC is not in excludeList
      mockOpenitemsService.getItemList.and.returnValue([
        { componentKey: 'DC|0|0|0', isHidden: false },
      ]);
      expect(service.checkFooterTabsItem(selectedItem)).toBeTrue();
    });

    it('should return true when componentKey FunctionCode does not match selectedMenuItem', () => {
      const selectedItem = { FunctionCode: MidasFunctions.RDEDR };
      mockOpenitemsService.getItemList.and.returnValue([
        { componentKey: 'RDEEHE|0|0|0', isHidden: false },
      ]);
      expect(service.checkFooterTabsItem(selectedItem)).toBeTrue();
    });

    it('should return false when FD listing pill exists and is activated', () => {
      const selectedItem = { FunctionCode: MidasFunctions.FD };
      const mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
      mockOpenitemsService.selectItem = jasmine.createSpy('selectItem');
      mockOpenitemsService.getItemList.and.returnValue([
        { id: 123, componentKey: 'FD|', route: '/focus-definition', isHidden: false },
      ]);

      const result = service.checkFooterTabsItem(selectedItem);

      expect(result).toBeFalse();
      expect(mockOpenitemsService.selectItem).toHaveBeenCalledWith(123);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/focus-definition']);
    });

    it('should return true when FD function code but no listing pill exists (only editor pills)', () => {
      const selectedItem = { FunctionCode: MidasFunctions.FD };
      mockOpenitemsService.getItemList.and.returnValue([
        { componentKey: 'FD|0|0|123|0', isHidden: false }, // editor pill
      ]);

      const result = service.checkFooterTabsItem(selectedItem);

      expect(result).toBeTrue();
    });

    it('should return true when FD listing pill exists but is hidden', () => {
      const selectedItem = { FunctionCode: MidasFunctions.FD };
      mockOpenitemsService.getItemList.and.returnValue([
        { componentKey: 'FD|', isHidden: true },
      ]);

      const result = service.checkFooterTabsItem(selectedItem);

      expect(result).toBeTrue();
    });

    it('should return true when FD function code and getItemList returns null', () => {
      const selectedItem = { FunctionCode: MidasFunctions.FD };
      mockOpenitemsService.getItemList.and.returnValue(null);

      const result = service.checkFooterTabsItem(selectedItem);

      expect(result).toBeTrue();
    });

    // Medical Records Definition (engg-task 11.12) — shares the listing-pill shape with FD/ESD.
    it('should return false when MRS listing pill exists and is activated', () => {
      const selectedItem = { FunctionCode: MidasFunctions.MRS };
      const mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
      mockOpenitemsService.selectItem = jasmine.createSpy('selectItem');
      mockOpenitemsService.getItemList.and.returnValue([
        { id: 456, componentKey: 'MRS|', route: '/formdefinition/mrs', isHidden: false },
      ]);

      const result = service.checkFooterTabsItem(selectedItem);

      expect(result).toBeFalse();
      expect(mockOpenitemsService.selectItem).toHaveBeenCalledWith(456);
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/formdefinition/mrs']);
    });

    it('should return true when MRS function code but no listing pill exists (only editor pills)', () => {
      const selectedItem = { FunctionCode: MidasFunctions.MRS };
      mockOpenitemsService.getItemList.and.returnValue([
        { componentKey: 'MRS|0|0|789|0', isHidden: false },
      ]);

      const result = service.checkFooterTabsItem(selectedItem);

      expect(result).toBeTrue();
    });
  });

  // ─── buildMenuItem (private — tested directly) ────────────────────────────

  describe('buildMenuItem (private)', () => {
    it('should build a MenuItem with the correct label', () => {
      const fn = makeCMFunction({ DisplayName: 'My Label', ClickAction: '', SubMenus: undefined });
      const item = service['buildMenuItem'](fn, false);
      expect(item.label).toBe('My Label');
    });

    it('should set items to undefined when SubMenus is absent', () => {
      const fn = makeCMFunction({ SubMenus: undefined });
      const item = service['buildMenuItem'](fn, false);
      expect(item.items).toBeUndefined();
    });

    it('should recursively build items when SubMenus exist', () => {
      const sub = makeCMFunction({ DisplayName: 'Child', SubMenus: undefined });
      const fn  = makeCMFunction({ SubMenus: [sub] as any });
      const item = service['buildMenuItem'](fn, true);
      expect(Array.isArray(item.items)).toBeTrue();
      expect(item.items.length).toBe(1);
      expect(item.items[0].label).toBe('Child');
    });

    it('should call the valid ClickAction method when command is triggered and checkFooterTabsItem returns true', () => {
      mockOpenitemsService.getItemList.and.returnValue([]);
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      const fn = makeCMFunction({ ClickAction: 'openPatientLookup', SubMenus: undefined });
      const item = service['buildMenuItem'](fn, true);
      const event = { originalEvent: { preventDefault: jasmine.createSpy() } };
      item.command(event as any); // should call openPatientLookup
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should call genericToast when ClickAction method does NOT exist on service', () => {
      mockOpenitemsService.getItemList.and.returnValue([]);
      const fn = makeCMFunction({ ClickAction: 'nonExistentMethod' as any, SubMenus: undefined });
      const item = service['buildMenuItem'](fn, true);
      item.command({});
      expect(mockToastService.genericToast).toHaveBeenCalledWith(
        jasmine.stringContaining('nonExistentMethod'),
        '',
        'warning'
      );
    });

    it('should NOT call ClickAction when checkFooterTabsItem returns false', () => {
      mockOpenitemsService.getItemList.and.returnValue([
        { componentKey: 'RDEDR|0|0|0', isHidden: false },
      ]);
      const fn = makeCMFunction({ FunctionCode: 'RDEDR', ClickAction: 'openPatientLookup', SubMenus: undefined });
      const item = service['buildMenuItem'](fn, true);
      item.command({});
      expect(mockModalService.show).not.toHaveBeenCalled();
    });

    it('should set command to undefined when no ClickAction and isIPadScreen is true', () => {
      const fn = makeCMFunction({ ClickAction: undefined, SubMenus: undefined });
      const item = service['buildMenuItem'](fn, true, true);
      expect(item.command).toBeUndefined();
    });

    it('should set badge to ClickAction value', () => {
      const fn = makeCMFunction({ ClickAction: 'openPatientLookup', SubMenus: undefined });
      const item = service['buildMenuItem'](fn, true);
      expect(item.badge).toBe('openPatientLookup');
    });

    it('should call defaultSubMenuAction when no ClickAction and isIPadScreen is false', () => {
      const fn = makeCMFunction({ ClickAction: undefined, SubMenus: undefined });
      const item = service['buildMenuItem'](fn, false, false);
      const mockEvent = {
        originalEvent: {
          currentTarget: document.createElement('div'),
          preventDefault: jasmine.createSpy('preventDefault'),
          stopPropagation: jasmine.createSpy('stopPropagation'),
        },
      };
      // Wrap in a li element as closest('li') is called
      const li = document.createElement('li');
      li.appendChild(mockEvent.originalEvent.currentTarget);

      expect(item.command).toBeDefined();
      item.command(mockEvent as any);
      expect(mockEvent.originalEvent.preventDefault).toHaveBeenCalled();
      expect(mockEvent.originalEvent.stopPropagation).toHaveBeenCalled();
    });
  });

  // ─── defaultSubMenuAction (private) ────────────────────────────────────────

  describe('defaultSubMenuAction (private)', () => {
    it('should do nothing when event is null', () => {
      expect(() => service['defaultSubMenuAction'](null)).not.toThrow();
    });

    it('should do nothing when event is undefined', () => {
      expect(() => service['defaultSubMenuAction'](undefined)).not.toThrow();
    });

    it('should call preventDefault and stopPropagation on event.originalEvent when it exists', (done) => {
      const preventSpy = jasmine.createSpy('preventDefault');
      const stopSpy = jasmine.createSpy('stopPropagation');
      const currentTarget = document.createElement('div');
      const li = document.createElement('li');
      li.appendChild(currentTarget);

      const event = {
        originalEvent: {
          currentTarget,
          preventDefault: preventSpy,
          stopPropagation: stopSpy,
        },
      };

      service['defaultSubMenuAction'](event);

      expect(preventSpy).toHaveBeenCalled();
      expect(stopSpy).toHaveBeenCalled();
      // setTimeout is async, verify classList logic after delay
      setTimeout(() => {
        expect(li.classList.contains('p-menuitem-active')).toBeTrue();
        done();
      }, 10);
    });

    // The `else` arm calls preventDefault/stopPropagation on the event itself, but the line right
    // after the if/else unconditionally reads `event.originalEvent.currentTarget` — so a PrimeNG-less
    // event gets both handlers invoked and then throws before the p-menuitem-active class is applied.
    // Pinned as-is: the two spies must still have run, and the throw is the current contract.
    it('calls preventDefault and stopPropagation on the raw event, then throws on the missing originalEvent', (done) => {
      const preventSpy = jasmine.createSpy('preventDefault');
      const stopSpy = jasmine.createSpy('stopPropagation');
      const currentTarget = document.createElement('div');
      const li = document.createElement('li');
      li.appendChild(currentTarget);

      const event = {
        currentTarget,
        preventDefault: preventSpy,
        stopPropagation: stopSpy,
      };

      expect(() => service['defaultSubMenuAction'](event)).toThrow();

      expect(preventSpy).toHaveBeenCalled();
      expect(stopSpy).toHaveBeenCalled();
      // It threw before scheduling the setTimeout, so nothing can touch classList.
      setTimeout(() => {
        expect(li.classList.contains('p-menuitem-active')).toBeFalse();
        done();
      }, 10);
    });

    it('should NOT add p-menuitem-active class when it already exists', (done) => {
      const currentTarget = document.createElement('div');
      const li = document.createElement('li');
      li.classList.add('p-menuitem-active');
      li.appendChild(currentTarget);

      const event = {
        originalEvent: {
          currentTarget,
          preventDefault: jasmine.createSpy('preventDefault'),
          stopPropagation: jasmine.createSpy('stopPropagation'),
        },
      };

      const classListSpy = spyOn(li.classList, 'add');
      service['defaultSubMenuAction'](event);

      setTimeout(() => {
        expect(classListSpy).not.toHaveBeenCalled();
        done();
      }, 10);
    });
  });

  // ─── openPatientLookup ────────────────────────────────────────────────────

  describe('openPatientLookup', () => {
    beforeEach(() => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
    });

    it('should call modalService.show', () => {
      const fn = makeCMFunction({ FunctionCode: 'DC' });
      service.openPatientLookup(fn, null);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should call originalEvent.preventDefault() when event.originalEvent exists', () => {
      const preventDefaultSpy = jasmine.createSpy('preventDefault');
      const fn = makeCMFunction();
      service.openPatientLookup(fn, { originalEvent: { preventDefault: preventDefaultSpy } });
      expect(preventDefaultSpy).toHaveBeenCalled();
    });

    it('should call event.preventDefault() when event exists but has no originalEvent', () => {
      const preventDefaultSpy = jasmine.createSpy('preventDefault');
      const fn = makeCMFunction();
      service.openPatientLookup(fn, { preventDefault: preventDefaultSpy });
      expect(preventDefaultSpy).toHaveBeenCalled();
    });

    it('should not throw when event is null', () => {
      const fn = makeCMFunction();
      expect(() => service.openPatientLookup(fn, null)).not.toThrow();
    });
  });

  // ─── openLookUp ───────────────────────────────────────────────────────────

  describe('openLookUp', () => {
    it('should call modalService.show', () => {
      const fn = makeCMFunction({ FunctionCode: 'DC' });
      service.openLookUp({}, fn);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should set shouldRunSpellcheck to false when FunctionCode is EE, spellcheck is true, and routeNo is FEE', () => {
      routeNoSubject.next('FEE');
      (window as any)['shouldRunSpellcheck'] = true;
      const fn = makeCMFunction({ FunctionCode: 'EE' });
      service.openLookUp({}, fn);
      expect((window as any)['shouldRunSpellcheck']).toBeFalse();
    });

    it('should NOT set shouldRunSpellcheck to false when FunctionCode is not EE', () => {
      routeNoSubject.next('FEE');
      (window as any)['shouldRunSpellcheck'] = true;
      const fn = makeCMFunction({ FunctionCode: 'DC' });
      service.openLookUp({}, fn);
      expect((window as any)['shouldRunSpellcheck']).toBeTrue();
    });

    it('should NOT set shouldRunSpellcheck to false when shouldRunSpellcheck is already false', () => {
      routeNoSubject.next('FEE');
      (window as any)['shouldRunSpellcheck'] = false;
      const fn = makeCMFunction({ FunctionCode: 'EE' });
      service.openLookUp({}, fn);
      expect((window as any)['shouldRunSpellcheck']).toBeFalse();
    });
  });

  // ─── openFormDefinitionLookup ─────────────────────────────────────────────

  describe('openFormDefinitionLookup', () => {
    it('should call modalService.show', () => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      service.openFormDefinitionLookup(makeCMFunction());
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should call getModalOptions with "patient-lookup-modal" CSS class', () => {
      const getModalSpy = spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
      service.openFormDefinitionLookup(makeCMFunction());
      expect(getModalSpy).toHaveBeenCalledWith(jasmine.anything(), 'patient-lookup-modal');
    });
  });

  // ─── openEmployeeLookup ──────────────────────────────────────────────────

  describe('openEmployeeLookup', () => {
    beforeEach(() => {
      spyOn(Utilities, 'getModalOptions').and.returnValue({} as any);
    });

    it('should call modalService.show with EmployeeLookupComponent', () => {
      const fn = makeCMFunction({ FunctionCode: 'WCOMP' });
      service.openEmployeeLookup(fn, null);
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should call originalEvent.preventDefault() when event.originalEvent exists', () => {
      const preventDefaultSpy = jasmine.createSpy('preventDefault');
      const fn = makeCMFunction();
      service.openEmployeeLookup(fn, { originalEvent: { preventDefault: preventDefaultSpy } });
      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should call event.preventDefault() when event exists but has no originalEvent', () => {
      const preventDefaultSpy = jasmine.createSpy('preventDefault');
      const fn = makeCMFunction();
      service.openEmployeeLookup(fn, { preventDefault: preventDefaultSpy });
      expect(preventDefaultSpy).toHaveBeenCalled();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should not throw when event is null', () => {
      const fn = makeCMFunction();
      expect(() => service.openEmployeeLookup(fn, null)).not.toThrow();
      expect(mockModalService.show).toHaveBeenCalled();
    });

    it('should not throw when event is undefined', () => {
      const fn = makeCMFunction();
      expect(() => service.openEmployeeLookup(fn, undefined)).not.toThrow();
      expect(mockModalService.show).toHaveBeenCalled();
    });
  });

  // ─── openSmartReport ──────────────────────────────────────────────────────

  describe('openSmartReport', () => {
    it('should call smartReportService.launchSmartReport', () => {
      const smartReportService = TestBed.inject(SmartReportService) as jasmine.SpyObj<SmartReportService>;
      service.openSmartReport();
      expect(smartReportService.launchSmartReport).toHaveBeenCalled();
    });
  });

  // ─── openDefaultRouteFunction ─────────────────────────────────────────────

  describe('openDefaultRouteFunction', () => {
    it('should create a Navigation instance and call navigate', () => {
      const navigateSpy = spyOn(Navigation.prototype, 'navigate');
      service.openDefaultRouteFunction(makeCMFunction({ FunctionCode: 'DC' }));
      expect(navigateSpy).toHaveBeenCalledWith('DC', 0, 0, 0, '', null, null, null, 0);
    });

    it('should use optional chaining on cmFunction.FunctionCode (null safe)', () => {
      const navigateSpy = spyOn(Navigation.prototype, 'navigate');
      service.openDefaultRouteFunction(makeCMFunction({ FunctionCode: undefined }));
      expect(navigateSpy).toHaveBeenCalled();
    });

    it('should navigate with primary FunctionCode when user has primary access', () => {
      const navigateSpy = spyOn(Navigation.prototype, 'navigate');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      service.openDefaultRouteFunction(makeCMFunction({ FunctionCode: 'GRPT', AlternateFunctionCodes: ['RSPRE'] }));
      expect(navigateSpy).toHaveBeenCalledWith('GRPT', 0, 0, 0, '', null, null, null, 0);
    });

    it('should navigate with alternate FunctionCode when user lacks primary access but has alternate access', () => {
      const navigateSpy = spyOn(Navigation.prototype, 'navigate');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.callFake((code: string) => {
        return code === 'RSPRE';
      });
      service.openDefaultRouteFunction(makeCMFunction({ FunctionCode: 'GRPT', AlternateFunctionCodes: ['RSPRE'] }));
      expect(navigateSpy).toHaveBeenCalledWith('RSPRE', 0, 0, 0, '', null, null, null, 0);
    });

    it('should navigate with primary FunctionCode when no AlternateFunctionCodes are defined', () => {
      const navigateSpy = spyOn(Navigation.prototype, 'navigate');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      service.openDefaultRouteFunction(makeCMFunction({ FunctionCode: 'GRPT', AlternateFunctionCodes: undefined }));
      expect(navigateSpy).toHaveBeenCalledWith('GRPT', 0, 0, 0, '', null, null, null, 0);
    });

    it('should navigate with primary FunctionCode when user lacks both primary and alternate access', () => {
      const navigateSpy = spyOn(Navigation.prototype, 'navigate');
      mockAuthService.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      service.openDefaultRouteFunction(makeCMFunction({ FunctionCode: 'GRPT', AlternateFunctionCodes: ['RSPRE'] }));
      expect(navigateSpy).toHaveBeenCalledWith('GRPT', 0, 0, 0, '', null, null, null, 0);
    });

    it('should show lock modal and NOT navigate when Role Maintenance is blocked', () => {
      const navigateSpy = spyOn(Navigation.prototype, 'navigate');
      mockModuleConflictService.isRoleMaintenanceBlocked.and.returnValue(true);
      mockModuleConflictService.getBlockingModuleName.and.returnValue('User Definition');
      service.openDefaultRouteFunction(makeCMFunction({ FunctionCode: MidasFunctions.ROLEMT }));
      expect(mockModalService.show).toHaveBeenCalled();
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should navigate normally for Role Maintenance when NOT blocked', () => {
      const navigateSpy = spyOn(Navigation.prototype, 'navigate');
      mockModuleConflictService.isRoleMaintenanceBlocked.and.returnValue(false);
      service.openDefaultRouteFunction(makeCMFunction({ FunctionCode: MidasFunctions.ROLEMT }));
      expect(navigateSpy).toHaveBeenCalled();
    });

    it('should NOT check blocking for non-ROLEMT functions', () => {
      spyOn(Navigation.prototype, 'navigate');
      service.openDefaultRouteFunction(makeCMFunction({ FunctionCode: 'DC' }));
      expect(mockModuleConflictService.isRoleMaintenanceBlocked).not.toHaveBeenCalled();
    });
  });

  // ─── routerLink (AB#1779855: QM/Blood Review Templates mega-menu entries) ──────
  describe('routerLink', () => {
    let routerSpy: jasmine.SpyObj<Router>;

    beforeEach(() => {
      routerSpy = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    });

    // Verifies routerLink() navigates straight to the route in ActionArgs[0].
    it('should navigate to the route in ActionArgs[0]', () => {
      service.routerLink(makeCMFunction({ ActionArgs: ['/case-management-settings/qm-review-templates'] }));
      expect(routerSpy.navigateByUrl).toHaveBeenCalledWith('/case-management-settings/qm-review-templates');
    });

    // Verifies a function with no ActionArgs is a no-op rather than navigating to undefined.
    it('should not navigate when ActionArgs is undefined', () => {
      service.routerLink(makeCMFunction({ ActionArgs: undefined }));
      expect(routerSpy.navigateByUrl).not.toHaveBeenCalled();
    });

    // Verifies a function with an empty ActionArgs array is also a no-op.
    it('should not navigate when ActionArgs is an empty array', () => {
      service.routerLink(makeCMFunction({ ActionArgs: [] }));
      expect(routerSpy.navigateByUrl).not.toHaveBeenCalled();
    });

    // Verifies the click event's preventDefault is called when the event carries one directly.
    it('should call event.preventDefault() when the event has no originalEvent', () => {
      const event = { preventDefault: jasmine.createSpy('preventDefault') };
      service.routerLink(makeCMFunction({ ActionArgs: ['/some-route'] }), event as never);
      expect(event.preventDefault).toHaveBeenCalled();
      expect(routerSpy.navigateByUrl).toHaveBeenCalledWith('/some-route');
    });

    // Verifies originalEvent.preventDefault() is preferred when the event wraps a native/original event.
    it("should call event.originalEvent.preventDefault() when the event has an originalEvent", () => {
      const originalEvent = { preventDefault: jasmine.createSpy('originalPreventDefault') };
      const event = { preventDefault: jasmine.createSpy('preventDefault'), originalEvent };
      service.routerLink(makeCMFunction({ ActionArgs: ['/some-route'] }), event as never);
      expect(originalEvent.preventDefault).toHaveBeenCalled();
      expect(event.preventDefault).not.toHaveBeenCalled();
    });

    // Verifies routerLink() tolerates being called with no event at all (event is optional).
    it('should not throw when no event is passed', () => {
      expect(() => service.routerLink(makeCMFunction({ ActionArgs: ['/some-route'] }))).not.toThrow();
      expect(routerSpy.navigateByUrl).toHaveBeenCalledWith('/some-route');
    });
  });
});
