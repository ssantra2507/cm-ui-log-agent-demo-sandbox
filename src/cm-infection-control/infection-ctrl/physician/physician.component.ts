import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  input,
  output,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormGroup,
  ReactiveFormsModule,
} from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';

import { InfectionControl } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { InfectionPhysicianTestIds } from './physician.testids';

/** Event payload interface for grid row action outputs. */
export interface GridRowEvent {
  grid: string;
  index: number;
}

/** Event payload interface for grid attribution toggle outputs. */
export interface AttributionToggleEvent extends GridRowEvent {
  control: string;
}

/** Physician / Surgery Data tab of the Infection Control form. */
@Component({
  standalone: true,
  selector: 'cm-infection-physician',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    AlloyFormsModule,
    TableModule,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './physician.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './physician.component.scss',
})
export class InfectionPhysicianComponent extends MidasTabComponent<InfectionControl> {
  /** Test IDs for e2e testing */
  public readonly testIds = InfectionPhysicianTestIds;

  protected override readonly modalService = inject(BsModalService);
  private readonly cdRef = inject(ChangeDetectorRef);
  private readonly cmCaseManagementService = inject(CmCaseManagementService);

  /** True when the surgery block is locked. */
  readonly surgeryReadOnly = input<boolean>(false);

  /** Read-only state of the surgery procedure grid. */
  readonly proceduresReadOnly = input<boolean>(false);

  /** Read-only state of the encounter procedure grid. */
  readonly encounterProceduresReadOnly = input<boolean>(false);

  /** Whether the Surgery procedure grid's Add button should render at all. Distinct from
   *  `proceduresReadOnly` — legacy's `grdProcedures.AllowAddNew` is turned off specifically under the
   *  `IsEntryAllowedByInfection = False` tier while Attribution/delete on existing rows stay editable
   *  (InfectionCtrl.vb:3175), so Add must hide in that case even though the grid itself is not fully
   *  read-only. In the editable tier, Add is always available for this grid (InfectionCtrl.vb never
   *  restricts it there). */
  readonly canAddProcedures = input<boolean>(false);

  /** Same distinction as `canAddProcedures`, for the Encounter procedure grid — but in the editable
   *  tier this one IS additionally gated on the procedure lookup having found qualifying rows
   *  (InfectionCtrl.vb:3193/:4093 `Not bHasProcs`, :3186/:4101 the tier-2 AllowAddNew=False). */
  readonly canAddEncounterProcedures = input<boolean>(false);

  /** Read-only state of the Procedure picker cell itself — legacy locks `Columns(0)` (the procedure
   *  name) specifically under the `IsEntryAllowedByInfection = False` tier even while Attribution/delete
   *  on existing rows stay editable via `proceduresReadOnly` (InfectionCtrl.vb:3176). */
  readonly procedureNameReadOnly = input<boolean>(false);

  /** Same distinction as `procedureNameReadOnly`, for the Encounter procedure grid
   *  (InfectionCtrl.vb:3187/:4102). */
  readonly encounterProcedureNameReadOnly = input<boolean>(false);

  /** Link is available only while no surgery is linked. */
  readonly canLink = input<boolean>(false);

  /** Unlink is disabled until a surgery is linked. */
  readonly canUnlink = input<boolean>(false);

  /** User asked to link surgery data. */
  readonly linkSurgery = output<void>();

  /** User asked to unlink surgery data. */
  readonly unlinkSurgery = output<void>();

  /** An NNIS input changed. */
  readonly nnisInputChanged = output<void>();

  /** Surgery time changed. */
  readonly surgeryTimeChanged = output<void>();

  /** Surgery date changed. */
  readonly surgeryDateChanged = output<void>();

  /** Attribution checkbox was toggled. */
  readonly attributionToggled = output<AttributionToggleEvent>();

  /** Procedure was picked and needs duplicate validation. */
  readonly procedureChanged = output<GridRowEvent>();

  /** Event emitted when a row needs to be deleted. */
  readonly deleteRow = output<GridRowEvent>();

  /** Surgery procedure form array. */
  get proceduresForm(): FormArray | null {
    return (this.theForm?.get('Procedures') as FormArray) ?? null;
  }

  /** Encounter procedure form array. */
  get encounterProceduresForm(): FormArray | null {
    return (this.theForm?.get('EncounterProcedures') as FormArray) ?? null;
  }

  /** Returns the validation message for an invalid control. */
  validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  /** Relays Attribution changes to the parent. */
  onAttribution(grid: string, control: string, index: number): void {
    this.attributionToggled.emit({
      grid,
      control,
      index,
    });

    this.cdRef.detectChanges();
  }

  /** Relays procedure changes to the parent for duplicate validation. */
  onProcedure(grid: string, index: number): void {
    this.procedureChanged.emit({
      grid,
      index,
    });
  }

  /** Casts a form-array member for template use. */
  rowGroup(arr: FormArray, index: number): FormGroup {
    return arr.at(index) as FormGroup;
  }

  /** Adds a blank row to the Surgery procedure / Encounter procedure grid — legacy's `grdProcedures`/
   *  `grdEncounterProcedures` both ship with `AllowAddNew = True` (InfectionCtrl.vb:911, :795) and are
   *  only ever restricted by the two-tier `IsEntryAllowedByInfection` rule (InfectionCtrl.vb:3175/:3186)
   *  — which is what `canAddProcedures`/`canAddEncounterProcedures` already gate the Add button on.
   *  Routed through the shared `cmCaseManagementService` bridge the host's `addNewEntry()` already
   *  listens on for every other grid in this form, rather than pushing the row locally, so a fresh row
   *  gets the same FieldID stamping (`rowBuilders[name]({ isNew: true }, length)`) every other grid uses.
   */
  addProcedureRow(gridName: 'Procedures' | 'EncounterProcedures'): void {
    const arr = gridName === 'Procedures' ? this.proceduresForm : this.encounterProceduresForm;
    const fieldIDs = (arr?.value ?? [])
      .map((row: { FieldID?: number }) => row?.FieldID)
      .filter((id: unknown): id is number => typeof id === 'number');
    const nextFieldID = fieldIDs.length ? Math.max(...fieldIDs) + 1 : 0;
    this.cmCaseManagementService.setNewRow({ length: nextFieldID, pTableId: gridName });
  }

  /** Handles row deletion directly from the icon button. */
  deleteRowAction(gridName: string, index: number): void {
    if (gridName === 'Procedures') {
      this.proceduresForm?.removeAt(index);
    } else if (gridName === 'EncounterProcedures') {
      this.encounterProceduresForm?.removeAt(index);
    }

    // A direct FormArray.removeAt() does not mark the parent form dirty.
    // Mark it dirty so the Physician tab changes are included in save/close handling.
    this.theForm?.markAsDirty();

    this.deleteRow.emit({
      grid: gridName,
      index,
    });

    this.cdRef.detectChanges();
  }
}