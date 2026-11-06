/// <reference types="jasmine" />
import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { ReporTrackService } from 'projects/cm-midas-api/api/reporTrack.service';
import { HCMService } from 'projects/cm-midas-api/api/hCM.service';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { Dictionary } from 'projects/cm-midas-api/model/dictionary';
import { ReporTrackGroupItemList } from 'projects/cm-midas-api/model/reporTrackGroupItemList';
import { UserReportDefn } from 'projects/cm-midas-api/model/userReportDefn';
import {
  LEGACY_REPORTRACK_LITERAL,
  ReportDocumentImportStatus,
  ReportDocumentRow,
  ReportingService,
  UserReportDefnRow,
} from './reporting.service';

describe('ReportingService (17.15 Report Group definition + 17.1 User Report Definition)', () => {
  let service: ReportingService;
  let documentViewer: jasmine.SpyObj<DocumentViewerService>;
  let core: jasmine.SpyObj<CoreService>;
  /** 17.1's half of the service goes through `ReporTrackService`, not `DocumentViewerService`. */
  let reporTrack: jasmine.SpyObj<ReporTrackService>;
  /** Only `CodeCheckDuplicate`, which is dictionary-generic and merely hosted on the HCM controller. */
  let hcm: jasmine.SpyObj<HCMService>;
  /** Only `reporTrackReportIsNameUnique` — the Import dialog's live/pre-flight uniqueness check. */
  let scheduleReporting: jasmine.SpyObj<ScheduleReportingService>;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    documentViewer = jasmine.createSpyObj('DocumentViewerService', [
      'documentGroupList',
      'documentGroupGet',
      'documentGroupSet',
      'documentGroupDelete',
      'documentGroupIsDuplicate',
      'reporTrackFunctionCodeGet',
      'getCareManagementDocsLUSet',
      'reporTrackGroupLookupsPrime',
    ]);
    core = jasmine.createSpyObj('CoreService', [
      'dictionaryLookup',
      'nextDictionaryCode',
      'commitDictionaryCode',
      'cancelDictionaryCode',
    ]);
    reporTrack = jasmine.createSpyObj('ReporTrackService', [
      'userReportDefnLookupsPrime',
      'userReportDefnCrystalRepLoad',
      'userReportDefnList',
      'userReportDefnGet',
      'userReportDefnSet',
      'userReportDefnDelete',
      'userReportDefnLockRelease',
      'userReportDefnDocumentInfoGet',
      'userReportDefnFieldTypeGet',
      'userReportDefnSQLViewOIDGet',
      'userReportDefnColumnLoad',
      'getRptType',
      'reporTrackRptDocLookupsPrime',
      'reporTrackReportDocumentExport',
    ]);
    hcm = jasmine.createSpyObj('HCMService', ['codeCheckDuplicate']);
    scheduleReporting = jasmine.createSpyObj('ScheduleReportingService', ['reporTrackReportIsNameUnique']);

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        ReportingService,
        { provide: DocumentViewerService, useValue: documentViewer },
        { provide: CoreService, useValue: core },
        { provide: ReporTrackService, useValue: reporTrack },
        { provide: HCMService, useValue: hcm },
        { provide: ScheduleReportingService, useValue: scheduleReporting },
      ],
    });
    service = TestBed.inject(ReportingService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('FocusFunctionCodes', () => {
    it('should be exactly the five legacy Focus-type codes', () => {
      expect(ReportingService.FocusFunctionCodes).toEqual(['FEE', 'FPE', 'FPRE', 'FBE', 'FOE']);
    });
  });

  describe('expandFunctionCode', () => {
    it('should expand the three legacy families', () => {
      expect(ReportingService.expandFunctionCode('CMRE')).toBe('CMRE,CMRES');
      expect(ReportingService.expandFunctionCode('CMEE')).toBe('CMEE,CMEO');
      expect(ReportingService.expandFunctionCode('CMTE')).toBe('CMTE,CMTES,CMTEG');
    });

    it('should pass any other code through unchanged', () => {
      expect(ReportingService.expandFunctionCode('RE')).toBe('RE');
      expect(ReportingService.expandFunctionCode('')).toBe('');
    });
  });

  describe('focusFilterParameter', () => {
    it('should map each Focus-type code to its legacy FilterParameter', () => {
      expect(ReportingService.focusFilterParameter('FEE')).toBe('E^');
      expect(ReportingService.focusFilterParameter('FPE')).toBe('P^');
      expect(ReportingService.focusFilterParameter('FPRE')).toBe('PR^');
      expect(ReportingService.focusFilterParameter('FBE')).toBe('PROV^');
      expect(ReportingService.focusFilterParameter('FOE')).toBe('ORG^');
    });

    it('should be empty for a non-Focus code', () => {
      expect(ReportingService.focusFilterParameter('RE')).toBe('');
    });
  });

  describe('rewriteDocumentSearchTerm (D-10, legacy carried forward)', () => {
    it('should uppercase and substitute punctuation with underscores', () => {
      expect(ReportingService.rewriteDocumentSearchTerm('risk report')).toBe('RISK_REPORT');
      expect(ReportingService.rewriteDocumentSearchTerm('a.b,c')).toBe('A_B_C');
    });

    it('should exempt a leading / or ? only', () => {
      expect(ReportingService.rewriteDocumentSearchTerm('/risk')).toBe('/RISK');
      expect(ReportingService.rewriteDocumentSearchTerm('?risk')).toBe('?RISK');
      expect(ReportingService.rewriteDocumentSearchTerm('ri/sk')).toBe('RI_SK');
    });

    it('should reproduce the legacy IndexOf > 0 off-by-one that leaves ~ unsubstituted', () => {
      // Legacy uses a 1-based index with `IndexOf(sChar) > 0`, so the first character of the
      // substitution list ('~') never matches. Faithful to `ReporTrackGroupDefn.vb`:201.
      expect(ReportingService.rewriteDocumentSearchTerm('a~b')).toBe('A~B');
    });

    it('should return empty for empty input', () => {
      expect(ReportingService.rewriteDocumentSearchTerm('')).toBe('');
      expect(ReportingService.rewriteDocumentSearchTerm(null as unknown as string)).toBe('');
    });
  });

  describe('primeGroupLookups', () => {
    it('should return the boolean the server sends', (done) => {
      documentViewer.reporTrackGroupLookupsPrime.and.returnValue(of(true) as never);
      service.primeGroupLookups().subscribe((ok) => {
        expect(ok).toBeTrue();
        done();
      });
    });

    it('should swallow an error and resolve false, so a failed prime still lets the list load', (done) => {
      documentViewer.reporTrackGroupLookupsPrime.and.returnValue(throwError(() => new Error('boom')) as never);
      service.primeGroupLookups().subscribe((ok) => {
        expect(ok).toBeFalse();
        done();
      });
    });
  });

  describe('getAllDocumentGroups', () => {
    it('should request all rows with empty SearchTerm, PageNumber 1, and PageSize 9999', (done) => {
      documentViewer.documentGroupList.and.returnValue(
        of({
          Rows: [
            { GroupName: 'Alpha', FunctionName: 'Risk Entry' },
            { GroupName: 'Beta' },
          ],
          TotalCount: 2,
          PageNumber: 1,
          PageSize: 9999,
        }) as never
      );

      service.getAllDocumentGroups().subscribe((rows) => {
        expect(documentViewer.documentGroupList).toHaveBeenCalledWith({
          SearchTerm: '',
          PageNumber: 1,
          PageSize: 9999,
        });
        expect(rows).toEqual([
          { groupName: 'Alpha', functionName: 'Risk Entry' },
          { groupName: 'Beta', functionName: '' },
        ]);
        done();
      });
    });

    it('should coerce a null FunctionName to an empty string', (done) => {
      documentViewer.documentGroupList.and.returnValue(
        of({ Rows: [{ GroupName: 'Alpha', FunctionName: null }] }) as never
      );
      service.getAllDocumentGroups().subscribe((rows) => {
        expect(rows[0].functionName).toBe('');
        done();
      });
    });

    it('should return an empty array for a null response body', (done) => {
      documentViewer.documentGroupList.and.returnValue(of(null) as never);
      service.getAllDocumentGroups().subscribe((rows) => {
        expect(rows).toEqual([]);
        done();
      });
    });

    it('should return an empty array when Rows is absent from the response', (done) => {
      documentViewer.documentGroupList.and.returnValue(
        of({ TotalCount: 0, PageNumber: 1, PageSize: 9999 }) as never
      );
      service.getAllDocumentGroups().subscribe((rows) => {
        expect(rows).toEqual([]);
        done();
      });
    });

    it('should return all rows without applying a search term filter', (done) => {
      const serverRows = Array.from({ length: 5 }, (_, i) => ({
        GroupName: `Group ${i + 1}`,
        FunctionName: '',
      }));
      documentViewer.documentGroupList.and.returnValue(of({ Rows: serverRows }) as never);
      service.getAllDocumentGroups().subscribe((rows) => {
        expect(rows.length).toBe(5);
        const call = documentViewer.documentGroupList.calls.mostRecent().args[0] as { SearchTerm: string };
        expect(call.SearchTerm).toBe('');
        done();
      });
    });
  });

  describe('getDocumentGroups', () => {
    it('should map the response rows and echo the paging back', (done) => {
      documentViewer.documentGroupList.and.returnValue(
        of({
          Rows: [{ GroupName: 'Alpha', FunctionName: 'Risk Entry' }, { GroupName: 'Beta' }],
          TotalCount: 20,
          PageNumber: 2,
          PageSize: 10,
        }) as never
      );

      service.getDocumentGroups('al', 2, 10).subscribe((page) => {
        expect(documentViewer.documentGroupList).toHaveBeenCalledWith({
          SearchTerm: 'al',
          PageNumber: 2,
          PageSize: 10,
        });
        expect(page.rows).toEqual([
          { groupName: 'Alpha', functionName: 'Risk Entry' },
          { groupName: 'Beta', functionName: '' },
        ]);
        expect(page.totalCount).toBe(20);
        expect(page.pageNumber).toBe(2);
        done();
      });
    });

    it('should tolerate an empty response body', (done) => {
      documentViewer.documentGroupList.and.returnValue(of(null) as never);
      service.getDocumentGroups('', 1, 10).subscribe((page) => {
        expect(page.rows).toEqual([]);
        expect(page.totalCount).toBe(0);
        expect(page.pageSize).toBe(10);
        done();
      });
    });
  });

  describe('getDocumentGroup', () => {
    it('should request ReturnFriendly = true, as legacy loads it', (done) => {
      documentViewer.documentGroupGet.and.returnValue(of({ GroupName: 'Alpha' }) as never);
      service.getDocumentGroup('Alpha').subscribe(() => {
        expect(documentViewer.documentGroupGet).toHaveBeenCalledWith({
          GroupName: 'Alpha',
          ReturnFriendly: true,
          BWordDocumentsOnly: false,
        });
        done();
      });
    });
  });

  describe('saveDocumentGroup', () => {
    it('should pass the nested payload and the IsNew flag straight through', (done) => {
      const payload: ReporTrackGroupItemList = {
        GroupName: 'Alpha',
        FunctionName: 'Risk Entry',
        FocusName: '',
        FocusOID: 0,
        Items: [{ GroupName: 'Alpha', ReportName: 'Doc One', ReportOID: 11 }],
      };
      documentViewer.documentGroupSet.and.returnValue(of(true) as never);

      service.saveDocumentGroup(payload, true).subscribe((ok) => {
        expect(documentViewer.documentGroupSet).toHaveBeenCalledWith({ Group: payload, IsNew: true });
        expect(ok).toBeTrue();
        done();
      });
    });
  });

  describe('deleteDocumentGroup', () => {
    it('should return the boolean the server sends (not a string sentinel)', (done) => {
      documentViewer.documentGroupDelete.and.returnValue(of(false) as never);
      service.deleteDocumentGroup('Alpha').subscribe((deleted) => {
        expect(documentViewer.documentGroupDelete).toHaveBeenCalledWith({ GroupName: 'Alpha' });
        expect(deleted).toBeFalse();
        done();
      });
    });
  });

  describe('isDuplicateGroupName', () => {
    it('should report a duplicate the server flags', (done) => {
      documentViewer.documentGroupIsDuplicate.and.returnValue(of(true) as never);
      service.isDuplicateGroupName('Alpha').subscribe((isDuplicate) => {
        expect(documentViewer.documentGroupIsDuplicate).toHaveBeenCalledWith({ GroupName: 'Alpha' });
        expect(isDuplicate).toBeTrue();
        done();
      });
    });

    it('should fall back to false when the check errors, so the blur never blocks entry', (done) => {
      documentViewer.documentGroupIsDuplicate.and.returnValue(throwError(() => new Error('boom')) as never);
      service.isDuplicateGroupName('Alpha').subscribe((isDuplicate) => {
        expect(isDuplicate).toBeFalse();
        done();
      });
    });
  });

  describe('getFunctionCode', () => {
    it('should short-circuit with no server call for an empty name', (done) => {
      service.getFunctionCode('').subscribe((code) => {
        expect(code).toBe('');
        expect(documentViewer.reporTrackFunctionCodeGet).not.toHaveBeenCalled();
        done();
      });
    });

    it('should resolve the code and coerce a null response to empty', (done) => {
      documentViewer.reporTrackFunctionCodeGet.and.returnValue(of(null) as never);
      service.getFunctionCode('Risk Entry').subscribe((code) => {
        expect(documentViewer.reporTrackFunctionCodeGet).toHaveBeenCalledWith({ FunctionName: 'Risk Entry' });
        expect(code).toBe('');
        done();
      });
    });
  });

  describe('setCareManagementDocsLookup', () => {
    it('should send the EXPANDED function code, matching legacy dicFunction_Validated', (done) => {
      documentViewer.getCareManagementDocsLUSet.and.returnValue(of(true) as never);
      service.setCareManagementDocsLookup('CMRE', 'Focus A', 7).subscribe(() => {
        expect(documentViewer.getCareManagementDocsLUSet).toHaveBeenCalledWith({
          FunctionCode: 'CMRE,CMRES' as never,
          FocusName: 'Focus A',
          FocusOID: 7,
          BWordDocsOnly: false,
        });
        done();
      });
    });

    it('should default focus name/OID to empty when no focus applies', (done) => {
      documentViewer.getCareManagementDocsLUSet.and.returnValue(of(true) as never);
      service.setCareManagementDocsLookup('RE').subscribe(() => {
        expect(documentViewer.getCareManagementDocsLUSet).toHaveBeenCalledWith({
          FunctionCode: 'RE' as never,
          FocusName: '',
          FocusOID: 0,
          BWordDocsOnly: false,
        });
        done();
      });
    });
  });

  describe('searchCareManagementDocuments', () => {
    it('should rewrite the term, map Name/OID, and drop rows with no resolved OID', (done) => {
      core.dictionaryLookup.and.returnValue(
        of({
          Results: {
            Tables: [
              {
                Rows: [
                  { Name: 'Doc One', OID: 11 },
                  { Name: 'No OID', OID: 0 },
                  { Description: 'From description', Oid: 13 },
                ],
              },
            ],
          },
        }) as never
      );

      service.searchCareManagementDocuments('risk report').subscribe((rows) => {
        const request = core.dictionaryLookup.calls.mostRecent().args[0] as { Input: string };
        expect(request.Input).toBe('RISK_REPORT');
        expect(rows).toEqual([
          { ReportName: 'Doc One', ReportOID: 11 } as never,
          { ReportName: 'From description', ReportOID: 13 } as never,
        ]);
        done();
      });
    });

    it('should return an empty list when the lookup has no tables', (done) => {
      core.dictionaryLookup.and.returnValue(of({}) as never);
      service.searchCareManagementDocuments('x').subscribe((rows) => {
        expect(rows).toEqual([]);
        done();
      });
    });

    it('should return an empty list when Results itself is missing', (done) => {
      core.dictionaryLookup.and.returnValue(of(null) as never);
      service.searchCareManagementDocuments('x').subscribe((rows) => {
        expect(rows).toEqual([]);
        done();
      });
    });

    it('should drop a row with neither Name/Description nor a resolved OID', (done) => {
      core.dictionaryLookup.and.returnValue(
        of({ Results: { Tables: [{ Rows: [{}] }] } }) as never
      );
      service.searchCareManagementDocuments('x').subscribe((rows) => {
        expect(rows).toEqual([]);
        done();
      });
    });

    it('should use the default maxToReturn of 50 when not specified', (done) => {
      core.dictionaryLookup.and.returnValue(of({}) as never);
      service.searchCareManagementDocuments('x').subscribe(() => {
        const request = core.dictionaryLookup.calls.mostRecent().args[0] as {
          MaxToReturn: number;
          PageSize: number;
        };
        expect(request.MaxToReturn).toBe(50);
        expect(request.PageSize).toBe(50);
        done();
      });
    });
  });

  // =============================================================================================
  // 17.1 — User Report Definition (legacy `SQLReporting/UserReportDefn.vb`, function code `RPD`)
  // =============================================================================================

  describe('primeUserReportLookups', () => {
    /**
     * CF-015 — every RPD dictionary reads `^TPO("SESSION",…)`, which is empty WITHOUT an error until the
     * prime has run, so the first call within a session must always reach the server.
     * AB#1748914 fix: the flag starts false on each fresh service instance, so the first call fires through.
     */
    it('should call the server on the first call and return true', (done) => {
      reporTrack.userReportDefnLookupsPrime.and.returnValue(of(true) as never);

      service.primeUserReportLookups().subscribe((ok) => {
        expect(reporTrack.userReportDefnLookupsPrime).toHaveBeenCalledTimes(1);
        expect(ok).toBeTrue();
        done();
      });
    });

    /**
     * AB#1748914 — the prime sets a session-scoped flag after a successful round-trip.
     * A second call within the same Angular session must be short-circuited to `of(true)` without a
     * server round-trip; `userReportDefnLookupsPrime` spy call count must stay at 1.
     */
    it('should short-circuit on the second call and not hit the server again', (done) => {
      reporTrack.userReportDefnLookupsPrime.and.returnValue(of(true) as never);

      service.primeUserReportLookups().subscribe(() => {
        // Second call — must return immediately from the cache.
        service.primeUserReportLookups().subscribe((ok) => {
          expect(reporTrack.userReportDefnLookupsPrime).toHaveBeenCalledTimes(1);
          expect(ok).toBeTrue();
          done();
        });
      });
    });

    /**
     * AB#1748914 — a failed prime must NOT set the cache flag so the next component mount retries.
     * After an error the flag stays false; a subsequent call reaches the server again.
     */
    it('should not cache after a failure, allowing the next call to retry', (done) => {
      reporTrack.userReportDefnLookupsPrime.and.returnValue(throwError(() => new Error('500')) as never);

      service.primeUserReportLookups().subscribe((first) => {
        expect(first).toBeFalse();
        // Now succeed on the retry — the flag was not set, so the server is called again.
        reporTrack.userReportDefnLookupsPrime.and.returnValue(of(true) as never);
        service.primeUserReportLookups().subscribe((second) => {
          expect(reporTrack.userReportDefnLookupsPrime).toHaveBeenCalledTimes(2);
          expect(second).toBeTrue();
          done();
        });
      });
    });

    /**
     * AB#1748914 — `resetLookupCache()` lets a logout path re-arm the flag so a new session
     * re-primes from the server rather than serving stale server-session data.
     */
    it('should re-arm after resetLookupCache() so the next call fires through again', (done) => {
      reporTrack.userReportDefnLookupsPrime.and.returnValue(of(true) as never);

      service.primeUserReportLookups().subscribe(() => {
        // After a successful prime the flag is set — reset it.
        service.resetLookupCache();
        // The next call must reach the server again (call count 2).
        service.primeUserReportLookups().subscribe((ok) => {
          expect(reporTrack.userReportDefnLookupsPrime).toHaveBeenCalledTimes(2);
          expect(ok).toBeTrue();
          done();
        });
      });
    });

    /** Verifies the `catchError` arm — a failed prime degrades to false rather than breaking the open. */
    it('should return false when the prime fails', (done) => {
      reporTrack.userReportDefnLookupsPrime.and.returnValue(throwError(() => new Error('500')) as never);

      service.primeUserReportLookups().subscribe((ok) => {
        expect(ok).toBeFalse();
        done();
      });
    });
  });

  describe('primeCrystalReports', () => {
    /** Verifies the re-prime the host runs after the File Maintenance drawer closes (3.12). */
    it('should rebuild the Crystal report lookup set', (done) => {
      reporTrack.userReportDefnCrystalRepLoad.and.returnValue(of(true) as never);

      service.primeCrystalReports().subscribe((ok) => {
        expect(reporTrack.userReportDefnCrystalRepLoad).toHaveBeenCalled();
        expect(ok).toBeTrue();
        done();
      });
    });

    /** Verifies the `catchError` arm. */
    it('should return false when the Crystal re-prime fails', (done) => {
      reporTrack.userReportDefnCrystalRepLoad.and.returnValue(throwError(() => new Error('500')) as never);

      service.primeCrystalReports().subscribe((ok) => {
        expect(ok).toBeFalse();
        done();
      });
    });
  });

  describe('getUserReportDefinitions', () => {
    /**
     * Verifies the whole set is fetched in one call. `PageSize: 9999` is deliberate — the underlying
     * lookup has a page SIZE but no page OFFSET, so page 2 is unaskable and paging is the component's job.
     */
    it('should request the whole set in one unpaged call', (done) => {
      reporTrack.userReportDefnList.and.returnValue(of({ Rows: [] }) as never);

      service.getUserReportDefinitions().subscribe(() => {
        expect(reporTrack.userReportDefnList).toHaveBeenCalledWith({
          SearchTerm: '',
          PageNumber: 1,
          PageSize: 9999,
        });
        done();
      });
    });

    /** Verifies the row mapping, including CF-025: `IsSecured` must survive the DTO→row mapping. */
    it('should map each row and preserve IsSecured', (done) => {
      reporTrack.userReportDefnList.and.returnValue(
        of({
          Rows: [{ OID: 12, Name: '855i', Code: 'A1', ReportType: 'Crystal', IsSecured: true }],
        }) as never
      );

      let rows: UserReportDefnRow[] = [];
      service.getUserReportDefinitions().subscribe((r) => {
        rows = r;
        expect(rows[0]).toEqual({
          oid: 12,
          name: '855i',
          code: 'A1',
          reportType: 'Crystal',
          isSecured: true,
        });
        done();
      });
    });

    /** Verifies every `??` default — a row with no fields must not leak `undefined` into the grid. */
    it('should default every missing field rather than leak undefined', (done) => {
      reporTrack.userReportDefnList.and.returnValue(of({ Rows: [{}] }) as never);

      service.getUserReportDefinitions().subscribe((rows) => {
        expect(rows[0]).toEqual({ oid: 0, name: '', code: '', reportType: '', isSecured: false });
        done();
      });
    });

    /** Verifies the `response?.Rows ?? []` guard on a null response. */
    it('should return an empty list when the server returns nothing', (done) => {
      reporTrack.userReportDefnList.and.returnValue(of(null) as never);

      service.getUserReportDefinitions().subscribe((rows) => {
        expect(rows).toEqual([]);
        done();
      });
    });
  });

  describe('isDuplicateDefinitionName', () => {
    const listOf = (rows: Array<{ OID: number; Name: string }>) =>
      reporTrack.userReportDefnList.and.returnValue(of({ Rows: rows }) as never);

    /**
     * D-13 — the landing list took selection off the Name field, so the user now types it and a duplicate
     * became reachable. `Set^mmUserReportDefn` has no name guard, making this the ONLY duplicate check.
     */
    it('should detect a duplicate name case-insensitively', (done) => {
      listOf([{ OID: 12, Name: '855i Report' }]);

      service.isDuplicateDefinitionName('  855I REPORT ', 0).subscribe((dup) => {
        expect(dup).toBeTrue();
        done();
      });
    });

    /** Verifies the record's own OID is excluded, or every re-save of an unchanged name would fail. */
    it('should not flag the record against itself', (done) => {
      listOf([{ OID: 12, Name: '855i Report' }]);

      service.isDuplicateDefinitionName('855i Report', 12).subscribe((dup) => {
        expect(dup).toBeFalse();
        done();
      });
    });

    /** Verifies a genuinely new name passes. */
    it('should allow a name no other definition uses', (done) => {
      listOf([{ OID: 12, Name: '855i Report' }]);

      service.isDuplicateDefinitionName('Something else', 0).subscribe((dup) => {
        expect(dup).toBeFalse();
        done();
      });
    });

    /** Verifies the empty-name short-circuit — the mandatory-field validator owns that case, not this. */
    it('should short-circuit an empty name without calling the server', (done) => {
      service.isDuplicateDefinitionName('   ', 0).subscribe((dup) => {
        expect(dup).toBeFalse();
        expect(reporTrack.userReportDefnList).not.toHaveBeenCalled();
        done();
      });
    });

    /** Verifies the `catchError` arm — a failed check must not block a save outright. */
    it('should return false when the check request fails', (done) => {
      reporTrack.userReportDefnList.and.returnValue(throwError(() => new Error('500')) as never);

      service.isDuplicateDefinitionName('855i', 0).subscribe((dup) => {
        expect(dup).toBeFalse();
        done();
      });
    });
  });

  describe('getUserReportDefinition', () => {
    /**
     * Verifies the load passthrough. This call also TAKES THE RECORD LOCK (`Get^mmUserReportDefn` ends in
     * `Lock^mmLock`), so `LockID`/`LockMessage` must reach the caller untouched.
     */
    it('should pass the OID through and return the record with its lock fields', (done) => {
      const defn = { OID: 12, LockID: 987, LockMessage: '' } as UserReportDefn;
      reporTrack.userReportDefnGet.and.returnValue(of(defn) as never);

      service.getUserReportDefinition(12).subscribe((result) => {
        expect(reporTrack.userReportDefnGet).toHaveBeenCalledWith(12);
        expect(result).toBe(defn);
        done();
      });
    });
  });

  describe('saveUserReportDefinition', () => {
    /** Verifies a new record is forced to OID 0 whatever the caller's object carries. */
    it('should send OID 0 for a new record', (done) => {
      reporTrack.userReportDefnSet.and.returnValue(of(31) as never);

      service.saveUserReportDefinition({ OID: 99, Name: 'x' } as UserReportDefn, true).subscribe((oid) => {
        expect(reporTrack.userReportDefnSet).toHaveBeenCalledWith(
          jasmine.objectContaining({ OID: 0, Name: 'x' })
        );
        expect(oid).toBe(31);
        done();
      });
    });

    /** Verifies an update keeps its OID — the server keys off it. */
    it('should keep the OID on an update', (done) => {
      reporTrack.userReportDefnSet.and.returnValue(of(12) as never);

      service.saveUserReportDefinition({ OID: 12 } as UserReportDefn, false).subscribe(() => {
        expect(reporTrack.userReportDefnSet).toHaveBeenCalledWith(jasmine.objectContaining({ OID: 12 }));
        done();
      });
    });

    /** Verifies the `?? 0` guard on an update whose object has no OID. */
    it('should default a missing OID to 0 on an update', (done) => {
      reporTrack.userReportDefnSet.and.returnValue(of(1) as never);

      service.saveUserReportDefinition({} as UserReportDefn, false).subscribe(() => {
        expect(reporTrack.userReportDefnSet).toHaveBeenCalledWith(jasmine.objectContaining({ OID: 0 }));
        done();
      });
    });

    /**
     * CF-027 — `ReportType` must go out as the full four-value text. `Set` branches on the LONG values
     * only, so a collapsed bare `ReporTrack` matches no branch, wipes `Repnames`, and still returns an OID.
     */
    it('should send the full ReportType text rather than collapsing it', (done) => {
      reporTrack.userReportDefnSet.and.returnValue(of(12) as never);

      service
        .saveUserReportDefinition({ OID: 12, ReportType: 'ReporTrack Document' } as UserReportDefn, false)
        .subscribe(() => {
          const payload = reporTrack.userReportDefnSet.calls.mostRecent().args[0] as UserReportDefn;
          expect(payload.ReportType).toBe('ReporTrack Document');
          expect(payload.ReportType).not.toBe(LEGACY_REPORTRACK_LITERAL);
          done();
        });
    });

    /**
     * CF-016 — `Set` kills every child node and rebuilds `Users`/`UserQuestions` from the payload, so the
     * complete collections must pass through untouched; a dropped array is a silent delete.
     */
    it('should pass the complete child collections through untouched', (done) => {
      reporTrack.userReportDefnSet.and.returnValue(of(12) as never);
      const users = [{ User: { OID: 5, Name: 'JD' } }];
      const questions = [{ Prompt: 'Facility(s)', PromptType: { OID: 3, Name: 'List' } }];

      service
        .saveUserReportDefinition(
          { OID: 12, Users: users, UserQuestions: questions } as unknown as UserReportDefn,
          false
        )
        .subscribe(() => {
          const payload = reporTrack.userReportDefnSet.calls.mostRecent().args[0] as unknown as {
            Users: unknown[];
            UserQuestions: unknown[];
          };
          expect(payload.Users).toEqual(users);
          expect(payload.UserQuestions).toEqual(questions);
          done();
        });
    });
  });

  describe('deleteUserReportDefinition', () => {
    /**
     * D-16 — the endpoint takes the lock first, so `LockAcquired: false` is a NORMAL outcome carrying the
     * server's own wording naming the holder, not an error to swallow.
     */
    it('should surface a lock-contention refusal as a normal result', (done) => {
      reporTrack.userReportDefnDelete.and.returnValue(
        of({ LockAcquired: false, Message: 'Record in use by JDOE.' }) as never
      );

      service.deleteUserReportDefinition(12).subscribe((result) => {
        expect(reporTrack.userReportDefnDelete).toHaveBeenCalledWith(12);
        expect(result.LockAcquired).toBeFalse();
        expect(result.Message).toContain('JDOE');
        done();
      });
    });
  });

  describe('releaseDefinitionLock', () => {
    /** Verifies the release goes out on a real lock id. */
    it('should release a held lock', (done) => {
      reporTrack.userReportDefnLockRelease.and.returnValue(of(true) as never);

      service.releaseDefinitionLock(987).subscribe((ok) => {
        expect(reporTrack.userReportDefnLockRelease).toHaveBeenCalledWith(987);
        expect(ok).toBeTrue();
        done();
      });
    });

    /**
     * Verifies the OID-0 guard. Calling release with 0 is the silent lock failure mode in
     * `launch-paths-pattern` §lock — it must be a local no-op, not a server call that appears to succeed.
     */
    it('should not call the server for a zero lock id', (done) => {
      service.releaseDefinitionLock(0).subscribe((ok) => {
        expect(ok).toBeFalse();
        expect(reporTrack.userReportDefnLockRelease).not.toHaveBeenCalled();
        done();
      });
    });

    /** Verifies the `catchError` arm — a failed release on the way out must not throw at the user. */
    it('should return false when the release fails', (done) => {
      reporTrack.userReportDefnLockRelease.and.returnValue(throwError(() => new Error('500')) as never);

      service.releaseDefinitionLock(987).subscribe((ok) => {
        expect(ok).toBeFalse();
        done();
      });
    });
  });

  describe('deriveReportTypeMode', () => {
    /** Verifies one of the four derived values is returned untouched — no classification needed. */
    it('should pass a fully derived report type straight through', (done) => {
      service
        .deriveReportTypeMode({ ReportType: 'ReporTrack Group' } as UserReportDefn)
        .subscribe((mode) => {
          expect(mode).toBe('ReporTrack Group');
          expect(core.dictionaryLookup).not.toHaveBeenCalled();
          done();
        });
    });

    /** Verifies the `?? ''` guard on a record with no stored type at all. */
    it('should return an empty mode when nothing is stored', (done) => {
      service.deriveReportTypeMode({} as UserReportDefn).subscribe((mode) => {
        expect(mode).toBe('');
        done();
      });
    });

    /**
     * Verifies the pre-7.0 classification: membership in the `ReporTrackDocumentsOnly` term set IS the
     * `ReportStyle > 1` test, already partitioned by the prime — so no per-record report read is needed.
     */
    it('should classify a pre-7.0 record as a Document when it is in the documents set', (done) => {
      core.dictionaryLookup.and.returnValue(
        of({ Results: { Tables: [{ Rows: [{ Name: 'Census' }] }] } }) as never
      );

      service
        .deriveReportTypeMode({
          ReportType: LEGACY_REPORTRACK_LITERAL,
          ReporTrackName: 'Census',
        } as UserReportDefn)
        .subscribe((mode) => {
          expect(core.dictionaryLookup).toHaveBeenCalled();
          expect(mode).toBe('ReporTrack Document');
          done();
        });
    });

    /** Verifies a pre-7.0 record absent from the documents set is a Report. */
    it('should classify a pre-7.0 record as a Report when it is not in the documents set', (done) => {
      core.dictionaryLookup.and.returnValue(
        of({ Results: { Tables: [{ Rows: [{ Name: 'Something else' }] }] } }) as never
      );

      service
        .deriveReportTypeMode({
          ReportType: LEGACY_REPORTRACK_LITERAL,
          ReporTrackName: 'Census',
        } as UserReportDefn)
        .subscribe((mode) => {
          expect(mode).toBe('ReporTrack Report');
          done();
        });
    });

    /** Verifies the match is exact and case-insensitive, and reads `DisplayValue` when `Name` is absent. */
    it('should match the report name case-insensitively on either result field', (done) => {
      core.dictionaryLookup.and.returnValue(
        of({ Results: { Tables: [{ Rows: [{ DisplayValue: '  CENSUS ' }] }] } }) as never
      );

      service
        .deriveReportTypeMode({
          ReportType: LEGACY_REPORTRACK_LITERAL,
          ReporTrackName: 'Census',
        } as UserReportDefn)
        .subscribe((mode) => {
          expect(mode).toBe('ReporTrack Document');
          done();
        });
    });

    /** Verifies the no-report-name short-circuit — nothing to classify, so no lookup. */
    it('should default to Report without a lookup when the record names no report', (done) => {
      service
        .deriveReportTypeMode({ ReportType: LEGACY_REPORTRACK_LITERAL } as UserReportDefn)
        .subscribe((mode) => {
          expect(mode).toBe('ReporTrack Report');
          expect(core.dictionaryLookup).not.toHaveBeenCalled();
          done();
        });
    });

    /** Verifies the empty-result guard reads as "not a document". */
    it('should classify as a Report when the lookup returns no tables', (done) => {
      core.dictionaryLookup.and.returnValue(of({}) as never);

      service
        .deriveReportTypeMode({
          ReportType: LEGACY_REPORTRACK_LITERAL,
          ReporTrackName: 'Census',
        } as UserReportDefn)
        .subscribe((mode) => {
          expect(mode).toBe('ReporTrack Report');
          done();
        });
    });

    /**
     * Verifies the `catchError` arm. Report is the deliberate fallback: it is the pre-7.0 majority and the
     * less destructive guess, since it leaves the SQL-type panel visible rather than hiding it.
     */
    it('should fall back to Report when the classification lookup fails', (done) => {
      core.dictionaryLookup.and.returnValue(throwError(() => new Error('500')) as never);

      service
        .deriveReportTypeMode({
          ReportType: LEGACY_REPORTRACK_LITERAL,
          ReporTrackName: 'Census',
        } as UserReportDefn)
        .subscribe((mode) => {
          expect(mode).toBe('ReporTrack Report');
          done();
        });
    });
  });

  describe('getDocumentInfo', () => {
    /**
     * Verifies the passthrough. The returned `LockID` is a SECOND lock — on the document, held alongside
     * the definition's own — so it must reach the caller to be released separately.
     */
    it('should return the FriendlyName and the document lock id', (done) => {
      reporTrack.userReportDefnDocumentInfoGet.and.returnValue(
        of({ FriendlyName: 'Census', LockID: 55 }) as never
      );

      service.getDocumentInfo('Census').subscribe((info) => {
        expect(reporTrack.userReportDefnDocumentInfoGet).toHaveBeenCalledWith('Census');
        expect(info.LockID).toBe(55);
        done();
      });
    });
  });

  describe('getQuestionFieldDataType', () => {
    /** Verifies the view + column pair reaches the server (`grdQuestions_AfterColUpdate`). */
    it('should resolve the data type for a view and column pair', (done) => {
      reporTrack.userReportDefnFieldTypeGet.and.returnValue(of('DATE') as never);

      service.getQuestionFieldDataType('vwEncounter', 'AdmitDate').subscribe((type) => {
        expect(reporTrack.userReportDefnFieldTypeGet).toHaveBeenCalledWith('vwEncounter', 'AdmitDate');
        expect(type).toBe('DATE');
        done();
      });
    });

    /** Verifies the `?? ''` coercion so the preview never sees `undefined` as a data type. */
    it('should coerce a null data type to an empty string', (done) => {
      reporTrack.userReportDefnFieldTypeGet.and.returnValue(of(null) as never);

      service.getQuestionFieldDataType('v', 'c').subscribe((type) => {
        expect(type).toBe('');
        done();
      });
    });

    /** Verifies both halves of the guard — neither an empty view nor an empty column calls the server. */
    it('should short-circuit when either the view or the column is missing', (done) => {
      service.getQuestionFieldDataType('', 'AdmitDate').subscribe((type) => {
        expect(type).toBe('');
        service.getQuestionFieldDataType('vwEncounter', '').subscribe((second) => {
          expect(second).toBe('');
          expect(reporTrack.userReportDefnFieldTypeGet).not.toHaveBeenCalled();
          done();
        });
      });
    });
  });

  describe('primeSqlColumns', () => {
    /** Verifies the two calls are flattened with switchMap: resolve the view OID, then load its columns. */
    it('should resolve the view OID and then load its columns', (done) => {
      reporTrack.userReportDefnSQLViewOIDGet.and.returnValue(of(42) as never);
      reporTrack.userReportDefnColumnLoad.and.returnValue(of(true) as never);

      service.primeSqlColumns('vwEncounter').subscribe((ok) => {
        expect(reporTrack.userReportDefnSQLViewOIDGet).toHaveBeenCalledWith('vwEncounter');
        expect(reporTrack.userReportDefnColumnLoad).toHaveBeenCalledWith(42);
        expect(ok).toBeTrue();
        done();
      });
    });

    /**
     * The reason this method exists as its own test: the guard is `!== 0`, NOT `> 0`. Legacy says so in as
     * many words — "iViewOID can be negative (for a view) or positive (for a table)"
     * (`UserReportDefn.vb`:1494) — so a `> 0` guard would silently drop every VIEW, which is the case the
     * screen is named after.
     */
    it('should load columns for a NEGATIVE view OID', (done) => {
      reporTrack.userReportDefnSQLViewOIDGet.and.returnValue(of(-42) as never);
      reporTrack.userReportDefnColumnLoad.and.returnValue(of(true) as never);

      service.primeSqlColumns('vwEncounter').subscribe((ok) => {
        expect(reporTrack.userReportDefnColumnLoad).toHaveBeenCalledWith(-42);
        expect(ok).toBeTrue();
        done();
      });
    });

    /** Verifies OID 0 means unresolved — no column load. */
    it('should not load columns when the view does not resolve', (done) => {
      reporTrack.userReportDefnSQLViewOIDGet.and.returnValue(of(0) as never);

      service.primeSqlColumns('vwNope').subscribe((ok) => {
        expect(ok).toBeFalse();
        expect(reporTrack.userReportDefnColumnLoad).not.toHaveBeenCalled();
        done();
      });
    });

    /** Verifies the empty-view short-circuit. */
    it('should short-circuit an empty view name', (done) => {
      service.primeSqlColumns('').subscribe((ok) => {
        expect(ok).toBeFalse();
        expect(reporTrack.userReportDefnSQLViewOIDGet).not.toHaveBeenCalled();
        done();
      });
    });

    /** Verifies the `catchError` arm covers a failure in either leg of the chain. */
    it('should return false when the OID lookup fails', (done) => {
      reporTrack.userReportDefnSQLViewOIDGet.and.returnValue(throwError(() => new Error('500')) as never);

      service.primeSqlColumns('vwEncounter').subscribe((ok) => {
        expect(ok).toBeFalse();
        done();
      });
    });
  });

  describe('getReportSqlType', () => {
    /**
     * Verifies the re-derivation. `ReportSQLType` is write-once on insert — `Set` overwrites the caller's
     * value with what is on disk — so it never round-trips and must be re-derived rather than read back.
     */
    it('should resolve the SQL type for a report name', (done) => {
      reporTrack.getRptType.and.returnValue(of('Encounter') as never);

      service.getReportSqlType('Census').subscribe((type) => {
        expect(reporTrack.getRptType).toHaveBeenCalledWith('Census');
        expect(type).toBe('Encounter');
        done();
      });
    });

    /** Verifies the `?? ''` coercion. */
    it('should coerce a null SQL type to an empty string', (done) => {
      reporTrack.getRptType.and.returnValue(of(null) as never);

      service.getReportSqlType('Census').subscribe((type) => {
        expect(type).toBe('');
        done();
      });
    });

    /** Verifies the empty-name short-circuit. */
    it('should short-circuit an empty report name', (done) => {
      service.getReportSqlType('').subscribe((type) => {
        expect(type).toBe('');
        expect(reporTrack.getRptType).not.toHaveBeenCalled();
        done();
      });
    });

    /** Verifies the `catchError` arm — the radios simply stay blank. */
    it('should return an empty type when the lookup fails', (done) => {
      reporTrack.getRptType.and.returnValue(throwError(() => new Error('500')) as never);

      service.getReportSqlType('Census').subscribe((type) => {
        expect(type).toBe('');
        done();
      });
    });
  });

  describe('auto-assigned code reservation', () => {
    /** Verifies a reservation is taken for the right dictionary, with the default FileMan number. */
    it('should reserve the next code with a default FileMan number of 0', (done) => {
      core.nextDictionaryCode.and.returnValue(of('A7') as never);

      service.reserveCode(Dictionary.UserReportDefinition529).subscribe((code) => {
        expect(core.nextDictionaryCode).toHaveBeenCalledWith(Dictionary.UserReportDefinition529, 0);
        expect(code).toBe('A7');
        done();
      });
    });

    /** Verifies the `?? ''` coercion on a reservation the server could not fill. */
    it('should coerce a null reserved code to an empty string', (done) => {
      core.nextDictionaryCode.and.returnValue(of(null) as never);

      service.reserveCode(Dictionary.UserReportDefinition529).subscribe((code) => {
        expect(code).toBe('');
        done();
      });
    });

    /** Verifies the commit after a successful save. */
    it('should commit a reserved code', (done) => {
      core.commitDictionaryCode.and.returnValue(of('A7') as never);

      service.commitCode(Dictionary.UserReportDefinition529, 'A7').subscribe((result) => {
        expect(core.commitDictionaryCode).toHaveBeenCalledWith(Dictionary.UserReportDefinition529, 'A7', 0);
        expect(result).toBe('A7');
        done();
      });
    });

    /** Verifies the `?? ''` coercion on the commit result. */
    it('should coerce a null commit result to an empty string', (done) => {
      core.commitDictionaryCode.and.returnValue(of(null) as never);

      service.commitCode(Dictionary.UserReportDefinition529, 'A7').subscribe((result) => {
        expect(result).toBe('');
        done();
      });
    });

    /**
     * Verifies the cancel path. Required on Cancel, pill close, route away AND on a hand-edit of the code
     * — otherwise the reservation leaks and the next record skips a number.
     */
    it('should cancel a reserved code', (done) => {
      core.cancelDictionaryCode.and.returnValue(of('') as never);

      service.cancelCode(Dictionary.UserReportDefinition529, 'A7').subscribe(() => {
        expect(core.cancelDictionaryCode).toHaveBeenCalledWith(Dictionary.UserReportDefinition529, 'A7', 0);
        done();
      });
    });

    /** Verifies there is nothing to cancel when no code was reserved. */
    it('should not call the server to cancel an empty code', (done) => {
      service.cancelCode(Dictionary.UserReportDefinition529, '').subscribe((result) => {
        expect(result).toBe('');
        expect(core.cancelDictionaryCode).not.toHaveBeenCalled();
        done();
      });
    });

    /** Verifies the `catchError` arm — a failed cancel on the way out must not throw at the user. */
    it('should swallow a failed cancel', (done) => {
      core.cancelDictionaryCode.and.returnValue(throwError(() => new Error('500')) as never);

      service.cancelCode(Dictionary.UserReportDefinition529, 'A7').subscribe((result) => {
        expect(result).toBe('');
        done();
      });
    });

    /** Verifies an explicit FileMan number is forwarded on all three legs. */
    it('should forward an explicit FileMan number', (done) => {
      core.nextDictionaryCode.and.returnValue(of('A7') as never);
      core.commitDictionaryCode.and.returnValue(of('A7') as never);
      core.cancelDictionaryCode.and.returnValue(of('') as never);

      service.reserveCode(Dictionary.UserReportDefinition529, 629).subscribe(() => {
        expect(core.nextDictionaryCode).toHaveBeenCalledWith(Dictionary.UserReportDefinition529, 629);
        service.commitCode(Dictionary.UserReportDefinition529, 'A7', 629).subscribe(() => {
          expect(core.commitDictionaryCode).toHaveBeenCalledWith(Dictionary.UserReportDefinition529, 'A7', 629);
          service.cancelCode(Dictionary.UserReportDefinition529, 'A7', 629).subscribe(() => {
            expect(core.cancelDictionaryCode).toHaveBeenCalledWith(Dictionary.UserReportDefinition529, 'A7', 629);
            done();
          });
        });
      });
    });
  });

  /**
   * The duplicate-CODE check (`Utilities.vb`:898-918) that `FormDataSave` (`MaintenanceBaseForm.vb`:233-251)
   * blocks on. Answers with the owning term's name, or `''` when the code is free.
   */
  describe('codeDuplicateOwner', () => {
    it('should return the owning term name for a taken code', (done) => {
      hcm.codeCheckDuplicate.and.returnValue(of('Another Definition') as never);

      service.codeDuplicateOwner(Dictionary.UserReportDefinition529, ' TAKEN ', 12).subscribe((owner) => {
        // Trimmed, own OID excluded, default FileMan number.
        expect(hcm.codeCheckDuplicate).toHaveBeenCalledWith(Dictionary.UserReportDefinition529, 'TAKEN', 12, 0);
        expect(owner).toBe('Another Definition');
        done();
      });
    });

    it('should coerce a null answer to an empty string', (done) => {
      hcm.codeCheckDuplicate.and.returnValue(of(null) as never);

      service.codeDuplicateOwner(Dictionary.UserReportDefinition529, 'FREE', 0).subscribe((owner) => {
        expect(owner).toBe('');
        done();
      });
    });

    /** A blank code is free by legacy's own guard (`Utilities.vb`:903) — no round-trip. */
    it('should not call the server for a blank code', (done) => {
      service.codeDuplicateOwner(Dictionary.UserReportDefinition529, '   ', 0).subscribe((owner) => {
        expect(owner).toBe('');
        expect(hcm.codeCheckDuplicate).not.toHaveBeenCalled();
        done();
      });
    });

    /** Deliberately NOT swallowed: a failed check must never read as "the code is free". */
    it('should surface a failure rather than answering empty', (done) => {
      hcm.codeCheckDuplicate.and.returnValue(throwError(() => new Error('500')) as never);

      service.codeDuplicateOwner(Dictionary.UserReportDefinition529, 'TAKEN', 0).subscribe({
        next: () => done.fail('the failure was swallowed'),
        error: () => done(),
      });
    });
  });

  /**
   * 17.13 Report & Document Definition.
   *
   * These specs exist because the screen shipped empty while the suite was green: the unwrap read
   * `Results.Tables[0].Rows`, a shape no `dictionarylookup` response has, and `DictLookupResults.Results`
   * is typed `any` so nothing failed to compile. Every mock below therefore uses the REAL response shape
   * from `Dictionaries.parseDictionary()` (`src/cm-core/classes/dictionaries.ts`:836-837) — `Results.Dict`,
   * or a bare array on `Results`. A mock that invents a shape proves nothing about the live call.
   */
  describe('loadReportDocumentListProgressive — row mapping (17.13)', () => {
    /** Answers each of the two lookups by its dictionary, so per-set type stamping is observable. */
    function stubLookups(reports: unknown[], documents: unknown[], bare = false): void {
      core.dictionaryLookup.and.callFake(((params: { DictNum?: Dictionary }) => {
        const set = params?.DictNum === Dictionary.ReporTrackReportsOnly ? reports : documents;
        return of(bare ? { Results: set } : { Results: { Dict: set } });
      }) as never);
    }

    /**
     * Hands the assertion the FINAL chunk's rows — the full union, i.e. what the single-emission feed used
     * to return. The partial/complete split itself is covered in the describe below.
     */
    function finalRows(assert: (rows: ReportDocumentRow[]) => void, done: DoneFn): void {
      let last: ReportDocumentRow[] = [];
      service.loadReportDocumentListProgressive().subscribe({
        next: (chunk) => (last = chunk.rows),
        complete: () => {
          assert(last);
          done();
        },
      });
    }

    beforeEach(() => {
      reporTrack.reporTrackRptDocLookupsPrime.and.returnValue(of(true) as never);
    });

    it('should read rows from Results.Dict and stamp the type of the set each arrived on', (done) => {
      stubLookups([{ OID: 1, Name: 'Census Report' }], [{ OID: 2, Name: 'Discharge Letter' }]);

      finalRows((rows) => {
        expect(rows).toEqual([
          { oid: 1, name: 'Census Report', reportType: 'ReporTrack Report', tracer: '', lastModified: '' },
          { oid: 2, name: 'Discharge Letter', reportType: 'ReporTrack Document', tracer: '', lastModified: '' },
        ]);
      }, done);
    });

    /** AB#1736926 — the lookup's own "Last Modified" column, matched header-name-first (space intact). */
    it('should read the "Last Modified" column onto lastModified', (done) => {
      stubLookups(
        [{ OID: 1, Name: 'Census Report', 'Last Modified': '9/22/2026 12:04 PM' }],
        [{ OID: 2, Name: 'Discharge Letter' }]
      );

      finalRows((rows) => {
        expect(rows.map((row) => row.lastModified)).toEqual(['9/22/2026 12:04 PM', '']);
      }, done);
    });

    /**
     * The column key is resolved once per result set from its first row, so a set whose rows carry the
     * column must map EVERY row, not just the first.
     */
    it('should read the "Last Modified" column for every row of the set, not just the first', (done) => {
      stubLookups(
        [
          { OID: 1, Name: 'A', 'Last Modified': '9/22/2026 12:04 PM' },
          { OID: 2, Name: 'B', 'Last Modified': '9/23/2026 1:05 PM' },
        ],
        []
      );

      finalRows((rows) => {
        expect(rows.map((row) => row.lastModified)).toEqual(['9/22/2026 12:04 PM', '9/23/2026 1:05 PM']);
      }, done);
    });

    it('should read rows when Results is itself the bare array', (done) => {
      stubLookups([{ Name: 'Census Report' }], [], true);

      finalRows((rows) => {
        expect(rows).toEqual([{ oid: 0, name: 'Census Report', reportType: 'ReporTrack Report', tracer: '', lastModified: '' }]);
      }, done);
    });

    /** A named DisplayFields set can come back as one unlabelled column (AB#1721699). */
    it('should fall back to Description then DisplayValue for the name', (done) => {
      stubLookups([{ Description: 'By Description' }], [{ DisplayValue: 'By DisplayValue' }]);

      finalRows((rows) => {
        expect(rows.map((row) => row.name)).toEqual(['By Description', 'By DisplayValue']);
      }, done);
    });

    it('should drop nameless rows rather than render blank hyperlinks', (done) => {
      stubLookups([{ OID: 1 }, { Name: '   ' }, { Name: 'Real' }], []);

      finalRows((rows) => {
        expect(rows).toEqual([{ oid: 0, name: 'Real', reportType: 'ReporTrack Report', tracer: '', lastModified: '' }]);
      }, done);
    });

    it('should prime the session lookup set before either dictionary is read', (done) => {
      stubLookups([], []);
      reporTrack.reporTrackRptDocLookupsPrime.and.callFake((() => {
        expect(core.dictionaryLookup).not.toHaveBeenCalled();
        return of(true);
      }) as never);

      finalRows(() => {
        expect(reporTrack.reporTrackRptDocLookupsPrime).toHaveBeenCalledTimes(1);
        expect(core.dictionaryLookup).toHaveBeenCalledTimes(2);
      }, done);
    });

    it('should request the whole set — MaxToReturn 9999, no PageSize (no page offset exists)', (done) => {
      stubLookups([], []);

      finalRows(() => {
        const params = core.dictionaryLookup.calls.first().args[0] as {
          MaxToReturn?: number;
          PageSize?: number;
          Input?: string;
        };
        expect(params.MaxToReturn).toBe(9999);
        expect(params.PageSize).toBeUndefined();
        expect(params.Input).toBe('');
      }, done);
    });

    /**
     * The prime endpoint is `[RequiredPermissions(RPTRK)]` and answers 401. That must surface as a
     * failure — never as an empty grid, which reads as "no reports exist".
     */
    it('should error, not answer empty, when the prime fails', (done) => {
      reporTrack.reporTrackRptDocLookupsPrime.and.returnValue(
        throwError(() => new Error('401')) as never
      );
      stubLookups([{ Name: 'Census Report' }], []);

      service.loadReportDocumentListProgressive().subscribe({
        next: () => done.fail('a failed prime was rendered as data'),
        error: () => {
          expect(core.dictionaryLookup).not.toHaveBeenCalled();
          done();
        },
      });
    });

    it('should map a prime failure to false rather than throwing', (done) => {
      reporTrack.reporTrackRptDocLookupsPrime.and.returnValue(
        throwError(() => new Error('401')) as never
      );

      service.primeReportDocumentLookups().subscribe((primed) => {
        expect(primed).toBeFalse();
        done();
      });
    });
  });

  describe('loadReportDocumentListProgressive (SUP: perceived load time)', () => {
    function stubLookups(reports: unknown[], documents: unknown[]): void {
      core.dictionaryLookup.and.callFake(((params: { DictNum?: Dictionary }) => {
        const set = params?.DictNum === Dictionary.ReporTrackReportsOnly ? reports : documents;
        return of({ Results: { Dict: set } });
      }) as never);
    }

    beforeEach(() => {
      reporTrack.reporTrackRptDocLookupsPrime.and.returnValue(of(true) as never);
    });

    const report = { oid: 1, name: 'Census Report', reportType: 'ReporTrack Report', tracer: '', lastModified: '' };
    const letter = { oid: 2, name: 'Discharge Letter', reportType: 'ReporTrack Document', tracer: '', lastModified: '' };

    /**
     * The first chunk is flagged `partial` so the consumer can paint it without treating the refresh as
     * finished — see `ReportDocumentListChunk` on why that is data and not the stream's `complete`.
     */
    it('emits the Report rows first as partial, then the merged set as complete', (done) => {
      stubLookups([{ OID: 1, Name: 'Census Report' }], [{ OID: 2, Name: 'Discharge Letter' }]);
      const emissions: unknown[] = [];

      service.loadReportDocumentListProgressive().subscribe({
        next: (chunk) => emissions.push(chunk),
        complete: () => {
          expect(emissions).toEqual([
            { rows: [report], partial: true },
            { rows: [report, letter], partial: false },
          ]);
          done();
        },
      });
    });

    /** The Report rows are already on screen by then, so they must not be torn back down. */
    it('falls back to an empty Document set, without erroring, when the Document lookup fails', (done) => {
      core.dictionaryLookup.and.callFake(((params: { DictNum?: Dictionary }) => {
        if (params?.DictNum === Dictionary.ReporTrackDocumentsOnly) {
          return throwError(() => new Error('boom'));
        }
        return of({ Results: { Dict: [{ OID: 1, Name: 'Census Report' }] } });
      }) as never);
      const emissions: unknown[] = [];

      service.loadReportDocumentListProgressive().subscribe({
        next: (chunk) => emissions.push(chunk),
        error: () => done.fail('a failed Document lookup must not error the already-painted Report rows'),
        complete: () => {
          expect(emissions[emissions.length - 1]).toEqual({ rows: [report], partial: false });
          done();
        },
      });
    });

    /** The Report lookup must not even be ISSUED alongside the Document one — see the method's comment. */
    it('does not request the Documents until the Reports have answered', (done) => {
      const dispatched: (Dictionary | undefined)[] = [];
      core.dictionaryLookup.and.callFake(((params: { DictNum?: Dictionary }) => {
        dispatched.push(params?.DictNum);
        if (params?.DictNum === Dictionary.ReporTrackReportsOnly) {
          // Asserted at the moment the Reports call is made: nothing else has gone out yet.
          expect(dispatched).toEqual([Dictionary.ReporTrackReportsOnly]);
        }
        return of({ Results: { Dict: [] } });
      }) as never);

      service.loadReportDocumentListProgressive().subscribe({
        complete: () => {
          expect(dispatched).toEqual([Dictionary.ReporTrackReportsOnly, Dictionary.ReporTrackDocumentsOnly]);
          done();
        },
      });
    });

    it('should error, not merge an empty set, when the prime fails', (done) => {
      reporTrack.reporTrackRptDocLookupsPrime.and.returnValue(
        throwError(() => new Error('401')) as never
      );

      service.loadReportDocumentListProgressive().subscribe({
        next: () => done.fail('a failed prime was rendered as data'),
        error: () => {
          expect(core.dictionaryLookup).not.toHaveBeenCalled();
          done();
        },
      });
    });
  });

  describe('exportReportDocument (17.13)', () => {
    it('should pass isDocument=false for a ReporTrack Report row', () => {
      reporTrack.reporTrackReportDocumentExport.and.returnValue(of({ FileStream: '', Name: '' }) as never);

      service.exportReportDocument({ oid: 1, name: 'Census Report', reportType: 'ReporTrack Report', tracer: '', lastModified: '' });

      expect(reporTrack.reporTrackReportDocumentExport).toHaveBeenCalledWith('Census Report', false);
    });

    it('should pass isDocument=true for a ReporTrack Document row', () => {
      reporTrack.reporTrackReportDocumentExport.and.returnValue(of({ FileStream: '', Name: '' }) as never);

      service.exportReportDocument({ oid: 2, name: 'Discharge Letter', reportType: 'ReporTrack Document', tracer: '', lastModified: '' });

      expect(reporTrack.reporTrackReportDocumentExport).toHaveBeenCalledWith('Discharge Letter', true);
    });
  });

  describe('inspectReportDocumentImport (17.13 Import — pre-flight)', () => {
    it('should POST the file as multipart/form-data to the Inspect endpoint', () => {
      const file = new File(['<x/>'], 'report.xml');

      service.inspectReportDocumentImport(file).subscribe();

      const req = httpMock.expectOne('/api/ReporTrack/ReporTrackReportDocumentImportInspect');
      expect(req.request.method).toBe('POST');
      expect(req.request.body instanceof FormData).toBeTrue();
      expect((req.request.body as FormData).get('file')).toBe(file);
      req.flush({ Status: 'Success' });
    });

    it('should propagate the underlying HTTP error', () => {
      const file = new File(['<x/>'], 'report.xml');
      let caught: unknown;

      service.inspectReportDocumentImport(file).subscribe({ error: (err) => (caught = err) });

      httpMock.expectOne('/api/ReporTrack/ReporTrackReportDocumentImportInspect').flush('bad request', {
        status: 400,
        statusText: 'Bad Request',
      });

      expect(caught).toBeTruthy();
    });
  });

  describe('importReportDocument (17.13 Import)', () => {
    it('should POST the file, name, and confirmOverride as multipart/form-data', () => {
      const file = new File(['<x/>'], 'report.xml');

      service.importReportDocument(file, 'MY_REPORT', true).subscribe();

      const req = httpMock.expectOne('/api/ReporTrack/ReporTrackReportDocumentImport');
      expect(req.request.method).toBe('POST');
      const body = req.request.body as FormData;
      expect(body.get('file')).toBe(file);
      expect(body.get('newName')).toBe('MY_REPORT');
      expect(body.get('confirmOverride')).toBe('true');
      req.flush({ Status: 'Success', Imported: true });
    });

    it('should send confirmOverride=false when not overriding', () => {
      const file = new File(['<x/>'], 'report.xml');

      service.importReportDocument(file, 'MY_REPORT', false).subscribe();

      const req = httpMock.expectOne('/api/ReporTrack/ReporTrackReportDocumentImport');
      expect((req.request.body as FormData).get('confirmOverride')).toBe('false');
      req.flush({ Status: 'Success', Imported: true });
    });
  });

  describe('duplicateReportDocument (17.13 Duplicate)', () => {
    const duplicateUrl = '/api/ReporTrack/ReporTrackReportDocumentDuplicate';

    it('should POST the source name, the new name and IsDocument=false for a report row', () => {
      const row: ReportDocumentRow = { oid: 7, name: 'MONTHLY_CENSUS', reportType: 'ReporTrack Report', tracer: '', lastModified: '' };

      service.duplicateReportDocument(row, '  MONTHLY_CENSUS_COPY  ').subscribe();

      const req = httpMock.expectOne(duplicateUrl);
      expect(req.request.method).toBe('POST');
      // The whole definition stays server-side (export-then-import), so the body is only these three fields.
      expect(req.request.body).toEqual({
        SourceName: 'MONTHLY_CENSUS',
        IsDocument: false,
        NewName: 'MONTHLY_CENSUS_COPY',
      });
      req.flush({ Status: 'Success', Duplicated: true });
    });

    it('should send IsDocument=true for a document row', () => {
      const row: ReportDocumentRow = { oid: 8, name: 'DISCHARGE_LTR', reportType: 'ReporTrack Document', tracer: '', lastModified: '' };

      service.duplicateReportDocument(row, 'DISCHARGE_LTR_COPY').subscribe();

      const req = httpMock.expectOne(duplicateUrl);
      expect(req.request.body.IsDocument).toBeTrue();
      req.flush({ Status: 'Success', Duplicated: true });
    });

    it('should send empty strings rather than undefined when row and name are missing', () => {
      service.duplicateReportDocument(null as unknown as ReportDocumentRow, null as unknown as string).subscribe();

      const req = httpMock.expectOne(duplicateUrl);
      expect(req.request.body).toEqual({ SourceName: '', IsDocument: false, NewName: '' });
      req.flush({ Status: 'Failed', Duplicated: false });
    });

    it('should pass the partial-success result through untouched', (done) => {
      const row: ReportDocumentRow = { oid: 7, name: 'MONTHLY_CENSUS', reportType: 'ReporTrack Report', tracer: '', lastModified: '' };

      service.duplicateReportDocument(row, 'MONTHLY_CENSUS_COPY').subscribe((result) => {
        expect(result.Status).toBe(ReportDocumentImportStatus.UnresolvedElements);
        expect(result.UnresolvedElements).toEqual(['Field A']);
        done();
      });

      httpMock.expectOne(duplicateUrl).flush({
        Status: 'UnresolvedElements',
        Duplicated: false,
        UnresolvedElements: ['Field A'],
        Message: 'This report has unresolved elements that cannot be displayed in ReporTrack.',
      });
    });

    it('should propagate the underlying HTTP error', () => {
      const row: ReportDocumentRow = { oid: 7, name: 'MONTHLY_CENSUS', reportType: 'ReporTrack Report', tracer: '', lastModified: '' };
      let caught: unknown;

      service.duplicateReportDocument(row, 'MONTHLY_CENSUS_COPY').subscribe({ error: (err) => (caught = err) });

      httpMock.expectOne(duplicateUrl).flush('A valid report/document name is required.', {
        status: 400,
        statusText: 'Bad Request',
      });

      expect(caught).toBeTruthy();
    });
  });

  describe('reportDocumentNameIsUnique (17.13 Import/Duplicate — live/pre-flight name check)', () => {
    it('should short-circuit a blank name to false without calling the server', (done) => {
      service.reportDocumentNameIsUnique('   ', false).subscribe((isUnique) => {
        expect(isUnique).toBeFalse();
        expect(scheduleReporting.reporTrackReportIsNameUnique).not.toHaveBeenCalled();
        done();
      });
    });

    /**
     * `NewOrSaveAs` is the legacy dialog TITLE (`ReportName.vb` `Me.Text = "New Report"`, :653), not a
     * free-text/logging value — a blank `NewOrSaveAs` here is not what any legacy uniqueness check ever
     * actually sends, and passing it broke the live check (AB#1755478 follow-up: always reported "taken").
     */
    it('should check a trimmed, non-blank name as a brand-new name (OID 0), tagged "New Report"', (done) => {
      scheduleReporting.reporTrackReportIsNameUnique.and.returnValue(of(true) as never);

      service.reportDocumentNameIsUnique('  MY_REPORT  ', false).subscribe((isUnique) => {
        expect(isUnique).toBeTrue();
        expect(scheduleReporting.reporTrackReportIsNameUnique).toHaveBeenCalledWith('MY_REPORT', 0, 'New Report', '');
        done();
      });
    });

    it('should tag a document check "New Document"', (done) => {
      scheduleReporting.reporTrackReportIsNameUnique.and.returnValue(of(true) as never);

      service.reportDocumentNameIsUnique('MY_DOC', true).subscribe(() => {
        expect(scheduleReporting.reporTrackReportIsNameUnique).toHaveBeenCalledWith('MY_DOC', 0, 'New Document', '');
        done();
      });
    });
  });
});
