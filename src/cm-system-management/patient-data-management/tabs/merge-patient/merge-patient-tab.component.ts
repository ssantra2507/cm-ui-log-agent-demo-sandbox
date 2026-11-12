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
  WritableSignal,
  ChangeDetectionStrategy
} from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { Observable, of, Subscription } from 'rxjs';
import { catchError, filter, map, skip, switchMap, take } from 'rxjs/operators';

import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { OpenitemsService } from 'src/cm-services/public-api';
import { PatMergeDataService, PatMergeInfo } from 'src/cm-services/system-management/pat-merge.service';

import { MergePatientCard, MergePatientState, resolveMrnIdDisplay } from '../../models/patient-data-management-tab';
import { findOpenPatientExplorerPill } from './explorer-open-gate';
import { findOtherPillReferencingPatient } from './referencing-pills-gate';
import {
  activeSiblingTabsMessage,
  BLOCKED_FIELD_TOOLTIP,
  BLOCKED_FIELD_VALUE,
  CLEAR_CONFIRM_MESSAGE,
  CLEAR_CONFIRM_TITLE,
  confirmMergeMessage,
  CONFIRM_MERGE_HEADER,
  EXPLORER_OPEN_MESSAGE,
  MERGE_PATIENT_LOCKED_TITLE,
  MERGE_PATIENT_TITLE,
  MERGE_SUCCEEDED_HEADER,
  MERGE_SUCCEEDED_MESSAGE,
  NO_DESTINATION_SELECTED_MESSAGE,
  NO_PATIENTS_SELECTED_MESSAGE,
  NO_SOURCE_SELECTED_MESSAGE,
  REFERENCING_WINDOWS_MESSAGE,
  SAME_PATIENT_MESSAGE,
  SELECT_DUPLICATE_FIRST_MESSAGE,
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
 * `[restoredState]`. Its single mutating action (Merge patient) lives in the page footer (not the tab
 * content, not a docked sidebar). The button is always enabled in edit mode (disabled only by inquiry
 * mode for READ-ONLY), with validation happening at click time. Clicking Merge opens the confirm modal directly.
 *
 * WHERE IT DIVERGES FROM MOVE ENCOUNTER, and why:
 * - **Two peer cards, no grid.** Move Encounter picks one encounter out of a table; merge picks two
 *   patients, so both sides are the same component and neither is a list.
 * - **This tab never takes a lock of its own, and checks nothing on pick.** Merging is a single,
 *   server-committed write — the merge endpoint locks, merges and releases in one server-side transaction
 *   — so there is nothing for the client to hold between picking the pair and clicking Merge. Clicking
 *   Merge runs four gates, in order, **before** the confirm modal:
 *   0. Refuse outright if either the source or destination patient is currently in use by another tab in
 *      this same module (Move Encounter, Change Encounter Facility, Merge Encounter, or Record Delete).
 *      Matches Record Delete's sibling-tab check. More specific and more actionable than gate 1, so it
 *      runs first — tells the user exactly which tabs to clear.
 *   1. Refuse outright if any OTHER pill in this session — Registration, an Encounter, another Patient
 *      Data Management instance, etc. — already has either patient open (`findOtherPillReferencingPatient`,
 *      client-side and synchronous). Legacy's own version of this is a walk of the WinForms `FormsCollection`,
 *      not a record lock, so it fires on ANY other open form, locked or not — this is the same idea for pills.
 *      Patient Explorer is excluded here on purpose: it gets its own gate (3) instead of this refusal.
 *   2. *Check* (never take) the ordinary `MPT`/`MENC` record locks any other Midas+ screen — web or legacy
 *      WinForms, sharing the same Cache globref — takes while editing that patient or its current
 *      encounter. Refused with the same legacy `PatEncMerge.vb` wording as gate 1, naming the offending
 *      patient — two different reasons a patient can be "in use elsewhere" (another pill vs. an actual
 *      record lock), one shared refusal.
 *   3. Offer Yes/No if either patient has a **Patient Explorer pill open in this session**, matching
 *      legacy `PatEncMerge.vb`'s own `NavigatorOpenForPatient` prompt: "Yes" closes that pill (the same
 *      soft-close the footer's own "×" uses) and goes straight to the write, on the reasoning that a
 *      Yes/No that already asks "close it and proceed with the merge?" is itself the commit confirmation
 *      — asking the CF-008 question again immediately after would be asking the same thing twice. This is
 *      a deliberate DIVERGENCE from the Merge Encounter sibling's own `explorer-open-gate.ts` (D-12), which
 *      refuses outright instead of offering to close; the two tabs made different product calls on the
 *      same legacy prompt.
 *   None of the four run eagerly on pick: a proactive per-pick lock acquire previously raced its own two
 *   concurrent card loads (two overlapping takes for the same pair), and there is no reason to ask twice
 *   for something that can change between picking and clicking Merge anyway.
 * - **An explicit confirm before the write — except after gate 3's own Yes.** Merging destroys the source
 *   patient record, which moving an encounter does not, so a single click must not commit it; the CF-008
 *   confirm runs after gates 0-2 pass with no Explorer pill open. When gate 3 finds one, its own Yes/No
 *   already served that purpose.
 *
 * READ-ONLY comes from a single source, never from a second function code (there is no `MGI`): the shell's
 * inquiry flag.
 */
@Component({
  selector: 'cm-merge-patient-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './merge-patient-tab.component.html',
  styleUrls: ['./merge-patient-tab.component.scss'],
  imports: [CommonModule, TooltipModule],
  changeDetection: ChangeDetectionStrategy.Eager,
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
   * Function provided by the shell to check which sibling tabs (Move Encounter, Change Encounter Facility,
   * Merge Encounter, Record Delete) are currently using specific patient OIDs.
   *
   * Used BEFORE the merge API call to refuse when either the source or destination patient is already in
   * use by another tab in the same module — matching Record Delete's sibling-tab check pattern.
   * Returns the display names of sibling tabs using those patients.
   */
  @Input() siblingTabsUsingPatients?: (patientOIDs: number[]) => string[];

  /** Every state mutation, so the shell can persist it into the pill. */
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
  private readonly lockingService = inject(LockingService);
  private readonly openItemsService = inject(OpenitemsService);
  private readonly cd = inject(ChangeDetectorRef);
  private readonly accessLogService = inject(AccessLogService);
  private readonly authenticationService = inject(AuthenticationService);

  /** Held so a second lookup cannot leave the first one's subscription racing to fill a stale slot. */
  private lookupResultSubscription?: Subscription;

  readonly sourcePatientOID = signal(0);
  readonly sourcePatient = signal<MergePatientCard | null>(null);
  readonly destinationPatientOID = signal(0);
  readonly destinationPatient = signal<MergePatientCard | null>(null);

  /** In-flight flags, so a double-click cannot double-submit an irreversible write. */
  readonly merging = signal(false);
  readonly loadingCard = signal(false);
  /** True while the click-time record-lock / Patient Explorer checks below are running. */
  readonly checkingMerge = signal(false);

  /** Both patients chosen and distinct — the precondition for enabling Merge. */
  readonly hasValidPair = computed(
    () =>
      this.sourcePatientOID() > 0 &&
      this.destinationPatientOID() > 0 &&
      this.sourcePatientOID() !== this.destinationPatientOID()
  );

  /** At least one side picked — the precondition for "Clear" to have anything to clear. */
  readonly hasAnySelection = computed(() => this.sourcePatientOID() > 0 || this.destinationPatientOID() > 0);

  /**
   * Gate on the single mutating action. Only checks inquiry mode (READ-ONLY) and valid pair selection.
   * State-based checks (merging, loading) are removed per requirement to prevent validation-based disable.
   * The gates still run fresh every time Merge is clicked (see {@link mergePatient}), not proactively on pick.
   */
  readonly canMerge = computed(() => !this.isInquiry && this.hasValidPair());

  constructor(modalService: BsModalService) {
    super(modalService);
  }

  override ngOnInit(): void {
    if (this.restoredState) {
      this.applyState(this.restoredState);

      // Re-emit so the shell's copy and this tab's signals cannot disagree after a restore.
      this.emitState();
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Patient selection
  // ---------------------------------------------------------------------------------------------

  /**
   * Opens the shared patient lookup for the source (retired) patient.
   * Only gated by inquiry mode (READ-ONLY) per requirement to remove validation-based disable.
   */
  openSourcePatientLookup(): void {
    if (this.isInquiry) {
      return;
    }

    this.openPatientLookup('Duplicate record', (details) => this.applySourcePatient(details));
  }

  /**
   * Opens the shared patient lookup for the destination (surviving) patient.
   *
   * AB#1767619: the duplicate record must be picked first. Without one, this raises the same
   * "select the duplicate first" refusal the Merge Encounter sibling's `openKeeperLookup()` raises,
   * instead of opening the lookup.
   */
  openDestinationPatientLookup(): void {
    if (this.isInquiry) {
      return;
    }

    if (!(this.sourcePatientOID() > 0)) {
      this.openMessage(MERGE_PATIENT_TITLE, SELECT_DUPLICATE_FIRST_MESSAGE, MessageIcon.error);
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
      // AB#1764032 (new mechanism): must be 'reportEncounterLookup', not 'openPatientLookup' — the shared
      // PatientlookupComponent (patientlookup.component.ts:979) checks this exact value to route a
      // selected-encounter pick into the safe `selectRecentPatient()` path; any other value falls to the
      // `else` branch and calls `openEncounterOrFocus()`, which navigates away from this tab entirely —
      // this is what made picking a patient here appear to "redirect to Merge Encounter."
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

    this.sourcePatientOID.set(patientOID);
    this.loadCard(patientOID, this.sourcePatient, details?.BirthDate ?? '');
    // AB#1764032 (reopened, 3rd time): this lookup is opened with `FormLevel: 'Patient'` (`:284`), under
    // which `okButtonDisabled()` only requires `selectedPatient` — the user is never required to pick a
    // specific encounter to confirm. Any `SelectedEncounter` the modal resolves anyway is therefore
    // incidental, not deliberate, and registering it leaked an unrelated encounter into every other PDM
    // tab's Recent list via the shared cache. Always register patient-only.
    this.registerRecentPatientAccess(patientOID);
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

    this.destinationPatientOID.set(patientOID);
    this.loadCard(patientOID, this.destinationPatient, details?.BirthDate ?? '');
    // AB#1764032: pass through `SelectedEncounter` if the lookup ever resolves one — this tab's own
    // lookup is patient-level today so it never does, but this keeps the call shape consistent with the
    // sibling tabs' identical fix instead of silently hardcoding 0 here too.
    this.registerRecentPatientAccess(patientOID, details?.SelectedEncounter?.OID ?? 0);
    this.emitState();
  }

  /**
   * "Clear" — confirms with the user (Yes/No), then resets both cards back to the tab's own empty state,
   * in one click.
   *
   * One button for the whole tab, not one per card: the pick order is not card-independent (destination
   * can only be picked after source), so clearing the source card alone would either have to cascade into
   * clearing destination too or leave an orphaned destination pick behind — simpler and less surprising
   * to reset the pair together, matching the sibling Merge Encounter tab's own single "Clear".
   *
   * AB#1767619: a no-op when neither patient is selected — there is nothing to clear, so the
   * "Do you want to clear the data?" confirm is not raised.
   */
  clearPatients(): void {
    if (this.isInquiry || !this.hasAnySelection()) {
      return;
    }
    this.openMessage(CLEAR_CONFIRM_TITLE, CLEAR_CONFIRM_MESSAGE, MessageIcon.warning, [
      { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ])
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'Yes') {
          this.performClearPatients();
        }
      });
  }

  /**
   * Resets both cards back to the tab's own empty state.
   *
   * Nothing to release: unlike Merge Encounter's session-keyed lock, this screen's own lock check
   * (`checkPatientLocks`) is never a take (see that method's own doc) — there is no held lock a clear
   * could leave dangling.
   */
  private performClearPatients(): void {
    this.applyState(emptyMergePatientState());
    this.emitState();
    this.cd?.detectChanges();
  }

  /**
   * AB#1763182 (reopened): a patient picked here never showed up in the patient-lookup modal's own
   * "Recent Patients" list on a later open — while picks made from patient-context modules did.
   * `ModuleComponent.beforeOnInit()` calls `patientService.getPatDemo(patientOID, encounterOID)`
   * (`GET /api/Patient/patientdemographics/{oid}/{oid}`) for every navigating module — this shell is
   * `FeatureLevel.System` and deliberately skips `beforeOnInit()` entirely (no patient context of its
   * own), so that call, which the server-side "recent" cache is keyed off, never fires for a patient
   * picked here. Fired as a side effect only, mirroring `move-encounter-tab.component.ts`'s identical
   * fix — the response is not needed and a failure must not block the pick itself.
   */
  private registerRecentPatientAccess(patientOID: number, encounterOID: number = 0): void {
    if (!(patientOID > 0)) {
      return;
    }
    this.patientService.getPatDemo(patientOID, encounterOID).subscribe({
      // No `err` in the log: the demographics response/URL can carry PHI (patient name, MRN, OID) —
      // same fix already shipped on this tab's and the sibling tabs' own MRN/ID fetches.
      error: () => console.error('Unable to register recent patient access'),
    });
  }

  /**
   * Loads one side's card. Takes no lock and runs no check — `PatMergeInfo` carries no lock members at
   * all, so viewing a patient's demographics never blocks anyone, and neither the record-lock check nor
   * the Patient Explorer check runs here: both happen once, at click time, inside {@link mergePatient} —
   * see the class doc comment for why picking runs no checks of its own.
   *
   * `dob` comes from the **patient-lookup pick**, not from this call's server payload — see
   * {@link toCard}. `mrn` starts blank and is filled in separately by {@link loadMrn}, mirroring the Move
   * Encounter sibling's AB#1763182 fix.
   */
  private loadCard(patientOID: number, target: WritableSignal<MergePatientCard | null>, dob: string): void {
    this.loadingCard.set(true);

    this.subSink.sink = this.patMerge.getPatient(patientOID).subscribe({
      next: (payload) => {
        this.loadingCard.set(false);
        target.set(this.toCard(payload, patientOID, dob));
        this.emitState();
        this.cd?.detectChanges();
        this.loadMrn(patientOID, target);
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
   * Fills in the real MRN/ID label + value, once the base card is showing.
   *
   * Both come from `patientdemographics`' `PrivacyProfileInfo` — always the whole-patient
   * `PatientID1Label`/`PatientID1` pair (see `resolveMrnIdDisplay`): neither side of a patient merge is ever a specific
   * encounter, so there is no Encounter-level pair to switch to here. `PatMergePatInfoGet` (`toCard`'s
   * payload) carries no MRN/ID field at all, so this tab needs this separate call. Takes no lock.
   *
   * Guarded on `target()?.patientOID === patientOID`: if the user picks a different patient into this same
   * side before this resolves, the card this fetch was for no longer exists, and applying its MRN/ID to
   * whatever replaced it would show the wrong patient's id.
   */
  private loadMrn(patientOID: number, target: WritableSignal<MergePatientCard | null>): void {
    this.subSink.sink = this.patientService.getPatDemo(patientOID, 0).subscribe({
      next: (payload) => {
        const current = target();
        if (current?.patientOID !== patientOID) {
          return;
        }

        const { label, value } = resolveMrnIdDisplay(payload?.PrivacyProfileInfo);
        target.set({ ...current, mrn: value, mrnLabel: label });
        this.emitState();
        this.cd?.detectChanges();
      },
      // No `err`, and no `patientOID`, in the log: the demographics error/URL can carry PHI (patient
      // name, MRN, OID) — same fix already shipped on the sibling tabs' own MRN/ID fetches.
      error: () => console.error('Unable to load the MRN/ID for the picked patient'),
    });
  }

  /**
   * Maps the server payload onto the card model, flattening `Facility` to its name and `Items` to plain
   * prompt/value pairs in server order.
   *
   * `patientOID` is passed in rather than read from the payload: it is the OID the merge is performed
   * with, so it must be the one the user selected, not one a malformed response might carry.
   *
   * `dob` is **not** read off `payload.Items`: `PatMergePatInfoGet` does not compose a DOB row into
   * `Items` (confirmed against the Merge Encounter sibling, which sources the same field from
   * `PatientLookupDetails` rather than `PatMergeInfo`), so a `Prompt`-text filter over `Items` finds
   * nothing to filter. The lookup payload the user just picked from is the only place it exists
   * client-side. `mrn`/`mrnLabel` start blank here — see {@link loadMrn} for where the real values come
   * from.
   */
  private toCard(payload: PatMergeInfo | null, patientOID: number, dob: string): MergePatientCard {
    return {
      patientOID,
      patientName: payload?.PatientName ?? '',
      facilityName: payload?.Facility?.Name ?? '',
      dob,
      mrn: '',
      mrnLabel: 'MRN / ID',
      items: (payload?.Items ?? []).map((item) => ({
        prompt: item?.Prompt ?? '',
        value: item?.Value ?? '',
      })),
      encounterOID: payload?.EncounterOID ?? 0,
    };
  }

  // ---------------------------------------------------------------------------------------------
  // Merge-click gates
  // ---------------------------------------------------------------------------------------------

  /**
   * Asks for confirmation and then merges. Entry point for the footer's "Merge patient" button,
   * which is always enabled in edit mode (not disabled by validation per requirement). The button
   * is only disabled by inquiry mode (READ-ONLY). Also called from the shell's Unsaved-Changes
   * "Save Changes" branch.
   *
   * When `canMerge()` is false this explains *which* precondition failed (showing appropriate error
   * messages) rather than performing the merge — validation happens at click time, not as a disable condition.
   *
   * Three gates run here, fresh on every click, **before** the merge API call and CF-008 confirm:
   * 0. {@link siblingTabsUsingPatients} — refuses outright (no way to proceed) if either the source or
   *    destination patient is currently in use by another tab in this same module (Move Encounter, Change
   *    Encounter Facility, Merge Encounter, or Record Delete). Matches Record Delete's sibling-tab check.
   *    More specific and more actionable than gate 1, so it runs first.
   * 1. {@link findOtherPillReferencingPatient} — refuses outright (no way to proceed) if any OTHER pill in
   *    THIS session — Registration, an Encounter, another Patient Data Management instance, etc. — already
   *    has either patient open. Client-side and synchronous, so it runs before either patient reaches the server.
   * 2. {@link checkExplorerOpen} — the Patient Explorer Yes/No (auto-close and proceed on Yes).
   *
   * The `MPT`/`MENC` record-lock check is **not** performed client-side — the server enforces locks at
   * commit time inside the merge endpoint and returns an error in `result.Message` when either patient
   * (or its current encounter) is locked. This lets the server's own message reach the user unchanged,
   * matching legacy behavior where the merge API returns the lock error directly.
   *
   * None of the three run eagerly on pick: what each reports can change between picking the pair and
   * clicking Merge, so checking then re-trusting a stale result on click would be worse than not checking
   * early at all — and a proactive per-pick lock TAKE previously raced its own two concurrent card loads.
   *
   * `closeOnSuccess` mirrors the Merge Encounter sibling's own `mergeEncounter(closeOnSuccess)`: `false`
   * (the footer Merge button, the shell's `saveForm()` — i.e. the Unsaved-Changes modal's "Save Changes",
   * per AB#1767619 — and the default) clears the form and leaves the pill open so the user can merge
   * another pair; `true` additionally emits {@link mergeSucceeded} so the shell closes the page. Threaded
   * through every gate below so whichever one the user's answer ultimately reaches `performMerge` through
   * still knows which case this is.
   */
  mergePatient(closeOnSuccess = false): void {
    // Prevent double-click: silently no-op if already merging or checking
    if (this.merging() || this.checkingMerge() || this.loadingCard()) {
      return;
    }

    if (!this.canMerge()) {
      this.explainWhyMergeIsBlocked();
      return;
    }

    const sourceName = this.sourcePatient()?.patientName || 'the duplicate record';
    const destinationName = this.destinationPatient()?.patientName || 'the record to keep';

    // GATE 0 - Check if either patient is being used in OTHER tabs of this same module BEFORE the merge API call
    // Matches Record Delete's sibling-tab check pattern (step 5 in its openWindowsRefusal).
    // Check Move Encounter, Change Encounter Facility, Merge Encounter, and Record Delete tabs.
    // If either the source or destination patient is in use by a sibling tab, refuse outright with an error
    // modal naming which tabs to clear (no way to proceed). This runs BEFORE checking other pills so the
    // "clear these tabs" message (more specific, more actionable) beats the generic "close other windows".
    if (this.siblingTabsUsingPatients) {
      const conflictingTabs = this.siblingTabsUsingPatients([this.sourcePatientOID(), this.destinationPatientOID()]);
      if (conflictingTabs.length > 0) {
        this.showSiblingTabsConflictMessage(conflictingTabs);
        return;
      }
    }

    // GATE 1 - Check if either patient is open in other tabs/pills (OTHER modules) BEFORE the merge API call
    // Matches Record Delete's openWindowsRefusal() pattern - this check runs client-side first
    // to protect against data corruption. If either patient is referenced by another open pill
    // (Registration, Encounter, another Patient Data Management instance, etc.), refuse outright with an
    // error modal that has only a Close button (no way to proceed).
    const openItems = this.openItemsService.cmItemList?.OpenItems;
    const referencedPatientName = findOtherPillReferencingPatient(openItems, this.sourcePatientOID())
      ? sourceName
      : findOtherPillReferencingPatient(openItems, this.destinationPatientOID())
      ? destinationName
      : null;

    if (referencedPatientName) {
      this.showReferencingWindowsMessage(referencedPatientName);
      return;
    }

    this.checkExplorerOpen(sourceName, destinationName, closeOnSuccess);
  }

  /**
   * Shows error popup when a patient is referenced by another open tab/pill or is locked.
   *
   * Matches Record Delete's pattern - error modal with only a Close button (no way to proceed).
   * This can be shown in two scenarios:
   * 1. Client-side check: Another pill in this session has the patient open
   * 2. Server-side error: The merge API returns a lock error
   * Names the specific patient that is open/locked elsewhere so the user knows which tab to close.
   *
   * Per legacy `PatEncMerge.vb`'s wording.
   */
  private showReferencingWindowsMessage(patientName: string): void {
    this.openMessage(
      MERGE_PATIENT_TITLE,
      REFERENCING_WINDOWS_MESSAGE.replace('{name}', patientName),
      MessageIcon.warning,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  /**
   * Shows error popup when either the source or destination patient is currently selected in another tab
   * of the Patient Data Management module (Move Encounter, Change Encounter Facility, Merge Encounter, or
   * Record Delete).
   *
   * Matches Record Delete's sibling-tab refusal pattern - error modal with only a Close button (no way to
   * proceed). This is shown BEFORE the merge API call to protect against data corruption. Names the specific
   * tabs so the user knows which ones to clear first.
   *
   * This check runs BEFORE checking other pills so the "clear these tabs" message (more specific, more
   * actionable) beats the generic "close other windows" message.
   */
  private showSiblingTabsConflictMessage(tabNames: string[]): void {
    this.openMessage(MERGE_PATIENT_TITLE, activeSiblingTabsMessage(tabNames), MessageIcon.warning, [
      { text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close },
    ]);
  }

  /**
   * Gate 3 — checks whether either patient has a Patient Explorer pill open in THIS session,
   * client-side, before any request. Matches legacy `PatEncMerge.vb`'s `NavigatorOpenForPatient` prompt
   * (~:1604-1633): a Yes/No offer to close that pill and proceed, not a bare refusal — see
   * {@link mergeAfterClosingExplorerPill} for what "Yes" does.
   *
   * Checks the source side before the destination: if both happen to have a pill open, the user sees one
   * Yes/No at a time, in a stable order, rather than being asked about a pill they cannot see yet.
   */
  private checkExplorerOpen(sourceName: string, destinationName: string, closeOnSuccess: boolean): void {
    this.checkingMerge.set(false);

    const openItems = this.openItemsService.cmItemList?.OpenItems;
    const sourceOID = this.sourcePatientOID();
    const destinationOID = this.destinationPatientOID();

    const offending = findOpenPatientExplorerPill(openItems, sourceOID)
      ? { patientOID: sourceOID, patientName: sourceName }
      : findOpenPatientExplorerPill(openItems, destinationOID)
      ? { patientOID: destinationOID, patientName: destinationName }
      : null;

    if (!offending) {
      this.confirmAndMerge(sourceName, destinationName, closeOnSuccess);
      return;
    }

    this.openMessage(
      MERGE_PATIENT_TITLE,
      EXPLORER_OPEN_MESSAGE.replace('{name}', offending.patientName),
      MessageIcon.warning,
      [
        { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]
    )
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'Yes') {
          this.closeExplorerPill(offending.patientOID);
          this.mergeAfterClosingExplorerPill(sourceName, destinationName, closeOnSuccess);
        }
      });
  }

  /** Hides the Patient Explorer pill for the given patient — the same soft-close the footer's own "×" uses. */
  private closeExplorerPill(patientOID: number): void {
    const index = this.openItemsService.getItemIndexByProp('componentKey', `${MidasFunctions.NAV}|${patientOID}`);
    if (index >= 0) {
      this.openItemsService.removeItem(index);
    }
  }

  /**
   * After the user agrees to close one Explorer pill, re-checks rather than assuming the pair is now
   * clear — the OTHER patient may have one open too, and each gets its own Yes/No in turn. Once neither
   * does, the user has already said "yes, proceed with the merge" for this pair, so this skips straight to
   * {@link performMerge} rather than asking the CF-008 "Merge these patients?" question a second time.
   */
  private mergeAfterClosingExplorerPill(sourceName: string, destinationName: string, closeOnSuccess: boolean): void {
    const openItems = this.openItemsService.cmItemList?.OpenItems;
    const stillOpen =
      findOpenPatientExplorerPill(openItems, this.sourcePatientOID()) ??
      findOpenPatientExplorerPill(openItems, this.destinationPatientOID());

    if (stillOpen) {
      this.checkExplorerOpen(sourceName, destinationName, closeOnSuccess);
      return;
    }

    this.performMerge(closeOnSuccess);
  }

  /** Gate 3 (CF-008) — the final confirm before the irreversible write, once both gates above pass. */
  private confirmAndMerge(sourceName: string, destinationName: string, closeOnSuccess: boolean): void {
    this.openMessage(CONFIRM_MERGE_HEADER, confirmMergeMessage(sourceName, destinationName), MessageIcon.warning, [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Merge patients', value: 'Merge', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ])
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'Merge') {
          this.performMerge(closeOnSuccess);
        }
      });
  }

  /**
   * Shows appropriate error messages when merge validation fails.
   * Checks in order: both empty, source only empty, destination only empty, same patient selected.
   */
  private explainWhyMergeIsBlocked(): void {
    const sourceSelected = this.sourcePatientOID() > 0;
    const destinationSelected = this.destinationPatientOID() > 0;

    // Check if BOTH patients are not selected
    if (!sourceSelected && !destinationSelected) {
      this.openMessage(MERGE_PATIENT_TITLE, NO_PATIENTS_SELECTED_MESSAGE, MessageIcon.error);
    } else if (!sourceSelected) {
      this.openMessage(MERGE_PATIENT_TITLE, NO_SOURCE_SELECTED_MESSAGE, MessageIcon.error);
    } else if (!destinationSelected) {
      this.openMessage(MERGE_PATIENT_TITLE, NO_DESTINATION_SELECTED_MESSAGE, MessageIcon.error);
    } else if (this.sourcePatientOID() === this.destinationPatientOID()) {
      this.openMessage(MERGE_PATIENT_TITLE, SAME_PATIENT_MESSAGE, MessageIcon.error);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // The mutating action
  // ---------------------------------------------------------------------------------------------

  /**
   * Issues the merge.
   *
   * Audit trail, as legacy `PatEncMerge.vb` writes it (AB#1766825):
   * 1. {@link logMergeEntry} posts the merge's own Access entry row (legacy `:1938-1948`) and returns its id.
   * 2. That id goes to the merge API as `AccessLogID`. The server, after its lock check and **before** the
   *    merge (legacy `:1341-1355`, "Must be done prior to calling Cache Merge code"), closes that row as
   *    Modify with the duplicate's `IncorrectPatientOID`/`IncorrectEncounterOID`. Doing it while the
   *    duplicate still exists is what fills the report's Merged From Pat / Merged From UID — a row written
   *    after the merge cannot resolve them.
   * The tab's own Access row (logged by the shell on tab click) is never touched.
   *
   * Every success action lives in this `next` handler rather than being chained after the subscribe, so
   * there is no outer subscriber that can mistake a refusal for a completion (CF-008, remedy (b)).
   */
  private performMerge(closeOnSuccess: boolean): void {
    this.merging.set(true);

    const sourcePatientOID = this.sourcePatientOID();
    const destinationPatientOID = this.destinationPatientOID();

    this.subSink.sink = this.logMergeEntry(destinationPatientOID)
      .pipe(
        switchMap((entryAccessLogID) =>
          this.patMerge
            .mergePatient(sourcePatientOID, destinationPatientOID, entryAccessLogID)
            .pipe(map((result) => ({ result, entryAccessLogID })))
        )
      )
      .subscribe({
        next: ({ result, entryAccessLogID }) => {
          this.merging.set(false);

          if (result?.Succeeded) {
            this.onMergeSucceeded(closeOnSuccess, entryAccessLogID);
          } else {
            this.openMessage(
              MERGE_PATIENT_LOCKED_TITLE,
              result?.Message || 'The patients could not be merged.',
              MessageIcon.error
            );
          }

          this.cd?.detectChanges();
        },
        error: (err) => {
          this.merging.set(false);
          console.error('Unable to merge the patients', err);
          this.toastService.ErrorToast(
            'Unable to merge patients',
            'The patients were not merged. No change has been made.'
          );
          this.cd?.detectChanges();
        },
      });
  }

  /**
   * Post-merge cleanup. The source patient no longer exists, so both selections are cleared — and, since
   * `hasValidPair()` (and therefore `canMerge()`) depends on both OIDs, clicking Merge will show validation
   * errors until the user re-picks a pair — rather than left pointing at a record that has been absorbed.
   *
   * The pill itself is deliberately NOT closed here: `mergeSucceeded` is emitted only when
   * `closeOnSuccess` is true. Neither the footer's "Merge patient" button nor the Unsaved-Changes modal's
   * "Save Changes" (AB#1767619) passes `true`, so the pill stays open on the default page and the user
   * can merge another pair right away.
   */
  private onMergeSucceeded(closeOnSuccess: boolean, entryAccessLogID: number): void {
    // The server already closed the entry row as Modify (see performMerge). Only when no entry row could be
    // created is a fallback Modify row posted here — without Merged From details, but still recording the
    // merge. Read the duplicate's encounter before the cards are cleared below.
    if (!(entryAccessLogID > 0)) {
      this.logModify(this.sourcePatientOID(), this.sourcePatient()?.encounterOID ?? 0, this.destinationPatientOID());
    }

    this.sourcePatientOID.set(0);
    this.sourcePatient.set(null);
    this.destinationPatientOID.set(0);
    this.destinationPatient.set(null);
    this.emitState();

    this.toastService.genericToast(MERGE_SUCCEEDED_HEADER, MERGE_SUCCEEDED_MESSAGE, 'success');

    if (closeOnSuccess) {
      this.mergeSucceeded.emit();
    }
  }

  // ---------------------------------------------------------------------------------------------
  // State plumbing
  // ---------------------------------------------------------------------------------------------

  /**
   * The tab's full restorable state. `lockHeld`/`lockMessage` are always the empty defaults — this tab
   * never takes a lock, and neither check result is ever worth persisting: both run fresh on every Merge
   * click, so a stale one read back from a pill restore would be actively misleading.
   */
  currentState(): MergePatientState {
    return {
      sourcePatientOID: this.sourcePatientOID(),
      sourcePatient: this.sourcePatient(),
      destinationPatientOID: this.destinationPatientOID(),
      destinationPatient: this.destinationPatient(),
      lockHeld: false,
      lockMessage: '',
    };
  }

  /**
   * Restores state from the pill. Every field is coerced rather than trusted: session storage is JSON, so
   * a number can come back as a string and an object as `null`. `state.lockHeld`/`state.lockMessage` are
   * intentionally never read back — see {@link MergePatientState}.
   */
  private applyState(state: MergePatientState): void {
    this.sourcePatientOID.set(Number(state?.sourcePatientOID) > 0 ? Number(state.sourcePatientOID) : 0);
    this.sourcePatient.set(state?.sourcePatient ?? null);
    this.destinationPatientOID.set(Number(state?.destinationPatientOID) > 0 ? Number(state.destinationPatientOID) : 0);
    this.destinationPatient.set(state?.destinationPatient ?? null);
  }

  private emitState(): void {
    this.stateChange.emit(this.currentState());
  }

  /**
   * Posts the merge's own Access entry row and emits its id — legacy `PatEncMerge.vb:1938-1948`
   * ("Set Entry access log only for Correct Patient, Return AccessLogID"), field for field. Legacy posts it
   * on the Record-to-keep pick; it is posted here, at merge time, so picking a patient writes no log.
   *
   * Emits 0 instead of failing when the user is not logged in or the POST errors: the merge must not be
   * blocked by an audit write, and a 0 id makes {@link onMergeSucceeded} fall back to {@link logModify}.
   */
  private logMergeEntry(destinationPatientOID: number): Observable<number> {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return of(0);
    }

    const accessLog = this.accessLogService.setAccessLogAction(AccessLogAction.Modify, 0, GetDefaultAccessLog());
    accessLog.FunctionCode = MidasFunctions.MG;
    accessLog.PatientOID = destinationPatientOID;
    accessLog.PatientEncMerge = 'P';
    accessLog.DataSaved = false;
    accessLog.EntryLog = true;
    accessLog.OID = 0;

    return this.accessLogService.addAuditLog(accessLog).pipe(
      map((id) => (Number(id) > 0 ? Number(id) : 0)),
      catchError(() => {
        console.error('Error adding merge entry access log');
        return of(0);
      })
    );
  }

  /**
   * Fallback Modify row, posted after a successful merge only when {@link logMergeEntry} produced no id
   * (AB#1767077). Normally the server writes the Modify entry against that id instead — see
   * {@link performMerge}. Posted after the merge, so the report cannot resolve Merged From Pat / UID.
   *
   * `PatientOID` carries the patient that survived (destination) and `IncorrectPatientOID` the patient
   * that was merged away (source) — the same pairing Move Encounter uses for encounter moves.
   *
   * Deliberately **not** routed through `subSink`: the entry has already been earned by a completed
   * merge, and a teardown that cancelled the POST would lose an audit record for a change that did
   * happen. `addAuditLog` is a one-shot call with nothing left to leak.
   */
  private logModify(sourcePatientOID: number, sourceEncounterOID: number, destinationPatientOID: number): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const accessLog = this.accessLogService.setAccessLogAction(AccessLogAction.Modify, 0, GetDefaultAccessLog());
    accessLog.FunctionCode = MidasFunctions.MG;
    accessLog.PatientOID = destinationPatientOID;
    accessLog.EncounterOID = 0;
    accessLog.EmployeeOID = 0;
    // The duplicate ("Merged From") side, as legacy sends it (`PatEncMerge.vb:1347-1348`): the server
    // resolves the report's Merged From Pat / Merged From UID from these.
    accessLog.IncorrectPatientOID = sourcePatientOID;
    accessLog.IncorrectEncounterOID = sourceEncounterOID;
    accessLog.NonPatientName = null;
    accessLog.PatientEncMerge = 'P';
    // Posted as its own entry row (EntryLog/DataSaved true, OID 0), not as an exit log: an exit log
    // (EntryLog false) only closes the row named by OID, so with OID 0 it wrote nothing (AB#1766825).
    // Same server contract as `ModuleComponent.accessLogAdd`'s `postAsNewEntry`.
    accessLog.EntryLog = true;
    accessLog.DataSaved = true;
    accessLog.OID = 0;

    if (accessLog.Action === null) {
      return;
    }

    this.accessLogService.addAuditLog(accessLog).subscribe({
      error: (err) => console.error('Error adding Modify access log after merge', err),
    });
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
