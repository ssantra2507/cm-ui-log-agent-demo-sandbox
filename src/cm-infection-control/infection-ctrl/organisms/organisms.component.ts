import { ChangeDetectorRef, Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import {
  AbstractControl,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
} from '@angular/forms';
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
import { CMValidators } from 'src/cm-core/classes/validators';
import { InfectionCtrlRowBuilders } from '../infection-ctrl-row-builders';

/** Organisms / Antimicrobials tab of the Infection Control form.
 *  Organism -> Lab Antimicrobial is a master-detail pair: the selected organism is the
 *  EXPANDED row (`rowExpandMode: 'single'`), and the Lab Antimicrobial section renders only
 *  while an organism row is expanded.
 */
@Component({
  standalone: true,
  selector: 'cm-infection-organisms',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './organisms.component.html',
  styleUrls: ['./organisms.component.scss'],
})
export class InfectionOrganismsComponent extends MidasTabComponent<InfectionControl> implements OnInit, OnDestroy {
  @Input() organismsExpandedRow: { ID; Status } = { ID: -1, Status: false };
  @Input() sensitivitiesExpandedRow: { ID; Status } = { ID: -1, Status: false };
  @Input() antimicrobialsExpandedRow: { ID; Status } = { ID: -1, Status: false };
  @Input() isolationsExpandedRow: { ID; Status } = { ID: -1, Status: false };

  /** the hidden microbiology-result link on an organism row must be cleared (organism index) */
  @Output() organismAssociationCleared = new EventEmitter<number>();

  /** index of the organism whose detail rows are shown (-1 = none) */
  public selectedOrganismIndex: number = -1;

  public organismsTable: Array<customTable> = [];
  public organismsParam: pTableParameters;
  public sensitivitiesTable: Array<customTable> = [];
  public sensitivitiesParam: pTableParameters;
  public antimicrobialsTable: Array<customTable> = [];
  public antimicrobialsParam: pTableParameters;
  public isolationsTable: Array<customTable> = [];
  public isolationsParam: pTableParameters;

  /** row builders for the nested sensitivity rows (added inline, not through the shared add bridge) */
  private rowBuilders: InfectionCtrlRowBuilders;

  /** Construct current instance. */
  constructor(
    protected modalService: BsModalService,
    private fb: UntypedFormBuilder,
    private cv: CMValidators,
    private cdRef: ChangeDetectorRef
  ) {
    super(modalService);
    this.rowBuilders = new InfectionCtrlRowBuilders(this.fb, this.cv);
    // Organism grid shows only `Organism` — the hidden `Results` link is never a column.
    this.organismsTable = [
      {
        tableHeader: { headerName: 'Organism', headerCssClass: 'col-10' },
        formControl: 'Organism',
        rowCssClass: 'word-break-all',
      },
    ];
    this.organismsParam = {
      cssClass: 'color-table',
      id: 'Organisms',
      dataKey: 'value.FieldID',
      lazy: true,
      rowExpandMode: 'single',
      emptyGridMessage: 'No organisms have been added.',
      actionsRowFrozen: false,
      addText: 'Add Organism',
      editText: 'Add Organism',
      deleteText: 'organism',
      deleteTitle: 'organism?',
      tableHeight: '228px',
      heightPro: '228px',
    };
    this.sensitivitiesTable = [
      {
        tableHeader: { headerName: 'Lab Antimicrobial', headerCssClass: 'col-6', isMandatory: true },
        formControl: 'LabAntimicrobial',
        rowCssClass: 'word-break-all',
      },
      { tableHeader: { headerName: 'Sensitivity', headerCssClass: 'col-4' }, formControl: 'Sensitivity' },
    ];
    this.sensitivitiesParam = {
      cssClass: 'color-table',
      id: 'Sensitivities',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No lab antimicrobials have been added.',
      actionsRowFrozen: false,
      addText: 'Add Lab Antimicrobial',
      editText: 'Add Lab Antimicrobial',
      deleteText: 'lab antimicrobial',
      deleteTitle: 'lab antimicrobial?',
      tableHeight: '228px',
      heightPro: '228px',
    };
    this.antimicrobialsTable = [
      {
        tableHeader: { headerName: 'Antimicrobial', headerCssClass: 'col-3', isMandatory: true },
        formControl: 'Antimicrobial',
        rowCssClass: 'word-break-all',
      },
      { tableHeader: { headerName: 'Dose', headerCssClass: 'col-2' }, formControl: 'AntimicrobialDose' },
      { tableHeader: { headerName: 'Route', headerCssClass: 'col-2' }, formControl: 'AntimicrobialRoute' },
      { tableHeader: { headerName: 'Start Date', headerCssClass: 'col-2' }, formControl: 'DateAntimicrobialStarts' },
      { tableHeader: { headerName: 'End Date', headerCssClass: 'col-2' }, formControl: 'DateAntimicrobialStops' },
    ];
    this.antimicrobialsParam = {
      cssClass: 'color-table',
      id: 'Antimicrobials',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No antimicrobials have been added.',
      actionsRowFrozen: false,
      addText: 'Add Antimicrobial',
      editText: 'Add Antimicrobial',
      deleteText: 'antimicrobial',
      deleteTitle: 'antimicrobial?',
      tableHeight: '228px',
      heightPro: '228px',
    };
    this.isolationsTable = [
      {
        tableHeader: { headerName: 'Isolation Type', headerCssClass: 'col-6', isMandatory: true },
        formControl: 'IsolationType',
        rowCssClass: 'word-break-all',
      },
      { tableHeader: { headerName: 'Start Date', headerCssClass: 'col-2' }, formControl: 'DateIsolationStarts' },
      { tableHeader: { headerName: 'End Date', headerCssClass: 'col-2' }, formControl: 'DateIsolationStops' },
    ];
    this.isolationsParam = {
      cssClass: 'color-table',
      id: 'Isolations',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No isolation types have been added.',
      actionsRowFrozen: false,
      addText: 'Add Isolation Type',
      editText: 'Add Isolation Type',
      deleteText: 'isolation type',
      deleteTitle: 'isolation type?',
      tableHeight: '228px',
      heightPro: '228px',
    };
  }

  ngOnInit(): void {}

  ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  /** organismsForm — the organism master form array. */
  public get organismsForm(): UntypedFormArray {
    return this.theForm?.get('Organisms') as UntypedFormArray;
  }

  /** antimicrobialsForm — the antimicrobial form array. */
  public get antimicrobialsForm(): UntypedFormArray {
    return this.theForm?.get('Antimicrobials') as UntypedFormArray;
  }

  /** isolationsForm — the isolation type form array. */
  public get isolationsForm(): UntypedFormArray {
    return this.theForm?.get('Isolations') as UntypedFormArray;
  }

  /** sensitivitiesForm — the detail rows of the selected organism (null when nothing is selected). */
  public get sensitivitiesForm(): UntypedFormArray {
    if (this.selectedOrganismIndex < 0 || !this.organismsForm?.length) {
      return null;
    }
    return (this.organismsForm.at(this.selectedOrganismIndex) as UntypedFormGroup)?.get(
      'Sensitivities'
    ) as UntypedFormArray;
  }

  /** validationError surfaces the message for an invalid control. */
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  /** onOrganismExpanded tracks which organism owns the detail section (Q7 default: selected = expanded). */
  public onOrganismExpanded(state: { ID; Status }): void {
    this.organismsExpandedRow = state;
    this.selectedOrganismIndex = state?.Status ? state.ID : -1;
    this.cdRef.detectChanges();
  }

  /** onOrganismChanged clears the hidden microbiology-result link when the organism itself changes. */
  public onOrganismChanged(index: number): void {
    this.organismAssociationCleared.emit(index);
  }

  /** onSensitivityChanged clears the PARENT organism's result link when any sensitivity row changes. */
  public onSensitivityChanged(): void {
    if (this.selectedOrganismIndex >= 0) {
      this.organismAssociationCleared.emit(this.selectedOrganismIndex);
    }
  }

  /** addSensitivity appends a detail row to the selected organism. */
  public addSensitivity(): void {
    const arr = this.sensitivitiesForm;
    if (!arr) {
      return;
    }
    arr.push(this.rowBuilders.Sensitivities({ isNew: true }, arr.length));
    this.onSensitivityChanged();
  }
}
