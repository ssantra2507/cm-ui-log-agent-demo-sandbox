import { TestBed } from '@angular/core/testing';
import { UntypedFormBuilder } from '@angular/forms';
import {
  CoreService as ApiCoreService,
  DocumentListService,
  MidasFunctions,
} from 'projects/cm-midas-api';
import { of } from 'rxjs';
import { DocumentService } from './document.service';

describe('DocumentService', () => {
  let service: DocumentService;
  let apiCoreMock: jasmine.SpyObj<ApiCoreService>;
  let documentListMock: jasmine.SpyObj<DocumentListService>;
  let fb: UntypedFormBuilder;

  beforeEach(() => {
    apiCoreMock = jasmine.createSpyObj('ApiCoreService', [
      'documentCMDocListGetCount',
      'getDocumentList',
    ]);

    documentListMock = jasmine.createSpyObj('DocumentListService', [
      'allCMDocsLUSet',
      'reporTrackFunctionCodeGet',
      'reporTrackLetterModuleLUBuild',
      'documentGroupLUSet',
      'documentListFromGroupCount',
      'documentSeekerListFromGroup',
      'documentCMDocListUIUX',
    ]);

    TestBed.configureTestingModule({
      providers: [
        DocumentService,
        { provide: ApiCoreService, useValue: apiCoreMock },
        { provide: DocumentListService, useValue: documentListMock },
      ],
    });

    service = TestBed.inject(DocumentService);
    fb = new UntypedFormBuilder();
  });

  // ─── INITIAL STATE ──────────────────────────────────────────────────────────

  describe('INITIAL STATE', () => {
    it('should be created', () => {
      expect(service).toBeTruthy();
    });
  });

  // ─── uiAllCMDocsLUSet ───────────────────────────────────────────────────────

  describe('uiAllCMDocsLUSet', () => {
    it('should delegate to documentListService.allCMDocsLUSet with WordDocsOnly=true', () => {
      documentListMock.allCMDocsLUSet.and.returnValue(of(true) as any);
      service.uiAllCMDocsLUSet(true, false).subscribe((result) => {
        expect(result).toBeTrue();
      });
      expect(documentListMock.allCMDocsLUSet).toHaveBeenCalledWith(true, false);
    });

    it('should delegate to documentListService.allCMDocsLUSet with WordDocsOnly=false', () => {
      documentListMock.allCMDocsLUSet.and.returnValue(of(false) as any);
      service.uiAllCMDocsLUSet(false, false).subscribe();
      expect(documentListMock.allCMDocsLUSet).toHaveBeenCalledWith(false, false);
    });
  });

  // ─── getFunctionCode ─────────────────────────────────────────────────────────

  describe('getFunctionCode', () => {
    it('should call reporTrackFunctionCodeGet with JSON.stringify of the input', () => {
      const input = 'URE';
      documentListMock.reporTrackFunctionCodeGet.and.returnValue(of('URE') as any);
      service.getFunctionCode(input).subscribe((result) => {
        expect(result).toBe('URE');
      });
      expect(documentListMock.reporTrackFunctionCodeGet).toHaveBeenCalledWith(JSON.stringify(input));
    });
  });

  // ─── uIReporTrackLetterModuleLUBuild ─────────────────────────────────────────

  describe('uIReporTrackLetterModuleLUBuild', () => {
    it('should delegate to documentListService.reporTrackLetterModuleLUBuild', () => {
      documentListMock.reporTrackLetterModuleLUBuild.and.returnValue(of(true) as any);
      service.uIReporTrackLetterModuleLUBuild(false).subscribe((result) => {
        expect(result).toBeTrue();
      });
      expect(documentListMock.reporTrackLetterModuleLUBuild).toHaveBeenCalledWith(false);
    });
  });

  // ─── uIDocumentGroupLUSet ────────────────────────────────────────────────────

  describe('uIDocumentGroupLUSet', () => {
    it('should delegate to documentListService.documentGroupLUSet', () => {
      documentListMock.documentGroupLUSet.and.returnValue(of(true) as any);
      service.uIDocumentGroupLUSet(false).subscribe((result) => {
        expect(result).toBeTrue();
      });
      expect(documentListMock.documentGroupLUSet).toHaveBeenCalledWith(false);
    });
  });

  // ─── documentCount ───────────────────────────────────────────────────────────

  describe('documentCount', () => {
    it('should call documentCMDocListGetCount for a non-EE/REG function code', () => {
      const item = { FunctionCode: 'URE', EncounterOID: 1, PatientOID: 2 } as any;
      apiCoreMock.documentCMDocListGetCount.and.returnValue(of(3) as any);
      service.documentCount(item).subscribe((count) => {
        expect(count).toBe(3);
      });
      expect(apiCoreMock.documentCMDocListGetCount).toHaveBeenCalledWith(item);
    });

    it('should return of(0) when FunctionCode=EE and EncounterOID=0', () => {
      const item = { FunctionCode: 'EE', EncounterOID: 0, PatientOID: 5 } as any;
      service.documentCount(item).subscribe((count) => {
        expect(count).toBe(0);
      });
      expect(apiCoreMock.documentCMDocListGetCount).not.toHaveBeenCalled();
    });

    it('should return of(0) when FunctionCode=EE and PatientOID=0', () => {
      const item = { FunctionCode: 'EE', EncounterOID: 1, PatientOID: 0 } as any;
      service.documentCount(item).subscribe((count) => {
        expect(count).toBe(0);
      });
      expect(apiCoreMock.documentCMDocListGetCount).not.toHaveBeenCalled();
    });

    it('should call API when FunctionCode=EE and both OIDs are non-zero', () => {
      const item = { FunctionCode: 'EE', EncounterOID: 1, PatientOID: 2 } as any;
      apiCoreMock.documentCMDocListGetCount.and.returnValue(of(7) as any);
      service.documentCount(item).subscribe((count) => {
        expect(count).toBe(7);
      });
      expect(apiCoreMock.documentCMDocListGetCount).toHaveBeenCalledWith(item);
    });

    it('should return of(0) when FunctionCode=REG and PatientOID=0', () => {
      const item = { FunctionCode: 'REG', EncounterOID: 1, PatientOID: 0 } as any;
      service.documentCount(item).subscribe((count) => {
        expect(count).toBe(0);
      });
      expect(apiCoreMock.documentCMDocListGetCount).not.toHaveBeenCalled();
    });

    it('should call API when FunctionCode=REG and PatientOID is non-zero', () => {
      const item = { FunctionCode: 'REG', EncounterOID: 0, PatientOID: 5 } as any;
      apiCoreMock.documentCMDocListGetCount.and.returnValue(of(2) as any);
      service.documentCount(item).subscribe();
      expect(apiCoreMock.documentCMDocListGetCount).toHaveBeenCalledWith(item);
    });

    it('should skip shouldReturnZero check and call API when moduleFunctionCode=CMDL', () => {
      // EE with zero OIDs would normally return 0, but CMDL bypasses the guard
      const item = { FunctionCode: 'EE', EncounterOID: 0, PatientOID: 0 } as any;
      apiCoreMock.documentCMDocListGetCount.and.returnValue(of(4) as any);
      service.documentCount(item, 'CMDL' as MidasFunctions).subscribe((count) => {
        expect(count).toBe(4);
      });
      expect(apiCoreMock.documentCMDocListGetCount).toHaveBeenCalledWith(item);
    });

    it('should use default EncounterOID=0 when Item has no EncounterOID (EE → returns 0)', () => {
      const item = { FunctionCode: 'EE', PatientOID: 3 } as any;
      // EncounterOID defaults to 0 → shouldReturnZero = true
      service.documentCount(item).subscribe((count) => {
        expect(count).toBe(0);
      });
      expect(apiCoreMock.documentCMDocListGetCount).not.toHaveBeenCalled();
    });

    it('should use default PatientOID=0 when Item has no PatientOID (REG → returns 0)', () => {
      const item = { FunctionCode: 'REG', EncounterOID: 1 } as any;
      service.documentCount(item).subscribe((count) => {
        expect(count).toBe(0);
      });
      expect(apiCoreMock.documentCMDocListGetCount).not.toHaveBeenCalled();
    });

    it('should handle null Item by destructuring from {} and calling API (FunctionCode=undefined)', () => {
      // null ?? {} → FunctionCode undefined → shouldReturnZero = false → delegates to API
      apiCoreMock.documentCMDocListGetCount.and.returnValue(of(1) as any);
      service.documentCount(null).subscribe();
      expect(apiCoreMock.documentCMDocListGetCount).toHaveBeenCalledWith(null);
    });
  });

  // ─── documentgroupCount ──────────────────────────────────────────────────────

  describe('documentgroupCount', () => {
    it('should delegate to documentListService.documentListFromGroupCount', () => {
      const item = { FunctionCode: 'URE' } as any;
      documentListMock.documentListFromGroupCount.and.returnValue(of(5) as any);
      service.documentgroupCount(item).subscribe((count) => {
        expect(count).toBe(5);
      });
      expect(documentListMock.documentListFromGroupCount).toHaveBeenCalledWith(item);
    });
  });

  // ─── documentGenerateList ────────────────────────────────────────────────────

  describe('documentGenerateList', () => {
    it('should delegate to apiCoreService.getDocumentList and pass through the response', () => {
      const item = { FunctionCode: 'URE' } as any;
      const mockResponse = { Documents: [{ Name: 'doc1' }] } as any;
      apiCoreMock.getDocumentList.and.returnValue(of(mockResponse) as any);
      service.documentGenerateList(item).subscribe((result) => {
        expect(result).toBe(mockResponse);
      });
      expect(apiCoreMock.getDocumentList).toHaveBeenCalledWith(item);
    });
  });

  // ─── documentGenerateGroupList ───────────────────────────────────────────────

  describe('documentGenerateGroupList', () => {
    it('should delegate to documentListService.documentSeekerListFromGroup', () => {
      const item = { FunctionCode: 'URE' } as any;
      const mockResponse = { Documents: [] } as any;
      documentListMock.documentSeekerListFromGroup.and.returnValue(of(mockResponse) as any);
      service.documentGenerateGroupList(item).subscribe((result) => {
        expect(result).toBe(mockResponse);
      });
      expect(documentListMock.documentSeekerListFromGroup).toHaveBeenCalledWith(item);
    });
  });

  // ─── documentCMDocListUIUX ───────────────────────────────────────────────────

  describe('documentCMDocListUIUX', () => {
    it('should delegate to documentListService.documentCMDocListUIUX', () => {
      const item = { FunctionCode: 'URE' } as any;
      const mockResponse = { Items: [] } as any;
      documentListMock.documentCMDocListUIUX.and.returnValue(of(mockResponse) as any);
      service.documentCMDocListUIUX(item).subscribe((result) => {
        expect(result).toBe(mockResponse);
      });
      expect(documentListMock.documentCMDocListUIUX).toHaveBeenCalledWith(item);
    });
  });

  // ─── refreshDocumentCount ────────────────────────────────────────────────────

  describe('refreshDocumentCount', () => {
    let cdRefMock: jasmine.SpyObj<any>;

    beforeEach(() => {
      cdRefMock = jasmine.createSpyObj('ChangeDetectorRef', ['markForCheck', 'detectChanges']);
    });

    it('should return formArray.length and call cdRef methods when formArray is provided', () => {
      const formArray = fb.array([fb.control('a'), fb.control('b'), fb.control('c')]);
      const result = service.refreshDocumentCount(formArray, cdRefMock);
      expect(result).toBe(3);
      expect(cdRefMock.markForCheck).toHaveBeenCalled();
      expect(cdRefMock.detectChanges).toHaveBeenCalled();
    });

    it('should return 0 and NOT call cdRef when formArray is null', () => {
      const result = service.refreshDocumentCount(null, cdRefMock);
      expect(result).toBe(0);
      expect(cdRefMock.markForCheck).not.toHaveBeenCalled();
      expect(cdRefMock.detectChanges).not.toHaveBeenCalled();
    });

    it('should return 0 for empty formArray', () => {
      const formArray = fb.array([]);
      const result = service.refreshDocumentCount(formArray, cdRefMock);
      expect(result).toBe(0);
      expect(cdRefMock.markForCheck).toHaveBeenCalled();
    });

    it('should call countOfList with valueData when both are provided', () => {
      const formArray = fb.array([fb.control('x')]);
      const valueData = { FunctionCode: 'URE' } as any;
      const countOfList = jasmine.createSpy('countOfList');
      service.refreshDocumentCount(formArray, cdRefMock, valueData, countOfList);
      expect(countOfList).toHaveBeenCalledWith(valueData);
    });

    it('should NOT call countOfList when valueData is undefined', () => {
      const formArray = fb.array([fb.control('x')]);
      const countOfList = jasmine.createSpy('countOfList');
      service.refreshDocumentCount(formArray, cdRefMock, undefined, countOfList);
      expect(countOfList).not.toHaveBeenCalled();
    });

    it('should NOT call countOfList when countOfList callback is undefined', () => {
      const formArray = fb.array([fb.control('x')]);
      const valueData = { FunctionCode: 'URE' } as any;
      expect(() =>
        service.refreshDocumentCount(formArray, cdRefMock, valueData, undefined)
      ).not.toThrow();
    });

    it('should return 0 when formArray is null and no optional params are provided', () => {
      const result = service.refreshDocumentCount(null, cdRefMock);
      expect(result).toBe(0);
    });
  });
});
