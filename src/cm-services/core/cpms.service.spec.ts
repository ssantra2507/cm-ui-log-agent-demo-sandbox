import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CPMSMapper, CPMSService } from 'projects/cm-midas-api';
import { CpmsService } from './cpms.service';

describe('CpmsService', () => {
  let service: CpmsService;
  let apiSpy: { getCPMSMapping: jasmine.Spy; setCPMSMapping: jasmine.Spy };

  beforeEach(() => {
    apiSpy = jasmine.createSpyObj('CPMSService', ['getCPMSMapping', 'setCPMSMapping']);

    TestBed.configureTestingModule({
      providers: [CpmsService, { provide: CPMSService, useValue: apiSpy }],
    });

    service = TestBed.inject(CpmsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getMapping', () => {
    // Verifies getMapping delegates to the generated client's getCPMSMapping() and returns its value unchanged.
    it('should delegate to CPMSService.getCPMSMapping and return the mapping graph', () => {
      const mockGraph = { Groups: [], LockID: 1 } as unknown as CPMSMapper;
      apiSpy.getCPMSMapping.and.returnValue(of(mockGraph) as any);

      let result: CPMSMapper | undefined;
      service.getMapping().subscribe((value) => (result = value));

      expect(apiSpy.getCPMSMapping).toHaveBeenCalledTimes(1);
      expect(apiSpy.getCPMSMapping).toHaveBeenCalledWith();
      expect(result).toBe(mockGraph);
    });
  });

  describe('setMapping', () => {
    // Verifies setMapping passes the whole graph through to CPMSService.setCPMSMapping unchanged and
    // returns the setter's Integer result.
    it('should delegate to CPMSService.setCPMSMapping with the whole graph and return the result', () => {
      const graph = { Groups: [{ DictName: 'TEST' }] } as unknown as CPMSMapper;
      apiSpy.setCPMSMapping.and.returnValue(of(1) as any);

      let result: number | undefined;
      service.setMapping(graph).subscribe((value) => (result = value));

      expect(apiSpy.setCPMSMapping).toHaveBeenCalledTimes(1);
      expect(apiSpy.setCPMSMapping).toHaveBeenCalledWith(graph);
      expect(result).toBe(1);
    });

    // Confirms a non-positive setter result (failure) is still surfaced verbatim to the caller
    // (the component, not this wrapper, decides what a non-positive value means — CF-027).
    it('should surface a non-positive setter result unchanged', () => {
      const graph = { Groups: [] } as unknown as CPMSMapper;
      apiSpy.setCPMSMapping.and.returnValue(of(0) as any);

      let result: number | undefined;
      service.setMapping(graph).subscribe((value) => (result = value));

      expect(result).toBe(0);
    });
  });
});
