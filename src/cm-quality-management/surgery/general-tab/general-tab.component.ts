import { Component, EventEmitter, Input, Output, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';

import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Surgery } from 'projects/cm-midas-api';
import { surgeryGridStateManagement } from 'src/cm-model/quality-management';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { GeneralTabTestIds } from './general-tab.testids';

/**
 * Surgery General tab (legacy tpGeneral) — case identity, the responsible clinicians and the two
 * procedure grids. Fields are laid out in the design's two-column order (D-1), which differs from the
 * legacy TabIndex order; the persisted members and term sets are unchanged.
 *
 * Dictionary keys are the enum KEY names (not the `_NN` values) — cm-dictionary resolves
 * DictionaryEnum[<value>], so the key name is what must be passed (CF-015).
 */
@Component({
  standalone: false,
  selector: 'cm-surgery-general-tab',
  templateUrl: './general-tab.component.html',
  styleUrls: ['./general-tab.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class GeneralTabComponent extends MidasTabComponent<Surgery> {
  readonly testIds: Readonly<Record<string, string>> = GeneralTabTestIds;


  /** the Encounter Procedures grid is read-only + Add disabled when bHasProcs is false (D-13); this is
   *  SEPARATE from inquiry mode (CF-014). */
  @Input() encounterProcsReadOnly = false;
  /** expanded-row state for both procedure grids — passed down from surgery component. */
  @Input() customTableSelection: surgeryGridStateManagement;

  /** surgeon changed — the parent prefills Specialty when empty and the site parameter is on. */
  @Output() surgeonChanged = new EventEmitter<void>();
  /** an NNIS input (Surgery Class, Anesthesia Risk, Patient Status) changed — parent re-scores NNIS. */
  @Output() nnisInputChanged = new EventEmitter<void>();
  /** a procedure row changed — relayed from either grid to the parent (dup check + NNIS re-score). */
  @Output() procedureChanged = new EventEmitter<{ grid: string; index: number }>();

  // Dictionary key names (CF-015 — verified against dictionaries.ts / Surgery.resx).
  public readonly patientStatusDictionary = 'SurgPatientStatus';
  public readonly providersDictionary = 'Providers';
  public readonly specialtiesDictionary = 'Specialties';
  public readonly orRoomDictionary = 'SurgOperatingRooms';
  public readonly surgicalClassDictionary = 'SurgicalClass';
  public readonly anesthesiaTypesDictionary = 'AnesthesiaTypes';
  public readonly anesthesiaRiskDictionary = 'AnesthesiaRisk';
  public readonly surgeryProceduresDictionary = 'SurgSurgicalProcedures';
  // The Encounter Procedures lookup is the session-built dictionary named `EncounterProcedures`
  // (built by SurgBuildProcedureDictLU), NOT a static term set.
  public readonly encounterProceduresDictionary = 'EncounterProcedures';

  constructor(
    protected override modalService: BsModalService,
    private cmCaseManagementService: CmCaseManagementService
  ) {
    super(modalService);
  }

  public onGridExpandedRowChanged(event: { ID; Status }, gridName: string): void {
    this.cmCaseManagementService.updateGridSelection(event, gridName);
  }

  public onSurgeonChanged(): void {
    this.surgeonChanged.emit();
  }

  public onNnisInputChanged(): void {
    this.nnisInputChanged.emit();
  }

  public onProcedureChanged(event: { grid: string; index: number }): void {
    this.procedureChanged.emit(event);
  }
}
