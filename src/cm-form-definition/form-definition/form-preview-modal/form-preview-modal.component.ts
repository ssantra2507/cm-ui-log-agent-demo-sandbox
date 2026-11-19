import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  inject,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule } from 'ngx-spinner';
import { isIOSDevice, Utilities } from 'src/cm-core/classes/utilities';
import {
  FormPreviewFormComponent,
  PreviewLoadFailure,
} from 'src/cm-form-preview/component/form-preview-form/form-preview-form.component';
import { FormPreviewModalTestIds } from './form-preview-modal.testids';

/**
 * Full-screen modal that hosts the shared form preview renderer over the Form Definition screen.
 *
 * The legacy equivalent is `Focus/ExtScreenDefnPreview.vb`, a separate WinForms window over the
 * definition designer. That window offers a **Save** whose `FormDataSave()` always returns `False` —
 * it runs on-save rule evaluation and validation and reports the result, but persists nothing. This
 * modal's `Save` is the same trial save, which is why it does **not** close the modal.
 *
 * The modal deliberately **releases no lock**: `UserForm_Init` hands back a work-area handle either
 * way, but the Form Definition screen behind it already holds the definition's lock, so the renderer
 * is told not to hand it back (`releaseLockOnInit = false`) — doing so would drop the parent's lock
 * and let a second session edit the definition underneath it (`CF-024`).
 */
