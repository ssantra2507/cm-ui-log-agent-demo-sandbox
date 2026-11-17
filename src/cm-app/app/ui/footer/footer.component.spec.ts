import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subject } from 'rxjs';
import { FooterComponent } from './footer.component';
import { AuthenticationService, OpenitemsService, LockRelease } from 'src/cm-services/public-api';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { NavigatePillsService } from 'src/cm-services/app/navigate-pills.service';
import { CMComponent } from 'src/cm-model/public-api';

function buildItem(overrides: Partial<CMComponent> = {}): CMComponent {
  return {
    name: 'Test',
    id: 0,
    description: 'desc',
    descriptionMod: '',
    descriptionType: '',
    selected: false,
    route: '/worklist',
    isDirty: false,
    isHidden: false,
    componentKey: 'WL|1|2|3',
    traversalIndex: -1,
    blockClose: false,
    ...overrides,
  };
}

describe('FooterComponent', () => {
  let component: FooterComponent;
  let fixture: ComponentFixture<FooterComponent>;

  const pillStatusSubject = new Subject<LockRelease>();
  const lockIdEventSubject = new Subject<number[]>();

  const openitemsServiceMock = {
    getItemList: jasmine.createSpy('getItemList').and.returnValue([]),
    pillStatus: pillStatusSubject.asObservable(),
    lockIdEvent: lockIdEventSubject,
    getItemProp: jasmine.createSpy('getItemProp').and.returnValue(false),
    selectItem: jasmine.createSpy('selectItem'),
    getItem: jasmine.createSpy('getItem').and.returnValue(buildItem()),
    closePill: jasmine.createSpy('closePill'),
    removeItem: jasmine.createSpy('removeItem').and.returnValue([]),
    removeLock: jasmine.createSpy('removeLock'),
  };

  const routerMock = {
    navigate: jasmine.createSpy('navigate'),
  };

  const authServiceMock = {
    Config: {
      DBServerName: 'TestServer',
    },
  };

  const modalServiceMock = {
    getModalsCount: jasmine.createSpy('getModalsCount').and.returnValue(0),
  };

  const sessionStorageMock = {
    removeItem: jasmine.createSpy('removeItem'),
  };

  const navigatePillsServiceMock = {
    fromNewReview: false,
  };

  beforeEach(async () => {
    // Reset spies
    openitemsServiceMock.getItemList.calls.reset();
    openitemsServiceMock.getItemList.and.returnValue([]);
    openitemsServiceMock.getItemProp.calls.reset();
    openitemsServiceMock.getItemProp.and.returnValue(false);
    openitemsServiceMock.selectItem.calls.reset();
    openitemsServiceMock.getItem.calls.reset();
    openitemsServiceMock.getItem.and.returnValue(buildItem());
    openitemsServiceMock.closePill.calls.reset();
    openitemsServiceMock.removeItem.calls.reset();
    openitemsServiceMock.removeItem.and.returnValue([]);
    openitemsServiceMock.removeLock.calls.reset();
    routerMock.navigate.calls.reset();
    modalServiceMock.getModalsCount.calls.reset();
    modalServiceMock.getModalsCount.and.returnValue(0);
    sessionStorageMock.removeItem.calls.reset();
    navigatePillsServiceMock.fromNewReview = false;

    await TestBed.configureTestingModule({
      declarations: [FooterComponent],
      providers: [
        { provide: Router, useValue: routerMock },
        { provide: OpenitemsService, useValue: openitemsServiceMock },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: BsModalService, useValue: modalServiceMock },
        { provide: SessionStorageService, useValue: sessionStorageMock },
        { provide: NavigatePillsService, useValue: navigatePillsServiceMock },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(FooterComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // ============================================================
  // INITIAL STATE
  // ============================================================
  describe('INITIAL STATE', () => {
    it('should initialize openitems from service', () => {
      expect(openitemsServiceMock.getItemList).toHaveBeenCalled();
      expect(component.openitems).toEqual([]);
    });

    it('should set server from Config', () => {
      expect(component.server).toBe('TestServer');
    });

    it('should set namespace from Config', () => {
      expect(component.namespace).toBe('TestServer');
    });

    it('should set version from Config', () => {
      expect(component.version).toBe('TestServer');
    });

    it('should have route as undefined initially', () => {
      expect(component.route).toBeUndefined();
    });

    it('should have lockIdArray as undefined initially', () => {
      expect(component.lockIdArray).toBeUndefined();
    });
  });

  // ============================================================
  // ngOnInit
  // ============================================================
  describe('ngOnInit', () => {
    it('should subscribe to pillStatus and update route and lockIdArray', () => {
      component.ngOnInit();
      pillStatusSubject.next({ route: '/worklist', lockIdArray: [1, 2, 3] } as LockRelease);
      expect(component.route).toBe('/worklist');
      expect(component.lockIdArray).toEqual([1, 2, 3]);
    });

    it('should update on subsequent emissions', () => {
      component.ngOnInit();
      pillStatusSubject.next({ route: '/home', lockIdArray: [10] } as LockRelease);
      expect(component.route).toBe('/home');
      expect(component.lockIdArray).toEqual([10]);

      pillStatusSubject.next({ route: '/worklist', lockIdArray: [20, 30] } as LockRelease);
      expect(component.route).toBe('/worklist');
      expect(component.lockIdArray).toEqual([20, 30]);
    });
  });

  // ============================================================
  // getItemList
  // ============================================================
  describe('getItemList', () => {
    it('should return only visible (non-hidden) items', () => {
      const items = [
        buildItem({ id: 0, isHidden: false }),
        buildItem({ id: 1, isHidden: true }),
        buildItem({ id: 2, isHidden: false }),
      ];
      openitemsServiceMock.getItemList.and.returnValue(items);
      const result = component.getItemList();
      expect(result.length).toBe(2);
      expect(result[0].id).toBe(0);
      expect(result[1].id).toBe(2);
    });

    it('should filter out null/undefined elements', () => {
      const items = [buildItem({ id: 0 }), null, undefined];
      openitemsServiceMock.getItemList.and.returnValue(items);
      const result = component.getItemList();
      expect(result.length).toBe(1);
    });

    it('should return empty array when all items are hidden', () => {
      const items = [buildItem({ id: 0, isHidden: true })];
      openitemsServiceMock.getItemList.and.returnValue(items);
      const result = component.getItemList();
      expect(result.length).toBe(0);
    });

    it('should return empty array when no items', () => {
      openitemsServiceMock.getItemList.and.returnValue([]);
      const result = component.getItemList();
      expect(result.length).toBe(0);
    });

    it('should update component openitems', () => {
      const items = [buildItem({ id: 0 })];
      openitemsServiceMock.getItemList.and.returnValue(items);
      component.getItemList();
      expect(component.openitems).toBe(items);
    });
  });

  // ============================================================
  // getDirtyStatusOfPill
  // ============================================================
  describe('getDirtyStatusOfPill', () => {
    it('should return true when pill is dirty', () => {
      openitemsServiceMock.getItemProp.and.returnValue(true);
      expect(component.getDirtyStatusOfPill(1)).toBeTrue();
      expect(openitemsServiceMock.getItemProp).toHaveBeenCalledWith(1, 'isDirty');
    });

    it('should return false when pill is not dirty', () => {
      openitemsServiceMock.getItemProp.and.returnValue(false);
      expect(component.getDirtyStatusOfPill(2)).toBeFalse();
      expect(openitemsServiceMock.getItemProp).toHaveBeenCalledWith(2, 'isDirty');
    });
  });

  // ============================================================
  // pillClick
  // ============================================================
  describe('pillClick', () => {
    it('should select and navigate when item id matches index and not selected', () => {
      const item = buildItem({ id: 1, selected: false, route: '/worklist' });
      component.openitems = [null, item];
      openitemsServiceMock.getItemProp.and.returnValue('/worklist');
      component.pillClick(1);
      expect(openitemsServiceMock.selectItem).toHaveBeenCalledWith(1);
      expect(routerMock.navigate).toHaveBeenCalledWith(['/worklist']);
      expect(navigatePillsServiceMock.fromNewReview).toBeFalse();
    });

    it('should NOT select when item is already selected', () => {
      const item = buildItem({ id: 0, selected: true });
      component.openitems = [item];
      component.pillClick(0);
      expect(openitemsServiceMock.selectItem).not.toHaveBeenCalled();
      expect(routerMock.navigate).not.toHaveBeenCalled();
    });

    it('should NOT select when item id does not match index', () => {
      const item = buildItem({ id: 5, selected: false });
      component.openitems = [item];
      component.pillClick(0);
      expect(openitemsServiceMock.selectItem).not.toHaveBeenCalled();
    });

    it('should NOT select when openitems[index] is null/undefined', () => {
      component.openitems = [null];
      component.pillClick(0);
      expect(openitemsServiceMock.selectItem).not.toHaveBeenCalled();
    });

    it('should set fromNewReview to false on navigation', () => {
      navigatePillsServiceMock.fromNewReview = true;
      const item = buildItem({ id: 0, selected: false });
      component.openitems = [item];
      openitemsServiceMock.getItemProp.and.returnValue('/route');
      component.pillClick(0);
      expect(navigatePillsServiceMock.fromNewReview).toBeFalse();
    });
  });

  // ============================================================
  // pillClose
  // ============================================================
  describe('pillClose', () => {
    it('should do nothing when a modal is already open', () => {
      modalServiceMock.getModalsCount.and.returnValue(1);
      component.pillClose(0);
      expect(openitemsServiceMock.getItem).not.toHaveBeenCalled();
    });

    it('should do nothing when item has blockClose=true', () => {
      const item = buildItem({ blockClose: true, selected: false });
      openitemsServiceMock.getItem.and.returnValue(item);
      component.pillClose(0);
      expect(openitemsServiceMock.closePill).not.toHaveBeenCalled();
    });

    it('should emit lockIdEvent when route matches item route', () => {
      component.route = '/worklist';
      component.lockIdArray = [1, 2];
      const item = buildItem({ route: '/worklist', selected: true });
      openitemsServiceMock.getItem.and.returnValue(item);
      spyOn(lockIdEventSubject, 'next');
      component.pillClose(0);
      expect(lockIdEventSubject.next).toHaveBeenCalledWith([1, 2]);
    });

    it('should NOT emit lockIdEvent when route does not match', () => {
      component.route = '/home';
      const item = buildItem({ route: '/worklist', selected: true });
      openitemsServiceMock.getItem.and.returnValue(item);
      spyOn(lockIdEventSubject, 'next');
      component.pillClose(0);
      expect(lockIdEventSubject.next).not.toHaveBeenCalled();
    });

    it('should call closePill when item is selected', () => {
      const item = buildItem({ selected: true });
      openitemsServiceMock.getItem.and.returnValue(item);
      component.pillClose(0);
      expect(openitemsServiceMock.closePill).toHaveBeenCalledWith(0);
    });

    it('should NOT call removeItem when item is selected (no RemovePill)', () => {
      const item = buildItem({ selected: true });
      openitemsServiceMock.getItem.and.returnValue(item);
      component.pillClose(0);
      expect(openitemsServiceMock.removeItem).not.toHaveBeenCalled();
    });

    describe('when item is NOT selected', () => {
      it('should closePill and pillClick when pill is dirty', () => {
        const item = buildItem({ id: 0, selected: false });
        openitemsServiceMock.getItem.and.returnValue(item);
        openitemsServiceMock.getItemProp.and.returnValue(true); // isDirty
        component.openitems = [item];
        component.pillClose(0);
        expect(openitemsServiceMock.closePill).toHaveBeenCalledWith(0);
        // pillClick is called but item.selected is false and id matches, so selectItem called
        expect(openitemsServiceMock.selectItem).toHaveBeenCalledWith(0);
      });

      it('should NOT call closePill a second time or RemovePill when dirty (closeOK=false)', () => {
        const item = buildItem({ id: 0, selected: false });
        openitemsServiceMock.getItem.and.returnValue(item);
        openitemsServiceMock.getItemProp.and.returnValue(true); // isDirty
        component.openitems = [item];
        component.pillClose(0);
        // closePill called once from the dirty branch, NOT from the closeOK branch
        expect(openitemsServiceMock.closePill).toHaveBeenCalledTimes(1);
        expect(openitemsServiceMock.removeItem).not.toHaveBeenCalled();
      });

      it('should removeLock, closePill, and RemovePill when NOT dirty', () => {
        const item = buildItem({ id: 0, selected: false });
        openitemsServiceMock.getItem.and.returnValue(item);
        openitemsServiceMock.getItemProp.and.returnValue(false); // not dirty
        component.openitems = [item];
        component.pillClose(0);
        expect(openitemsServiceMock.removeLock).toHaveBeenCalledWith(0);
        expect(openitemsServiceMock.closePill).toHaveBeenCalledWith(0);
        expect(openitemsServiceMock.removeItem).toHaveBeenCalledWith(0);
      });

      it('should navigate to /home after RemovePill when no visible items remain', () => {
        const item = buildItem({ id: 0, selected: false });
        openitemsServiceMock.getItem.and.returnValue(item);
        openitemsServiceMock.getItemProp.and.returnValue(false);
        openitemsServiceMock.removeItem.and.returnValue([]);
        component.openitems = [item];
        component.pillClose(0);
        expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
      });

      it('should NOT navigate to /home when visible items remain after RemovePill', () => {
        const item = buildItem({ id: 0, selected: false });
        openitemsServiceMock.getItem.and.returnValue(item);
        openitemsServiceMock.getItemProp.and.returnValue(false);
        openitemsServiceMock.removeItem.and.returnValue([buildItem({ id: 1, isHidden: false })]);
        component.openitems = [item];
        component.pillClose(0);
        expect(routerMock.navigate).not.toHaveBeenCalledWith(['/home']);
      });

      it('should navigate to /home when remaining items are all hidden', () => {
        const item = buildItem({ id: 0, selected: false });
        openitemsServiceMock.getItem.and.returnValue(item);
        openitemsServiceMock.getItemProp.and.returnValue(false);
        openitemsServiceMock.removeItem.and.returnValue([buildItem({ id: 1, isHidden: true })]);
        component.openitems = [item];
        component.pillClose(0);
        expect(routerMock.navigate).toHaveBeenCalledWith(['/home']);
      });

      it('should call sessionStorage.removeItem with correct key', () => {
        const item = buildItem({ id: 0, selected: false });
        openitemsServiceMock.getItem.and.returnValue(item);
        openitemsServiceMock.getItemProp.and.returnValue(false);
        component.openitems = [item];
        component.pillClose(0);
        expect(sessionStorageMock.removeItem).toHaveBeenCalledWith('OpenItems|0');
      });

      it('should handle RemovePill with index > 0', () => {
        const item = buildItem({ id: 3, selected: false });
        openitemsServiceMock.getItem.and.returnValue(item);
        openitemsServiceMock.getItemProp.and.returnValue(false);
        openitemsServiceMock.removeItem.and.returnValue([]);
        component.openitems = [null, null, null, item];
        component.pillClose(3);
        expect(sessionStorageMock.removeItem).toHaveBeenCalledWith('OpenItems|3');
      });
    });
  });

  // ============================================================
  // openItemsTracking
  // ============================================================
  describe('openItemsTracking', () => {
    it('should return items.id when items is defined', () => {
      const result = component.openItemsTracking(0, { id: 42 });
      expect(result).toBe(42);
    });

    it('should return undefined when items is null', () => {
      const result = component.openItemsTracking(0, null);
      expect(result).toBeUndefined();
    });

    it('should return undefined when items is undefined', () => {
      const result = component.openItemsTracking(0, undefined);
      expect(result).toBeUndefined();
    });
  });

  // ============================================================
  // pillDescriptionText
  // ============================================================
  describe('pillDescriptionText', () => {
    it('should join description, descriptionMod and descriptionType with spaces', () => {
      const item = buildItem({ description: 'A7XP9MQ2ZKL8NR5VT1YW4CH6U', descriptionMod: 'Mod', descriptionType: 'Type' });
      expect(component.pillDescriptionText(item)).toBe('A7XP9MQ2ZKL8NR5VT1YW4CH6U Mod Type');
    });

    it('should skip empty parts', () => {
      const item = buildItem({ description: 'DEA_RISK_ANGULAR_DOCUMENT', descriptionMod: '', descriptionType: '' });
      expect(component.pillDescriptionText(item)).toBe('DEA_RISK_ANGULAR_DOCUMENT');
    });

    it('should return an empty string when item is null', () => {
      expect(component.pillDescriptionText(null)).toBe('');
    });
  });
});
