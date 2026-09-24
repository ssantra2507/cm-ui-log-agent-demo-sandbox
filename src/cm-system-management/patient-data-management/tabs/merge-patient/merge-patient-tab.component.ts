import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  Input,
  OnInit,
  Output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Subscription } from 'rxjs';
import { filter, skip, take } from 'rxjs/operators';

import { MidasFunctions } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { PatMergeDataService, PatMergeInfo } from 'src/cm-services/system-management/pat-merge.service';

import { MergePatientCard, MergePatientState } from '../../models/patient-data-management-tab';
import {
  BLOCKED_FIELD_TOOLTIP,
  BLOCKED_FIELD_VALUE,
  CONFIRM_MERGE_HEADER,
  CONFIRM_MERGE_MESSAGE,
  LOCK_CONTENTION_PREFIX,
  MERGE_PATIENT_TITLE,
  MERGE_RECONCILE_HEADER,
  MERGE_RECONCILE_MESSAGE,
  MERGE_SUCCEEDED_HEADER,
  MERGE_SUCCEEDED_MESSAGE,
  NO_DESTINATION_SELECTED_MESSAGE,
  NO_SOURCE_SELECTED_MESSAGE,
  SAME_PATIENT_MESSAGE,
} from './merge-patient.constants';
import { MergePatientTestIds } from './merge-patient.testids';

/**
 * The empty state, as a factory rather than a shared const so two instances can never alias the same
 * object. Mirrors `emptyMoveEncounterState()`.
 */
export const emptyMergePatientState = (): MergePatientState => {
  return {
    sourcePatientOID: 0,
    sourcePatient: null,
    destinationPatientOID: 0,
    destinationPatient: null,
    lockHeld: false,
    lockMessage: '',
  };
};

/**
 * System Management → Patient Data Management → **Merge Patient** tab (task 18.26a).
 *
 * The Patient half of legacy `SystemManager/PatEncMerge.vb`: pick a source patient and a destination
 * patient, compare the two server-composed demographic cards side by side, and merge the source into the
 * destination. The Encounter half of the same legacy form is task 18.26b and a separate tab.
 *
 * SHAPE — deliberately the sibling of `MoveEncounterTabComponent`: a `MidasTabComponent` subclass that
 * owns its own signals, hands its state up to the shell through `(stateChange)` and takes it back through
 * `[restoredState]`. Unlike Move Encounter, its single mutating action (Merge patient) lives in this
 * tab's OWN content area, not a docked sidebar — per the confirmed design, there is no confirmation
 * panel; clicking Merge opens the confirm modal directly. The shell persists the tab's state into the
 * pill and drives lock release on teardown.
 *
 * WHERE IT DIVERGES FROM MOVE ENCOUNTER, and why:
 * - **Two peer cards, no grid.** Move Encounter picks one encounter out of a table; merge picks two
 *   patients, so both sides are the same component and neither is a list.
 * - **The lock is session-scoped, not record-scoped.** `PatMergeLock` returns a message (`''` = acquired)
 *   and `PatMergeUnlock` takes only a session id — there is no lock id, so `lockHeld` is a boolean where
 *   Move Encounter carries a `lockId`. Consequences: the lock is taken once *both* patients are chosen
 *   (not on selecting one), release needs no id, and re-acquiring from the same session is a safe no-op.
 * - **An explicit confirm before the write.** Merging destroys the source patient record, which moving an
 *   encounter does not, so a single click must not commit it.
 *
 * READ-ONLY — comes from two sources, never from a second function code (there is no `MGI`): the shell's
 * inquiry flag, and merge-lock contention. Contention is *announced* with the server's holder message
 * (which may name a **legacy WinForms** user — the Cache globref is shared) and not silently degraded
 * into a disabled screen (CF-024).
 */
