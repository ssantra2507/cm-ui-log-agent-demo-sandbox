import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnInit,
  Output,
  signal,
  SimpleChanges,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { UntypedFormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { take } from 'rxjs/operators';

import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  SUSPECT_DUPLICATE_LOOKUP,
  SUSPECT_DUPLICATE_MERGE_OPTION,
  SuspectDuplicate,
  SuspectDuplicateDataService,
  SuspectDuplicateMergeRequest,
  SuspectDuplicateRemoveRequest,
  SuspectDuplicateSuspectedDuplicates,
} from 'src/cm-services/system-management/suspect-duplicate.service';

import { SuspectDuplicateState } from '../../models/patient-data-management-tab';
import {
  CLEAR_REQUESTS_MESSAGE,
  CLEAR_REQUESTS_TITLE,
  confirmMergeMessage,
  CONFIRM_MERGE_HEADER,
  FIELD_DIFFERS_LEGEND,
  LOCK_CONTENTION_MODAL_SUFFIX,
  NO_PENDING_REQUESTS_MESSAGE,
  NO_SUSPECTED_DUPLICATES_MESSAGE,
  PROCESS_FAILED_MESSAGE,
  PROCESS_FAILED_TITLE,
  PROCESS_SUCCEEDED_HEADER,
  processSucceededMessage,
  QUEUE_LOAD_FAILED_MESSAGE,
  QUEUE_LOAD_FAILED_TITLE,
  queuedMergeMessage,
  QUEUED_REMOVE_MESSAGE,
  REQUEST_ALREADY_QUEUED_MESSAGE,
  SUSPECT_DUPLICATE_LOCKED_TITLE,
  SUSPECT_DUPLICATE_TITLE,
  VIEW_NO_PERMISSION_MESSAGE,
  VIEW_UNRESOLVED_MESSAGE,
} from './suspect-duplicate.constants';
import { SuspectDuplicateTestIds } from './suspect-duplicate.testids';

/** One facility checkbox row in the "Filter by Facility" panel. */
interface SuspectDuplicateFacilityOption {
  OID: number;
  Name: string;
  checked: boolean;
}

/**
 * One rendered demographic row, shared by both cards.
 *
 * Declared as data rather than as markup repeated per card, because the field-diff highlight is a
 * *pairwise* comparison: the same row has to be resolvable on both sides to be comparable at all, and
 * two hand-written copies of the row list would let the two cards drift out of alignment (at which point
 * the diff silently compares the wrong fields against each other).
 */
interface SuspectDuplicateFieldRow {
  /** Stable key, used for the row's test id and as the `@for` track value. */
  key: string;
  /** Label, uppercase per the design. */
  label: string;
  /** The selected-patient card's value. */
  patientValue: string;
  /** The suspected-duplicate card's value. */
  duplicateValue: string;
  /** True when the two differ — drives the highlight and the leading `*`. */
  differs: boolean;
}

/**
 * The empty state, as a factory rather than a shared const so two instances can never alias the same
 * object. Mirrors `emptyMergePatientState()`.
 */
export const emptySuspectDuplicateState = (): SuspectDuplicateState => {
  return {
    facilityOIDs: [],
    facilityNames: [],
    lockId: 0,
    lockMessage: '',
    selectedPatTPOOID: 0,
    anchorPatientName: '',
    numberOfPatients: 0,
    selectedDupNumOID: 1,
    pendingMerge: [],
    pendingRemove: [],
    lockContentionModalShown: false,
  };
};

/**
 * System Management → Patient Data Management → **Suspected Duplicate** tab (task 18.29).
 *
 * Legacy `SystemManager/SuspectDuplicate.vb`, function code `SDUP`: a system-wide review queue of
 * MPI-flagged duplicate patient pairs. Filter by facility, page through the flagged patients, compare
 * each against one of its suspected duplicates, queue a decision per patient, and commit the whole
 * batch in one call.
 *
 * SHAPE — a `MidasTabComponent` subclass that owns its own signals, hands state up through
 * `(stateChange)` and takes it back through `[restoredState]`, exactly like its four shipped siblings.
 *
 * ## The request queue is this tab's one genuinely new mechanic
 *
 * No sibling tab in this shell has a request queue — Merge Patient commits a single pick immediately.
 * This one accumulates decisions client-side and commits them together, which is modelled directly on
 * legacy's two in-memory arrays (`MergeQ()` / `RemoveQ()`) and its single `SuspectDupDoRequests` call,
 * not on any existing Angular sibling. Three legacy rules travel with it, and all three are easy to get
 * subtly wrong:
 *
 * 1. **The queue itself is keyed by patient + candidate together, not patient alone.** `FindInMergeQ` /
 *    `FindInRemoveQ` (`:856-890`) match on `SelectedPatTPOOID` alone, but those two finders are only
 *    ever used by `WhichDup` to jump to *a* queued candidate on patient load — they are not what the
 *    candidate pager uses to decide button state. AB#1776173: an earlier version of this doc read those
 *    two finders in isolation and concluded "one decision per patient", which is wrong — see point 3.
 *    (The task file describes this as one-per-*pair*; that was correct all along.)
 * 2. **Nothing is persisted until Process Requests**, which is exactly what legacy's own merge
 *    confirmation promises the reviewer in so many words.
 * 3. **Paging between candidates re-checks per candidate; paging between patients jumps to the first
 *    queued one.** Legacy's own candidate pager (`btnPrevDup_Click`/`btnNextDup_Click`, `:1029-1109`)
 *    does its own index-specific check — `RemoveQ(a).SuspectedDupNumOID = miSuspDupNo` /
 *    `MergeQ(a).SuspectedDupNumOID = miSuspDupNo` (`:1041-1056`, `:1082-1097`) — and clears the banner /
 *    re-enables the buttons (`SetButtonStatus`, `:892-946`) whenever the *newly displayed* candidate has
 *    no queued entry of its own. A patient can therefore carry queued decisions against more than one of
 *    its candidates at once; `queuedMergeForPatient`/`queuedRemoveForPatient` below key on both
 *    `SelectedPatTPOOID` *and* `SuspectedDupNumOID` to match. Patient-level paging still jumps straight
 *    to whichever queued candidate is found first — legacy's own `WhichDup` has the same "pick one"
 *    ambiguity when a patient has more than one. Reproduced in {@link applyPatient}.
 *
 * ## Locking
 *
 * The lock is **queue-scoped** and is taken by the load/filter GET itself (`SuspectDupGetDupMsg`
 * returns `LockID`/`LockMessage`), the same shape as Move Encounter's record lock and *not* the
 * session-keyed `PatMergeLock` the merge/delete tabs share. Two consequences:
 *
 * - Contention is **announced** (`sympl-message-bar`, matching the Merge Encounter sibling's own
 *   `refusalMessage` bar shape) alongside the normal layout, not instead of it — see D-12 below. Never
 *   `setInquiryMode` — there is no inquiry code for this family to fall back to.
 * - Unlike `EncMoveSet`, the commit does **not** consume the lock, so it is released on *every* exit
 *   path including a successful commit, plus every re-filter (which replaces the id) and tab-switch-away
 *   and page teardown (both of which the shell handles).
 *
 * **D-12, confirmed.** Legacy never lets the reviewer reach this screen at all while another session
 * holds it — `GetFormInstance` refuses the whole navigation. The web app's shell has already routed the
 * reviewer *into* the tab by the time the lock response comes back, so there is no equivalent "stay on
 * the previous screen" to fall back to — instead this tab lands on itself with the lock message
 * announced and the two-card shell showing dashed/empty placeholders (`hasPair()` is false, so every
 * per-pair action is disabled) rather than CF-024's original "render nothing behind the message". The
 * reviewer sees the module they tried to open, just not usable yet.
 *
 * ## Read-only
 *
 * Comes from a single source, never from a second function code (there is no `SDUPI`): the shell's
 * inquiry flag.
 *
 * ## Lazy load on first activation
 *
 * Every sibling tab in this shell is mounted eagerly at page load (`patient-data-management.component.html`
 * gates each one on `isTabRendered` — function-code access — never on which tab is actually selected), so
 * an unconditional `ngOnInit` fetch here was firing the queue GET (and the lock-contention modal with it)
 * the moment the page opened, regardless of whether the reviewer ever clicked this tab. `isActive` is the
 * fix: the shell binds it to `isTabActive(TabId.SuspectDuplicate)`, and {@link ensureLoaded} — called from
 * both `ngOnInit` (covers landing directly on this tab, including a pill restore) and `ngOnChanges` (covers
 * switching to it later) — runs the real load exactly once per component lifetime, guarded by
 * {@link hasLoadedOnce}. Because this shell never destroys/recreates the tab on switch (confirmed above),
 * that one in-memory flag is enough: switching tabs or modules and back never re-fires the GET, and
 * everything already in the signals (queue, pending requests, filter, lock state) simply stays as it was
 * — the same "component instance survives, so its state does too" guarantee every sibling relies on,
 * just without their own extra per-field persistence work since nothing here needs to survive a full page
 * teardown except what {@link currentState}/{@link applyState} already round-trip.
 */
