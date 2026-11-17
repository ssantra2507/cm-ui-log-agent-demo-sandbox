import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, inject, OnDestroy, signal, viewChild, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { ReportChosenPatient } from 'projects/cm-midas-api/model/reportChosenPatient';
import { ReporTrackDocumentFunction } from 'projects/cm-midas-api/model/reporTrackDocumentFunction';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  ReportSelectionCriteriaComponent,
  SelectionCriteriaSnapshot,
} from '../../../report-selection-criteria/report-selection-criteria.component';
import { DocumentEpisodesModalTestIds } from './document-episodes-modal.testids';

/** What the episodes modal hands back to D7. */
export interface DocumentEpisodesChoice {
  functionCode: string;
  useRecordSelection: boolean;
  selectedPatients: ReportChosenPatient[];
  /** Record-selection mode only: answered prompts + predefined criteria (the shape User Report Processing sends). */
  selectionCriteria: ReporTrackReportParameter[];
}

/**
 * Legacy `SQLReporting/LetterEpisodes` as opened by `ReporTrack.GetLetterParams` (`ReporTrack.vb:7954-8008`): "Use Record
 * Selection Parameters", the function choice and the episodes to merge. The body is the shared `cm-report-selection-criteria`
 * in its ReporTrack Document mode, as User Report Processing uses it. Default change detection on purpose: the shared
 * component keeps its formly model in plain objects.
 */
@Component({
  selector: 'cm-app-dde-document-episodes-modal',
  imports: [CommonModule, ReportSelectionCriteriaComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './document-episodes-modal.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './document-episodes-modal.component.scss',
})
export class DocumentEpisodesModalComponent implements OnDestroy {
  readonly testIds = DocumentEpisodesModalTestIds;

  // ---- initialState
  title = 'ReporTrack Document';
  functionList: ISymplDropdownOption[] = [];
  /** The linked functions behind `functionList` — their focus names label focus-study episodes. */
  functionDetails: ReporTrackDocumentFunction[] = [];
  parameters: ReporTrackReportParameter[] = [];
  /** Legacy pre-selects the first function (`LetterEpisodes.vb:183`, `:245`). */
  initialSnapshot: SelectionCriteriaSnapshot | null = null;

  readonly confirmed = new EventEmitter<DocumentEpisodesChoice>();

  readonly submitted = signal(false);
  private readonly criteria = viewChild(ReportSelectionCriteriaComponent);
  private readonly toastService = inject(ToastNotificationService);

  constructor(public bsModalRef: BsModalRef) {}

  ngOnDestroy(): void {
    this.confirmed.complete();
  }

  ok(): void {
    this.submitted.set(true);
    const criteria = this.criteria();
    if (!criteria?.isValid()) {
      // Field errors show under each field; summary toast as criterion-modal.component.ts:704.
      this.toastService.genericToast('Cannot Generate Document', 'One or more problems found', 'error');
      return;
    }
    const payload = criteria.buildPayload();
    const useRecordSelection = !!payload.recordSelection;
    this.confirmed.emit({
      functionCode: payload.documentFunction || (this.functionList[0]?.key?.toString() ?? ''),
      useRecordSelection,
      selectedPatients: useRecordSelection
        ? []
        : (payload.selectedEpisodes ?? []).map((e) => ({
            PatientOID: e.patientOID,
            EncounterOID: e.encounterOID ?? 0,
            EpisodeOID: e.episodeOID ?? 0,
            ...(e.isNonPatient && { IsNonPatient: true, NonPatientName: e.nonPatientName }),
          })),
      selectionCriteria: useRecordSelection ? [...payload.parameters, ...payload.predefined] : [],
    });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
