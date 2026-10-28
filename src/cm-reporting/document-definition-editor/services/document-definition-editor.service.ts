import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ReporTrackDocument } from 'projects/cm-midas-api/model/reporTrackDocument';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import {
  DocumentBodyResult,
  DocumentDefinitionLoadResult,
  DocumentSaveRequest,
  DocumentSaveResult,
  DocumentWordFieldsResult,
  ReportDefinitionNameCaption,
  ReportingService,
} from 'src/cm-services/reporting/reporting.service';
import { dropEmptyGroups } from '../../report-definition-editor/services/criteria-tree';
import { SurfacedReportFields } from '../../report-definition-editor/services/report-definition-editor.service';

/** The wrapper members that ride beside `Report` on `ReporTrack_Document` (`ServerClasses.vb:5428-5435`). */
export type DocumentExtras = Omit<ReporTrackDocument, 'Report'>;

/** Document editor data facade — HTTP stays in `ReportingService`, payload rules live here (RDE pattern). */
@Injectable({ providedIn: 'root' })
export class DocumentDefinitionEditorService {
  private reportingService = inject(ReportingService);

  /** AB#1784864: Load WITH lock acquisition (inquiryMode defaults to false). */
  load(name: string): Observable<DocumentDefinitionLoadResult> {
    return this.reportingService.getDocumentDefinition(name);
  }

  body(name: string, style: number): Observable<DocumentBodyResult> {
    return this.reportingService.getDocumentBody(name, style);
  }

  /** D2b — an encrypted body opened with its password to open. */
  openBody(name: string, style: number, password: string): Observable<DocumentBodyResult> {
    return this.reportingService.openEncryptedDocumentBody(name, style, password);
  }

  wordFields(name: string): Observable<DocumentWordFieldsResult> {
    return this.reportingService.getDocumentWordFields(name);
  }

  save(request: DocumentSaveRequest): Observable<DocumentSaveResult> {
    return this.reportingService.saveDocumentDefinition(request);
  }

  isNameUnique(name: string, oid: number, caption: ReportDefinitionNameCaption): Observable<boolean> {
    return this.reportingService.reportDefinitionNameIsUnique(name, oid, caption);
  }

  /** The loaded report whole, with only the surfaced fields overwritten (spec §10 round-trip rule). */
  static buildReportPayload(loaded: ReporTrackReport, surfaced: SurfacedReportFields): ReporTrackReport {
    return {
      ...loaded,
      Name: surfaced.Name,
      FriendlyName: surfaced.FriendlyName ?? '',
      Tracer: surfaced.Tracer ?? '',
      Comments: surfaced.Comments ?? '',
      Parameters: loaded.Parameters ? dropEmptyGroups(loaded.Parameters) : loaded.Parameters,
      Message: null,
      LockMessage: null,
      // U-5: no lock is held between requests; D3 takes and releases its own (mmLock.MAC:106-130).
      LockID: 0,
    };
  }

  /** Save As (`ReporTrack.vb:6186-6239`): new name, OID 0, Title / Tracer / Comments cleared to "". */
  static buildSaveAsReport(payload: ReporTrackReport, newName: string): ReporTrackReport {
    return { ...payload, Name: newName, OID: 0, FriendlyName: '', Tracer: '', Comments: '' };
  }

  /** The wrapper D3 posts: the report plus every extra echoed unchanged. */
  static buildDocument(report: ReporTrackReport, extras: DocumentExtras): ReporTrackDocument {
    return {
      Report: report,
      Functions: [...(extras?.Functions ?? [])],
      ChosenLabel: extras?.ChosenLabel ?? null,
      EnvelopeSize: extras?.EnvelopeSize ?? '',
      EnvelopeHeight: extras?.EnvelopeHeight ?? 0,
      EnvelopeWidth: extras?.EnvelopeWidth ?? 0,
    };
  }
}
