import { CanDeactivateGuard, CanComponentDeactivate } from './canDeactivate.guard';
import { Observable, of } from 'rxjs';

describe('CanDeactivateGuard', () => {
  let guard: CanDeactivateGuard;

  beforeEach(() => {
    guard = new CanDeactivateGuard();
  });

  it('should be created', () => {
    expect(guard).toBeTruthy();
  });

  it('should return true when component has no canDeactivate method', () => {
    const component = {} as CanComponentDeactivate;
    const result = guard.canDeactivate(component);
    expect(result).toBeTrue();
  });

  it('should return true when component.canDeactivate is undefined', () => {
    const component = { canDeactivate: undefined } as unknown as CanComponentDeactivate;
    const result = guard.canDeactivate(component);
    expect(result).toBeTrue();
  });

  it('should return true when component.canDeactivate is null', () => {
    const component = { canDeactivate: null } as unknown as CanComponentDeactivate;
    const result = guard.canDeactivate(component);
    expect(result).toBeTrue();
  });

  it('should call component.canDeactivate and return its boolean result', () => {
    const component: CanComponentDeactivate = {
      canDeactivate: jasmine.createSpy('canDeactivate').and.returnValue(true),
    };
    const result = guard.canDeactivate(component);
    expect(component.canDeactivate).toHaveBeenCalled();
    expect(result).toBeTrue();
  });

  it('should return false when component.canDeactivate returns false', () => {
    const component: CanComponentDeactivate = {
      canDeactivate: jasmine.createSpy('canDeactivate').and.returnValue(false),
    };
    const result = guard.canDeactivate(component);
    expect(result).toBeFalse();
  });

  it('should return an Observable<boolean> when component.canDeactivate returns an Observable', (done: DoneFn) => {
    const component: CanComponentDeactivate = {
      canDeactivate: jasmine.createSpy('canDeactivate').and.returnValue(of(true)),
    };
    const result = guard.canDeactivate(component) as Observable<boolean>;
    expect(component.canDeactivate).toHaveBeenCalled();
    result.subscribe((value) => {
      expect(value).toBeTrue();
      done();
    });
  });

  it('should return Observable<false> when component.canDeactivate returns Observable(false)', (done: DoneFn) => {
    const component: CanComponentDeactivate = {
      canDeactivate: jasmine.createSpy('canDeactivate').and.returnValue(of(false)),
    };
    const result = guard.canDeactivate(component) as Observable<boolean>;
    result.subscribe((value) => {
      expect(value).toBeFalse();
      done();
    });
  });
});
