import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EnvironmentService } from 'src/cm-services/core/environment.service';
import { isNhsnMode, NHSN_MODES, NhsnRecomputationService } from './nhsn-recomputation.service';

describe('NhsnRecomputationService', () => {
  let service: NhsnRecomputationService;
  let httpMock: HttpTestingController;
  let environmentMock: { Config: { ApiUrl?: string } | null };

  beforeEach(() => {
    environmentMock = { Config: { ApiUrl: 'https://api.test' } };

    TestBed.configureTestingModule({
      providers: [
        NhsnRecomputationService,
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: EnvironmentService, useValue: environmentMock },
      ],
    });

    service = TestBed.inject(NhsnRecomputationService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  describe('NHSN_MODES', () => {
    // The two literals the server's exact-match switch accepts, in radio order.
    it('should contain exactly AllScores and MissingScoresOnly', () => {
      expect([...NHSN_MODES]).toEqual(['AllScores', 'MissingScoresOnly']);
    });
  });

  describe('isNhsnMode', () => {
    // Guard accepts each known literal.
    it('should return true for every value in NHSN_MODES', () => {
      NHSN_MODES.forEach((mode) => expect(isNhsnMode(mode)).toBeTrue());
    });

    // Guard rejects an unknown string (no case-folding, no fallback).
    it('should return false for an unknown or differently-cased string', () => {
      expect(isNhsnMode('allscores')).toBeFalse();
      expect(isNhsnMode('')).toBeFalse();
    });

    // Guard rejects non-strings, including the enum's numeric values.
    it('should return false for non-string values', () => {
      expect(isNhsnMode(1)).toBeFalse();
      expect(isNhsnMode(null)).toBeFalse();
      expect(isNhsnMode(undefined)).toBeFalse();
      expect(isNhsnMode({ Mode: 'AllScores' })).toBeFalse();
    });
  });

  describe('compute', () => {
    // POSTs { Mode } to api/NhsnRecomputation/compute under the configured ApiUrl and relays the Boolean.
    it('should POST the mode to the compute endpoint and emit the response', () => {
      let result: boolean | undefined;
      service.compute('MissingScoresOnly').subscribe((r) => (result = r));

      const req = httpMock.expectOne('https://api.test/api/NhsnRecomputation/compute');
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ Mode: 'MissingScoresOnly' });
      req.flush(true);

      expect(result).toBeTrue();
    });

    // A server error propagates to the caller (no catchError), so the success message is never shown.
    it('should propagate HTTP errors to the subscriber', () => {
      let errored = false;
      service.compute('AllScores').subscribe({ error: () => (errored = true) });

      httpMock
        .expectOne('https://api.test/api/NhsnRecomputation/compute')
        .flush('Forbidden', { status: 403, statusText: 'Forbidden' });

      expect(errored).toBeTrue();
    });

    // baseUrl falls back to '' when Config has no ApiUrl.
    it('should use a relative URL when ApiUrl is not configured', () => {
      environmentMock.Config = {};
      service.compute('AllScores').subscribe();

      httpMock.expectOne('/api/NhsnRecomputation/compute').flush(true);
    });

    // baseUrl falls back to '' when Config itself is missing.
    it('should use a relative URL when Config is null', () => {
      environmentMock.Config = null;
      service.compute('AllScores').subscribe();

      httpMock.expectOne('/api/NhsnRecomputation/compute').flush(true);
    });
  });
});
