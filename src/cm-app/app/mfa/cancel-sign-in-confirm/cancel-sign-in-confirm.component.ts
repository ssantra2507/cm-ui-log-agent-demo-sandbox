import { ChangeDetectionStrategy, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, EventEmitter, Output, ViewChild } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

/** Confirmation dialog shown when the user clicks Cancel during the MFA flow.
 * Wraps Alloy sympl-dialog. Embed in the host MFA component's template and
 * call open() via a template reference to show it:
 *   <cm-mfa-cancel-sign-in-confirm
 *     #cancelConfirm
 *     (confirmed)="onCancelConfirmed()"
 *     (declined)="onCancelDeclined()">
 *   </cm-mfa-cancel-sign-in-confirm>
 *
 *   // in host TS:
 *   cancelConfirm.open();
 */
@Component({
  selector: 'cm-mfa-cancel-sign-in-confirm',
  standalone: true,
  imports: [CmCoreModule],
  templateUrl: './cancel-sign-in-confirm.component.html',
  styles: [
    `:host { --sympl-dialog-height: calc(var(--sympl-dialog-height, 0px) + 10px); }`,
    // Alloy's sympl-modal footer uses overflow:auto, which clips the focus ring of
    // the left-most dialog button on its left and bottom edges; padding gives it room
    `:host ::ng-deep .sympl-dialog .sympl-dialog__footer { padding: 0.125rem; }`,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
})
export class CancelSignInConfirmComponent {
  /** emitted when the user clicks "Yes, cancel sign in" */
  @Output() confirmed = new EventEmitter<void>();
  /** emitted when the user clicks "No, don't cancel" */
  @Output() declined = new EventEmitter<void>();

  @ViewChild('dialog') private dialogEl: ElementRef<HTMLElement & { open(): Promise<void>; close(): void }>;

  /** Opens the confirmation dialog. The native showModal() auto-focuses the first button,
   * which swaps its border for the focus ring; clear it so the buttons show their default style. */
  public open(): void {
    this.dialogEl.nativeElement
      .open()
      .then(() => (document.activeElement as HTMLElement)?.blur())
      .catch((error: unknown) => console.error('Failed to open cancel sign-in dialog', error));
  }

  public onAccept(): void {
    this.confirmed.emit();
  }

  public onReject(): void {
    this.dialogEl.nativeElement.close();
    this.declined.emit();
  }
}
