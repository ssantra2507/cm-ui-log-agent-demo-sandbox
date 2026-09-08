import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, ViewEncapsulation } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { SecurityDefn } from 'projects/cm-midas-api';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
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
  imports: [CommonModule, ReactiveFormsModule, AlloyFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SecurityDefinitionComponent extends MidasTabComponent<SecurityDefn> {
  readonly testIds = SecurityDefinitionTestIds;

  /** Control names, shared with the validators so one set of names serves both. */
  readonly controls = SECURITY_DEFINITION_CONTROLS;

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
    [SECURITY_DEFINITION_CONTROLS.minNumberChars]: 'Minimum number of characters',
    [SECURITY_DEFINITION_CONTROLS.maxNumberChars]: 'Maximum number of characters',
    [SECURITY_DEFINITION_CONTROLS.daysUntilPasswordCanChange]: 'Days until password can change',
    [SECURITY_DEFINITION_CONTROLS.daysUntilPasswordExpires]: 'Days until password expires',
    [SECURITY_DEFINITION_CONTROLS.numberPasswordsInHistory]: 'Number of passwords in history',
    [SECURITY_DEFINITION_CONTROLS.numberGraceLogins]: 'Number of grace logins',
    [SECURITY_DEFINITION_CONTROLS.numberPasswordAttempts]: 'Number of password attempts',
  };

  /**
   * Persistent hint text under *Days until password expires* — **mandatory, not polish**
   * (divergence D-24). Legacy's protection against `0` was refusing to save it; once the target
   * accepts `0`, the two sentinels' opposite meanings have to be visible at the point of entry, or a
   * System Manager reading `0` as "expire immediately" silently disables expiry for every password
   * created from then on. Wording is from the shipped manual
   * (`Help/CareMgmt/System Management Manual/SysMgr_5_Sys-UserSecur.05.41.html`).
   */
  readonly daysUntilExpiresHint =
    '-1 = passwords never expire. 0 = all stored passwords expire at the end of the day; ' +
    'passwords created after this is set to 0 never expire.';

  constructor(protected modalService: BsModalService) {
    super(modalService);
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
      } else if (control.hasError('min')) {
        return `${label} must be at least 1.`;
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
