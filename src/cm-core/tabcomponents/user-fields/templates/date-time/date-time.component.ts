import { AfterViewInit, Component, DoCheck, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormGroup, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { RulesService } from 'src/cm-services/core/rules.service';
import { filter } from 'rxjs';
import { Utilities } from 'src/cm-core/classes/utilities';
import { FormlyBaseComponent } from '../formly-base.component';

/** Component declaration for FormlyDateTimeComponent */
@Component({
  standalone: false,
  selector: 'user-fields-date-time',
  template: `
    @if (!isLoading) {
    <div class="col">
      <div class="row flex-nowrap mx-0" [ngStyle]="{ width: getFieldWidthValue(fieldData) }">
        <div
          class="col-6 form-icon-wrapper cmdatestyles ps-0"
          [ngClass]="{ 'pe-0': $safeNavigationMigration(fieldData?.inGrid), 'pe-2': !fieldData?.inGrid }"
        >
          <cm-date
            id="{{ field.id }}-date"
            [attr.grid-name]="gridName"
            [attr.grid-field-name]="fieldID"
            [formControl]="dateFC"
            name="date"
            (changed)="setParentFC(); markAsDirtyOnChange(); onChange()"
            (onfocus)="hasFocus('date')"
            (onblur)="hasBlur('date'); onChange()"
            [disabled]="this.to.disabled"
            [cmclass]="
              checkDateValidation(rulesService.validationDisplayStatus$ | async)
                ? 'form-icon-field-invalid'
                : 'form-icon-field'
            "
          >
          </cm-date>
          <!-- AB#1737699: no save-click gate here — clikedsaveForm and validationDisplayStatus$.value are
               set true together by every Save handler, so gating on both suppressed every error type
               (not just required) right after Save, the exact bug this exclusion was meant to fix. -->
          @if (dateFC.status === 'INVALID' && !fieldData.inGrid && !dateFC.errors?.required) {
          <span class="text-invalid">
            {{ validationError(dateFC, '', false) }}
          </span>
          }
        </div>
        <div
          class="col-3 form-icon-wrapper pe-0 cmtimestyles"
          [ngClass]="{ 'ps-2': fieldData.inGrid, 'ps-0': !fieldData.inGrid }"
        >
          <cm-time
            id="{{ field.id }}-time"
            [attr.grid-name]="gridName"
            [attr.grid-field-name]="fieldID"
            [formControl]="timeFC"
            name="time"
            [value]="time"
            (changed)="setParentFC(); markAsDirtyOnChange(); onChange()"
            (onfocus)="hasFocus('time')"
            (onblur)="hasBlur('time'); onChange()"
            [disabled]="this.to.disabled"
            [cmclass]="
              ((rulesService.validationDisplayStatus$ | async) || timeFC.value?.length > 0) &&
              timeFC.status === 'INVALID'
                ? 'form-icon-field-invalid'
                : 'form-icon-field'
            "
          >
          </cm-time>
          <!-- AB#1737699: no save-click gate here — see the matching comment on the date span above. -->
          @if (timeFC.status === 'INVALID' && !fieldData.inGrid && !timeFC.errors?.required) {
          <span class="text-invalid">
            {{ validationError(timeFC, '', false) }}
          </span>
          } @if (!fieldData.inGrid) {
          <div class="field-icons-overlay ps-3">
            <cm-common-icons [to]="to" [field]="field"></cm-common-icons>
          </div>
          }
        </div>
      </div>
    </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [
    `
      .cmtimestyles {
        min-width: 6.25rem;
      }

      .cmdatestyles {
        min-width: 8.4375rem;
      }

      .form-icon-wrapper {
        position: relative;
        contain: layout;
      }

      .field-icons-overlay {
        position: absolute;
        left: 100%;
        top: 0;
        display: flex;
        align-items: flex-start;
        white-space: nowrap;
      }
    `,
  ],
})

/** Export Class FormlyDateTimeComponent */
export class FormlyDateTimeComponent extends FormlyBaseComponent implements OnInit, DoCheck, AfterViewInit {
  /** validation error */
  public validationError = Utilities.validationError;
  clikedsaveForm: boolean = false;
  gridName: string = '';
  /** Time formcontrol of formly date time component */
  private timeFC: UntypedFormControl;
  /** Date formcontrol of formly date time component */
  private dateFC: UntypedFormControl;
  /** Form time id of formly date time component */
  private formTimeID: string;
  /** Form date id of formly date time component */
  private formDateID: string;
  /** Determines whether data is still loading */
  public isLoading = true;
  showDateError = false;
  protected formParent: FormGroup;

  /** constructor for the date/time component
   * @param customValidators - CMValidators, Custom Validation class for Care Management
   * @param rulesService Instance of Rules Service
   */
  constructor(protected customValidators: CMValidators, public rulesService: RulesService) {
    super();
  }
  ngDoCheck(): void {
    //when control become visible after Invisble in case of grid it's taking some time for formParent to be instantiated
    this.formParent = this.field?.formControl?.parent as UntypedFormGroup;
    //Add the timeFC and dateFC to the parent formgroup once formParent is not null
    if (this.formParent) {
      this.formParent.controls[this.formTimeID] = this.timeFC;
      this.formParent.controls[this.formDateID] = this.dateFC;
    }
  }

  /** Component initialization, currently just logging context */
  ngOnInit() {
    this.formTimeID = `dt-${this.field.key}-time`;
    this.formDateID = `dt-${this.field.key}-date`;
    this.gridName = this.fieldData?.inGrid ? this.fieldData?.parentFieldID : '';
    this.timeFC = new UntypedFormControl({ disabled: this.to?.disabled, value: '' }, this.getTimeValidators());
    this.dateFC = new UntypedFormControl({ disabled: this.to?.disabled, value: '' }, this.getDateValidators());

    this.subSink.sink = this.field.formControl.valueChanges.subscribe((val) => {
      if (this.field.formControl.value) {
        this.computeDateTimeValues(this.field.formControl);
      }
      if (!val) {
        if (this.dateFC) {
          this.dateFC.setValue(null);
        }
        if (this.timeFC) {
          this.timeFC.setValue(null);
        }
        if (this.field?.formControl?.value) {
          this.field?.formControl?.setValue(null);
        }
      }
    });

    if (this.field.formControl.value) {
      const strArray = this.field.formControl.value.split('#');
      if (strArray?.length > 0 && strArray[0]) {
        this.dateFC.setValue(strArray[0]);
      }
      if (strArray?.length > 1 && strArray[1]) {
        this.timeFC.setValue(strArray[1]);
      }
    }

    if (this.field.formControl.value) {
      this.computeDateTimeValues(this.field.formControl);
    }
    this.isLoading = false;

    this.subSink.sink = this.rulesService.mandatoryStatusChange$
      .pipe(filter((fieldID) => fieldID === this.fieldID))
      .subscribe(() => {
        if (!this.fieldData?.inGrid) {
          Utilities.markRequired(this.dateFC, this.model, this.fieldID);
          Utilities.markRequired(this.timeFC, this.model, this.fieldID);
        }
      });

    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe((data) => {
      this.clikedsaveForm = data;
      if (!this.fieldData?.inGrid) {
        Utilities.markRequired(this.dateFC, this.model, this.fieldID);
        Utilities.markRequired(this.timeFC, this.model, this.fieldID);
      }
    });
  }

  ngAfterViewInit() {
    setTimeout(() => {
      if (this.field?.validators?.validation) {
        this.dateFC.addValidators(this.getDateValidators());
        this.dateFC.updateValueAndValidity();

        this.timeFC.addValidators(this.getTimeValidators());
        this.timeFC.updateValueAndValidity();
      }
    });
  }

  /**
   * Returns validators for date field
   */
  getDateValidators() {
    return this.to.required &&
      this.to.hideRequiredMarker !== true &&
      !this.field.data.inGrid &&
      this.field.data.fieldType === 'CombinedDateTime'
      ? [this.customValidators.dateSyntaxValidator(), Validators.required]
      : [this.customValidators.dateSyntaxValidator()];
  }

  /**
   * Returns validators for time field
   */
  getTimeValidators() {
    return this.to.required &&
      this.to.hideRequiredMarker !== true &&
      !this.field.data.inGrid &&
      this.field.data.fieldType === 'CombinedDateTime'
      ? [this.customValidators.validateTime(), Validators.required]
      : [this.customValidators.validateTime()];
  }

  /** Sets parent formcontrol if either child formcontrol is changed */
  setParentFC() {
    let tempVal = null;
    if (this.dateFC?.value && this.timeFC?.value) {
      tempVal = `${this.dateFC.value}#${this.timeFC.value}`;
    } else if (this.dateFC?.value) {
      tempVal = `${this.dateFC.value}`;
    } else if (this.timeFC?.value) {
      tempVal = `#${this.timeFC.value}`;
    }
    this.field?.formControl?.setValue(tempVal);
  }

  /**
   * Determines which input has focus
   * resolves issue with the x button displaying on both inputs at the same time.
   * @param item that has focus
   */
  hasFocus(item) {
    if (item === 'date') {
      document.getElementById(`${this.field.id}-time`).children[1].classList.add('display-none');
      this.showDateError = true;
    } else if (item === 'time') {
      document.getElementById(`${this.field.id}-date`).children[1].classList.add('display-none');
    }
  }

  /**
   * Triggers when input is blurred
   * resolves issue with the x button displaying on both inputs at the same time.
   * @param item that is blurred
   */
  hasBlur(item) {
    if (item === 'date') {
      document.getElementById(`${this.field.id}-time`).children[1].classList.remove('display-none');
    } else if (item === 'time') {
      document.getElementById(`${this.field.id}-date`).children[1].classList.remove('display-none');
    }
  }

  /**
   * Checking date validations
   * @param validationDisplayStatus
   * @returns boolean
   */
  public checkDateValidation(validationDisplayStatus: boolean): boolean {
    let isDisplayValidation = false;
    if ((validationDisplayStatus || this.dateFC?.value) && this.dateFC?.status === 'INVALID') {
      isDisplayValidation = true;
    }

    if (this.fieldData.inGrid && this.dateFC?.errors?.yearTooHigh) {
      isDisplayValidation = true;
    }

    if (
      this.fieldData.inGrid &&
      this.field?.formControl?.errors?.required &&
      (this.showDateError || validationDisplayStatus)
    ) {
      isDisplayValidation = true;
    }
    return isDisplayValidation;
  }

  markAsDirtyOnChange() {
    const fa = this.field.formControl;
    fa.markAsTouched();
    fa.markAsDirty();
  }

  computeDateTimeValues(dateTimeControl) {
    const strArray = dateTimeControl.value.split('#');
    if (strArray?.length > 0 && strArray[0]) {
      this.dateFC.setValue(strArray[0]);
    }
    if (strArray?.length > 1 && strArray[1]) {
      this.timeFC.setValue(strArray[1]);
    }
  }

  /** triggers a rule action if field has a change watch on it. */
  onChange() {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key, this.gridName);
    }
  }
}
