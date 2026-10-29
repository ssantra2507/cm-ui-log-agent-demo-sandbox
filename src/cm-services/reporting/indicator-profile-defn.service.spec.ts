import { TestBed } from '@angular/core/testing';
import {
  CoreService as CoreApiService,
  DictDisplayFields,
  Dictionary,
  DictTerm,
  IndicatorProfileService as IndicatorProfileApiService,
  MidasFunctions,
  SortColumnDirection,
} from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { IndicatorProfileDefnService } from './indicator-profile-defn.service';

describe('IndicatorProfileDefnService', () => {
  let service: IndicatorProfileDefnService;

  const apiMock = {
    indicatorProfileDefnGet: jasmine.createSpy('indicatorProfileDefnGet').and.returnValue(of(null)),
    indicatorProfileDefnSet: jasmine.createSpy('indicatorProfileDefnSet').and.returnValue(of(0)),
    indicatorProfileDefnDelete: jasmine.createSpy('indicatorProfileDefnDelete').and.returnValue(of(true)),
    indicatorProfileDefnCopy: jasmine.createSpy('indicatorProfileDefnCopy').and.returnValue(of(null)),
    indicatorProfileDefnCTVGet: jasmine.createSpy('indicatorProfileDefnCTVGet').and.returnValue(of(null)),
    indicatorProfileDefnCTVModify: jasmine.createSpy('indicatorProfileDefnCTVModify').and.returnValue(of(0)),
    indicatorProfileDefnCTVClear: jasmine.createSpy('indicatorProfileDefnCTVClear').and.returnValue(of(true)),
    indicatorProfileDefnCTVValuesLookup: jasmine
      .createSpy('indicatorProfileDefnCTVValuesLookup')
      .and.returnValue(of({ Dictionary: 1, LookupID: 'L1' })),
    indicatorProfileDefnDeletedIndicators: jasmine
      .createSpy('indicatorProfileDefnDeletedIndicators')
      .and.returnValue(of([])),
    indicatorProfileDefnNameCheckDuplicate: jasmine
      .createSpy('indicatorProfileDefnNameCheckDuplicate')
      .and.returnValue(of('')),
    indicatorProfileDefnCodeCheckDuplicate: jasmine
      .createSpy('indicatorProfileDefnCodeCheckDuplicate')
      .and.returnValue(of('')),
  };

  const coreApiMock = {
    unlock: jasmine.createSpy('unlock').and.returnValue(of(true)),
  };

  const dictionaryServiceMock = {
    getDictionary: jasmine.createSpy('getDictionary').and.returnValue(of({})),
    getBatch: jasmine.createSpy('getBatch').and.returnValue(of({})),
    getAutoAssignCode: jasmine.createSpy('getAutoAssignCode').and.returnValue(of('PROF-100')),
    cancelAutoAssignCode: jasmine.createSpy('cancelAutoAssignCode').and.returnValue(of('')),
  };

  const authServiceMock = {
    getUser: jasmine.createSpy('getUser').and.returnValue({ OID: 55 }),
    cmFunctions: {
      getViewFromEdit: jasmine.createSpy('getViewFromEdit').and.returnValue(''),
    },
  };

  beforeEach(() => {
    Object.values(apiMock).forEach((spy) => spy.calls.reset());
    Object.values(coreApiMock).forEach((spy) => spy.calls.reset());
    Object.values(dictionaryServiceMock).forEach((spy) => spy.calls.reset());
    authServiceMock.getUser.calls.reset();
    authServiceMock.getUser.and.returnValue({ OID: 55 });
    authServiceMock.cmFunctions.getViewFromEdit.calls.reset();
    authServiceMock.cmFunctions.getViewFromEdit.and.returnValue('');

    TestBed.configureTestingModule({
      providers: [
        IndicatorProfileDefnService,
        { provide: IndicatorProfileApiService, useValue: apiMock },
        { provide: CoreApiService, useValue: coreApiMock },
        { provide: DictionaryService, useValue: dictionaryServiceMock },
        { provide: AuthenticationService, useValue: authServiceMock },
      ],
    });
    service = TestBed.inject(IndicatorProfileDefnService);
  });

  // ---------------------------------------------------------------------------
  // searchProfiles / toPagedProfiles
  // ---------------------------------------------------------------------------
  describe('searchProfiles', () => {
    // Empty search uses legacy's "no filter" sentinel "?"; non-empty search uses the "contains" prefix "[".
    it('should use "?" as Input when the search text is empty', () => {
      service.searchProfiles('').subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.Input).toBe('?');
    });

    it('should use a "[" contains prefix when search text is given, trimmed', () => {
      service.searchProfiles('  cardiac  ').subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.Input).toBe('[cardiac');
    });

    // SortColumn maps Code -> 1, Name -> 2 (the Cache DataSet's column indexes).
    it('should map sortField "Code" to SortColumn 1', () => {
      service.searchProfiles('', 'Code').subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.SortColumn).toBe(1);
    });

    it('should map sortField "Name" to SortColumn 2', () => {
      service.searchProfiles('', 'Name').subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.SortColumn).toBe(2);
    });

    // This Cache DataSet carries no LastModified column — that sort is client-side only, in the landing
    // grid's own `rows()`. This server-paged (now-unused by the landing page) path falls back to Name.
    it('should fall back to SortColumn 2 (Name) for sortField "LastModified"', () => {
      service.searchProfiles('', 'LastModified').subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.SortColumn).toBe(2);
    });

    // sortOrder 1 -> Ascending, -1 -> Descending.
    it('should map sortOrder 1 to Ascending', () => {
      service.searchProfiles('', 'Name', 1).subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.SortColumnDirection).toBe(SortColumnDirection.Ascending);
    });

    it('should map sortOrder -1 to Descending', () => {
      service.searchProfiles('', 'Name', -1).subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.SortColumnDirection).toBe(SortColumnDirection.Descending);
    });

    // Calls through IndicatorProfiles137 with the UserOID resolved from the authenticated user.
    it('should call getDictionary against IndicatorProfiles137 with the current user OID', () => {
      service.searchProfiles('').subscribe();
      const [dictionary, params] = dictionaryServiceMock.getDictionary.calls.mostRecent().args;
      expect(dictionary).toBe(Dictionary.IndicatorProfiles137);
      expect(params.UserOID).toBe(55);
    });

    // Falls back to OID 0 when no authenticated user is available.
    it('should fall back to UserOID 0 when getUser returns null', () => {
      authServiceMock.getUser.and.returnValue(null);
      service.searchProfiles('').subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.UserOID).toBe(0);
    });

    // Parses a realistic DictLookupResults payload into rows, paging, and the truncated flag.
    it('should parse rows by header, filter OID<=0, and report paging', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code'],
          Results: {
            Dict: [
              { OID: 1, Description: 'Risk Profile', Code: 'PROF-001' },
              { OID: 0, Description: 'Should be dropped', Code: 'X' },
            ],
          },
          NumResults: 2,
          PageCount: 1,
          CurrentPage: 1,
          WorkID: 999,
        })
      );
      let result: { items: unknown[]; paging: { WorkID: number }; truncated: boolean } | undefined;
      service.searchProfiles('').subscribe((r) => (result = r));
      expect(result?.items.length).toBe(1);
      expect((result?.items[0] as { Name: string; Code: string }).Name).toBe('Risk Profile');
      expect((result?.items[0] as { Name: string; Code: string }).Code).toBe('PROF-001');
      expect(result?.paging.WorkID).toBe(999);
      expect(result?.truncated).toBeFalse();
    });

    // DisplayValue, when present, takes precedence over the header-resolved name column.
    it('should prefer DisplayValue over the header-resolved name when present', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code'],
          Results: { Dict: [{ OID: 1, Description: 'Raw', DisplayValue: 'Styled Display', Code: 'PROF-001' }] },
          NumResults: 1,
        })
      );
      let result: { items: Array<{ Name: string }> } | undefined;
      service.searchProfiles('').subscribe((r) => (result = r));
      expect(result?.items[0].Name).toBe('Styled Display');
    });

    // No "Description" header at all — falls back to the first header column for the name.
    it('should fall back to the first header column when there is no "Description" header', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Name', 'Code'],
          Results: { Dict: [{ OID: 1, Name: 'Fallback Name', Code: 'PROF-002' }] },
          NumResults: 1,
        })
      );
      let result: { items: Array<{ Name: string }> } | undefined;
      service.searchProfiles('').subscribe((r) => (result = r));
      expect(result?.items[0].Name).toBe('Fallback Name');
    });

    // A result count at the MaxToReturn cap is reported truncated — "no silent caps".
    it('should report truncated when NumResults reaches MAX_TO_RETURN', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code'],
          Results: { Dict: [] },
          NumResults: IndicatorProfileDefnService.MAX_TO_RETURN,
        })
      );
      let result: { truncated: boolean } | undefined;
      service.searchProfiles('').subscribe((r) => (result = r));
      expect(result?.truncated).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // pageProfiles
  // ---------------------------------------------------------------------------
  describe('pageProfiles', () => {
    it('should call getBatch with the direction, workID, and page, and parse the result the same way', () => {
      dictionaryServiceMock.getBatch.and.returnValue(
        of({ ColumnHeaders: ['Description', 'Code'], Results: { Dict: [] }, NumResults: 0 })
      );
      service.pageProfiles('next', 42, 2).subscribe();
      expect(dictionaryServiceMock.getBatch).toHaveBeenCalledWith('next', 42, 2);
    });

    // AB#1790102: parsed via toProfilePage now, not toPagedProfiles — a page beyond 1 must still carry
    // Title/Last Modified (the server remembers the original call's DisplayFields for the whole WorkID).
    it('should parse Title/Last Modified and the paging contract from the batch response', () => {
      dictionaryServiceMock.getBatch.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code', 'Title', 'Last Modified'],
          Results: { Dict: [{ OID: 1, Description: 'Risk Profile', Code: 'PROF-001', Title: 'Risk Report', 'Last Modified': '08/15/2026' }] },
          NumResults: 25,
          PageCount: 3,
          CurrentPage: 2,
          WorkID: 42,
        })
      );
      let result: { items: Array<{ Title?: string; LastModified?: string }>; paging: { WorkID: number; TotalBatches: number } } | undefined;
      service.pageProfiles('page', 42, 2).subscribe((r) => (result = r));
      expect(result?.items[0].Title).toBe('Risk Report');
      expect(result?.items[0].LastModified).toBe('08/15/2026');
      expect(result?.paging.WorkID).toBe(42);
      expect(result?.paging.TotalBatches).toBe(3);
    });
  });

  // ---------------------------------------------------------------------------
  // loadProfilesPage — AB#1790102: real per-page browsing, SearchColumn never sent (CoreController.cs's
  // "Both" branch overwrites NumResults with just this response's own row count)
  // ---------------------------------------------------------------------------
  describe('loadProfilesPage', () => {
    it('should call getDictionary against IndicatorProfiles137 with DisplayFields: IndicatorProfiles, Input empty, and no SearchColumn', () => {
      service.loadProfilesPage().subscribe();
      const [dictionary, params, paging] = dictionaryServiceMock.getDictionary.calls.mostRecent().args;
      expect(dictionary).toBe(Dictionary.IndicatorProfiles137);
      expect(params.Input).toBe('');
      expect(params.DisplayFields).toBe(DictDisplayFields.IndicatorProfiles);
      expect(params.SearchColumn).toBeUndefined();
      expect(paging).toBe(true);
    });

    it('should pass the given pageSize through to PageSize', () => {
      service.loadProfilesPage('', 1, 25).subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.PageSize).toBe(25);
    });

    it('should default pageSize to the legacy PAGE_SIZE constant when not given', () => {
      service.loadProfilesPage().subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.PageSize).toBe(IndicatorProfileDefnService.PAGE_SIZE);
    });

    // SortColumn maps Code -> 1, Name -> 2, same Cache DataSet column indexes as the dead searchProfiles.
    it('should map sortField "Code" to SortColumn 1', () => {
      service.loadProfilesPage('Code').subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.SortColumn).toBe(1);
    });

    it('should fall back to SortColumn 2 (Name) for the neutral "" sortField', () => {
      service.loadProfilesPage('').subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.SortColumn).toBe(2);
    });

    it('should map sortOrder -1 to Descending', () => {
      service.loadProfilesPage('Name', -1).subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.SortColumnDirection).toBe(SortColumnDirection.Descending);
    });

    it('should resolve UserOID from the authenticated user', () => {
      service.loadProfilesPage().subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.UserOID).toBe(55);
    });

    // Parses a realistic response into rows (with Title/LastModified), paging, and the truncated flag.
    it('should parse rows (with Title/LastModified), paging, and truncated', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code', 'Title', 'Last Modified'],
          Results: {
            Dict: [
              { OID: 1, Description: 'Risk Profile', Code: 'PROF-001', Title: 'Risk Report', 'Last Modified': '08/15/2026' },
              { OID: 0, Description: 'Should be dropped', Code: 'X', Title: '', 'Last Modified': '' },
            ],
          },
          NumResults: 1499,
          PageCount: 150,
          CurrentPage: 1,
          WorkID: 777,
        })
      );
      let result:
        | { items: Array<{ Name: string; Title?: string; LastModified?: string }>; paging: { WorkID: number; TotalCases: number; TotalBatches: number }; truncated: boolean }
        | undefined;
      service.loadProfilesPage().subscribe((r) => (result = r));
      expect(result?.items.length).toBe(1);
      expect(result?.items[0].Name).toBe('Risk Profile');
      expect(result?.items[0].Title).toBe('Risk Report');
      expect(result?.items[0].LastModified).toBe('08/15/2026');
      expect(result?.paging.WorkID).toBe(777);
      expect(result?.paging.TotalCases).toBe(1499);
      expect(result?.paging.TotalBatches).toBe(150);
      expect(result?.truncated).toBeFalse();
    });

    it('should report truncated when NumResults reaches MAX_TO_RETURN', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({ ColumnHeaders: ['Description', 'Code'], Results: { Dict: [] }, NumResults: IndicatorProfileDefnService.MAX_TO_RETURN })
      );
      let result: { truncated: boolean } | undefined;
      service.loadProfilesPage().subscribe((r) => (result = r));
      expect(result?.truncated).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // searchAllProfiles — AB#1790102: the committed-search bulk fetch; SearchColumn: 'Both' is safe here
  // because this path never reads NumResults for anything (just items.length once everything is in hand)
  // ---------------------------------------------------------------------------
  describe('searchAllProfiles', () => {
    it('should call getDictionary with a "[" contains-prefixed Input, SearchColumn: "Both", and paging=false', () => {
      service.searchAllProfiles('cardiac').subscribe();
      const [dictionary, params, paging] = dictionaryServiceMock.getDictionary.calls.mostRecent().args;
      expect(dictionary).toBe(Dictionary.IndicatorProfiles137);
      expect(params.Input).toBe('[cardiac');
      expect(params.SearchColumn).toBe('Both');
      expect(params.DisplayFields).toBe(DictDisplayFields.IndicatorProfiles);
      expect(paging).toBe(false);
    });

    it('should trim the search text before prefixing it', () => {
      service.searchAllProfiles('  cardiac  ').subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.Input).toBe('[cardiac');
    });

    it('should not set PageSize (paging=false lets MaxToReturn govern the single call)', () => {
      service.searchAllProfiles('cardiac').subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.PageSize).toBeUndefined();
      expect(params.MaxToReturn).toBe(IndicatorProfileDefnService.MAX_TO_RETURN);
    });

    // Parses by header, same as loadAllProfiles/toProfileRows — Title/LastModified included, no paging object.
    it('should parse rows with Title/LastModified by header name', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code', 'Title', 'LastModified'],
          Results: {
            Dict: [{ OID: 1, Description: 'Risk Profile', Code: 'PROF-001', Title: 'Risk Report', LastModified: '08/15/2026' }],
          },
          NumResults: 1,
        })
      );
      let result: { items: Array<{ Name: string; Title?: string; LastModified?: string }> } | undefined;
      service.searchAllProfiles('risk').subscribe((r) => (result = r));
      expect(result?.items[0].Name).toBe('Risk Profile');
      expect(result?.items[0].Title).toBe('Risk Report');
      expect(result?.items[0].LastModified).toBe('08/15/2026');
    });

    it('should report truncated when NumResults reaches MAX_TO_RETURN', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({ ColumnHeaders: ['Description', 'Code'], Results: { Dict: [] }, NumResults: IndicatorProfileDefnService.MAX_TO_RETURN })
      );
      let result: { truncated: boolean } | undefined;
      service.searchAllProfiles('x').subscribe((r) => (result = r));
      expect(result?.truncated).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // loadAllProfiles — RPTRK's `fetchReportDocumentSet` pattern: one call, no PageSize, Title/LastModified real.
  // ---------------------------------------------------------------------------
  describe('loadAllProfiles', () => {
    it('should call getDictionary against IndicatorProfiles137 with DisplayFields: IndicatorProfiles and no PageSize', () => {
      service.loadAllProfiles().subscribe();
      const [dictionary, params] = dictionaryServiceMock.getDictionary.calls.mostRecent().args;
      expect(dictionary).toBe(Dictionary.IndicatorProfiles137);
      expect(params.DisplayFields).toBe(DictDisplayFields.IndicatorProfiles);
      expect(params.PageSize).toBeUndefined();
      expect(params.MaxToReturn).toBe(IndicatorProfileDefnService.MAX_TO_RETURN);
    });

    // paging=false bypasses DictionaryService's own PageSize-default injection — without this, getDictionary
    // silently caps the single call at DictLookupDefaultPageSize (e.g. 50) regardless of MaxToReturn.
    it('should pass paging=false so DictionaryService does not inject its own default PageSize', () => {
      service.loadAllProfiles().subscribe();
      const paging = dictionaryServiceMock.getDictionary.calls.mostRecent().args[2];
      expect(paging).toBe(false);
    });

    it('should ask for the whole set with Input empty, not a "contains" search', () => {
      service.loadAllProfiles().subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.Input).toBe('');
    });

    it('should resolve UserOID from the authenticated user', () => {
      service.loadAllProfiles().subscribe();
      const params = dictionaryServiceMock.getDictionary.calls.mostRecent().args[1];
      expect(params.UserOID).toBe(55);
    });

    // Same header-based parse as `searchProfiles`, plus Title/LastModified read by header name. Cache's real
    // response names the column "Last Modified" (with a space, confirmed live) — not "LastModified" — so the
    // row key carries the same space too.
    it('should parse OID/Name/Code AND Title/"Last Modified" by header name', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code', 'Title', 'Last Modified'],
          Results: {
            Dict: [
              { OID: 1, Description: 'Risk Profile', Code: 'PROF-001', Title: 'Risk Report', 'Last Modified': '08/15/2026' },
              { OID: 0, Description: 'Should be dropped', Code: 'X', Title: '', 'Last Modified': '' },
            ],
          },
          NumResults: 2,
        })
      );
      let result: { items: Array<{ Name: string; Code: string; Title?: string; LastModified?: string }> } | undefined;
      service.loadAllProfiles().subscribe((r) => (result = r));
      expect(result?.items.length).toBe(1);
      expect(result?.items[0].Name).toBe('Risk Profile');
      expect(result?.items[0].Code).toBe('PROF-001');
      expect(result?.items[0].Title).toBe('Risk Report');
      expect(result?.items[0].LastModified).toBe('08/15/2026');
    });

    // Regression: a literal "LastModified" header (no space) must still match — the fix tolerates either shape
    // rather than hard-coding the space Cache happens to use today.
    it('should also match a "LastModified" header with no space', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code', 'Title', 'LastModified'],
          Results: {
            Dict: [{ OID: 1, Description: 'Risk Profile', Code: 'PROF-001', Title: 'Risk Report', LastModified: '08/15/2026' }],
          },
          NumResults: 1,
        })
      );
      let result: { items: Array<{ LastModified?: string }> } | undefined;
      service.loadAllProfiles().subscribe((r) => (result = r));
      expect(result?.items[0].LastModified).toBe('08/15/2026');
    });

    // No Title/LastModified header at all (e.g. a different DisplayFields set) — blank, not a crash.
    it('should default Title/LastModified to empty when their headers are absent', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code'],
          Results: { Dict: [{ OID: 1, Description: 'Risk Profile', Code: 'PROF-001' }] },
          NumResults: 1,
        })
      );
      let result: { items: Array<{ Title?: string; LastModified?: string }> } | undefined;
      service.loadAllProfiles().subscribe((r) => (result = r));
      expect(result?.items[0].Title).toBe('');
      expect(result?.items[0].LastModified).toBe('');
    });

    // A result count at the MaxToReturn cap is reported truncated — "no silent caps", same rule as searchProfiles.
    it('should report truncated when NumResults reaches MAX_TO_RETURN', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({ ColumnHeaders: ['Description', 'Code'], Results: { Dict: [] }, NumResults: IndicatorProfileDefnService.MAX_TO_RETURN })
      );
      let result: { truncated: boolean } | undefined;
      service.loadAllProfiles().subscribe((r) => (result = r));
      expect(result?.truncated).toBeTrue();
    });
  });

  // ---------------------------------------------------------------------------
  // setDuplicateSourceName / takeDuplicateSourceName
  // ---------------------------------------------------------------------------
  describe('setDuplicateSourceName / takeDuplicateSourceName', () => {
    // Take-once: reading it also clears it, so a later direct dup-route visit falls back to blank rather
    // than reusing a stale name from an unrelated earlier Duplicate click.
    it('should return the stashed name once, then empty on a second read', () => {
      service.setDuplicateSourceName('Risk Profile');
      expect(service.takeDuplicateSourceName()).toBe('Risk Profile');
      expect(service.takeDuplicateSourceName()).toBe('');
    });

    it('should return empty when nothing was stashed', () => {
      expect(service.takeDuplicateSourceName()).toBe('');
    });

    it('should coerce a null/undefined name to empty rather than storing it verbatim', () => {
      service.setDuplicateSourceName(null as unknown as string);
      expect(service.takeDuplicateSourceName()).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // get
  // ---------------------------------------------------------------------------
  describe('get', () => {
    // DINP has no inquiry sibling: getViewFromEdit('DINP') is '', so inquiry is always false here.
    it('should pass inquiry=false when the function has no inquiry sibling', () => {
      authServiceMock.cmFunctions.getViewFromEdit.and.returnValue('');
      service.get(5, MidasFunctions.DINP).subscribe();
      expect(apiMock.indicatorProfileDefnGet).toHaveBeenCalledWith(5, false);
    });

    // If a function DID have an inquiry sibling matching itself, inquiry would be true (defensive branch coverage).
    it('should pass inquiry=true when getViewFromEdit resolves to the same function code', () => {
      authServiceMock.cmFunctions.getViewFromEdit.and.returnValue(MidasFunctions.DINP);
      service.get(5, MidasFunctions.DINP).subscribe();
      expect(apiMock.indicatorProfileDefnGet).toHaveBeenCalledWith(5, true);
    });

    // No cmFunctions available at all — must not throw, inquiry resolves false.
    it('should resolve inquiry=false when cmFunctions is unavailable', () => {
      const original = authServiceMock.cmFunctions;
      (authServiceMock as unknown as { cmFunctions: unknown }).cmFunctions = undefined;
      service.get(5, MidasFunctions.DINP).subscribe();
      expect(apiMock.indicatorProfileDefnGet).toHaveBeenCalledWith(5, false);
      (authServiceMock as unknown as { cmFunctions: unknown }).cmFunctions = original;
    });
  });

  // ---------------------------------------------------------------------------
  // set / delete / copy / ctvGet / ctvModify / ctvClear
  // ---------------------------------------------------------------------------
  describe('set', () => {
    it('should coerce the saved OID to a number', () => {
      apiMock.indicatorProfileDefnSet.and.returnValue(of(123));
      let saved: number | undefined;
      service.set({} as never).subscribe((oid) => (saved = oid));
      expect(saved).toBe(123);
    });

    it('should coerce a falsy/invalid response to 0', () => {
      apiMock.indicatorProfileDefnSet.and.returnValue(of(null));
      let saved: number | undefined;
      service.set({} as never).subscribe((oid) => (saved = oid));
      expect(saved).toBe(0);
    });
  });

  describe('delete', () => {
    it('should resolve true when the API returns true', () => {
      apiMock.indicatorProfileDefnDelete.and.returnValue(of(true));
      let result: boolean | undefined;
      service.delete(1).subscribe((r) => (result = r));
      expect(result).toBeTrue();
    });

    it('should resolve false for anything other than true', () => {
      apiMock.indicatorProfileDefnDelete.and.returnValue(of(null));
      let result: boolean | undefined;
      service.delete(1).subscribe((r) => (result = r));
      expect(result).toBeFalse();
    });
  });

  describe('copy', () => {
    it('should pass the source OID through to the API', () => {
      service.copy(7).subscribe();
      expect(apiMock.indicatorProfileDefnCopy).toHaveBeenCalledWith(7);
    });
  });

  describe('ctvGet', () => {
    it('should pass the crosstab variable OID through to the API', () => {
      service.ctvGet(9).subscribe();
      expect(apiMock.indicatorProfileDefnCTVGet).toHaveBeenCalledWith(9);
    });
  });

  describe('ctvModify', () => {
    it('should default both OIDs to 0 when falsy', () => {
      service.ctvModify(0, undefined as unknown as number).subscribe();
      expect(apiMock.indicatorProfileDefnCTVModify).toHaveBeenCalledWith(0, 0);
    });

    it('should pass real OIDs through and coerce the result to a number', () => {
      apiMock.indicatorProfileDefnCTVModify.and.returnValue(of(55));
      let result: number | undefined;
      service.ctvModify(10, 20).subscribe((r) => (result = r));
      expect(apiMock.indicatorProfileDefnCTVModify).toHaveBeenCalledWith(10, 20);
      expect(result).toBe(55);
    });
  });

  describe('ctvClear', () => {
    it('should resolve true when the API returns true', () => {
      apiMock.indicatorProfileDefnCTVClear.and.returnValue(of(true));
      let result: boolean | undefined;
      service.ctvClear().subscribe((r) => (result = r));
      expect(result).toBeTrue();
    });

    it('should resolve false for anything other than true', () => {
      apiMock.indicatorProfileDefnCTVClear.and.returnValue(of(false));
      let result: boolean | undefined;
      service.ctvClear().subscribe((r) => (result = r));
      expect(result).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // listAvailableCrosstabVariables
  // ---------------------------------------------------------------------------
  describe('listAvailableCrosstabVariables', () => {
    it('should call getDictionary against IndicatorProfileDefnCrosstabs with paging=false', () => {
      service.listAvailableCrosstabVariables().subscribe();
      const [dictionary, params, paging] = dictionaryServiceMock.getDictionary.calls.mostRecent().args;
      expect(dictionary).toBe(Dictionary.IndicatorProfileDefnCrosstabs);
      expect(params.Input).toBe('');
      expect(paging).toBe(false);
    });

    // Same header-based parse as searchProfiles/loadAllProfiles: DisplayValue wins, else the header-resolved name.
    it('should parse OID/Name/Code by header, preferring DisplayValue over the header-resolved name', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code'],
          Results: {
            Dict: [{ OID: 1, Description: 'Raw', DisplayValue: 'Risk Management:Location', Code: 'RM-LOC' }],
          },
          NumResults: 1,
        })
      );
      let result: DictTerm[] | undefined;
      service.listAvailableCrosstabVariables().subscribe((r) => (result = r));
      expect(result?.[0].OID).toBe(1);
      expect(result?.[0].Name).toBe('Risk Management:Location');
      expect(result?.[0].Code).toBe('RM-LOC');
    });

    // No "Description" header at all — falls back to the first header column for the name, same as the others.
    it('should fall back to the first header column when there is no "Description" header', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Name', 'Code'],
          Results: { Dict: [{ OID: 2, Name: 'Encounter:Unit', Code: 'ENC-UNIT' }] },
          NumResults: 1,
        })
      );
      let result: DictTerm[] | undefined;
      service.listAvailableCrosstabVariables().subscribe((r) => (result = r));
      expect(result?.[0].Name).toBe('Encounter:Unit');
    });

    // "No silent caps"-adjacent rule carried over from the other parsers: OID<=0 rows are dropped.
    it('should filter out rows with OID <= 0', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description', 'Code'],
          Results: {
            Dict: [
              { OID: 1, Description: 'Risk Management:Location', Code: 'RM-LOC' },
              { OID: 0, Description: 'Should be dropped', Code: 'X' },
            ],
          },
          NumResults: 2,
        })
      );
      let result: DictTerm[] | undefined;
      service.listAvailableCrosstabVariables().subscribe((r) => (result = r));
      expect(result?.length).toBe(1);
      expect(result?.[0].Code).toBe('RM-LOC');
    });

    // No Code header at all — Code defaults to empty rather than throwing.
    it('should default Code to empty when there is no "Code" header', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({
          ColumnHeaders: ['Description'],
          Results: { Dict: [{ OID: 1, Description: 'Risk Management:Location' }] },
          NumResults: 1,
        })
      );
      let result: DictTerm[] | undefined;
      service.listAvailableCrosstabVariables().subscribe((r) => (result = r));
      expect(result?.[0].Code).toBe('');
    });

    // An empty/missing Results.Dict must resolve to an empty array, not throw.
    it('should resolve to an empty array when Results.Dict is missing', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(of({ ColumnHeaders: ['Description', 'Code'] }));
      let result: DictTerm[] | undefined;
      expect(() => service.listAvailableCrosstabVariables().subscribe((r) => (result = r))).not.toThrow();
      expect(result).toEqual([]);
    });

    it('should resolve to an empty array when Results.Dict is empty', () => {
      dictionaryServiceMock.getDictionary.and.returnValue(
        of({ ColumnHeaders: ['Description', 'Code'], Results: { Dict: [] }, NumResults: 0 })
      );
      let result: DictTerm[] | undefined;
      service.listAvailableCrosstabVariables().subscribe((r) => (result = r));
      expect(result).toEqual([]);
    });
  });

  // ---------------------------------------------------------------------------
  // ctvValuesLookup
  // ---------------------------------------------------------------------------
  describe('ctvValuesLookup', () => {
    // dictionaryNumber 0 (free-text crosstab) short-circuits without calling the API at all.
    it('should short-circuit without calling the API when dictionaryNumber is 0', () => {
      let result: unknown;
      service.ctvValuesLookup(0, 5).subscribe((r) => (result = r));
      expect(apiMock.indicatorProfileDefnCTVValuesLookup).not.toHaveBeenCalled();
      expect(result).toEqual({ Dictionary: undefined, LookupID: undefined });
    });

    // A real dictionary number calls through, defaulting a falsy ctvOID to 0.
    it('should call the API with ctvOID defaulted to 0 when falsy', () => {
      service.ctvValuesLookup(137, 0).subscribe();
      expect(apiMock.indicatorProfileDefnCTVValuesLookup).toHaveBeenCalledWith(137, 0);
    });

    it('should call the API with the real ctvOID when given', () => {
      service.ctvValuesLookup(137, 42).subscribe();
      expect(apiMock.indicatorProfileDefnCTVValuesLookup).toHaveBeenCalledWith(137, 42);
    });
  });

  // ---------------------------------------------------------------------------
  // deletedIndicators
  // ---------------------------------------------------------------------------
  describe('deletedIndicators', () => {
    // No OIDs at all — short-circuits without calling the API.
    it('should short-circuit to an empty array when given no OIDs', () => {
      let result: number[] | undefined;
      service.deletedIndicators([]).subscribe((r) => (result = r));
      expect(apiMock.indicatorProfileDefnDeletedIndicators).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });

    // Only OIDs <= 0 given — also short-circuits (none survive the filter before the length check).
    it('should short-circuit when every given OID is 0 or negative', () => {
      let result: number[] | undefined;
      service.deletedIndicators([0, -1]).subscribe((r) => (result = r));
      expect(apiMock.indicatorProfileDefnDeletedIndicators).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });

    // Deduplicates and filters before calling the API, then coerces/filters the response.
    it('should dedupe positive OIDs in the request, and coerce/filter (but not dedupe) the response', () => {
      // Dedup only happens on the request side (`Array.from(new Set(...))`); the response is just
      // Number-coerced and filtered to oid > 0 — a response with repeats stays repeated.
      apiMock.indicatorProfileDefnDeletedIndicators.and.returnValue(of([5, 0, 5]));
      let result: number[] | undefined;
      service.deletedIndicators([5, 5, 0, -1]).subscribe((r) => (result = r));
      expect(apiMock.indicatorProfileDefnDeletedIndicators).toHaveBeenCalledWith([5]);
      expect(result).toEqual([5, 5]);
    });
  });

  // ---------------------------------------------------------------------------
  // nameDuplicate
  // ---------------------------------------------------------------------------
  describe('nameDuplicate', () => {
    it('should pass the name and currentOID (defaulted to 0) through to the API', () => {
      service.nameDuplicate('Profile A', 0).subscribe();
      expect(apiMock.indicatorProfileDefnNameCheckDuplicate).toHaveBeenCalledWith('Profile A', 0);
    });

    it('should default a null name to an empty string', () => {
      service.nameDuplicate(null as unknown as string, 5).subscribe();
      expect(apiMock.indicatorProfileDefnNameCheckDuplicate).toHaveBeenCalledWith('', 5);
    });

    it('should coerce a null response to an empty string', () => {
      apiMock.indicatorProfileDefnNameCheckDuplicate.and.returnValue(of(null));
      let result: string | undefined;
      service.nameDuplicate('x', 0).subscribe((r) => (result = r));
      expect(result).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // codeDuplicate (AB#1783026)
  // ---------------------------------------------------------------------------
  describe('codeDuplicate', () => {
    it('should pass the code and currentOID (defaulted to 0) through to the API', () => {
      service.codeDuplicate('C100', 0).subscribe();
      expect(apiMock.indicatorProfileDefnCodeCheckDuplicate).toHaveBeenCalledWith('C100', 0);
    });

    it('should default a null code to an empty string', () => {
      service.codeDuplicate(null as unknown as string, 5).subscribe();
      expect(apiMock.indicatorProfileDefnCodeCheckDuplicate).toHaveBeenCalledWith('', 5);
    });

    it('should default a falsy currentOID to 0', () => {
      service.codeDuplicate('C100', null as unknown as number).subscribe();
      expect(apiMock.indicatorProfileDefnCodeCheckDuplicate).toHaveBeenCalledWith('C100', 0);
    });

    it('should resolve to the duplicate profile name returned by the API', () => {
      apiMock.indicatorProfileDefnCodeCheckDuplicate.and.returnValue(of('Existing Profile'));
      let result: string | undefined;
      service.codeDuplicate('C100', 0).subscribe((r) => (result = r));
      expect(result).toBe('Existing Profile');
    });

    it('should coerce a null response to an empty string', () => {
      apiMock.indicatorProfileDefnCodeCheckDuplicate.and.returnValue(of(null));
      let result: string | undefined;
      service.codeDuplicate('C100', 0).subscribe((r) => (result = r));
      expect(result).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // releaseLock
  // ---------------------------------------------------------------------------
  describe('releaseLock', () => {
    // No lock held — short-circuits without calling the server.
    it('should short-circuit to true without calling the server when lockId is 0', () => {
      let result: boolean | undefined;
      service.releaseLock(0).subscribe((r) => (result = r));
      expect(coreApiMock.unlock).not.toHaveBeenCalled();
      expect(result).toBeTrue();
    });

    it('should call unlock and resolve true when the server returns true', () => {
      coreApiMock.unlock.and.returnValue(of(true));
      let result: boolean | undefined;
      service.releaseLock(123).subscribe((r) => (result = r));
      expect(coreApiMock.unlock).toHaveBeenCalledWith(123);
      expect(result).toBeTrue();
    });

    it('should resolve false for anything other than true', () => {
      coreApiMock.unlock.and.returnValue(of(null));
      let result: boolean | undefined;
      service.releaseLock(123).subscribe((r) => (result = r));
      expect(result).toBeFalse();
    });
  });

  // ---------------------------------------------------------------------------
  // reserveCode / cancelReservedCode
  // ---------------------------------------------------------------------------
  describe('reserveCode', () => {
    it('should call getAutoAssignCode against IndicatorProfiles137 and coerce the result to a string', () => {
      dictionaryServiceMock.getAutoAssignCode.and.returnValue(of('PROF-050'));
      let code: string | undefined;
      service.reserveCode().subscribe((c) => (code = c));
      expect(dictionaryServiceMock.getAutoAssignCode).toHaveBeenCalledWith(Dictionary.IndicatorProfiles137);
      expect(code).toBe('PROF-050');
    });
  });

  describe('cancelReservedCode', () => {
    // No code was ever reserved — short-circuits without calling the server.
    it('should short-circuit to an empty string when code is empty', () => {
      let result: string | undefined;
      service.cancelReservedCode('').subscribe((r) => (result = r));
      expect(dictionaryServiceMock.cancelAutoAssignCode).not.toHaveBeenCalled();
      expect(result).toBe('');
    });

    it('should call cancelAutoAssignCode with the reserved code', () => {
      service.cancelReservedCode('PROF-050').subscribe();
      expect(dictionaryServiceMock.cancelAutoAssignCode).toHaveBeenCalledWith(Dictionary.IndicatorProfiles137, 'PROF-050');
    });
  });

  // ---------------------------------------------------------------------------
  // notifyProfileChanged / lastSavedProfileOID$
  // ---------------------------------------------------------------------------
  describe('notifyProfileChanged / lastSavedProfileOID$', () => {
    it('should emit the given OID on lastSavedProfileOID$', (done) => {
      const emitted: number[] = [];
      service.lastSavedProfileOID$.subscribe((oid) => emitted.push(oid));
      service.notifyProfileChanged(77);
      expect(emitted).toContain(77);
      done();
    });

    it('should default a falsy OID to 0', (done) => {
      const emitted: number[] = [];
      service.lastSavedProfileOID$.subscribe((oid) => emitted.push(oid));
      service.notifyProfileChanged(undefined as unknown as number);
      expect(emitted).toContain(0);
      done();
    });
  });
});
