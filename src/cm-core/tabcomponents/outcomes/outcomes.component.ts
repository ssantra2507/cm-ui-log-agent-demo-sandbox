import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, ChangeDetectionStrategy } from '@angular/core';
import { UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { CMValidators } from 'src/cm-core/classes/validators';
import { PatientRelationsEvent, RiskEvent } from 'src/cm-model/public-api';
import { UIControlComponentService } from 'src/cm-services/core/UIControlComponent.service';
import { DictLookupAndLookupResults } from '../../classes/dictionaries';
import { MidasTabComponent } from '../../classes/tab-component';
import { hasValue, Utilities } from '../../classes/utilities';

/** component declarator for the Outcomes Tab on the Risk Event form */
@Component({
  standalone: false,
  selector: 'cm-tab-outcomes',
  templateUrl: './outcomes.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./outcomes.component.scss'],
})

/** Outcomes Component class declaration for the Outcomes component on the Form */
export class OutcomesComponent
  extends MidasTabComponent<PatientRelationsEvent | RiskEvent>
  implements OnInit, OnChanges
{
  /** interventions data object */
  @Input() interventions: DictLookupAndLookupResults;
  /** Used to determine the outcome Dictionary since Patient Relations uses a custom one.. */
  @Input() outcomeDictionary = 'Outcomes';
  /** Used to disable form by user permissions. */
  @Input() disableOutcomesForm: boolean;
  /** Used to View more/less button toggle */
  @Input() isOutcomesTabBtnClicked: boolean;
  /** Used to store isOutcomesTabBtnClicked status */
  @Output() toggleViewMoreLessBtn = new EventEmitter<Boolean>();

  customValidators = new CMValidators();
  /** empty template data object for the outcomes.  This is used in the multiple dictionary control */
  outcomeTemplate = { Outcome: [''], OutcomeName: '' };
  /** empty template data object for the interventions.  This is used in the custom control */
  interventionTemplate = {
    Intervention: [{ OID: 0, Code: '', Name: '' }, this.customValidators.conditionallyRequired()],
    InterventionDate: ['', [this.customValidators.dateSyntaxValidator()]],
  };
  /** Error message for intervention date */
  interventionError = '';

  /** hasValue component function: allow imported function to run from HTML Template. */
  hasValue = hasValue;
  /** Default number of rows for grid */
  public intialNumofRows = 4;
  /** outcomes grid length */
  public outcomesTypeGridLength: number;

  /** class constructor */
  constructor(modalService: BsModalService, protected uiControlComponentService: UIControlComponentService) {
    super(modalService, uiControlComponentService);
  }

  /** Intialization of component */
  ngOnInit(): void {
    this.setDateInterventionCurrentRow(0);
  }

  /**
   * on changes
   * @param changes changes detection
   */
  ngOnChanges(changes: SimpleChanges) {
    if (changes?.submittedInvalid) {
      const fa = this.getControls(this.theForm, 'Interventions');
      if (fa) {
        const item = fa[0] as UntypedFormGroup;
        this.errorCheckInterventions(item, this.interventionTemplate);
      }
    }
  }
  /** interventionDateValidationError sets the validation error text for the interventionDate field if there is an error
   * @param index The index of the intervention array for the intervention object.
   * @returns boolean Return Value indicates whether or not there is an error.
   */
  interventionDateValidationError(index: number) {
    const control = this.getControls(this.theForm, 'Interventions')[index].get('InterventionDate');
    const errorMsg = Utilities.validationError(control);
    if (errorMsg) {
      this.interventionError = errorMsg as string;
      return true;
    } else {
      this.interventionError = '';
      return false;
    }
  }

  /** error Check for Intervention Data */
  errorCheckInterventions(item: UntypedFormGroup, itemTemplate) {
    item.updateValueAndValidity();
    item.get('Intervention').updateValueAndValidity();
    item.get('InterventionDate').updateValueAndValidity();

    // This needs to change to investigate the entire array.
    const int: UntypedFormArray = this.theForm.get('Interventions') as UntypedFormArray;
    let msg = '';
    for (let i = 0; i < int.length; i++) {
      // process one row at a time; exit after a single invalid item if dates, if other then build invalid characters.
      const interventionDate = int.controls[i].get('InterventionDate');

      if (this.hasError(interventionDate)) {
        msg = this.validationError(interventionDate) as string;
        break;
      }
      if (int.controls[i].get('Intervention').hasError('conditionallyRequired') && this.submittedInvalid) {
        msg = 'Intervention is required when the row has data';
        break;
      }
    }

    this.interventionError = msg;
    this.fillLastItem(item, itemTemplate);
  }

  /** View more or less button toggle */
  public toggleViewMoreLessButton(): void {
    this.isOutcomesTabBtnClicked = !this.isOutcomesTabBtnClicked;
    this.toggleViewMoreLessBtn.emit(this.isOutcomesTabBtnClicked);
  }

  /** Setting gridlength for viewmore and viewless */
  public setOutcomesGridLength(): void {
    const ref: UntypedFormArray = this.theForm.get('Interventions') as UntypedFormArray;
    this.outcomesTypeGridLength = ref.length;
    if (this.isOutcomesTabBtnClicked && this.outcomesTypeGridLength === this.intialNumofRows) {
      this.isOutcomesTabBtnClicked = false;
      this.toggleViewMoreLessBtn.emit(this.isOutcomesTabBtnClicked);
    }
  }

  /** Setting current row
   * @param selectedRowIndex for current row selected
   */
  public setDateInterventionCurrentRow(selectedRowIndex: number): void {
    this.currentRow = selectedRowIndex;
  }
}
