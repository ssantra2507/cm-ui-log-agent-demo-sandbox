import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Utilities } from 'src/cm-core/classes/utilities';
import { RulesService } from 'src/cm-services/core/rules.service';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { filter } from 'rxjs';
import { FormlyBaseComponent } from '../formly-base.component';

/** Formly text field component delaration */
@Component({
  standalone: false,
  selector: 'formly-field-custom-text',
  template: `
    <div class="col">
      <div class="row flex-nowrap" [ngStyle]="{ width: getFieldWidthValue(fieldData) }">
        <div class="col form-icon-wrapper" [ngClass]="{ 'pe-1': !fieldData.inGrid }">
          <cm-text
            [formControl]="formControl"
            [cmclass]="
              ((rulesService.validationDisplayStatus$ | async) || formControl.value) && formControl.status === 'INVALID'
                ? 'form-icon-field-invalid'
                : ''
            "
            [name]="fieldID"
            [attr.grid-field-name]="fieldID"
            [attr.grid-name]="gridName"
            [type]="to.type"
            [placeholder]="to.placeholder"
            (onblur)="onChange(); onBlurField()"
            (cleared)="onChange()"
            (changed)="onChange()"
            [maxlength]="
              this.fieldData?.field?.MaxLength > 0
                ? $safeNavigationMigration(this.fieldData?.field?.MaxLength)
                : gridName.length > 0 || this.fieldData?.fieldType === 'TextSingle'
                ? 60
                : ''
            "
            [disabled]="to.disabled"
            [currency]="this.fieldData && this.fieldData.isCurrency ? true : false"
          ></cm-text>
          <!-- AB#1737699: no save-click gate here — clikedsaveForm and validationDisplayStatus$.value are
               set true together by every Save handler, so gating on both suppressed every error type
               (not just required) right after Save, the exact bug this exclusion was meant to fix. -->
          @if ( formControl?.invalid && !this.fieldData?.inGrid && formControl?.touched &&
          !formControl?.errors?.required ) {
          <span class="text-invalid">
            {{ validationError(formControl, '', false) }}
          </span>
          } @if (!fieldData.inGrid && shouldShowIcons()) {
          <div class="field-icons-overlay">
            <cm-common-icons [to]="to" [field]="field"></cm-common-icons>
          </div>
          }
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [
    `
      .required {
        display: none;
      }
      .not-required {
        padding-top: 8px;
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

/** Export Class for FormlyTextComponent */
export class FormlyTextComponent extends FormlyBaseComponent implements OnInit {
  /** validation error */
  public validationError = Utilities.validationError;
  /** name of grid */
  gridName: string = '';
  clikedsaveForm: boolean = false;
  /**
   * Latest `FieldRulesService.showRules$` value, read by `shouldShowIcons()`.
   *
   * Held here, from one subscription opened in `ngOnInit`, because `shouldShowIcons()` is a template
   * binding: it used to subscribe on every call, so every change-detection pass added one never-released
   * subscriber per text field to a root `BehaviorSubject`. With a 1000-field form that grew the heap by
   * hundreds of MB on every Form Definition preview, and none of it was reclaimed on close.
   */
  private showRuleIcon = false;
  /** Constructor for current instance
   * @param rulesService is the rules service which contains the rules logic for conditional and calculated fields
   * @param fieldRulesService is the instance of Field Rules Service
   */
  constructor(
    public rulesService: RulesService,
    public fieldRulesService: FieldRulesService
  ) {
    super();
  }
  /** OnInit  */
  ngOnInit() {
    this.gridName = this.fieldData?.inGrid ? this.fieldData?.parentFieldID : '';
    this.subSink.sink = this.rulesService.formsaveclickedStatus.subscribe((data) => {
      this.clikedsaveForm = data;
      if (!this.fieldData?.inGrid) Utilities.markRequired(this.formControl, this.model, this.fieldID);
    });

    this.subSink.sink = this.rulesService.mandatoryStatusChange$
      .pipe(filter((fieldID) => fieldID === this.fieldID))
      .subscribe(() => {
        if (!this.fieldData?.inGrid) Utilities.markRequired(this.formControl, this.model, this.fieldID);
      });

    // `showRules$` is a BehaviorSubject, so this lands the current value synchronously, before the
    // first render reads `shouldShowIcons()`. Released with the rest of `subSink` in `ngOnDestroy`.
    this.subSink.sink = this.fieldRulesService.showRules$.subscribe((show) => (this.showRuleIcon = show));
  }

  /** triggers a rule action if field has a change watch on it. */
  onChange() {
    if (this.fieldData?.onChange) {
      this.fieldData.onChange(this.field.key, this.gridName);
    }
  }

  /** triggers an optional field-specific blur callback, distinct from onChange which also
   *  fires on every keystroke — use this for behavior that must only run when the field loses focus. */
  onBlurField() {
    if (this.fieldData?.onBlur) {
      this.fieldData.onBlur(this.field.key, this.gridName);
    }
  }

  /** Checks if any icon should be displayed */
  public shouldShowIcons(): boolean {
    const hasHelpText = !this.field?.data?.inGrid && this.to && !this.to.label && !!this.to?.helpText;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hasLegacyHelpText = !this.field?.data && !!(this.field as any)?.HelpText;
    return hasHelpText || hasLegacyHelpText || this.showRuleIcon;
  }
}