@Component({
  selector: 'cm-merge-patient-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './merge-patient-tab.component.html',
  styleUrls: ['./merge-patient-tab.component.scss'],
  imports: [CommonModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class MergePatientTabComponent extends MidasTabComponent<MergePatientState> implements OnInit {
  readonly testIds = MergePatientTestIds;

  readonly blockedTooltip = BLOCKED_FIELD_TOOLTIP;

  /**
   * State handed back by the shell after a pill restore. Read once in `ngOnInit`; the tab owns its state
   * from then on and the shell learns about changes through {@link stateChange}.
   */
  @Input() restoredState: MergePatientState | null = null;

  /**
   * The shell's open access-log entry id, forwarded to the merge so the server-side Modify entry amends
   * that row instead of orphaning a new one.
   *
   * The audit entry for a merge is written **server-side, before the merge**, because legacy writes it
   * there for a load-bearing reason (`PatEncMerge.vb:1341`): after the merge the source patient no longer
   * exists, so a row naming it cannot be resolved. That is why this tab has no `logModify` of its own,
   * unlike the Move Encounter sibling — a client-side POST after the response would be exactly the row
   * legacy went out of its way to avoid.
   */
  @Input() accessLogID = 0;

  /** Every state mutation, so the shell can persist it into the pill and release the lock on teardown. */
  @Output() stateChange = new EventEmitter<MergePatientState>();

  /**
   * A completed merge. The shell logs it; it deliberately does **not** close the pill, because the user
   * will usually merge several patients in one sitting — the same reasoning as Move Encounter's
   * `moveSucceeded`.
   */
  @Output() mergeSucceeded = new EventEmitter<void>();

  private readonly router = inject(Router);
  private readonly patMerge = inject(PatMergeDataService);
  private readonly patientService = inject(PatientService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly cd = inject(ChangeDetectorRef);

  /** Held so a second lookup cannot leave the first one's subscription racing to fill a stale slot. */
  private lookupResultSubscription?: Subscription;

  readonly sourcePatientOID = signal(0);
  readonly sourcePatient = signal<MergePatientCard | null>(null);
  readonly destinationPatientOID = signal(0);
  readonly destinationPatient = signal<MergePatientCard | null>(null);

  /** True while this session holds the merge lock on the selected pair. */
  readonly lockHeld = signal(false);
  /** Non-empty when another session holds one of the patients; forces the merge action read-only. */
  readonly lockMessage = signal('');

  /** In-flight flags, so a double-click cannot double-submit an irreversible write. */
  readonly merging = signal(false);
  readonly loadingCard = signal(false);
  readonly acquiringLock = signal(false);

  /**
   * Read-only for the merge action. Lock contention and the shell's inquiry flag are the only two
   * sources — there is no inquiry function code for `MG`. Deliberately NOT applied to "Change patient":
   * a user must be able to back out of a contended pair by picking a different patient even while the
   * current pair is locked by another session.
   */
  readonly isPanelInquiry = computed(() => !!this.lockMessage() || !!this.isInquiry);

  /** The contention banner, prefixed so the server's holder message reads as a sentence. */
  readonly lockBanner = computed(() => {
    const message = this.lockMessage();
    return message ? `${LOCK_CONTENTION_PREFIX} ${message}` : '';
  });

  /** Both patients chosen and distinct — the precondition for taking the lock and opening the panel. */
  readonly hasValidPair = computed(
    () =>
      this.sourcePatientOID() > 0 &&
      this.destinationPatientOID() > 0 &&
      this.sourcePatientOID() !== this.destinationPatientOID()
  );

  /**
   * Gate on the single mutating action. `lockHeld` is part of it deliberately: without the lock the merge
   * would be attempted and refused server-side, which is correct but tells the user too late.
   */
  readonly canMerge = computed(
    () => !this.isPanelInquiry() && !this.merging() && !this.acquiringLock() && this.hasValidPair() && this.lockHeld()
  );

  constructor(modalService: BsModalService) {
    super(modalService);
  }

  override ngOnInit(): void {
    if (this.restoredState) {
      this.applyState(this.restoredState);

      // Re-emit so the shell's copy and this tab's signals cannot disagree after a restore — the shell
      // needs the state back in order to release the lock on teardown.
      this.emitState();

      // A restored pill may believe it holds the lock, but the session that took it could have been torn
      // down. Re-acquire rather than trust the flag: it is a no-op when this session really does hold it,
      // and it surfaces contention when it does not.
      if (this.hasValidPair()) {
        this.acquireLock();
      }
    }
  }

  override ngOnDestroy(): void {
    // Every exit path releases, including this one. The lock is session-scoped, so there is no id to
    // check and releasing when nothing is held is a no-op — which is what makes unconditional release
    // safe here (CF-008's secondary effect: an orphaned lock outlives the page that took it).
    this.releaseCurrentLock();
    super.ngOnDestroy();
  }

  // ---------------------------------------------------------------------------------------------
  // Patient selection
  // ---------------------------------------------------------------------------------------------

  /** Opens the shared patient lookup for the source (retired) patient. */
  openSourcePatientLookup(): void {
    if (this.isInquiry) {
      return;
    }

    this.openPatientLookup('Duplicate record', (details) => this.applySourcePatient(details));
  }

  /**
   * Opens the shared patient lookup for the destination (surviving) patient.
   *
   * Gated on the source (Duplicate record) patient having been picked first — the template's
   * `[disabled]` binding on the "Select patient" button is the visible cue, but the guard is repeated
   * here because an Alloy `sympl-secondary-button`'s `disabled` attribute is not guaranteed to swallow
   * every click (e.g. a click already in flight when the binding flips, or a synthetic/keyboard-fired
   * event on the host element) — the same defensive-in-the-handler pattern the sibling tabs use for
   * their own enable-chain gates (CF-024's "don't trust the disabled attribute alone").
   */
  openDestinationPatientLookup(): void {
    if (this.isInquiry || !(this.sourcePatientOID() > 0)) {
      return;
    }

    this.openPatientLookup('Record to keep', (details) => this.applyDestinationPatient(details));
  }

  /**
   * The shared patient-lookup modal, driven exactly as Move Encounter drives it.
   *
   * `FunctionCode: 'CMDL'` with `ClickAction: 'reportEncounterLookup'` is the contract that makes
   * `PatientlookupComponent` run its own security check against `CMDL` rather than against this screen's
   * code, and `skip(1)` is required because `patientLookupDetails` is a `BehaviorSubject` that replays
   * whatever the previous consumer left in it.
   *
   * `FormLevel: 'Patient'` on both sides: unlike Move Encounter, neither half of a patient merge is an
   * encounter, so there is no encounter list to render in the picker.
   */
  private openPatientLookup(lookupTitle: string, onSelected: (details: PatientLookupDetails) => void): void {
    this.lookupResultSubscription?.unsubscribe();

    const cmFunction: CMFunction = {
      FunctionCode: 'CMDL' as MidasFunctions,
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Patient',
      LookupOptions: {
        LookupTitle: lookupTitle,
        FormLevel: 'Patient',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
    };

    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal');
    this.modalService.show(PatientlookupComponent, modalOptions);

    this.lookupResultSubscription = this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((details) => !!(details?.OID || details?.Name)),
        take(1)
      )
      .subscribe((details) => onSelected(details));
    this.subSink.sink = this.lookupResultSubscription;
  }

  private applySourcePatient(details: PatientLookupDetails): void {
    const patientOID = details?.OID ?? 0;
    if (!(patientOID > 0)) {
      this.openMessage(MERGE_PATIENT_TITLE, NO_SOURCE_SELECTED_MESSAGE, MessageIcon.error);
      return;
    }

    if (patientOID === this.destinationPatientOID()) {
      this.openMessage(MERGE_PATIENT_TITLE, SAME_PATIENT_MESSAGE, MessageIcon.error);
      return;
    }

    // Changing either patient invalidates the lock on the old pair, so release before re-acquiring on
    // the new one.
    this.releaseCurrentLock();
    this.sourcePatientOID.set(patientOID);
    this.loadCard(patientOID, this.sourcePatient, details?.BirthDate ?? '', details?.IDNumber1 ?? '');
    this.emitState();
  }

  private applyDestinationPatient(details: PatientLookupDetails): void {
    const patientOID = details?.OID ?? 0;
    if (!(patientOID > 0)) {
      this.openMessage(MERGE_PATIENT_TITLE, NO_DESTINATION_SELECTED_MESSAGE, MessageIcon.error);
      return;
    }

    if (patientOID === this.sourcePatientOID()) {
      this.openMessage(MERGE_PATIENT_TITLE, SAME_PATIENT_MESSAGE, MessageIcon.error);
      return;
    }

    this.releaseCurrentLock();
    this.destinationPatientOID.set(patientOID);
    this.loadCard(patientOID, this.destinationPatient, details?.BirthDate ?? '', details?.IDNumber1 ?? '');
    this.emitState();
  }

  /**
   * Loads one side's card. Takes no lock — `PatMergeInfo` carries no lock members at all, so viewing a
   * patient's demographics never blocks anyone.
   *
   * Once both sides are loaded and distinct the lock is taken, which is the point at which contention can
   * be announced *before* the user commits to something irreversible.
   *
   * `dob`/`mrn` come from the **patient-lookup pick**, not from this call's server payload — see
   * {@link toCard}.
   */
  private loadCard(
    patientOID: number,
    target: { set: (value: MergePatientCard | null) => void },
    dob: string,
    mrn: string
  ): void {
    this.loadingCard.set(true);

    this.subSink.sink = this.patMerge.getPatient(patientOID).subscribe({
      next: (payload) => {
        this.loadingCard.set(false);
        target.set(this.toCard(payload, patientOID, dob, mrn));
        this.emitState();

        if (this.hasValidPair()) {
          this.acquireLock();
        }

        this.cd?.detectChanges();
      },
      error: (err) => {
        this.loadingCard.set(false);
        console.error(`Unable to load merge details for patient ${patientOID}`, err);
        this.toastService.ErrorToast(
          'Unable to read patient',
          'The patient details could not be read. Select the patient again.'
        );
        this.cd?.detectChanges();
      },
    });
  }

  /**
   * Maps the server payload onto the card model, flattening `Facility` to its name and `Items` to plain
   * prompt/value pairs in server order.
   *
   * `patientOID` is passed in rather than read from the payload: it is the OID the merge is performed
   * with, so it must be the one the user selected, not one a malformed response might carry.
   *
   * `dob`/`mrn` are **not** read off `payload.Items`: `PatMergePatInfoGet` does not compose a DOB or
   * MRN/ID row into `Items` (confirmed against the Merge Encounter sibling, which sources the same two
   * fields from `PatientLookupDetails` rather than `PatMergeInfo`), so a `Prompt`-text filter over
   * `Items` finds nothing to filter. The lookup payload the user just picked from is the only place these
   * two values exist client-side.
   */
  private toCard(payload: PatMergeInfo | null, patientOID: number, dob: string, mrn: string): MergePatientCard {
    return {
      patientOID,
      patientName: payload?.PatientName ?? '',
      facilityName: payload?.Facility?.Name ?? '',
      dob,
      mrn,
      items: (payload?.Items ?? []).map((item) => ({
        prompt: item?.Prompt ?? '',
        value: item?.Value ?? '',
      })),
    };
  }

  // ---------------------------------------------------------------------------------------------
  // Locking
  // ---------------------------------------------------------------------------------------------

  /**
   * Takes the session-scoped merge lock on the chosen pair and opens the confirmation panel.
   *
   * A refusal is shown as a modal *and* left on the banner, and `isPanelInquiry` disables everything in
   * the panel except the exits. The one thing this must never do is fail quietly: a disabled Merge button
   * with no explanation is CF-024.
   */
  private acquireLock(): void {
    if (!this.hasValidPair() || this.isInquiry) {
      return;
    }

    this.acquiringLock.set(true);

    this.subSink.sink = this.patMerge.acquireLock(this.sourcePatientOID(), this.destinationPatientOID()).subscribe({
      next: (result) => {
        this.acquiringLock.set(false);

        // Branch on `Locked`, never on whether `Message` is empty — the server routine signals success
        // with an empty string, which is also what a cancelled confirm produces (CF-008).
        const locked = !!result?.Locked;
        const message = locked ? '' : (result?.Message ?? '');

        this.lockHeld.set(locked);
        this.lockMessage.set(message);
        this.emitState();
        this.cd?.detectChanges();

        if (message) {
          this.showLockContentionModal(message);
        }
      },
      error: (err) => {
        this.acquiringLock.set(false);
        this.lockHeld.set(false);
        console.error('Unable to take the patient merge lock', err);
        this.toastService.ErrorToast(
          'Unable to lock patients',
          'The patients could not be locked for merging. Try again, or use the desktop application.'
        );
        this.cd?.detectChanges();
      },
    });
  }

  /** Announces contention explicitly, rather than leaving the user with a silently disabled panel. */
  private showLockContentionModal(lockMessage: string): void {
    this.openMessage(
      `${MERGE_PATIENT_TITLE} is locked`,
      `${lockMessage} Every action in this panel is disabled except Cancel.`,
      MessageIcon.warning,
      [{ text: 'Continue', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  /**
   * Releases the merge lock. Called from every exit path — changing or clearing either patient, closing
   * the panel, tab teardown, and the shell's `cleanupPage` / Cancel / pill-close.
   *
   * Unconditional by design. The lock is keyed on the session, so there is no id to validate and no risk
   * of freeing someone else's lock; releasing when nothing is held is a server-side no-op. The local flag
   * is cleared first so the UI never claims a lock the server has already dropped.
   */
  releaseCurrentLock(): void {
    const held = this.lockHeld();
    this.lockHeld.set(false);
    this.lockMessage.set('');

    if (!held) {
      return;
    }

    this.patMerge.releaseLock().subscribe({
      error: (err) => console.error('Unable to release the patient merge lock', err),
    });
  }

  // ---------------------------------------------------------------------------------------------
  // The mutating action
  // ---------------------------------------------------------------------------------------------

  /**
   * Asks for confirmation and then merges. Entry point for both the panel's Merge button and the shell's
   * Unsaved-Changes "Save Changes" branch.
   *
   * When `canMerge()` is false this explains *which* precondition failed rather than doing nothing — a
   * dead button with no message is the defect this avoids.
   */
  mergePatient(): void {
    if (!this.canMerge()) {
      this.explainWhyMergeIsBlocked();
      return;
    }

    this.openMessage(CONFIRM_MERGE_HEADER, CONFIRM_MERGE_MESSAGE, MessageIcon.warning, [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Merge patients', value: 'Merge', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ])
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'Merge') {
          this.performMerge();
        }
      });
  }

  /** Names the failed precondition, so a disabled Merge button is never unexplained. */
  private explainWhyMergeIsBlocked(): void {
    if (this.lockMessage()) {
      this.showLockContentionModal(this.lockMessage());
    } else if (!(this.sourcePatientOID() > 0)) {
      this.openMessage(MERGE_PATIENT_TITLE, NO_SOURCE_SELECTED_MESSAGE, MessageIcon.error);
    } else if (!(this.destinationPatientOID() > 0)) {
      this.openMessage(MERGE_PATIENT_TITLE, NO_DESTINATION_SELECTED_MESSAGE, MessageIcon.error);
    } else if (this.sourcePatientOID() === this.destinationPatientOID()) {
      this.openMessage(MERGE_PATIENT_TITLE, SAME_PATIENT_MESSAGE, MessageIcon.error);
    }
  }

  /**
   * Issues the merge.
   *
   * Every success action lives in this `next` handler rather than being chained after the subscribe, so
   * there is no outer subscriber that can mistake a refusal for a completion (CF-008, remedy (b)).
   */
  private performMerge(): void {
    this.merging.set(true);

    const sourcePatientOID = this.sourcePatientOID();
    const destinationPatientOID = this.destinationPatientOID();

    this.subSink.sink = this.patMerge
      .mergePatient(sourcePatientOID, destinationPatientOID, this.accessLogID)
      .subscribe({
      next: (result) => {
        this.merging.set(false);

        if (result?.Succeeded) {
          this.onMergeSucceeded();
        } else {
          this.openMessage(
            MERGE_PATIENT_TITLE,
            result?.Message || 'The patients could not be merged.',
            MessageIcon.error
          );
        }

        this.cd?.detectChanges();
      },
      error: (err) => {
        this.merging.set(false);
        console.error('Unable to merge the patients', err);
        this.toastService.ErrorToast('Unable to merge patients', 'The patients were not merged. No change has been made.');
        this.cd?.detectChanges();
      },
    });
  }

  /**
   * Post-merge cleanup. The source patient no longer exists, so both selections are cleared rather than
   * left pointing at a record that has been absorbed.
   *
   * The server released the lock as part of the merge, so `lockHeld` is cleared locally without issuing a
   * release — calling one would be harmless but would claim a lock the session no longer has.
   *
   * `mergeSucceeded` is emitted so the shell can log the write, but the shell deliberately does not close
   * the pill on it: a user correcting registration data usually merges several pairs in one sitting.
   *
   * The reconciliation notice (product **R2**) is raised as a modal *after* the toast, because it is the one
   * post-merge outcome the user has to act on and a toast that auto-dismisses cannot carry that.
   */
  private onMergeSucceeded(): void {
    this.lockHeld.set(false);
    this.lockMessage.set('');
    this.sourcePatientOID.set(0);
    this.sourcePatient.set(null);
    this.destinationPatientOID.set(0);
    this.destinationPatient.set(null);
    this.emitState();

    this.toastService.genericToast(MERGE_SUCCEEDED_HEADER, MERGE_SUCCEEDED_MESSAGE, 'success');
    this.openMessage(MERGE_RECONCILE_HEADER, MERGE_RECONCILE_MESSAGE, MessageIcon.info);
    this.mergeSucceeded.emit();
  }

  // ---------------------------------------------------------------------------------------------
  // Locking retry + state plumbing
  // ---------------------------------------------------------------------------------------------

  /**
   * Re-attempts the merge lock on the current pair — the banner's own "Retry" action, for when
   * contention was announced and has since cleared (e.g. the legacy client that held it closed).
   */
  retryLock(): void {
    if (!this.hasValidPair() || this.isInquiry) {
      this.explainWhyMergeIsBlocked();
      return;
    }

    this.acquireLock();
  }

  /** The tab's full restorable state. */
  currentState(): MergePatientState {
    return {
      sourcePatientOID: this.sourcePatientOID(),
      sourcePatient: this.sourcePatient(),
      destinationPatientOID: this.destinationPatientOID(),
      destinationPatient: this.destinationPatient(),
      lockHeld: this.lockHeld(),
      lockMessage: this.lockMessage(),
    };
  }

  /**
   * Restores state from the pill. Every field is coerced rather than trusted: session storage is JSON, so
   * a number can come back as a string and an object as `null`.
   */
  private applyState(state: MergePatientState): void {
    this.sourcePatientOID.set(Number(state?.sourcePatientOID) > 0 ? Number(state.sourcePatientOID) : 0);
    this.sourcePatient.set(state?.sourcePatient ?? null);
    this.destinationPatientOID.set(Number(state?.destinationPatientOID) > 0 ? Number(state.destinationPatientOID) : 0);
    this.destinationPatient.set(state?.destinationPatient ?? null);
    this.lockHeld.set(!!state?.lockHeld);
    this.lockMessage.set(`${state?.lockMessage ?? ''}`);
  }

  private emitState(): void {
    this.stateChange.emit(this.currentState());
  }

  // ---------------------------------------------------------------------------------------------
  // Display helpers
  // ---------------------------------------------------------------------------------------------

  /** Opens the selected patient in Patient Explorer, for a closer look before committing. */
  openPatientExplorer(patientOID: number): void {
    if (!(patientOID > 0)) {
      return;
    }

    this.router.navigate(['/pt-explorer/', 'NAV', patientOID, 0]);
  }

  /**
   * True when the server substituted the blocked sentinel for a demographic this user may not see, under
   * sub-level or condition-finetuned access (CF-025). The marker text itself is never rendered.
   */
  isBlocked(value: string | null | undefined): boolean {
    return value === BLOCKED_FIELD_VALUE;
  }

  /** Cell text: blank for a blocked value, an em dash for a genuinely empty one. */
  cellText(value: string | null | undefined): string {
    return this.isBlocked(value) ? '' : value || '—';
  }

  /** Tooltip carrying the full, un-truncated value — the other half of the CF-022 ellipsis contract. */
  cellTooltip(value: string | null | undefined): string {
    return this.isBlocked(value) ? BLOCKED_FIELD_TOOLTIP : value || '';
  }

  /** Stable identity for the prompt/value rows, which are re-rendered whenever a card reloads. */
  trackItem = (index: number, item: { prompt: string }): string => `${index}-${item?.prompt ?? ''}`;
}
