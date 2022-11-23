import { Component, OnDestroy, OnInit } from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { FieldWrapper } from '@ngx-formly/core';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { FieldData, RulesService } from 'src/cm-services/core/rules.service';
import { Subscription } from 'rxjs';
import { isIOSDevice, Utilities } from '../../../classes/utilities';

/** component declarator for the Formly Date Time Wrapper component */
@Component({
  selector: 'formly-date-time-wrapper',
  template: `
    <ng-template #labelTooltip>
      <div class="container" style="word-break: break-word">
        <div class="row">
          {{ to.label | removeChars: ':' }}
        </div>
        <div class="row mt-2" *ngIf="to.helpText">
          <i>{{ to.helpText }}</i>
        </div>
      </div>
    </ng-template>
    <div class="form-group row horizontal-wrapper clearfix">
      <label
        [attr.for]="id"
        class="col-form-label col-12"
        *ngIf="to.label"
        [style.min-width]="calcWidth(fieldData.promptWidth)"
      >
        <div
          [class]="rulesService.getHelpTextClass(to)"
          [tooltip]="labelTooltip"
          [placement]="getTooltipPlacement()"
          [container]="getTooltipPlacement() === 'bottom' ? 'body' : ''"
          [triggers]="isIOSDevice() ? 'click' : 'hover'"
          [innerHTML]="to.label"
          class="col-form-label-span"
          [ngClass]="{
            required: to.required && to.hideRequiredMarker !== true,
            'pl-2': to.required && to.hideRequiredMarker !== true
          }"
        ></div>
      </label>
      <div [style.min-width]="calcWidth(fieldData.fieldWidth)" class="col-12">
        <ng-template #fieldComponent></ng-template>
      </div>
    </div>
    <div
      *ngIf="this.isErrorRowVisible()"
      class="row validation-row"
      [ngClass]="!fieldData.inGrid ? 'wrapper-validation' : ''"
    >
      <div class="col">
        <div class="row flex-nowrap">
          <div class="col-6">
            <span
              class="invalid-feedback formly-text-invalid d-block"
              *ngIf="
                ((this.dateFC && !this.dateFC.value) || (this.timeFC && !this.timeFC.value)) &&
                  !to.disabled &&
                  this.to.required &&
                  rulesService.validationDisplayStatus$ | async
              "
              >This field is required.
            </span>
            <span
              *ngIf="this.dateFC.value && !this.dateFC.valid && !to.disabled"
              class="invalid-feedback formly-text-invalid d-block"
            >
              <span *ngIf="hasError(this.dateFC)">{{ validationError(this.dateFC, '', false) }}</span>
            </span>
          </div>
          <div class="col-3" style="padding-left: 0px !important;">
            <span
              *ngIf="this.timeFC.value && !this.timeFC.valid && !to.disabled"
              class="invalid-feedback formly-text-invalid d-block"
              >Invalid Time.</span
            >
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .col-form-label {
        white-space: normal;
        padding-right: 2rem;
        word-break: break-word;
        max-width: 80%;
      }
      .col-form-label-span {
        display: block;
        white-space: normal;
        width: 100%;
      }
      :host(.custom-control-label) {
        color: blue;
      }

      .label-tool-tip {
        font-weight: bold;
        text-decoration: underline dashed;
        text-decoration-thickness: 1px;
        text-underline-offset: 1px;
      }

      .label-tool-tip:hover {
        color: grey;
      }

      .wrapper-validation {
        margin-top: -0.2rem;
      }

      .horizontal-wrapper {
        padding-left: 10px;
        margin-bottom: 0px;
        margin-top: 10px;
      }
    `,
  ],
})
export class DateTimeWrapperComponent extends FieldWrapper implements OnInit, OnDestroy {
  /** Time formcontrol of formly date time component */
  timeFC;
  /** Date formcontrol of formly date time component */
  dateFC;
  /** Form time id of formly date time component */
  formTimeID;
  /** Form date id of formly date time component */
  formDateID;
  /** Checks if is in group */
  isInGroup;

  isIOSDevice = isIOSDevice;

  /** validation error */
  public validationError = Utilities.validationError;
  /** has error */
  public hasError = Utilities.hasError;
  /** Constructor for current instance
   * @param rulesService is the rules service which contains the rules logic for conditional and calculated fields
   * @param fieldRulesService is the instance of Field Rules Service
   */
  constructor(public rulesService: RulesService, public fieldRulesService: FieldRulesService) {
    super();
  }
  /** Field data of formly text component */
  fieldData: FieldData;
  private validationDisplayStatus: boolean;
  private displaySubscription: Subscription;

  /**
   * on init
   */
  ngOnInit() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const field: any = this.field;
    this.fieldData = field.data;
    setTimeout(() => {
      this.formTimeID = `dt-${this.field.key}-time`;
      this.formDateID = `dt-${this.field.key}-date`;
      const formParent = this.field.formControl.parent as UntypedFormGroup;
      this.timeFC = formParent && formParent.get(this.formTimeID);
      this.dateFC = formParent && formParent.get(this.formDateID);
      this.isInGroup = field.data.inGroup;
    }, 500);
    this.fieldRulesService.showHideFieldRulesIcon(this.fieldData);

    this.displaySubscription = this.rulesService.validationDisplayStatus$.subscribe((value) => {
      this.validationDisplayStatus = value;
    });
  }

  ngOnDestroy() {
    if (this.displaySubscription) {
      this.displaySubscription.unsubscribe();
    }
  }

  public isErrorRowVisible(): boolean {
    if (
      (this.dateFC?.value && !this.dateFC.valid && !this.to.disabled) ||
      (this.timeFC?.value && !this.timeFC.valid && !this.to.disabled)
    ) {
      return true;
    }
    if (
      ((this.dateFC && !this.dateFC.value) || (this.timeFC && !this.timeFC.value)) &&
      !this.to.disabled &&
      this.validationDisplayStatus &&
      this.to.required
    ) {
      return true;
    }

    return false;
  }

  private tooltipPosition: string;

  /**return the tooltip placement */
  public getTooltipPlacement() {
    if (!this.tooltipPosition) {
      this.tooltipPosition = this.rulesService.getTooltipPlacement(this.field?.key as string);
    }
    return this.tooltipPosition;
  }

  /**
   * calculate and restrict the width in case of multi column layout
   * @param elementWidth - prompt/field width
   * @returns width in px
   */
  public calcWidth(elementWidth: string): string {
    return this.fieldData?.field?.Column === 0
      ? this.fieldData.promptWidth
      : `${Math.min(280, parseInt(elementWidth))}px`;
  }
}
