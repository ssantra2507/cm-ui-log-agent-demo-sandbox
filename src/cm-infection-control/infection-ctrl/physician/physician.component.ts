import { ChangeDetectorRef, Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InfectionControl } from 'projects/cm-midas-api';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';

/** Physician / Surgery Data tab of the Infection Control form. */
@Component({
  standalone: true,
  selector: 'cm-infection-physician',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './physician.component.html',
  styleUrls: ['./physician.component.scss'],
})
export class InfectionPhysicianComponent extends MidasTabComponent<InfectionControl> implements OnInit, OnDestroy {
  /** true when the surgery block is locked (inquiry, or `IsEntryAllowedByInfection` false) */
  @Input() surgeryReadOnly: boolean = false;
  /** tier-2 read-only state of the surgery procedure grid */
  @Input() proceduresReadOnly: boolean = false;
  /** tier-2 read-only state of the encounter procedure grid */
  @Input() encounterProceduresReadOnly: boolean = false;
  /** Link is available only while no surgery is linked */
  @Input() canLink: boolean = false;
  /** Unlink is DISABLED (never hidden) until a surgery is linked */
  @Input() canUnlink: boolean = false;
  @Input() proceduresExpandedRow: { ID; Status } = { ID: -1, Status: false };
  @Input() encounterProceduresExpandedRow: { ID; Status } = { ID: -1, Status: false };

  /** user asked to link surgery data */
  @Output() linkSurgery = new EventEmitter<void>();
  /** user asked to unlink surgery data */
  @Output() unlinkSurgery = new EventEmitter<void>();
  /** an NNIS input changed (Anesthesia Risk, Surgical Class) */
  @Output() nnisInputChanged = new EventEmitter<void>();
  /** a surgery time changed — elapsed time must be recomputed then NNIS re-scored */
  @Output() surgeryTimeChanged = new EventEmitter<void>();
  /** the surgery date changed — cross-validated against the Onset Date */
  @Output() surgeryDateChanged = new EventEmitter<void>();
  /** the surgery date took focus — the value is cached so a failed check can revert */
  @Output() surgeryDateFocused = new EventEmitter<void>();
  /** an Attribution checkbox was toggled: (grid, control, index) */
  @Output() attributionToggled = new EventEmitter<{ grid: string; control: string; index: number }>();
  /** a procedure was picked — checked for duplicates: (grid, index) */
  @Output() procedureChanged = new EventEmitter<{ grid: string; index: number }>();

  public proceduresTable: Array<customTable> = [];
  public proceduresParam: pTableParameters;
  public encounterTable: Array<customTable> = [];
  public encounterParam: pTableParameters;

  /** Construct current instance. */
  constructor(protected modalService: BsModalService, private cdRef: ChangeDetectorRef) {
    super(modalService);
    this.proceduresTable = [
      {
        tableHeader: { headerName: 'Surgery Procedure', headerCssClass: 'col-6', isMandatory: true },
        formControl: 'Procedure',
        rowCssClass: 'word-break-all',
      },
      { tableHeader: { headerName: 'Attribution', headerCssClass: 'col-2' }, formControl: 'InfectionAttribution' },
      { tableHeader: { headerName: 'NHSN', headerCssClass: 'col-2' }, formControl: 'NnisRiskFactor' },
    ];
    this.proceduresParam = {
      cssClass: 'color-table',
      id: 'Procedures',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No surgery procedures have been added.',
      actionsRowFrozen: false,
      // Rows arrive from the linked surgery: no add, no delete, no duplicate (Q16/Q24 default).
      actionsButton: true,
      addText: 'Add Procedure',
      editText: 'Surgery Procedure',
      deleteText: 'procedure',
      deleteTitle: 'procedure?',
      tableHeight: '228px',
      heightPro: '228px',
    };
    this.encounterTable = [
      {
        tableHeader: { headerName: 'Encounter Procedure', headerCssClass: 'col-6', isMandatory: true },
        formControl: 'Procedure',
        rowCssClass: 'word-break-all',
      },
      { tableHeader: { headerName: 'Attribution', headerCssClass: 'col-2' }, formControl: 'ProcedureAttribution' },
      { tableHeader: { headerName: 'NHSN', headerCssClass: 'col-2' }, formControl: 'NhsnScore' },
    ];
    this.encounterParam = {
      cssClass: 'color-table',
      id: 'EncounterProcedures',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No encounter procedures have been added.',
      actionsRowFrozen: false,
      actionsButton: true,
      addText: 'Add Procedure',
      editText: 'Encounter Procedure',
      deleteText: 'procedure',
      deleteTitle: 'procedure?',
      tableHeight: '228px',
      heightPro: '228px',
    };
  }

  ngOnInit(): void {}

  ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  /** proceduresForm — the surgery procedure form array. */
  public get proceduresForm(): UntypedFormArray {
    return this.theForm?.get('Procedures') as UntypedFormArray;
  }

  /** encounterProceduresForm — the encounter procedure form array. */
  public get encounterProceduresForm(): UntypedFormArray {
    return this.theForm?.get('EncounterProcedures') as UntypedFormArray;
  }

  /** validationError surfaces the message for an invalid control. */
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  /** onAttribution relays the single-check guard to the parent. */
  public onAttribution(grid: string, control: string, index: number): void {
    this.attributionToggled.emit({ grid, control, index });
    this.cdRef.detectChanges();
  }

  /** onProcedure relays the duplicate-procedure guard to the parent. */
  public onProcedure(grid: string, index: number): void {
    this.procedureChanged.emit({ grid, index });
  }

  /** rowGroup casts a form-array member for template use. */
  public rowGroup(arr: UntypedFormArray, index: number): UntypedFormGroup {
    return arr.at(index) as UntypedFormGroup;
  }
}
