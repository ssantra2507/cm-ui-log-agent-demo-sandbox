import { AfterViewInit, Component, OnDestroy, OnInit } from '@angular/core';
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
          {{ to.label | removeChars : ':' }}
        </div>
        <div class="row mt-2" *ngIf="to?.helpText">
          <i>{{ to?.helpText }}</i>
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
          [tooltip]="to?.helpText !== '' ? '' : labelTooltip"
          [placement]="getTooltipPlacement()"
          [container]="getTooltipPlacement() === 'top' ? 'horizontal-wrapper' : 'bhorizontal-wrapper'"
          [triggers]="isIOSDevice() ? 'click' : 'hover'"
          [innerHTML]="to.label"
          class="col-form-label-span"
          [ngClass]="{
            required: to.required && to.hideRequiredMarker !== true,
            'ps-2': to.required && to.hideRequiredMarker !== true
          }"
        ></div>
        <sympl-icon
          *ngIf="to?.helpText !== ''"
          name="si-info-outline"
          size="sm"
          class="ml-2 mt-1"
          [tooltip]="to?.helpText !== '' ? labelTooltip : ''"
          [container]="getTooltipPlacement() === 'top' ? 'horizontal-wrapper' : 'bhorizontal-wrapper'"
          [placement]="getTooltipPlacement()"
          [triggers]="isIOSDevice() ? 'click' : 'hover'"
        >
        </sympl-icon>
      </label>
      <div
        [style.min-width]="calcWidth(fieldData.fieldWidth)"
        class="col-12"
        [ngClass]="{ 'no-prompt': to.label === '' }"
      >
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
              class="invalid-feedback ps-3 text-invalid d-block"
              *ngIf="
                ((this.dateFC && !this.dateFC.value) || (this.timeFC && !this.timeFC.value)) &&
                !to.disabled &&
                this.to.required &&
                !hasError(this.dateFC) &&
                validationDisplayStatus
              "
              >This field is required.
            </span>
            <span
              *ngIf="this.dateFC.value && !this.dateFC.valid && !to.disabled"
              class="invalid-feedback ps-2 text-invalid d-block"
            >
              <span *ngIf="hasError(this.dateFC)">{{ validationError(this.dateFC, '', false) }}</span>
            </span>
          </div>
          <div class="col-6 align-error">
            <span
              *ngIf="this.timeFC.value && !this.timeFC.valid && !to.disabled"
              class="invalid-feedback ps-2 text-invalid d-block"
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
        display: flex;
      }
      .col-form-label-span {
        display: block;
        white-space: normal;
        width: fit-content;
      }
      :host(.custom-control-label) {
        color: blue;
      }

      .no-prompt {
        padding-top: calc(0.375rem + 1px);
      }

      .label-tool-tip {
        font-weight: bold;
        text-decoration-thickness: 1px;
        text-underline-offset: 1px;
      }

      .wrapper-validation {
        margin-top: -0.2rem;
      }

      .horizontal-wrapper {
        padding-left: 10px;
        margin-bottom: 0px;
      }
      .align-error {
        padding-left: 0px !important;
        margin-left: 0.5rem;
      }
      .imp-label.fa {
        color: #0047ba;
        padding-left: 5px;
      }
    `,
  ],
})
export class DateTimeWrapperComponent extends FieldWrapper implements OnInit, AfterViewInit, OnDestroy {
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
    this.displaySubscription = this.rulesService.validationDisplayStatus$.subscribe((value) => {
      this.validationDisplayStatus = value;
    });
  }

  ngAfterViewInit() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const field = this.field as any;
    this.fieldData = field.data;
    this.formTimeID = `dt-${this.field.key}-time`;
    this.formDateID = `dt-${this.field.key}-date`;
    const formParent = this.field.formControl.parent as UntypedFormGroup;
    this.timeFC = formParent && formParent.get(this.formTimeID);
    this.dateFC = formParent && formParent.get(this.formDateID);
    this.isInGroup = this.fieldData.inGroup;
    this.fieldRulesService.showHideFieldRulesIcon(this.fieldData);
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
      //if any control has helpText and it is not empty then tooltip position will be on right side.
      if (this.to?.helpText !== '') {
        return (this.tooltipPosition = 'right');
      }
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
