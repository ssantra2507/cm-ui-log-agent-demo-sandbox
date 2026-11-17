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
  ChangeDetectionStrategy
} from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Subscription } from 'rxjs';
import { filter, skip, take } from 'rxjs/operators';

import { AccessLog, AccessLogAction, MidasFunctions, PatMergeInfo, PatLUResultsEncounter, ValueList } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { EncMergeDataService } from 'src/cm-services/system-management/enc-merge.service';

import { PdmRecordCardComponent } from '../../components/pdm-record-card.component';
import { MergeEncounterState, resolveMrnIdDisplay } from '../../models/patient-data-management-tab';
import { findOpenPatientExplorerPill, findOtherOpenPillForPatient } from './explorer-open-gate';
import {
  BLOCKED_FIELD_TOOLTIP,
  BLOCKED_FIELD_VALUE,
  CLEAR_CONFIRM_MESSAGE,
  CLEAR_CONFIRM_TITLE,
  DIFFERENT_PATIENT_MESSAGE,
  DUPLICATE_LOOKUP_TITLE,
  EXPLORER_OPEN_MESSAGE,
  KEEPER_LOOKUP_TITLE,
  MERGE_ENCOUNTER_INSTRUCTION,
  CONFIRM_MERGE_ENC_HEADER,
  confirmMergeEncounterMessage,
  MERGE_ENCOUNTER_TITLE,
  MERGE_ENCOUNTER_WARNING,
  MERGE_ENCOUNTER_WARNING_HEADER,
  MERGE_FAILED_MESSAGE,
  MERGE_RECONCILIATION_NOTICE,
  MERGE_SUCCEEDED_HEADER,
  MERGE_SUCCEEDED_MESSAGE,
  NO_DUPLICATE_SELECTED_MESSAGE,
  NO_KEEPER_SELECTED_MESSAGE,
  NO_MERGEABLE_ENCOUNTER_MESSAGE,
  NO_PATIENT_FOR_MERGE_MESSAGE,
  NO_PATIENT_SELECTED_MESSAGE,
  PATIENT_FORMS_OPEN_MESSAGE,
  SELECT_DUPLICATE_FIRST_MESSAGE,
  PATIENT_LOOKUP_TITLE,
  SAME_ENCOUNTER_MESSAGE,
} from './merge-encounter.constants';
import { MergeEncounterTestIds } from './merge-encounter.testids';

/** An empty tab state — also what a cleared or completed merge resets to. */
export const emptyMergeEncounterState = (): MergeEncounterState => {
  return {
    duplicateEncounterOID: 0,
    keeperEncounterOID: 0,
    patientOID: 0,
    keeperPickAllowed: false,
    refusalMessage: '',
    mergeLockHeld: false,
    pickedPatientDOB: '',
    pickedPatientMRN: '',
    pickedPatientMrnLabel: 'MRN / ID',
    selectedDuplicateLookup: null,
    selectedKeeperLookup: null,
  };
};

/**
 * **Merge Encounter** — the migrated **encounter half** of `SystemManager/PatEncMerge.vb` (function code
 * `MGENC`), tab 4 of the Patient / Encounter Data shell. Folds a duplicate encounter into the encounter
 * that should survive.
 *
 * Structure, change detection and I/O all mirror the shipped sibling
 * (`../move-encounter/move-encounter-tab.component.ts`): decorator `@Input()`/`@Output()` because
 * `MidasTabComponent` declares its own inherited inputs that way, `ViewEncapsulation.Emulated` with an
 * injected `ChangeDetectorRef` rather than `OnPush`, and the `stateChange` / `restoredState` /
 * success-output triad.
 *
 * ## The pick order is a mechanism, not a preference (D-2, revised)
 *
 * **Stage 0 patient → stage 1 duplicate → stage 2 keeper**, matching legacy exactly:
 *
 * - `ButtonPatient_Click` (`PatEncMerge.vb:1886+`) opens a **patient**-level lookup — `FunctionInfo("MG")`
 *   with `.Level` raised to `FunctionLevel.Patient`, because, in legacy's own words, *"MG is a level of
 *   'none' / in order to do pt lookup, we need at least a patient level"*. `'MG'` is the dictionary /
 *   function code the single combined WinForms form used; see `openPatientLookup` for why the target hands
 *   the modal `'CMDL'` for the same reason legacy raises `.Level`.
 * - `ButtonEncounter_Click` (`:1818-1966`) then opens an **encounter**-level lookup *scoped to that
 *   patient* (`ptluparams.PatientOID`), and for the keeper additionally excludes the duplicate
 *   (`ptluparams.IncorrectEncounterOID`).
 *
 * On first entry the patient lookup opens **automatically** (`ngOnInit`), so the tab never presents an
 * inert screen with one button on it. `PatientLookupOptions` has neither a patient-scope nor an
 * excluded-encounter field (the *Component gap*), so what legacy gets from the server is enforced here on
 * the returned selection instead — never with a second modal.
 *
 * `patientOID` comes from the picker but is *confirmed* against each encounter's own
 * `PatMergeInfo.PatientOID` — the server is authoritative for which patient an encounter belongs to, and
 * this is the OID the merge lock is taken with, so D-10 / CF-024 still apply. A mismatch **refuses** the
 * encounter rather than silently re-pointing the merge at another patient.
 *
 * A re-pick of the **patient** clears both encounters; a re-pick of the **duplicate** clears the keeper,
 * exactly as legacy's `EncounterDataLoad("Incorrect")` does (`PatEncMerge.vb:1539-1602`).
 *
 * ## The lock is unlike every other lock in this shell (D-4)
 *
 * `PatMergeLock` locks the **patient** for the **session** and returns a *message*, not a lock id;
 * `PatMergeUnlock(SessionID)` takes only the session. So there is no `lockId` on this tab's state, only a
 * flag — and the lock is taken **inside the merge command**, never as a side effect of a selection GET.
 * Taking it on a GET (the sibling's defining pattern) would lock that patient for the rest of the user's
 * session, including against the legacy WinForms client, which shares the same globref.
 *
 * Legacy never calls `PatMergeUnlock` at all; the WebAPI handler releases in a `finally`, and every exit
 * path here releases again belt-and-braces (the call is an idempotent server-side no-op).
 *
 * ## No reactive form, only gates (CF-001)
 *
 * Nothing on this tab is typed — the two encounters come from the shared lookup modal and everything else
 * is server-authored read-only text. Legacy has no `SetMandatory` on this half. So
 * `processInvalidSave` / `submittedInvalid` / `isTabValid` do not apply, and because there is no control
 * to mark invalid, the `Merge Encounter` button stays **enabled**: the handler re-asserts every
 * prerequisite and raises the specific message for whichever one failed, rather than presenting a dead
 * button.
 *
 * ## Save gating (CF-008)
 *
 * `PatMergeLock` signals "ok" with an **empty string** and `PatMergeDoMerge`'s `Boolean` is documented
 * "Always true", so the WebAPI projects both onto `MergeEncounterResult { Succeeded, Message }` and this
 * component branches on `Succeeded` **only** — never on whether `Message` is empty.
 */
