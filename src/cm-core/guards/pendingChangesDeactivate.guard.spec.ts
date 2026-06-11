import { of } from 'rxjs';
import { PendingChangesGuard } from './pendingChangesDeactivate.guard';

describe('PendingChangesGuard', () => {
  let guard: PendingChangesGuard;

  function createMockComponent(overrides: Record<string, unknown> = {}): any {
    return {
      isDirty: false,
      selectedReviewer: { OID: 100 },
      selectedAssignedTo: { OID: 200 },
      selectedLocation: { OID: 300 },
      reviewDate: '01/01/2026',
      getBatchPayload: jasmine.createSpy('getBatchPayload').and.returnValue({ data: [] }),
      saveToast: jasmine.createSpy('saveToast'),
      worklistService: {
        saveWorklistBatch: jasmine.createSpy('saveWorklistBatch').and.returnValue(of(true)),
      },
      ...overrides,
    };
  }

  beforeEach(() => {
    guard = new PendingChangesGuard();
  });

  it('should be created', () => {
    expect(guard).toBeTruthy();
  });

  it('should return true when component is null', () => {
    const result = guard.canDeactivate(null as any);
    expect(result).toBeTrue();
  });

  it('should return true when component is undefined', () => {
    const result = guard.canDeactivate(undefined as any);
    expect(result).toBeTrue();
  });

  it('should return true when component.isDirty is false', () => {
    const component = createMockComponent({ isDirty: false });
    const result = guard.canDeactivate(component);
    expect(result).toBeTrue();
  });

  describe('when component.isDirty is true', () => {
    it('should call saveWorklistBatch with correct parameters', () => {
      const component = createMockComponent({ isDirty: true });
      guard.canDeactivate(component);

      expect(component.worklistService.saveWorklistBatch).toHaveBeenCalledWith(
        100, 200, '01/01/2026', 300, { data: [] }
      );
    });

    it('should set isDirty to false and call saveToast(true) on success', (done: DoneFn) => {
      const component = createMockComponent({ isDirty: true });
      const result$ = guard.canDeactivate(component) as any;

      result$.subscribe((value: boolean) => {
        expect(value).toBeTrue();
        expect(component.isDirty).toBeFalse();
        expect(component.saveToast).toHaveBeenCalledWith(true);
        done();
      });
    });

    it('should use reviewerOID as assignedToOID when selectedAssignedTo.OID is falsy (0)', () => {
      const component = createMockComponent({
        isDirty: true,
        selectedAssignedTo: { OID: 0 },
      });
      guard.canDeactivate(component);

      expect(component.worklistService.saveWorklistBatch).toHaveBeenCalledWith(
        100, 100, '01/01/2026', 300, { data: [] }
      );
    });

    it('should use reviewerOID as assignedToOID when selectedAssignedTo is null', () => {
      const component = createMockComponent({
        isDirty: true,
        selectedAssignedTo: null,
      });
      guard.canDeactivate(component);

      expect(component.worklistService.saveWorklistBatch).toHaveBeenCalledWith(
        100, 100, '01/01/2026', 300, { data: [] }
      );
    });

    it('should handle null selectedReviewer', () => {
      const component = createMockComponent({
        isDirty: true,
        selectedReviewer: null,
        selectedAssignedTo: { OID: 200 },
      });
      guard.canDeactivate(component);

      expect(component.worklistService.saveWorklistBatch).toHaveBeenCalledWith(
        undefined, 200, '01/01/2026', 300, { data: [] }
      );
    });

    it('should handle null selectedLocation', () => {
      const component = createMockComponent({
        isDirty: true,
        selectedLocation: null,
      });
      guard.canDeactivate(component);

      expect(component.worklistService.saveWorklistBatch).toHaveBeenCalledWith(
        100, 200, '01/01/2026', undefined, { data: [] }
      );
    });

    it('should handle all optional properties being null', () => {
      const component = createMockComponent({
        isDirty: true,
        selectedReviewer: null,
        selectedAssignedTo: null,
        selectedLocation: null,
      });
      guard.canDeactivate(component);

      expect(component.worklistService.saveWorklistBatch).toHaveBeenCalledWith(
        undefined, undefined, '01/01/2026', undefined, { data: [] }
      );
    });

    it('should return an Observable when isDirty is true', () => {
      const component = createMockComponent({ isDirty: true });
      const result = guard.canDeactivate(component);
      expect(typeof result).not.toBe('boolean');
      expect((result as any).subscribe).toBeDefined();
    });

    it('should handle saveWorklistBatch returning false (unsuccessful save)', (done: DoneFn) => {
      const component = createMockComponent({
        isDirty: true,
        worklistService: {
          saveWorklistBatch: jasmine.createSpy('saveWorklistBatch').and.returnValue(of(false)),
        },
      });
      const result$ = guard.canDeactivate(component) as any;

      result$.subscribe((value: any) => {
        // When successful is false, the map callback returns undefined (no explicit return)
        expect(value).toBeUndefined();
        expect(component.isDirty).toBeTrue();
        expect(component.saveToast).not.toHaveBeenCalled();
        done();
      });
    });

    it('should handle saveWorklistBatch returning null (unsuccessful save)', (done: DoneFn) => {
      const component = createMockComponent({
        isDirty: true,
        worklistService: {
          saveWorklistBatch: jasmine.createSpy('saveWorklistBatch').and.returnValue(of(null)),
        },
      });
      const result$ = guard.canDeactivate(component) as any;

      result$.subscribe((value: any) => {
        expect(value).toBeUndefined();
        expect(component.isDirty).toBeTrue();
        done();
      });
    });

    it('should call saveToast(false) and return false when saveWorklistBatch throws an error', (done: DoneFn) => {
      const { throwError } = require('rxjs');
      const component = createMockComponent({
        isDirty: true,
        worklistService: {
          saveWorklistBatch: jasmine.createSpy('saveWorklistBatch').and.returnValue(throwError(() => new Error('save failed'))),
        },
      });
      spyOn(console, 'log');
      const result$ = guard.canDeactivate(component) as any;
      result$.subscribe((value: boolean) => {
        expect(value).toBeFalse();
        expect(component.saveToast).toHaveBeenCalledWith(false);
        expect(console.log).toHaveBeenCalled();
        done();
      });
    });

    it('should use selectedAssignedTo.OID when it is truthy', () => {
      const component = createMockComponent({
        isDirty: true,
        selectedAssignedTo: { OID: 999 },
      });
      guard.canDeactivate(component);

      expect(component.worklistService.saveWorklistBatch).toHaveBeenCalledWith(
        100, 999, '01/01/2026', 300, { data: [] }
      );
    });
  });
});
