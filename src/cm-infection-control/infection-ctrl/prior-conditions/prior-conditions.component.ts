import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { AbstractControl, ReactiveFormsModule, UntypedFormArray } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { CommonModule } from '@angular/common';
import { BsModalService } from 'ngx-bootstrap/modal';
import { InfectionControl } from 'projects/cm-midas-api';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';

/** Prior Conditions / Tests tab of the Infection Control form. */
@Component({
  standalone: true,
  selector: 'cm-infection-prior-conditions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './prior-conditions.component.html',
  styleUrls: ['./prior-conditions.component.scss'],
})
export class InfectionPriorConditionsComponent
  extends MidasTabComponent<InfectionControl>
  implements OnInit, OnDestroy
{
  private readonly cdRef = inject(ChangeDetectorRef);
  private readonly preopGridRef = viewChild<GridComponent>('preopGridRef');

  /** expanded-row state for the Preop Antimicrobial grid */
  public readonly preopExpandedRow = input<{ ID; Status }>({ ID: -1, Status: false });
  /** seed rows for the three multi-select dictionaries, owned by the parent */
  public readonly multiSelect = input<{ RiskFactors; Diagnostics; Implants }>({
    RiskFactors: [],
    Diagnostics: [],
    Implants: [],
  });

  public preopTable: Array<customTable> = [];
  public preopParam: pTableParameters;

  constructor() {
    super(inject(BsModalService));
    this.setupGridMenuUpdates();
    this.preopTable = [
      {
        tableHeader: { headerName: 'Antimicrobial', headerCssClass: 'col-3', isMandatory: true },
        formControl: 'PreopAntimicrobial',
        rowCssClass: 'word-break-all',
      },
      { tableHeader: { headerName: 'Dose', headerCssClass: 'col-2' }, formControl: 'PreopAntimicrobialDose' },
      { tableHeader: { headerName: 'Route', headerCssClass: 'col-2' }, formControl: 'PreopAntimicrobialRoute' },
      {
        tableHeader: { headerName: 'Date given', headerCssClass: 'col-2' },
        formControl: 'PreopAntimicrobialDateGiven',
      },
      {
        tableHeader: { headerName: 'Time given', headerCssClass: 'col-2' },
        formControl: 'PreopAntimicrobialTimeGiven',
      },
    ];
    this.preopParam = {
      cssClass: 'color-table',
      id: 'PreopAntimicrobials',
      dataKey: 'value.FieldID',
      lazy: true,
      emptyGridMessage: 'No antimicrobials have been added.',
      actionsRowFrozen: false,
      addText: 'Add Antimicrobial',
      editText: 'Add Antimicrobial',
      deleteText: 'antimicrobial',
      deleteTitle: 'antimicrobial?',
      isExpandInError: true,
      tableHeight: '228px',
      heightPro: '228px',
    };
  }

  ngOnInit(): void {}

  ngOnDestroy(): void {
    super.ngOnDestroy();
  }

  /** preopForm — the Preop Antimicrobial form array. */
  public get preopForm(): UntypedFormArray {
    return this.theForm?.get('PreopAntimicrobials') as UntypedFormArray;
  }

  /** validationError surfaces the message for an invalid control. */
  public validationError(field: AbstractControl): string | boolean {
    return Utilities.validationError(field);
  }

  /** detect forces a change-detection pass after a multi-select edit. */
  public detect(): void {
    this.cdRef.detectChanges();
  }

  /** Sets up effect to refresh grid context menu on value changes */
  private setupGridMenuUpdates(): void {
    effect(
      (onCleanup) => {
        const arr = this.preopForm;
        if (!arr) return;
        const sub = arr.valueChanges.subscribe(() => {
          this.preopGridRef()?.setDefaultMenuItems();
        });
        onCleanup(() => sub.unsubscribe());
      },
      { allowSignalWrites: true }
    );
  }
}
