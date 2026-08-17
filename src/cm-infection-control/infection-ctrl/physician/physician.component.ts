import { ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, input, output } from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';

import { InfectionControl } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';

/** Physician / Surgery Data tab of the Infection Control form. */
@Component({
  standalone: true,
  selector: 'cm-infection-physician',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './physician.component.html',
  styleUrl: './physician.component.scss',
})
export class InfectionPhysicianComponent extends MidasTabComponent<InfectionControl> {
  /** True when the surgery block is locked. */
  readonly surgeryReadOnly = input(false);

  /** Read-only state of the surgery procedure grid. */
  readonly proceduresReadOnly = input(false);

  /** Read-only state of the encounter procedure grid. */
  readonly encounterProceduresReadOnly = input(false);

  /** Link is available only while no surgery is linked. */
  readonly canLink = input(false);

  /** Unlink is disabled until a surgery is linked. */
  readonly canUnlink = input(false);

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

  /** Surgery date received focus. */
  readonly surgeryDateFocused = output<void>();

  /** Attribution checkbox was toggled. */
  readonly attributionToggled = output<{
    grid: string;
    control: string;
    index: number;
  }>();

  /** Procedure was picked and needs duplicate validation. */
  readonly procedureChanged = output<{
    grid: string;
    index: number;
  }>();

  /** Event emitted when a row needs to be deleted. */
  readonly deleteRow = output<{
    grid: string;
    index: number;
  }>();

  constructor(protected override modalService: BsModalService, private readonly cdRef: ChangeDetectorRef) {
    super(modalService);
  }

  /** Surgery procedure form array. */
  get proceduresForm(): UntypedFormArray {
    const formArray = this.theForm?.get('Procedures') as UntypedFormArray;
    return formArray;
  }

  /** Encounter procedure form array. */
  get encounterProceduresForm(): UntypedFormArray {
    const formArray = this.theForm?.get('EncounterProcedures') as UntypedFormArray;
    return formArray;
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
  rowGroup(arr: UntypedFormArray, index: number): UntypedFormGroup {
    return arr.at(index) as UntypedFormGroup;
  }

  /** Handles row deletion directly from the icon button */
  deleteRowAction(gridName: string, index: number): void {
    console.log('Delete action selected for grid:', gridName, 'at index:', index);
    
    if (gridName === 'Procedures') {
      this.proceduresForm.removeAt(index);
    } else if (gridName === 'EncounterProcedures') {
      this.encounterProceduresForm.removeAt(index);
    }

    this.deleteRow.emit({
      grid: gridName,
      index: index
    });

    this.cdRef.detectChanges();
  }
}