@Component({
  selector: 'cm-merge-encounter-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './merge-encounter-tab.component.html',
  styleUrls: ['./merge-encounter-tab.component.scss'],
  imports: [CommonModule, TooltipModule, PdmRecordCardComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class MergeEncounterTabComponent extends MidasTabComponent<MergeEncounterState> implements OnInit {
  readonly testIds = MergeEncounterTestIds;

  readonly instruction = MERGE_ENCOUNTER_INSTRUCTION;
  /** Legacy `lblEncounterWarning` (`PatEncMerge.vb:1228-1230`), verbatim, double space included. */
  readonly warningMessage = MERGE_ENCOUNTER_WARNING;
  readonly warningMessageHeader = MERGE_ENCOUNTER_WARNING_HEADER;

  /**
   * State restored from the pill, applied once in `ngOnInit`.
   *
   * A one-shot `@Input()` rather than a live binding: the shell is the *persister* of this state, not its
   * owner, and a live binding would let a `stateChange` emission echo back and overwrite the signal it
   * came from.
   */
  @Input() restoredState: MergeEncounterState | null = null;

  /**
   * Emitted on **every** state transition. The shell stores the latest emission onto
   * `theData.mergeEncounter` and into a private field (so `getDataToStore()` still has it when called
   * from `ngOnDestroy`, after this component is gone), and reads `mergeLockHeld` off it in `cleanupPage`.
   */
  @Output() stateChange = new EventEmitter<MergeEncounterState>();

  /**
   * Emitted **only** from the shell-driven save path — the Unsaved-Changes modal's *Save Changes* button,
   * reached through the shell's `saveForm()`, the single caller that has already committed the user to
   * leaving the page.
   *
   * A plain successful merge deliberately does **not** emit it: `afterSuccessfulSave` closes the page,
   * and D-13's reconciliation notice is a persistent bar the user has to read and act on. The shipped
   * sibling made the same call for the same reason (`onMoveSucceeded`: *"DO NOT emit moveSucceeded"*).
   */
  @Output() mergeSucceeded = new EventEmitter<void>();

  private readonly router = inject(Router);
  private readonly encMerge = inject(EncMergeDataService);
  private readonly patientService = inject(PatientService);
  private readonly openItemsService = inject(OpenitemsService);
  private readonly accessLogService = inject(AccessLogService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly cd = inject(ChangeDetectorRef);

  /**
   * The one live subscription on the shared patient-lookup result stream, if any.
   *
   * ⚠ **This tab is the case that bug was found for.** Two lookups share
   * `patientService.patientLookupDetails`, a `BehaviorSubject`: a cancelled modal that pushes nothing
   * leaves its subscription armed, and a later pick then satisfies **both** `filter`s — applying one
   * selection to two slots. This tab has two card lookups plus a *Change encounter* affordance on each,
   * so it can arm **four** times in one session. Unsubscribing before arming keeps at most one live.
   */
  private lookupResultSubscription?: Subscription;

  /**
   * The one live MRN/ID demographics fetch, if any. Dropped before arming a new one so a
   * previously-picked patient's late-arriving response can never overwrite a later pick's MRN/ID — the
   * same reasoning {@link lookupResultSubscription} documents, applied to `getPatDemo`.
   */
  private mrnSubscription?: Subscription;

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  /** `FromEncOID` — the duplicate, picked first. */
  readonly duplicateEncounterOID = signal(0);
  /** `ToEncOID` — the encounter that survives. */
  readonly keeperEncounterOID = signal(0);
  /**
   * The patient both encounters must belong to — picked FIRST (stage 0), then re-confirmed against each
   * encounter's server-reported `PatientOID`. This is the OID the merge lock is taken with, so a zero
   * stays zero and refuses (D-10 / CF-024).
   */
  readonly patientOID = signal(0);

  /**
   * The picked patient's display name, straight off the lookup payload, so the chip has a name the
   * instant stage 0 completes instead of only once `PatMergePatInfoGet` settles.
   *
   * **Deliberately not persisted** — PHI must not reach session storage (`MergeEncounterState` carries
   * none). A restored pill gets its name back from `rehydrateCards()` → `loadPatientChip()` →
   * `encounterPatient().PatientName`.
   */
  readonly pickedPatientName = signal('');
  /** DOB from the patient lookup payload — shown in the chip. Not persisted (PHI). */
  readonly pickedPatientDOB = signal('');
  /** MRN / ID value for the patient chip, from `patientdemographics`. */
  readonly pickedPatientMRN = signal('');
  /** The patient chip's MRN/ID field *label*, paired with {@link pickedPatientMRN}. */
  readonly pickedPatientMrnLabel = signal('MRN / ID');

  /** `PatMergeEncInfoGet(duplicate)` — the duplicate card's body. Re-fetched on restore, never persisted. */
  readonly duplicateEncounter = signal<PatMergeInfo | null>(null);
  /** `PatMergePatInfoGet(patientOID)` — the patient chip's server-authored, privacy-filtered body. */
  readonly encounterPatient = signal<PatMergeInfo | null>(null);
  /** `PatMergeEncInfoGet(keeper)` — the keeper card's body. */
  readonly keeperEncounter = signal<PatMergeInfo | null>(null);

  /** `PatMergeCheckEncounter`'s verdict: `true` permits the keeper pick. `false` is a refusal, not an error. */
  readonly keeperPickAllowed = signal(false);
  /**
   * Internal gate: `true` once `PatMergeCheckEncounter` passes for the current duplicate encounter.
   * `keeperPickAllowed` is only set to `true` inside the `loadCard` SUCCESS callback (matching legacy
   * `PatEncMerge.vb:1925` where `btnCorrectEncounter.Enabled = True` fires inside `EncounterDataLoad`
   * success, NOT inside `PatMergeCheckEncounter`). `PatMergeCheckEncounter` is purely a gate — if it
   * returns false the user sees a refusal and the flow exits; if true we proceed to `EncounterDataLoad`.
   */
  private _eligibilityGatePassed = false;
  /** The standing pre-check / lock / Explorer-open refusal, `''` when none. */
  readonly refusalMessage = signal('');
  /** A **flag, not an id** — `PatMergeUnlock` takes only the session. See the class comment. */
  readonly mergeLockHeld = signal(false);

  /** True between the Merge click and the response, so a double-click cannot merge twice. Never persisted. */
  readonly merging = signal(false);
  /** True while any card GET is in flight. Never persisted. */
  readonly loadingCard = signal(false);
  /** The persistent D-13 notice, set only after a successful merge. Never persisted. */
  readonly reconciliationNotice = signal('');

  /**
   * Whether the merge may be attempted. The button is **not** gated on this (field-spec row 12) — the
   * handler re-asserts every prerequisite and names the one that failed — but the affordances that
   * *depend* on a resolved duplicate are.
   */
  readonly canMerge = computed(
    () =>
      !this.isInquiry &&
      !this.merging() &&
      this.duplicateEncounterOID() > 0 &&
      this.keeperEncounterOID() > 0 &&
      this.keeperEncounterOID() !== this.duplicateEncounterOID() &&
      this.patientOID() > 0
  );

  /** Stage 1 is offered only once a patient is chosen — the encounter lookups are scoped to that patient. */
  readonly canPickDuplicate = computed(() => !this.isInquiry && this.patientOID() > 0);

  /** The keeper pick is offered only once the duplicate resolved **and** the pre-check passed. */
  readonly canPickKeeper = computed(
    () => !this.isInquiry && this.duplicateEncounterOID() > 0 && this.keeperPickAllowed()
  );

  /**
   * The `PatLUResultsEncounter` the user picked for the duplicate — carries `StartDate`,
   * `EncounterType`, `FacilityName`, and `Diagnosis` straight from the patient-lookup payload.
   * These are used as the primary card display so TYPE / FACILITY / DIAGNOSIS always show,
   * regardless of what `PatMergeEncInfoGet.Items` happens to return for that encounter.
   */
  readonly selectedDuplicateLookup = signal<PatLUResultsEncounter | null>(null);
  /** Same for the keeper encounter. */
  readonly selectedKeeperLookup = signal<PatLUResultsEncounter | null>(null);

  /** The duplicate card's lead — StartDate from the lookup payload, falling back to Facility.Name. */
  readonly duplicateLead = computed(
    () => this.selectedDuplicateLookup()?.StartDate || this.leadOf(this.duplicateEncounter())
  );
  /** The keeper card's lead — StartDate from the lookup payload, falling back to Facility.Name. */
  readonly keeperLead = computed(() => this.selectedKeeperLookup()?.StartDate || this.leadOf(this.keeperEncounter()));

  /**
   * Items for the duplicate card: TYPE / FACILITY / DIAGNOSIS from the lookup payload, with the
   * encounter type expanded to its full name from `PatMergeEncInfoGet.Items` when available —
   * the lookup payload carries only the raw code (e.g. `'E'`), while the server's Items carry
   * the display name (e.g. `'Emergency'`), matching Move Encounter's `EncType.Name` pattern.
   */
  readonly duplicateDisplayItems = computed(() =>
    this.lookupItemsOf(this.selectedDuplicateLookup(), this.duplicateEncounter())
  );
  /** Same for the keeper card. */
  readonly keeperDisplayItems = computed(() => this.lookupItemsOf(this.selectedKeeperLookup(), this.keeperEncounter()));

  /**
   * The patient chip's `Name:` value, or `''`.
   *
   * Prefers the server's `PatMergePatInfoGet` name and falls back to the lookup payload's, so the chip
   * has a name the moment the patient is picked rather than only after that GET settles.
   */
  readonly patientName = computed(() => this.encounterPatient()?.PatientName || this.pickedPatientName());
  /** The patient chip's `Facility:` value, or `''`. */
  readonly patientFacility = computed(() => this.encounterPatient()?.Facility?.Name ?? '');

  constructor(modalService: BsModalService) {
    super(modalService);
  }

  override ngOnInit(): void {
    if (!this.restoredState) {
      return;
    }

    this.applyState(this.restoredState);
    // Load-bearing: without it the restored state lives only in this tab, never reaches the shell's
    // mirror, and the next teardown persists stale values over it.
    this.emitState();
    // The three cards are NOT persisted (PHI must not reach session storage — see MergeEncounterState),
    // so a restore re-issues the GETs. They are cheap, and re-fetching re-runs
    // [RequiredPermissions(MGENC)] on the way back, which is stronger than trusting a client-writable
    // store. Consequence: a restored pill paints its cards once the GETs settle, not synchronously.
    this.rehydrateCards();
  }

  /**
   * Releases the merge lock and drops the armed lookup subscription.
   *
   * ⚠ Deliberately does **not** reset signals or emit state: a tab switch away must round-trip the
   * selection, and emitting cleared state here would overwrite the persisted state with empty values —
   * the same trap the sibling's `ngOnDestroy` documents.
   */
  override ngOnDestroy(): void {
    this.closeEntryAccess();
    this.releaseMergeLock();
    this.lookupResultSubscription?.unsubscribe();
    this.mrnSubscription?.unsubscribe();
    super.ngOnDestroy();
  }

  // ---------------------------------------------------------------------------
  // Stage 0 — the patient (legacy's `ButtonPatient_Click`, `PatEncMerge.vb:1886+`)
  // ---------------------------------------------------------------------------

  /**
   * Opens the **patient**-level lookup. Called automatically from `ngOnInit` on a fresh tab, and again
   * from the chip's *Change patient* button.
   *
   * Legacy's equivalent builds `FunctionInfo("MG")` and raises `.Level` to `FunctionLevel.Patient`, with
   * `.Name = "Select " & PatientType & " Patient"`. `'MG'` is the dictionary/function code the single
   * combined WinForms form used; see `openPatientLookup` for why the target hands the modal `'CMDL'`.
   */
  openPatientPicker(): void {
    if (this.isInquiry) {
      return;
    }
    this.openPatientLookup('Patient', PATIENT_LOOKUP_TITLE, (details) => this.applyPatientPick(details));
  }

  /**
   * "Clear" — confirms with the user (Yes/No) before resetting this tab back to its own empty state,
   * releasing the merge lock first if held.
   */
  clearPatient(): void {
    if (this.isInquiry) {
      return;
    }
    this.openMessage(CLEAR_CONFIRM_TITLE, CLEAR_CONFIRM_MESSAGE, MessageIcon.warning, [
      { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ])
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'Yes') {
          this.performClearPatient();
        }
      });
  }

  /**
   * Resets this tab back to its own empty state, releasing the merge lock first if held. Symmetric with
   * `applyPatientPick`'s own reset of every downstream field on a re-pick.
   */
  private performClearPatient(): void {
    this.closeEntryAccess();
    this.releaseMergeLock();
    this.applyState(emptyMergeEncounterState());
    this.emitState();
    this.cd?.detectChanges();
  }

  /**
   * Applies a patient pick.
   *
   * ⚠ **Everything downstream is cleared.** Both encounter OIDs, both cards, the pre-check verdict, the
   * refusal bar and the reconciliation notice all belong to the *previous* patient; carrying any of them
   * across a re-pick would let the user merge two encounters of a patient they are no longer looking at.
   * This mirrors `applyDuplicatePick`'s reset of the keeper, one stage further up.
   *
   * The patient OID set here is **provisional**: it scopes the encounter lookups and takes the merge lock,
   * but `applyDuplicatePick` still confirms it against the server's `PatMergeInfo.PatientOID` for the
   * chosen encounter, which is the authoritative answer (D-2, revised).
   */
  private applyPatientPick(details: PatientLookupDetails): void {
    const patientOID = Number(details?.OID) > 0 ? Number(details.OID) : 0;
    if (!(patientOID > 0)) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, NO_PATIENT_SELECTED_MESSAGE, MessageIcon.error);
      return;
    }

    this.patientOID.set(patientOID);
    this.pickedPatientName.set(details?.Name ?? '');
    this.pickedPatientDOB.set(details?.BirthDate ?? '');
    // Label and value both come from `patientdemographics`' `PrivacyProfileInfo`, fetched below — left blank until
    // that resolves.
    this.pickedPatientMRN.set('');
    this.pickedPatientMrnLabel.set('MRN / ID');
    this.encounterPatient.set(null);
    this.duplicateEncounterOID.set(0);
    this.duplicateEncounter.set(null);
    this.keeperEncounterOID.set(0);
    this.keeperEncounter.set(null);
    this.selectedDuplicateLookup.set(null);
    this.selectedKeeperLookup.set(null);
    this.keeperPickAllowed.set(false);
    this._eligibilityGatePassed = false;
    this.refusalMessage.set('');
    this.reconciliationNotice.set('');
    this.emitState();
    this.cd?.detectChanges();

    // AB#1764032: the modal already resolves `SelectedEncounter` whenever the picked row (a Recent
    // entry or a search result) carried a specific encounter — read it here rather than hardcoding 0,
    // so re-picking an already-combo'd Recent entry re-affirms its own patient+encounter recency
    // instead of flattening it back to patient-only. See `move-encounter-tab.component.ts`'s identical
    // fix.
    this.refreshPickedPatientMRN(patientOID, details?.SelectedEncounter?.OID ?? 0);
  }

  /**
   * Fetches the patient chip's MRN/ID label + value from `patientdemographics`' `PrivacyProfileInfo` — always the
   * whole-patient `PatientID1Label`/`PatientID1` pair (see `resolveMrnIdDisplay`): the chip is never
   * shown for a specific encounter, only for the picked patient, so there is no Encounter-level pair to
   * switch to here (unlike the encounter-oriented sibling tabs). `PatMergePatInfoGet`
   * (`encounterPatient`'s payload) carries no MRN/ID field, so this tab needs this separate call.
   *
   * The same call also doubles as AB#1763182 (reopened)'s "recent patients" cache registration — a
   * patient picked here never showed up in the patient-lookup modal's own "Recent Patients" list on a
   * later open, since this shell is `FeatureLevel.System` and deliberately skips
   * `ModuleComponent.beforeOnInit()`'s own `getPatDemo` call entirely. `encounterOID` is passed through
   * only so the *registration* reflects whatever encounter the pick actually carried — the display pair
   * itself still always reads `PatientID1`, regardless.
   *
   * Re-emits state once the response lands: `applyPatientPick` above already emitted with a blank
   * MRN/ID before this async call resolved, so a pill saved in that window would otherwise persist the
   * pre-fetch blank instead of the real value.
   *
   * Any still-armed subscription from a previous pick is dropped first — see {@link mrnSubscription}.
   */
  private refreshPickedPatientMRN(patientOID: number, encounterOID: number = 0): void {
    this.mrnSubscription?.unsubscribe();
    this.mrnSubscription = this.patientService.getPatDemo(patientOID, encounterOID).subscribe({
      next: (payload) => {
        const { label, value } = resolveMrnIdDisplay(payload?.PrivacyProfileInfo);
        this.pickedPatientMrnLabel.set(label);
        this.pickedPatientMRN.set(value);
        this.emitState();
        this.cd?.detectChanges();
      },
      // No `err` in the log: the error body/URL can carry PHI (patient name, MRN, OID). This is a
      // display-only fetch failure, not a merge failure, so leaving the MRN/ID blank is a safe outcome.
      error: () => console.error('Unable to load the real MRN/ID for the picked patient'),
    });
  }

  // ---------------------------------------------------------------------------
  // Duplicate encounter
  // ---------------------------------------------------------------------------

  /** Opens the encounter-level lookup for the duplicate encounter. Requires a patient (stage 0). */
  openDuplicateLookup(): void {
    if (!this.canPickDuplicate()) {
      return;
    }
    this.openPatientLookup(
      'Encounter',
      DUPLICATE_LOOKUP_TITLE,
      (details) => this.applyDuplicatePick(details),
      0,
      0,
      this.patientOID()
    );
  }

  /** Opens the encounter-level lookup for the keeper. */
  openKeeperLookup(): void {
    if (this.isInquiry) {
      return;
    }
    if (!(this.duplicateEncounterOID() > 0)) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, SELECT_DUPLICATE_FIRST_MESSAGE, MessageIcon.error);
      return;
    }
    if (!this.keeperPickAllowed()) {
      // Surface whatever refusal is already standing (e.g. "no other encounters at this facility"
      // from d1's PatMergeCheckEncounter gate) so the user is not left wondering why the lookup
      // didn't open. If no specific refusal is set the button guards itself silently.
      if (this.refusalMessage()) {
        this.openMessage(MERGE_ENCOUNTER_TITLE, this.refusalMessage(), MessageIcon.warning);
      }
      return;
    }
    this.openPatientLookup(
      'Encounter',
      KEEPER_LOOKUP_TITLE,
      (details) => this.applyKeeperPick(details),
      this.duplicateEncounterOID(),
      0,
      this.patientOID()
    );
  }

  /**
   * Applies a duplicate pick, then runs the two derivations legacy runs on the same event
   * (`EncounterDataLoad("Incorrect")`, `PatEncMerge.vb:1539-1602`).
   *
   * ⚠ **The keeper card, the pre-check verdict and the refusal are all cleared first.** Legacy sets
   * `mobjCorrectEncounter = Nothing`, empties `grdCorrectEncounter` and zeroes `CorEncID` on this event;
   * keeping a stale keeper beside a new duplicate would let the user merge two encounters they never
   * chose together. The **patient is not cleared** — it is stage 0's pick and outlives both encounters.
   *
   * ⚠ The same-patient check is the client-side half of the *Component gap*: legacy passes
   * `ptluparams.PatientOID` so its lookup can only return this patient's encounters, and
   * `PatientLookupOptions` has no such field. So the scope is enforced on the returned selection instead —
   * twice, on the payload's own `OID` and again on the server's authoritative `PatMergeInfo.PatientOID`,
   * exactly as `applyKeeperPick` does.
   */
  private applyDuplicatePick(details: PatientLookupDetails): void {
    const encounterOID = this.selectedEncounterOIDOf(details);
    if (!(encounterOID > 0)) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, NO_DUPLICATE_SELECTED_MESSAGE, MessageIcon.error);
      return;
    }
    const pickedPatientOID = Number(details?.OID) > 0 ? Number(details.OID) : 0;
    if (pickedPatientOID > 0 && this.patientOID() > 0 && pickedPatientOID !== this.patientOID()) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, DIFFERENT_PATIENT_MESSAGE, MessageIcon.error);
      return;
    }

    // Encounter-level lookup (FormLevel: 'Encounter') returns the full Encounters[] for the patient
    // via api/Patient/lookup. A merge needs at least a duplicate and a keeper, so fewer than 2
    // encounters means no merge is possible (mirrors legacy PatEncMerge.vb:1883-1889).
    const encounters = details?.Encounters ?? [];
    if (encounters.length < 2) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, NO_MERGEABLE_ENCOUNTER_MESSAGE, MessageIcon.warning);
      return;
    }

    this.duplicateEncounterOID.set(encounterOID);
    // Capture the lookup payload encounter so TYPE / FACILITY / DIAGNOSIS display immediately.
    this.selectedDuplicateLookup.set(this.selectedEncounterOf(details));
    this.keeperEncounterOID.set(0);
    this.keeperEncounter.set(null);
    this.selectedKeeperLookup.set(null);
    this.keeperPickAllowed.set(false);
    this._eligibilityGatePassed = false;
    this.refusalMessage.set('');
    this.reconciliationNotice.set('');
    this.duplicateEncounter.set(null);
    this.emitState();

    // Step 1 — PatMergeCheckEncounter (legacy PatEncMerge.vb:1885).
    // Acts as a GATE only: if it returns false the refusal banner shows and the keeper is blocked.
    // It does NOT itself enable the keeper button — that happens in Step 2, matching legacy line 1925
    // where btnCorrectEncounter.Enabled = True fires inside EncounterDataLoad SUCCESS, not here.
    this.checkEligibility(encounterOID);

    // Step 2 — PatMergeEncInfoGet (legacy EncounterDataLoad, PatEncMerge.vb:1917-1926).
    // The keeper button is enabled HERE on success, mirroring btnCorrectEncounter.Enabled = True.
    this.loadCard(encounterOID, (info) => {
      // D-2 (revised): the patient is PICKED at stage 0 and merely CONFIRMED here against the server's
      // answer for this encounter — which is authoritative, and is the OID the merge lock is taken with.
      // A mismatch refuses rather than silently re-pointing the merge at another patient (D-10 / CF-024).
      const serverPatientOID = Number(info?.PatientOID) > 0 ? Number(info.PatientOID) : 0;
      if (serverPatientOID > 0 && this.patientOID() > 0 && serverPatientOID !== this.patientOID()) {
        this.duplicateEncounterOID.set(0);
        this.duplicateEncounter.set(null);
        this.emitState();
        this.openMessage(MERGE_ENCOUNTER_TITLE, DIFFERENT_PATIENT_MESSAGE, MessageIcon.error);
        return;
      }

      this.duplicateEncounter.set(info);
      // Still trusted over stage 0's pick when stage 0 somehow left a zero behind: a zero patient must
      // never reach the lock or the merge.
      if (!(this.patientOID() > 0) && serverPatientOID > 0) {
        this.patientOID.set(serverPatientOID);
      }
      // Load the patient chip here — after PatMergeEncInfoGet has run — matching legacy's order
      // (EncounterDataLoad calls PatMergeEncInfoGet then PatMergePatInfoGet).
      const confirmedPatientOID = this.patientOID() > 0 ? this.patientOID() : serverPatientOID;
      if (confirmedPatientOID > 0) {
        this.loadPatientChip(confirmedPatientOID);
      }

      // Mirror legacy line 1925: btnCorrectEncounter.Enabled = True fires here, inside EncounterDataLoad
      // success, only when the PatMergeCheckEncounter gate has already passed.
      if (this._eligibilityGatePassed) {
        this.keeperPickAllowed.set(true);
      }
      this.emitState();
    });
  }

  /**
   * Applies a keeper pick.
   *
   * Two checks run **here** as well as at merge time and server-side. Catching them at selection tells
   * the user immediately rather than after they commit to an irreversible action.
   *
   * ⚠ The same-patient check is the client-side half of the *Component gap*: `PatientLookupOptions` has
   * no patient-scope or excluded-encounter field (`LookupTitle` / `FormLevel` / `ReadOnly` /
   * `NonPatientDictionary` / `HideEventNumberField` / `ShowFacilitySearch` /
   * `HideOptionOnlyFieldsWithData` / `SearchByQMNumber` / `EventLabel` / `RequireEpisode` — that is the
   * whole set), so legacy's server-scoped keeper lookup has no equivalent and the scope is enforced on
   * the returned selection instead. A **second modal is explicitly not the remedy.**
   */
  private applyKeeperPick(details: PatientLookupDetails): void {
    const encounterOID = this.selectedEncounterOIDOf(details);
    if (!(encounterOID > 0)) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, NO_KEEPER_SELECTED_MESSAGE, MessageIcon.error);
      return;
    }
    if (encounterOID === this.duplicateEncounterOID()) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, SAME_ENCOUNTER_MESSAGE, MessageIcon.error);
      return;
    }
    const pickedPatientOID = Number(details?.OID) > 0 ? Number(details.OID) : 0;
    if (pickedPatientOID > 0 && this.patientOID() > 0 && pickedPatientOID !== this.patientOID()) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, DIFFERENT_PATIENT_MESSAGE, MessageIcon.error);
      return;
    }

    this.keeperEncounterOID.set(encounterOID);
    this.selectedKeeperLookup.set(this.selectedEncounterOf(details));
    this.keeperEncounter.set(null);
    this.reconciliationNotice.set('');
    this.emitState();

    this.loadCard(encounterOID, (info) => {
      // Belt-and-braces on the same-patient rule: the lookup payload's own `OID` is the patient the user
      // searched, but the authoritative patient for an encounter is the one the server reports for it.
      const infoPatientOID = Number(info?.PatientOID) > 0 ? Number(info.PatientOID) : 0;
      if (infoPatientOID > 0 && this.patientOID() > 0 && infoPatientOID !== this.patientOID()) {
        this.keeperEncounterOID.set(0);
        this.keeperEncounter.set(null);
        this.emitState();
        this.openMessage(MERGE_ENCOUNTER_TITLE, DIFFERENT_PATIENT_MESSAGE, MessageIcon.error);
        return;
      }
      this.keeperEncounter.set(info);
      this.emitState();
      // Legacy creates the Entry access log on the CORRECT (keeper) pick, not on form load and not on the
      // incorrect pick (`ButtonEncounter_Click` :1818-1966).
      this.logEntryAccess(encounterOID);
    });
  }

  /**
   * The `PatMergeCheckEncounter` gate (`PatEncMerge.vb:1885`).
   *
   * Acts as a **gate only** — exactly as in legacy, where a `false` result causes `Exit Sub` before
   * `EncounterDataLoad` is reached, and a `true` result simply allows `EncounterDataLoad` to proceed.
   * The keeper button is normally enabled inside `loadCard`'s success callback (mirroring
   * `btnCorrectEncounter.Enabled = True` at `PatEncMerge.vb:1925`) when BOTH this gate has passed AND
   * `PatMergeEncInfoGet` has succeeded. However, because both calls are fired concurrently, `loadCard`
   * may return BEFORE this gate resolves — in that case `_eligibilityGatePassed` is still `false` inside
   * the `loadCard` callback and `keeperPickAllowed` is never set. The guard below closes that race: if
   * `duplicateEncounter` is already populated when this gate resolves as `true`, set `keeperPickAllowed`
   * here instead.
   */
  private checkEligibility(encounterOID: number): void {
    this.subSink.sink = this.encMerge.checkEligible(encounterOID).subscribe({
      next: (eligible) => {
        this._eligibilityGatePassed = !!eligible;
        if (!eligible) {
          // Gate failed — mirror legacy's MessageBox (`PatEncMerge.vb:1887`) with a modal, then
          // keep the message visible as a standing bar for as long as this selection does.
          this.refusalMessage.set(NO_MERGEABLE_ENCOUNTER_MESSAGE);
          this.keeperPickAllowed.set(false);
          this.emitState();
          this.openMessage(MERGE_ENCOUNTER_TITLE, NO_MERGEABLE_ENCOUNTER_MESSAGE, MessageIcon.warning);
        } else if (this.duplicateEncounter() !== null) {
          // loadCard already completed before this gate resolved — enable the keeper pick now.
          this.keeperPickAllowed.set(true);
          this.emitState();
        }
        this.cd?.detectChanges();
      },
      error: (err) => {
        console.error('Unable to check whether the encounter can be merged', err);
        this._eligibilityGatePassed = false;
        this.keeperPickAllowed.set(false);
        this.emitState();
        this.toastService.ErrorToast(
          'Unable to check merge eligibility',
          'The encounter could not be checked. Select the encounter again, or use the desktop application.'
        );
        this.cd?.detectChanges();
      },
    });
  }

  /** Loads the patient chip (`PatMergePatInfoGet`). Takes no lock. */
  private loadPatientChip(patientOID: number): void {
    this.subSink.sink = this.encMerge.getEncounterPatientInfo(patientOID).subscribe({
      next: (info) => {
        this.encounterPatient.set(info ?? null);
        // The chip's MRN/ID (label + value) comes from `patientdemographics` via
        // `refreshPickedPatientMRN`, not from `PatMergePatInfoGet.Items` — no heuristic `Prompt`
        // text-match needed.
        this.cd?.detectChanges();
      },
      error: (err) => {
        console.error('Unable to load the patient for the selected encounter', err);
        this.toastService.ErrorToast(
          'Unable to read patient',
          'The patient for this encounter could not be read. Select the encounter again.'
        );
        this.cd?.detectChanges();
      },
    });
  }

  /**
   * Loads one encounter's info card (`PatMergeEncInfoGet`). **Takes no lock** — see the class comment.
   *
   * No `retry`: these are reads, but the *merge* is irreversible and keeping the retry policy uniform
   * across this tab avoids the temptation to reuse it there (the sibling's `retry({ count: 1 })` is safe
   * only because its GET's side effect is an idempotent lock).
   */
  private loadCard(encounterOID: number, onLoaded: (info: PatMergeInfo | null) => void): void {
    this.loadingCard.set(true);
    this.subSink.sink = this.encMerge.getEncounterMergeInfo(encounterOID, this.patientOID()).subscribe({
      next: (info) => {
        this.loadingCard.set(false);
        onLoaded(info ?? null);
        this.cd?.detectChanges();
      },
      error: (err) => {
        this.loadingCard.set(false);
        console.error(`Unable to load encounter ${encounterOID}`, err);
        this.toastService.ErrorToast(
          'Unable to read encounter',
          'The encounter could not be read. Select it again, or use the desktop application.'
        );
        this.cd?.detectChanges();
      },
    });
  }

  /** Re-issues the three GETs a restored pill needs, since none of their payloads are persisted. */
  private rehydrateCards(): void {
    const duplicateOID = this.duplicateEncounterOID();
    const keeperOID = this.keeperEncounterOID();
    const patientOID = this.patientOID();

    if (duplicateOID > 0) {
      this.loadCard(duplicateOID, (info) => this.duplicateEncounter.set(info));
    }
    if (patientOID > 0) {
      this.loadPatientChip(patientOID);
    }
    if (keeperOID > 0) {
      this.loadCard(keeperOID, (info) => this.keeperEncounter.set(info));
    }
  }

  // ---------------------------------------------------------------------------
  // The lookup modal
  // ---------------------------------------------------------------------------

  /**
   * The one place this component touches `PatientlookupComponent`. Reused almost verbatim from the
   * shipped sibling's `openPatientLookup`, including both of its non-obvious choices:
   *
   * - `FunctionCode: 'CMDL'` + `ClickAction: 'reportEncounterLookup'` is what makes `okButtonFunction()`
   *   take the *return the selection* branch instead of the default one, which **navigates away** to the
   *   encounter screen and would abandon this tab mid-merge.
   * - `MidasFunctions.MG` matches legacy's `FunctionInfo("MG")` (`PatEncMerge.vb:1839-1844`,
   *   `:1886+`) — `MG` is the patient-level merge function code the lookup uses, matching the
   *   `FunctionCode: MG` the legacy `PatientLookup` API call carries.
   *
   * `skip(1)` steps over the `BehaviorSubject`'s current value (a previous result, or the initial
   * `null`); `take(1)` after the emptiness filter disarms as soon as a real selection arrives. See
   * `lookupResultSubscription` for why one field, unsubscribed first, is not optional here.
   *
   * `formLevel` carries legacy's `FunctionInfo.Level` override: `ButtonPatient_Click` raises `"MG"` to
   * `FunctionLevel.Patient` for the patient pick and `ButtonEncounter_Click` to `FunctionLevel.Encounter`
   * for the two encounter picks (`PatEncMerge.vb:1839-1844`, `:1886+`). `'Patient'` gives the modal its
   * patient-only shape — no encounter grid to select a row from — which is exactly what stage 0 wants.
   */
  private openPatientLookup(
    formLevel: 'Patient' | 'Encounter',
    lookupTitle: string,
    onSelected: (details: PatientLookupDetails) => void,
    incorrectEncounterOID = 0,
    enteringPatientOID = 0,
    autoLoadPatientOID = 0
  ): void {
    this.lookupResultSubscription?.unsubscribe();

    const cmFunction: CMFunction = {
      FunctionCode: MidasFunctions.MG,
      // AB#1764032 (new mechanism): must be 'reportEncounterLookup', not 'openPatientLookup' — the shared
      // PatientlookupComponent (patientlookup.component.ts:979) checks this exact value to route a
      // selected-encounter pick into the safe `selectRecentPatient()` path; any other value falls to the
      // `else` branch and calls `openEncounterOrFocus()`, which navigates away from this tab entirely —
      // this is what made a patient pick elsewhere in Patient Data Management appear to "redirect to
      // Merge Encounter."
      ClickAction: 'reportEncounterLookup',
      DisplayName: formLevel === 'Encounter' ? 'Encounter' : 'Patient',
      LookupOptions: {
        LookupTitle: lookupTitle,
        FormLevel: formLevel,
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
        ...(incorrectEncounterOID > 0 ? { IncorrectEncounterOID: incorrectEncounterOID } : {}),
        // Auto-load the patient's data and encounters on open while keeping the search form
        // visible — used by the keeper lookup to pre-show the already-selected patient
        // (legacy `ptluparams.PatientOID`, PatEncMerge.vb:1855).
        ...(autoLoadPatientOID > 0 ? { AutoLoadPatientOID: autoLoadPatientOID } : {}),
        // Pre-fill last/first name search fields from the picked patient name (LAST,FIRST format).
        ...this.buildInitialNameOptions(autoLoadPatientOID),
      },
    };

    const modalOptions = Utilities.getModalOptions<PatientlookupComponent>(
      { cmFunction, ...(enteringPatientOID > 0 ? { enteringPatientOID } : {}) },
      'patient-lookup-modal'
    );
    const modalRef: BsModalRef = this.modalService.show(PatientlookupComponent, modalOptions);

    this.lookupResultSubscription = this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((details) => !!(details?.OID || details?.Name)),
        take(1)
      )
      .subscribe((details) => onSelected(details));
    this.subSink.sink = this.lookupResultSubscription;

    // AB#1764032 (new mechanism): Cancel never emits on the shared `patientLookupDetails` subject, so
    // without this the subscription above stays armed after a cancelled lookup — and since this
    // component is never destroyed on tab switch (only on pill close), a patient picked later in a
    // *different* PDM tab satisfies this tab's still-live `take(1)` too, running this tab's own
    // `onSelected` against another tab's pick. `onHidden` fires on every close (pick or cancel); if a
    // pick already arrived, `take(1)` already auto-unsubscribed, so this is a harmless no-op then.
    this.subSink.sink = modalRef.onHidden?.subscribe(() => {
      this.lookupResultSubscription?.unsubscribe();
    });
  }

  /**
   * The encounter OID a lookup result carries.
   *
   * `SelectedEncounter` is the row the user actually clicked; a single-encounter patient whose row the
   * modal pre-selected falls back to the only entry in `Encounters`. Anything else is "no encounter
   * chosen" and is refused rather than guessed at — this OID becomes a `FromEncOID`/`ToEncOID` on an
   * irreversible operation.
   */
  private selectedEncounterOIDOf(details: PatientLookupDetails): number {
    const selected = Number(details?.SelectedEncounter?.OID);
    if (selected > 0) {
      return selected;
    }
    const encounters = details?.Encounters ?? [];
    if (encounters.length === 1) {
      return Number(encounters[0]?.OID) > 0 ? Number(encounters[0].OID) : 0;
    }
    return 0;
  }

  // ---------------------------------------------------------------------------
  // Patient Explorer
  // ---------------------------------------------------------------------------

  /**
   * "Open in Patient Explorer" for one card — the same `/pt-explorer/NAV/<PatientOID>/<EncounterOID>`
   * route `patheader.component.ts handlePTLink()` navigates to.
   *
   * Unlike the sibling (which passes `0` because no encounter is implied), this passes **the card's own
   * encounter OID**: the prototype puts one link per card and that is the better shape — each link opens
   * the record the card is about.
   *
   * ⚠ Opening the Explorer will make the **D-12 gate refuse the merge** until that pill is closed. That
   * is deliberate and matches legacy, which also refuses while its Navigator is open on the patient.
   */
  openPatientExplorer(encounterOID: number): void {
    const patientOID = this.patientOID();
    if (!(patientOID > 0)) {
      return;
    }
    this.router.navigate(['/pt-explorer/', 'NAV', patientOID, encounterOID > 0 ? encounterOID : 0]);
  }

  // ---------------------------------------------------------------------------
  // The merge
  // ---------------------------------------------------------------------------

  /**
   * Performs the merge — legacy `FormDataSave` (`PatEncMerge.vb:1343-1358`).
   *
   * Every prerequisite is re-asserted here rather than relying on a disabled button, because field-spec
   * row 12 keeps the button **enabled** on purpose (CF-001): a failed gate must produce a specific
   * message, not a click that does nothing.
   *
   * Gate order matters. The **D-12 Explorer check runs before anything is sent** — a refusal that still
   * POSTs is a bug, and the request would take the patient lock on its way to failing.
   */
  mergeEncounter(closeOnSuccess = false): void {
    if (this.merging()) {
      // Gate 7: a double-click must not merge twice. Silent by design — the first click is still running.
      return;
    }
    if (this.isInquiry) {
      return;
    }
    if (!(this.patientOID() > 0)) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, NO_PATIENT_FOR_MERGE_MESSAGE, MessageIcon.error);
      return;
    }
    if (!(this.duplicateEncounterOID() > 0)) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, NO_DUPLICATE_SELECTED_MESSAGE, MessageIcon.error);
      return;
    }
    if (!this.keeperPickAllowed()) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, NO_MERGEABLE_ENCOUNTER_MESSAGE, MessageIcon.error);
      return;
    }
    if (!(this.keeperEncounterOID() > 0)) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, NO_KEEPER_SELECTED_MESSAGE, MessageIcon.error);
      return;
    }
    if (this.keeperEncounterOID() === this.duplicateEncounterOID()) {
      this.openMessage(MERGE_ENCOUNTER_TITLE, SAME_ENCOUNTER_MESSAGE, MessageIcon.error);
      return;
    }
    // Gate 1 — other modules open for this patient (legacy `OpenFormsForPatientFind`).
    if (!this.patientFormsGatePasses()) {
      return;
    }
    // D-12 — Patient Explorer open for this patient (legacy `NavigatorOpenForPatient`). Unlike the gates
    // above, this one is a Yes/No prompt, so it owns what happens next: on "Yes" it closes the pill and
    // continues to `confirmAndMerge`, on "No" it stops. Nothing may run after it here.
    this.checkExplorerOpen(closeOnSuccess);
  }

  /**
   * Shows a Yes/No confirmation modal before the merge POST, identical in structure to Merge
   * Patient's `confirmAndMerge`. Names both encounters so the user can verify the pair.
   */
  private confirmAndMerge(closeOnSuccess: boolean): void {
    this.subSink.sink = this.openMessage(
      CONFIRM_MERGE_ENC_HEADER,
      confirmMergeEncounterMessage(
        this.duplicateLead() || 'duplicate encounter',
        this.keeperLead() || 'encounter to keep'
      ),
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Merge encounter', value: 'Merge', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]
    )
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'Merge') {
          this.performMerge(closeOnSuccess);
        }
      });
  }

  /** Performs the actual merge POST after all gates and confirmation pass. */
  private performMerge(closeOnSuccess: boolean): void {
    const patientOID = this.patientOID();
    const duplicateEncounterOID = this.duplicateEncounterOID();
    const keeperEncounterOID = this.keeperEncounterOID();

    this.merging.set(true);
    // The lock is taken server-side inside the command. Flagging it here — BEFORE the response — is what
    // lets a teardown that races the response still fire the (idempotent) release, so a lost response
    // cannot leave the patient locked for every session including the legacy client.
    this.mergeLockHeld.set(true);
    this.emitState();

    this.subSink.sink = this.encMerge
      .mergeEncounter({
        FromPatOID: patientOID,
        FromEncOID: duplicateEncounterOID,
        // Both encounters belong to the same patient (enforced client- and server-side), so the To-side
        // patient is the same OID. The server substitutes `FromPatOID` when this is not positive.
        ToPatOID: patientOID,
        ToEncOID: keeperEncounterOID,
        // SessionId is overwritten server-side from the auth token; sending it here would be ignored.
      })
      // ⚠ NO `retry` — the merge is irreversible, and retrying a request whose response was lost could
      // double-apply it.
      .subscribe({
        next: (result) => {
          this.merging.set(false);
          this.mergeLockHeld.set(false);
          // CF-008: branch on `Succeeded` only. An empty `Message` is exactly what the successful lock
          // returns, so it carries no information about the outcome.
          if (result?.Succeeded) {
            this.onMergeSucceeded(duplicateEncounterOID, keeperEncounterOID, patientOID, closeOnSuccess);
          } else {
            const message = result?.Message || MERGE_FAILED_MESSAGE;
            // The server's string names the lock holder when the refusal was contention, so it is
            // surfaced verbatim in the standing bar as well as announced once in a modal.
            this.refusalMessage.set(message);
            this.emitState();
            this.showContentionModal(message);
          }
          this.cd?.detectChanges();
        },
        error: (err) => {
          this.merging.set(false);
          this.mergeLockHeld.set(false);
          this.emitState();
          console.error('Unable to merge the encounter', err);
          this.toastService.ErrorToast(
            'Unable to merge encounter',
            'The encounters were not merged. Check the encounter in the desktop application before retrying.'
          );
          this.cd?.detectChanges();
        },
      });
  }

  /**
   * Gate 1 — refuse while any other module is open for this patient, **client-side, before any request**.
   *
   * Legacy equivalent of `OpenFormsForPatientFind` (`PatEncMerge.vb:1665-1700`): concurrent edits
   * in another pill could corrupt data. The message is hardcoded (same wording as legacy) with the
   * patient name substituted. Explorer pills are excluded — D-12 handles those separately.
   */
  private patientFormsGatePasses(): boolean {
    const pill = findOtherOpenPillForPatient(this.openItemsService.cmItemList?.OpenItems, this.patientOID());
    if (!pill) {
      return true;
    }
    const message = PATIENT_FORMS_OPEN_MESSAGE.replace('{patientName}', this.patientName() || 'this patient');
    this.openMessage(MERGE_ENCOUNTER_TITLE, message, MessageIcon.warning);
    this.cd?.detectChanges();
    return false;
  }

  /**
   * D-12 — Patient Explorer open on this patient, **client-side, before any request**.
   *
   * Legacy asks *"You cannot merge encounters while the Patient Explorer window for Patient: `<name>` is
   * open. Would you like to close it and proceed with the merge?"* as a **Yes/No** and, on Yes, closes the
   * form for the user (`NavigatorOpenForPatient`, `PatEncMerge.vb:1616-1622`). This reproduces that, and is
   * deliberately the same shape as Merge Patient's `checkExplorerOpen`
   * (`../merge-patient/merge-patient-tab.component.ts`) — the two tabs are the two halves of one legacy
   * form, so the prompt and the button set must not diverge.
   *
   * **Async by necessity, which is why this is not a `…GatePasses()` boolean** like the gates above it: the
   * answer arrives from a modal, so the merge continues from inside the subscription rather than from a
   * return value. `No` simply stops — nothing further runs.
   *
   * On `Yes` the pill is soft-closed and the gate **re-runs** rather than assuming the way is now clear;
   * see {@link mergeAfterClosingExplorerPill}.
   */
  private checkExplorerOpen(closeOnSuccess: boolean): void {
    const pill = findOpenPatientExplorerPill(this.openItemsService.cmItemList?.OpenItems, this.patientOID());
    if (!pill) {
      this.confirmAndMerge(closeOnSuccess);
      return;
    }

    const patientOID = this.patientOID();
    // The patient's NAME, not the pill title: legacy interpolates `sName` (`PatEncMerge.vb:1616`), and the
    // pill title is a display string that is localisable, truncated and rewritten whenever the Explorer's
    // header copy changes. `patientName()` prefers the server-composed `encounterPatient().PatientName`.
    const message = EXPLORER_OPEN_MESSAGE.replace('{name}', this.patientName() || 'this patient');

    this.subSink.sink = this.openMessage(MERGE_ENCOUNTER_TITLE, message, MessageIcon.warning, [
      { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ])
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'Yes') {
          this.closeExplorerPill(patientOID);
          this.mergeAfterClosingExplorerPill(closeOnSuccess);
        }
      });
    this.cd?.detectChanges();
  }

  /**
   * Hides the Patient Explorer pill for this patient — the same soft-close the footer's own "×" uses, and
   * the same call Merge Patient's `closeExplorerPill` makes.
   */
  private closeExplorerPill(patientOID: number): void {
    const index = this.openItemsService.getItemIndexByProp('componentKey', `${MidasFunctions.NAV}|${patientOID}`);
    if (index >= 0) {
      this.openItemsService.removeItem(index);
    }
  }

  /**
   * After the user agrees to close the Explorer pill, **re-checks** rather than assuming it is gone — the
   * close is a service call that can no-op if the pill was already removed, and re-reading the open-items
   * list is cheaper than reasoning about it.
   *
   * Once nothing blocks, this goes **straight to {@link performMerge}**, skipping the
   * `confirmAndMerge` confirmation entirely — matching Merge Patient's own
   * `mergeAfterClosingExplorerPill` (`:699-711`). The user already said "yes, proceed with the merge"
   * when they answered Yes to the Explorer prompt; showing the confirmation again is redundant and was
   * exactly the second popup reported as a bug.
   */
  private mergeAfterClosingExplorerPill(closeOnSuccess: boolean): void {
    const stillOpen = findOpenPatientExplorerPill(this.openItemsService.cmItemList?.OpenItems, this.patientOID());
    if (stillOpen) {
      this.checkExplorerOpen(closeOnSuccess);
      return;
    }
    this.performMerge(closeOnSuccess);
  }

  /**
   * Post-success handling.
   *
   * Resets **in place** and keeps the pill open, so the persistent D-13 notice survives to be read — see
   * `mergeSucceeded`'s comment for why the ordinary path does not emit it. The audit `Modify` row is
   * posted first, while both OIDs are still in hand.
   *
   * `closeOnSuccess` is true on exactly one caller: the shell's `saveForm()`, driven by the
   * Unsaved-Changes modal's *Save Changes* button, where the user has already committed to leaving.
   */
  private onMergeSucceeded(
    duplicateEncounterOID: number,
    keeperEncounterOID: number,
    patientOID: number,
    closeOnSuccess: boolean
  ): void {
    this.logModify(duplicateEncounterOID, keeperEncounterOID, patientOID);

    const keeperLabel = this.keeperLead() || `encounter ${keeperEncounterOID}`;

    this.duplicateEncounterOID.set(0);
    this.duplicateEncounter.set(null);
    this.keeperEncounterOID.set(0);
    this.keeperEncounter.set(null);
    this.encounterPatient.set(null);
    this.patientOID.set(0);
    this.pickedPatientName.set('');
    this.pickedPatientDOB.set('');
    this.pickedPatientMRN.set('');
    this.pickedPatientMrnLabel.set('MRN / ID');
    this.selectedDuplicateLookup.set(null);
    this.selectedKeeperLookup.set(null);
    this.keeperPickAllowed.set(false);
    this.refusalMessage.set('');
    this.mergeLockHeld.set(false);
    this.emitState();

    // D-13 / product Scenario 5: persistent, because the user has a follow-up task (reconcile the
    // retained episodes) and an auto-dismissing toast can be missed. The toast is the acknowledgement;
    // the bar is the instruction.
    this.reconciliationNotice.set(MERGE_RECONCILIATION_NOTICE.replace('{encounter}', keeperLabel));
    this.toastService.genericToast(MERGE_SUCCEEDED_HEADER, MERGE_SUCCEEDED_MESSAGE, 'success');

    if (closeOnSuccess) {
      // The ONLY path that emits: the shell's saveForm(), reached from the Unsaved-Changes modal's
      // *Save Changes*, where the user has already chosen to leave. D-13's notice is necessarily lost
      // here — that is the trade leaving makes.
      this.mergeSucceeded.emit();
    }
    // Otherwise DO NOT emit — `afterSuccessfulSave` would close the pill and the notice above would
    // never be read.
  }

  /**
   * The contention / refusal announcement — a **single `Continue`** button, matching the sibling's
   * `showLockContentionModal` and `system-security.component.ts`, not
   * `Navigation.showRecordIsLockedMessage`'s two-button *Cancel* / *Open as Read-Only* form: `MGENC` has
   * no inquiry code to relaunch under (`getViewFromEdit` returns `''`), so a second button would have
   * nothing to do.
   *
   * ⚠ Contention is **announced**, never a silent read-only (CF-024). `setInquiryMode` is deliberately
   * not used: `modulecomponent.ts:641` flips read-only from `LockID === 0` alone and never reads
   * `LockMessage`, and this lock has no `LockID` at all, so routing through it would read as "locked"
   * permanently.
   */
  private showContentionModal(message: string): void {
    this.openMessage(`${MERGE_ENCOUNTER_TITLE} is locked`, message, MessageIcon.warning, [
      { text: 'Continue', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ]);
  }

  /**
   * Fire-and-forget release of this session's merge lock.
   *
   * ⚠ Deliberately **not** routed through `subSink`: this runs while the page is being torn down, and
   * `ngOnDestroy → subSink.unsubscribe()` would cancel the in-flight release, leaving the patient locked
   * for every session — the legacy WinForms client included. `PatMergeUnlock` on a session holding no
   * lock is a server-side no-op, so calling it more than once is safe.
   */
  private releaseMergeLock(): void {
    const held = this.mergeLockHeld();
    this.mergeLockHeld.set(false);
    if (held) {
      this.encMerge.releaseLock().subscribe({
        error: (err) => console.error('Unable to release the merge lock', err),
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Audit
  // ---------------------------------------------------------------------------

  /**
   * The Entry access log, posted on the **keeper pick** — not on tab activation and not on the duplicate
   * pick. Legacy creates it inside `ButtonEncounter_Click` (`:1818-1966`) at exactly that point, so the
   * shell's `logAccessOnce()` (which fires on page open with all OIDs zero) is deliberately not the hook
   * for this tab.
   */
  /**
   * The `AccessLogID` returned from the Entry access log (`logEntryAccess`).
   * Mirrors legacy's `Me.AccessLogID` (`PatEncMerge.vb:1948`) — stored so the Modify log
   * (`logModify`) can reference it via `.OID`, linking the two rows in the audit trail.
   */
  private entryAccessLogId = 0;

  /** AB#1778958: the keeper-pick entry row as posted - the shape its Access exit is built from. */
  private entryAccessLog: AccessLog | null = null;

  /** closeEntryAccess - closes the keeper-pick entry row (Access / Data Saved No) when it is left without a
   * merge: a re-pick, Clear, or leaving the tab (AB#1778958). */
  private closeEntryAccess(): void {
    const entryID = this.entryAccessLogId;
    const entryLog = this.entryAccessLog;
    this.entryAccessLogId = 0;
    this.entryAccessLog = null;
    if (!(entryID > 0) || !entryLog || !(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }
    this.accessLogService
      .addAuditLog({ ...entryLog, Action: AccessLogAction.Access, DataSaved: false, EntryLog: false, OID: entryID })
      .subscribe({ error: (err) => console.error('Error adding exit access log', err) });
  }

  /**
   * Entry access log — fired on the **keeper pick** (`ButtonEncounter_Click` :1933-1948).
   * Pattern matches Move Encounter's `logModify` exactly: direct `setAccessLogAction` +
   * `addAuditLog` call with no shared helper abstraction.
   *
   * Legacy fields: EncounterOID (keeper), PatientOID, FunctionCode=MG, PatientEncMerge='E',
   * EntryLog=true, Action=Access. IncorrectEncounterOID is NOT set in the Entry log.
   */
  private logEntryAccess(keeperEncounterOID: number): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }
    // AB#1778958: a re-pick closes the previous keeper's row first, or it kept a blank Date/Time Out
    this.closeEntryAccess();
    const accessLog = this.accessLogService.setAccessLogAction(AccessLogAction.Access, 0, GetDefaultAccessLog());
    accessLog.FunctionCode = MidasFunctions.MG;
    accessLog.EncounterOID = keeperEncounterOID;
    accessLog.PatientOID = this.patientOID();
    accessLog.PatientEncMerge = 'E';
    accessLog.EntryLog = true;
    accessLog.OID = 0;

    if (accessLog.Action === null) {
      return;
    }

    this.entryAccessLog = accessLog;
    this.accessLogService.addAuditLog(accessLog).subscribe({
      next: (id) => {
        this.entryAccessLogId = id;
      },
      error: (err) => console.error('Error adding entry access log', err),
    });
  }

  /**
   * Modify access log — fired on successful merge (`FormDataSave` :1395-1409).
   * Pattern matches Move Encounter's `logModify` exactly.
   *
   * Legacy fields: EncounterOID (keeper), PatientOID (keeper patient),
   * IncorrectEncounterOID (duplicate), IncorrectPatientOID (same patient — both encounters
   * belong to it), FunctionCode=MG, PatientEncMerge='E', EntryLog=false, OID=AccessLogID.
   */
  private logModify(duplicateEncounterOID: number, keeperEncounterOID: number, patientOID: number): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }
    const accessLog = this.accessLogService.setAccessLogAction(AccessLogAction.Modify, 0, GetDefaultAccessLog());
    accessLog.FunctionCode = MidasFunctions.MG;
    accessLog.EncounterOID = keeperEncounterOID;
    accessLog.PatientOID = patientOID;
    accessLog.IncorrectEncounterOID = duplicateEncounterOID;
    // Both encounters belong to the same patient — unlike Move Encounter where the two differ.
    accessLog.IncorrectPatientOID = patientOID;
    accessLog.PatientEncMerge = 'E';
    // Link to the Entry row via the stored AccessLogID (legacy `Me.AccessLogID`, :1404). AB#1778958: with no
    // entry row (its id never arrived) the merge is its own row, closed by AccessLogService as it is written.
    const entryID = this.entryAccessLogId;
    accessLog.EntryLog = !(entryID > 0);
    accessLog.OID = entryID > 0 ? entryID : 0;
    this.entryAccessLogId = 0;
    this.entryAccessLog = null;

    if (accessLog.Action === null) {
      return;
    }

    this.accessLogService.addAuditLog(accessLog).subscribe({
      error: (err) => console.error('Error adding modify access log', err),
    });
  }

  // ---------------------------------------------------------------------------
  // State plumbing
  // ---------------------------------------------------------------------------

  /**
   * The current state, as the shell persists it.
   *
   * ⚠ **Carries no PHI.** The three `PatMergeInfo` payloads are deliberately absent: `getDataToStore()`
   * writes to unencrypted session storage, and `Items` is a server-authored `Prompt`/`Value` list whose
   * field names the client does not compose — so it cannot know which row holds an SSN or a diagnosis and
   * cannot blank them the way the sibling blanks its two named SSN fields. Only identifiers and verdicts
   * are persisted; `ngOnInit` re-GETs the cards.
   */
  currentState(): MergeEncounterState {
    return {
      duplicateEncounterOID: this.duplicateEncounterOID(),
      keeperEncounterOID: this.keeperEncounterOID(),
      patientOID: this.patientOID(),
      keeperPickAllowed: this.keeperPickAllowed(),
      refusalMessage: this.refusalMessage(),
      mergeLockHeld: this.mergeLockHeld(),
      pickedPatientDOB: this.pickedPatientDOB(),
      pickedPatientMRN: this.pickedPatientMRN(),
      pickedPatientMrnLabel: this.pickedPatientMrnLabel(),
      selectedDuplicateLookup: this.selectedDuplicateLookup(),
      selectedKeeperLookup: this.selectedKeeperLookup(),
    };
  }

  /**
   * Applies a state snapshot onto the signals.
   *
   * Every field is coerced, because the source is session storage and therefore **client-writable**: a
   * tampered OID must not become the OID this tab merges, and a tampered flag must not open the keeper
   * pick.
   */
  private applyState(state: MergeEncounterState): void {
    this.duplicateEncounterOID.set(Number(state?.duplicateEncounterOID) > 0 ? Number(state.duplicateEncounterOID) : 0);
    this.keeperEncounterOID.set(Number(state?.keeperEncounterOID) > 0 ? Number(state.keeperEncounterOID) : 0);
    // D-10 / CF-024: a zero here stays zero and refuses — it never falls back to anything.
    // `PatMergeLock(0, 0, …)` locks NOTHING, so an unresolved patient must block the merge, not pass it.
    this.patientOID.set(Number(state?.patientOID) > 0 ? Number(state.patientOID) : 0);
    // A tampered `true` must not by itself open the keeper pick: the duplicate has to be resolved too.
    const keeperPickAllowed = !!state?.keeperPickAllowed && Number(state?.duplicateEncounterOID) > 0;
    this.keeperPickAllowed.set(keeperPickAllowed);
    // Restore the private gate to match so a re-pick of the duplicate can re-use the persisted verdict
    // without re-running PatMergeCheckEncounter unnecessarily when loadCard succeeds.
    this._eligibilityGatePassed = keeperPickAllowed;
    this.refusalMessage.set(`${state?.refusalMessage ?? ''}`);
    this.mergeLockHeld.set(!!state?.mergeLockHeld);
    // Name is not persisted — taken from `loadPatientChip` on restore. Cleared so a stale name from a
    // previous patient never survives onto a restored chip.
    this.pickedPatientName.set('');
    // DOB and MRN/ID are not available from PatMergePatInfoGet, so they must be restored from state.
    this.pickedPatientDOB.set(`${state?.pickedPatientDOB ?? ''}`);
    this.pickedPatientMRN.set(`${state?.pickedPatientMRN ?? ''}`);
    this.pickedPatientMrnLabel.set(`${state?.pickedPatientMrnLabel || 'MRN / ID'}`);
    // Restore lookup payloads so card items (StartDate / Type / Facility / Diagnosis) display immediately
    // on restore without waiting for PatMergeEncInfoGet to settle.
    this.selectedDuplicateLookup.set(
      Number(state?.duplicateEncounterOID) > 0 ? state?.selectedDuplicateLookup ?? null : null
    );
    this.selectedKeeperLookup.set(Number(state?.keeperEncounterOID) > 0 ? state?.selectedKeeperLookup ?? null : null);
  }

  private emitState(): void {
    this.stateChange.emit(this.currentState());
  }

  // ---------------------------------------------------------------------------
  // Display helpers
  // ---------------------------------------------------------------------------

  /**
   * Extracts the `PatLUResultsEncounter` that was actually selected in the lookup modal.
   *
   * `SelectedEncounter` is the row the user clicked; single-encounter payloads pre-select their only
   * row, so we fall back to `Encounters[0]` in that case. Returns null if nothing was selected.
   */
  private selectedEncounterOf(details: PatientLookupDetails): PatLUResultsEncounter | null {
    if (details?.SelectedEncounter?.OID) {
      return details.SelectedEncounter;
    }
    const encounters = details?.Encounters ?? [];
    if (encounters.length === 1) {
      return encounters[0];
    }
    return null;
  }

  /**
   * Builds the card `Items` from a lookup encounter payload so TYPE, FACILITY, and DIAGNOSIS always
   * appear — regardless of what `PatMergeEncInfoGet.Items` happens to return from IRIS.
   *
   * All three rows are always included. Empty/null values become `null` here so the card's `cellText`
   * renders them as `'—'` rather than skipping the row entirely. Returns null only when the payload
   * itself is absent (so the caller falls back to IRIS Items).
   */
  /**
   * Builds the card items from the lookup payload. For the encounter TYPE, `PatLUResultsEncounter`
   * carries only the raw code (e.g. `'E'`), exactly as Move Encounter's encounters table does.
   * `PatMergeEncInfoGet.Items` carries the server-rendered full name (e.g. `'Emergency'`), so when
   * `info` is provided we look for a "type"-labelled item there first — mirroring Move Encounter's
   * `EncType.Name` fallback (`EncMoveGetEncData`). Facility and Diagnosis are always from the lookup.
   *
   * Deliberately no MRN/ID row here: that is the patient chip's own field (see
   * `pickedPatientMrnLabel`/`pickedPatientMRN`), and both encounters belong to that same patient, so
   * repeating it on each encounter card is additional, redundant data.
   */
  private lookupItemsOf(enc: PatLUResultsEncounter | null, info?: PatMergeInfo | null): ValueList[] | null {
    if (!enc) {
      return null;
    }
    // Prefer the server-resolved full name (EncType.Name or EncTypeName from EncounterGet).
    // Do NOT fall back to the raw code from the lookup payload — it causes a brief "I"→"Inpatient"
    // flash. Show "—" until the PatMergeEncInfoGet response arrives, then show the full name.
    const encTypeName = info?.EncType?.Name || info?.EncTypeName || null;
    return [
      { Prompt: 'Type', Value: encTypeName },
      { Prompt: 'Facility', Value: enc.FacilityName || null },
      { Prompt: 'Diagnosis', Value: enc.Diagnosis || null },
    ];
  }

  /**
   * A card's emphasised first line.
   *
   * Uses the facility name — a real, typed member of `PatMergeInfo` — as the lead, matching legacy's
   * `txtFacility` textbox shown above the encounter grid (`PatEncMerge.vb:1560`). Falls back to the
   * encounter OID so the lead is never silently empty.
   */
  /**
   * Parses the patient name ("LAST,FIRST" format) into `InitialLastName` / `InitialFirstName`
   * options for the encounter lookup search fields. Only populated when `autoLoadPatientOID > 0`.
   *
   * Uses `patientName()` (which prefers `encounterPatient().PatientName` over `pickedPatientName()`)
   * so the name is still available after a pill round-trip, where `pickedPatientName` is blanked but
   * `encounterPatient` is re-fetched via `rehydrateCards()` → `loadPatientChip()`.
   */
  private buildInitialNameOptions(autoLoadPatientOID: number): { InitialLastName?: string; InitialFirstName?: string } {
    if (!(autoLoadPatientOID > 0)) {
      return {};
    }
    const name = this.patientName();
    if (!name) {
      return {};
    }
    const commaIndex = name.indexOf(',');
    if (commaIndex < 0) {
      return { InitialLastName: name.trim() };
    }
    return {
      InitialLastName: name.slice(0, commaIndex).trim(),
      InitialFirstName: name.slice(commaIndex + 1).trim(),
    };
  }

  private leadOf(info: PatMergeInfo | null): string {
    if (!info) {
      return '';
    }
    return info.Facility?.Name || (info.EncounterOID ? `Encounter ${info.EncounterOID}` : '');
  }

  /**
   * True when the server substituted the `'<Blocked>'` sentinel for a demographic this user may not see
   * under their privacy profile (CF-025) — same check the sibling tabs' encounter-grid cells use, here
   * for the patient chip's MRN/ID field. The marker text itself is never rendered.
   */
  isBlocked(value: string | null | undefined): boolean {
    return value === BLOCKED_FIELD_VALUE;
  }

  /** Cell text: blank for a blocked value (the `.private` class supplies the lock glyph), an em dash for a genuinely empty one. */
  cellText(value: string | null | undefined): string {
    return this.isBlocked(value) ? '' : value || '—';
  }

  /** Tooltip: `'Private'` when blocked, otherwise the full value (CF-022 truncation tooltip). */
  cellTooltip(value: string | null | undefined): string {
    return this.isBlocked(value) ? BLOCKED_FIELD_TOOLTIP : value || '';
  }
}
