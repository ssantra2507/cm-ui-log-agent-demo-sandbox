import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { BehaviorSubject } from 'rxjs';
import { PillEntity } from 'src/cm-model/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { OpenComponent, PillParameter } from './opencomponent';

interface TestPillEntity extends PillEntity {
  testData?: string;
}

class ConcreteOpenComponent extends OpenComponent<TestPillEntity> {
  getDataToStore(): TestPillEntity {
    return { testData: 'test' };
  }
}

class DefaultParamsOpenComponent extends OpenComponent<TestPillEntity> {
  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router
  ) {
    super(openItemsService, modalService, router);
  }
  getDataToStore(): TestPillEntity {
    return { testData: 'test' };
  }
}

describe('OpenComponent', () => {
  let component: ConcreteOpenComponent;
  let openItemsService: jasmine.SpyObj<OpenitemsService>;
  let modalService: jasmine.SpyObj<BsModalService>;
  let router: jasmine.SpyObj<Router>;
  let fieldRulesService: jasmine.SpyObj<FieldRulesService>;
  let sessionStorage: jasmine.SpyObj<SessionStorageService>;
  let showRulesSubject: BehaviorSubject<boolean>;

  beforeEach(() => {
    openItemsService = jasmine.createSpyObj('OpenitemsService', [
      'getItemList',
      'registerItem',
      'setItemRoute',
      'removeItem',
      'getItemIndexByProp',
      'selectItem',
      'getTraversalIndex',
      'getItemProp',
      'getPreviousAvailablePill',
      'setItemName',
      'setItemDescription',
      'setItemDescriptionMod',
      'setItemDescriptionType',
      'setItemRoute',
      'setItemIsDirty',
      'setItemKey',
      'markTraversal',
      'getItem',
    ]);
    openItemsService.accessArray = [];

    modalService = jasmine.createSpyObj('BsModalService', ['show', 'hide', 'getModalsCount']);

    router = jasmine.createSpyObj('Router', ['navigate']);

    showRulesSubject = new BehaviorSubject<boolean>(false);
    fieldRulesService = jasmine.createSpyObj('FieldRulesService', ['setShowRules'], {
      showRules$: showRulesSubject.asObservable(),
    });

    sessionStorage = jasmine.createSpyObj('SessionStorageService', [
      'getItemAsValue',
      'getItemAsString',
      'setItem',
      'removeItem',
    ]);

    component = new ConcreteOpenComponent(
      openItemsService,
      modalService,
      router,
      fieldRulesService,
      sessionStorage
    );
  });

  afterEach(() => {
    component.ngOnDestroy();
  });

  it('should create an instance', () => {
    expect(component).toBeTruthy();
  });

  it('should subscribe to showRules$ when fieldRulesService is provided', () => {
    showRulesSubject.next(true);
    // The private isShowRules should be true now - tested via saveDataToSessionStorage
    expect(component).toBeTruthy();
  });

  it('should not fail when fieldRulesService is null', () => {
    const comp = new ConcreteOpenComponent(openItemsService, modalService, router, null, sessionStorage);
    expect(comp).toBeTruthy();
    comp.ngOnDestroy();
  });

  it('should use default parameter values when fieldRulesService and sessionStorage are not provided', () => {
    const comp = new DefaultParamsOpenComponent(openItemsService, modalService, router);
    expect(comp).toBeTruthy();
    comp.ngOnDestroy();
  });

  describe('ngOnDestroy', () => {
    it('should call subSink.unsubscribe', () => {
      spyOn(component['subSink'], 'unsubscribe');
      component.ngOnDestroy();
      expect(component['subSink'].unsubscribe).toHaveBeenCalled();
    });

    // AB#1799473 - showRules$ wraps a root BehaviorSubject; an untracked subscription kept every destroyed
    // form instance alive.
    it('should release the showRules$ subscription', () => {
      expect(showRulesSubject.observed).toBeTrue();
      component.ngOnDestroy();
      expect(showRulesSubject.observed).toBeFalse();
    });

    it('should release the base-class subscriptions via unsubscribeBaseSubscriptions', () => {
      spyOn(component['baseSubSink'], 'unsubscribe').and.callThrough();
      component.ngOnDestroy();
      expect(component['baseSubSink'].unsubscribe).toHaveBeenCalled();
    });
  });

  describe('unsubscribeBaseSubscriptions', () => {
    it('should release the showRules$ subscription without touching subSink', () => {
      spyOn(component['subSink'], 'unsubscribe');
      component['unsubscribeBaseSubscriptions']();
      expect(showRulesSubject.observed).toBeFalse();
      expect(component['subSink'].unsubscribe).not.toHaveBeenCalled();
    });

    it('should not throw when fieldRulesService was not provided', () => {
      const comp = new ConcreteOpenComponent(openItemsService, modalService, router, null, sessionStorage);
      expect(() => comp['unsubscribeBaseSubscriptions']()).not.toThrow();
      comp.ngOnDestroy();
    });
  });

  describe('getOrInitializePill', () => {
    const params: PillParameter = {
      Name: 'RiskEntry',
      Description: 'Risk Entry',
      Route: '/risk/RE/100/200/300',
      componentKey: 'RE|100|200|300',
    };

    it('should create a home pill if item list is empty and register a new pill', () => {
      openItemsService.getItemList.and.returnValue([]);
      openItemsService.registerItem.and.returnValues(0, 1);
      openItemsService.getItemIndexByProp.and.returnValue(-1);

      const found = component.getOrInitializePill(params);

      expect(found).toBeFalse();
      expect(openItemsService.registerItem).toHaveBeenCalledTimes(2);
      expect(component.footerItemIndex).toBe(1);
    });

    it('should use homePillIndex when parameters.Name is Home', () => {
      const homeParams: PillParameter = {
        Name: 'Home',
        Description: 'Home',
        Route: '/home',
        componentKey: 'Home',
      };
      openItemsService.getItemList.and.returnValue([]);
      openItemsService.registerItem.and.returnValue(0);
      openItemsService.getItemIndexByProp.and.returnValue(-1);

      component.getOrInitializePill(homeParams);

      // pillIndex should be 0 (homePillIndex) and not -1
      expect(openItemsService.selectItem).toHaveBeenCalledWith(0);
    });

    it('should find pill by route', () => {
      openItemsService.getItemList.and.returnValue([{ name: 'existing' } as any]);
      openItemsService.getItemIndexByProp.and.callFake((prop) => {
        if (prop === 'route') return 5;
        return -1;
      });

      const found = component.getOrInitializePill(params);

      expect(found).toBeTrue();
      expect(openItemsService.selectItem).toHaveBeenCalledWith(5);
      expect(component.footerItemIndex).toBe(5);
    });

    it('should find pill by componentKey when not found by route', () => {
      openItemsService.getItemList.and.returnValue([{ name: 'existing' } as any]);
      openItemsService.getItemIndexByProp.and.callFake((prop) => {
        if (prop === 'route') return -1;
        if (prop === 'componentKey') return 3;
        return -1;
      });

      const found = component.getOrInitializePill(params);

      expect(found).toBeTrue();
      expect(openItemsService.selectItem).toHaveBeenCalledWith(3);
    });

    it('should register new pill when neither route nor componentKey found', () => {
      openItemsService.getItemList.and.returnValue([{ name: 'existing' } as any]);
      openItemsService.getItemIndexByProp.and.returnValue(-1);
      openItemsService.registerItem.and.returnValue(7);

      const found = component.getOrInitializePill(params);

      expect(found).toBeFalse();
      expect(openItemsService.registerItem).toHaveBeenCalledWith(
        params.Name,
        params.Description,
        params.Route,
        params.componentKey
      );
      expect(component.footerItemIndex).toBe(7);
    });

    it('should push footerItemIndex to accessArray', () => {
      openItemsService.getItemList.and.returnValue([{ name: 'existing' } as any]);
      openItemsService.getItemIndexByProp.and.returnValue(-1);
      openItemsService.registerItem.and.returnValue(4);

      component.getOrInitializePill(params);

      expect(openItemsService.accessArray).toContain(4);
    });
  });

  describe('openItemKey', () => {
    it('should return correct key format', () => {
      component.footerItemIndex = 5;
      expect(component.openItemKey).toBe('OpenItems|5');
    });
  });

  describe('getStoredData', () => {
    it('should return null when no stored data', () => {
      component.footerItemIndex = 1;
      sessionStorage.getItemAsValue.and.returnValue(null);
      const result = component.getStoredData();
      expect(result).toBeNull();
    });

    it('should return parsed data from session storage', () => {
      component.footerItemIndex = 1;
      const storedData: TestPillEntity = { testData: 'saved', ShowRules: true };
      sessionStorage.getItemAsValue.and.returnValue(storedData);
      sessionStorage.getItemAsString.and.returnValue(null);

      const result = component.getStoredData();

      expect(result.testData).toBe('saved');
      expect(fieldRulesService.setShowRules).toHaveBeenCalledWith(true);
    });

    it('should restore invalidTabAndFields from session storage', () => {
      component.footerItemIndex = 1;
      const storedData: TestPillEntity = { testData: 'saved' };
      sessionStorage.getItemAsValue.and.returnValue(storedData);
      sessionStorage.getItemAsString.and.callFake((key: string) => {
        if (key.endsWith('Tabs')) return JSON.stringify([['General', ['Field1']]]);
        return null;
      });

      const result = component.getStoredData();

      expect(result.invalidTabAndFields).toBeDefined();
      expect(result.invalidTabAndFields instanceof Map).toBeTrue();
    });

    it('should restore moreOrLessButtonStateFlags from session storage', () => {
      component.footerItemIndex = 1;
      const storedData: TestPillEntity = { testData: 'saved' };
      sessionStorage.getItemAsValue.and.returnValue(storedData);
      sessionStorage.getItemAsString.and.callFake((key: string) => {
        if (key.endsWith('More')) return JSON.stringify([['grid1', true]]);
        return null;
      });

      const result = component.getStoredData();

      expect(result.moreOrLessButtonStateFlags).toBeDefined();
      expect(result.moreOrLessButtonStateFlags instanceof Map).toBeTrue();
    });

    it('should not call setShowRules when fieldRulesService is null', () => {
      const comp = new ConcreteOpenComponent(openItemsService, modalService, router, null, sessionStorage);
      comp.footerItemIndex = 1;
      const storedData: TestPillEntity = { testData: 'saved', ShowRules: true };
      sessionStorage.getItemAsValue.and.returnValue(storedData);
      sessionStorage.getItemAsString.and.returnValue(null);

      const result = comp.getStoredData();

      expect(result.testData).toBe('saved');
      comp.ngOnDestroy();
    });

    it('should not call setShowRules when ShowRules is undefined', () => {
      component.footerItemIndex = 1;
      const storedData: TestPillEntity = { testData: 'saved' };
      sessionStorage.getItemAsValue.and.returnValue(storedData);
      sessionStorage.getItemAsString.and.returnValue(null);

      component.getStoredData();

      expect(fieldRulesService.setShowRules).not.toHaveBeenCalled();
    });
  });

  describe('getReturnRoute', () => {
    it('should return traversal route when traversal index > 0', () => {
      component.footerItemIndex = 2;
      openItemsService.getTraversalIndex.and.returnValue(5);
      openItemsService.getItemProp.and.returnValue('/worklist');

      const result = component.getReturnRoute();

      expect(result).toBe('/worklist');
      expect(openItemsService.getItemProp).toHaveBeenCalledWith(5, 'route');
    });

    it('should return last accessed route when no traversal', () => {
      component.footerItemIndex = 2;
      openItemsService.getTraversalIndex.and.returnValue(0);
      openItemsService.getPreviousAvailablePill.and.returnValue(1);
      openItemsService.getItemProp.and.returnValue('/home');

      const result = component.getReturnRoute();

      expect(result).toBe('/home');
    });
  });

  describe('GetLastAccessedRoute', () => {
    it('should return route of previous available pill', () => {
      component.footerItemIndex = 3;
      openItemsService.getPreviousAvailablePill.and.returnValue(2);
      openItemsService.getItemProp.and.returnValue('/previous');

      expect(component.GetLastAccessedRoute()).toBe('/previous');
    });
  });

  describe('updateMyFooter', () => {
    beforeEach(() => {
      component.footerItemIndex = 1;
    });

    it('should return early with empty parameters', () => {
      component.updateMyFooter({});
      expect(openItemsService.setItemName).not.toHaveBeenCalled();
    });

    it('should set name', () => {
      component.updateMyFooter({ name: 'Test' });
      expect(openItemsService.setItemName).toHaveBeenCalledWith(1, 'Test');
    });

    it('should set description', () => {
      component.updateMyFooter({ description: 'Desc' });
      expect(openItemsService.setItemDescription).toHaveBeenCalledWith(1, 'Desc');
    });

    it('should set descriptionMod', () => {
      component.updateMyFooter({ descriptionMod: 'Mod' });
      expect(openItemsService.setItemDescriptionMod).toHaveBeenCalledWith(1, 'Mod');
    });

    it('should set descriptionType', () => {
      component.updateMyFooter({ descriptionType: 'Type' });
      expect(openItemsService.setItemDescriptionType).toHaveBeenCalledWith(1, 'Type');
    });

    it('should select item when selected is true', () => {
      component.updateMyFooter({ selected: true });
      expect(openItemsService.selectItem).toHaveBeenCalledWith(1);
    });

    it('should set route', () => {
      component.updateMyFooter({ route: '/test' });
      expect(openItemsService.setItemRoute).toHaveBeenCalledWith(1, '/test');
    });

    it('should set isDirty', () => {
      component.updateMyFooter({ isDirty: true });
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(1, true);
    });

    it('should call hideSelf when isHidden is true', () => {
      spyOn(component, 'hideSelf');
      component.updateMyFooter({ isHidden: true });
      expect(component.hideSelf).toHaveBeenCalled();
    });

    it('should handle componentKey and remove old pill if different index', () => {
      openItemsService.getItemIndexByProp.and.returnValue(5);
      component.updateMyFooter({ componentKey: 'RE|100|200|300' });
      expect(openItemsService.removeItem).toHaveBeenCalledWith(5);
      expect(sessionStorage.removeItem).toHaveBeenCalledWith('OpenItems|1');
      expect(openItemsService.setItemKey).toHaveBeenCalledWith(1, 'RE|100|200|300');
    });

    it('should not remove old pill if same index', () => {
      openItemsService.getItemIndexByProp.and.returnValue(1);
      component.updateMyFooter({ componentKey: 'RE|100|200|300' });
      expect(openItemsService.removeItem).not.toHaveBeenCalled();
      expect(openItemsService.setItemKey).toHaveBeenCalledWith(1, 'RE|100|200|300');
    });

    it('should not remove old pill if key not found', () => {
      openItemsService.getItemIndexByProp.and.returnValue(-1);
      component.updateMyFooter({ componentKey: 'RE|100|200|300' });
      expect(openItemsService.removeItem).not.toHaveBeenCalled();
      expect(openItemsService.setItemKey).toHaveBeenCalledWith(1, 'RE|100|200|300');
    });
  });

  describe('hideSelf', () => {
    it('should call removeItem on open items service', () => {
      component.footerItemIndex = 3;
      component.hideSelf();
      expect(openItemsService.removeItem).toHaveBeenCalledWith(3);
    });
  });

  describe('purgeSelf', () => {
    it('should remove item and session storage', () => {
      component.footerItemIndex = 2;
      component.purgeSelf();
      expect(openItemsService.removeItem).toHaveBeenCalledWith(2);
      expect(sessionStorage.removeItem).toHaveBeenCalledWith('OpenItems|2');
    });
  });

  describe('markTraversal', () => {
    it('should call markTraversal on service', () => {
      component.footerItemIndex = 4;
      component.markTraversal();
      expect(openItemsService.markTraversal).toHaveBeenCalledWith(4);
    });
  });

  describe('dataLockId', () => {
    it('should return null from base implementation', () => {
      expect(component['dataLockId']).toBeNull();
    });
  });

  describe('getTheDataToStore', () => {
    it('should call getDataToStore', () => {
      spyOn(component, 'getDataToStore').and.returnValue({ testData: 'result' });
      const result = component['getTheDataToStore']();
      expect(result).toEqual({ testData: 'result' });
    });
  });

  describe('saveDataToSessionStorage', () => {
    it('should save data when footerItemIndex is valid', () => {
      component.footerItemIndex = 1;
      spyOn<any>(component, 'getTheDataToStore').and.returnValue({ testData: 'data' });

      component.saveDataToSessionStorage();

      expect(sessionStorage.setItem).toHaveBeenCalled();
    });

    it('should not save when footerItemIndex is -1', () => {
      component.footerItemIndex = -1;
      component.saveDataToSessionStorage();
      expect(sessionStorage.setItem).not.toHaveBeenCalled();
    });

    it('should not save when footerItemIndex is undefined', () => {
      component.footerItemIndex = undefined;
      component.saveDataToSessionStorage();
      expect(sessionStorage.setItem).not.toHaveBeenCalled();
    });

    it('should handle string data', () => {
      component.footerItemIndex = 1;
      spyOn<any>(component, 'getTheDataToStore').and.returnValue('string-data');

      component.saveDataToSessionStorage();

      expect(sessionStorage.setItem).toHaveBeenCalledWith('OpenItems|1', 'string-data');
    });

    it('should set ShowRules and DataLockID on object data', () => {
      component.footerItemIndex = 1;
      const data: TestPillEntity = { testData: 'data' };
      spyOn<any>(component, 'getTheDataToStore').and.returnValue(data);

      component.saveDataToSessionStorage();

      expect(data.ShowRules).toBeDefined();
      expect(data.DataLockID).toBeDefined();
    });

    it('should serialize invalidTabAndFields separately', () => {
      component.footerItemIndex = 1;
      const data: TestPillEntity = {
        testData: 'data',
        invalidTabAndFields: new Map([['General', new Set(['field1'])]]),
      };
      spyOn<any>(component, 'getTheDataToStore').and.returnValue(data);

      component.saveDataToSessionStorage();

      expect(sessionStorage.setItem).toHaveBeenCalledWith('OpenItems|1Tabs', jasmine.any(Array));
    });

    it('should serialize moreOrLessButtonStateFlags separately', () => {
      component.footerItemIndex = 1;
      const data: TestPillEntity = {
        testData: 'data',
        moreOrLessButtonStateFlags: new Map([['grid1', true]]),
      };
      spyOn<any>(component, 'getTheDataToStore').and.returnValue(data);

      component.saveDataToSessionStorage();

      expect(sessionStorage.setItem).toHaveBeenCalledWith('OpenItems|1More', jasmine.any(Array));
    });

    it('should not save when data is null', () => {
      component.footerItemIndex = 1;
      spyOn<any>(component, 'getTheDataToStore').and.returnValue(null);

      component.saveDataToSessionStorage();

      expect(sessionStorage.setItem).not.toHaveBeenCalled();
    });
  });

  describe('handleCriticalError', () => {
    it('should navigate to error page and purge self', () => {
      component.footerItemIndex = 1;
      const error = { message: 'test error' };

      component['handleCriticalError']('TestError', error);

      expect(router.navigate).toHaveBeenCalledWith(
        ['/CriticalError'],
        jasmine.objectContaining({ state: jasmine.any(Object) })
      );
      expect(openItemsService.removeItem).toHaveBeenCalledWith(1);
    });
  });

  describe('closeAllModals', () => {
    it('should hide all open modals', () => {
      modalService.getModalsCount.and.returnValue(3);
      component.closeAllModals();
      expect(modalService.hide).toHaveBeenCalledTimes(3);
      expect(modalService.hide).toHaveBeenCalledWith(1);
      expect(modalService.hide).toHaveBeenCalledWith(2);
      expect(modalService.hide).toHaveBeenCalledWith(3);
    });

    it('should do nothing when no modals are open', () => {
      modalService.getModalsCount.and.returnValue(0);
      component.closeAllModals();
      expect(modalService.hide).not.toHaveBeenCalled();
    });
  });

  // AB#1780054 — a lazy module's own BsModalService is not reached by AuthenticationService.logout().
  describe('closeModalsOnLogout', () => {
    // `hide()` with no id, never `closeAllModals()`'s `hide(1..count)`: modal ids come from a
    // session-wide counter, so guessed ids miss the open modal (reproduced live on 2026-10-15).
    it('hides every modal (no id) once the user is logged out, not via closeAllModals', () => {
      modalService.getModalsCount.and.returnValue(2);
      const closeAll = spyOn(component, 'closeAllModals');
      component['closeModalsOnLogout'](false);
      expect(modalService.hide).toHaveBeenCalledOnceWith();
      expect(closeAll).not.toHaveBeenCalled();
    });

    it('leaves modals alone while the user is still logged in (ordinary navigation)', () => {
      modalService.getModalsCount.and.returnValue(2);
      const closeAll = spyOn(component, 'closeAllModals');
      component['closeModalsOnLogout'](true);
      expect(closeAll).not.toHaveBeenCalled();
      expect(modalService.hide).not.toHaveBeenCalled();
    });

    it('does nothing when logged out with no modal open', () => {
      modalService.getModalsCount.and.returnValue(0);
      const closeAll = spyOn(component, 'closeAllModals');
      component['closeModalsOnLogout'](false);
      expect(closeAll).not.toHaveBeenCalled();
      expect(modalService.hide).not.toHaveBeenCalled();
    });

    it('does not throw without a modal service', () => {
      component['modalService'] = null;
      expect(() => component['closeModalsOnLogout'](false)).not.toThrow();
    });
  });

  describe('initializePageTracking', () => {
    it('should be callable (noop)', () => {
      expect(() => component['initializePageTracking']()).not.toThrow();
    });

    it('should accept optional parameters', () => {
      expect(() => component['initializePageTracking']({ key: 'value' })).not.toThrow();
    });
  });

  describe('saveDataToSessionStorage - String instance', () => {
    it('should handle String object instance data', () => {
      component.footerItemIndex = 1;
      // eslint-disable-next-line no-new-wrappers
      const stringObj = new String('string-object-data');
      spyOn<any>(component, 'getTheDataToStore').and.returnValue(stringObj);

      component.saveDataToSessionStorage();

      expect(sessionStorage.setItem).toHaveBeenCalledWith('OpenItems|1', stringObj as any);
    });

    it('should persist ShowRules as true when fieldRulesService emits true', () => {
      showRulesSubject.next(true);
      component.footerItemIndex = 1;
      const data: TestPillEntity = { testData: 'data' };
      spyOn<any>(component, 'getTheDataToStore').and.returnValue(data);

      component.saveDataToSessionStorage();

      expect(data.ShowRules).toBeTrue();
    });
  });

  describe('updateMyFooter - early return guard', () => {
    it('should return early when this is null and parameters are empty', () => {
      const fn = component.updateMyFooter;
      // Call with null context to hit the dead-code `!this` guard branch
      fn.call(null, {});
      expect(openItemsService.setItemName).not.toHaveBeenCalled();
    });
  });

  describe('updateMyFooter - additional branches', () => {
    beforeEach(() => {
      component.footerItemIndex = 1;
    });

    it('should handle all parameters at once', () => {
      spyOn(component, 'hideSelf');
      openItemsService.getItemIndexByProp.and.returnValue(-1);

      component.updateMyFooter({
        name: 'Name',
        description: 'Desc',
        descriptionMod: 'Mod',
        descriptionType: 'Type',
        route: '/route',
        selected: true,
        isDirty: true,
        isHidden: true,
        componentKey: 'KEY|1|2|3',
      });

      expect(openItemsService.setItemName).toHaveBeenCalledWith(1, 'Name');
      expect(openItemsService.setItemDescription).toHaveBeenCalledWith(1, 'Desc');
      expect(openItemsService.setItemDescriptionMod).toHaveBeenCalledWith(1, 'Mod');
      expect(openItemsService.setItemDescriptionType).toHaveBeenCalledWith(1, 'Type');
      expect(openItemsService.setItemRoute).toHaveBeenCalledWith(1, '/route');
      expect(openItemsService.selectItem).toHaveBeenCalledWith(1);
      expect(openItemsService.setItemIsDirty).toHaveBeenCalledWith(1, true);
      expect(component.hideSelf).toHaveBeenCalled();
      expect(openItemsService.setItemKey).toHaveBeenCalledWith(1, 'KEY|1|2|3');
    });
  });

  describe('getReturnRoute - edge cases', () => {
    it('should return last accessed route when traversal index is negative', () => {
      component.footerItemIndex = 2;
      openItemsService.getTraversalIndex.and.returnValue(-1);
      openItemsService.getPreviousAvailablePill.and.returnValue(0);
      openItemsService.getItemProp.and.returnValue('/home');

      const result = component.getReturnRoute();

      expect(result).toBe('/home');
      expect(openItemsService.getPreviousAvailablePill).toHaveBeenCalledWith(2);
    });
  });

  describe('getStoredData - edge cases', () => {
    it('should restore both invalidTabAndFields and moreOrLessButtonStateFlags together', () => {
      component.footerItemIndex = 1;
      const storedData: TestPillEntity = { testData: 'saved', ShowRules: false };
      sessionStorage.getItemAsValue.and.returnValue(storedData);
      sessionStorage.getItemAsString.and.callFake((key: string) => {
        if (key.endsWith('Tabs')) return JSON.stringify([['Tab1', ['f1']]]);
        if (key.endsWith('More')) return JSON.stringify([['grid1', true]]);
        return null;
      });

      const result = component.getStoredData();

      expect(result.invalidTabAndFields).toBeDefined();
      expect(result.moreOrLessButtonStateFlags).toBeDefined();
      expect(fieldRulesService.setShowRules).toHaveBeenCalledWith(false);
    });
  });
});
