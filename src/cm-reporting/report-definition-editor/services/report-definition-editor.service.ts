import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import {
  ReportDefinitionNameCaption,
  ReportDefinitionRenameResult,
  ReportDefinitionSaveResult,
  ReportingService,
} from 'src/cm-services/reporting/reporting.service';
import { dropEmptyGroups } from './criteria-tree';

/** The four definition fields the editor surfaces in this slice; everything else is load-and-echo. */
export interface SurfacedReportFields {
  Name: string;
  FriendlyName: string;
  Tracer: string;
  Comments: string;
}

/**
 * The Report Definition editor's data facade (§5 `services/report-definition-editor.service.ts`).
 *
 * HTTP stays in the shared `ReportingService` (§5.1 item 5 — extend it, don't add a parallel client); this class
 * owns only the editor's payload rules, which are the part legacy's CLIENT used to own and so cannot be left to
 * the component to get right by accident.
 */
@Injectable({ providedIn: 'root' })
export class ReportDefinitionEditorService {
  private reportingService = inject(ReportingService);

  /** Loads for editing (takes the lock) or, with `inquiryMode`, for read-only viewing (takes none). */
  load(name: string, inquiryMode = false): Observable<ReporTrackReport> {
    return this.reportingService.getReportDefinition(name, inquiryMode);
  }

  save(report: ReporTrackReport, confirmedWarnings: boolean): Observable<ReportDefinitionSaveResult> {
    return this.reportingService.saveReportDefinition(report, confirmedWarnings);
  }

  rename(
    oid: number,
    oldName: string,
    newName: string,
    confirmedViewDrop: boolean,
    validateOnly: boolean
  ): Observable<ReportDefinitionRenameResult> {
    return this.reportingService.renameReportDefinition(oid, oldName, newName, confirmedViewDrop, validateOnly);
  }

  isNameUnique(name: string, reportOid: number, caption: ReportDefinitionNameCaption): Observable<boolean> {
    return this.reportingService.reportDefinitionNameIsUnique(name, reportOid, caption);
  }

  isTitleUnique(title: string, reportOid: number): Observable<boolean> {
    return this.reportingService.reportDefinitionTitleIsUnique(title, reportOid);
  }

  isTracerUnique(tracer: string, reportOid: number): Observable<boolean> {
    return this.reportingService.reportDefinitionTracerIsUnique(tracer, reportOid);
  }

  /**
   * The save payload — **the loaded object, whole, with only the surfaced fields overwritten** (§4.2 echo rule).
   * A spread of the loaded definition is what keeps `CustomFormats`, `FontStyle`/`FontColor`, `IsProtected`,
   * `HTMLTabular*`, `RightClickCode` and every other unsurfaced member intact: a field the editor neither shows
   * nor posts would otherwise be written as its type default — a SUCCESSFUL save legacy can no longer read.
   *
   * `LockID` rides along on purpose: `Set^mmReporTrack` releases the lock it names (`Unlock^mmLock(objRep.LockID)`),
   * so dropping it would orphan the record lock taken on open.
   *
   * @param loaded the definition as last loaded from (or saved to) the server
   * @param surfaced the editor's current values for the fields it surfaces; `Comments` already stripped of the
   * secure-comment `$C(4)` mask by the caller (`prepCommentForSave`)
   */
  static buildSavePayload(loaded: ReporTrackReport, surfaced: SurfacedReportFields): ReporTrackReport {
    return {
      ...loaded,
      Name: surfaced.Name,
      FriendlyName: surfaced.FriendlyName ?? '',
      Tracer: surfaced.Tracer ?? '',
      Comments: surfaced.Comments ?? '',
      // Empty criterion groups are never saved (legacy `SaveTree`, `ParameterGrouping.vb:487-505`).
      Parameters: loaded.Parameters ? dropEmptyGroups(loaded.Parameters) : loaded.Parameters,
      // Load-only fields legacy never sends (`ServerCall.ConvertReport`); the server clears them too.
      Message: null,
      LockMessage: null,
    };
  }

  /**
   * Save As (§4.5 / legacy `btnSaveAs_Click`, `SQLReporting/ReporTrack.vb:6178-6243`): the IN-MEMORY definition,
   * dirty state included, under the new name with `OID = 0` and Title / Tracer / Comments cleared to `""` (legacy
   * `String.Empty`, not null). `OID = 0` on the POSTED payload is the only thing that leaves the original record
   * untouched. `LockID` is deliberately kept: legacy's payload carries the original's lock id too, so the save
   * releases the original's lock exactly as legacy's does. `AssociatedViewName` is cleared (AB#1798452): the copy
   * has no auto view yet, so Export > Auto view builds its own instead of asking to update the original's.
   */
  static buildSaveAsPayload(payload: ReporTrackReport, newName: string): ReporTrackReport {
    return {
      ...payload,
      Name: newName,
      OID: 0,
      AssociatedViewName: '',
      FriendlyName: '',
      Tracer: '',
      Comments: '',
    };
  }

  /**
   * The "not carried over" warning, ported LITERALLY from `btnSaveAs_Click` (`ReporTrack.vb:6192-6231`),
   * including two legacy quirks kept for parity rather than silently corrected:
   *  - Tracer alone reads "Tracer were defined…" (the counter is only bumped in the non-first branch);
   *  - Tracer + Comments with no Title names only "Comments" (the Comments branch overwrites the text).
   * Returns `''` when none of the three is populated — legacy shows no warning then.
   */
  static saveAsCarryOverMessage(
    oldName: string,
    newName: string,
    title: string,
    tracer: string,
    comments: string
  ): string {
    const hasTitle = !!title;
    const hasTracer = !!tracer;
    const hasComments = !!comments;
    if (!hasTitle && !hasTracer && !hasComments) {
      return '';
    }
    let message = '';
    let count = 0;
    if (hasTitle) {
      message = 'Title';
      count += 1;
    }
    if (hasTracer) {
      if (count === 0) {
        message = 'Tracer';
      } else {
        message += hasComments ? ', Tracer,' : ' and Tracer';
        count += 1;
      }
    }
    if (hasComments) {
      message = count === 0 ? 'Comments' : `${message} and Comments`;
      count += 1;
    }
    message += count === 1 && !hasComments ? ' data was ' : ' were ';
    message += `defined to ${oldName}.`;
    message += `\nThis data is specific to ${oldName} and was not saved to ${newName}.`;
    return message;
  }
}