@Component({
  selector: 'cm-app-form-preview-modal',
  standalone: true,
  imports: [CommonModule, FormPreviewFormComponent, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './form-preview-modal.component.html',
  styleUrl: './form-preview-modal.component.scss',
  // Nothing in this shell changes except through its own template events and `refresh()`, which the
  // host calls through a `@ViewChild` on the modal ref - so `refresh()` marks the view itself.
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormPreviewModalComponent implements OnDestroy {
  /** data-testid values */
  public readonly testIds = FormPreviewModalTestIds;
  /** iOS footer padding helper, matching the other Form Definition modals */
  public readonly isIOSDevice = isIOSDevice;

  /** initialState: OID of the definition being previewed */
  public formOID: number;
  /** initialState: name of the definition, shown in the modal title */
  public studyName = '';
  /**
   * initialState: whether Cache should skip rule evaluation.
   *
   * The host inverts its own `Display rules in preview` toggle before passing it, because legacy's
   * flag is worded the other way round (`Block rules in preview`).
   */
  public blockRules = false;
  /**
   * initialState: `false` on a read-only (inquiry) definition.
   *
   * Passed through to the renderer only. It no longer gates anything here: the body stays editable and
   * the trial `Save` stays enabled over a read-only definition, since neither persists anything.
   */
  public allowTrialSave = true;
  /**
   * initialState: whether the host is the Remote Data Entry designer, which only changes the header's
   * back label. Passed by the host rather than read off the renderer's `formTypeChange`, so the label is
   * right from the first paint instead of flipping once `UserForm_Get` lands.
   */
  public isRDE = false;
  /** initialState: whether the host is the User Fields (extended screen) designer — same role as `isRDE`. */
  public isUserFields = false;

  /** Whether the previewed definition is a Focus - the only type with a `Completed` toggle. */
  public isFocusForm = false;
  /** The footer `Completed` toggle's state, kept in step with the renderer's `completed` control. */
  public completed = false;

  /** Emitted when the modal is dismissed by `Cancel`, the `X`, or a backdrop/ESC dismiss */
  @Output() public readonly cancelled = new EventEmitter<void>();
  /** Emitted when the renderer reports it could not load, so the host can toast and close */
  @Output() public readonly loadFailed = new EventEmitter<PreviewLoadFailure>();

  /** The shared renderer */
  @ViewChild(FormPreviewFormComponent) public previewForm: FormPreviewFormComponent;

  /**
   * Whether the renderer has reported its form is on screen.
   *
   * The renderer's own template is gated on its `loaded` flag, so until the two-call
   * `UserForm_Init` → `UserForm_Get` round trip lands, the body is genuinely empty. Showing the shell
   * with nothing in it reads as a broken modal, which is what **B-10** was guarding against; a spinner
   * makes the wait legible instead. On failure the host still closes the modal and toasts, so an empty
   * shell is never *left* open.
   */
  public previewReady = false;

  /** so a backdrop dismiss after an explicit Cancel cannot emit twice */
  private settled = false;

  /** the ngx-bootstrap reference for this modal */
  public readonly modalRef = inject(BsModalRef);

  private readonly cdRef = inject(ChangeDetectorRef);

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  /**
   * Alloy keeps the newest instance of each component class reachable after it is removed - here the
   * footer's `Completed` `sympl-toggle` - and through it the closed preview's whole DOM (~34k nodes on a
   * large definition). Unlinking the closed tree leaves that toggle holding only itself.
   */
  public ngOnDestroy(): void {
    Utilities.dismantleWhenDetached(this.host);
  }

  /**
   * @returns the header title
   *
   * The design's header is a *back affordance*, not a record label - "Back to Focus Study Form" next to
   * the arrow (Figma node 17639:126851). The definition's own name is not repeated here: the renderer
   * already shows it in the study title / `Date` / `Focus ID` strip at the top of the body band, which
   * is why `studyName` no longer feeds this getter. An RDE definition reads "Back to Remote Data Entry
   * Form" and a User Fields definition "Back to User Fields Form" instead.
   */
  public get headerText(): string {
    if (this.isRDE) {
      return 'Back to Remote Data Entry Form';
    }
    return this.isUserFields ? 'Back to User Fields Form' : 'Back to Focus Study Form';
  }

  /**
   * Runs the trial save. Deliberately does **not** hide the modal and does **not** emit anything the
   * host could mistake for a close: legacy's preview window stays open after its trial save, and a
   * sentinel here would collide with the host's own save/close plumbing (CF-008).
   */
  public save(): void {
    this.previewForm?.saveForm();
  }

  /**
   * The renderer resolved the definition's type.
   * @param formType - `Focus` | `RDE` | `ExtendedScreen` | `Other`, or `''` while reloading
   */
  public onFormType(formType: string): void {
    this.isFocusForm = formType === 'Focus';
    this.cdRef.markForCheck();
  }

  /**
   * The user flipped the footer `Completed` toggle.
   * @param event - the `symplvalue` event; `detail` is the new state
   */
  public onCompletedToggle(event: CustomEvent<boolean>): void {
    this.completed = !!event?.detail;
    this.previewForm?.setCompleted(this.completed);
  }

  /**
   * The renderer changed `Completed` itself (load, refresh, or a field rule).
   * @param isCompleted - the new state
   */
  public onCompletedChange(isCompleted: boolean): void {
    this.completed = isCompleted;
    this.cdRef.markForCheck();
  }

  /** Dismisses the modal. */
  public cancel(): void {
    if (this.settled) {
      return;
    }
    this.settled = true;
    this.modalRef?.hide();
    this.cancelled.emit();
  }

  /**
   * Re-points the already-open modal at a (possibly different) definition, mirroring legacy's
   * `ExtScreenDefnPreview.RefreshPreviewMode`.
   * @param formOID - OID of the definition to preview
   * @param studyName - name for the title
   * @param blockRules - whether Cache should skip rule evaluation
   * @param allowTrialSave - whether the definition is editable (passed through to the renderer)
   */
  public refresh(formOID: number, studyName: string, blockRules: boolean, allowTrialSave: boolean): void {
    this.formOID = formOID;
    this.studyName = studyName;
    this.blockRules = blockRules;
    this.allowTrialSave = allowTrialSave;
    // Back to the spinner: `refresh()` re-runs the same two-call round trip, and the renderer clears
    // its own `loaded` flag for the duration, so the body empties out again here too.
    this.previewReady = false;
    this.cdRef.markForCheck();
    this.previewForm?.refresh(formOID, blockRules);
  }

  /** The renderer has its form on screen — swap the spinner out for it. */
  public onReady(): void {
    this.previewReady = true;
    this.cdRef.markForCheck();
  }

  /**
   * The renderer could not load. Report it up and close - an empty preview shell is worse than no
   * preview at all.
   * @param failure - which stage failed and the copy to show
   */
  public onLoadFailed(failure: PreviewLoadFailure): void {
    this.loadFailed.emit(failure);
    this.cancel();
  }
}
