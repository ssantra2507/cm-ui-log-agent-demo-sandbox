import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { Utilities } from 'src/cm-core/classes/utilities';
import { TypeaheadService } from './typeahead.service';

describe('TypeaheadService', () => {
  let service: TypeaheadService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TypeaheadService);
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should default delayValue to 800', () => {
      expect(service.delayValue).toBe(800);
    });

    it('should expose a scrollSubject ReplaySubject', () => {
      expect(service.scrollSubject).toBeTruthy();
      expect(typeof service.scrollSubject.next).toBe('function');
    });

    it('should replay only the latest scroll event to a new subscriber', () => {
      service.scrollSubject.next();
      service.scrollSubject.next();
      service.scrollSubject.next();
      let replayed = 0;
      service.scrollSubject.subscribe(() => replayed++).unsubscribe();
      expect(replayed).toBe(1);
    });
  });

  // ─── updateTypeAheadPosition ──────────────────────────────────────────────

  describe('updateTypeAheadPosition', () => {
    it('should set delayValue to the provided value', () => {
      service.updateTypeAheadPosition(500);
      expect(service.delayValue).toBe(500);
    });

    it('should use default delayValue of 800 when called without argument', () => {
      service.delayValue = 100;
      service.updateTypeAheadPosition();
      expect(service.delayValue).toBe(800);
    });

    it('should call scrollSubject.next()', () => {
      spyOn(service.scrollSubject, 'next');
      service.updateTypeAheadPosition(300);
      expect(service.scrollSubject.next).toHaveBeenCalled();
    });
  });

  // ─── setTypeAheadPosition ─────────────────────────────────────────────────

  describe('setTypeAheadPosition', () => {
    beforeEach(() => {
      spyOn(Utilities, 'setTypeaheadAt');
    });

    it('should do nothing when no typeahead-container elements exist', () => {
      spyOn(document, 'getElementsByTagName').and.returnValue([] as any);
      service.setTypeAheadPosition(100, 200, 0);
      expect(Utilities.setTypeaheadAt).not.toHaveBeenCalled();
    });

    it('should call Utilities.setTypeaheadAt when containers exist', () => {
      const mockEl = {
        getBoundingClientRect: () => ({ left: 100, height: 50 } as DOMRect),
        classList: { add: jasmine.createSpy('add') },
      } as unknown as HTMLElement;
      spyOn(document, 'getElementsByTagName').and.returnValue([mockEl] as any);

      service.setTypeAheadPosition(100, 200, 0);

      expect(Utilities.setTypeaheadAt).toHaveBeenCalledWith('100px', '200px', '0px');
    });

    it('should subtract container height from y when onTop is true', () => {
      const mockEl = {
        getBoundingClientRect: () => ({ left: 100, height: 50 } as DOMRect),
        classList: { add: jasmine.createSpy('add') },
      } as unknown as HTMLElement;
      spyOn(document, 'getElementsByTagName').and.returnValue([mockEl] as any);

      service.setTypeAheadPosition(100, 300, 0, true);

      // y = 300 - 50 = 250
      expect(Utilities.setTypeaheadAt).toHaveBeenCalledWith('100px', '250px', '0px');
    });

    it('should not subtract height from y when onTop is false', () => {
      const mockEl = {
        getBoundingClientRect: () => ({ left: 100, height: 50 } as DOMRect),
        classList: { add: jasmine.createSpy('add') },
      } as unknown as HTMLElement;
      spyOn(document, 'getElementsByTagName').and.returnValue([mockEl] as any);

      service.setTypeAheadPosition(100, 300, 0, false);

      expect(Utilities.setTypeaheadAt).toHaveBeenCalledWith('100px', '300px', '0px');
    });

    it('should default onTop to false (y unchanged)', () => {
      const mockEl = {
        getBoundingClientRect: () => ({ left: 100, height: 50 } as DOMRect),
        classList: { add: jasmine.createSpy('add') },
      } as unknown as HTMLElement;
      spyOn(document, 'getElementsByTagName').and.returnValue([mockEl] as any);

      service.setTypeAheadPosition(100, 300, 0);

      expect(Utilities.setTypeaheadAt).toHaveBeenCalledWith('100px', '300px', '0px');
    });

    it('should add typeahead-dropdown-menu class when container left differs from x', () => {
      const addSpy = jasmine.createSpy('add');
      const mockEl = {
        // left=50, x=100 → they differ
        getBoundingClientRect: () => ({ left: 50, height: 50 } as DOMRect),
        classList: { add: addSpy },
      } as unknown as HTMLElement;
      spyOn(document, 'getElementsByTagName').and.returnValue([mockEl] as any);

      service.setTypeAheadPosition(100, 200, 0);

      expect(addSpy).toHaveBeenCalledWith('typeahead-dropdown-menu');
    });

    it('should NOT add class when container left equals x', () => {
      const addSpy = jasmine.createSpy('add');
      const mockEl = {
        // left=100, x=100 → they are the same
        getBoundingClientRect: () => ({ left: 100, height: 50 } as DOMRect),
        classList: { add: addSpy },
      } as unknown as HTMLElement;
      spyOn(document, 'getElementsByTagName').and.returnValue([mockEl] as any);

      service.setTypeAheadPosition(100, 200, 0);

      expect(addSpy).not.toHaveBeenCalled();
    });
  });

  // ─── typeAheadPosition ────────────────────────────────────────────────────

  describe('typeAheadPosition', () => {
    let mockActiveEl: Element;

    beforeEach(() => {
      mockActiveEl = {
        getBoundingClientRect: jasmine.createSpy('getBoundingClientRect'),
      } as unknown as Element;
    });

    it('should return an Observable', () => {
      const result = service.typeAheadPosition();
      expect(result).toBeTruthy();
      expect(typeof result.subscribe).toBe('function');
    });

    it('should call setTypeAheadPosition with onTop=false when bottom + 140 <= innerHeight', fakeAsync(() => {
      // bottom=100, 100+140=240 <= 300 (innerHeight) → onTop=false, bottom stays 100
      (mockActiveEl.getBoundingClientRect as jasmine.Spy).and.returnValue(
        { bottom: 100, top: 50, left: 20 } as DOMRect
      );
      spyOnProperty(document, 'activeElement', 'get').and.returnValue(mockActiveEl);
      Object.defineProperty(window, 'innerHeight', { value: 300, configurable: true });

      spyOn(service, 'setTypeAheadPosition');

      service.typeAheadPosition().subscribe();
      service.scrollSubject.next();
      tick(800);

      expect(service.setTypeAheadPosition).toHaveBeenCalledWith(20, 100, 0, false);
    }));

    it('should call setTypeAheadPosition with onTop=true when bottom + 140 > innerHeight', fakeAsync(() => {
      // bottom=250, 250+140=390 > 300 (innerHeight) → onTop=true, bottom=top=200
      (mockActiveEl.getBoundingClientRect as jasmine.Spy).and.returnValue(
        { bottom: 250, top: 200, left: 30 } as DOMRect
      );
      spyOnProperty(document, 'activeElement', 'get').and.returnValue(mockActiveEl);
      Object.defineProperty(window, 'innerHeight', { value: 300, configurable: true });

      spyOn(service, 'setTypeAheadPosition');

      service.typeAheadPosition().subscribe();
      service.scrollSubject.next();
      tick(800);

      expect(service.setTypeAheadPosition).toHaveBeenCalledWith(30, 200, 0, true);
    }));

    it('should not invoke setTypeAheadPosition before the delay elapses', fakeAsync(() => {
      (mockActiveEl.getBoundingClientRect as jasmine.Spy).and.returnValue(
        { bottom: 100, top: 50, left: 20 } as DOMRect
      );
      spyOnProperty(document, 'activeElement', 'get').and.returnValue(mockActiveEl);
      Object.defineProperty(window, 'innerHeight', { value: 300, configurable: true });

      spyOn(service, 'setTypeAheadPosition');

      service.typeAheadPosition().subscribe();
      service.scrollSubject.next();
      tick(799);

      expect(service.setTypeAheadPosition).not.toHaveBeenCalled();

      tick(1); // complete the 800 ms delay
      expect(service.setTypeAheadPosition).toHaveBeenCalled();
    }));

    it('should respect a custom delayValue set via updateTypeAheadPosition', fakeAsync(() => {
      service.updateTypeAheadPosition(200);

      (mockActiveEl.getBoundingClientRect as jasmine.Spy).and.returnValue(
        { bottom: 100, top: 50, left: 20 } as DOMRect
      );
      spyOnProperty(document, 'activeElement', 'get').and.returnValue(mockActiveEl);
      Object.defineProperty(window, 'innerHeight', { value: 300, configurable: true });

      spyOn(service, 'setTypeAheadPosition');

      service.typeAheadPosition().subscribe();
      service.scrollSubject.next();
      tick(199);

      expect(service.setTypeAheadPosition).not.toHaveBeenCalled();

      tick(1); // complete 200 ms
      expect(service.setTypeAheadPosition).toHaveBeenCalled();
    }));
  });
});
