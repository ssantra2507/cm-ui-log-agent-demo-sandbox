import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { InfectionControlService } from 'src/cm-services/infection-control/infection-control.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** Read-only "<infection> Comments" popup launched from the Infection Details tool.
 *  Legacy `InfectionComments.vb` shows the comment text held against the selected infection
 *  *dictionary term* — reference data shared by every episode using that term, not the
 *  episode's own `InfectionControl.Comments` field (that one lives in the Comments side panel).
 *  It is informational only: legacy forces the control read-only unconditionally
 *  (`MakeControlReadOnly(wpInfCmnts, True)`) and exposes no setter, so there is a single OK
 *  and no save path.
 *
 *  Deliberately NOT a `ModuleComponent`: this modal must not inherit pill / record-lock /
 *  access-log behaviour. The host episode owns the lock, and releasing it here would drop it
 *  while the user is still editing.
 */
@Component({
  standalone: true,
  selector: 'cm-infection-comments-modal',
  imports: [ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './infection-comments-modal.component.html',
  styleUrls: ['./infection-comments-modal.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InfectionCommentsModalComponent extends CleanUpComponent implements OnInit {
  /** the infection dictionary term OID to load comments for — supplied via `initialState` */
  public infectionOID: number = 0;

  /** the dictionary term's display name — supplied via `initialState`.
   *  Legacy passes it in rather than re-fetching it (`InfectionCtrl.vb:4132-4145`). */
  public infectionName: string = '';

  /** modal title — legacy composes it as `<infection name> + " Comments"` (`:139`) */
  public readonly title = computed(() => `${this.nameSignal()} Comments`.trim());

  /** control the read-only `cm-comment` binds to. Disabled from construction, because
   *  legacy is read-only by construction rather than by mode. */
  public readonly commentsControl = new FormControl<string>({ value: '', disabled: true });

  /** set when the comments could not be loaded, so the body is not left looking like
   *  a term that simply has no comments (see `loadComments`). */
  public readonly loadFailed = signal(false);

  private readonly nameSignal = signal('');

  private readonly modalRef = inject(BsModalRef);
  private readonly infectionService = inject(InfectionControlService);
  private readonly toastService = inject(ToastNotificationService);

  /** Initialization routine — fetch the dictionary comment text for the selected term. */
  public ngOnInit(): void {
    this.nameSignal.set(this.infectionName ?? '');
    this.loadComments();
  }

  /** close dismisses the popup. Legacy's OK button carries `DialogResult.Cancel` — there is
   *  nothing to commit, so OK and dismiss are the same action. No value is emitted. */
  public close(): void {
    this.modalRef.hide();
  }

  /** loadComments fetches the term's comment text.
   *  A missing/zero OID is not sent to the server: `GETCNT^M2A06` answers an empty string for
   *  an unknown term, which `cm-comment [inquire]` would render as "No comments entered" —
   *  indistinguishable from a real empty comment, so a bad OID would silently show a wrong answer.
   */
  private loadComments(): void {
    if (!(this.infectionOID > 0)) {
      this.reportFailure();
      return;
    }

    this.subSink.sink = this.infectionService.getInfectionComments(this.infectionOID).subscribe({
      // The text is pre-formatted by the server; it is assigned raw, with no trimming or
      // newline normalisation, exactly as legacy does at `:136`.
      next: (comments: string) => this.commentsControl.setValue(comments ?? ''),
      error: () => this.reportFailure(),
    });
  }

  /** reportFailure surfaces the load failure and leaves the body empty rather than letting
   *  the empty state read as "this term has no comments". The modal stays open. */
  private reportFailure(): void {
    this.loadFailed.set(true);
    this.toastService.ErrorToast('Unable to load the infection comments');
  }
}
