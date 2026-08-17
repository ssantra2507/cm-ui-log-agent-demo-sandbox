/// <reference types="jasmine" />
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CoreService } from 'projects/cm-midas-api/api/core.service';
import { DocumentViewerService } from 'projects/cm-midas-api/api/documentViewer.service';
import { ReporTrackGroupItemList } from 'projects/cm-midas-api/model/reporTrackGroupItemList';
import { ReportingService } from './reporting.service';

describe('ReportingService (17.15 Report Group definition)', () => {
  let service: ReportingService;
  let documentViewer: jasmine.SpyObj<DocumentViewerService>;
  let core: jasmine.SpyObj<CoreService>;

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
    core = jasmine.createSpyObj('CoreService', ['dictionaryLookup']);

    TestBed.configureTestingModule({
      providers: [
        ReportingService,
        { provide: DocumentViewerService, useValue: documentViewer },
        { provide: CoreService, useValue: core },
      ],
    });
    service = TestBed.inject(ReportingService);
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
});
