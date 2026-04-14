import { IosFixesDirective } from './iosfix-datepicker.directive';
import { BsDatepickerDirective } from 'ngx-bootstrap/datepicker';
import { EventEmitter } from '@angular/core';
import { Subject } from 'rxjs';

describe('IosFixesDirective', () => {
  describe('constructor without bsDatepicker', () => {
    it('should create without bsDatepicker (null)', () => {
      const directive = new IosFixesDirective(null);
      expect(directive).toBeTruthy();
    });

    it('should not create a subscription when bsDatepicker is null', () => {
      const directive = new IosFixesDirective(null);
      expect((directive as any).subscription).toBeUndefined();
    });
  });

  describe('constructor with bsDatepicker on non-iOS', () => {
    it('should create with bsDatepicker on non-iOS and not subscribe', () => {
      const origPlatform = navigator.platform;
      const origMaxTouch = navigator.maxTouchPoints;
      Object.defineProperty(navigator, 'platform', { value: 'Win32', writable: true, configurable: true });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, writable: true, configurable: true });

      const mockDatepicker = {
        onShown: new EventEmitter(),
      } as unknown as BsDatepickerDirective;

      const directive = new IosFixesDirective(mockDatepicker);
      expect(directive).toBeTruthy();
      expect((directive as any).subscription).toBeUndefined();

      Object.defineProperty(navigator, 'platform', { value: origPlatform, writable: true, configurable: true });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: origMaxTouch, writable: true, configurable: true });
    });
  });

  describe('constructor with bsDatepicker on iOS', () => {
    let originalPlatform: string;
    let originalMaxTouchPoints: number;

    beforeEach(() => {
      originalPlatform = navigator.platform;
      originalMaxTouchPoints = navigator.maxTouchPoints;
    });

    afterEach(() => {
      Object.defineProperty(navigator, 'platform', { value: originalPlatform, writable: true, configurable: true });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: originalMaxTouchPoints, writable: true, configurable: true });
    });

    it('should subscribe to onShown on iPad platform', () => {
      Object.defineProperty(navigator, 'platform', { value: 'iPad', writable: true, configurable: true });

      const onShownSubject = new Subject<any>();
      const mockDatepicker = {
        onShown: onShownSubject.asObservable(),
      } as unknown as BsDatepickerDirective;

      const directive = new IosFixesDirective(mockDatepicker);
      expect((directive as any).subscription).toBeDefined();
      directive.ngOnDestroy();
    });

    it('should subscribe to onShown on iPhone platform', () => {
      Object.defineProperty(navigator, 'platform', { value: 'iPhone', writable: true, configurable: true });

      const onShownSubject = new Subject<any>();
      const mockDatepicker = {
        onShown: onShownSubject.asObservable(),
      } as unknown as BsDatepickerDirective;

      const directive = new IosFixesDirective(mockDatepicker);
      expect((directive as any).subscription).toBeDefined();
      directive.ngOnDestroy();
    });

    it('should subscribe on MacIntel with touch points > 1', () => {
      Object.defineProperty(navigator, 'platform', { value: 'MacIntel', writable: true, configurable: true });
      Object.defineProperty(navigator, 'maxTouchPoints', { value: 5, writable: true, configurable: true });

      const onShownSubject = new Subject<any>();
      const mockDatepicker = {
        onShown: onShownSubject.asObservable(),
      } as unknown as BsDatepickerDirective;

      const directive = new IosFixesDirective(mockDatepicker);
      expect((directive as any).subscription).toBeDefined();
      directive.ngOnDestroy();
    });

    it('should wrap dayHoverHandler and call daySelectHandler on hover with _datepickerRef', () => {
      Object.defineProperty(navigator, 'platform', { value: 'iPad', writable: true, configurable: true });

      const onShownSubject = new Subject<any>();
      const daySelectHandlerSpy = jasmine.createSpy('daySelectHandler');
      const mockDatepicker = {
        onShown: onShownSubject.asObservable(),
        _datepickerRef: {
          instance: {
            daySelectHandler: daySelectHandlerSpy,
          },
        },
      } as unknown as BsDatepickerDirective;

      const directive = new IosFixesDirective(mockDatepicker);

      const originalDayHoverHandler = jasmine.createSpy('dayHoverHandler').and.returnValue('original');
      const event = { dayHoverHandler: originalDayHoverHandler };

      onShownSubject.next(event);

      // Call the wrapped handler
      const cell = { date: new Date() };
      const hoverEvent = { cell, isHovered: true };
      const result = event.dayHoverHandler(hoverEvent);

      expect(daySelectHandlerSpy).toHaveBeenCalledWith(cell);
      expect(originalDayHoverHandler).toHaveBeenCalledWith(hoverEvent);
      expect(result).toBe('original');

      directive.ngOnDestroy();
    });

    it('should not call daySelectHandler when isHovered is false', () => {
      Object.defineProperty(navigator, 'platform', { value: 'iPad', writable: true, configurable: true });

      const onShownSubject = new Subject<any>();
      const daySelectHandlerSpy = jasmine.createSpy('daySelectHandler');
      const mockDatepicker = {
        onShown: onShownSubject.asObservable(),
        _datepickerRef: {
          instance: {
            daySelectHandler: daySelectHandlerSpy,
          },
        },
      } as unknown as BsDatepickerDirective;

      const directive = new IosFixesDirective(mockDatepicker);

      const originalDayHoverHandler = jasmine.createSpy('dayHoverHandler');
      const event = { dayHoverHandler: originalDayHoverHandler };

      onShownSubject.next(event);

      const hoverEvent = { cell: {}, isHovered: false };
      event.dayHoverHandler(hoverEvent);

      expect(daySelectHandlerSpy).not.toHaveBeenCalled();
      expect(originalDayHoverHandler).toHaveBeenCalledWith(hoverEvent);

      directive.ngOnDestroy();
    });

    it('should not call daySelectHandler when _datepickerRef is missing', () => {
      Object.defineProperty(navigator, 'platform', { value: 'iPad', writable: true, configurable: true });

      const onShownSubject = new Subject<any>();
      const mockDatepicker = {
        onShown: onShownSubject.asObservable(),
      } as unknown as BsDatepickerDirective;

      const directive = new IosFixesDirective(mockDatepicker);

      const event = { dayHoverHandler: null };
      onShownSubject.next(event);

      const hoverEvent = { cell: {}, isHovered: true };
      const result = event.dayHoverHandler(hoverEvent);
      expect(result).toBeNull();

      directive.ngOnDestroy();
    });

    it('should return null when original dayHoverHandler is null', () => {
      Object.defineProperty(navigator, 'platform', { value: 'iPad', writable: true, configurable: true });

      const onShownSubject = new Subject<any>();
      const mockDatepicker = {
        onShown: onShownSubject.asObservable(),
        _datepickerRef: {
          instance: {
            daySelectHandler: jasmine.createSpy('daySelectHandler'),
          },
        },
      } as unknown as BsDatepickerDirective;

      const directive = new IosFixesDirective(mockDatepicker);

      const event = { dayHoverHandler: null as any };
      onShownSubject.next(event);

      const hoverEvent = { cell: {}, isHovered: true };
      const result = event.dayHoverHandler(hoverEvent);
      expect(result).toBeNull();

      directive.ngOnDestroy();
    });
  });

  describe('ngOnDestroy', () => {
    it('should do nothing when no subscription exists', () => {
      const directive = new IosFixesDirective(null);
      expect(() => directive.ngOnDestroy()).not.toThrow();
    });

    it('should call unsubscribe when subscription exists', () => {
      const directive = new IosFixesDirective(null);
      const mockSubscription = jasmine.createSpyObj('Subscription', ['unsubscribe']);
      (directive as any).subscription = mockSubscription;

      directive.ngOnDestroy();

      expect(mockSubscription.unsubscribe).toHaveBeenCalled();
    });
  });
});
