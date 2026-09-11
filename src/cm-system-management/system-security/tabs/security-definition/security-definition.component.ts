import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, ViewEncapsulation, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { CoreService, FieldHelp, MidasPlusProduct, SecurityDefn } from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { PopoverModule } from 'ngx-bootstrap/popover';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { SECURITY_DEFINITION_CONTROLS, SECURITY_DEFINITION_GROUP_ERRORS } from './security-definition.validators';
import { SecurityDefinitionTestIds } from './security-definition.testids';
import { isIOSDevice } from 'src/cm-core/classes/utilities';

/**
 * Tab 1 of System Security — the system-wide password and login parameters (legacy
 * `SecurityDefn.vb`, function code `SD`).
 *
 * Renders and validates only its own slice: `theForm` is the parent's `SecurityDefinition`
 * sub-group. It owns nothing global — no loading, no locking, no saving, no tab state. This tab
 * never locks (legacy has no `HandleLockInfo` call and `ServerClasses.SecurityDefn` carries no
 * `LockID`/`LockMessage`), so it also has no message bar; `isInquiry` here means "the user holds
 * `SD` in inquiry only", not "some other tab is locked".
 */
@Component({
  selector: 'cm-security-definition',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './security-definition.component.html',
  styleUrls: ['./security-definition.component.scss'],
  // AlloyFormsModule provides BooleanValueAccessorDirective (selector: sympl-check-box) so
  // <sympl-check-box formControlName="..."> binds two-way and marks the control dirty (CF-003).
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule, PopoverModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SecurityDefinitionComponent extends MidasTabComponent<SecurityDefn> {
  readonly testIds = SecurityDefinitionTestIds;
  readonly asterisksMessage = 'Asterisks indicate required fields.';

  /** Control names, shared with the validators so one set of names serves both. */
  readonly controls = SECURITY_DEFINITION_CONTROLS;
  protected isTabDevice: boolean = false;
  /**
   * Maps VB control names (as returned by FieldHelpGet) to Angular reactive-form control names.
   * The VB class name is `SecurityDefn`, function code is `SD`.
   */
  private static readonly VB_TO_CONTROL: Readonly<Record<string, string>> = {
    txtMinChar: SECURITY_DEFINITION_CONTROLS.minNumberChars,
    txtMaxChar: SECURITY_DEFINITION_CONTROLS.maxNumberChars,
    txtPasswordExpires: SECURITY_DEFINITION_CONTROLS.daysUntilPasswordExpires,
    txtPasswordChange: SECURITY_DEFINITION_CONTROLS.daysUntilPasswordCanChange,
    txtPasswordHistory: SECURITY_DEFINITION_CONTROLS.numberPasswordsInHistory,
    txtGraceLogins: SECURITY_DEFINITION_CONTROLS.numberGraceLogins,
    txtPasswordAttempts: SECURITY_DEFINITION_CONTROLS.numberPasswordAttempts,
    chkComplexPasswords: SECURITY_DEFINITION_CONTROLS.requireComplexPasswords,
    chkDisplayLastLogin: SECURITY_DEFINITION_CONTROLS.displayDateLastSuccessfulLogin,
  };

  fieldInfo: Record<string, string> = {};

  /**
   * The **target** labels. These are the strings interpolated into the mandatory message, per
   * divergence D-23: legacy interpolates its own designer label
   * (`MandatoryValidator.vb:239-241`), so relabelling the field necessarily relabels the message.
   * Field 7 is the one that visibly moves — legacy's label is *"Number of login failures allowed:"*
   * while its hardcoded V4 range message says *"Number of Password Attempts"*; the target label is
   * *"Number of password attempts"*, so the mandatory message follows the label and V4's own text
   * stays verbatim.
   */
  readonly labels: Readonly<Record<string, string>> = {
    [SECURITY_DEFINITION_CONTROLS.minNumberChars]: 'Minimum number of characters in password',
    [SECURITY_DEFINITION_CONTROLS.maxNumberChars]: 'Maximum number of characters in password',
    [SECURITY_DEFINITION_CONTROLS.daysUntilPasswordCanChange]: 'Days until password can change',
    [SECURITY_DEFINITION_CONTROLS.daysUntilPasswordExpires]: 'Days until password expires',
    [SECURITY_DEFINITION_CONTROLS.numberPasswordsInHistory]: 'Number of passwords in history',
    [SECURITY_DEFINITION_CONTROLS.numberGraceLogins]: 'Number of grace logins',
    [SECURITY_DEFINITION_CONTROLS.numberPasswordAttempts]: 'Number of login failures allowed',
  };

  constructor(protected modalService: BsModalService) {
    super(modalService);
    this.isTabDevice = isIOSDevice();
    const destroyRef = inject(DestroyRef);
    // Both services must be resolved here, synchronously during construction — `inject()` throws
    // NG0203 if called later from inside an async `.subscribe()` callback, which is exactly where
    // the second one (HelpService) is needed, once the first call's response names the function.
    const coreService = inject(CoreService);
    const helpService = inject(HelpService);
    // Legacy passes FuncDef.FunctionText (the display name, not the code) to FieldHelpGet.
    // Resolve it first, then fetch field-level help with the correct name.
    coreService
      .getFunctionDefn('SD')
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe({
        next: (funcDef) => {
          const functionText = funcDef?.FunctionText;
          if (!functionText) return;
          helpService
            .getTopicMapIDMultiple(functionText, 'SecurityDefn', MidasPlusProduct.CareMgmt)
            .pipe(takeUntilDestroyed(destroyRef))
            .subscribe({
              next: (help) => this.mergeFieldHelp(help),
              error: (err) => console.error('[SecurityDefinition] FieldHelpGet error:', err),
            });
        },
        error: (err) => console.error('[SecurityDefinition] FunctionDefnGet error:', err),
      });
  }

  private mergeFieldHelp(help: FieldHelp): void {
    if (!help?.Fields?.length) return;
    for (const field of help.Fields) {
      const controlName = field.Field ? SecurityDefinitionComponent.VB_TO_CONTROL[field.Field] : undefined;
      if (controlName && field.HelpText) this.fieldInfo[controlName] = field.HelpText;
    }
  }

  /**
   * The group-level (cross-field) error text that belongs to one control, or `''`.
   *
   * The four rules V1/V2′/V4/V5 live on the group because each reads two controls, but legacy
   * focuses a specific field for each, so each key is mapped back to that field
   * (`SECURITY_DEFINITION_GROUP_ERRORS`) and rendered there. Shown once any control in the form has
   * been touched or dirtied, or once a save attempt has set `submittedInvalid`. Both `touched` and
   * `dirty` are checked: `markAsPristine()` (called after load and after save) resets `dirty`, so
   * `touched` keeps errors visible after a save; `dirty` keeps them visible if `touched` resets.
   */
  groupErrorText(controlName: string): string {
    if (!this.submittedInvalid && !this.theForm?.touched && !this.theForm?.dirty) {
      return '';
    }
    const errors = this.theForm?.errors;
    if (!errors) {
      return '';
    }
    for (const [errorKey, targetControl] of Object.entries(SECURITY_DEFINITION_GROUP_ERRORS)) {
      if (targetControl === controlName && typeof errors[errorKey] === 'string') {
        return errors[errorKey] as string;
      }
    }
    return '';
  }

  /**
   * All of the error text to render under one control — its own error first, then any cross-field
   * error mapped to it. Returns `''` when there is nothing to show.
   *
   * This resolves the message locally instead of calling `Utilities.validationError()` because that
   * helper knows none of this form's messages: it would answer `'<label> is required'` for
   * `required` and `'Enter an integer'` for `integer`, where legacy's verbatim wording is
   * *"You must make an entry in the &lt;label&gt; field before data can be saved."* and the target's
   * type message is *"Enter a valid integer."* Legacy's appended second line — *"Any changes made to
   * the data on this form were not saved."* — is deliberately **not** reproduced (divergence D-22):
   * the web form keeps the user's edits, so the sentence would be false.
   */
  errorText(controlName: string): string {
    const control = this.theForm?.get(controlName);
    const label = this.labels[controlName] ?? '';

    if (control?.errors) {
      // `required` follows `Utilities.hasError`'s rule: hidden until a save has been attempted, so a
      // freshly loaded form is not covered in red before the user has done anything.
      if (control.hasError('required')) {
        if (this.submittedInvalid) {
          return `You must make an entry in the ${label} field before data can be saved.`;
        }
      } else if (control.hasError('invalidNonNegativeInteger')) {
        return 'Enter a valid non-negative integer.';
      } else if (control.hasError('integer')) {
        return 'Enter a valid integer.';
      }
    }

    return this.groupErrorText(controlName);
  }

  /** True when the control should render in its invalid state (own error or a cross-field error). */
  isFieldInvalid(controlName: string): boolean {
    return this.errorText(controlName) !== '';
  }

  /** `form-icon-field-invalid` / `form-icon-field`, as every other tab child does it. */
  fieldClass(controlName: string): string {
    return this.isFieldInvalid(controlName) ? 'form-icon-field-invalid' : 'form-icon-field';
  }
}
