import { ElementRef, NgZone, Renderer2 } from '@angular/core';
import { fakeAsync, tick } from '@angular/core/testing';
import { LongPressDirective } from './long-press-tooltip.directive';
import { Utilities } from 'src/cm-core/classes/utilities';

describe('LongPressDirective', () => {
  let directive: LongPressDirective;
  let mockElementRef: ElementRef;
  let mockUtils: jasmine.SpyObj<Utilities>;
  let mockZone: NgZone;
  let mockRenderer: jasmine.SpyObj<Renderer2>;
  let documentClickHandler: ((event: Event) => void) | undefined;
  let windowResizeHandler: (() => void) | undefined;
  let hostHandlers: Record<string, () => void>;

  beforeEach(() => {
    mockElementRef = {
      nativeElement: {
        contains: jasmine.createSpy('contains').and.returnValue(false),
        addEventListener: jasmine.createSpy('addEventListener'),
        offsetWidth: 100,
        scrollWidth: 200,
        innerText: 'test text',
        title: '',
      },
    } as unknown as ElementRef;

    mockUtils = jasmine.createSpyObj('Utilities', ['setBsTooltipVisibility']);

    mockZone = {
      runOutsideAngular: jasmine.createSpy('runOutsideAngular').and.callFake((fn: Function) => fn()),
    } as unknown as NgZone;

    mockRenderer = jasmine.createSpyObj('Renderer2', ['listen']);
    hostHandlers = {};
    mockRenderer.listen.and.callFake((target: any, eventName: string, callback: Function) => {
      if (target === mockElementRef.nativeElement) {
        hostHandlers[eventName] = callback as () => void;
      }
      if (target === document && eventName === 'click') {
        documentClickHandler = callback as (event: Event) => void;
      }
      if (target === window && eventName === 'resize') {
        windowResizeHandler = callback as () => void;
      }
      return () => {};
    });

    directive = new LongPressDirective(mockElementRef, mockUtils, mockZone, mockRenderer);
  });

  afterEach(() => {
    clearTimeout((directive as any)._timeout);
    documentClickHandler = undefined;
    windowResizeHandler = undefined;
  });

  it('should create', () => {
    expect(directive).toBeTruthy();
  });

  it('should have default values', () => {
    expect(directive.allowClick).toBeFalse();
    expect(directive.isTextControl).toBeFalse();
  });

  describe('ngAfterViewInit', () => {
    it('should run outside Angular zone', () => {
      directive.ngAfterViewInit();
      expect(mockZone.runOutsideAngular).toHaveBeenCalled();
    });

    it('should register document click listener via renderer', () => {
      directive.ngAfterViewInit();
      expect(mockRenderer.listen).toHaveBeenCalledWith(document, 'click', jasmine.any(Function));
    });

    it('should register window resize listener via renderer', () => {
      directive.ngAfterViewInit();
      expect(mockRenderer.listen).toHaveBeenCalledWith(window, 'resize', jasmine.any(Function));
    });
  });

  describe('ngOnDestroy', () => {
    it('should remove the document click, window resize and host mouseenter/mouseleave listeners', () => {
      const unlisten = jasmine.createSpy('unlisten');
      mockRenderer.listen.and.returnValue(unlisten);
      directive.ngAfterViewInit();
      directive.ngOnDestroy();
      expect(unlisten).toHaveBeenCalledTimes(4);
    });

    it('should not unlisten twice when destroyed again', () => {
      const unlisten = jasmine.createSpy('unlisten');
      mockRenderer.listen.and.returnValue(unlisten);
      directive.ngAfterViewInit();
      directive.ngOnDestroy();
      directive.ngOnDestroy();
      expect(unlisten).toHaveBeenCalledTimes(4);
    });

    it('should cancel the pending title timer', fakeAsync(() => {
      directive.ngAfterViewInit();
      directive.ngOnDestroy();
      tick(1000);
      expect(mockElementRef.nativeElement.title).toEqual('');
    }));

    it('should register mouseenter and mouseleave listeners on nativeElement via renderer', () => {
      directive.ngAfterViewInit();
      expect(mockRenderer.listen).toHaveBeenCalledWith(mockElementRef.nativeElement, 'mouseenter', jasmine.any(Function));
      expect(mockRenderer.listen).toHaveBeenCalledWith(mockElementRef.nativeElement, 'mouseleave', jasmine.any(Function));
      expect(mockElementRef.nativeElement.addEventListener).not.toHaveBeenCalled();
    });

    it('should emit clickOutside and hideTooltip when document click is outside element', () => {
      spyOn(directive.clickOutside, 'emit');
      spyOn(directive.hideTooltip, 'emit');

      directive.ngAfterViewInit();

      const outsideTarget = document.createElement('div');
      mockElementRef.nativeElement.contains.and.returnValue(false);
      documentClickHandler!({ target: outsideTarget } as unknown as Event);

      expect(directive.clickOutside.emit).toHaveBeenCalled();
      expect(directive.hideTooltip.emit).toHaveBeenCalled();
    });

    it('should not emit clickOutside when document click is inside element', () => {
      spyOn(directive.clickOutside, 'emit');
      spyOn(directive.hideTooltip, 'emit');

      directive.ngAfterViewInit();

      mockElementRef.nativeElement.contains.and.returnValue(true);
      documentClickHandler!({ target: mockElementRef.nativeElement } as unknown as Event);

      expect(directive.clickOutside.emit).not.toHaveBeenCalled();
      expect(directive.hideTooltip.emit).not.toHaveBeenCalled();
    });

    it('should call setBsTooltipVisibility(true) and emit hideTooltip on window resize', () => {
      spyOn(directive.hideTooltip, 'emit');

      directive.ngAfterViewInit();
      windowResizeHandler!();

      expect(mockUtils.setBsTooltipVisibility).toHaveBeenCalledWith(true);
      expect(directive.hideTooltip.emit).toHaveBeenCalled();
    });

    it('should call setBsTooltipVisibility on mouseenter', () => {
      directive.ngAfterViewInit();

      hostHandlers['mouseenter']();

      expect(mockUtils.setBsTooltipVisibility).toHaveBeenCalledWith(true);
    });

    it('should call setBsTooltipVisibility on mouseleave', () => {
      directive.ngAfterViewInit();

      hostHandlers['mouseleave']();

      expect(mockUtils.setBsTooltipVisibility).toHaveBeenCalledWith(true);
    });

    it('should set title when offsetWidth < scrollWidth after 1000ms', fakeAsync(() => {
      mockElementRef.nativeElement.offsetWidth = 100;
      mockElementRef.nativeElement.scrollWidth = 200;
      mockElementRef.nativeElement.innerText = 'overflow text';

      directive.ngAfterViewInit();
      tick(1000);

      expect(mockElementRef.nativeElement.title).toBe('overflow text');
    }));

    it('should set title to empty when offsetWidth >= scrollWidth after 1000ms', fakeAsync(() => {
      mockElementRef.nativeElement.offsetWidth = 200;
      mockElementRef.nativeElement.scrollWidth = 100;

      directive.ngAfterViewInit();
      tick(1000);

      expect(mockElementRef.nativeElement.title).toBe('');
    }));
  });

  describe('onTouchStart', () => {
    it('should emit longPress after timeout when isTextControl is true', (done: DoneFn) => {
      directive.isTextControl = true;
      const mockEvent = {
        preventDefault: jasmine.createSpy('preventDefault'),
        stopPropagation: jasmine.createSpy('stopPropagation'),
      };

      spyOn(directive.longPress, 'emit');
      spyOn(directive.hideTooltip, 'emit');

      directive.onTouchStart(mockEvent);

      // isTextControl=true skips the preventDefault/stopPropagation block
      expect(mockEvent.preventDefault).not.toHaveBeenCalled();
      expect(mockEvent.stopPropagation).not.toHaveBeenCalled();

      setTimeout(() => {
        expect(mockUtils.setBsTooltipVisibility).toHaveBeenCalledWith(false);
        expect(directive.longPress.emit).toHaveBeenCalled();
        done();
      }, 1100);
    });

    it('should emit longPress after timeout when not isTextControl but content overflows', (done: DoneFn) => {
      directive.isTextControl = false;
      directive.allowClick = true;
      mockElementRef.nativeElement.offsetWidth = 100;
      mockElementRef.nativeElement.scrollWidth = 200;

      const mockEvent = {
        preventDefault: jasmine.createSpy('preventDefault'),
        stopPropagation: jasmine.createSpy('stopPropagation'),
      };

      spyOn(directive.longPress, 'emit');
      spyOn(directive.hideTooltip, 'emit');

      directive.onTouchStart(mockEvent);

      setTimeout(() => {
        expect(mockUtils.setBsTooltipVisibility).toHaveBeenCalledWith(false);
        expect(directive.longPress.emit).toHaveBeenCalled();
        done();
      }, 1100);
    });

    it('should not emit longPress when not isTextControl and content does not overflow', (done: DoneFn) => {
      directive.isTextControl = false;
      directive.allowClick = true;
      mockElementRef.nativeElement.offsetWidth = 200;
      mockElementRef.nativeElement.scrollWidth = 100;

      const mockEvent = {
        preventDefault: jasmine.createSpy('preventDefault'),
        stopPropagation: jasmine.createSpy('stopPropagation'),
      };

      spyOn(directive.longPress, 'emit');

      directive.onTouchStart(mockEvent);

      setTimeout(() => {
        expect(directive.longPress.emit).not.toHaveBeenCalled();
        done();
      }, 1100);
    });

    it('should not prevent default when allowClick is true', () => {
      directive.allowClick = true;
      directive.isTextControl = false;
      const mockEvent = {
        preventDefault: jasmine.createSpy('preventDefault'),
        stopPropagation: jasmine.createSpy('stopPropagation'),
      };

      spyOn(directive.hideTooltip, 'emit');

      directive.onTouchStart(mockEvent);

      expect(mockEvent.preventDefault).not.toHaveBeenCalled();
      expect(mockEvent.stopPropagation).not.toHaveBeenCalled();
      expect(directive.hideTooltip.emit).toHaveBeenCalled();
    });

    it('should prevent default when allowClick is false and isTextControl is false', () => {
      directive.allowClick = false;
      directive.isTextControl = false;
      const mockEvent = {
        preventDefault: jasmine.createSpy('preventDefault'),
        stopPropagation: jasmine.createSpy('stopPropagation'),
      };

      directive.onTouchStart(mockEvent);

      expect(mockEvent.preventDefault).toHaveBeenCalled();
      expect(mockEvent.stopPropagation).toHaveBeenCalled();
    });
  });

  describe('onTouchEnd', () => {
    it('should clear timeout and emit hideTooltip', () => {
      spyOn(directive.hideTooltip, 'emit');
      (directive as any)._timeout = setTimeout(() => {}, 5000);

      directive.onTouchEnd();

      expect(directive.hideTooltip.emit).toHaveBeenCalled();
    });
  });

  // AB#1799473 - renderer.listen on document/window is not auto-removed on destroy, so the directive must
  // release both listeners itself or the global target keeps the whole host view alive.
  describe('ngOnDestroy', () => {
    let unlistenClick: jasmine.Spy;
    let unlistenResize: jasmine.Spy;

    beforeEach(() => {
      unlistenClick = jasmine.createSpy('unlistenClick');
      unlistenResize = jasmine.createSpy('unlistenResize');
      mockRenderer.listen.and.callFake((target: any, eventName: string) => {
        if (target === document && eventName === 'click') {
          return unlistenClick;
        }
        if (target === window && eventName === 'resize') {
          return unlistenResize;
        }
        return () => {};
      });
    });

    it('should remove the document click listener', () => {
      directive.ngAfterViewInit();
      directive.ngOnDestroy();
      expect(unlistenClick).toHaveBeenCalledTimes(1);
    });

    it('should remove the window resize listener', () => {
      directive.ngAfterViewInit();
      directive.ngOnDestroy();
      expect(unlistenResize).toHaveBeenCalledTimes(1);
    });

    it('should not call the unlisten functions again on a second destroy', () => {
      directive.ngAfterViewInit();
      directive.ngOnDestroy();
      directive.ngOnDestroy();
      expect(unlistenClick).toHaveBeenCalledTimes(1);
      expect(unlistenResize).toHaveBeenCalledTimes(1);
    });

    it('should not throw when destroyed before ngAfterViewInit', () => {
      expect(() => directive.ngOnDestroy()).not.toThrow();
      expect(unlistenClick).not.toHaveBeenCalled();
      expect(unlistenResize).not.toHaveBeenCalled();
    });

    it('should cancel the pending title timeout', fakeAsync(() => {
      directive.ngAfterViewInit();
      directive.ngOnDestroy();
      tick(1000);
      expect(mockElementRef.nativeElement.title).toBe('');
    }));

    it('should cancel a pending long-press timeout', fakeAsync(() => {
      spyOn(directive.longPress, 'emit');
      directive.isTextControl = true;
      directive.onTouchStart({ preventDefault: () => {}, stopPropagation: () => {} } as any);
      directive.ngOnDestroy();
      tick(1000);
      expect(directive.longPress.emit).not.toHaveBeenCalled();
    }));
  });
});