@Component({
  selector: 'cm-suspect-duplicate-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './suspect-duplicate-tab.component.html',
  styleUrls: ['./suspect-duplicate-tab.component.scss'],
  imports: [CommonModule, TooltipModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class SuspectDuplicateTabComponent
  extends MidasTabComponent<SuspectDuplicateState>
  implements OnInit, OnChanges
{
  readonly testIds = SuspectDuplicateTestIds;
  readonly differsLegend = FIELD_DIFFERS_LEGEND;

  /**
   * State handed back by the shell after a pill restore. Read once in `ngOnInit`; the tab owns its state
   * from then on and the shell learns about changes through {@link stateChange}.
   */
  @Input() restoredState: SuspectDuplicateState | null = null;

  /** The shell's open access-log entry id for this tab, amended by the post-commit Modify entry. */
  @Input() accessLogID = 0;

  /**
   * Whether this tab is the one currently selected in the shell's `sympl-tabs`. Drives the lazy
   * first-load — see the class doc's "Lazy load on first activation" section.
   */
  @Input() isActive = false;

  /** Every state mutation, so the shell can persist it into the pill. */
  @Output() stateChange = new EventEmitter<SuspectDuplicateState>();

  /**
   * A completed batch commit that should close the page.
   *
   * Emitted **only** when `processRequests(true)` was called — i.e. from the Unsaved-Changes modal's
   * *Save Changes*, which is this tab's equivalent of legacy's "there are pending requests, do them?"
   * → Yes → close. The in-tab footer button passes `false` and keeps the pill open on the refreshed
   * queue, because a reviewer works a queue rather than one pair (see {@link processRequests}).
   */
  @Output() processedSuccessfully = new EventEmitter<void>();

  private readonly router = inject(Router);
  private readonly suspectDuplicate = inject(SuspectDuplicateDataService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly accessLogService = inject(AccessLogService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly dictionaryService = inject(DictionaryService);
  private readonly cd = inject(ChangeDetectorRef);

  /**
   * The "Filter by Facility" panel's open state. A plain signal-gated `@if` div, not `sympl-overlay-panel`
   * — that component wraps content in its own opaque `.sympl-callout` chrome (border/shadow/padding baked
   * in, confirmed by `report-calendar.component.scss` having to `::ng-deep` override it), which fought
   * every attempt to match `PatientDataManagementPage.tsx:1159` pixel-for-pixel. A hand-positioned div
   * styled directly in this file's own SCSS is what the prototype itself does
   * (`<div className="absolute top-full right-0 mt-1 ...">`), so that is what this reproduces.
   */
  readonly facilityFilterOpen = signal(false);

  // ── Queue state ────────────────────────────────────────────────────────────────────────────────

  /** The currently displayed patient and its candidate list, as the server returned it. */
  readonly queue = signal<SuspectDuplicate | null>(null);

  /** Total patients flagged in the queue — the `M` in "Patient N of M". */
  readonly numberOfPatients = signal(0);

  /** Legacy's `lblNumPats` text (`PatientReviewMsg`), kept alongside the pager rather than replaced. */
  readonly reviewMessage = signal('');

  /** Queue-lock contention text. Non-empty means the whole queue is refused. */
  readonly lockMessage = signal('');

  /** The queue lock this session holds, 0 when none. */
  readonly lockId = signal(0);

  /** 1-based index of the displayed candidate within the patient's list (legacy `miSuspDupNo`). */
  readonly selectedDupNumOID = signal(1);

  /** The facility filter's current, applied picks (0 or more facilities). */
  readonly facilityOIDs = signal<number[]>([]);
  readonly facilityNames = signal<string[]>([]);

  /** Every facility this user may filter by, loaded once. The panel's checkbox source list. */
  readonly facilityOptions = signal<SuspectDuplicateFacilityOption[]>([]);

  /** Draft copy mutated while the panel is open — discarded on close without Apply, committed on Apply. */
  readonly draftFacilityOptions = signal<SuspectDuplicateFacilityOption[]>([]);

  /**
   * The Filter button's own label — folds the applied count into the button text itself
   * (`Filter{dupeFacilityFilter.length > 0 ? \` · ${dupeFacilityFilter.length}\` : ''}`,
   * `PatientDataManagementPage.tsx:1155`) rather than a separate summary span beside the button.
   */
  readonly facilityFilterButtonLabel = computed(() => {
    const count = this.facilityOIDs().length;
    return count > 0 ? `Filter · ${count}` : 'Filter';
  });

  /** In-flight flags, so a double-click cannot double-submit an irreversible write. */
  readonly loading = signal(false);
  readonly processing = signal(false);

  /** Guards {@link ensureLoaded} — the tab's one real network load, exactly once per component lifetime. */
  private hasLoadedOnce = false;

  /**
   * Guards {@link applyRestoredStateOnce} (AB#1779544). Angular calls `ngOnChanges` *before* `ngOnInit`
   * on first creation — when `isActive` arrives already `true` (landing directly on this tab via a pill
   * restore), that means `ensureLoaded()` can fire from `ngOnChanges` before `ngOnInit` ever runs. The
   * facility filter `ensureLoaded()`'s GET call reads must already be restored by then, or the restore
   * reloads the unfiltered queue instead of the one the reviewer had filtered to.
   */
  private hasAppliedRestoredState = false;

  /**
   * Guards {@link showLockContentionModal} — the one-time popup, not the persistent banner (which stays
   * reactive to `lockMessage()` for as long as the refusal does): a re-filter attempted while still
   * locked updates the banner again but does not re-open the popup.
   *
   * AB#1771383: this instance field alone is NOT enough to guard "once" from the reviewer's point of
   * view — switching tabs, reopening from Favorites, or leaving the module and coming back all destroy
   * and recreate this component, which used to reset this flag and re-pop the same already-dismissed
   * modal on every return visit. It now round-trips through `SuspectDuplicateState.lockContentionModalShown`
   * (`currentState()`/`applyState()`), the same persistence mechanism `lockId`/`lockMessage` already use
   * to survive that boundary, and is reset back to `false` once the lock actually clears (`applyQueuePayload`)
   * so a later, genuinely new contention still interrupts once.
   */
  private hasShownLockContentionModal = false;

  // ── The request queue ──────────────────────────────────────────────────────────────────────────

  /** Legacy's `MergeQ()`. */
  readonly pendingMerge = signal<SuspectDuplicateMergeRequest[]>([]);

  /** Legacy's `RemoveQ()`. */
  readonly pendingRemove = signal<SuspectDuplicateRemoveRequest[]>([]);

  /** Combined queue length — the `N` in "Process Requests (N)". */
  readonly pendingCount = computed(() => this.pendingMerge().length + this.pendingRemove().length);

  /** True when there is anything to commit or clear. Drives both footer actions' enablement. */
  readonly hasPendingRequests = computed(() => this.pendingCount() > 0);

  // ── Derived display ────────────────────────────────────────────────────────────────────────────

  /** True when the queue loaded but holds nothing to review — legacy's Information box. */
  readonly isQueueEmpty = computed(() => !this.lockMessage() && this.numberOfPatients() <= 0);

  /** The emptied-or-refused states both render no cards. */
  readonly hasPair = computed(
    () => !this.lockMessage() && !!this.queue()?.SelectedPatName && !!this.currentDuplicate()
  );

  /** The displayed patient's 1-based queue position — the `N` in "Patient N of M". */
  readonly selectedPatTPOOID = computed(() => Number(this.queue()?.SelectedPatTPOOID) || 0);

  /** The patient's candidate list, never null. */
  readonly duplicates = computed<SuspectDuplicateSuspectedDuplicates[]>(() => this.queue()?.SuspectedDuplicates ?? []);

  /** How many candidates the displayed patient has. */
  readonly duplicateCount = computed(() => this.duplicates().length);

  /** The candidate currently being compared. */
  readonly currentDuplicate = computed<SuspectDuplicateSuspectedDuplicates | null>(() => {
    const list = this.duplicates();
    const index = this.selectedDupNumOID() - 1;
    return index >= 0 && index < list.length ? list[index] : null;
  });

  /**
   * Pager enablement, exactly legacy's predicates (`:701-702`): position 1 has no previous and
   * position `NumberOfPatients` has no next. Note these read the *position*, not an array index —
   * `SelectedPatTPOOID` is itself the queue position.
   */
  readonly canGoPreviousPatient = computed(
    () => this.selectedPatTPOOID() > 1 && !this.loading() && !this.lockMessage()
  );
  readonly canGoNextPatient = computed(
    () =>
      this.selectedPatTPOOID() > 0 &&
      this.selectedPatTPOOID() < this.numberOfPatients() &&
      !this.loading() &&
      !this.lockMessage()
  );

  /** Candidate pager — purely client-side over the already-loaded array (legacy makes no round trip). */
  readonly canGoPreviousDuplicate = computed(() => this.selectedDupNumOID() > 1);
  readonly canGoNextDuplicate = computed(() => this.selectedDupNumOID() < this.duplicateCount());

  /**
   * The displayed candidate's queued decision, if it has one. Keyed by patient AND candidate
   * (`SuspectedDupNumOID`) — see point 3 of the class doc above.
   *
   * AB#1776173. This used to key on `SelectedPatTPOOID` alone, so a decision queued against one
   * candidate left every *other* candidate of the same patient showing the same "Queued: …" banner
   * and disabled buttons after paging with `>`/`<` — stale state the reviewer never actually set for
   * the candidate they were now looking at. Legacy's own candidate pager re-checks per candidate
   * (`SuspectDuplicate.vb:1041-1056`, `:1082-1097`); this now matches.
   */
  readonly queuedMergeForPatient = computed<SuspectDuplicateMergeRequest | null>(
    () =>
      this.pendingMerge().find(
        (row) => row.SelectedPatTPOOID === this.selectedPatTPOOID() && row.SuspectedDupNumOID === this.selectedDupNumOID()
      ) ?? null
  );
  readonly queuedRemoveForPatient = computed<SuspectDuplicateRemoveRequest | null>(
    () =>
      this.pendingRemove().find(
        (row) => row.SelectedPatTPOOID === this.selectedPatTPOOID() && row.SuspectedDupNumOID === this.selectedDupNumOID()
      ) ?? null
  );

  /** True when the displayed patient already carries a decision — legacy's `lblReqs.Text <> ""`. */
  readonly hasQueuedRequestForPatient = computed(
    () => !!this.queuedMergeForPatient() || !!this.queuedRemoveForPatient()
  );

  /**
   * The standing banner legacy renders in `lblReqs` — red for a merge, blue for a removal.
   *
   * Recomputed from the queues rather than stored, which is what legacy's own `WhichDup` does on every
   * patient load; storing it was the source of legacy's awkward `strlblReqs` save/restore dance around
   * the candidate pager (`:1046-1070`).
   */
  readonly queuedBanner = computed<string>(() => {
    const merge = this.queuedMergeForPatient();
    if (merge) {
      const names = this.mergeDirectionNames(merge.MergeOption ?? '');
      return queuedMergeMessage(names.from, names.to);
    }
    return this.queuedRemoveForPatient() ? QUEUED_REMOVE_MESSAGE : '';
  });

  /** True for the merge banner, so the template can colour it as legacy does. */
  readonly queuedBannerIsMerge = computed(() => !!this.queuedMergeForPatient());

  /**
   * True when the current patient's queued decision is "Merge keeping this record" on THIS
   * (selected-patient) card — drives that card's own "Change" button, which replaces its normal
   * action button and resets the decision via the existing `cancelQueuedRequest()`.
   */
  readonly hasPatientSideDecision = computed(
    () => this.queuedMergeForPatient()?.MergeOption === SUSPECT_DUPLICATE_MERGE_OPTION.Left
  );

  /**
   * True when the current patient's queued decision touches the duplicate card — either "Merge
   * keeping this record" (right) or "Mark as Different", both of which only ever queue on this
   * card — drives that card's own "Change" button.
   */
  readonly hasDuplicateSideDecision = computed(
    () =>
      this.queuedMergeForPatient()?.MergeOption === SUSPECT_DUPLICATE_MERGE_OPTION.Right ||
      !!this.queuedRemoveForPatient()
  );

  /** `SuspectedDupMPIRule`, uppercased per the design (D-10). */
  readonly matchRule = computed(() => (this.currentDuplicate()?.SuspectedDupMPIRule ?? '').toUpperCase());

  /** The selected patient's display name, with legacy's server-authored leading `*` stripped. */
  readonly patientName = computed(() => this.stripLeadingAsterisk(this.queue()?.SelectedPatName));

  /** The candidate's display name, same stripping. */
  readonly duplicateName = computed(() => this.stripLeadingAsterisk(this.currentDuplicate()?.SuspectedDupPatName));

  /** Card captions, matching legacy's dynamic grid column captions (`:691`, `:748`). */
  /** `#-` rather than `#0` when nothing is loaded — the design's dashed-placeholder rule for an empty result. */
  readonly patientCardTitle = computed(
    () => `Patient #${this.selectedPatTPOOID() > 0 ? this.selectedPatTPOOID() : '-'}`
  );
  readonly duplicateCardTitle = computed(() => {
    const count = this.duplicateCount();
    // Plural, matching the tab's own name ("Suspected Duplicates") — not the singular "Suspected Duplicate".
    return `Suspected Duplicates ${count > 0 ? this.selectedDupNumOID() : '-'} of ${count > 0 ? count : '-'}`;
  });

  /**
   * The demographic rows for both cards, with the pairwise diff already resolved.
   *
   * **`Other ID 1-4` are deliberately absent** (divergence D-11): legacy renders four of them from
   * `SelectedPatIDNumbers()` / `SuspectedDupPatIDNumbers()` at grid positions 9-12, and none of the four
   * design screens show them. Still unconfirmed — the payload carries the arrays, so reinstating them is
   * a template change here plus two more rows in this list, not new plumbing.
   */
  readonly fieldRows = computed<SuspectDuplicateFieldRow[]>(() => {
    // Falls back to an all-blank shell rather than returning `[]` when nothing is loaded (empty queue, no
    // filter match) — the design wants the same labelled row list with dashed values (`cellText`'s own
    // empty-string fallback), not the whole list disappearing.
    const patient = this.queue() ?? ({} as Partial<SuspectDuplicate>);
    const duplicate = this.currentDuplicate() ?? ({} as Partial<SuspectDuplicateSuspectedDuplicates>);

    const rows: Omit<SuspectDuplicateFieldRow, 'differs'>[] = [
      {
        key: 'birthdate-sex',
        label: 'BIRTHDATE/SEX',
        // Legacy composes these two into one cell with a single space (`:684`, `:719`).
        patientValue: this.joinWithSpace(patient.SelectedPatDOB, patient.SelectedPatSex),
        duplicateValue: this.joinWithSpace(duplicate.SuspectedDupPatDOB, duplicate.SuspectedDupPatSex),
      },
      {
        key: 'universal-id',
        label: 'UNIVERSAL ID',
        patientValue: patient.SelectedPatUNVID ?? '',
        duplicateValue: duplicate.SuspectedDupPatUNVID ?? '',
      },
      {
        key: 'ssn',
        label: 'SOCIAL SECURITY #',
        patientValue: patient.SelectedPatSSN ?? '',
        duplicateValue: duplicate.SuspectedDupPatSSN ?? '',
      },
      {
        key: 'address1',
        label: 'ADDRESS LINE 1',
        patientValue: patient.SelectedPatAddress1 ?? '',
        duplicateValue: duplicate.SuspectedDupPatAddress1 ?? '',
      },
      {
        key: 'address2',
        label: 'ADDRESS LINE 2',
        patientValue: patient.SelectedPatAddress2 ?? '',
        duplicateValue: duplicate.SuspectedDupPatAddress2 ?? '',
      },
      {
        key: 'city-state-zip',
        label: 'CITY, STATE, ZIP',
        patientValue: this.composeCityStateZip(
          patient.SelectedPatCity,
          patient.SelectedPatState,
          patient.SelectedPatHomeZIP
        ),
        duplicateValue: this.composeCityStateZip(
          duplicate.SuspectedDupPatCity,
          duplicate.SuspectedDupPatState,
          duplicate.SuspectedDupPatHomeZIP
        ),
      },
      {
        key: 'home-phone',
        label: 'HOME PHONE',
        patientValue: patient.SelectedPatHomePhone ?? '',
        duplicateValue: duplicate.SuspectedDupPatHomePhone ?? '',
      },
    ];

    return rows.map((row) => ({ ...row, differs: this.valuesDiffer(row.patientValue, row.duplicateValue) }));
  });

  /**
   * Whether the two names differ, so the name line can carry the same marker as the rows.
   *
   * Compared on the **stripped** names, so legacy's own unexplained leading `*` on
   * `SuspectedDupPatName` can never by itself make two identical names look different — which is the
   * practical reason D-9 has to be resolved one way or the other rather than left to collide.
   */
  readonly nameDiffers = computed(() => this.valuesDiffer(this.patientName(), this.duplicateName()));

  /**
   * Whether this user may open Patient Explorer at all (CF-026 — permission asymmetry).
   *
   * Gated on the **target's** function code (`NAV`), never on `SDUP`: holding the duplicate-review
   * function says nothing about holding Navigator, and legacy's own traverse would simply be refused
   * downstream. Computed once per render rather than checked inside the click so the affordance itself
   * can be disabled.
   */
  readonly canOpenPatientExplorer = computed(
    () => this.authenticationService.getSubLevelSecurityLevelForFunction(MidasFunctions.NAV) >= 0
  );

  constructor(modalService: BsModalService) {
    super(modalService);

    // No reactive form control left on this tab — the facility filter is now a plain checkbox panel
    // (D-6), not a `cm-dictionary` ControlValueAccessor. `theForm` stays an empty group because
    // `MidasTabComponent` requires one; dirty-tracking for this tab goes through `isSuspectDuplicatePending`
    // in the shell, never through `theForm.dirty`, matching the class doc's "Locking"/"Read-only" notes.
    this.theForm = new UntypedFormGroup({});
  }

  override ngOnInit(): void {
    // Restoring the non-network part of the pill's state (facility picks, pending queue) is cheap and
    // synchronous, so it happens unconditionally — only the two network calls below wait on
    // `isActive`. Without this split, switching to this tab later would restore state that was already
    // stale by the time the reviewer actually looked at it.
    this.applyRestoredStateOnce();

    if (this.isActive) {
      this.ensureLoaded();
    }
  }

  /** `isActive` arriving (or changing) after construction — e.g. the reviewer switches to this tab later. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes.isActive && this.isActive) {
      // AB#1779544: on first creation, Angular calls `ngOnChanges` before `ngOnInit` — when the pill
      // restore lands directly on this tab, `isActive` is already `true` here, so without this call the
      // GET `ensureLoaded()` is about to fire would read the facility filter's un-restored default
      // (empty) instead of whatever the reviewer had applied.
      this.applyRestoredStateOnce();
      this.ensureLoaded();
    }
  }

  /**
   * Applies the pill's restored state exactly once, however this component's lifecycle hooks happen to
   * fire (see `ngOnChanges`'s own doc comment, AB#1779544) — idempotent so calling it from both never
   * double-applies.
   */
  private applyRestoredStateOnce(): void {
    if (this.hasAppliedRestoredState || !this.restoredState) {
      return;
    }
    this.hasAppliedRestoredState = true;
    this.applyState(this.restoredState);
    this.emitState();
  }

  /**
   * Runs the tab's one real network load — exactly once per component lifetime (the shell never
   * destroys/recreates this component on tab switch, so one in-memory flag is sufficient; see the class
   * doc's "Lazy load on first activation"). Safe to call from both `ngOnInit` and `ngOnChanges`, in
   * whichever order Angular's own input-then-lifecycle sequencing happens to invoke them, since the
   * second caller is always a no-op once the first has run.
   */
  private ensureLoaded(): void {
    if (this.hasLoadedOnce) {
      return;
    }
    this.hasLoadedOnce = true;

    // The facility list is only useful once the queue itself is actually usable — if the FIRST load
    // comes back locked, the filter is disabled anyway (see the template), so there is no point
    // spending a round trip on it. `loadQueue`'s own `next` handler only fires it once it knows the
    // answer, instead of firing it unconditionally in parallel the way this used to.
    if (this.restoredState) {
      // The pair itself is never persisted (two patients' SSNs would land in session storage — see
      // `SuspectDuplicateState`), so a restore has to re-read it. This also re-takes the queue lock,
      // which is correct: teardown released the previous one. The restored candidate index travels
      // alongside the anchor (AB#1779544) so it can be re-asserted after the fresh load's own
      // `applyPatient` call defaults it back to 1 — see `loadQueue`.
      this.loadQueue(
        this.restoredState.selectedPatTPOOID,
        true,
        this.restoredState.selectedDupNumOID,
        this.restoredState.anchorPatientName
      );
      return;
    }

    this.loadQueue(0, true);
  }

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // Loading and filtering
  // ───────────────────────────────────────────────────────────────────────────────────────────────

  /**
   * Loads or re-filters the queue, releasing any lock this session already holds first.
   *
   * @param restoreAnchorTPOOID when restoring a pill, the queue position to page forward to (see
   * {@link walkToPosition} — no anchor name is needed any more, since the walk re-reads whichever
   * patient is currently loaded at each step rather than looking one up by name)
   * @param loadFacilityOptionsIfUnlocked true only from {@link ensureLoaded}'s own first call — fetches
   * the facility checkbox list right after this response, but only when the queue actually came back
   * usable. A re-filter (`applyFacilityFilter`) never passes this: the list is already loaded by then.
   * @param restoreDupNumOID when restoring a pill, the candidate index to re-assert once the patient
   * pager settles (AB#1779544) — a fresh/navigated `applyPatient` call always defaults this to 1 (or to
   * a queued decision's index), which silently overwrote whatever position the reviewer was actually on.
   * @param restoreAnchorName when restoring a pill AND the restore lands behind the default position
   * (see {@link walkToPosition}'s "backward" branch), the exact patient name to jump to directly —
   * unused on the (more common) forward case, which never needs a name at all.
   */
  private loadQueue(
    restoreAnchorTPOOID = 0,
    loadFacilityOptionsIfUnlocked = false,
    restoreDupNumOID = 0,
    restoreAnchorName = ''
  ): void {
    // Every load re-takes the lock and returns a NEW id, so the previous one must go or it is orphaned
    // for the rest of the session — locking out the next reviewer and the legacy WinForms client, which
    // contends over the same globref.
    this.releaseCurrentLock();

    this.loading.set(true);

    this.subSink.sink = this.suspectDuplicate.getQueue(this.facilityOIDs()).subscribe({
      next: (payload) => {
        this.loading.set(false);
        this.applyQueuePayload(payload);

        if (loadFacilityOptionsIfUnlocked && !this.lockMessage()) {
          this.loadFacilityOptions();
        }

        // Restoring mid-queue: the load always lands on the queue's own default entry (not necessarily
        // position 1 — this is a persistent, system-wide review queue, so "default" is wherever the
        // first still-unreviewed pair happens to sit, and it can land on EITHER side of the restored
        // position), so page back to where the reviewer actually was. Guarded on actually having landed
        // somewhere else, so a restore already at the default position makes no extra round trip.
        //
        // AB#1779544 (4th pass). Confirmed live, deterministically, both through this walk and through
        // the manual Previous button: `Previous` returns null when the anchor is the queue's own fresh
        // default landing position, even nowhere near either end of the queue — a server/Cache-side
        // limitation outside this repo (see `walkToPosition`'s doc comment), not a timing issue. The
        // backward case is handled by {@link walkToPosition} via an exact-name jump instead.
        if (
          restoreAnchorTPOOID > 0 &&
          restoreAnchorTPOOID !== this.selectedPatTPOOID() &&
          !this.lockMessage() &&
          this.numberOfPatients() > 0
        ) {
          this.walkToPosition(restoreAnchorTPOOID, restoreDupNumOID, restoreAnchorName);
          return;
        }

        // Still on patient 1 (nothing to page back to), but the candidate pager within that one patient
        // may still need restoring — AB#1779544.
        if (restoreDupNumOID > 1 && !this.lockMessage()) {
          this.restoreDupNumOIDIfValid(restoreDupNumOID);
        }

        this.emitState();
        this.cd?.detectChanges();
      },
      error: (err) => {
        this.loading.set(false);
        console.error('Unable to load the suspected duplicate queue', err);
        this.toastService.ErrorToast(QUEUE_LOAD_FAILED_TITLE, QUEUE_LOAD_FAILED_MESSAGE);
        this.cd?.detectChanges();
      },
    });
  }

  /**
   * Folds a queue/patient payload into the tab's signals.
   *
   * Lock fields are only read from a **queue** response — a navigate response carries neither, and
   * overwriting the held `LockID` with its 0 would strand the lock (see {@link applyPatient}).
   */
  private applyQueuePayload(payload: SuspectDuplicate | null): void {
    const lockMessage = payload?.LockMessage ?? '';
    this.lockMessage.set(lockMessage);
    this.lockId.set(Number(payload?.LockID) > 0 ? Number(payload.LockID) : 0);
    this.numberOfPatients.set(Number(payload?.NumberOfPatients) || 0);
    this.reviewMessage.set(payload?.PatientReviewMsg ?? '');

    if (lockMessage) {
      // Refused: legacy shows the message and renders no data at all. Clearing the pair is what keeps a
      // previously-loaded queue from sitting behind the contention bar looking actionable.
      this.queue.set(null);
      // One-time modal + persistent banner, matching Move Encounter / Change Encounter Facility's own
      // `showLockContentionModal` convention (D-12) — the banner (template, gated on `lockMessage()`)
      // stays up for as long as the refusal does and updates on every attempt, but the popup itself is
      // guarded to once per session (`hasShownLockContentionModal`): a re-filter attempted while still
      // locked refreshes the banner without re-interrupting the reviewer with the same popup again.
      this.showLockContentionModal(lockMessage);
      return;
    }

    // Uncontended load — clears the one-shot guard so a LATER, genuinely new lock still interrupts
    // the reviewer once, rather than staying permanently suppressed by an earlier, already-resolved
    // contention this same tab instance (or a restored one) once showed the modal for.
    this.hasShownLockContentionModal = false;
    this.applyPatient(payload);
  }

  /**
   * The one-time "queue is locked" popup. Single `Continue` button (primary, closes) — not the
   * Cancel/Open-as-Read-Only pair `Navigation.showRecordIsLockedMessage` offers elsewhere, because this
   * screen has no inquiry code to relaunch under (same reasoning the two sibling tabs' own doc comments
   * give). `MessageIcon.warning`, not `.error` — this is contention, not a validation failure.
   */
  private showLockContentionModal(lockMessage: string): void {
    if (this.hasShownLockContentionModal) {
      return;
    }
    this.hasShownLockContentionModal = true;

    this.openMessage(
      SUSPECT_DUPLICATE_LOCKED_TITLE,
      `${lockMessage} ${LOCK_CONTENTION_MODAL_SUFFIX}`,
      MessageIcon.warning,
      [{ text: 'Continue', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  /**
   * Folds one patient (and its candidate list) into the tab's signals, and re-derives which candidate
   * to show.
   *
   * Reproduces legacy's `WhichDup` (`:806-856`): when the incoming patient already carries a queued
   * decision, jump straight to the candidate that decision was recorded against; otherwise start at the
   * first. Without this, paging to a patient with a pending merge would show candidate 1 beside a banner
   * describing a decision about candidate 3.
   *
   * @param preferredDupNumOID AB#1779544 — a candidate index to use instead of the queued-decision-or-1
   * default, passed only when this call is fulfilling a pill restore (see {@link navigateToPatient} /
   * {@link loadQueue}). Without this, restoring to a patient the reviewer had paged to candidate 3 of
   * silently reset the candidate pager to 1 — `applyPatient` had no way to know a restore was in
   * progress and always recomputed the index from scratch.
   */
  private applyPatient(payload: SuspectDuplicate | null, preferredDupNumOID?: number): void {
    this.queue.set(payload ?? null);

    if (preferredDupNumOID && this.restoreDupNumOIDIfValid(preferredDupNumOID)) {
      return;
    }

    const patientPosition = Number(payload?.SelectedPatTPOOID) || 0;
    const queued =
      this.pendingMerge().find((row) => row.SelectedPatTPOOID === patientPosition) ??
      this.pendingRemove().find((row) => row.SelectedPatTPOOID === patientPosition);

    const candidateCount = payload?.SuspectedDuplicates?.length ?? 0;
    const target = Number(queued?.SuspectedDupNumOID) || 1;
    // Clamped: a queued index can outlive a candidate list that came back shorter than last time.
    this.selectedDupNumOID.set(target >= 1 && target <= candidateCount ? target : 1);
  }

  /**
   * Sets {@link selectedDupNumOID} to `preferredDupNumOID` when it is still a valid index into the
   * currently loaded candidate list, otherwise leaves it untouched. Returns whether it applied, so a
   * caller can fall back to its own default when a restored index has outlived a shorter candidate list.
   */
  private restoreDupNumOIDIfValid(preferredDupNumOID: number): boolean {
    if (preferredDupNumOID >= 1 && preferredDupNumOID <= this.duplicateCount()) {
      this.selectedDupNumOID.set(preferredDupNumOID);
      return true;
    }
    return false;
  }

  /**
   * Loads the facility checkbox list once, up front — a plain dictionary fetch (not the search-as-you-type
   * `cm-dictionary` popup), same dictionary/filter legacy's `dicFilterFacility` used
   * (`Facilities` + `FacilitiesForUser` + `filterParameter="E"`).
   */
  private loadFacilityOptions(): void {
    this.subSink.sink = this.dictionaryService
      // 'Facility_501' — the same literal `DictionaryEnum.Facilities` resolves to for `cm-dictionary`'s
      // own `dictionary="Facilities"` input (`src/cm-core/classes/dictionaries.ts`).
      .getDictionary('Facility_501', { Filter: 'FacilitiesForUser', FilterParameter: 'E', MaxToReturn: 9999 }, false)
      .subscribe({
        next: (response) => {
          const rows: Array<{ OID: string | number; Name?: string; Description?: string }> =
            response?.Results?.Dict ?? [];
          // Checked against whatever `facilityOIDs()` already holds — set synchronously by `applyState`
          // on a pill restore before this async response can arrive; empty on a fresh load, so every box
          // starts unchecked there.
          const restoredOIDs = this.facilityOIDs();
          const options: SuspectDuplicateFacilityOption[] = rows
            .map((row) => ({
              OID: Number(row.OID) || 0,
              Name: row.Description ?? row.Name ?? '',
              checked: false,
            }))
            .filter((option) => option.OID > 0)
            .map((option) => ({ ...option, checked: restoredOIDs.includes(option.OID) }));
          this.facilityOptions.set(options);
          this.draftFacilityOptions.set(options);
          this.cd?.detectChanges();
        },
        error: (err) => console.error('Unable to load the facility filter list', err),
      });
  }

  /** Toolbar button — opens the panel on a draft copy of the applied selection, or discards an unapplied one on close. */
  toggleFacilityFilterPopup(): void {
    this.draftFacilityOptions.set(this.facilityOptions());
    this.facilityFilterOpen.update((open) => !open);
  }

  /** Backdrop click — same close-without-applying as toggling the trigger button shut. */
  closeFacilityFilterPopup(): void {
    this.draftFacilityOptions.set(this.facilityOptions());
    this.facilityFilterOpen.set(false);
  }

  /** One checkbox toggled in the open panel — draft only, not applied until {@link applyFacilityFilter}. */
  onFacilityCheckChange(oid: number): void {
    this.draftFacilityOptions.update((options) =>
      options.map((option) => (option.OID === oid ? { ...option, checked: !option.checked } : option))
    );
  }

  /** Panel's "Clear" — empties the draft (and, since nothing survives Apply from here, the applied filter too). */
  clearFacilityFilter(): void {
    this.draftFacilityOptions.update((options) => options.map((option) => ({ ...option, checked: false })));
    this.applyFacilityFilter();
  }

  /**
   * Panel's "Apply" — commits the draft selection and re-filters the whole queue. Legacy re-runs its
   * whole `FormDataLoad` on `dicFilterFacility_Validated` (`:1337-1345`); any number of picks here route
   * through the one WebAPI endpoint, which walks and merges every selected facility server-side
   * (`SuspectDuplicateDataService.getQueue` posts the id list the endpoint expects — the former separate
   * multi-facility endpoint is retired).
   */
  applyFacilityFilter(): void {
    if (this.isInquiry) {
      return;
    }

    const picked = this.draftFacilityOptions().filter((option) => option.checked);
    this.facilityOptions.set(
      this.facilityOptions().map((option) => ({
        ...option,
        checked: picked.some((p) => p.OID === option.OID),
      }))
    );
    this.facilityOIDs.set(picked.map((option) => option.OID));
    this.facilityNames.set(picked.map((option) => option.Name));

    this.facilityFilterOpen.set(false);
    this.loadQueue();
  }

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // Paging
  // ───────────────────────────────────────────────────────────────────────────────────────────────

  /** Previous patient — a server round trip, as in legacy. */
  previousPatient(): void {
    if (!this.canGoPreviousPatient()) {
      return;
    }
    this.navigateToPatient(
      this.queue()?.SelectedPatName ?? '',
      SUSPECT_DUPLICATE_LOOKUP.Previous,
      this.selectedPatTPOOID()
    );
  }

  /** Next patient — a server round trip, as in legacy. */
  nextPatient(): void {
    if (!this.canGoNextPatient()) {
      return;
    }
    this.navigateToPatient(
      this.queue()?.SelectedPatName ?? '',
      SUSPECT_DUPLICATE_LOOKUP.Next,
      this.selectedPatTPOOID()
    );
  }

  /**
   * Issues one patient-level page.
   *
   * ⚠ The anchor name sent here is the **raw** `SelectedPatName` off the payload, not the
   * asterisk-stripped display name: the server matches it against its own stored value, so stripping it
   * first would be a lookup for a patient that does not exist under that name.
   */
  private navigateToPatient(anchorName: string, lookupOption: number, anchorTPOOID: number): void {
    this.loading.set(true);

    this.subSink.sink = this.suspectDuplicate.navigate(anchorName, lookupOption, anchorTPOOID).subscribe({
      next: (payload) => {
        this.loading.set(false);
        // AB#1776153. `payload` is `null` for "nothing to move to" — the WebAPI returns that as a 200,
        // not a 404 (see `SuspectDuplicateController.Navigate`'s own doc comment), specifically so this
        // never reaches `error:` below and never trips `LoaderInterceptor`'s blanket error toast for what
        // is a normal, expected outcome. Legacy's own posture here is to stay put ("this should not
        // happen but we try to handle it sensibly anyway", `:1017`), so the current pair is left on
        // screen rather than blanked — deliberately NOT calling `applyPatient(null)`, which would zero
        // `queue()` and blank the cards.
        if (!payload) {
          this.cd?.detectChanges();
          return;
        }
        // Deliberately `applyPatient`, not `applyQueuePayload`: a navigate response carries no lock, so
        // routing it through the lock-reading path would zero the `LockID` this session is holding and
        // the release on exit would then be a no-op — the orphaned-lock half of CF-008/CF-024.
        this.applyPatient(payload);
        this.emitState();
        this.cd?.detectChanges();
      },
      error: (err) => {
        this.loading.set(false);
        // Now only genuine transport/exception failures — see the `next:` null-check above for the
        // "nothing to move to" case this used to also handle.
        console.error('Unable to page the suspected duplicate queue', err);
        this.cd?.detectChanges();
      },
    });
  }

  /**
   * Pill-restore position fallback: walks forward from the queue's default landing position to
   * `targetTPOOID` one `Next` call at a time.
   *
   * `Next` is the one navigation mechanism confirmed end to end by legacy's own Prev/Next buttons
   * (`PrevNextPat_Click`, `SuspectDuplicate.vb:1005-1021`) and is already aggregate-queue aware
   * server-side (`NavigateSuspectDuplicateQueryHandler.HandleAggregateNavigate`), so this also covers a
   * multi-facility-filtered restore for free. Costs one round trip per position crossed, but this only
   * ever runs once, on a pill restore.
   *
   * **Forward only.** The "default" landing position is not bounded — live testing (AB#1779544) showed
   * two consecutive fresh loads under the *same* filter land on different default positions (36, then
   * 1), so the restore target can be on either side of it. When the target is *behind* the default
   * landing, this delegates to {@link jumpToPosition} instead of walking `Previous`: live testing (both
   * through this walk and through the manual Previous button) confirmed `Previous` deterministically
   * returns null when fired from the queue's own fresh default landing position, even nowhere near
   * either end of the queue — a server/Cache-side limitation outside this repo.
   *
   * `stepsRemaining` is a runaway guard, not an expected limit: a well-behaved server advances by exactly
   * one position per call, so this always terminates in `targetTPOOID - currentPosition` steps.
   */
  private walkToPosition(
    targetTPOOID: number,
    preferredDupNumOID: number | undefined,
    anchorPatientName: string,
    stepsRemaining = 500
  ): void {
    const currentPosition = this.selectedPatTPOOID();
    if (!(currentPosition > 0) || currentPosition === targetTPOOID || stepsRemaining <= 0) {
      this.cd?.detectChanges();
      return;
    }

    if (currentPosition > targetTPOOID) {
      this.jumpToPosition(targetTPOOID, preferredDupNumOID, anchorPatientName);
      return;
    }

    this.loading.set(true);
    this.subSink.sink = this.suspectDuplicate
      .navigate(this.queue()?.SelectedPatName ?? '', SUSPECT_DUPLICATE_LOOKUP.Next, currentPosition)
      .subscribe({
        next: (payload) => {
          this.loading.set(false);

          if (!payload) {
            // Nothing further in that direction — stay on whatever position was reached.
            this.cd?.detectChanges();
            return;
          }

          const newPosition = Number(payload.SelectedPatTPOOID) || 0;
          const reachedTarget = newPosition >= targetTPOOID;
          this.applyPatient(payload, reachedTarget ? preferredDupNumOID : undefined);
          this.emitState();
          this.cd?.detectChanges();

          if (!reachedTarget) {
            this.walkToPosition(targetTPOOID, preferredDupNumOID, anchorPatientName, stepsRemaining - 1);
          }
        },
        error: (err) => {
          this.loading.set(false);
          console.error('Unable to walk the suspected duplicate queue to the restored position', err);
          this.cd?.detectChanges();
        },
      });
  }

  /**
   * Pill-restore position fallback for the backward case (AB#1779544): jumps directly to `targetTPOOID`
   * via the exact patient name captured when the reviewer left, in one round trip — `Previous` is not an
   * option here (see {@link walkToPosition}'s doc comment).
   *
   * This is the same `LookupOption 0` an earlier pass at this bug tried and rejected, but on a
   * materially different parameter shape: legacy's only use of that option, `dicGoTo_Validated`
   * (`SuspectDuplicate.vb:1164-1176`), passes a **dictionary OID** and does a NAME-PREFIX match against
   * `Dictionary.SuspectedDuplicate` (file #81) — a different identifier space entirely, where a
   * plausible-but-wrong match is expected behaviour, not a bug. Here the name is the reviewer's own
   * exact, previously-displayed `SelectedPatName`, paired with the exact queue position it was shown
   * at — a real identity check, not a prefix search. Verified rather than trusted regardless: the
   * response must echo back both that name and that position before it is ever displayed, so a
   * resolver that silently matches the wrong patient can never surface PHI for someone else.
   */
  private jumpToPosition(targetTPOOID: number, preferredDupNumOID: number | undefined, anchorPatientName: string): void {
    if (!anchorPatientName) {
      // An old session-storage entry predating this field, or one that was never populated — nothing
      // safe to jump to. Stay on the default landing rather than guess.
      this.cd?.detectChanges();
      return;
    }

    this.loading.set(true);
    this.subSink.sink = this.suspectDuplicate
      .navigate(anchorPatientName, SUSPECT_DUPLICATE_LOOKUP.Selected, targetTPOOID)
      .subscribe({
        next: (payload) => {
          this.loading.set(false);

          const matchesTarget =
            !!payload && Number(payload.SelectedPatTPOOID) === targetTPOOID && payload.SelectedPatName === anchorPatientName;

          if (!matchesTarget) {
            // Either nothing came back, or it came back for a DIFFERENT patient than the one named —
            // never display an unverified pair. Stay on the default landing instead of guessing.
            console.warn(
              'Suspected Duplicate restore: exact-name jump did not return the expected patient; staying on the default queue position.'
            );
            this.cd?.detectChanges();
            return;
          }

          this.applyPatient(payload, preferredDupNumOID);
          this.emitState();
          this.cd?.detectChanges();
        },
        error: (err) => {
          this.loading.set(false);
          console.error('Unable to jump the suspected duplicate queue to the restored position', err);
          this.cd?.detectChanges();
        },
      });
  }

  /** Previous candidate — client-side only, over the already-loaded array (legacy makes no call). */
  previousDuplicate(): void {
    if (!this.canGoPreviousDuplicate()) {
      return;
    }
    this.selectedDupNumOID.update((value) => value - 1);
    this.emitState();
  }

  /** Next candidate — client-side only. */
  nextDuplicate(): void {
    if (!this.canGoNextDuplicate()) {
      return;
    }
    this.selectedDupNumOID.update((value) => value + 1);
    this.emitState();
  }

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // Queueing decisions
  // ───────────────────────────────────────────────────────────────────────────────────────────────

  /**
   * "Merge keeping this record" on the **selected-patient** card — keep the selected patient, retire the
   * suspected duplicate. Legacy's `Merge &Left <==` (`MergeOption: "left"`).
   */
  queueMergeKeepingPatient(): void {
    this.queueMerge(SUSPECT_DUPLICATE_MERGE_OPTION.Left);
  }

  /**
   * "Merge keeping this record" on the **suspected-duplicate** card — keep the duplicate, retire the
   * selected patient. Legacy's `Merge &Right ==>` (`MergeOption: "right"`).
   */
  queueMergeKeepingDuplicate(): void {
    this.queueMerge(SUSPECT_DUPLICATE_MERGE_OPTION.Right);
  }

  /**
   * Confirms, then queues a merge decision. Nothing is written to the server here — the confirmation
   * text says so in legacy's own words.
   *
   * The action link stays clickable and this explains the refusal, rather than the link being disabled
   * with no message anywhere (CF-001 in its selection-prerequisite form; legacy disables the button
   * instead, which is the behaviour this deliberately diverges from per the form-specific standards
   * note).
   */
  private queueMerge(mergeOption: string): void {
    if (!this.canQueueDecision()) {
      return;
    }

    const names = this.mergeDirectionNames(mergeOption);

    this.openMessage(CONFIRM_MERGE_HEADER, confirmMergeMessage(names.from, names.to), MessageIcon.warning, [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Continue', value: 'Continue', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ])
      .pipe(take(1))
      .subscribe(() => {
        // Both conditions checked, and the sentinel is a word rather than '' — a cancel must never be
        // mistaken for the confirm (CF-008).
        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'Continue') {
          this.pendingMerge.update((rows) => [
            ...rows,
            {
              SelectedPatTPOOID: this.selectedPatTPOOID(),
              SuspectedDupNumOID: this.selectedDupNumOID(),
              MergeOption: mergeOption,
            },
          ]);
          this.emitState();
          this.cd?.detectChanges();
        }
      });
  }

  /**
   * "Mark as Different" — queues a removal. **No confirmation**, matching legacy, which asks on a merge
   * and not on this. That asymmetry is real and deliberate, not an oversight to "fix".
   */
  queueMarkAsDifferent(): void {
    if (!this.canQueueDecision()) {
      return;
    }

    this.pendingRemove.update((rows) => [
      ...rows,
      {
        SelectedPatTPOOID: this.selectedPatTPOOID(),
        SuspectedDupNumOID: this.selectedDupNumOID(),
      },
    ]);
    this.emitState();
  }

  /**
   * The shared precondition for queueing anything: edit mode, a loaded pair, and no decision already
   * standing for this **candidate** (patient + `SuspectedDupNumOID` — see the class doc, point 3). A
   * different candidate of the same patient may independently have its own queued decision; that does
   * not block this one.
   */
  private canQueueDecision(): boolean {
    if (this.isInquiry || !this.hasPair()) {
      return false;
    }

    if (this.hasQueuedRequestForPatient()) {
      this.openMessage(SUSPECT_DUPLICATE_TITLE, REQUEST_ALREADY_QUEUED_MESSAGE, MessageIcon.error);
      return false;
    }

    return true;
  }

  /**
   * "Cancel This Request" — drops the queued decision for the displayed candidate. Legacy's
   * `btnRmvReq` (`:1111-1162`).
   *
   * AB#1776173. Filters by patient position AND candidate index together — the same two-field key
   * `queuedMergeForPatient`/`queuedRemoveForPatient` use — so this removes exactly the one row the
   * banner is describing, not every queued decision the patient happens to carry across its other
   * candidates.
   */
  cancelQueuedRequest(): void {
    if (this.isInquiry || !this.hasQueuedRequestForPatient()) {
      return;
    }

    const patientPosition = this.selectedPatTPOOID();
    const candidateIndex = this.selectedDupNumOID();
    this.pendingMerge.update((rows) =>
      rows.filter((row) => !(row.SelectedPatTPOOID === patientPosition && row.SuspectedDupNumOID === candidateIndex))
    );
    this.pendingRemove.update((rows) =>
      rows.filter((row) => !(row.SelectedPatTPOOID === patientPosition && row.SuspectedDupNumOID === candidateIndex))
    );
    this.emitState();
  }

  /**
   * "Clear All Requests" — empties both queues with no server call. Legacy's `btnClear` (`:1204-1217`).
   *
   * Legacy clears without asking; this confirms first, matching the Merge Patient sibling's own Clear.
   * Discarding an afternoon's worth of queued decisions on one click is worth one question, and nothing
   * is lost by asking.
   */
  clearAllRequests(): void {
    if (this.isInquiry) {
      return;
    }

    if (!this.hasPendingRequests()) {
      this.openMessage(SUSPECT_DUPLICATE_TITLE, NO_PENDING_REQUESTS_MESSAGE, MessageIcon.error);
      return;
    }

    this.openMessage(CLEAR_REQUESTS_TITLE, CLEAR_REQUESTS_MESSAGE, MessageIcon.warning, [
      { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ])
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'Yes') {
          this.pendingMerge.set([]);
          this.pendingRemove.set([]);
          this.emitState();
          this.cd?.detectChanges();
        }
      });
  }

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // The mutating action
  // ───────────────────────────────────────────────────────────────────────────────────────────────

  /**
   * "Process Requests (N)" — commits every queued decision in one call. Irreversible.
   *
   * @param closeOnSuccess `true` only from the Unsaved-Changes modal's *Save Changes* (legacy's
   * "there are pending requests — do them?" → Yes → close). The footer button passes `false`.
   *
   * **On success the tab stays on a reloaded queue rather than closing** — legacy closes the form
   * immediately (`:1271-1274`), and this is a deliberate divergence: the queue is a work list, the
   * reviewer has just told us they are working it, and every shipped sibling in this shell keeps its
   * pill open after its own action for the same reason. The reload is not optional, though — the
   * committed pairs are gone from the server's queue, so the positions this tab is holding no longer
   * mean what they did.
   *
   * Every success action lives in the `next` handler rather than chained after `subscribe`, so no outer
   * subscriber can mistake a refusal for a completion (CF-008).
   */
  processRequests(closeOnSuccess = false): void {
    if (this.isInquiry || this.processing() || this.loading()) {
      return;
    }

    if (!this.hasPendingRequests()) {
      this.openMessage(SUSPECT_DUPLICATE_TITLE, NO_PENDING_REQUESTS_MESSAGE, MessageIcon.error);
      return;
    }

    this.processing.set(true);

    const mergeData = this.pendingMerge();
    const removeData = this.pendingRemove();
    const committedCount = mergeData.length + removeData.length;

    this.subSink.sink = this.suspectDuplicate
      .processRequests(mergeData, removeData, this.selectedPatTPOOID())
      .subscribe({
        next: (result) => {
          this.processing.set(false);

          if (result?.Succeeded) {
            this.onProcessSucceeded(committedCount, closeOnSuccess);
          } else {
            this.openMessage(PROCESS_FAILED_TITLE, result?.Message || PROCESS_FAILED_MESSAGE, MessageIcon.error);
          }

          this.cd?.detectChanges();
        },
        error: (err) => {
          this.processing.set(false);
          console.error('Unable to process the suspected duplicate requests', err);
          this.toastService.ErrorToast(PROCESS_FAILED_TITLE, PROCESS_FAILED_MESSAGE);
          this.cd?.detectChanges();
        },
      });
  }

  /** Post-commit: audit, toast, empty the queues, and re-read the (now shorter) server queue. */
  private onProcessSucceeded(committedCount: number, closeOnSuccess: boolean): void {
    this.logModify(committedCount);

    this.pendingMerge.set([]);
    this.pendingRemove.set([]);
    this.emitState();

    // CF-004 — a completed irreversible write always says so.
    this.toastService.genericToast(PROCESS_SUCCEEDED_HEADER, processSucceededMessage(committedCount), 'success');

    if (closeOnSuccess) {
      this.processedSuccessfully.emit();
      return;
    }

    // Re-read: the committed pairs have left the server's queue, so every position this tab holds is
    // stale. Also re-takes the lock, which is correct — `loadQueue` releases the old one first.
    this.loadQueue();
  }

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // Traverse
  // ───────────────────────────────────────────────────────────────────────────────────────────────

  /** `View` on the selected-patient card. */
  openPatientInExplorer(): void {
    this.openInExplorer('patient');
  }

  /** `View` on the suspected-duplicate card. */
  openDuplicateInExplorer(): void {
    this.openInExplorer('duplicate');
  }

  /**
   * Resolves the real `^MPT` OID for one card and opens Patient Explorer on it.
   *
   * **Per card, unlike legacy**, which traverses to Navigator *twice* in one click — once for each
   * patient (`btnView_Click`, `:1281-1309`) — reassigning `MidasObj.CurrentPatient` in between. Per-card
   * matches the design and the Merge Patient sibling's own `View` links (divergence D-2).
   *
   * The OID **must** come from `resolveOIDs`: everything else on this screen is a positional index into
   * a session global, and navigating to one of those would open an unrelated patient's record. Both are
   * plain integers, so that mistake compiles and looks like it worked.
   */
  private openInExplorer(side: 'patient' | 'duplicate'): void {
    if (!this.hasPair()) {
      return;
    }

    // CF-026: gated on the TARGET's function code, never on this screen's.
    if (!this.canOpenPatientExplorer()) {
      this.openMessage(SUSPECT_DUPLICATE_TITLE, VIEW_NO_PERMISSION_MESSAGE, MessageIcon.error);
      return;
    }

    this.subSink.sink = this.suspectDuplicate
      .resolveOIDs(this.selectedPatTPOOID(), this.selectedDupNumOID())
      .subscribe({
        next: (payload) => {
          const patientOID =
            side === 'patient' ? Number(payload?.SelectedPatMPTOID) || 0 : Number(payload?.SuspectedDupPatMPTOID) || 0;

          if (!(patientOID > 0)) {
            this.openMessage(SUSPECT_DUPLICATE_TITLE, VIEW_UNRESOLVED_MESSAGE, MessageIcon.error);
            return;
          }

          // Same route shape the Merge Patient sibling uses for its own Explorer links.
          this.router.navigate(['/pt-explorer/', 'NAV', patientOID, 0]);
        },
        error: (err) => {
          console.error('Unable to resolve the patient records for this pair', err);
          this.openMessage(SUSPECT_DUPLICATE_TITLE, VIEW_UNRESOLVED_MESSAGE, MessageIcon.error);
        },
      });
  }

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // Locking
  // ───────────────────────────────────────────────────────────────────────────────────────────────

  /**
   * Releases the queue lock this session holds, if any.
   *
   * Called before every re-load (each one issues a new id) and by the shell on teardown. Deliberately
   * **not** routed through `subSink`: a teardown that cancelled this request is exactly the stranded
   * lock it exists to prevent, and a stranded queue lock blocks every session including the legacy
   * WinForms client. The id is zeroed first so a second path cannot release a since-recycled id
   * belonging to another session; releasing an already-released lock is a server-side no-op, so the
   * double release (tab + shell) is safe.
   */
  releaseCurrentLock(): void {
    const heldLockId = this.lockId();
    if (!(heldLockId > 0)) {
      return;
    }

    this.lockId.set(0);

    this.suspectDuplicate.releaseLock(heldLockId).subscribe({
      error: (err) => console.error(`Unable to release the suspected duplicate queue lock ${heldLockId}`, err),
    });
  }

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // State plumbing
  // ───────────────────────────────────────────────────────────────────────────────────────────────

  /**
   * The tab's full restorable state. Carries no demographics — see {@link SuspectDuplicateState} for
   * why the pair is re-fetched instead.
   *
   * `selectedPatTPOOID` falls back to the not-yet-fulfilled restore's own anchor while `queue()` is still
   * null (AB#1779544, 3rd pass): `ngOnInit` emits once, synchronously, right after `applyState()` and
   * before the reload it triggers has resolved — without this fallback that emit broadcasts position 0,
   * and a reviewer who navigates away again before the reload (and `walkToPosition`) finishes would have
   * that 0 persisted as the new "last seen" position, compounding into the restore landing nowhere on the
   * NEXT round trip too.
   */
  currentState(): SuspectDuplicateState {
    return {
      facilityOIDs: this.facilityOIDs(),
      facilityNames: this.facilityNames(),
      lockId: this.lockId(),
      lockMessage: this.lockMessage(),
      selectedPatTPOOID: this.queue() ? this.selectedPatTPOOID() : this.toPositiveInt(this.restoredState?.selectedPatTPOOID),
      anchorPatientName: this.queue()?.SelectedPatName ?? '',
      numberOfPatients: this.numberOfPatients(),
      selectedDupNumOID: this.selectedDupNumOID(),
      pendingMerge: this.pendingMerge(),
      pendingRemove: this.pendingRemove(),
      lockContentionModalShown: this.hasShownLockContentionModal,
    };
  }

  /**
   * Restores state from the pill. Every field is coerced rather than trusted: session storage is JSON
   * *and* client-writable, so a number can come back as a string and an array as `null` — and a
   * tampered `SelectedPatTPOOID` must never become a position a commit would act on. The queued rows
   * are rebuilt field by field rather than spread, so an injected extra property cannot ride along into
   * the request body.
   */
  private applyState(state: SuspectDuplicateState): void {
    const restoredOIDs = (Array.isArray(state?.facilityOIDs) ? state.facilityOIDs : [])
      .map((oid) => this.toPositiveInt(oid))
      .filter((oid) => oid > 0);
    const restoredNames = Array.isArray(state?.facilityNames) ? state.facilityNames : [];
    this.facilityOIDs.set(restoredOIDs);
    this.facilityNames.set(restoredOIDs.map((_, index) => restoredNames[index] ?? ''));
    this.lockId.set(this.toPositiveInt(state?.lockId));
    this.lockMessage.set(state?.lockMessage ?? '');
    // AB#1771383: survives the pill destroy/recreate the plain instance field alone could not — see
    // this field's own doc comment on `SuspectDuplicateState`.
    this.hasShownLockContentionModal = !!state?.lockContentionModalShown;
    this.numberOfPatients.set(this.toPositiveInt(state?.numberOfPatients));
    this.selectedDupNumOID.set(this.toPositiveInt(state?.selectedDupNumOID) || 1);

    this.pendingMerge.set(
      (Array.isArray(state?.pendingMerge) ? state.pendingMerge : [])
        .map((row) => ({
          SelectedPatTPOOID: this.toPositiveInt(row?.SelectedPatTPOOID),
          SuspectedDupNumOID: this.toPositiveInt(row?.SuspectedDupNumOID),
          // Normalised to one of the two accepted literals; anything else becomes '' and is refused
          // server-side rather than merging in an unintended direction.
          MergeOption:
            row?.MergeOption === SUSPECT_DUPLICATE_MERGE_OPTION.Left ||
            row?.MergeOption === SUSPECT_DUPLICATE_MERGE_OPTION.Right
              ? row.MergeOption
              : '',
        }))
        .filter((row) => row.SelectedPatTPOOID > 0 && row.SuspectedDupNumOID > 0 && !!row.MergeOption)
    );

    this.pendingRemove.set(
      (Array.isArray(state?.pendingRemove) ? state.pendingRemove : [])
        .map((row) => ({
          SelectedPatTPOOID: this.toPositiveInt(row?.SelectedPatTPOOID),
          SuspectedDupNumOID: this.toPositiveInt(row?.SuspectedDupNumOID),
        }))
        .filter((row) => row.SelectedPatTPOOID > 0 && row.SuspectedDupNumOID > 0)
    );

    // The panel's option list isn't loaded yet at this point (see `ngOnInit`'s ordering) — its own
    // load, once it resolves, re-checks whichever boxes `this.facilityOIDs()` names.
  }

  private emitState(): void {
    this.stateChange.emit(this.currentState());
  }

  /**
   * Logs a Modify entry after a successful commit.
   *
   * Client-side rather than server-side, unlike Merge Patient's pre-merge `LogMergeAccess`: that one
   * exists because after a direct merge the source patient no longer resolves, so the row has to be
   * written first to be able to name it. Here there is no patient OID to name in the first place — the
   * commit identifies its subjects by **queue position** — so there is nothing a pre-operation row could
   * record that a post-operation one cannot. Legacy agrees: it writes its exit log *after* the call
   * (`btnDoReqs_Click`, `:1258-1268`).
   *
   * Deliberately **not** routed through `subSink`: the entry has been earned by a completed,
   * irreversible change, and a teardown that cancelled the POST would lose the audit record for
   * something that did happen (CF-034).
   */
  private logModify(committedCount: number): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const accessLog = this.accessLogService.setAccessLogAction(
      AccessLogAction.Modify,
      this.accessLogID,
      GetDefaultAccessLog()
    );
    accessLog.FunctionCode = MidasFunctions.SDUP;
    // A system-wide utility with no record of its own, and no patient OID at commit time — the same
    // shape the shell's own entry uses. GenericID carries the function code so the row is identifiable.
    accessLog.GenericID = MidasFunctions.SDUP;
    accessLog.PatientOID = 0;
    accessLog.EncounterOID = 0;
    accessLog.EmployeeOID = 0;
    accessLog.IncorrectPatientOID = 0;
    accessLog.NonPatientName = null;
    accessLog.EntryLog = true;
    // AB#1778958: its own finished row (closed by AccessLogService as it is written); the tab's Access row is the
    // shell's to close, so it is not named here
    accessLog.OID = 0;

    if (accessLog.Action === null) {
      return;
    }

    this.accessLogService.addAuditLog(accessLog).subscribe({
      error: (err) => console.error(`Error adding Modify access log after processing ${committedCount} requests`, err),
    });
  }

  // ───────────────────────────────────────────────────────────────────────────────────────────────
  // Display helpers
  // ───────────────────────────────────────────────────────────────────────────────────────────────

  /** Cell text: an em dash for a genuinely empty value, so a blank row still reads as a row. */
  cellText(value: string | null | undefined): string {
    return value || '—';
  }

  /** Tooltip carrying the full, un-truncated value — the other half of the CF-022 ellipsis contract. */
  cellTooltip(value: string | null | undefined): string {
    return value || '';
  }

  /** Stable identity for the demographic rows, which re-render whenever either side changes. */
  trackFieldRow = (index: number, row: SuspectDuplicateFieldRow): string => row?.key ?? `${index}`;

  /**
   * Resolves which patient is being retired and which kept, for a given `MergeOption`.
   *
   * Mirrors legacy's `SetMergeQueue` (`:952-961`) exactly, including the asterisk stripping it applies
   * to whichever name it interpolates: `"right"` keeps the suspected duplicate, `"left"` keeps the
   * selected patient.
   */
  private mergeDirectionNames(mergeOption: string): { from: string; to: string } {
    const patient = this.patientName();
    const duplicate = this.duplicateName();

    return mergeOption === SUSPECT_DUPLICATE_MERGE_OPTION.Right
      ? { from: patient, to: duplicate }
      : { from: duplicate, to: patient };
  }

  /**
   * Strips the single leading `*` the server sometimes prefixes onto `SuspectedDupPatName`.
   *
   * Legacy does exactly this before interpolating a name into any message (`:955`, `:958`, `:825`,
   * `:830`) but still *renders* the asterisk in the grid, and the legacy source gives no clue what the
   * flag means. This tab strips it for both display and comparison, and uses the client-computed
   * value-diff marker instead — divergence **D-9, still unconfirmed**. If that flag turns out to carry
   * meaning (e.g. "already part of a pending merge elsewhere"), it needs its own distinct indicator
   * rather than sharing this glyph.
   */
  private stripLeadingAsterisk(name: string | null | undefined): string {
    const value = name ?? '';
    return value.startsWith('*') ? value.slice(1) : value;
  }

  /** Legacy's one-space join of DOB and sex (`:684`). */
  private joinWithSpace(first: string | null | undefined, second: string | null | undefined): string {
    return [first ?? '', second ?? ''].filter((part) => !!part).join(' ');
  }

  /**
   * Legacy's city/state/zip composition (`:686-689`), reproduced exactly: the comma appears **only**
   * when city and state are both present, and the zip is always space-separated.
   */
  private composeCityStateZip(
    city: string | null | undefined,
    state: string | null | undefined,
    zip: string | null | undefined
  ): string {
    const safeCity = city ?? '';
    const safeState = state ?? '';
    const safeZip = zip ?? '';
    const separator = safeCity && safeState ? ', ' : '';
    return `${safeCity}${separator}${safeState} ${safeZip}`.trim();
  }

  /**
   * Whether two card values count as different, for the highlight.
   *
   * Trimmed and case-insensitive on purpose: these are two independently-keyed demographic records, so
   * `"SMITH"` vs `"Smith"` is a formatting artefact rather than the kind of difference a reviewer
   * deciding on a merge needs flagged. Two values that are **both** empty never count as differing —
   * otherwise every unpopulated row on both cards would light up.
   */
  private valuesDiffer(left: string, right: string): boolean {
    const a = (left ?? '').trim();
    const b = (right ?? '').trim();
    if (!a && !b) {
      return false;
    }
    return a.toLocaleLowerCase() !== b.toLocaleLowerCase();
  }

  /** Coerces an untrusted session-storage value to a positive integer, or 0. */
  private toPositiveInt(value: unknown): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  }

  /** Legacy's empty-queue message, surfaced in the template's own bar. */
  readonly emptyQueueMessage = NO_SUSPECTED_DUPLICATES_MESSAGE;
}
