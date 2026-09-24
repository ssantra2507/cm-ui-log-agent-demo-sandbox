import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Table, TableModule } from 'primeng/table';
import {
  EpisodeLUResults,
  EpisodeLUResultsEpisode,
  MidasFunctions,
  PatLUResultsEncounter,
  PatLUResultsPatient,
} from 'projects/cm-midas-api';
import { AuthenticationService } from 'src/cm-services/public-api';

/**
 * Select Medical Records modal — shown after patient/encounter selection for MRE/MRI.
 *
 * Displays the list of existing medical record structures for the chosen patient/encounter
 * (returned by the `episodeLookup` API). The user can load an existing record or add a new one.
 *
 * Sets `formResult` to the chosen `EpisodeLUResultsEpisode` on Load, to `'NEW'` on Add, or
 * leaves it `null` on Cancel. The parent (patientlookup) reads `formResult` after `onHidden`.
 */
@Component({
  standalone: true,
  selector: 'cm-core-select-medical-records',
  templateUrl: './select-medical-records.component.html',
  styleUrls: ['./select-medical-records.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableModule, TooltipModule],
})
export class SelectMedicalRecordsComponent implements OnInit {
  /** Patient selected in the patient lookup. */
  patient: PatLUResultsPatient = null;
  /** Encounter selected in the patient lookup. */
  encounter: PatLUResultsEncounter = null;
  /** Pre-fetched episode list from the `episodeLookup` API. */
  episoderesult: EpisodeLUResults = { Caption: '' };
  /** True when opened for MRI (inquiry) — hides the Add button. */
  isInquiryMode = false;

  /** Currently selected row. */
  selectedEpisode: EpisodeLUResultsEpisode = null;

  /** Set on user action and read by patientlookup after `onHidden`:
   *  - `EpisodeLUResultsEpisode` → Load an existing record
   *  - `'NEW'` → Add a new record
   *  - `null` → Cancelled (no navigation)
   */
  formResult: EpisodeLUResultsEpisode | 'NEW' | null = null;

  /** Whether the user may open secured episodes in read-only mode. */
  allowLookup = false;
  /** True when the list has both secured and non-secured rows (adds padding for alignment). */
  padEpisodeNo = false;

  @ViewChild('records') recordsTable: Table;

  public modalRef = inject(BsModalRef);
  private authenticationService = inject(AuthenticationService);

  ngOnInit(): void {
    this.allowLookup = this.authenticationService.allowLookupForSecuredEntry(this.episoderesult.FunctionCode);

    // A medical record is identified by the PAIR (FocusOID = structure/definition, OID = EpisodeOID =
    // record) — see patientlookup.openSelectMedicalRecords, which hands BOTH to Navigation. Neither
    // field is unique on its own: several records can share a FocusOID (same structure) and several can
    // share an OID (same episode). Using either alone as the PrimeNG selection dataKey makes every row
    // that matches on that single field highlight together (AB#1758142; the earlier OID-only key hit the
    // shared-episode case, FocusOID-only hit the shared-structure case). RowKey is the composite the
    // table selects on, so exactly one row is ever selected.
    for (const episode of this.episoderesult.Episodes ?? []) {
      (episode as EpisodeLUResultsEpisode & { RowKey: string }).RowKey = `${episode.OID}_${episode.FocusOID}`;
    }

    this.selectedEpisode = this.episoderesult.Episodes?.find((e) => !e.IsSecured) ?? null;

    if (this.selectedEpisode && this.episoderesult.Episodes?.some((e) => e.IsSecured)) {
      this.padEpisodeNo = true;
    }
    // If all are secured but lookup is allowed, pre-select the first one.
    if (!this.selectedEpisode && this.allowLookup && this.episoderesult.Episodes?.length) {
      this.selectedEpisode = this.episoderesult.Episodes[0];
    }
  }

  close(): void {
    this.modalRef.hide();
  }

  loadRecord(): void {
    if (!this.selectedEpisode) {
      return;
    }
    // If the selected episode is secured and read-only access is allowed, downgrade to inquiry mode.
    if (this.selectedEpisode.IsSecured && this.allowLookup) {
      this.episoderesult.FunctionCode = this.authenticationService.cmFunctions.getViewFromEdit(
        this.episoderesult.FunctionCode
      ) as MidasFunctions;
    }
    this.formResult = this.selectedEpisode;
    this.modalRef.hide();
  }

  addRecord(): void {
    this.formResult = 'NEW';
    this.modalRef.hide();
  }

  returnPrivacyStyle(columnIndex: number, isSecured: boolean): string {
    if (columnIndex === 0 && this.allowLookup) {
      if (isSecured) {
        return 'readonlyitem text-nowrap';
      }
      if (this.padEpisodeNo) {
        return 'readonlyitem-content text-nowrap';
      }
    }
    return '';
  }

  returnEpisodeStyle(isSecured: boolean, numberOfEpisodes: number): string {
    let style = 'episode-table-data tooltip-bottom';
    if (isSecured && !this.allowLookup) {
      style += ' secured-episode';
    }
    if (numberOfEpisodes === 1) {
      style += ' one-episode';
    }
    return style;
  }

  getEncounterLabel(): string {
    if (this.encounter?.StartDate && this.encounter.StartDate !== '<Blocked>') {
      return '- Encounter Start ' + this.encounter.StartDate;
    }
    return '';
  }

  getTableHeight(): string {
    return (this.recordsTable?.el?.nativeElement?.parentElement?.clientHeight ?? 270) - 20 + 'px';
  }
}
