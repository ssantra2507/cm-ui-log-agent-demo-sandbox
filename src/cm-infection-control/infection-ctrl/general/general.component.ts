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

/** General tab of the Infection Control form. */
@Component({
  standalone: true,
  selector: 'cm-infection-general',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss'],
})
export class InfectionGeneralComponent extends MidasTabComponent<InfectionControl> implements OnInit, OnDestroy {
  /** the expanded-row state for the Agency grid */
  @Input() agencyExpandedRow: { ID; Status } = { ID: -1, Status: false };
  /** the expanded-row state for the Predisposing Treatment grid */
  @Input() treatmentExpandedRow: { ID; Status } = { ID: -1, Status: false };
  /** fired when a treatment date changes so the parent can recompute Total Days */
  @Output() treatmentDatesChanged = new EventEmitter<UntypedFormGroup>();

  /** column + parameter definitions for the Agency grid */
  public agencyTable: Array<customTable> = [];
  public agencyParam: pTableParameters;
  /** column + parameter definitions for the Predisposing Treatment grid */
  public treatmentTable: Array<customTable> = [];
  public treatmentParam: pTableParameters;

  /** Construct current instance.
   * @param modalService manages modal pop-ups
   * @param cdRef provides change detection
   */
  constructor(protected modalService: BsModalService, private cdRef: ChangeDetectorRef) {
    super(modalService);
    this.agencyTable = [
      {
        tableHeader: { headerName: 'Agency', headerCssClass: 'col-6', isMandatory: true },
        formControl: 'ReportedAgency',
        rowCssClass: 'word-break-all',
      },
      {
        tableHeader: { headerName: 'Reported Date', headerCssClass: 'col-4' },
        formControl: 'ReportedDate',
      },
    ];
    this.agencyParam = {
      cssClass: 'color-table',
      id: 'Agency',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No agencies have been added.',
      actionsRowFrozen: false,
      addText: 'Add Agency',
      editText: 'Add Agency',
      deleteText: 'agency',
      deleteTitle: 'agency?',
      tableHeight: '228px',
      heightPro: '228px',
      isExpandInError: true,
    };
    this.treatmentTable = [
      {
        tableHeader: { headerName: 'Treatment', headerCssClass: 'col-4', isMandatory: true },
        formControl: 'Treatment',
        rowCssClass: 'word-break-all',
      },
      { tableHeader: { headerName: 'Start Date', headerCssClass: 'col-2' }, formControl: 'DateTreatmentStarts' },
      { tableHeader: { headerName: 'End Date', headerCssClass: 'col-2' }, formControl: 'DateTreatmentStops' },
      {
        tableHeader: { headerName: 'Total Days', headerCssClass: 'col-2' },
        formControl: 'TreatmentTotalDays',
        rowCssClass: 'text-end',
      },
    ];
    this.treatmentParam = {
      cssClass: 'color-table',
      id: 'PredispTreatment',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No treatments have been added.',
      actionsRowFrozen: false,
      addText: 'Add Treatments',
      editText: 'Add Treatments',
      deleteText: 'treatment',
      deleteTitle: 'treatment?',
      tableHeight: '228px',
      heightPro: '228px',
      isExpandInError: true,
    };
  }

  /** Initialization routine. */
  ngOnInit(): void {}

  /** cleanup on destroy */
  ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  /** agencyForm — the Agency form array. */
  public get agencyForm(): UntypedFormArray {
    return this.theForm?.get('Agency') as UntypedFormArray;
  }

  /** treatmentForm — the Predisposing Treatment form array. */
  public get treatmentForm(): UntypedFormArray {
    return this.theForm?.get('PredispTreatment') as UntypedFormArray;
  }

  /** validationError surfaces the message for an invalid control. */
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  /** onTreatmentDateChange asks the parent to recompute the persisted Total Days value. */
  public onTreatmentDateChange(row: UntypedFormGroup): void {
    this.treatmentDatesChanged.emit(row);
    this.cdRef.detectChanges();
  }
}
