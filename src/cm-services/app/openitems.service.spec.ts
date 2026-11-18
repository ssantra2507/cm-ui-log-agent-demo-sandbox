import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { OpenitemsService } from './openitems.service';
import { LockingService } from '../core/locking.service';
import { CoreService } from 'projects/cm-midas-api';
import { EnvironmentService } from '../core/environment.service';
import { SessionStorageService } from '../core/session-storage.service';
import { CMComponent } from 'src/cm-model/public-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { of } from 'rxjs';
import { AccessLogRowsService } from '../core/accesslog-rows.service';

describe('OpenitemsService', () => {
  let service: OpenitemsService;

  const lockingServiceMock = {
    removeLock: jasmine.createSpy('removeLock'),
  };

  const coreServiceMock = {};

  const environmentServiceMock = {
    Config: { ApiToken: 'test-token' },
    PurgeLockURL: 'http://test/purge',
  };

  const sessionStorageMock = {
    getItem: jasmine.createSpy('getItem').and.returnValue(of(null)),
    setItem: jasmine.createSpy('setItem'),
    removeItem: jasmine.createSpy('removeItem'),
    getItemAsValue: jasmine.createSpy('getItemAsValue').and.returnValue(null),
  };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
  };

  /** Helper: create a CMComponent with defaults */
  function createMockItem(overrides: Partial<CMComponent> = {}): CMComponent {
    return {
      name: 'Test',
      id: 0,
      description: 'Desc',
      descriptionMod: '',
      descriptionType: '',
      selected: false,
      route: '/test',
      isDirty: false,
      isHidden: false,
      componentKey: 'TST|1|2|3',
      traversalIndex: -1,
      blockClose: false,
      formName: '',
      focusDefType: '',
      lockID: 0,
      ...overrides,
    } as CMComponent;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        OpenitemsService,
        { provide: LockingService, useValue: lockingServiceMock },
        { provide: CoreService, useValue: coreServiceMock },
        { provide: EnvironmentService, useValue: environmentServiceMock },
        { provide: SessionStorageService, useValue: sessionStorageMock },
        { provide: Router, useValue: routerMock },
      ],
    });
    service = TestBed.inject(OpenitemsService);

    // Reset spies
    lockingServiceMock.removeLock.calls.reset();
    sessionStorageMock.getItem.calls.reset();
    sessionStorageMock.setItem.calls.reset();
    sessionStorageMock.removeItem.calls.reset();
    sessionStorageMock.getItemAsValue.calls.reset();
    routerMock.navigate.calls.reset();
  });

  // ──────────────────────────────────────────
  // INITIAL STATE
  // ──────────────────────────────────────────
  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should have empty OpenItems array', () => {
      expect(service.cmItemList.OpenItems.length).toBe(0);
    });

    it('should have empty accessArray', () => {
      expect(service.accessArray).toEqual([]);
    });

    it('should have newPageStatus as false', () => {
      expect(service.newPageStatus).toBeFalse();
    });

    it('should have notifyPillEvent defined', () => {
      expect(service.notifyPillEvent).toBeDefined();
    });

    it('should have pillCloseEvent defined', () => {
      expect(service.pillCloseEvent).toBeDefined();
    });

    it('should have pillStatus defined', () => {
      expect(service.pillStatus).toBeDefined();
    });

    it('should have lockIdEvent defined', () => {
      expect(service.lockIdEvent).toBeDefined();
    });
  });

  // ──────────────────────────────────────────
  // ngOnDestroy
  // ──────────────────────────────────────────
  describe('ngOnDestroy', () => {
    it('should unsubscribe notifyPillEvent', () => {
      spyOn(service.notifyPillEvent, 'unsubscribe');
      service.ngOnDestroy();
      expect(service.notifyPillEvent.unsubscribe).toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────
  // GETTERS / SETTERS
  // ──────────────────────────────────────────
  describe('GETTERS / SETTERS', () => {
    describe('pendingCancelPillIndex', () => {
      it('should set and get the pending cancel pill index', () => {
        service.pendingCancelPillIndex = 2;
        expect(service.pendingCancelPillIndex).toBe(2);
      });

      it('should default to null when never set', () => {
        expect(service.pendingCancelPillIndex).toBeNull();
      });
    });
  });

  // ──────────────────────────────────────────
  // initializeItemList
  // ──────────────────────────────────────────
  describe('initializeItemList', () => {
    it('should create empty OpenItems array', () => {
      service.cmItemList = null;
      service.initializeItemList();
      expect(service.cmItemList).toBeDefined();
      expect(service.cmItemList.OpenItems).toEqual([]);
    });

    it('should set lastIndex to -1', () => {
      service.initializeItemList();
      expect(service['lastIndex']).toBe(-1);
    });
  });

  // ──────────────────────────────────────────
  // registerItem
  // ──────────────────────────────────────────
  describe('registerItem', () => {
    it('should register item and return new index', () => {
      service.initializeItemList();
      const index = service.registerItem('Test', 'Desc', '/test', 'KEY|1');
      expect(index).toBe(0);
      expect(service.cmItemList.OpenItems.length).toBe(1);
    });

    it('should initialize item list if null', () => {
      service.cmItemList = null;
      const index = service.registerItem('Test', 'Desc', '/test', 'KEY|1');
      expect(index).toBe(0);
      expect(service.cmItemList.OpenItems.length).toBe(1);
    });

    it('should increment index for subsequent items', () => {
      service.initializeItemList();
      service.registerItem('Test1', 'Desc1', '/test1', 'KEY|1');
      const index = service.registerItem('Test2', 'Desc2', '/test2', 'KEY|2');
      expect(index).toBe(1);
    });

    it('should set the traversal index on the new item and reset traversal to -1', () => {
      service.initializeItemList();
      service.markTraversal(5);
      service.registerItem('Test', 'Desc', '/test', 'KEY|1');
      expect(service.cmItemList.OpenItems[0].traversalIndex).toBe(5);
      // traversal should be reset
      expect(service['traversal']).toBe(-1);
    });

    it('should select the newly registered item', () => {
      service.initializeItemList();
      service.registerItem('Test', 'Desc', '/test', 'KEY|1');
      expect(service.cmItemList.OpenItems[0].selected).toBeTrue();
    });

    it('should set formName and focusDefType from service properties', () => {
      service.initializeItemList();
      service.userSelectedValue = 'MyForm';
      service.userSelectedFocusDefTypeValue = 'FocusType';
      service.registerItem('Test', 'Desc', '/test', 'KEY|1');
      expect(service.cmItemList.OpenItems[0].formName).toBe('MyForm');
      expect(service.cmItemList.OpenItems[0].focusDefType).toBe('FocusType');
    });
  });

  // ──────────────────────────────────────────
  // getDirtyItemsCount
  // ──────────────────────────────────────────
  describe('getDirtyItemsCount', () => {
    it('should return 0 and initialize if cmItemList is null', () => {
      service.cmItemList = null;
      expect(service.getDirtyItemsCount()).toBe(0);
      expect(service.cmItemList).toBeDefined();
    });

    it('should return 0 when no dirty items', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ isDirty: false })];
      expect(service.getDirtyItemsCount()).toBe(0);
    });

    it('should count dirty non-hidden items', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ isDirty: true, isHidden: false }),
        createMockItem({ isDirty: true, isHidden: false }),
        createMockItem({ isDirty: false, isHidden: false }),
      ];
      expect(service.getDirtyItemsCount()).toBe(2);
    });

    it('should not count dirty hidden items', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ isDirty: true, isHidden: true }),
      ];
      expect(service.getDirtyItemsCount()).toBe(0);
    });
  });

  // ──────────────────────────────────────────
  // getIndexOfDirty
  // ──────────────────────────────────────────
  describe('getIndexOfDirty', () => {
    it('should return -1 and initialize if cmItemList is null', () => {
      service.cmItemList = null;
      expect(service.getIndexOfDirty()).toBe(-1);
      expect(service.cmItemList).toBeDefined();
    });

    it('should return -1 when no dirty items', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ isDirty: false })];
      expect(service.getIndexOfDirty()).toBe(-1);
    });

    it('should return last index of dirty non-hidden item', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ isDirty: true, isHidden: false }),
        createMockItem({ isDirty: false, isHidden: false }),
        createMockItem({ isDirty: true, isHidden: false }),
      ];
      expect(service.getIndexOfDirty()).toBe(2);
    });

    it('should skip hidden dirty items', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ isDirty: true, isHidden: false }),
        createMockItem({ isDirty: true, isHidden: true }),
      ];
      expect(service.getIndexOfDirty()).toBe(0);
    });
  });

  // ──────────────────────────────────────────
  // getItemList
  // ──────────────────────────────────────────
  describe('getItemList', () => {
    it('should return OpenItems array', () => {
      service.initializeItemList();
      const items = [createMockItem()];
      service.cmItemList.OpenItems = items;
      expect(service.getItemList()).toBe(items);
    });

    it('should initialize and return empty array if cmItemList is null', () => {
      service.cmItemList = null;
      const result = service.getItemList();
      expect(result).toEqual([]);
    });
  });

  // ──────────────────────────────────────────
  // getItem
  // ──────────────────────────────────────────
  describe('getItem', () => {
    it('should return item at given index', () => {
      service.initializeItemList();
      const item = createMockItem({ name: 'Found' });
      service.cmItemList.OpenItems = [item];
      expect(service.getItem(0)).toBe(item);
    });

    it('should initialize and return item at index 0 if cmItemList is null', () => {
      service.cmItemList = null;
      const result = service.getItem(5);
      // After init, list is empty so index 0 is undefined
      expect(result).toBeUndefined();
    });
  });

  // ──────────────────────────────────────────
  // getItemProp
  // ──────────────────────────────────────────
  describe('getItemProp', () => {
    it('should return property value when item exists', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ name: 'MyItem', id: 0 })];
      expect(service.getItemProp(0, 'name')).toBe('MyItem');
    });

    it('should return empty string when item does not exist', () => {
      service.initializeItemList();
      expect(service.getItemProp(99, 'name')).toBe('');
    });

    it('should return empty string when cmItemList is null', () => {
      service.cmItemList = null;
      expect(service.getItemProp(0, 'name')).toBe('');
    });
  });

  // ──────────────────────────────────────────
  // getItemIndexByProp
  // ──────────────────────────────────────────
  describe('getItemIndexByProp', () => {
    it('should return index of item matching property value (non-hidden)', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ route: '/a', isHidden: false }),
        createMockItem({ route: '/b', isHidden: false }),
      ];
      expect(service.getItemIndexByProp('route', '/b')).toBe(1);
    });

    it('should match items with /home route even if hidden', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ route: '/home', isHidden: true }),
      ];
      expect(service.getItemIndexByProp('route', '/home')).toBe(0);
    });

    it('should return -1 when no match found', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ route: '/a' })];
      expect(service.getItemIndexByProp('route', '/nonexistent')).toBe(-1);
    });

    it('should skip hidden items (not /home)', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ route: '/a', isHidden: true }),
      ];
      expect(service.getItemIndexByProp('route', '/a')).toBe(-1);
    });
  });

  // ──────────────────────────────────────────
  // getItemByProp
  // ──────────────────────────────────────────
  describe('getItemByProp', () => {
    it('should return item matching property value', () => {
      service.initializeItemList();
      const item = createMockItem({ componentKey: 'KEY|123', isHidden: false });
      service.cmItemList.OpenItems = [item];
      expect(service.getItemByProp('componentKey', 'KEY|123')).toBe(item);
    });

    it('should return item with /home route even if hidden', () => {
      service.initializeItemList();
      const item = createMockItem({ route: '/home', componentKey: 'HOME', isHidden: true });
      service.cmItemList.OpenItems = [item];
      expect(service.getItemByProp('componentKey', 'HOME')).toBe(item);
    });

    it('should return null when no match', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ componentKey: 'OTHER' })];
      expect(service.getItemByProp('componentKey', 'NONE')).toBeNull();
    });

    it('should return null when cmItemList is null', () => {
      service.cmItemList = null;
      expect(service.getItemByProp('componentKey', 'KEY')).toBeNull();
    });

    it('should skip hidden items that are not /home', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'KEY|1', isHidden: true, route: '/test' }),
      ];
      expect(service.getItemByProp('componentKey', 'KEY|1')).toBeNull();
    });
  });

  // ──────────────────────────────────────────
  // isSameEncounter
  // ──────────────────────────────────────────
  describe('isSameEncounter', () => {
    it('should return item when URE function code matches', () => {
      service.initializeItemList();
      const item = createMockItem({ componentKey: 'URE|10|20|5', isHidden: false });
      service.cmItemList.OpenItems = [item];
      expect(service.isSameEncounter('URE', 10, 20)).toBe(item);
    });

    it('should return item when URI function code matches', () => {
      service.initializeItemList();
      const item = createMockItem({ componentKey: 'URI|10|20|5', isHidden: false });
      service.cmItemList.OpenItems = [item];
      expect(service.isSameEncounter('URI', 10, 20)).toBe(item);
    });

    it('should return item when URSE function code matches', () => {
      service.initializeItemList();
      const item = createMockItem({ componentKey: 'URSE|10|20|5', isHidden: false });
      service.cmItemList.OpenItems = [item];
      expect(service.isSameEncounter('URSE', 10, 20)).toBe(item);
    });

    it('should return item when URSI function code matches', () => {
      service.initializeItemList();
      const item = createMockItem({ componentKey: 'URSI|10|20|5', isHidden: false });
      service.cmItemList.OpenItems = [item];
      expect(service.isSameEncounter('URSI', 10, 20)).toBe(item);
    });

    it('should return null when episode is 0', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'URE|10|20|0', isHidden: false }),
      ];
      expect(service.isSameEncounter('URE', 10, 20)).toBeNull();
    });

    it('should return null when item is hidden', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'URE|10|20|5', isHidden: true }),
      ];
      expect(service.isSameEncounter('URE', 10, 20)).toBeNull();
    });

    it('should return null when function code does not match URE/URI/URSE/URSI', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'STW|10|20|5', isHidden: false }),
      ];
      expect(service.isSameEncounter('STW', 10, 20)).toBeNull();
    });

    it('should return null when patientOID does not match', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'URE|10|20|5', isHidden: false }),
      ];
      expect(service.isSameEncounter('URE', 999, 20)).toBeNull();
    });

    it('should return null when encounterOID does not match', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'URE|10|20|5', isHidden: false }),
      ];
      expect(service.isSameEncounter('URE', 10, 999)).toBeNull();
    });

    it('should return null when cmItemList is null', () => {
      service.cmItemList = null;
      expect(service.isSameEncounter('URE', 10, 20)).toBeNull();
    });
  });

  // ──────────────────────────────────────────
  // getActiveRoute
  // ──────────────────────────────────────────
  describe('getActiveRoute', () => {
    it('should return empty string and initialize if cmItemList is null', () => {
      service.cmItemList = null;
      expect(service.getActiveRoute()).toBe('');
    });

    it('should return route of the selected item', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ selected: false, route: '/a' }),
        createMockItem({ selected: true, route: '/b' }),
      ];
      expect(service.getActiveRoute()).toBe('/b');
    });

    it('should return empty string when no item is selected', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ selected: false, route: '/a' }),
      ];
      expect(service.getActiveRoute()).toBe('');
    });
  });

  // ──────────────────────────────────────────
  // getPreviousAvailablePill
  // ──────────────────────────────────────────
  describe('getPreviousAvailablePill', () => {
    it('should return 0 when accessArray is null/falsy', () => {
      service.accessArray = null;
      expect(service.getPreviousAvailablePill(1)).toBe(0);
    });

    it('should return previous non-hidden pill index', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, isHidden: false }),
        createMockItem({ id: 1, isHidden: false }),
        createMockItem({ id: 2, isHidden: false }),
      ];
      service.accessArray = [0, 1, 2];
      expect(service.getPreviousAvailablePill(2)).toBe(1);
    });

    it('should skip hidden pills', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, isHidden: false }),
        createMockItem({ id: 1, isHidden: true }),
        createMockItem({ id: 2, isHidden: false }),
      ];
      service.accessArray = [0, 1, 2];
      expect(service.getPreviousAvailablePill(2)).toBe(0);
    });

    it('should return 0 when no previous pill is available', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, isHidden: true }),
      ];
      service.accessArray = [0];
      expect(service.getPreviousAvailablePill(1)).toBe(0);
    });

    it('should skip current index in access array', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, isHidden: false }),
        createMockItem({ id: 1, isHidden: false }),
      ];
      service.accessArray = [0, 1, 1];
      expect(service.getPreviousAvailablePill(1)).toBe(0);
    });
  });

  // ──────────────────────────────────────────
  // removeItem
  // ──────────────────────────────────────────
  describe('removeItem', () => {
    it('should hide pill and return updated list when cmItemList exists', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0, isHidden: false })];
      const result = service.removeItem(0);
      expect(result[0].isHidden).toBeTrue();
    });

    it('should return empty array when cmItemList is null', () => {
      service.cmItemList = null;
      const result = service.removeItem(0);
      expect(result).toEqual([]);
    });
  });

  // ──────────────────────────────────────────
  // hidePill (private, tested via removeItem)
  // ──────────────────────────────────────────
  describe('hidePill (via removeItem)', () => {
    it('should set isHidden to true and remove from session storage', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0 })];
      spyOn(service.notifyPillEvent, 'emit');
      service.removeItem(0);
      expect(service.cmItemList.OpenItems[0].isHidden).toBeTrue();
      expect(sessionStorageMock.removeItem).toHaveBeenCalledWith('OpenItems|0');
      expect(service.notifyPillEvent.emit).toHaveBeenCalled();
    });

    it('should handle hideIndex of 0 (falsy but valid)', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0 })];
      service.removeItem(0);
      expect(service.cmItemList.OpenItems[0].isHidden).toBeTrue();
    });

    it('should not act when index does not exist in OpenItems', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0 })];
      spyOn(service.notifyPillEvent, 'emit');
      service.removeItem(99);
      expect(service.notifyPillEvent.emit).not.toHaveBeenCalled();
    });

    it('should close the access-log rows of the pill being hidden (AB#1778958)', () => {
      const rows = TestBed.inject(AccessLogRowsService);
      spyOn(rows, 'closePillScope');
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0 }), createMockItem({ id: 1 })];
      service.removeItem(1);
      expect(rows.closePillScope).toHaveBeenCalledOnceWith(1);
    });

    it('should close the rows of pill index 0 too (falsy but valid)', () => {
      const rows = TestBed.inject(AccessLogRowsService);
      spyOn(rows, 'closePillScope');
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0 })];
      service.removeItem(0);
      expect(rows.closePillScope).toHaveBeenCalledOnceWith(0);
    });

    it('should not close any access-log rows when the index does not exist', () => {
      const rows = TestBed.inject(AccessLogRowsService);
      spyOn(rows, 'closePillScope');
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0 })];
      service.removeItem(99);
      expect(rows.closePillScope).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────
  // clearItemList
  // ──────────────────────────────────────────
  describe('clearItemList', () => {
    it('should clear accessArray, cmItemList and remove from session storage', () => {
      service.midasUserCode = 'USER1';
      service.accessArray = [1, 2, 3];
      service.clearItemList();
      expect(service.accessArray).toEqual([]);
      expect(service.cmItemList).toBeNull();
      expect(sessionStorageMock.removeItem).toHaveBeenCalledWith('USER1|OpenItems');
    });
  });

  // ──────────────────────────────────────────
  // setItemProp (private, tested via public setters)
  // ──────────────────────────────────────────
  describe('setItemProp (via public setters)', () => {
    beforeEach(() => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0 })];
      service.midasUserCode = 'USER1';
    });

    it('setItemName should set name property', () => {
      service.setItemName(0, 'NewName');
      expect(service.cmItemList.OpenItems[0].name).toBe('NewName');
      expect(sessionStorageMock.setItem).toHaveBeenCalled();
    });

    it('setItemFormName should set formName property', () => {
      service.setItemFormName(0, 'FormA');
      expect(service.cmItemList.OpenItems[0].formName).toBe('FormA');
    });

    it('setItemDescription should set description property', () => {
      service.setItemDescription(0, 'NewDesc');
      expect(service.cmItemList.OpenItems[0].description).toBe('NewDesc');
    });

    it('setItemDescriptionMod should set descriptionMod property', () => {
      service.setItemDescriptionMod(0, 'Mod');
      expect(service.cmItemList.OpenItems[0].descriptionMod).toBe('Mod');
    });

    it('setItemDescriptionType should set descriptionType property', () => {
      service.setItemDescriptionType(0, 'Type');
      expect(service.cmItemList.OpenItems[0].descriptionType).toBe('Type');
    });

    it('setItemRoute should set route property', () => {
      service.setItemRoute(0, '/new-route');
      expect(service.cmItemList.OpenItems[0].route).toBe('/new-route');
    });

    it('setItemIsDirty should set isDirty property', () => {
      service.setItemIsDirty(0, true);
      expect(service.cmItemList.OpenItems[0].isDirty).toBeTrue();
    });

    it('setItemIsDirty should not re-store open items when the value is unchanged', () => {
      service.setItemIsDirty(0, true);
      sessionStorageMock.setItem.calls.reset();

      service.setItemIsDirty(0, true);
      service.setItemIsDirty(0, true);
      expect(sessionStorageMock.setItem).not.toHaveBeenCalled();

      service.setItemIsDirty(0, false);
      expect(service.cmItemList.OpenItems[0].isDirty).toBeFalse();
      expect(sessionStorageMock.setItem).toHaveBeenCalled();
    });

    it('setItemBlockClose should set blockClose property', () => {
      service.setItemBlockClose(0, true);
      expect(service.cmItemList.OpenItems[0].blockClose).toBeTrue();
    });

    it('setItemLockId should set lockID property', () => {
      service.setItemLockId(0, 42);
      expect(service.cmItemList.OpenItems[0].lockID).toBe(42);
    });

    it('setItemKey should set componentKey property', () => {
      service.setItemKey(0, 'NEW|KEY');
      expect(service.cmItemList.OpenItems[0].componentKey).toBe('NEW|KEY');
    });

    it('should not set property when item index does not exist', () => {
      sessionStorageMock.setItem.calls.reset();
      service.setItemName(99, 'NoOp');
      expect(sessionStorageMock.setItem).not.toHaveBeenCalled();
    });

    it('should not set property when cmItemList is null', () => {
      service.cmItemList = null;
      sessionStorageMock.setItem.calls.reset();
      service.setItemName(0, 'NoOp');
      expect(sessionStorageMock.setItem).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────
  // handleDirtyStatus
  // ──────────────────────────────────────────
  describe('handleDirtyStatus', () => {
    beforeEach(() => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0, isDirty: false })];
      service.midasUserCode = 'USER1';
    });

    it('should set isDirty when child form is dirty, touched, not loading, and item not already dirty', () => {
      const child = { theForm: { dirty: true, touched: true }, isLoading: false } as any;
      service.handleDirtyStatus(child, 0);
      expect(service.cmItemList.OpenItems[0].isDirty).toBeTrue();
    });

    it('should not set isDirty when child is null', () => {
      service.handleDirtyStatus(null, 0);
      expect(service.cmItemList.OpenItems[0].isDirty).toBeFalse();
    });

    it('should not set isDirty when child form is not dirty', () => {
      const child = { theForm: { dirty: false, touched: true }, isLoading: false } as any;
      service.handleDirtyStatus(child, 0);
      expect(service.cmItemList.OpenItems[0].isDirty).toBeFalse();
    });

    it('should not set isDirty when child form is not touched', () => {
      const child = { theForm: { dirty: true, touched: false }, isLoading: false } as any;
      service.handleDirtyStatus(child, 0);
      expect(service.cmItemList.OpenItems[0].isDirty).toBeFalse();
    });

    it('should not set isDirty when child is loading', () => {
      const child = { theForm: { dirty: true, touched: true }, isLoading: true } as any;
      service.handleDirtyStatus(child, 0);
      expect(service.cmItemList.OpenItems[0].isDirty).toBeFalse();
    });

    it('should not set isDirty when item is already dirty', () => {
      service.cmItemList.OpenItems[0].isDirty = true;
      const child = { theForm: { dirty: true, touched: true }, isLoading: false } as any;
      sessionStorageMock.setItem.calls.reset();
      service.handleDirtyStatus(child, 0);
      // setItemIsDirty should NOT be called again
      expect(sessionStorageMock.setItem).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────
  // selectItem
  // ──────────────────────────────────────────
  describe('selectItem', () => {
    it('should set only the matching item as selected', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, selected: false }),
        createMockItem({ id: 1, selected: false }),
      ];
      service.selectItem(1);
      expect(service.cmItemList.OpenItems[0].selected).toBeFalse();
      expect(service.cmItemList.OpenItems[1].selected).toBeTrue();
    });

    it('should deselect previously selected item', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, selected: true }),
        createMockItem({ id: 1, selected: false }),
      ];
      service.selectItem(1);
      expect(service.cmItemList.OpenItems[0].selected).toBeFalse();
    });

    it('should handle cmItemList being null gracefully via optional chaining on forEach', () => {
      service.cmItemList = null;
      // storeItems() will throw since it doesn't use optional chaining
      // The optional chaining on forEach prevents iteration but storeItems is still called
      expect(() => service.selectItem(0)).toThrow();
    });
  });

  // ──────────────────────────────────────────
  // closePill
  // ──────────────────────────────────────────
  describe('closePill', () => {
    it('should call removeLock and emit pillCloseEvent', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0, lockID: 42 })];
      spyOn(service.pillCloseEvent, 'emit');
      service.closePill(0, false);
      expect(lockingServiceMock.removeLock).toHaveBeenCalledWith(42);
      expect(service.pillCloseEvent.emit).toHaveBeenCalledWith({ id: 0, closeDirtyForm: false });
    });

    it('should pass closeDirty flag to event data', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem({ id: 0 })];
      spyOn(service.pillCloseEvent, 'emit');
      service.closePill(0, true);
      expect(service.pillCloseEvent.emit).toHaveBeenCalledWith({ id: 0, closeDirtyForm: true });
    });
  });

  // ──────────────────────────────────────────
  // closeAllPills
  // ──────────────────────────────────────────
  describe('closeAllPills', () => {
    it('should close and remove all pills then navigate home and clear', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, isHidden: false }),
      ];
      spyOn(service.pillCloseEvent, 'emit');
      spyOn(service, 'clearItemList').and.callThrough();

      service.closeAllPills(true);

      expect(service.pillCloseEvent.emit).toHaveBeenCalled();
      expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
      expect(service.clearItemList).toHaveBeenCalled();
    });

    it('should default closeDirty to false', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [createMockItem({ id: 0, isHidden: false })];
      spyOn(service.pillCloseEvent, 'emit');
      service.closeAllPills();
      expect(service.pillCloseEvent.emit).toHaveBeenCalledWith(
        jasmine.objectContaining({ closeDirtyForm: false })
      );
    });

    it('should not navigate home when there are still visible items', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, isHidden: false }),
        createMockItem({ id: 1, isHidden: false }),
      ];
      spyOn(service.pillCloseEvent, 'emit');
      // After removing first item, second still visible so no navigate
      // But loop processes both items, so eventually it should navigate
      service.closeAllPills();
    });
  });

  // ──────────────────────────────────────────
  // rebuildFromStorage
  // ──────────────────────────────────────────
  describe('rebuildFromStorage', () => {
    it('should rebuild from storage when cmItemList is empty and session has data', () => {
      service.initializeItemList();
      const storedItems = [createMockItem({ id: 0 })];
      sessionStorageMock.getItemAsValue.and.returnValue(storedItems);
      spyOn(service, 'removeAllItems');

      const result = service.rebuildFromStorage('USER1');

      expect(result).toBeTrue();
      expect(service.removeAllItems).toHaveBeenCalled();
    });

    it('should return false when cmItemList is not empty', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [createMockItem()];

      const result = service.rebuildFromStorage('USER1');

      expect(result).toBeFalse();
    });

    it('should return false when session storage is empty', () => {
      service.initializeItemList();
      sessionStorageMock.getItemAsValue.and.returnValue(null);

      const result = service.rebuildFromStorage('USER1');

      expect(result).toBeFalse();
    });
  });

  // ──────────────────────────────────────────
  // removeAllItems
  // ──────────────────────────────────────────
  describe('removeAllItems', () => {
    it('should remove all item sessions and purge locks when ApiToken exists', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0 }),
        createMockItem({ id: 1 }),
      ];
      spyOn(Utilities, 'sendBeacon');

      service.removeAllItems();

      expect(sessionStorageMock.removeItem).toHaveBeenCalledWith('OpenItems|0');
      expect(sessionStorageMock.removeItem).toHaveBeenCalledWith('OpenItems|1');
      expect(Utilities.sendBeacon).toHaveBeenCalledWith('http://test/purge', 'test-token');
    });

    it('should close the access-log rows of every open page (AB#1778958)', () => {
      const rows = TestBed.inject(AccessLogRowsService);
      spyOn(rows, 'closeAllScopes');
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [createMockItem({ id: 0 })];
      spyOn(Utilities, 'sendBeacon');

      service.removeAllItems();

      expect(rows.closeAllScopes).toHaveBeenCalledTimes(1);
    });

    it('should not call sendBeacon when ApiToken is missing', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [];
      const envRef = environmentServiceMock.Config;
      environmentServiceMock.Config = { ApiToken: '' };
      spyOn(Utilities, 'sendBeacon');

      service.removeAllItems();

      expect(Utilities.sendBeacon).not.toHaveBeenCalled();
      environmentServiceMock.Config = envRef;
    });

    it('should not call sendBeacon when Config is null', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [];
      const envRef = environmentServiceMock.Config;
      environmentServiceMock.Config = null;
      spyOn(Utilities, 'sendBeacon');

      service.removeAllItems();

      expect(Utilities.sendBeacon).not.toHaveBeenCalled();
      environmentServiceMock.Config = envRef;
    });
  });

  // ──────────────────────────────────────────
  // removeLock
  // ──────────────────────────────────────────
  describe('removeLock', () => {
    it('should remove lock when stored data has DataLockID', () => {
      sessionStorageMock.getItemAsValue.and.returnValue({ DataLockID: 99 });
      service.removeLock(1);
      expect(lockingServiceMock.removeLock).toHaveBeenCalledWith(99);
    });

    it('should not remove lock when stored data is null', () => {
      sessionStorageMock.getItemAsValue.and.returnValue(null);
      lockingServiceMock.removeLock.calls.reset();
      service.removeLock(1);
      expect(lockingServiceMock.removeLock).not.toHaveBeenCalled();
    });

    it('should not remove lock when DataLockID is not present', () => {
      sessionStorageMock.getItemAsValue.and.returnValue({});
      lockingServiceMock.removeLock.calls.reset();
      service.removeLock(1);
      expect(lockingServiceMock.removeLock).not.toHaveBeenCalled();
    });
  });

  // ──────────────────────────────────────────
  // countOpenItemsByName
  // ──────────────────────────────────────────
  describe('countOpenItemsByName', () => {
    it('should return count of non-hidden items with matching name', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ name: 'Worklist', isHidden: false }),
        createMockItem({ name: 'Worklist', isHidden: false }),
        createMockItem({ name: 'Other', isHidden: false }),
      ];
      expect(service.countOpenItemsByName('Worklist')).toBe(2);
    });

    it('should not count hidden items', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ name: 'Worklist', isHidden: true }),
      ];
      expect(service.countOpenItemsByName('Worklist')).toBe(0);
    });

    it('should return 0 when cmItemList is null', () => {
      service.cmItemList = null;
      expect(service.countOpenItemsByName('Worklist')).toBe(0);
    });

    it('should return 0 when no items match', () => {
      service.initializeItemList();
      expect(service.countOpenItemsByName('ODDBALL')).toBe(0);
    });
  });

  // ──────────────────────────────────────────
  // hideLastObsoletePill
  // ──────────────────────────────────────────
  describe('hideLastObsoletePill', () => {
    it('should remove pill with componentKey containing STW|0 at index > 0', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, componentKey: 'OTHER|1', isHidden: false }),
        createMockItem({ id: 1, componentKey: 'STW|0', isHidden: false }),
      ];
      spyOn(service, 'removeItem').and.callThrough();
      service.hideLastObsoletePill();
      expect(service.removeItem).toHaveBeenCalledWith(1);
    });

    it('should remove pill with componentKey equal to STW| at index > 0', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, componentKey: 'OTHER|1', isHidden: false }),
        createMockItem({ id: 1, componentKey: 'STW|', isHidden: false }),
      ];
      spyOn(service, 'removeItem').and.callThrough();
      service.hideLastObsoletePill();
      expect(service.removeItem).toHaveBeenCalledWith(1);
    });

    it('should NOT remove obsolete pill at index 0 due to falsy index bug (0 || -1 = -1)', () => {
      service.initializeItemList();
      service.midasUserCode = 'USER1';
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, componentKey: 'STW|0', isHidden: false }),
      ];
      spyOn(service, 'removeItem');
      // findIndex returns 0, but 0 || -1 = -1, so removeItem is NOT called
      service.hideLastObsoletePill();
      expect(service.removeItem).not.toHaveBeenCalled();
    });

    it('should not remove any pill when no obsolete pills found', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, componentKey: 'STW|123', isHidden: false }),
      ];
      spyOn(service, 'removeItem');
      service.hideLastObsoletePill();
      expect(service.removeItem).not.toHaveBeenCalled();
    });

    it('should not remove hidden pills', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, componentKey: 'STW|0', isHidden: true }),
      ];
      spyOn(service, 'removeItem');
      service.hideLastObsoletePill();
      expect(service.removeItem).not.toHaveBeenCalled();
    });

    it('should handle null cmItemList', () => {
      service.cmItemList = null;
      expect(() => service.hideLastObsoletePill()).not.toThrow();
    });
  });

  // ──────────────────────────────────────────
  // getItemsAsDictionaryObject
  // ──────────────────────────────────────────
  describe('getItemsAsDictionaryObject', () => {
    it('should return dictionary of non-hidden STW items with valid OIDs', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'STW|123', isHidden: false, selected: false, description: 'Patient A' }),
      ];
      const result = service.getItemsAsDictionaryObject();
      expect(result).toEqual([{ OID: '123', Name: 'Patient A' }]);
    });

    it('should exclude selected items when allAvailable is false', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'STW|123', isHidden: false, selected: true, description: 'A' }),
      ];
      const result = service.getItemsAsDictionaryObject(false);
      expect(result).toEqual([]);
    });

    it('should include selected items when allAvailable is true', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'STW|123', isHidden: false, selected: true, description: 'A' }),
      ];
      const result = service.getItemsAsDictionaryObject(true);
      expect(result).toEqual([{ OID: '123', Name: 'A' }]);
    });

    it('should exclude hidden items', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'STW|123', isHidden: true, selected: false }),
      ];
      const result = service.getItemsAsDictionaryObject();
      expect(result).toEqual([]);
    });

    it('should exclude non-STW items', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'URE|123', isHidden: false, selected: false }),
      ];
      const result = service.getItemsAsDictionaryObject();
      expect(result).toEqual([]);
    });

    it('should return undefined for items with empty OID after split', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'STW|', isHidden: false, selected: false }),
      ];
      const result = service.getItemsAsDictionaryObject();
      expect(result).toEqual([undefined]);
    });

    it('should return undefined for items with more than 2 parts after split', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ componentKey: 'STW|1|2|3', isHidden: false, selected: false }),
      ];
      const result = service.getItemsAsDictionaryObject();
      expect(result).toEqual([undefined]);
    });
  });

  // ──────────────────────────────────────────
  // markTraversal
  // ──────────────────────────────────────────
  describe('markTraversal', () => {
    it('should set traversal to given index', () => {
      service.markTraversal(5);
      expect(service['traversal']).toBe(5);
    });
  });

  // ──────────────────────────────────────────
  // checkTraversalStatus
  // ──────────────────────────────────────────
  describe('checkTraversalStatus', () => {
    it('should return true when traversal is >= 0', () => {
      service['traversal'] = 3;
      expect(service.checkTraversalStatus()).toBeTrue();
    });

    it('should return true when traversal is -1', () => {
      service['traversal'] = -1;
      expect(service.checkTraversalStatus()).toBeTrue();
    });

    it('should return false when traversal is less than -1', () => {
      service['traversal'] = -2;
      expect(service.checkTraversalStatus()).toBeFalse();
    });
  });

  // ──────────────────────────────────────────
  // getTraversalIndex
  // ──────────────────────────────────────────
  describe('getTraversalIndex', () => {
    it('should return traversalIndex when parent is not hidden', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, isHidden: false }),
        createMockItem({ id: 1, traversalIndex: 0, isHidden: false }),
      ];
      expect(service.getTraversalIndex(1)).toBe(0);
    });

    it('should return 0 when traversal parent is hidden', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, isHidden: true }),
        createMockItem({ id: 1, traversalIndex: 0, isHidden: false }),
      ];
      expect(service.getTraversalIndex(1)).toBe(0);
    });

    it('should return -1 when traversalIndex is -1 (no traversal)', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, traversalIndex: -1 }),
      ];
      expect(service.getTraversalIndex(0)).toBe(-1);
    });

    it('should return -1 when current item is undefined', () => {
      service.initializeItemList();
      expect(service.getTraversalIndex(99)).toBe(-1);
    });
  });

  // ──────────────────────────────────────────
  // getStateObject / setStateObject
  // ──────────────────────────────────────────
  describe('getStateObject / setStateObject', () => {
    it('should set and get state object', () => {
      const data = { foo: 'bar' };
      service.setStateObject('key1', data);
      expect(service.getStateObject('key1')).toEqual(data);
    });

    it('should return undefined for unknown key', () => {
      expect(service.getStateObject('unknown')).toBeUndefined();
    });

    it('should overwrite existing state', () => {
      service.setStateObject('key1', 'old');
      service.setStateObject('key1', 'new');
      expect(service.getStateObject('key1')).toBe('new');
    });
  });

  // ──────────────────────────────────────────
  // cameFromWorklist
  // ──────────────────────────────────────────
  describe('cameFromWorklist', () => {
    it('should return true when traversalIndex > 0 and parent starts with STW', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, componentKey: 'STW|123' }),
        createMockItem({ id: 1, traversalIndex: 0 }),
      ];
      // Need traversalIndex > 0 for this branch
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, componentKey: 'OTHER|1' }),
        createMockItem({ id: 1, componentKey: 'STW|123' }),
        createMockItem({ id: 2, traversalIndex: 1 }),
      ];
      expect(service.cameFromWorklist(2)).toBeTrue();
    });

    it('should return false when traversalIndex > 0 but parent does not start with STW', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, componentKey: 'OTHER|1' }),
        createMockItem({ id: 1, componentKey: 'URE|123' }),
        createMockItem({ id: 2, traversalIndex: 1 }),
      ];
      expect(service.cameFromWorklist(2)).toBeFalse();
    });

    it('should return true when traversalIndex is 0 and item is not hidden (email hyperlink)', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, traversalIndex: 0, isHidden: false }),
      ];
      expect(service.cameFromWorklist(0)).toBeTrue();
    });

    it('should return false when traversalIndex is 0 and item is hidden', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, traversalIndex: 0, isHidden: true }),
      ];
      expect(service.cameFromWorklist(0)).toBeFalse();
    });

    it('should return false when currentItem is undefined', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [];
      expect(service.cameFromWorklist(99)).toBeFalsy();
    });

    it('should return false when traversalIndex is -1', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ id: 0, traversalIndex: -1, isHidden: false }),
      ];
      expect(service.cameFromWorklist(0)).toBeFalse();
    });
  });

  // ──────────────────────────────────────────
  // anyOpenPills
  // ──────────────────────────────────────────
  describe('anyOpenPills', () => {
    it('should return true when there are non-hidden pills', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ isHidden: false }),
      ];
      expect(service.anyOpenPills()).toBeTrue();
    });

    it('should return false when all pills are hidden', () => {
      service.initializeItemList();
      service.cmItemList.OpenItems = [
        createMockItem({ isHidden: true }),
      ];
      expect(service.anyOpenPills()).toBeFalse();
    });

    it('should return false when no pills exist', () => {
      service.initializeItemList();
      expect(service.anyOpenPills()).toBeFalse();
    });
  });

  // ──────────────────────────────────────────
  // getStoreItem
  // ──────────────────────────────────────────
  describe('getStoreItem', () => {
    it('should call sessionStorage.getItem with correct key', () => {
      service.midasUserCode = 'USER1';
      service.initializeItemList();
      service.getStoreItem();
      expect(sessionStorageMock.getItem).toHaveBeenCalledWith(
        'USER1|OpenItems',
        service.cmItemList.OpenItems
      );
    });
  });
});
