import { TestBed } from '@angular/core/testing';
import { ModuleConflictService } from './module-conflict.service';
import { OpenitemsService } from './openitems.service';
import { CMComponent } from 'src/cm-model/public-api';

describe('ModuleConflictService', () => {
  let service: ModuleConflictService;
  let mockOpenitemsService: any;

  beforeEach(() => {
    mockOpenitemsService = {
      cmItemList: {
        OpenItems: [] as CMComponent[],
      },
    };

    TestBed.configureTestingModule({
      providers: [
        ModuleConflictService,
        { provide: OpenitemsService, useValue: mockOpenitemsService },
      ],
    });
    service = TestBed.inject(ModuleConflictService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('isRoleMaintenanceBlocked', () => {
    it('should return false when no items are open', () => {
      mockOpenitemsService.cmItemList = { OpenItems: [] } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
    });

    it('should return false when cmItemList is null', () => {
      mockOpenitemsService.cmItemList = null as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
    });

    it('should return false when OpenItems is null', () => {
      mockOpenitemsService.cmItemList = { OpenItems: null } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
    });

    it('should return true when User Definition is open', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'USEDFN|123', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeTrue();
    });

    it('should return true when Role Definition is open', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'ROLEDFN|456', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeTrue();
    });

    it('should return true when both User Definition and Role Definition are open', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'USEDFN|123', isHidden: false } as CMComponent,
          { componentKey: 'ROLEDFN|456', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeTrue();
    });

    it('should return false when User Definition is hidden', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'USEDFN|123', isHidden: true } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
    });

    it('should return false when Role Definition is hidden', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'ROLEDFN|456', isHidden: true } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
    });

    it('should return false when other modules are open but not User/Role Definition', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'HOME', isHidden: false } as CMComponent,
          { componentKey: 'DASHBOARD', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
    });

    it('should handle items with null componentKey', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: null, isHidden: false } as any,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
    });

    it('should handle items with undefined componentKey', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: undefined, isHidden: false } as any,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
    });

    it('should return true when componentKey exactly matches USEDFN with no pipe suffix', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'USEDFN', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeTrue();
    });

    it('should return false when componentKey uses dash separator instead of pipe', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'USEDFN-123', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
    });
  });

  describe('isRoleMaintenanceOpen', () => {
    it('should return false when no items are open', () => {
      mockOpenitemsService.cmItemList = { OpenItems: [] } as any;
      expect(service.isRoleMaintenanceOpen()).toBeFalse();
    });

    it('should return false when cmItemList is null', () => {
      mockOpenitemsService.cmItemList = null as any;
      expect(service.isRoleMaintenanceOpen()).toBeFalse();
    });

    it('should return false when OpenItems is null', () => {
      mockOpenitemsService.cmItemList = { OpenItems: null } as any;
      expect(service.isRoleMaintenanceOpen()).toBeFalse();
    });

    it('should return true when Role Maintenance is open', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'ROLEMT', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceOpen()).toBeTrue();
    });

    it('should return false when Role Maintenance is hidden', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'ROLEMT', isHidden: true } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceOpen()).toBeFalse();
    });

    it('should return false when other modules are open but not Role Maintenance', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'HOME', isHidden: false } as CMComponent,
          { componentKey: 'USEDFN|123', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceOpen()).toBeFalse();
    });

    it('should handle items with null componentKey', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: null, isHidden: false } as any,
        ],
      } as any;
      expect(service.isRoleMaintenanceOpen()).toBeFalse();
    });

    it('should handle items with undefined componentKey', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: undefined, isHidden: false } as any,
        ],
      } as any;
      expect(service.isRoleMaintenanceOpen()).toBeFalse();
    });

    it('should match pipe-delimited ROLEMT key', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'ROLEMT|INSTANCE|1', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceOpen()).toBeTrue();
    });
  });

  describe('getBlockingModuleName', () => {
    it('should return null when no items are open', () => {
      mockOpenitemsService.cmItemList = { OpenItems: [] } as any;
      expect(service.getBlockingModuleName()).toBeNull();
    });

    it('should return null when cmItemList is null', () => {
      mockOpenitemsService.cmItemList = null as any;
      expect(service.getBlockingModuleName()).toBeNull();
    });

    it('should return null when OpenItems is null', () => {
      mockOpenitemsService.cmItemList = { OpenItems: null } as any;
      expect(service.getBlockingModuleName()).toBeNull();
    });

    it('should return "User Definition" when User Definition is open', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'USEDFN|123', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.getBlockingModuleName()).toBe('User Definition');
    });

    it('should return "Role Definition" when Role Definition is open', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'ROLEDFN|456', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.getBlockingModuleName()).toBe('Role Definition');
    });

    it('should return "User Definition" when both User Definition and Role Definition are open', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'USEDFN|123', isHidden: false } as CMComponent,
          { componentKey: 'ROLEDFN|456', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.getBlockingModuleName()).toBe('User Definition');
    });

    it('should return null when blocking modules are hidden', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'USEDFN|123', isHidden: true } as CMComponent,
          { componentKey: 'ROLEDFN|456', isHidden: true } as CMComponent,
        ],
      } as any;
      expect(service.getBlockingModuleName()).toBeNull();
    });

    it('should return null when other modules are open but not User/Role Definition', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'HOME', isHidden: false } as CMComponent,
          { componentKey: 'ROLEMT', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.getBlockingModuleName()).toBeNull();
    });

    it('should handle items with null componentKey', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: null, isHidden: false } as any,
        ],
      } as any;
      expect(service.getBlockingModuleName()).toBeNull();
    });

    it('should handle items with undefined componentKey', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: undefined, isHidden: false } as any,
        ],
      } as any;
      expect(service.getBlockingModuleName()).toBeNull();
    });
  });

  describe('INTEGRATION SCENARIOS', () => {
    it('should handle mixed hidden and visible items correctly', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'HOME', isHidden: false } as CMComponent,
          { componentKey: 'USEDFN|123', isHidden: true } as CMComponent,
          { componentKey: 'DASHBOARD', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
      expect(service.getBlockingModuleName()).toBeNull();
    });

    it('should correctly identify blocking scenario with Role Maintenance also open', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [
          { componentKey: 'ROLEMT', isHidden: false } as CMComponent,
          { componentKey: 'USEDFN|123', isHidden: false } as CMComponent,
        ],
      } as any;
      expect(service.isRoleMaintenanceOpen()).toBeTrue();
      expect(service.isRoleMaintenanceBlocked()).toBeTrue();
      expect(service.getBlockingModuleName()).toBe('User Definition');
    });

    it('should handle empty array of OpenItems', () => {
      mockOpenitemsService.cmItemList = { OpenItems: [] } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
      expect(service.isRoleMaintenanceOpen()).toBeFalse();
      expect(service.getBlockingModuleName()).toBeNull();
    });

    it('should handle OpenItems with all null items', () => {
      mockOpenitemsService.cmItemList = {
        OpenItems: [null, null, null] as any[],
      } as any;
      expect(service.isRoleMaintenanceBlocked()).toBeFalse();
      expect(service.isRoleMaintenanceOpen()).toBeFalse();
      expect(service.getBlockingModuleName()).toBeNull();
    });
  });
});
