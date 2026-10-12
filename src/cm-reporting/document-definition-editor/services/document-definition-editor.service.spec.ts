/// <reference types="jasmine" />
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ParameterType } from '../../report-definition-editor/services/record-selection-data';
import { DocumentDefinitionEditorService, DocumentExtras } from './document-definition-editor.service';

describe('DocumentDefinitionEditorService', () => {
  let service: DocumentDefinitionEditorService;
  let reporting: jasmine.SpyObj<ReportingService>;

  beforeEach(() => {
    reporting = jasmine.createSpyObj('ReportingService', [
      'getDocumentDefinition',
      'getDocumentBody',
      'getDocumentWordFields',
      'saveDocumentDefinition',
      'reportDefinitionNameIsUnique',
    ]);
    TestBed.configureTestingModule({ providers: [{ provide: ReportingService, useValue: reporting }] });
    service = TestBed.inject(DocumentDefinitionEditorService);
  });

  describe('delegation to ReportingService', () => {
    it('load forwards the name', () => {
      const result = of({} as any);
      reporting.getDocumentDefinition.and.returnValue(result);
      expect(service.load('DOC')).toBe(result);
      expect(reporting.getDocumentDefinition).toHaveBeenCalledWith('DOC');
    });

    it('body forwards name and style', () => {
      const result = of({} as any);
      reporting.getDocumentBody.and.returnValue(result);
      expect(service.body('DOC', 2)).toBe(result);
      expect(reporting.getDocumentBody).toHaveBeenCalledWith('DOC', 2);
    });

    it('wordFields forwards the name', () => {
      const result = of({} as any);
      reporting.getDocumentWordFields.and.returnValue(result);
      expect(service.wordFields('DOC')).toBe(result);
      expect(reporting.getDocumentWordFields).toHaveBeenCalledWith('DOC');
    });

    it('save forwards the request', () => {
      const request = { Name: 'DOC' } as any;
      const result = of({} as any);
      reporting.saveDocumentDefinition.and.returnValue(result);
      expect(service.save(request)).toBe(result);
      expect(reporting.saveDocumentDefinition).toHaveBeenCalledWith(request);
    });

    it('isNameUnique forwards name, oid and caption', () => {
      const caption = {} as any;
      const result = of(true);
      reporting.reportDefinitionNameIsUnique.and.returnValue(result);
      expect(service.isNameUnique('DOC', 5, caption)).toBe(result);
      expect(reporting.reportDefinitionNameIsUnique).toHaveBeenCalledWith('DOC', 5, caption);
    });
  });

  describe('buildReportPayload', () => {
    const group = { OID: 1, ParameterType: ParameterType.ParameterGroup } as ReporTrackReportParameter;
    const member = { OID: 2, ContainerParameterOID: 1 } as ReporTrackReportParameter;
    const emptyGroup = { OID: 3, ParameterType: ParameterType.ParameterGroup } as ReporTrackReportParameter;

    const loaded = (overrides: Partial<ReporTrackReport> = {}): ReporTrackReport =>
      ({
        OID: 9,
        Name: 'OLD',
        FriendlyName: 'old title',
        Tracer: 'old tracer',
        Comments: 'old comments',
        Message: 'msg',
        LockMessage: 'lock',
        LockID: 77,
        Parameters: [group, member, emptyGroup],
        ...overrides,
      }) as ReporTrackReport;

    it('overwrites only the surfaced fields and keeps the rest of the loaded report', () => {
      const result = DocumentDefinitionEditorService.buildReportPayload(loaded(), {
        Name: 'NEW',
        FriendlyName: 'T',
        Tracer: 'TR',
        Comments: 'C',
      });
      expect(result.OID).toBe(9);
      expect(result.Name).toBe('NEW');
      expect(result.FriendlyName).toBe('T');
      expect(result.Tracer).toBe('TR');
      expect(result.Comments).toBe('C');
    });

    it('coerces nullish surfaced fields to empty strings', () => {
      const result = DocumentDefinitionEditorService.buildReportPayload(loaded(), {
        Name: 'NEW',
        FriendlyName: null,
        Tracer: undefined,
        Comments: null,
      } as any);
      expect(result.FriendlyName).toBe('');
      expect(result.Tracer).toBe('');
      expect(result.Comments).toBe('');
    });

    it('clears Message and LockMessage and zeroes LockID', () => {
      const result = DocumentDefinitionEditorService.buildReportPayload(loaded(), {
        Name: 'N',
        FriendlyName: '',
        Tracer: '',
        Comments: '',
      });
      expect(result.Message).toBeNull();
      expect(result.LockMessage).toBeNull();
      expect(result.LockID).toBe(0);
    });

    it('drops empty groups from Parameters', () => {
      const result = DocumentDefinitionEditorService.buildReportPayload(loaded(), {
        Name: 'N',
        FriendlyName: '',
        Tracer: '',
        Comments: '',
      });
      expect(result.Parameters).toEqual([group, member]);
    });

    it('leaves Parameters as-is when the loaded report has none', () => {
      const result = DocumentDefinitionEditorService.buildReportPayload(loaded({ Parameters: undefined }), {
        Name: 'N',
        FriendlyName: '',
        Tracer: '',
        Comments: '',
      });
      expect(result.Parameters).toBeUndefined();
    });

    it('does not mutate the loaded report', () => {
      const source = loaded();
      DocumentDefinitionEditorService.buildReportPayload(source, { Name: 'N', FriendlyName: '', Tracer: '', Comments: '' });
      expect(source.Name).toBe('OLD');
      expect(source.LockID).toBe(77);
    });
  });

  describe('buildSaveAsReport', () => {
    it('sets the new name, zeroes OID and clears Title / Tracer / Comments', () => {
      const payload = { OID: 9, Name: 'A', FriendlyName: 'f', Tracer: 't', Comments: 'c', LockID: 0 } as ReporTrackReport;
      const result = DocumentDefinitionEditorService.buildSaveAsReport(payload, 'COPY');
      expect(result).toEqual({ ...payload, Name: 'COPY', OID: 0, FriendlyName: '', Tracer: '', Comments: '' });
      expect(payload.OID).toBe(9);
    });
  });

  describe('buildDocument', () => {
    const report = { OID: 1, Name: 'R' } as ReporTrackReport;

    it('wraps the report and echoes the extras', () => {
      const extras = {
        Functions: ['f1', 'f2'],
        ChosenLabel: 'L',
        EnvelopeSize: 'Size10',
        EnvelopeHeight: 4,
        EnvelopeWidth: 9,
      } as unknown as DocumentExtras;
      const result = DocumentDefinitionEditorService.buildDocument(report, extras);
      expect(result.Report).toBe(report);
      expect(result.Functions).toEqual(['f1', 'f2'] as any);
      expect(result.Functions).not.toBe(extras.Functions);
      expect(result.ChosenLabel).toBe('L' as any);
      expect(result.EnvelopeSize).toBe('Size10');
      expect(result.EnvelopeHeight).toBe(4);
      expect(result.EnvelopeWidth).toBe(9);
    });

    it('applies defaults when extras are missing', () => {
      const result = DocumentDefinitionEditorService.buildDocument(report, undefined as any);
      expect(result.Functions).toEqual([]);
      expect(result.ChosenLabel).toBeNull();
      expect(result.EnvelopeSize).toBe('');
      expect(result.EnvelopeHeight).toBe(0);
      expect(result.EnvelopeWidth).toBe(0);
    });

    it('applies defaults when extra members are nullish', () => {
      const result = DocumentDefinitionEditorService.buildDocument(report, {} as DocumentExtras);
      expect(result.Functions).toEqual([]);
      expect(result.ChosenLabel).toBeNull();
      expect(result.EnvelopeSize).toBe('');
      expect(result.EnvelopeHeight).toBe(0);
      expect(result.EnvelopeWidth).toBe(0);
    });
  });
});
