import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

/** component declarator for the MFA sign-in-cancelled dialog */
@Component({
  selector: 'cm-mfa-sign-in-cancelled',
  standalone: true,
  imports: [CmCoreModule],
  templateUrl: './sign-in-cancelled.component.html',
  styleUrl: './sign-in-cancelled.component.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
})

/** Shown when the user abandons the MFA challenge (e.g. closes the verification step).
 * To call, instantiate a NGX-BootStrap modal reference using Utility class:
 * const modalOptions = Utilities.getModalOptions<SignInCancelledComponent>({}, 'sign-in-cancelled-dialog');
 */
export class SignInCancelledComponent extends CleanUpComponent {
  /** set whenever the dialog closes */
  public formClosed: boolean = null;

  constructor(public signInCancelledRef: BsModalRef) {
    super();
  }

  /** closes the dialog so the caller can route the user back to the sign-in screen */
  public returnToSignIn(): void {
    this.formClosed = true;
    this.signInCancelledRef.hide();
  }
}
