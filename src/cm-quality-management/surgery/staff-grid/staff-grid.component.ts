import { Component, Input, OnChanges, SimpleChanges, ViewChild, ViewEncapsulation } from '@angular/core';
import { AbstractControl, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';

import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Surgery } from 'projects/cm-midas-api';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { Utilities } from 'src/cm-core/classes/utilities';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';

/**
 * Shared, editable staff grid — used TWICE on the Surgery Staff tab (Other Surgical Team Members over
 * `SurgTeam`, Hospital Staff over `HospSupport`). Wraps the shared `cm-app-grid`.
 *
 * The two instances differ only by their control names and the Name dictionary, so those are inputs:
 *   - SurgTeam:    Name → `Physician` (Providers_1), Position → `PhysPosition` (Positions_108)
 *   - HospSupport: Name → `Employee`  (Employees_7), Position → `EmplPosition` (Positions_108)
 *
 * `Name` is the only mandatory column on this form's grids (legacy Surgery.resx col 0). The mandatory
 * validator is attached in the row builder; `requiredExpandRowValidation` keeps an invalid row from
 * collapsing.
 */
@Component({
  standalone: false,
  selector: 'cm-surgery-staff-grid',
  templateUrl: './staff-grid.component.html',
  styleUrls: ['./staff-grid.component.scss'],
  encapsulation: ViewEncapsulation.None,
})
export class StaffGridComponent extends MidasTabComponent<Surgery> implements OnChanges {
  /** the form-array name on the parent form (`SurgTeam` or `HospSupport`). */
  @Input() arrayName: string;
  /** section title (design-supplied). */
  @Input() sectionTitle = 'Staff';
  /** the Name column control name (`Physician` or `Employee`). */
  @Input() nameControl = 'Physician';
  /** the Position column control name (`PhysPosition` or `EmplPosition`). */
  @Input() positionControl = 'PhysPosition';
  /** dictionary key for the Name column (`Providers` or `Employees`). */
  @Input() nameDictionaryKey = 'Providers';
  /** dictionary key for the Position column. */
  @Input() positionDictionaryKey = 'Positions';
  /** empty-grid message (design-supplied verbatim). */
  @Input() emptyText = 'No members have been added.';

  @ViewChild(GridComponent) gridComponent: GridComponent;

  public expandedRowIndex = {};
  public tableInfo: Array<customTable> = [];
  public pTableParam: pTableParameters;

  constructor(
    protected override modalService: BsModalService,
    private caseManagementService: CmCaseManagementService
  ) {
    super(modalService);
  }

  ngOnChanges(simpleChanges: SimpleChanges): void {
    if (this.arrayName) {
      this.expandedRowIndex = this.caseManagementService?.customGridState?.[this.arrayName];
    }
  }

  override ngOnInit(): void {
    if (this.arrayName) {
      this.expandedRowIndex = this.caseManagementService?.customGridState?.[this.arrayName] || {};
    }

    this.tableInfo = [
      {
        tableHeader: { headerName: 'Name', headerCssClass: 'col-6', isMandatory: false },
        formControl: this.nameControl,
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: { headerName: 'Position', headerCssClass: 'col-6' },
        formControl: this.positionControl,
        rowCssClass: 'word-break-all',
      },
    ];
    this.pTableParam = {
      cssClass: 'color-table',
      id: this.arrayName,
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: this.emptyText,
      actionsRowFrozen: false,
      actionsButton: false,
      addText: 'Add Staff',
      editText: 'Staff Member',
      deleteText: 'staff member',
      deleteTitle: 'staff member?',
      tableHeight: '228px',
      heightPro: '228px',
      // CF-022 — long provider/employee names truncate with an ellipsis + hover tooltip.
      tooltipEnable: true,
      // CF-021 — Name is mandatory, so an invalid row must not collapse or let another row open. With
      // requiredExpandRowValidation on the grid, isExpandInError keeps the errored row expanded.
      isExpandInError: false,
      SelectionRequired: false,
    };
  }

  /** the form array for this grid instance. */
  public get gridArray(): UntypedFormArray {
    return this.theForm?.get(this.arrayName) as UntypedFormArray;
  }

  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  public rowGroup(index: number): UntypedFormGroup {
    return this.gridArray.at(index) as UntypedFormGroup;
  }

  public setExpandedRowFromStore(status): void {
    this.caseManagementService.customGridState[this.arrayName] = status;
  }

  /** Trigger the cm-app-grid's add functionality from the custom header button. */
  public onAddStaff(): void {
    if (this.gridComponent) {
      this.gridComponent.addNewRow(this.pTableParam?.id);
    }
  }
}
