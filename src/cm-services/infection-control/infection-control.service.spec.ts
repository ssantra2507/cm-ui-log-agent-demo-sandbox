import { TestBed } from '@angular/core/testing';
import { InfectionControlService as ApiInfectionControlService } from 'projects/cm-midas-api/api/infectionControl.service';
import { of } from 'rxjs';
import { InfectionControlService } from './infection-control.service';

describe('InfectionControlService', () => {
  let service: InfectionControlService;

  // Every method is a pass-through to the generated API client, so the client is fully spied
  const apiServiceMock = {
    getInfectionComments: jasmine.createSpy('getInfectionComments'),
  };

  beforeEach(() => {
    // Reset call history and restore synchronous emissions between tests
    apiServiceMock.getInfectionComments.calls.reset();
    apiServiceMock.getInfectionComments.and.returnValue(of('some comment'));

    TestBed.configureTestingModule({
      providers: [
        InfectionControlService,
        { provide: ApiInfectionControlService, useValue: apiServiceMock },
      ],
    });

    service = TestBed.inject(InfectionControlService);
  });

  // INITIAL STATE
  describe('INITIAL STATE', () => {
    // Verifies the root-provided service resolves from the injector
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  describe('getInfectionComments()', () => {
    // Verifies the infection OID is forwarded for the comments sidebar fetch
    it('should call the API with the infection OID', () => {
      service.getInfectionComments(321).subscribe();
      expect(apiServiceMock.getInfectionComments).toHaveBeenCalledOnceWith(321);
    });

    // Verifies the comment text passes through
    it('should emit the comment text returned by the API', () => {
      apiServiceMock.getInfectionComments.and.returnValue(of('Contact isolation'));

      let emitted: string | undefined;
      service.getInfectionComments(321).subscribe((r) => (emitted = r));

      expect(emitted).toBe('Contact isolation');
    });

    // Verifies an empty comment string is propagated as-is
    it('should emit an empty string when there is no comment', () => {
      apiServiceMock.getInfectionComments.and.returnValue(of(''));

      let emitted: string | undefined;
      service.getInfectionComments(321).subscribe((r) => (emitted = r));

      expect(emitted).toBe('');
    });
  });

  // ERROR HANDLING
  describe('ERROR HANDLING', () => {
    // Verifies API errors are not swallowed by the wrapper — the caller still sees them
    it('should propagate an API error to the subscriber', () => {
      const failure = new Error('API down');
      apiServiceMock.getInfectionComments.and.returnValue(
        new (class {
          subscribe(observer: { error: (e: unknown) => void }) {
            observer.error(failure);
            return { unsubscribe: () => undefined };
          }
        })() as never,
      );

      let caught: unknown;
      service.getInfectionComments(321).subscribe({ error: (e) => (caught = e) });

      expect(caught).toBe(failure);
    });
  });
});
