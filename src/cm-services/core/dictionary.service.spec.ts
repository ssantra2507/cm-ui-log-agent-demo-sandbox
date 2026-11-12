import { provideHttpClient, withXhr } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EventEmitter } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  CoreService as ApiCoreService,
  DictDisplayFields,
  DictFetch,
  DictFilter,
  DictIndexExactMatch,
  Dictionary,
  DictSearchIndices,
  MidasFunctions,
  SortColumnDirection,
} from 'projects/cm-midas-api';
import { DictionaryService as ApiDictionaryService } from 'projects/cm-midas-api/api/dictionary.service';
import { of, Subject, throwError } from 'rxjs';
import { FavoritesService } from 'src/cm-services/public-api';
import { AuthenticationService } from './authentication.service';
import { DictionaryService } from './dictionary.service';

describe('DictionaryService', () => {
  let service: DictionaryService;
  let apiCoreMock: jasmine.SpyObj<ApiCoreService>;
  let authServiceMock: {
    logoutEvent: EventEmitter<void>;
    Config: { DictLookupMaxToReturn: number; DictLookupDefaultPageSize: number; ApiUrl: string };
    isFunctionSupported: jasmine.Spy;
    hasFunctionOrWorklistFunctionSecurity: jasmine.Spy;
    getUser: jasmine.Spy;
    isSiteSSO: jasmine.Spy;
  };
  let favoriteServiceMock: { isFocusFunction: jasmine.Spy; getFocusText: jasmine.Spy };
  let httpMock: HttpTestingController;

  beforeEach(() => {
    apiCoreMock = jasmine.createSpyObj('CoreService', [
      'dictionaryLookup',
      'dictionariesLookup',
      'nextDictionaryPage',
      'previousDictionaryPage',
      'getDictionaryPage',
      'nextDictionaryCode',
      'cancelDictionaryCode',
      'saveDictionaryEntry',
      'hasAddOrEditPermission',
      'isDictionaryVersionOK',
    ]);

    authServiceMock = {
      logoutEvent: new EventEmitter<void>(),
      Config: { DictLookupMaxToReturn: 100, DictLookupDefaultPageSize: 25, ApiUrl: 'https://midas/api-root' },
      isFunctionSupported: jasmine.createSpy('isFunctionSupported').and.returnValue(true),
      hasFunctionOrWorklistFunctionSecurity: jasmine
        .createSpy('hasFunctionOrWorklistFunctionSecurity')
        .and.returnValue(false),
      getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 7 }),
      // AB#1780622: default to a non-SSO site so existing updateFavoriteList behavior is unaffected;
      // the dedicated SSO describe block below overrides per-test.
      isSiteSSO: jasmine.createSpy('isSiteSSO').and.returnValue(false),
    };

    favoriteServiceMock = {
      isFocusFunction: jasmine.createSpy('isFocusFunction').and.returnValue(false),
      getFocusText: jasmine.createSpy('getFocusText').and.callFake((text: string) => text),
    };

    TestBed.configureTestingModule({
      providers: [
        DictionaryService,
        provideHttpClient(withXhr()),
        provideHttpClientTesting(),
        { provide: ApiCoreService, useValue: apiCoreMock },
        { provide: AuthenticationService, useValue: authServiceMock },
        { provide: FavoritesService, useValue: favoriteServiceMock },
        // The generated API client's own `DictionaryService` (aliased here) — plain @Injectable(),
        // not providedIn: 'root', so it must be supplied explicitly or the wrapper's constructor
        // can't resolve its 4th param.
        { provide: ApiDictionaryService, useValue: jasmine.createSpyObj('ApiDictionaryService', ['dictMaintGet']) },
      ],
    });

    service = TestBed.inject(DictionaryService);
    httpMock = TestBed.inject(HttpTestingController);

    // Static cache persists across tests — clear it
    (DictionaryService as any).dictionaryCache.clear();
    (DictionaryService as any).lookupCache.clear();
  });

  afterEach(() => {
    // Don't leak cached dictionaries into later spec files that share the static cache.
    (DictionaryService as any).dictionaryCache.clear();
    (DictionaryService as any).lookupCache.clear();
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });

    it('should initialise careManagementFunctions', () => {
      expect(service['careManagementFunctions']).toBeDefined();
    });
  });

  // ─── Constructor – logoutEvent clears dictionaryCache ───────────────────────

  describe('Constructor – logoutEvent subscription', () => {
    it('should clear dictionaryCache when logoutEvent fires', () => {
      (DictionaryService as any).dictionaryCache.set('MIDRSK' as Dictionary, { DictNum: 'MIDRSK' });
      expect((DictionaryService as any).dictionaryCache.size).toBe(1);

      authServiceMock.logoutEvent.emit();

      expect((DictionaryService as any).dictionaryCache.size).toBe(0);
    });
  });

  // ─── getFilemanDictionaryEnum ───────────────────────────────────────────────

  describe('getFilemanDictionaryEnum', () => {
    afterEach(() => {
      httpMock.verify();
    });

    it('should read the fileman route for the number it was given', () => {
      service.getFilemanDictionaryEnum(342).subscribe();

      const request = httpMock.expectOne('https://midas/api-root/api/Core/dictionary/filemanenum/342');
      expect(request.request.method).toBe('GET');
      request.flush('ProviderGroups_242');
    });

    it('should return the dictionary the server named', () => {
      let named: Dictionary | null;
      service.getFilemanDictionaryEnum(342).subscribe((value) => (named = value));

      httpMock.expectOne('https://midas/api-root/api/Core/dictionary/filemanenum/342').flush('ProviderGroups_242');

      expect(named).toBe('ProviderGroups_242' as Dictionary);
    });

    it('should strip the quotes a JSON string answer carries', () => {
      let named: Dictionary | null;
      service.getFilemanDictionaryEnum(105).subscribe((value) => (named = value));

      httpMock.expectOne('https://midas/api-root/api/Core/dictionary/filemanenum/105').flush('"Locations_5"');

      expect(named).toBe('Locations_5' as Dictionary);
    });

    it('should answer null when the server names no dictionary', () => {
      let named: Dictionary | null = 'Payer_31' as Dictionary;
      service.getFilemanDictionaryEnum(9999).subscribe((value) => (named = value));

      httpMock.expectOne('https://midas/api-root/api/Core/dictionary/filemanenum/9999').flush('None');

      expect(named).toBeNull();
    });
  });

  // ─── getDictionary ───────────────────────────────────────────────────────────

  describe('getDictionary', () => {
    beforeEach(() => {
      apiCoreMock.dictionaryLookup.and.returnValue(of(null) as any);
      spyOn(sessionStorage, 'getItem').and.returnValue(null);
    });

    it('should call apiCoreService.dictionaryLookup', () => {
      service.getDictionary(Dictionary.FocusRestriction105);
      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalled();
    });

    it('should include DictNum in request body', () => {
      service.getDictionary(Dictionary.FocusRestriction105);
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).DictNum).toBe(Dictionary.FocusRestriction105);
    });

    it('should set FacilityOID when rdeFormParams is present in sessionStorage', () => {
      (sessionStorage.getItem as jasmine.Spy).and.returnValue(JSON.stringify({ FacilityOID: 99 }));
      service.getDictionary(Dictionary.FocusRestriction105, {});
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).FacilityOID).toBe(99);
    });

    it('should NOT set FacilityOID when rdeFormParams is null', () => {
      service.getDictionary(Dictionary.FocusRestriction105, {});
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).FacilityOID).toBeUndefined();
    });

    it('should use addlParameters.SearchColumn when truthy', () => {
      service.getDictionary(Dictionary.FocusRestriction105, { SearchColumn: 2 } as any);
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).SearchColumn).toBe(2);
    });

    it('should default SearchColumn to empty string when falsy', () => {
      service.getDictionary(Dictionary.FocusRestriction105, {});
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).SearchColumn).toBe('');
    });

    it('should use addlParameters.EncounterOID when set', () => {
      service.getDictionary(Dictionary.FocusRestriction105, { EncounterOID: 77 });
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).EncounterOID).toBe(77);
    });

    it('should pass null EncounterOID through when explicitly set to null', () => {
      // The ?? 0 default is overwritten by the addlParameters spread; null is passed as-is
      service.getDictionary(Dictionary.FocusRestriction105, { EncounterOID: null });
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).EncounterOID).toBeNull();
    });

    it('should use DictLookupMaxToReturn from Config', () => {
      service.getDictionary(Dictionary.FocusRestriction105);
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).MaxToReturn).toBe(100);
    });

    it('should add DictLookupDefaultPageSize when paging=true and no PageSize provided', () => {
      service.getDictionary(Dictionary.FocusRestriction105, {}, true);
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).PageSize).toBe(25);
    });

    it('should use provided PageSize over default when paging=true', () => {
      service.getDictionary(Dictionary.FocusRestriction105, { PageSize: 50 }, true);
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).PageSize).toBe(50);
    });

    it('should use addlParameters.PageSize when FromFocusList=true', () => {
      service.getDictionary(Dictionary.FocusRestriction105, { FromFocusList: true, PageSize: 10 } as any, true);
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).PageSize).toBe(10);
    });

    it('should NOT add PageSize when paging=false', () => {
      service.getDictionary(Dictionary.FocusRestriction105, {}, false);
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).PageSize).toBeUndefined();
    });

    it('should page FocusDefnConditions at the config default (not the former hardcoded 500)', () => {
      service.getDictionary(Dictionary.FocusDefnConditions, {});
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).PageSize).toBe(25);
    });

    it('should honor a caller-supplied PageSize for FocusDefnConditions', () => {
      service.getDictionary(Dictionary.FocusDefnConditions, { PageSize: 50 });
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).PageSize).toBe(50);
    });

    it('should send the legacy FocusDefnConditions key set with defaults when no parameters are supplied', () => {
      service.getDictionary(Dictionary.FocusDefnConditions, {});
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      const b = body as any;
      expect(b.DictNum).toBe(Dictionary.FocusDefnConditions);
      expect(b.Input).toBe('?');
      expect(b.MaxToReturn).toBe(10000);
      expect(b.DisplayFields).toBe(DictDisplayFields.Name);
      expect(b.LookupID).toBeUndefined();
      expect(b.FunctionCode).toBeUndefined();
      expect(b.Filter).toBe(DictFilter.DefaultValue);
      expect(b.Fetch).toBe(DictFetch.DefaultValue);
      expect(b.IndexExactMatch).toBe(DictIndexExactMatch.DefaultValue);
      expect(b.SearchIndices).toBe(DictSearchIndices.DefaultValue);
      expect(b.EncounterOID).toBe(0);
      expect(b.EpisodeOID).toBe(0);
      expect(b.ShowDeactivatedTerms).toBeFalse();
      expect(b.UserOID).toBe(7);
      expect(b.LookupPayerOID).toBe(0);
      expect(b.SortColumn).toBe(0);
      expect(b.SortColumnDirection).toBe(SortColumnDirection.Descending);
      expect(b.SearchColumn).toBe('');
    });

    it('should forward caller-supplied FocusDefnConditions values (Input, MaxToReturn, DisplayFields, LookupID, FunctionCode)', () => {
      service.getDictionary(Dictionary.FocusDefnConditions, {
        Input: 'AB',
        MaxToReturn: 20,
        DisplayFields: DictDisplayFields.DefaultValue,
        LookupID: '123.4',
        FunctionCode: 'FD',
      } as any);
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      const b = body as any;
      expect(b.Input).toBe('AB');
      expect(b.MaxToReturn).toBe(20);
      expect(b.DisplayFields).toBe(DictDisplayFields.DefaultValue);
      expect(b.LookupID).toBe('123.4');
      expect(b.FunctionCode).toBe('FD');
    });

    it('should default FocusDefnConditions UserOID to 0 when there is no current user', () => {
      authServiceMock.getUser.and.returnValue(null);
      service.getDictionary(Dictionary.FocusDefnConditions, {});
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).UserOID).toBe(0);
    });

    it('should default FocusDefnConditions UserOID to 0 when the user has no OID', () => {
      authServiceMock.getUser.and.returnValue({});
      service.getDictionary(Dictionary.FocusDefnConditions, {});
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).UserOID).toBe(0);
    });

    it('should not read RdeFormParams from sessionStorage for FocusDefnConditions', () => {
      service.getDictionary(Dictionary.FocusDefnConditions, {});
      expect(sessionStorage.getItem).not.toHaveBeenCalled();
    });

    it('should tolerate undefined addlParameters for FocusDefnConditions', () => {
      service.getDictionary(Dictionary.FocusDefnConditions, undefined);
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).Input).toBe('?');
      expect((body as any).PageSize).toBe(25);
    });
  });

  // ─── getDictionaries ─────────────────────────────────────────────────────────

  describe('getDictionaries', () => {
    const DICT_A = Dictionary.FocusRestriction105;
    const DICT_B = 'MIDUR' as Dictionary;

    it('should call dictionariesLookup when no dictionaries are cached', (done) => {
      const apiResult = [{ DictNum: DICT_A, Terms: [] }] as any;
      apiCoreMock.dictionariesLookup.and.returnValue(of(apiResult));

      service.getDictionaries([DICT_A]).subscribe((result) => {
        expect(apiCoreMock.dictionariesLookup).toHaveBeenCalledWith([DICT_A]);
        expect(result.length).toBe(1);
        done();
      });
    });

    it('should NOT call dictionariesLookup with cached dictionaries when all are cached', (done) => {
      // iif evaluates its arguments eagerly, so dictionariesLookup is always called at the
      // argument-evaluation site — but it is called with an empty array (nothing to fetch)
      // and the cached item is returned from the pipe instead.
      const cached = { DictNum: DICT_A, Terms: [] } as any;
      (DictionaryService as any).dictionaryCache.set(DICT_A, cached);
      apiCoreMock.dictionariesLookup.and.returnValue(of([]) as any);

      service.getDictionaries([DICT_A]).subscribe((result) => {
        expect(apiCoreMock.dictionariesLookup).toHaveBeenCalledWith([]);
        expect(result).toContain(cached);
        done();
      });
    });

    it('should cache new dictionaries returned from API', (done) => {
      const apiResult = [{ DictNum: DICT_A, Terms: [] }] as any;
      apiCoreMock.dictionariesLookup.and.returnValue(of(apiResult));

      service.getDictionaries([DICT_A]).subscribe(() => {
        expect((DictionaryService as any).dictionaryCache.has(DICT_A)).toBeTrue();
        done();
      });
    });

    it('should merge cached and freshly fetched results when some are cached', (done) => {
      const cachedResult = { DictNum: DICT_A, Terms: [] } as any;
      const apiResult = [{ DictNum: DICT_B, Terms: [] }] as any;
      (DictionaryService as any).dictionaryCache.set(DICT_A, cachedResult);
      apiCoreMock.dictionariesLookup.and.returnValue(of(apiResult));

      service.getDictionaries([DICT_A, DICT_B]).subscribe((result) => {
        expect(result.length).toBe(2);
        expect(result).toContain(cachedResult);
        done();
      });
    });

    it('should return empty array when all are cached and result from iif(false) is []', (done) => {
      const cached = { DictNum: DICT_A } as any;
      (DictionaryService as any).dictionaryCache.set(DICT_A, cached);

      service.getDictionaries([DICT_A]).subscribe((result) => {
        // of([]) path → after map: push cached → result = [cached]
        expect(result).toContain(cached);
        done();
      });
    });
  });

  // ─── getBatch ────────────────────────────────────────────────────────────────

  describe('getBatch', () => {
    it('should call nextDictionaryPage for "next"', () => {
      apiCoreMock.nextDictionaryPage.and.returnValue(of(null) as any);
      service.getBatch('next', 5, 1);
      expect(apiCoreMock.nextDictionaryPage).toHaveBeenCalledWith(5);
    });

    it('should call previousDictionaryPage for "previous"', () => {
      apiCoreMock.previousDictionaryPage.and.returnValue(of(null) as any);
      service.getBatch('previous', 5, 1);
      expect(apiCoreMock.previousDictionaryPage).toHaveBeenCalledWith(5);
    });

    it('should call getDictionaryPage for "page" with workID and batchNumber', () => {
      apiCoreMock.getDictionaryPage.and.returnValue(of(null) as any);
      service.getBatch('page', 5, 3);
      expect(apiCoreMock.getDictionaryPage).toHaveBeenCalledWith(5, 3);
    });
  });

  // ─── getAutoAssignCode ───────────────────────────────────────────────────────

  describe('getAutoAssignCode', () => {
    it('should delegate to apiCoreService.nextDictionaryCode with provided fileManNo', () => {
      apiCoreMock.nextDictionaryCode.and.returnValue(of('CODE') as any);
      service.getAutoAssignCode(Dictionary.FocusRestriction105, 2);
      expect(apiCoreMock.nextDictionaryCode).toHaveBeenCalledWith(Dictionary.FocusRestriction105, 2);
    });

    it('should default fileManNo to 0', () => {
      apiCoreMock.nextDictionaryCode.and.returnValue(of('CODE') as any);
      service.getAutoAssignCode(Dictionary.FocusRestriction105);
      expect(apiCoreMock.nextDictionaryCode).toHaveBeenCalledWith(Dictionary.FocusRestriction105, 0);
    });
  });

  // ─── cancelAutoAssignCode ────────────────────────────────────────────────────

  describe('cancelAutoAssignCode', () => {
    it('should delegate to apiCoreService.cancelDictionaryCode with provided fileManNo', () => {
      apiCoreMock.cancelDictionaryCode.and.returnValue(of(null) as any);
      service.cancelAutoAssignCode(Dictionary.FocusRestriction105, '40', 1);
      expect(apiCoreMock.cancelDictionaryCode).toHaveBeenCalledWith(Dictionary.FocusRestriction105, '40', 1);
    });

    it('should default fileManNo to 0', () => {
      apiCoreMock.cancelDictionaryCode.and.returnValue(of(null) as any);
      service.cancelAutoAssignCode(Dictionary.FocusRestriction105, '40');
      expect(apiCoreMock.cancelDictionaryCode).toHaveBeenCalledWith(Dictionary.FocusRestriction105, '40', 0);
    });
  });

  // ─── saveDictionaryEntry ─────────────────────────────────────────────────────

  describe('saveDictionaryEntry', () => {
    it('should delegate to apiCoreService.saveDictionaryEntry with provided fileManNo', () => {
      apiCoreMock.saveDictionaryEntry.and.returnValue(of(1) as any);
      const entry = { DictNum: Dictionary.FocusRestriction105 } as any;
      service.saveDictionaryEntry(entry, 2);
      expect(apiCoreMock.saveDictionaryEntry).toHaveBeenCalledWith(entry, 2);
    });

    it('should default fileManNo to 0', () => {
      apiCoreMock.saveDictionaryEntry.and.returnValue(of(1) as any);
      const entry = { DictNum: Dictionary.FocusRestriction105 } as any;
      service.saveDictionaryEntry(entry);
      expect(apiCoreMock.saveDictionaryEntry).toHaveBeenCalledWith(entry, 0);
    });
  });

  // ─── getDictionaryLookup ─────────────────────────────────────────────────────

  describe('getDictionaryLookup', () => {
    it('should build correct body and call apiCoreService.dictionaryLookup', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(of(null) as any);
      service.getDictionaryLookup({ Dictionary: 'MIDRSK', DictLookupID: 1, DictSortID: 2 });
      const [body] = apiCoreMock.dictionaryLookup.calls.mostRecent().args;
      expect((body as any).DictNum).toBe('MIDRSK');
      expect((body as any).LookupID).toBe(1);
      expect((body as any).SortID).toBe(2);
      expect((body as any).MaxToReturn).toBe(1000);
    });

    const params = { Dictionary: 'FocusSubcriteria_144', DictLookupID: '429596', DictSortID: undefined };

    it('should share one in-flight HTTP call between identical requests', () => {
      const http$ = new Subject<any>();
      apiCoreMock.dictionaryLookup.and.returnValue(http$ as any);
      const received: any[] = [];

      service.getDictionaryLookup(params).subscribe((r) => received.push(r));
      service.getDictionaryLookup({ ...params }).subscribe((r) => received.push(r));
      http$.next({ Results: { Dict: [] } });
      http$.complete();

      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(1);
      expect(received.length).toBe(2);
      expect(received[0]).toEqual(received[1]);
      // Each field gets its own copy so one can't mutate another's options.
      expect(received[0]).not.toBe(received[1]);
    });

    it('should replay a completed response without calling the API again', () => {
      const response = { Results: { Dict: [] } };
      apiCoreMock.dictionaryLookup.and.returnValue(of(response) as any);

      service.getDictionaryLookup(params).subscribe();
      let replayed: any;
      service.getDictionaryLookup(params).subscribe((r) => (replayed = r));

      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(1);
      expect(replayed).toEqual(response);
    });

    it('should call the API separately for a different payload', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(of({}) as any);
      service.getDictionaryLookup(params).subscribe();
      service.getDictionaryLookup({ ...params, DictLookupID: '429597' }).subscribe();
      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(2);
    });

    it('should call the API again once the cached entry has expired', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(of({}) as any);
      const now = Date.now();
      const clock = spyOn(Date, 'now').and.returnValue(now);
      service.getDictionaryLookup(params).subscribe();

      clock.and.returnValue(now + (DictionaryService as any).lookupCacheTtlMs + 1);
      service.getDictionaryLookup(params).subscribe();

      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(2);
    });

    it('should evict a failed request so the next caller retries', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(throwError(() => new Error('boom')) as any);
      let error: unknown;
      service.getDictionaryLookup(params).subscribe({ error: (e) => (error = e) });
      expect(error).toEqual(new Error('boom'));

      apiCoreMock.dictionaryLookup.and.returnValue(of({}) as any);
      service.getDictionaryLookup(params).subscribe();
      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(2);
    });

    it('should make one call per DictNum: fields on the same DictNum share it, a different DictNum gets its own', () => {
      const dict1 = new Subject<any>();
      const dict2 = new Subject<any>();
      apiCoreMock.dictionaryLookup.and.callFake(((body: any) =>
        body.DictNum === 'FocusSubcriteria_144' ? dict1 : dict2) as any);
      const dict1Fields: any[] = [];
      let dict2Field: any;

      // Three fields on dictionary 1, one field on dictionary 2, all rendering at the same time.
      for (let i = 0; i < 3; i++) {
        service.getDictionaryLookup({ ...params }).subscribe((r) => dict1Fields.push(r));
      }
      service.getDictionaryLookup({ ...params, Dictionary: 'Facility_501' }).subscribe((r) => (dict2Field = r));
      const response1 = { Results: { Dict: [{ OID: 1 }] } };
      const response2 = { Results: { Dict: [{ OID: 2 }] } };
      dict1.next(response1);
      dict1.complete();
      dict2.next(response2);
      dict2.complete();

      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(2);
      const sentDictNums = apiCoreMock.dictionaryLookup.calls.allArgs().map(([body]) => (body as any).DictNum);
      expect(sentDictNums).toEqual(['FocusSubcriteria_144', 'Facility_501']);
      expect(dict1Fields).toEqual([response1, response1, response1]);
      expect(dict2Field).toEqual(response2);
    });

    it('clearLookupCache should make the next identical request call the API again', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(of({}) as any);
      service.getDictionaryLookup(params).subscribe();
      DictionaryService.clearLookupCache();
      service.getDictionaryLookup(params).subscribe();
      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(2);
    });

    it('should not leak one subscriber mutating the response to another', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(of({ Results: { Dict: [{ OID: 1, Name: 'Original' }] } }) as any);
      let first: any;
      let second: any;
      service.getDictionaryLookup(params).subscribe((r) => (first = r));
      first.Results.Dict[0].Name = 'Mutated';
      first.Results.Dict.push({ OID: 2 });

      service.getDictionaryLookup(params).subscribe((r) => (second = r));

      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(1);
      expect(second.Results.Dict).toEqual([{ OID: 1, Name: 'Original' }]);
    });

    it('should prune expired entries for other keys when a new entry is stored', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(of({}) as any);
      const now = Date.now();
      const clock = spyOn(Date, 'now').and.returnValue(now);
      service.getDictionaryLookup(params).subscribe();
      expect((DictionaryService as any).lookupCache.size).toBe(1);

      clock.and.returnValue(now + (DictionaryService as any).lookupCacheTtlMs + 1);
      service.getDictionaryLookup({ ...params, Dictionary: 'AccommodationType_76' }).subscribe();

      const keys = [...(DictionaryService as any).lookupCache.keys()];
      expect(keys.length).toBe(1);
      expect(keys[0]).toContain('AccommodationType_76');
    });

    it('should clear the lookup cache after a successful dictionary write', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(of({}) as any);
      apiCoreMock.saveDictionaryEntry.and.returnValue(of(1) as any);
      service.getDictionaryLookup(params).subscribe();

      service.saveDictionaryEntry({} as any).subscribe();
      service.getDictionaryLookup(params).subscribe();

      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(2);
    });

    it('should keep the lookup cache when a dictionary write fails', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(of({}) as any);
      apiCoreMock.saveDictionaryEntry.and.returnValue(throwError(() => new Error('save failed')) as any);
      service.getDictionaryLookup(params).subscribe();

      service.saveDictionaryEntry({} as any).subscribe({ error: () => undefined });
      service.getDictionaryLookup(params).subscribe();

      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(1);
    });

    it('should clear the lookup cache after a structured dictionary-maintenance save', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(of({}) as any);
      const apiDictionary = TestBed.inject(ApiDictionaryService) as any;
      apiDictionary.dictMaintAgencySet = jasmine.createSpy('dictMaintAgencySet').and.returnValue(of(5));
      service.getDictionaryLookup(params).subscribe();

      service.saveDictMaintAgency({} as any).subscribe();
      service.getDictionaryLookup(params).subscribe();

      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(2);
    });

    it('should clear the lookup cache on logout', () => {
      apiCoreMock.dictionaryLookup.and.returnValue(of({}) as any);
      service.getDictionaryLookup(params).subscribe();
      authServiceMock.logoutEvent.emit();
      service.getDictionaryLookup(params).subscribe();
      expect(apiCoreMock.dictionaryLookup).toHaveBeenCalledTimes(2);
    });
  });

  // ─── isDictionaryVersionOK ───────────────────────────────────────────────────

  describe('isDictionaryVersionOK', () => {
    it('should use default dictionary 20 when not provided', () => {
      apiCoreMock.isDictionaryVersionOK.and.returnValue(of(true) as any);
      service.isDictionaryVersionOK(100, '01/01/2024');
      expect(apiCoreMock.isDictionaryVersionOK).toHaveBeenCalledWith(20, 100, '01/01/2024');
    });

    it('should pass provided dictionary value', () => {
      apiCoreMock.isDictionaryVersionOK.and.returnValue(of(true) as any);
      service.isDictionaryVersionOK(100, '01/01/2024', 5);
      expect(apiCoreMock.isDictionaryVersionOK).toHaveBeenCalledWith(5, 100, '01/01/2024');
    });
  });

  // ─── hasAddOrEditPermission ──────────────────────────────────────────────────

  describe('hasAddOrEditPermission', () => {
    it('should delegate to apiCoreService.hasAddOrEditPermission', () => {
      apiCoreMock.hasAddOrEditPermission.and.returnValue(of(true) as any);
      service.hasAddOrEditPermission(Dictionary.FocusRestriction105);
      expect(apiCoreMock.hasAddOrEditPermission).toHaveBeenCalledWith(Dictionary.FocusRestriction105);
    });
  });

  // ─── selectedValuePass / getSelectedValue ────────────────────────────────────

  describe('selectedValuePass / getSelectedValue', () => {
    it('should emit value to getSelectedValue observable', (done) => {
      const mockValue = { Code: 'TEST', Name: 'Test Item' } as any;
      service.getSelectedValue().subscribe((val) => {
        expect(val).toBe(mockValue);
        done();
      });
      service.selectedValuePass(mockValue);
    });

    it('getSelectedValue should return a truthy observable', () => {
      expect(service.getSelectedValue()).toBeTruthy();
    });
  });

  // ─── focusOutObsMethod / getfocusOutObs ─────────────────────────────────────

  describe('focusOutObsMethod / getfocusOutObs', () => {
    it('should emit value to getfocusOutObs observable', (done) => {
      const mockValue = 'blur-event';
      service.getfocusOutObs().subscribe((val) => {
        expect(val).toBe(mockValue);
        done();
      });
      service.focusOutObsMethod(mockValue);
    });

    it('getfocusOutObs should return a truthy observable', () => {
      expect(service.getfocusOutObs()).toBeTruthy();
    });
  });

  // ─── updateFavoriteList ──────────────────────────────────────────────────────

  describe('updateFavoriteList', () => {
    beforeEach(() => {
      authServiceMock.isFunctionSupported.and.returnValue(true);
      favoriteServiceMock.isFocusFunction.and.returnValue(false);
      authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
    });

    // ── Null / unsupported guard ───────────────────────────────────────────────

    it('should return undefined when data is null', () => {
      expect(service.updateFavoriteList(null, 'Code', 'Name')).toBeUndefined();
    });

    it('should filter out items where isFunctionSupported returns false', () => {
      authServiceMock.isFunctionSupported.and.returnValue(false);
      const data = [{ FunctionCode: 'BOGUS', ButtonText: 'Unsupported' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(0);
    });

    it('should return empty array when data is empty', () => {
      const result = service.updateFavoriteList([], 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(0);
    });

    // ── code='Code' + isFocusFunction early exit ──────────────────────────────

    it('should keep focus item immediately when code=Code and isFocusFunction=true (no rename)', () => {
      favoriteServiceMock.isFocusFunction.and.returnValue(true);
      const data = [{ Code: 'FEE', Name: 'Focus Entry' }];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(1);
      expect(favoriteServiceMock.getFocusText).not.toHaveBeenCalled();
    });

    // ── Edit function (isEdit found) – kept + label rename ─────────────────────

    it('should keep edit function and strip " Entry" from label', () => {
      const data = [{ FunctionCode: MidasFunctions.URE, ButtonText: 'Concurrent Review Entry' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].ButtonText).not.toContain(' Entry');
      expect(result[0].ButtonText).toContain('Concurrent Review');
    });

    it('should rename "Quality Management" to "Quality Event"', () => {
      const data = [{ FunctionCode: MidasFunctions.QAE, ButtonText: 'Quality Management Entry' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result[0].ButtonText).toBe('Quality Event');
    });

    // ── QART / BBRT: Favorites label matches the Angular menu/pill, not the legacy caption ──

    it('should rename QART label to "QM Review Templates"', () => {
      const data = [{ FunctionCode: MidasFunctions.QART, ButtonText: 'Quality Review Template Definition' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result[0].ButtonText).toBe('QM Review Templates');
    });

    it('should rename BBRT label to "Blood Review Templates"', () => {
      const data = [{ FunctionCode: MidasFunctions.BBRT, ButtonText: 'Blood Review Template Definition' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result[0].ButtonText).toBe('Blood Review Templates');
    });

    it('should rename QART label on the Code/dictionary path too', () => {
      const data = [{ Code: MidasFunctions.QART, Name: 'Quality Review Template Definition' }];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result[0].Name).toBe('QM Review Templates');
    });

    it('should rename MG label to "Merge (Merge Patient/Encounter)" (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.MG, ButtonText: 'Patient/Encounter Merge' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].ButtonText).toBe('Merge (Merge Patient/Encounter)');
    });

    it('should rename MG label to "Merge (Merge Patient/Encounter)" (Code/dictionary path)', () => {
      const data = [{ Code: MidasFunctions.MG, Name: 'Patient/Encounter Merge' }];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Merge (Merge Patient/Encounter)');
    });

    // Task 18.28 — unconditional reconciliation (no live Cache to read the pre-existing caption from),
    // so the label is always forced to 'Change Encounter Facility (Change Facility)' for CFAC regardless
    // of the incoming ButtonText/Name.
    it('should rename CFAC label to "Change Encounter Facility (Change Facility)" (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.CFAC, ButtonText: 'Some Stale Cache Caption' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].ButtonText).toBe('Change Encounter Facility (Change Facility)');
    });

    it('should rename CFAC label to "Change Encounter Facility (Change Facility)" (Code/dictionary path)', () => {
      const data = [{ Code: MidasFunctions.CFAC, Name: 'Some Stale Cache Caption' }];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Change Encounter Facility (Change Facility)');
    });

    // Task 18.25 — same unconditional reconciliation as CFAC above, for Patient Data Management's
    // Record Delete tab (PTDEL).
    it('should rename PTDEL label to "Record Delete (Patient Delete)" (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.PTDEL, ButtonText: 'Patient Delete' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].ButtonText).toBe('Record Delete (Patient Delete)');
    });

    it('should rename PTDEL label to "Record Delete (Patient Delete)" (Code/dictionary path)', () => {
      const data = [{ Code: MidasFunctions.PTDEL, Name: 'Patient Delete' }];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Record Delete (Patient Delete)');
    });

    // Task 14.5 — STP/STPW merge into one Rule & Indicator Processing page/Favorite.
    it('should rename STPW label and keep code STPW (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.STPW, ButtonText: 'Worklist/Rule Processing' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].ButtonText).toBe('Rule & Indicator Processing (Worklist/Rule Processing, Indicator Processing)');
      expect(result[0].FunctionCode).toBe(MidasFunctions.STPW);
    });

    it('should rename STP label and normalise code to STPW when no STPW sibling exists (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.STP, ButtonText: 'Indicator Processing' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].ButtonText).toBe('Rule & Indicator Processing (Worklist/Rule Processing, Indicator Processing)');
      expect(result[0].FunctionCode).toBe(MidasFunctions.STPW);
    });

    it('should drop the STP item when a true STPW sibling is also present (dedup, FunctionCode path)', () => {
      const data = [
        { FunctionCode: MidasFunctions.STPW, ButtonText: 'Worklist/Rule Processing' },
        { FunctionCode: MidasFunctions.STP, ButtonText: 'Indicator Processing' },
      ];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.STPW);
    });

    it('should rename STP/STPW label (Code/dictionary path)', () => {
      const data = [{ Code: MidasFunctions.STP, Name: 'Indicator Processing' }];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(1);
      expect(result[0].Name).toBe('Rule & Indicator Processing (Worklist/Rule Processing, Indicator Processing)');
      expect(result[0].Code).toBe(MidasFunctions.STPW);
    });

    it('should skip the " Entry" strip for RDE function codes (they have no "Entry" suffix)', () => {
      const originalLabel = 'RDE Definition Risk';
      const data = [{ FunctionCode: 'RDEDR', ButtonText: originalLabel }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      // AB#1773998: RDEDR is per-type, so it gets the combined caption
      expect(result[0].ButtonText).toBe(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT);
    });

    it('should call getFocusText for focus edit function (non-Code path)', () => {
      favoriteServiceMock.isFocusFunction.and.callFake((code: string) => code === MidasFunctions.ANGFE);
      const data = [{ FunctionCode: MidasFunctions.ANGFE, ButtonText: 'Focus Study Entry' }];
      service.updateFavoriteList(data, 'FunctionCode', 'ButtonText');
      expect(favoriteServiceMock.getFocusText).toHaveBeenCalled();
    });

    // ── Neither isEdit nor isView – return true fallthrough ───────────────────

    it('should keep functions that are neither in editFunctions nor viewFunctions', () => {
      // STW (worklist) is in functionList but not in CMFunctionsTree edit/view arrays
      const data = [{ FunctionCode: MidasFunctions.STW, ButtonText: 'Worklist' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
    });

    // ── code='FunctionCode', non-focus view: edit found in data → filter ──────

    it('should filter out view function when corresponding edit exists in data (FunctionCode)', () => {
      const data = [
        { FunctionCode: MidasFunctions.URE, ButtonText: 'Concurrent Review' },
        { FunctionCode: MidasFunctions.URI, ButtonText: 'Concurrent Review Inquiry' },
      ];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.some((i: any) => i.FunctionCode === MidasFunctions.URI)).toBeFalse();
      expect(result.some((i: any) => i.FunctionCode === MidasFunctions.URE)).toBeTrue();
    });

    // ── code='FunctionCode', non-focus view: edit NOT in data + has security → upgrade ──

    it('should upgrade view item code to editFunc when user has edit security (FunctionCode)', () => {
      authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(true);
      const data = [{ FunctionCode: MidasFunctions.URI, ButtonText: 'Concurrent Review Inquiry' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.URE);
    });

    // ── code='FunctionCode', non-focus view: edit NOT in data + no security → keep as-is ──

    it('should keep view item without upgrade when user lacks edit security (FunctionCode)', () => {
      authServiceMock.hasFunctionOrWorklistFunctionSecurity.and.returnValue(false);
      const data = [{ FunctionCode: MidasFunctions.URI, ButtonText: 'Concurrent Review Inquiry' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.URI);
    });

    // ── code='FunctionCode', non-focus view: view-only (no editFunc) → keep ───

    it('should keep view-only function with no edit counterpart (NAV)', () => {
      // NAV is IDView-only in CMFunctionsTree — getEditFromView returns ''
      const data = [{ FunctionCode: MidasFunctions.NAV, ButtonText: 'Patient Explorer' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.NAV);
    });

    // ── code='Code', view item: edit Code found in data → filter ─────────────

    it('should filter out view Code item when corresponding edit Code exists in data', () => {
      const data = [
        { Code: MidasFunctions.URE, Name: 'Concurrent Review' },
        { Code: MidasFunctions.URI, Name: 'Concurrent Review Inquiry' },
      ];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.some((i: any) => i.Code === MidasFunctions.URI)).toBeFalse();
    });

    // ── code='Code', view item: edit Code NOT in data → keep ─────────────────

    it('should keep view Code item when no corresponding edit Code exists in data', () => {
      const data = [{ Code: MidasFunctions.URI, Name: 'Concurrent Review Inquiry' }];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(1);
    });

    // ── code=unknown, isView found: falls through to return true ──────────────

    it('should keep view item when code is neither FunctionCode nor Code (fallthrough)', () => {
      // URI is in viewFunctions; using unknown code property falls through to return true
      const data = [{ OtherCode: MidasFunctions.URI, Name: 'Inquiry' }];
      const result = service.updateFavoriteList(data, 'OtherCode', 'Name') as any[];
      expect(result.length).toBe(1);
    });

    // ── Focus FunctionCode branches ───────────────────────────────────────────

    it('should filter Focus view item (FCI) when FEE with same Focus.Name exists in data', () => {
      favoriteServiceMock.isFocusFunction.and.callFake(
        (code: string) => code === MidasFunctions.FCI || code === MidasFunctions.FEE
      );
      const data = [
        { FunctionCode: MidasFunctions.FEE, ButtonText: 'Focus Entry', Focus: { Name: 'Form A' } },
        { FunctionCode: MidasFunctions.FCI, ButtonText: 'Focus Inquiry', Focus: { Name: 'Form A' } },
      ];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.some((i: any) => i.FunctionCode === MidasFunctions.FCI)).toBeFalse();
    });

    it('should keep Focus view item (FCI) when no same-name FEE/FPE/FPRE exists in data', () => {
      favoriteServiceMock.isFocusFunction.and.callFake(
        (code: string) => code === MidasFunctions.FCI
      );
      const data = [
        { FunctionCode: MidasFunctions.FCI, ButtonText: 'Focus Inquiry', Focus: { Name: 'Unique Form' } },
      ];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
    });

    it('should filter Focus view item (FCI) without Focus object when FEE exists in data', () => {
      favoriteServiceMock.isFocusFunction.and.callFake(
        (code: string) => code === MidasFunctions.FCI || code === MidasFunctions.FEE
      );
      const data = [
        { FunctionCode: MidasFunctions.FEE, ButtonText: 'Focus Entry' },
        { FunctionCode: MidasFunctions.FCI, ButtonText: 'Focus Inquiry' },
      ];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.some((i: any) => i.FunctionCode === MidasFunctions.FCI)).toBeFalse();
    });

    it('should keep Focus view item (FCI) without Focus object when no FEE/FPE in data', () => {
      favoriteServiceMock.isFocusFunction.and.callFake(
        (code: string) => code === MidasFunctions.FCI
      );
      const data = [{ FunctionCode: MidasFunctions.FCI, ButtonText: 'Focus Inquiry' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
    });

    // ── strip " Inquiry" label ────────────────────────────────────────────────

    it('should strip " Inquiry" from view function label', () => {
      const data = [{ FunctionCode: MidasFunctions.URI, ButtonText: 'Concurrent Review Inquiry' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result[0].ButtonText).not.toContain(' Inquiry');
    });

    // ── GIND / RIND indicator consolidation ──────────────────────────────────

    it('should rename GIND label to "Indicators" (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.GIND, ButtonText: 'Indicator Graphs' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result[0].ButtonText).toBe('Indicators');
    });

    it('should rename RIND label to "Indicators" and convert code to GIND when GIND is absent (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.RIND, ButtonText: 'Indicator Profile' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.GIND);
      expect(result[0].ButtonText).toBe('Indicators');
    });

    it('should filter out RIND when GIND is also present (FunctionCode path)', () => {
      const data = [
        { FunctionCode: MidasFunctions.GIND, ButtonText: 'Indicator Graphs' },
        { FunctionCode: MidasFunctions.RIND, ButtonText: 'Indicator Profile' },
      ];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.GIND);
    });

    it('should rename RIND label to "Indicators" and convert code to GIND when GIND is absent (Code/dictionary path)', () => {
      const data = [{ Code: MidasFunctions.RIND, Name: 'Indicator Profile' }];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(1);
      expect(result[0].Code).toBe(MidasFunctions.GIND);
      expect(result[0].Name).toBe('Indicators');
    });

    it('should filter out RIND when GIND is also present (Code/dictionary path)', () => {
      const data = [
        { Code: MidasFunctions.GIND, Name: 'Indicator Graphs' },
        { Code: MidasFunctions.RIND, Name: 'Indicator Profile' },
      ];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(1);
      expect(result[0].Code).toBe(MidasFunctions.GIND);
    });

    it('should rename MIND label to "Indicators" and convert code to GIND when GIND is absent', () => {
      const data = [{ FunctionCode: MidasFunctions.MIND, ButtonText: 'Indicator Monitor' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.GIND);
      expect(result[0].ButtonText).toBe('Indicators');
    });

    // ── CF-037: grouped RDED caption ──────────────────────────────────────────

    it('should caption RDED as "Remote Data Entry Definition" (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.RDED, ButtonText: '' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.RDED);
      expect(result[0].ButtonText).toBe('Remote Data Entry Definition');
    });

    it('should caption RDED with the combined text when it is the only/first RDE function (Code/dictionary path)', () => {
      const data = [{ Code: MidasFunctions.RDED, Name: 'RDE Definition' }];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(1);
      // AB#1773998: RDED is an RDE Definition function, so on Code path it gets the combined caption too
      expect(result[0].Name).toBe(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT);
    });

    it('should apply the combined caption to per-type RDE favorites on FunctionCode path', () => {
      const data = [{ FunctionCode: 'RDEDR', ButtonText: 'RDE Definition Risk' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      // AB#1773998: RDEDR is a per-type saved favorite, so it gets the combined caption
      expect(result[0].ButtonText).toBe(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT);
    });

    // ── AB#1773998: RDE Definition favorite consolidation ─────────────────────

    it('should keep only the first RDE Definition row and caption it with the combined text (Code path)', () => {
      const data = [
        { Code: MidasFunctions.RDEDR, Name: 'Risk RDE' },
        { Code: MidasFunctions.RDEDP, Name: 'Pat Rel RDE' },
        { Code: MidasFunctions.RDEEHE, Name: 'Employee Health RDE' },
        { Code: MidasFunctions.URE, Name: 'Concurrent Review' },
      ];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(2);
      expect(result[0].Code).toBe(MidasFunctions.RDEDR);
      expect(result[0].Name).toBe(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT);
      expect(result.some((i: any) => i.Code === MidasFunctions.RDEDP)).toBeFalse();
      expect(result.some((i: any) => i.Code === MidasFunctions.RDEEHE)).toBeFalse();
      expect(result.some((i: any) => i.Code === MidasFunctions.URE)).toBeTrue();
    });

    it('keeps the first SUPPORTED RDE Definition row when an earlier one is unsupported (AB#1773998)', () => {
      authServiceMock.isFunctionSupported.and.callFake((c) => c !== MidasFunctions.RDEDR);
      const data = [
        { Code: MidasFunctions.RDEDR, Name: 'Risk RDE Definition', OID: 1 },
        { Code: MidasFunctions.RDEDP, Name: 'Patient Relations RDE Definition', OID: 2 },
        { Code: MidasFunctions.RDEEHE, Name: 'Employee Health RDE Definition', OID: 3 },
      ];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.length).toBe(1);
      expect(result[0].Code).toBe(MidasFunctions.RDEDP);
      expect(result[0].OID).toBe(2);
      expect(result[0].Name).toBe(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT);
    });

    it('should caption saved RDEEHE favorite with the combined text (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.RDEEHE, ButtonText: 'Employee Health Remote Data Entry Definition' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.RDEEHE);
      expect(result[0].ButtonText).toBe(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT);
    });

    it('should caption saved RDEDR favorite with the combined text (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.RDEDR, ButtonText: 'Risk Remote Data Entry Definition' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.RDEDR);
      expect(result[0].ButtonText).toBe(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT);
    });

    it('should caption saved RDEDP favorite with the combined text (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.RDEDP, ButtonText: 'Pat Rel Remote Data Entry Definition' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result.length).toBe(1);
      expect(result[0].FunctionCode).toBe(MidasFunctions.RDEDP);
      expect(result[0].ButtonText).toBe(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT);
    });

    it('should NOT caption RDED (combined listing create) with the per-type combined text (FunctionCode path)', () => {
      const data = [{ FunctionCode: MidasFunctions.RDED, ButtonText: 'Remote Data Entry Definition' }];
      const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];
      expect(result[0].ButtonText).toBe('Remote Data Entry Definition');
      expect(result[0].ButtonText).not.toBe(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT);
    });
    // AB#1780622: Security Definition's password-policy settings don't apply once the site
    // authenticates via SSO, so its Favorite/dictionary-search entry (SD, labelled 'Security
    // Parameters') is dropped from every list this method feeds — saved Favorites, the Add Favorite
    // picker, and every cm-dictionary/dictlookup search all call through here.
    describe('SSO site auth mode (AB#1780622)', () => {
      it('drops the SD item when the site is SSO', () => {
        authServiceMock.isSiteSSO.and.returnValue(true);
        const data = [{ FunctionCode: MidasFunctions.SD, ButtonText: 'Security Parameters' }];

        const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];

        expect(result.length).toBe(0);
      });

      it('keeps the SD item (and still relabels it) when the site is not SSO', () => {
        authServiceMock.isSiteSSO.and.returnValue(false);
        const data = [{ FunctionCode: MidasFunctions.SD, ButtonText: 'System Security Parameters' }];

        const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];

        expect(result.length).toBe(1);
        expect(result[0].ButtonText).toBe('Security Parameters (System Security Parameters)');
      });

      it('does not drop a sibling item under SSO just because SD is also present in the list', () => {
        authServiceMock.isSiteSSO.and.returnValue(true);
        const data = [
          { FunctionCode: MidasFunctions.SD, ButtonText: 'Security Parameters' },
          { FunctionCode: 'SCM', ButtonText: 'Secure Comment Maintenance' },
        ];

        const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];

        expect(result.length).toBe(1);
        expect(result[0].FunctionCode).toBe('SCM');
      });

      it('still filters SD out by isFunctionSupported first — SSO is an additional gate, not a replacement', () => {
        authServiceMock.isFunctionSupported.and.returnValue(false);
        authServiceMock.isSiteSSO.and.returnValue(false);
        const data = [{ FunctionCode: MidasFunctions.SD, ButtonText: 'Security Parameters' }];

        const result = service.updateFavoriteList(data, 'FunctionCode', 'ButtonText') as any[];

        expect(result.length).toBe(0);
      });
    });
  });

  // ─── RDE_DEFINITION_FAVORITE_TEXT ───────────────────────────────────────────

  describe('RDE_DEFINITION_FAVORITE_TEXT', () => {
    // The tests above compare against the constant itself, so only this one pins the wording.
    it('puts the legacy names in brackets after the Angular name', () => {
      expect(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT).toBe(
        'Remote Data Entry Definition (Risk/Patient Relations/Employee Health)'
      );
    });

    it('uses the same "<Angular name> (<legacy names>)" format as Rule & Indicator Processing', () => {
      expect(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT).toMatch(/^Remote Data Entry Definition \([^)]+\)$/);
      expect(DictionaryService.RDE_DEFINITION_FAVORITE_TEXT).not.toContain(' - ');
    });
  });

  // ─── isRdeDefinitionFunction ────────────────────────────────────────────────

  describe('isRdeDefinitionFunction', () => {
    it('should return true for RDED', () => {
      expect(service.isRdeDefinitionFunction(MidasFunctions.RDED)).toBeTrue();
    });

    it('should return true for RDEDR', () => {
      expect(service.isRdeDefinitionFunction(MidasFunctions.RDEDR)).toBeTrue();
    });

    it('should return true for RDEDP', () => {
      expect(service.isRdeDefinitionFunction(MidasFunctions.RDEDP)).toBeTrue();
    });

    it('should return true for RDEEHE', () => {
      expect(service.isRdeDefinitionFunction(MidasFunctions.RDEEHE)).toBeTrue();
    });

    it('should return false for RDEP (RDE - Patient)', () => {
      expect(service.isRdeDefinitionFunction(MidasFunctions.RDEP)).toBeFalse();
    });

    it('should return false for FD (Focus Definition)', () => {
      expect(service.isRdeDefinitionFunction(MidasFunctions.FD)).toBeFalse();
    });

    it('should return false for URE (Concurrent Review)', () => {
      expect(service.isRdeDefinitionFunction(MidasFunctions.URE)).toBeFalse();
    });

    it('should return false for empty string', () => {
      expect(service.isRdeDefinitionFunction('')).toBeFalse();
    });

    it('should return false for null', () => {
      expect(service.isRdeDefinitionFunction(null as any)).toBeFalse();
    });
  });

  // ─── getFavoritesSearchFallbackTerm ──────────────────────────────────────────

  describe('getFavoritesSearchFallbackTerm', () => {
    it('should return the legacy term when the typed text is a substring of the QM Review Templates label', () => {
      expect(service.getFavoritesSearchFallbackTerm('QM')).toBe('Quality Review Template Definition');
    });

    it('should return the legacy term when the typed text is a substring of the Blood Review Templates label', () => {
      expect(service.getFavoritesSearchFallbackTerm('Blood')).toBe('Blood Review Template Definition');
    });

    it('should match case-insensitively', () => {
      expect(service.getFavoritesSearchFallbackTerm('qm review')).toBe('Quality Review Template Definition');
    });

    it('should return null when the typed text does not match any fallback entry', () => {
      expect(service.getFavoritesSearchFallbackTerm('Nonexistent Function')).toBeNull();
    });

    // AB#1777995. 'Change Encounter Facility' is the whole reason this entry exists — a search for
    // 'Encounter' must resolve to its legacy caption 'Change Facility' instead of coming back empty.
    it('should return the legacy term when the typed text is a substring of the Change Encounter Facility label', () => {
      expect(service.getFavoritesSearchFallbackTerm('Encounter')).toBe('Change Facility');
    });

    it('should return null for empty/null/whitespace-only search text', () => {
      expect(service.getFavoritesSearchFallbackTerm('')).toBeNull();
      expect(service.getFavoritesSearchFallbackTerm(null)).toBeNull();
      expect(service.getFavoritesSearchFallbackTerm('   ')).toBeNull();
    });

    it('should return null when the typed text is the full legacy term, not a substring of the new label', () => {
      // 'Quality Review Template Definition' is not itself a substring of 'QM Review Templates',
      // so this falls through the same "no entry matched" path as the 'Encounter' case above.
      expect(service.getFavoritesSearchFallbackTerm('Quality Review Template Definition')).toBeNull();
    });
  });

  // ─── ReporTrack Favorites renames (RTGD / RPTRK) ─────────────────────────────
  describe('ReporTrack Favorites renames', () => {
    it('should fall back to the legacy RTGD caption when the term matches only the display name', () => {
      expect(service.getFavoritesSearchFallbackTerm('Report Group')).toBe('ReporTrack Group Definition');
    });

    it('should be case and whitespace insensitive for the RTGD fallback', () => {
      expect(service.getFavoritesSearchFallbackTerm('  report group definition  ')).toBe('ReporTrack Group Definition');
    });

    it('should fall back to the legacy RPTRK caption for the Report & Document Definition display name', () => {
      expect(service.getFavoritesSearchFallbackTerm('Report & Document')).toBe('ReporTrack');
    });

    it('should return null when the term is the legacy caption itself', () => {
      expect(service.getFavoritesSearchFallbackTerm('ReporTrack')).toBeNull();
    });

    it('should relabel RTGD and RPTRK lookup rows to their Web display names', () => {
      authServiceMock.isFunctionSupported.and.returnValue(true);
      favoriteServiceMock.isFocusFunction.and.returnValue(false);
      const data = [
        { Code: MidasFunctions.RTGD, Name: 'ReporTrack Group Definition' },
        { Code: MidasFunctions.RPTRK, Name: 'ReporTrack' },
      ];
      const result = service.updateFavoriteList(data, 'Code', 'Name') as any[];
      expect(result.find((r) => r.Code === MidasFunctions.RTGD)?.Name).toBe('Report Group definition');
      expect(result.find((r) => r.Code === MidasFunctions.RPTRK)?.Name).toBe('Report & Document Definition');
    });
  });
});
