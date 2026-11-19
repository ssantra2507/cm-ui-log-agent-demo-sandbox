import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ElementRef, NO_ERRORS_SCHEMA } from '@angular/core';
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

  // ============================================================
  // SCROLL OVERFLOW (open-items bar wider than the viewport)
  // ============================================================
  describe('SCROLL OVERFLOW', () => {
    interface FakeScroller {
      scrollLeft: number;
      clientWidth: number;
      scrollWidth: number;
      scrollBy: jasmine.Spy;
      querySelector: jasmine.Spy;
    }

    function fakeScroller(overrides: Partial<FakeScroller> = {}): FakeScroller {
      return {
        scrollLeft: 0,
        clientWidth: 600,
        scrollWidth: 1400,
        scrollBy: jasmine.createSpy('scrollBy'),
        querySelector: jasmine.createSpy('querySelector').and.returnValue(null),
        ...overrides,
      };
    }

    function useScroller(el: FakeScroller | null): void {
      spyOn(component, 'pillScroller').and.returnValue(
        (el ? { nativeElement: el } : undefined) as unknown as ElementRef<HTMLElement>
      );
    }

    function wheel(deltaX: number, deltaY: number, deltaMode: number = WheelEvent.DOM_DELTA_PIXEL): WheelEvent {
      return new WheelEvent('wheel', { deltaX, deltaY, deltaMode, cancelable: true });
    }

    describe('updateOverflowState', () => {
      it('should do nothing when the scroller is not rendered', () => {
        useScroller(null);
        component.updateOverflowState();
        expect(component.canScrollLeft()).toBeFalse();
        expect(component.canScrollRight()).toBeFalse();
      });

      it('should show only the right chevron when scrolled to the start of overflowing pills', () => {
        useScroller(fakeScroller({ scrollLeft: 0 }));
        component.updateOverflowState();
        expect(component.canScrollLeft()).toBeFalse();
        expect(component.canScrollRight()).toBeTrue();
      });

      it('should show both chevrons when scrolled to the middle', () => {
        useScroller(fakeScroller({ scrollLeft: 300 }));
        component.updateOverflowState();
        expect(component.canScrollLeft()).toBeTrue();
        expect(component.canScrollRight()).toBeTrue();
      });

      it('should show only the left chevron when scrolled to the end (sub-pixel tolerance)', () => {
        useScroller(fakeScroller({ scrollLeft: 799.5 }));
        component.updateOverflowState();
        expect(component.canScrollLeft()).toBeTrue();
        expect(component.canScrollRight()).toBeFalse();
      });

      it('should hide both chevrons when all pills fit', () => {
        useScroller(fakeScroller({ scrollWidth: 600 }));
        component.updateOverflowState();
        expect(component.canScrollLeft()).toBeFalse();
        expect(component.canScrollRight()).toBeFalse();
      });
    });

    describe('scrollPills', () => {
      it('should smooth-scroll right by 80% of the visible width', () => {
        const el = fakeScroller();
        useScroller(el);
        component.scrollPills(1);
        expect(el.scrollBy).toHaveBeenCalledWith({ left: 480, behavior: 'smooth' });
      });

      it('should smooth-scroll left by 80% of the visible width', () => {
        const el = fakeScroller();
        useScroller(el);
        component.scrollPills(-1);
        expect(el.scrollBy).toHaveBeenCalledWith({ left: -480, behavior: 'smooth' });
      });

      it('should not throw when the scroller is not rendered', () => {
        useScroller(null);
        expect(() => component.scrollPills(1)).not.toThrow();
      });
    });

    describe('onWheel', () => {
      it('should map vertical wheel movement to horizontal scrolling when pills overflow', () => {
        const el = fakeScroller({ scrollLeft: 100 });
        useScroller(el);
        const event = wheel(0, 50);
        component.onWheel(event);
        expect(el.scrollLeft).toBe(150);
        expect(event.defaultPrevented).toBeTrue();
      });

      it('should convert line-mode deltas (e.g. Firefox mouse wheel) to pixels', () => {
        const el = fakeScroller({ scrollLeft: 100 });
        useScroller(el);
        const event = wheel(0, 3, WheelEvent.DOM_DELTA_LINE);
        component.onWheel(event);
        expect(el.scrollLeft).toBe(148); // 100 + 3 lines * 16px
        expect(event.defaultPrevented).toBeTrue();
      });

      it('should convert page-mode deltas to one visible width per page', () => {
        const el = fakeScroller({ scrollLeft: 100 });
        useScroller(el);
        component.onWheel(wheel(0, 1, WheelEvent.DOM_DELTA_PAGE));
        expect(el.scrollLeft).toBe(700); // 100 + 1 page * 600px
      });

      it('should leave the event alone when pills do not overflow', () => {
        const el = fakeScroller({ scrollLeft: 0, scrollWidth: 600 });
        useScroller(el);
        const event = wheel(0, 50);
        component.onWheel(event);
        expect(el.scrollLeft).toBe(0);
        expect(event.defaultPrevented).toBeFalse();
      });

      it('should leave a mostly-horizontal (trackpad) wheel event to the browser', () => {
        const el = fakeScroller({ scrollLeft: 100 });
        useScroller(el);
        const event = wheel(40, 10);
        component.onWheel(event);
        expect(el.scrollLeft).toBe(100);
        expect(event.defaultPrevented).toBeFalse();
      });

      it('should not throw when the scroller is not rendered', () => {
        useScroller(null);
        expect(() => component.onWheel(wheel(0, 50))).not.toThrow();
      });
    });

    describe('revealSelectedPill', () => {
      const reveal = (): void => component['revealSelectedPill']();

      it('should scroll right so a selected pill past the right edge is fully visible', () => {
        const el = fakeScroller({ scrollLeft: 0 });
        el.querySelector.and.returnValue({ offsetLeft: 1000, offsetWidth: 200 });
        useScroller(el);
        reveal();
        expect(el.querySelector).toHaveBeenCalledWith('.page-pill.selected');
        expect(el.scrollLeft).toBe(600); // 1000 + 200 - 600
      });

      it('should scroll left so a selected pill past the left edge is fully visible', () => {
        const el = fakeScroller({ scrollLeft: 700 });
        el.querySelector.and.returnValue({ offsetLeft: 200, offsetWidth: 200 });
        useScroller(el);
        reveal();
        expect(el.scrollLeft).toBe(200);
      });

      it('should not scroll when the selected pill is already fully visible', () => {
        const el = fakeScroller({ scrollLeft: 100 });
        el.querySelector.and.returnValue({ offsetLeft: 200, offsetWidth: 200 });
        useScroller(el);
        reveal();
        expect(el.scrollLeft).toBe(100);
      });

      it('should not throw when no pill element is selected in the DOM', () => {
        const el = fakeScroller({ scrollLeft: 50 });
        useScroller(el);
        expect(reveal).not.toThrow();
        expect(el.scrollLeft).toBe(50);
      });

      it('should do nothing when the scroller is not rendered', () => {
        useScroller(null);
        expect(reveal).not.toThrow();
      });
    });

    describe('onRendered (reveal on selection change)', () => {
      const render = (): void => component['onRendered']();

      function selectPill(id: number): void {
        component.openitems = [buildItem({ id: 0 }), buildItem({ id, selected: true })];
      }

      function scrollerWithPillAt(offsetLeft: number): FakeScroller {
        const el = fakeScroller({ scrollLeft: 0 });
        el.querySelector.and.returnValue({ offsetLeft, offsetWidth: 200 });
        useScroller(el);
        return el;
      }

      it('should reveal a newly selected pill and refresh the chevrons', () => {
        const el = scrollerWithPillAt(1000);
        selectPill(5);
        render();
        expect(el.scrollLeft).toBe(600);
        expect(component.canScrollLeft()).toBeTrue();
        expect(component.canScrollRight()).toBeTrue();
      });

      it('should re-reveal against the narrower scroller once a chevron appears (pill not clipped)', () => {
        const el = scrollerWithPillAt(1000);
        selectPill(5);
        render(); // aligned to the full 600px width; chevrons toggle on
        el.clientWidth = 574; // next render: chevron buttons now take space
        render();
        expect(el.scrollLeft).toBe(626); // 1000 + 200 - 574: trailing edge fully visible
      });

      it('should stop re-revealing once the chevrons are stable so manual scrolling is not overridden', () => {
        const el = scrollerWithPillAt(1000);
        selectPill(5);
        render(); // chevrons change -> another pass allowed
        render(); // chevrons stable -> passes stop
        el.scrollLeft = 0; // user scrolls back to the start
        render(); // re-render with the same selection
        expect(el.scrollLeft).toBe(0);
        expect(el.querySelector).toHaveBeenCalledTimes(2);
      });

      it('should cap re-reveal passes even if the chevrons keep toggling', () => {
        const el = scrollerWithPillAt(1000);
        selectPill(5);
        for (let i = 0; i < 6; i++) {
          // force a chevron change on every render
          component.canScrollLeft.set(false);
          component.canScrollRight.set(false);
          render();
        }
        expect(el.querySelector).toHaveBeenCalledTimes(3);
      });

      it('should reveal again when the selection changes', () => {
        const el = scrollerWithPillAt(1000);
        selectPill(5);
        render();
        render();
        el.scrollLeft = 0;
        selectPill(6);
        render();
        expect(el.scrollLeft).toBe(600);
      });

      it('should ignore a hidden selected item', () => {
        const el = fakeScroller();
        useScroller(el);
        component.openitems = [buildItem({ id: 3, selected: true, isHidden: true })];
        render();
        expect(el.querySelector).not.toHaveBeenCalled();
      });
    });

    describe('render and resize hooks', () => {
      it('should run the render handler after each render', () => {
        const renderSpy = spyOn(component as unknown as { onRendered: () => void }, 'onRendered').and.callThrough();
        const overflowSpy = spyOn(component, 'updateOverflowState').and.callThrough();
        fixture.detectChanges();
        expect(renderSpy).toHaveBeenCalled();
        expect(overflowSpy).toHaveBeenCalled();
      });

      it('should refresh chevrons when the window is resized', () => {
        fixture.detectChanges();
        const overflowSpy = spyOn(component, 'updateOverflowState');
        window.dispatchEvent(new Event('resize'));
        expect(overflowSpy).toHaveBeenCalled();
      });

      it('should render the chevron buttons only while pills overflow on that side', () => {
        spyOn(component, 'updateOverflowState'); // keep the signals as set below
        const buttons = (): HTMLButtonElement[] =>
          Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.pill-scroll-btn'));

        fixture.detectChanges();
        expect(buttons().length).toBe(0);

        component.canScrollLeft.set(true);
        component.canScrollRight.set(true);
        fixture.detectChanges();
        expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual([
          'Scroll open items left',
          'Scroll open items right',
        ]);
      });

      it('should scroll in the matching direction when a chevron is clicked', () => {
        spyOn(component, 'updateOverflowState');
        const scrollSpy = spyOn(component, 'scrollPills');
        component.canScrollLeft.set(true);
        component.canScrollRight.set(true);
        fixture.detectChanges();
        const [left, right] = Array.from(
          (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.pill-scroll-btn')
        );
        left.click();
        right.click();
        expect(scrollSpy.calls.allArgs()).toEqual([[-1], [1]]);
      });
    });
  });
});
