import { TestBed } from '@angular/core/testing';
import { LoaderService } from './loader.service';

describe('LoaderService', () => {
  let service: LoaderService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [LoaderService],
    });
    service = TestBed.inject(LoaderService);
  });

  // ─── INITIAL STATE ────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('isLoading should be a BehaviorSubject', () => {
      expect(service.isLoading).toBeDefined();
      expect(typeof service.isLoading.subscribe).toBe('function');
    });

    it('isLoading should default to false', () => {
      expect(service.isLoading.getValue()).toBeFalse();
    });
  });

  // ─── isLoading BehaviorSubject ─────────────────────────────────────────────

  describe('isLoading', () => {
    it('should emit true when next(true) is called', (done) => {
      service.isLoading.next(true);
      service.isLoading.subscribe((value) => {
        expect(value).toBeTrue();
        done();
      });
    });

    it('should emit false when next(false) is called after true', (done) => {
      service.isLoading.next(true);
      service.isLoading.next(false);
      service.isLoading.subscribe((value) => {
        expect(value).toBeFalse();
        done();
      });
    });

    it('should reflect the latest emitted value via getValue()', () => {
      service.isLoading.next(true);
      expect(service.isLoading.getValue()).toBeTrue();

      service.isLoading.next(false);
      expect(service.isLoading.getValue()).toBeFalse();
    });

    it('should allow multiple subscribers to receive the current value', () => {
      service.isLoading.next(true);
      const received: boolean[] = [];
      service.isLoading.subscribe(v => received.push(v));
      service.isLoading.subscribe(v => received.push(v));
      expect(received).toEqual([true, true]);
    });

    it('should notify subscribers when value changes', () => {
      const received: boolean[] = [];
      service.isLoading.subscribe(v => received.push(v)); // captures initial false
      service.isLoading.next(true);
      service.isLoading.next(false);
      expect(received).toEqual([false, true, false]);
    });
  });
});
