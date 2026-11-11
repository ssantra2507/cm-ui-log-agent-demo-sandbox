import { Component, EventEmitter, Input, Output, ViewChild, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { AbstractControl, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';

import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Surgery } from 'projects/cm-midas-api';
import { customTable, expandRowDetail, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { Utilities } from 'src/cm-core/classes/utilities';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { ProcedureGridTestIds } from './procedure-grid.testids';

/**
 * Shared, editable procedure grid — used TWICE on the Surgery General tab (Surgery Procedures and
 * Encounter Procedures). Wraps the shared `cm-app-grid` (the same NNIS-scored dictionary grid Infection
 * Control uses), parameterised so the two instances differ only by their inputs.
 *
 * D-4 (corrected): there is NO Attribution column and NO recordAttribution input. The Encounter
 * Procedures `ProcedureAttribution` boolean is owned by Infection Control; this grid carries it through
 * the row builder untouched and renders nothing for it. The `[isICD9]` scoring flag is applied by the
 * PARENT (recalcAllNnisRows), not here — this grid only surfaces the row controls and relays events.
 *
 * D-13: `[allowAdd]` on the Encounter instance is bound to the `buildProcedureLookup` boolean (via the
 * parent's `encounterProcsReadOnly`), resolved before first render and kept SEPARATE from inquiry mode.
 * D-13a: Add stays enabled when rows already exist — there is no row-count condition here.
 */
@Component({
  standalone: false,
  selector: 'cm-surgery-procedure-grid',
  templateUrl: './procedure-grid.component.html',
  styleUrls: ['./procedure-grid.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class ProcedureGridComponent extends MidasTabComponent<Surgery> {
  readonly testIds: Readonly<Record<string, string>> = ProcedureGridTestIds;


  /** the form-array name on the parent form (`Procedures` or `EncounterProcedures`). */
  @Input() arrayName: string;
  /** first-column caption — `Surgery` (D-3, design) or `Procedure` (legacy) per instance. */
  @Input() procedureCaption = 'Procedure';
  /** dictionary key for the in-row procedure lookup (`SurgSurgicalProcedures` or the session-built
   *  `EncounterProcedures`). */
  @Input() dictionaryKey: string;
  /** the score column control name (`NnisRiskFactor` or `NhsnScore`). */
  @Input() scoreControl = 'NnisRiskFactor';
  /** empty-grid message (design-supplied verbatim). */
  @Input() emptyText = 'No procedures have been added.';
  /** read-only state for THIS grid (inquiry, or the bHasProcs gate on the Encounter instance — D-13). */
  @Input() gridReadOnly = false;
  /** whether Add is available (false ⇒ Add disabled AND the grid read-only — D-13). */
  @Input() allowAdd = true;
  /** whether the Duplicate button/menu item is hidden — set true on Encounter Procedures. */
  @Input() hideDuplicate = false;
  /** persisted expanded-row state for pill restore. */
  @Input() expandedRow: { ID; Status } = { ID: -1, Status: false };

  /** relayed to the parent: a procedure was picked (duplicate check + NNIS re-score live there). */
  @Output() procedureChanged = new EventEmitter<{ grid: string; index: number }>();
  /** relayed to the parent: expanded-row state changed (for pill store persistence). */
  @Output() expandedRowChanged = new EventEmitter<expandRowDetail>();

  @ViewChild(GridComponent) gridComponent: GridComponent;

  public tableInfo: Array<customTable> = [];
  public pTableParam: pTableParameters;

  constructor(protected override modalService: BsModalService) {
    super(modalService);
  }

  override ngOnInit(): void {
    this.tableInfo = [
      {
        tableHeader: { headerName: this.procedureCaption, headerCssClass: 'col-9' },
        formControl: 'Procedure',
        rowCssClass: 'word-break-all',
      },
      { tableHeader: { headerName: 'NHSN', headerCssClass: 'col-3' }, formControl: this.scoreControl },
    ];
    this.pTableParam = {
      cssClass: 'color-table',
      id: this.arrayName,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: this.emptyText,
      actionsRowFrozen: false,
      actionsButton: false,
      addText: 'Add Procedure',
      editText: 'Edit Procedure',
      deleteText: 'procedure',
      deleteTitle: 'procedure?',
      tableHeight: '228px',
      heightPro: '228px',
      disableAddOnInvalid: false,
      disableDuplicate: this.hideDuplicate,
      // CF-022 — long procedure names truncate with an ellipsis + hover tooltip (grid renders it natively).
      tooltipEnable: true,
    };
  }

  /** the form array for this grid instance. */
  public get gridArray(): UntypedFormArray {
    return this.theForm?.get(this.arrayName) as UntypedFormArray;
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  /** relay the procedure pick to the parent (duplicate guard + NNIS re-score). */
  public onProcedure(index: number): void {
    this.procedureChanged.emit({ grid: this.arrayName, index });
  }

  public rowGroup(index: number): UntypedFormGroup {
    return this.gridArray.at(index) as UntypedFormGroup;
  }

  /** Trigger the cm-app-grid's add functionality from the custom header button. */
  public onAddProcedure(): void {
    if (this.gridComponent) {
      this.gridComponent.addNewRow(this.pTableParam?.id);
    }
  }
}
