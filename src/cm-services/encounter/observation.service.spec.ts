import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { ObservationService } from './observation.service';
import { EncounterService as ApiEncounterService } from 'projects/cm-midas-api';

describe('ObservationService', () => {
  let service: ObservationService;
  let apiEncounterService: ApiEncounterService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ApiEncounterService],
    });
    service = TestBed.inject(ObservationService);
    apiEncounterService = TestBed.inject(ApiEncounterService);
  });

  // Verifies the wrapper service is constructed via DI
  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('getObservation', () => {
    // Verifies inquiry mode (OBSVI) passes isInquiry = true to the API client
    it('should pass true for inquiryMode when functionCode is OBSVI', () => {
      const spy = spyOn(apiEncounterService, 'getObservation').and.returnValue(of({}) as any);

      service.getObservation(42, 'OBSVI' as any);

      expect(spy).toHaveBeenCalledWith(42, true);
    });

    // Verifies entry mode (OBSVE) passes isInquiry = false to the API client
    it('should pass false for inquiryMode when functionCode is OBSVE', () => {
      const spy = spyOn(apiEncounterService, 'getObservation').and.returnValue(of({}) as any);

      service.getObservation(7, 'OBSVE' as any);

      expect(spy).toHaveBeenCalledWith(7, false);
    });

    // Verifies the encounterOID argument is forwarded unchanged
    it('should forward the encounterOID to the API client', () => {
      const spy = spyOn(apiEncounterService, 'getObservation').and.returnValue(of({}) as any);

      service.getObservation(99, 'OBSVE' as any);

      expect(spy).toHaveBeenCalledWith(99, false);
    });

    // Verifies the Observable returned by the API client is returned through
    it('should return the observable produced by the API client', (done) => {
      const response = { Data: { OID: 1 } } as any;
      spyOn(apiEncounterService, 'getObservation').and.returnValue(of(response));

      service.getObservation(1, 'OBSVE' as any).subscribe((result) => {
        expect(result).toBe(response);
        done();
      });
    });
  });

  describe('setObservation', () => {
    // Verifies the observation data is wrapped in the tuple's Data property
    it('should wrap the observation in the tuple Data property', () => {
      const spy = spyOn(apiEncounterService, 'setObservation').and.returnValue(of(1) as any);
      const observation = { OID: 5 } as any;

      service.setObservation(observation);

      expect(spy).toHaveBeenCalledWith(
        jasmine.objectContaining({ Data: observation, ExtScreenData: undefined })
      );
    });

    // Verifies extended-screen (User Fields) data is included when provided
    it('should include extScreenData when provided', () => {
      const spy = spyOn(apiEncounterService, 'setObservation').and.returnValue(of(1) as any);
      const observation = { OID: 5 } as any;
      const extScreenData = { RootField: {} } as any;

      service.setObservation(observation, extScreenData);

      expect(spy).toHaveBeenCalledWith(
        jasmine.objectContaining({ Data: observation, ExtScreenData: extScreenData })
      );
    });

    // Verifies the saved OID Observable from the API client is returned through
    it('should return the observable produced by the API client', (done) => {
      spyOn(apiEncounterService, 'setObservation').and.returnValue(of(123) as any);

      service.setObservation({ OID: 0 } as any).subscribe((oid) => {
        expect(oid).toBe(123);
        done();
      });
    });
  });
});
