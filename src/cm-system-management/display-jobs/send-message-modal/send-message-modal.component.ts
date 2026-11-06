import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DisplayJobsService } from 'src/cm-services/system-management/display-jobs.service';
import { DISPLAY_JOBS_MESSAGES, formatMessage } from '../display-jobs.model';
import { SendMessageModalTestIds } from './send-message-modal.testids';

/** The server's own cap on a broadcast message (`DisplayJobsSendMessage`). Mirrored client-side so the
 *  user is told before the round trip rather than by a 400. */
export const DISPLAY_JOBS_MESSAGE_MAX_LENGTH = 255;

/**
 * Send Message (legacy `SystemManager/SendMessage.vb`, opened from `JobStatus.btnMessage_Click`, :720-744).
 *
 * Two intents, one dialog: message the selected session, or broadcast to every user in the namespace.
 * Which one is being sent is fixed by {@link allUsers} at open time and shown read-only — it is never a
 * control inside the dialog, because a mis-click on a recipient toggle turns a private note into a
 * site-wide announcement.
 *
 * The dialog owns the POST and the resulting toast rather than handing a string back to the caller: the
 * failure has to be reported *here*, with the message still in the box, so the user can retry without
 * retyping it.
 */
@Component({
  selector: 'cm-display-jobs-send-message-modal',
  templateUrl: './send-message-modal.component.html',
  styleUrls: ['./send-message-modal.component.scss'],
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, AlloyFormsModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [CMValidators],
})
export class SendMessageModalComponent extends CleanUpComponent implements OnInit {
  /** `true` = broadcast. Set through `initialState`; never editable here. */
  public allUsers = false;

  /** The target session. Must be > 0 whenever {@link allUsers} is false — the server rejects 0. */
  public sessionId = 0;

  /** Shown as the recipient when {@link allUsers} is false. */
  public userName = '';

  /** Optional server scope for a broadcast. Unused by the current dialog (D-18), carried for the API. */
  public server = '';

  public isBusy = false;

  /** The server's `ErrorMessage`, shown inline so the typed message is not lost to a toast. */
  public errorMessage = '';

  public theForm: UntypedFormGroup;

  protected readonly maxLength = DISPLAY_JOBS_MESSAGE_MAX_LENGTH;

  protected readonly testIds: Readonly<Record<string, string>> = SendMessageModalTestIds;

  constructor(
    public modalRef: BsModalRef,
    private displayJobsService: DisplayJobsService,
    private toastService: ToastNotificationService,
    private cv: CMValidators
  ) {
    super();
  }

  ngOnInit(): void {
    this.theForm = new UntypedFormGroup({
      // `maxLength` mirrors the server's cap.
      //
      // `noInvalidCacheCharacters` is a **divergence from legacy**, authority `Codebase standard`: legacy's
      // own character-stripping loop is commented out (SendMessage.vb:318-327), so the WinForms client
      // accepts `^`, `~` and `\` in a message. Kept here because the message is written into a Cache
      // globref where those are structural delimiters, and mirrored in the WebAPI's own guard so the two
      // web paths cannot disagree — a legacy-authored message containing them is unaffected, because it
      // never travels through this API.
      Message: new UntypedFormControl('', [
        Validators.required,
        Validators.maxLength(DISPLAY_JOBS_MESSAGE_MAX_LENGTH),
        this.cv.noInvalidCacheCharacters(),
      ]),
    });

    // A new keystroke means the previous failure no longer describes what is in the box.
    //
    // `sympl-text-area` has no enforcing max-length of its own - `maxchar` only drives its counter/
    // validity flag, it never blocks a keystroke or a paste - so the 255 cap has to be enforced here,
    // by truncating the value itself. `emitEvent: false` on the truncating setValue avoids re-entering
    // this same subscriber.
    this.subSink.sink = this.theForm.get('Message').valueChanges.subscribe((value: string) => {
      this.errorMessage = '';

      if (value?.length > DISPLAY_JOBS_MESSAGE_MAX_LENGTH) {
        this.theForm.get('Message').setValue(value.slice(0, DISPLAY_JOBS_MESSAGE_MAX_LENGTH), { emitEvent: false });
      }
    });
  }

  /** Prototype title: "Message all users" for a broadcast, "Message {name}" for one session. */
  public get dialogTitle(): string {
    return this.allUsers ? 'Message all users' : `Message ${this.userName}`;
  }

  public get messageText(): string {
    return String(this.theForm?.get('Message')?.value ?? '').trim();
  }

  public get remainingCharacters(): number {
    return DISPLAY_JOBS_MESSAGE_MAX_LENGTH - String(this.theForm?.get('Message')?.value ?? '').length;
  }

  public get sendDisabled(): boolean {
    return this.isBusy || !this.messageText || this.theForm?.invalid === true;
  }

  /** Inline error text for the message control. One rule per branch, most specific first. */
  public messageError(): string {
    const control = this.theForm?.get('Message');
    if (!control || !control.invalid || !control.touched) {
      return '';
    }

    if (control.hasError('invalidCacheCharacters')) {
      return CMValidators.noInvalidCacheCharactersErrMsg(String(control.getError('invalidCacheCharacters')));
    }

    return '';
  }

  public send(): void {
    if (this.sendDisabled) {
      this.theForm?.get('Message')?.markAsTouched();
      return;
    }

    // Belt and braces for the one mistake that cannot be undone: without a positive session id this is
    // not a private message, and the flag — never a defaulted id — is what makes it a broadcast.
    if (!this.allUsers && this.sessionId <= 0) {
      this.errorMessage = DISPLAY_JOBS_MESSAGES.messageNoSession;
      return;
    }

    this.isBusy = true;
    this.errorMessage = '';

    this.subSink.sink = this.displayJobsService
      .sendMessage({
        AllUsers: this.allUsers,
        Message: this.messageText,
        Server: this.server,
        SessionId: this.allUsers ? 0 : this.sessionId,
      })
      .subscribe((result) => {
        this.isBusy = false;

        // CF-008: branch on `OK` only. An empty `ErrorMessage` is not a success signal.
        if (!result.OK) {
          this.errorMessage = result.ErrorMessage || 'The message could not be sent.';
          return;
        }

        this.toastService.genericToast(
          this.allUsers
            ? DISPLAY_JOBS_MESSAGES.messageSentAllToast
            : formatMessage(DISPLAY_JOBS_MESSAGES.messageSentToast, { name: this.userName }),
          '',
          'success'
        );

        this.modalRef.hide();
      });
  }

  public cancel(): void {
    this.modalRef.hide();
  }
}
