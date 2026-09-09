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
import {
  SECURITY_DEFINITION_CONTROLS,
  SECURITY_DEFINITION_GROUP_ERRORS,
} from './security-definition.validators';
import { SecurityDefinitionTestIds } from './security-definition.testids';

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

  /** Control names, shared with the validators so one set of names serves both. */
  readonly controls = SECURITY_DEFINITION_CONTROLS;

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
  };

  /**
   * Field-level help text. Seeded from the legacy System Management Manual (the server DB has no
   * field-level entries for SD/SecurityDefn). If FieldHelpGet ever returns Fields data, those
   * values override the defaults below at runtime.
   */
  fieldInfo: Record<string, string> = {
    [SECURITY_DEFINITION_CONTROLS.minNumberChars]:
      'The minimum number of characters allowed in a password. This must be a positive number that is less than the set value of the Maximum number of characters parameter. The system is installed with this parameter set at 8.',
    [SECURITY_DEFINITION_CONTROLS.maxNumberChars]:
      'The maximum number of characters allowed in a password. This must be a positive number that is more than the set value of the Minimum number of characters parameter. The system is installed with this parameter set at 12.',
    [SECURITY_DEFINITION_CONTROLS.daysUntilPasswordExpires]:
      'The maximum number of days a password can be in use before it expires. Special settings for this value are –1 and 0. If this value is set to –1, then passwords never expire. If this value is set to 0, then all stored passwords expire at the end of the day; those passwords created after you set the value to 0 never expire. The system is installed with this parameter set at 90.',
    [SECURITY_DEFINITION_CONTROLS.daysUntilPasswordCanChange]:
      'The minimum number of days that users must keep their current passwords. This setting does not pertain to expired passwords. Users are not permitted to change their passwords until the minimum number of days has passed. This value must be set to zero or a positive number. This parameter must be set to a value less than the Days until password expires value (unless Days until password expires is set to –1). The system is installed with this value set at 0.',
    [SECURITY_DEFINITION_CONTROLS.numberPasswordsInHistory]:
      'The password history is a listing of previous passwords a user has selected. If the new password matches an item in the password history, it will be rejected. The maximum number of passwords allowed in the password history is 25. Old passwords cannot be reused until they fall off the password history. The system is installed with this parameter set at 10.',
    [SECURITY_DEFINITION_CONTROLS.numberGraceLogins]:
      'Enter the number of grace logins you want to allow users after their passwords have expired. After their passwords expire, users are notified of how many grace logins they have remaining. If they do not change their password before their grace logins expire, the Change Password form opens, and they are not allowed to log in until they have selected a new password. The system is installed with this parameter set at 5.',
    [SECURITY_DEFINITION_CONTROLS.numberPasswordAttempts]:
      'The maximum number of times a person can unsuccessfully attempt to log in before being locked out. The range for this parameter is 0 to 99. A setting of 0 means that infinite password attempts are allowed. The system is installed with this parameter set at 5.',
  };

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
        next: funcDef => {
          const functionText = funcDef?.FunctionText;
          if (!functionText) return;
          helpService
            .getTopicMapIDMultiple(functionText, 'SecurityDefn', MidasPlusProduct.CareMgmt)
            .pipe(takeUntilDestroyed(destroyRef))
            .subscribe({
              next: help => this.mergeFieldHelp(help),
              error: err => console.error('[SecurityDefinition] FieldHelpGet error:', err),
            });
        },
        error: err => console.error('[SecurityDefinition] FunctionDefnGet error:', err),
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
   * (`SECURITY_DEFINITION_GROUP_ERRORS`) and rendered there. Gated the same way the Emergency Room
   * General tab gates its cross-field message: shown once the user has touched the form, or once a
   * save attempt has set `submittedInvalid` — the latter is what surfaces a violation that arrived
   * in the *loaded* data (e.g. a stored history of 30) and that the user never typed.
   */
  groupErrorText(controlName: string): string {
    if (!this.submittedInvalid && !this.theForm?.touched) {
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
