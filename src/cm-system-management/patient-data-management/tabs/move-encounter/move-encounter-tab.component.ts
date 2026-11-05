import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  EventEmitter,
  inject,
  Input,
  OnInit,
  Output,
  signal,
  ViewEncapsulation,
  WritableSignal,
} from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SortEvent } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { Subscription } from 'rxjs';
import { filter, retry, skip, take } from 'rxjs/operators';

import { AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { EncMove } from 'projects/cm-midas-api/model/encMove';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { EncMoveDataService } from 'src/cm-services/system-management/enc-move.service';

import { MoveEncounterRow, MoveEncounterState, resolveMrnIdDisplay } from '../../models/patient-data-management-tab';
import { MoveEncounterSourceSummary } from './move-encounter-sidebar/move-encounter-sidebar.component';
import {
  BLOCKED_FIELD_TOOLTIP,
  BLOCKED_FIELD_VALUE,
  CLEAR_CONFIRM_MESSAGE,
  CLEAR_CONFIRM_TITLE,
  LOCK_CONTENTION_PREFIX,
  MOVE_ENCOUNTER_TITLE,
  MOVE_ENCOUNTER_WARNING,
  MOVE_ENCOUNTER_WARNING_HEADER,
  MOVE_SUCCEEDED_HEADER,
  MOVE_SUCCEEDED_MESSAGE,
  NO_DESTINATION_SELECTED_MESSAGE,
  NO_ENCOUNTER_SELECTED_MESSAGE,
  SAME_PATIENT_MESSAGE,
} from './move-encounter.constants';
import { MoveEncounterTestIds } from './move-encounter.testids';

/** An empty tab state — also what a cleared/completed move resets to. */
export const emptyMoveEncounterState = (): MoveEncounterState => {
  return {
    sourcePatientOID: 0,
    sourcePatientLabel: '',
    sourcePatientDOB: '',
    sourcePatientMRN: '',
    sourcePatientMrnLabel: 'MRN / ID',
    encounters: [],
    selectedEncounterOID: 0,
    encounter: null,
    lockId: 0,
    lockMessage: '',
    destinationPatientOID: 0,
    destinationPatientLabel: '',
    destinationPatientDOB: '',
    destinationPatientMRN: '',
    destinationPatientMrnLabel: 'MRN / ID',
    panelOpen: false,
  };
};

/**
 * **Move Encounter** — the migrated `SystemManager/EncMove.vb` (function code `MVENC`), tab 2 of the
 * Patient / Encounter Data shell. Reassigns one encounter from its current patient to another.
 *
 * ## What is different from legacy, and why it matters here
 *
 * Legacy has **no picker at all**: `FormDataLoad()` binds to whatever `MidasObj.CurrentPatient`
 * happens to be open elsewhere in the MDI shell. Divergence D-1 replaces that with an explicit
 * source-patient → encounter → destination-patient flow, because a web tab has no ambient "currently
 * open patient" to inherit. Everything downstream of the selection — the server routines, the lock,
 * the warning text, the audit entry — is legacy's, unchanged.
 *
 * ## The lock (D-4, CF-024)
 *
 * There is **no separate lock-acquire call**. `EncMoveGetEncData` takes the record lock server-side
 * and returns `LockID`/`LockMessage`; legacy's `HandleLockInfo` merely *reads* those two values
 * (`EncMove.vb:725-726`). So the lock is taken the moment a row is selected — with the real encounter
 * OID, never 0 — and adding a `lockingService.lockCheck` call would double-lock. A non-empty
 * `LockMessage` means another session, another web app, **or the legacy WinForms client** holds it;
 * the whole panel converts to inquiry (every action disabled except Close) and the message is
 * surfaced inline. Contention is always *announced*, never a silent degradation.
 *
 * The lock is released on every exit path that is not a successful move: closing the panel, choosing a
 * different encounter, clearing the source patient, and page/pill teardown (the shell's
 * `cleanupPage` override, driven by the `stateChange` output below). A **successful** move must not
 * release it — `EncMoveSet` already did, and releasing a recycled id could free someone else's lock.
 *
 * ## Save gating (CF-008)
 *
 * `EncMoveSet` signals success with an **empty string**, so the WebAPI projects it onto
 * `MoveEncounterResult { Succeeded, Message }` and this component branches on `Succeeded` only —
 * never on whether `Message` is empty, which is the same sentinel a cancelled confirmation produces.
 *
 * ## No reactive form
 *
 * Every field is either read-only or resolved through the shared patient-lookup modal, so there is
 * nothing to type and nothing to validate: the save gate is the `canMove` computed, which reproduces
 * legacy `FormDataSave`'s presence checks and `ValidPatient`'s distinctness check. `MidasTabComponent`
 * is still the base (for `theForm`'s inert group, `openMessage`, and the shared `subSink`) so the tab
 * composes into the shell exactly like every other tab in the codebase.
 */
@Component({
  selector: 'cm-move-encounter-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './move-encounter-tab.component.html',
  styleUrls: ['./move-encounter-tab.component.scss'],
  imports: [CommonModule, TableModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class MoveEncounterTabComponent extends MidasTabComponent<MoveEncounterState> implements OnInit {
  readonly testIds = MoveEncounterTestIds;

  /** Confirmed-design rewrite of the two legacy warnings into one banner (D-6). See constants file. */
  readonly warningMessage = MOVE_ENCOUNTER_WARNING;
  readonly warningMessageHeader = MOVE_ENCOUNTER_WARNING_HEADER;
  readonly panelTitle = MOVE_ENCOUNTER_TITLE;

  /**
   * State restored from the pill, applied once in `ngOnInit`.
   *
   * A one-shot `@Input()` rather than a live binding: the shell is the *persister* of this state, not
   * its owner, and a live binding would let a `stateChange` emission echo back in and overwrite the
   * signal it came from.
   */
  @Input() restoredState: MoveEncounterState | null = null;

  /**
   * Emitted on every state transition. The shell stores the latest emission into
   * `theData.moveEncounter` so `getDataToStore` has it, and reads `lockId` off it in `cleanupPage` to
   * release the lock on teardown.
   */
  @Output() stateChange = new EventEmitter<MoveEncounterState>();

  /**
   * Emitted once, only on a successful `EncMoveSet`. The shell's `saveForm()` — reached from the
   * standard Unsaved-Changes modal's "Save Changes" button when a destination patient is picked and
   * the user tries to close the page — calls `moveEncounter()` directly but has no other way to know
   * whether that specific attempt succeeded (`stateChange` alone can't be told apart from a plain
   * `closePanel()`, which resets the same fields). The shell uses this to run the same
   * save-then-leave step (`afterSuccessfulSave`) every other module runs after its own save.
   */
  @Output() moveSucceeded = new EventEmitter<void>();

  private readonly router = inject(Router);
  private readonly encMove = inject(EncMoveDataService);
  private readonly patientService = inject(PatientService);
  private readonly accessLogService = inject(AccessLogService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly sidebarCommentService = inject(SidebarCommentsService);
  private readonly cd = inject(ChangeDetectorRef);

  /** The one live subscription on the shared patient-lookup result stream, if any. See `openPatientLookup`. */
  private lookupResultSubscription?: Subscription;

  /**
   * The one live subscription on the source card's MRN/ID demographics fetch, if any.
   *
   * Not left to `subSink` alone: picking patient A then quickly picking patient B (or encounter X then
   * Y) would otherwise leave both HTTP requests alive, and whichever response lands last wins.
   */
  private sourceDemographicsSubscription?: Subscription;
  /** Same as {@link sourceDemographicsSubscription}, for the destination card. */
  private destinationDemographicsSubscription?: Subscription;

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  readonly sourcePatientOID = signal(0);
  readonly sourcePatientLabel = signal('');
  readonly sourcePatientDOB = signal('');
  readonly sourcePatientMRN = signal('');
  /** The source card's MRN/ID field *label*. See {@link resolveMrnIdDisplay}. */
  readonly sourcePatientMrnLabel = signal('MRN / ID');
  readonly encounters = signal<MoveEncounterRow[]>([]);
  readonly selectedEncounterOID = signal(0);
  /** `EncMoveGetEncData`'s payload for the selected encounter — carries the record lock (`LockID`
   * `LockMessage`), not display. Display comes from the already-fetched table row (`sourceSummary`). */
  readonly encounter = signal<EncMove | null>(null);
  readonly lockId = signal(0);
  readonly lockMessage = signal('');
  /**
   * True only once `getEncounter`'s response has actually landed in THIS component lifetime — never set
   * by `applyState`'s restore, which hands back `lockId`/`selectedEncounterOID` from client-writable
   * session storage with no server round-trip to confirm the lock is still genuinely held. A restored
   * `lockId` is exactly the kind of value that can be stale (TTL expiry, another session/tab having
   * since taken the encounter, a tampered session-storage value), so `selectEncounter`'s same-row no-op
   * guard is gated on this, not on `lockId() > 0` alone — otherwise a re-click of the "same" row after a
   * pill restore would silently no-op instead of re-affirming the lock, and a genuine takeover by
   * another session/tab would never be detected or reported. Reset to `false` by
   * {@link releaseCurrentLock}.
   */
  private lockAcquiredLive = false;
  readonly destinationPatientOID = signal(0);
  readonly destinationPatientLabel = signal('');
  readonly destinationPatientDOB = signal('');
  readonly destinationPatientMRN = signal('');
  /** The destination card's MRN/ID field *label*. See {@link resolveMrnIdDisplay}. */
  readonly destinationPatientMrnLabel = signal('MRN / ID');
  readonly panelOpen = signal(false);
  /** True between the Move click and the response, so a double-click cannot move twice. */
  readonly moving = signal(false);
  /** True while a GET is in flight, so a double row-click cannot take two locks. */
  readonly loadingEncounter = signal(false);
  /** Current sort field name (e.g. 'StartDate', 'FacilityName'), or `null` when unsorted. */
  readonly sortField = signal<string | null>(null);
  /** Sort order: 1 for ascending, -1 for descending, null when unsorted. */
  readonly sortOrder = signal<number | null>(null);

  /**
   * Full inquiry mode for the panel: lock contention **or** the shell-level inquiry flag. Not a
   * partial disable of just the destination picker (D-4) — every action below the banner is gated on
   * this, explicitly, rather than trusting an inherited read-only flag to disable anything.
   */
  readonly isPanelInquiry = computed(() => !!this.lockMessage() || !!this.isInquiry);

  /** The inline lock banner's text, or `''`. */
  readonly lockBanner = computed(() => {
    const message = this.lockMessage();
    return message ? `${LOCK_CONTENTION_PREFIX} ${message}` : '';
  });

  /**
   * Legacy `btnSave.Enabled`, as a computed.
   *
   * Reproduces `FormDataSave`'s two presence checks plus `ValidPatient`'s distinctness check, and adds
   * the two the web needs: a real lock must be held (CF-024 — a zero lock id means the GET never
   * succeeded, so a move would be unlocked), and no move may already be in flight.
   */
  readonly canMove = computed(
    () =>
      !this.isPanelInquiry() &&
      !this.moving() &&
      this.selectedEncounterOID() > 0 &&
      this.lockId() > 0 &&
      this.destinationPatientOID() > 0 &&
      this.destinationPatientOID() !== this.sourcePatientOID()
  );

  /**
   * The panel's "Encounter to move" summary — three lines matching the confirmed design (date; type
   * and facility, joined; diagnosis) — read from the already-selected table row. The encounter type is
   * the one exception: the encounters table itself deliberately keeps the raw `EncType` code (`I`/`E`/
   * `O`, matching the legacy grid), while `EncMoveGetEncData`'s response (`encounter()`) — fetched for
   * the record lock on the same row click — carries the full `EncType` `DictTerm`, so its `Name` is
   * preferred here, falling back to the row's own code if that response hasn't arrived yet.
   */
  readonly sourceSummary = computed<MoveEncounterSourceSummary | null>(() => {
    const row = this.encounters().find((candidate) => candidate.OID === this.selectedEncounterOID());
    if (!row) {
      return null;
    }
    const encounterType = this.encounter()?.EncType?.Name || row.EncounterType;
    const diagnosisBlocked = this.isBlocked(row.Diagnosis);
    return {
      date: row.StartDate || '—',
      typeAndFacility: [encounterType, row.FacilityName].filter((part) => !!part).join(' · '),
      // Left empty, not '—': the confirmed design's summary block (PatientDataManagementPage.tsx's
      // panelEncounter render) only shows the diagnosis line at all when a real diagnosis exists —
      // there is no placeholder line for "no diagnosis on this encounter". A blocked diagnosis empties
      // the same way (the sentinel must never reach the screen) but still earns a line, which is what
      // the flag below is for — see `MoveEncounterSourceSummary`.
      diagnosis: diagnosisBlocked ? '' : row.Diagnosis ?? '',
      diagnosisBlocked,
    };
  });

  constructor(modalService: BsModalService) {
    super(modalService);
    // Mirrors `panelOpen` into the shared status subject the same bidirectional way
    // `crosstab-sidebar.component.ts` mirrors its own open/close into `setCrossTabSidebarStatus` —
    // `LayoutComponent` reacts to this to force the Favorites/Notifications flyout closed whenever
    // this panel opens.
    effect(() => this.sidebarCommentService.setMoveEncounterSidebarStatus(this.panelOpen()));
  }

  override ngOnInit(): void {
    if (this.restoredState) {
      this.applyState(this.restoredState);
      // Emit state after restoration so the parent component syncs its own signals (moveEncounterPanelOpen)
      // and sidebar visibility. Without this, restored state exists in the tab but doesn't propagate to
      // the parent, leaving the sidebar closed and bindings out of sync on pill restore.
      this.emitState();
    }

    // Mirrors `crosstab-sidebar.component.ts`'s own `crossTabCloseRequest$` subscription: when the
    // user opens Favorites/Notifications while this panel is open, `LayoutComponent` asks this panel
    // to close itself (rather than just hiding it), so the held lock is released too — then reopens
    // Favorites once `setMoveEncounterSidebarStatus(false)` confirms the close (see the `effect` above).
    this.subSink.sink = this.sidebarCommentService.moveEncounterCloseRequest$.subscribe(() => {
      this.closePanel();
    });
  }

  /**
   * Without this, navigating away while the panel is still open (e.g. clicking a mega-menu link
   * instead of Cancel) leaves `showMoveEncounterSidebar` stuck `true` in the shared, app-root-scoped
   * `SidebarCommentsService` — the `effect` in the constructor stops mirroring `panelOpen` once this
   * component is destroyed, so it never gets a final `false`. Every other module's `LayoutComponent`
   * then reads that stale `true` forever, and `onSidebarTogglerClicked` routes every future Favorites
   * click into `requestCloseMoveEncounterSidebar()` — a no-op once this component is gone — instead of
   * opening Favorites. Releasing the lock here also matches every other exit path's `cleanupPage`
   * obligation for a lock this tab may still be holding.
   *
   * IMPORTANT: Does NOT call closePanel() because that would emit cleared state to the parent, which
   * would overwrite the persisted state with empty values. On pill restore, we want to restore the
   * state exactly as it was, not as an empty/closed panel. Cleanup here is minimal: release the lock
   * and reset the sidebar service status.
   */
  override ngOnDestroy(): void {
    if (this.panelOpen()) {
      // Release the lock without changing signals or emitting state
      this.releaseCurrentLock();
    }
    this.sidebarCommentService.setMoveEncounterSidebarStatus(false);
    super.ngOnDestroy();
  }

  // ---------------------------------------------------------------------------
  // Source patient + encounter selection
  // ---------------------------------------------------------------------------

  /**
   * Opens the shared patient-lookup modal for the **source** patient at `'Encounter'` level.
   *
   * Encounter level, not patient level, for a concrete reason: the encounters table this screen
   * renders is fed from the lookup payload's own `Encounters` array, and encounter-level lookup is the
   * mode that is guaranteed to populate it (it is what the modal's own encounter grid binds to). The
   * modal's own `SelectedEncounter` is deliberately **not** read to auto-open the side panel — per the
   * confirmed design, the panel opens only from an explicit row click in this page's own table, never
   * as a side effect of picking a patient.
   */
  openSourcePatientLookup(): void {
    this.openPatientLookup('Encounter', 'Move Encounter Between Patients', (details) =>
      this.applySourcePatient(details)
    );
  }

  /**
   * "Open in Patient Explorer" — the same `/pt-explorer/NAV/<PatientOID>/<EncounterOID>` route
   * `patheader.component.ts handlePTLink()` navigates to. No specific encounter is implied by this
   * link (the source patient may have several), so `EncounterOID` is `0`.
   */
  openPatientExplorer(): void {
    const patientOID = this.sourcePatientOID();
    if (!(patientOID > 0)) {
      return;
    }
    this.router.navigate(['/pt-explorer/', 'NAV', patientOID, 0]);
  }

  /** Opens the shared patient-lookup modal for the **destination** patient (patient level only). */
  openDestinationPatientLookup(): void {
    if (this.isPanelInquiry()) {
      return;
    }
    this.openPatientLookup('Patient', 'Destination patient', (details) => this.applyDestinationPatient(details));
  }

  /**
   * The one place this component touches `PatientlookupComponent`.
   *
   * The `CMFunction` is synthetic and its shape is copied from the only established
   * caller-gets-the-result-back path in the codebase (`report-selection-criteria.component.ts`'s
   * `openGroupItemSelectionCriteriaLookup`): `FunctionCode: 'CMDL'` + `ClickAction:
   * 'reportEncounterLookup'`. That combination is what makes `okButtonFunction()` take the
   * `openPatientLookupDocumentUtility()` branch — close the modal and push the selection onto
   * `patientService.patientLookupDetails` — instead of the default branch, which **navigates away** to
   * the encounter/focus screen and would abandon this tab mid-move.
   *
   * `'CMDL'` rather than `'MVENC'` deliberately: the modal runs its own patient-level security check
   * against whatever code it is handed (`userHasSecurityForPatient`), and `MVENC` is a system-level
   * code with no patient-level security configuration for that check to succeed against. `MVENC`'s own
   * gate is the `[RequiredPermissions(MidasFunctions.MVENC)]` on every endpoint plus the tab's own
   * function-code access check in the shell — this lookup is a search affordance, not the
   * authorisation boundary.
   *
   * `skip(1)` steps over the `BehaviorSubject`'s current value (a previous lookup's result, or the
   * initial `null`), and `take(1)` after the emptiness filter unsubscribes as soon as a real selection
   * arrives — so a cancelled modal leaves no live subscription behind and a later, unrelated lookup
   * cannot deliver into this callback.
   *
   * That "cancelled modal leaves no live subscription" claim only holds if the *cancel* path itself
   * pushes a value the `filter` rejects. If it instead pushes nothing at all (closing the modal without
   * emitting), this subscription stays armed indefinitely. Opening the SOURCE lookup, cancelling it,
   * then opening the DESTINATION lookup leaves two live subscriptions on the same shared
   * `patientLookupDetails` `BehaviorSubject` — a `.next()` from the destination pick satisfies both
   * `filter`s at once, so `applySourcePatient` and `applyDestinationPatient` both run against the SAME
   * details, silently applying the destination pick as the source too. `lookupResultSubscription`
   * unsubscribes any previous still-armed lookup before arming a new one, so at most one is ever live.
   */
  private openPatientLookup(
    formLevel: 'Patient' | 'Encounter',
    lookupTitle: string,
    onSelected: (details: PatientLookupDetails) => void
  ): void {
    this.lookupResultSubscription?.unsubscribe();

    const cmFunction: CMFunction = {
      FunctionCode: 'CMDL' as MidasFunctions,
      // AB#1764032 (new mechanism): must be 'reportEncounterLookup', not 'openPatientLookup' — the shared
      // PatientlookupComponent (patientlookup.component.ts:979) checks this exact value to route a
      // selected-encounter pick into the safe `selectRecentPatient()` path; any other value falls to the
      // `else` branch and calls `openEncounterOrFocus()`, which navigates away from this tab entirely.
      ClickAction: 'reportEncounterLookup',
      DisplayName: formLevel === 'Encounter' ? 'Encounter' : 'Patient',
      LookupOptions: {
        LookupTitle: lookupTitle,
        FormLevel: formLevel,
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

  /**
   * Fetches `patientdemographics` for `patientOID`(/`encounterOID`) and writes the resolved MRN/ID
   * label + value onto the given signals (see `resolveMrnIdDisplay`) — the whole-patient
   * `PatientID1Label`/`PatientID1` pair when `encounterOID` is 0, the per-encounter
   * `EncLevelIDLabel`/`EncLevelID` pair once one is known, mirroring `patheader.component.html`'s own
   * Patient-vs-Encounter switch.
   *
   * The same call also doubles as AB#1763182 (reopened)'s fix: a patient picked here never showed up
   * in the patient-lookup modal's own "Recent Patients" list on a later open, while picks made from
   * patient-context modules did. `ModuleComponent.beforeOnInit()` calls this same
   * `patientService.getPatDemo(patientOID, encounterOID)` for every navigating module — this shell is
   * `FeatureLevel.System` and deliberately skips `beforeOnInit()` entirely (no patient context of its
   * own, see the class-level comment), so that call, which the server-side "recent" cache keys off of,
   * never fires for a patient picked here unless made explicitly, as it is here.
   *
   * Returns the subscription so callers can guard against the same race `selectEncounter`'s own lock
   * fetch guards against: picking patient/encounter A then quickly A-then-B would otherwise leave both
   * requests alive, and whichever response lands last wins.
   */
  private applyMrnIdDisplay(
    patientOID: number,
    encounterOID: number,
    labelSignal: WritableSignal<string>,
    valueSignal: WritableSignal<string>
  ): Subscription | undefined {
    if (!(patientOID > 0)) {
      return undefined;
    }
    return this.patientService.getPatDemo(patientOID, encounterOID).subscribe({
      next: (payload) => {
        const { label, value } = resolveMrnIdDisplay(payload?.PrivacyProfileInfo, encounterOID > 0);
        labelSignal.set(label);
        valueSignal.set(value);
        this.emitState();
        this.cd?.detectChanges();
      },
      // No `err` in the log: the demographics response/URL can carry PHI (patient name, MRN, OID) —
      // same fix already shipped on this tab's and the sibling tabs' own MRN/ID fetches.
      error: () => console.error('Unable to register recent patient access'),
    });
  }

  /**
   * Applies a source-patient selection: releases any lock the previous selection held, replaces the
   * encounters table, and pre-selects the encounter the user picked in the modal.
   */
  private applySourcePatient(details: PatientLookupDetails): void {
    this.releaseCurrentLock();

    const patientOID = details?.OID ?? 0;
    this.sourcePatientOID.set(patientOID);
    this.sourcePatientLabel.set(details?.Name ?? '');
    this.sourcePatientDOB.set(details?.BirthDate ?? '');
    // Label and value both come from `patientdemographics`' `PrivacyProfileInfo`, fetched below — left blank until
    // that resolves.
    this.sourcePatientMRN.set('');
    this.sourcePatientMrnLabel.set('MRN / ID');
    this.encounters.set(
      (details?.Encounters ?? []).map((encounter) => ({
        OID: encounter?.OID ?? 0,
        StartDate: encounter?.StartDate ?? '',
        EndDate: encounter?.EndDate ?? '',
        EncounterType: encounter?.EncounterType ?? '',
        FacilityName: encounter?.FacilityName ?? '',
        Diagnosis: encounter?.Diagnosis ?? '',
        AdmittingPhys: encounter?.AdmittingPhys ?? '',
        AttendingPhys: encounter?.AttendingPhys ?? '',
      }))
    );
    this.selectedEncounterOID.set(0);
    this.encounter.set(null);
    this.destinationPatientOID.set(0);
    this.destinationPatientLabel.set('');
    this.destinationPatientDOB.set('');
    this.destinationPatientMRN.set('');
    this.destinationPatientMrnLabel.set('MRN / ID');
    // The panel opens ONLY from an explicit row click (`selectEncounter`, wired to the row's own
    // `(click)`) — never as a side effect of picking a patient, even when the lookup modal returns a
    // `SelectedEncounter`. That field is intentionally not read here.
    this.panelOpen.set(false);
    this.emitState();
    this.cd?.detectChanges();

    // AB#1764032: the modal already resolves `SelectedEncounter` whenever the row the user picked (a
    // Recent entry or a search result) carried a specific encounter (`patientlookup.component.ts:1498-
    // 1501`/`:595`) — read it here rather than hardcoding 0, so re-picking an already-combo'd Recent
    // entry re-affirms its own patient+encounter recency instead of flattening it back to patient-only,
    // and so the card already shows the encounter-level pair when the pick arrived pre-combo'd.
    const selectedEncounterOID = details?.SelectedEncounter?.OID ?? 0;
    this.sourceDemographicsSubscription?.unsubscribe();
    this.sourceDemographicsSubscription = this.applyMrnIdDisplay(
      patientOID,
      selectedEncounterOID,
      this.sourcePatientMrnLabel,
      this.sourcePatientMRN
    );
    if (this.sourceDemographicsSubscription) {
      this.subSink.sink = this.sourceDemographicsSubscription;
    }
  }

  /** The "Clear" button — confirms with the user before resetting the tab (nothing here is undoable). */
  clearSourcePatient(): void {
    this.openMessage(CLEAR_CONFIRM_TITLE, CLEAR_CONFIRM_MESSAGE, MessageIcon.warning, [
      { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ])
      .pipe(take(1))
      .subscribe(() => {
        if (this.messageRef?.content?.formsaved && this.messageRef?.content?.value === 'Yes') {
          this.performClearSourcePatient();
        }
      });
  }

  /** Clears the source patient and everything derived from it, releasing the lock first. */
  private performClearSourcePatient(): void {
    this.releaseCurrentLock();
    this.applyState(emptyMoveEncounterState());
    this.emitState();
  }

  /**
   * Row action ("Move Encounter" on a row): takes the lock via `EncMoveGetEncData` and opens the panel.
   *
   * A previously held lock is released first — selecting a different encounter must not leave the
   * earlier one locked for everyone else. `loadingEncounter` blocks a second concurrent GET, so a
   * double click cannot produce two locks of which only one is ever released.
   *
   * `retry({ count: 1, delay: 300 })`: `EncMoveGetEncData` takes the record lock as a side effect of
   * being *called* — server-side, not of the response arriving. If the response is lost in transit
   * (dropped connection, timeout) after the server already ran it, this session now holds a lock whose
   * id never reached the client — nothing in `lockId`/`theData` points at it, so no exit path can ever
   * release it. There is no way to recover that specific id from here (it was never received), but a
   * same-session re-request of the same encounter re-affirms its own lock and returns a fresh, ordinary
   * response — so one bounded automatic retry turns most transient failures into a normal success that
   * *does* get captured, instead of surfacing an error while quietly leaving the orphaned lock behind.
   */
  selectEncounter(encounterOID: number): void {
    if (this.isInquiry || this.loadingEncounter()) {
      return;
    }
    if (!(encounterOID > 0)) {
      // CF-024: a zero/absent OID must never reach the server call that locks.
      this.openMessage(MOVE_ENCOUNTER_TITLE, NO_ENCOUNTER_SELECTED_MESSAGE, MessageIcon.error);
      return;
    }
    // Re-clicking the row already locked is a no-op — it must not drop and immediately re-request the
    // same lock. Without this, every click (same row or not) unconditionally released, then re-acquired,
    // which is both wasteful and a real contention window: another session could take the lock in the
    // gap between this session's own release and its re-acquire. Gated on `lockAcquiredLive`, not on
    // `lockId() > 0` alone — see that field's own doc.
    if (encounterOID === this.selectedEncounterOID() && this.lockAcquiredLive && this.lockId() > 0) {
      return;
    }

    this.releaseCurrentLock();
    this.loadingEncounter.set(true);
    this.destinationPatientOID.set(0);
    this.destinationPatientLabel.set('');

    this.subSink.sink = this.encMove
      .getEncounter(encounterOID)
      .pipe(retry({ count: 1, delay: 300 }))
      .subscribe({
        next: (payload) => {
          this.loadingEncounter.set(false);
          this.selectedEncounterOID.set(encounterOID);
          // This is the one place in this tab a real, non-zero encounter OID is actually known, so the
          // source card's MRN/ID switches over to the encounter-level `EncLevelIDLabel`/`EncLevelID`
          // pair here — matching `patheader.component.html`'s own Patient-vs-Encounter switch. The same
          // call also registers the patient+encounter combo with the server-side "recent patients"
          // cache (AB#1764032 reopened), mirroring `ModuleComponent.beforeOnInit()`'s own
          // `getPatDemo(patientOID, encounterOID)` call for every ordinary patient-context module.
          this.sourceDemographicsSubscription?.unsubscribe();
          this.sourceDemographicsSubscription = this.applyMrnIdDisplay(
            this.sourcePatientOID(),
            encounterOID,
            this.sourcePatientMrnLabel,
            this.sourcePatientMRN
          );
          if (this.sourceDemographicsSubscription) {
            this.subSink.sink = this.sourceDemographicsSubscription;
          }
          // Carries the lock only (`LockID`/`LockMessage`) — the panel's summary reads the row already
          // in `encounters()`, not this payload, so no display backfill happens here. `SSNFrom` is
          // blanked before it ever reaches a signal: `theData` (and this whole state) round-trips
          // through unencrypted session storage on every pill save, and the SSN is never displayed or
          // sent back on save (`moveEncounter()`'s command carries only OIDs and the lock id) — nothing
          // downstream needs the real value.
          this.encounter.set(payload ? { ...payload, SSNFrom: '' } : null);
          const lockId = payload?.LockID ?? 0;
          this.lockId.set(lockId);
          // Genuinely held, not merely "server responded" — a denied lock (LockID 0, contention message)
          // must leave this false so the same-row no-op guard never masks a stuck read-only encounter.
          this.lockAcquiredLive = lockId > 0;
          const lockMessage = payload?.LockMessage ?? '';
          this.lockMessage.set(lockMessage);
          this.panelOpen.set(true);
          this.emitState();
          this.cd?.detectChanges();
          if (lockMessage) {
            this.showLockContentionModal(lockMessage);
          }
        },
        error: (err) => {
          this.loadingEncounter.set(false);
          console.error('Unable to load the encounter to move', err);
          this.toastService.ErrorToast(
            'Unable to open encounter',
            'The encounter could not be read. Try again, or use the desktop application.'
          );
          this.cd?.detectChanges();
        },
      });
  }

  /**
   * The "record is locked" modal, shown once per row selection — never a silent read-only (D-4). Copies
   * System Security's single-`Continue`-button precedent (`system-security.component.ts:770-779`),
   * not `Navigation.showRecordIsLockedMessage`'s two-button **Cancel** / **Open as Read-Only** form:
   * `MVENC` has no inquiry code to relaunch under, so there is nothing for a second button to do. The
   * inline `sympl-message-bar` (`lockBanner()`) stays up for as long as the panel is open — the modal
   * is the one-time announcement, the banner is the standing one.
   */
  private showLockContentionModal(lockMessage: string): void {
    this.openMessage(
      `${MOVE_ENCOUNTER_TITLE} is locked`,
      `${lockMessage} Every action in this panel is disabled except Cancel.`,
      MessageIcon.warning,
      [{ text: 'Continue', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  // ---------------------------------------------------------------------------
  // Destination patient
  // ---------------------------------------------------------------------------

  /**
   * Applies a destination-patient selection.
   *
   * The same-patient check runs **here as well as** at save time and server-side: catching it at
   * selection means the user is told immediately rather than after committing to an irreversible
   * action, and the server-side copy means an API caller cannot bypass the client gate at all
   * (legacy's `ValidPatient` was client-only).
   *
   * `EncMoveGetPatData`'s response is merged **four fields only** (`MRNTo` / `PatientNameTo` /
   * `SSNTo` / `UniversalIDTo`) onto `encounter()`, for the save payload's legacy round-trip contract —
   * a wholesale overwrite would zero `LockID` and the From-side members, which would silently make the
   * move impossible. This is unrelated to the "Moving to" card's own MRN/ID display below, which comes
   * from `patientdemographics` instead (see `applyMrnIdDisplay`).
   *
   * `SSNTo` is blanked rather than merged in: this state round-trips through unencrypted session
   * storage on every pill save, and the SSN is never displayed or sent back on save — there is no
   * reason to carry the real value at all.
   */
  private applyDestinationPatient(details: PatientLookupDetails): void {
    const patientOID = details?.OID ?? 0;
    if (!(patientOID > 0)) {
      this.openMessage(MOVE_ENCOUNTER_TITLE, NO_DESTINATION_SELECTED_MESSAGE, MessageIcon.error);
      return;
    }
    if (patientOID === this.sourcePatientOID()) {
      this.openMessage(MOVE_ENCOUNTER_TITLE, SAME_PATIENT_MESSAGE, MessageIcon.error);
      return;
    }

    // The lookup detail already carries Name/DOB, so the "Moving to" card's name/DOB render
    // immediately — no need to wait on a round trip for what the user just picked. The MRN/ID label +
    // value stay blank until the demographics call below resolves.
    this.destinationPatientOID.set(patientOID);
    this.destinationPatientLabel.set(details?.Name ?? '');
    this.destinationPatientDOB.set(details?.BirthDate ?? '');
    this.destinationPatientMRN.set('');
    this.destinationPatientMrnLabel.set('MRN / ID');
    this.emitState();

    // The destination is always picked at patient level (`openDestinationPatientLookup` uses
    // `'Patient'` form level) — no specific encounter is ever in context for this card, so this is
    // always the whole-patient `PatientID1Label`/`PatientID1` pair.
    this.destinationDemographicsSubscription?.unsubscribe();
    this.destinationDemographicsSubscription = this.applyMrnIdDisplay(
      patientOID,
      0,
      this.destinationPatientMrnLabel,
      this.destinationPatientMRN
    );
    if (this.destinationDemographicsSubscription) {
      this.subSink.sink = this.destinationDemographicsSubscription;
    }

    // `EncMoveGetPatData`'s four To-side fields merge onto `encounter()` for the save payload's legacy
    // round-trip contract only (never the whole payload — that would zero `LockID`).
    this.subSink.sink = this.encMove.getDestinationPatient(patientOID).subscribe({
      next: (payload) => {
        this.encounter.update((current) =>
          current
            ? {
                ...current,
                MRNTo: payload?.MRNTo ?? '',
                PatientNameTo: payload?.PatientNameTo ?? '',
                SSNTo: '',
                UniversalIDTo: payload?.UniversalIDTo ?? '',
              }
            : current
        );
        this.emitState();
        this.cd?.detectChanges();
      },
      error: (err) => {
        console.error('Unable to load the destination patient', err);
        this.toastService.ErrorToast(
          'Unable to read destination patient',
          'The destination patient could not be read. Select the patient again.'
        );
        this.cd?.detectChanges();
      },
    });
  }

  /** Clears the destination card (its ✕), re-showing the picker trigger. */
  clearDestinationPatient(): void {
    if (this.isPanelInquiry()) {
      return;
    }
    this.destinationDemographicsSubscription?.unsubscribe();
    this.destinationPatientOID.set(0);
    this.destinationPatientLabel.set('');
    this.destinationPatientDOB.set('');
    this.destinationPatientMRN.set('');
    this.destinationPatientMrnLabel.set('MRN / ID');
    this.encounter.update((current) =>
      current ? { ...current, MRNTo: '', PatientNameTo: '', SSNTo: '', UniversalIDTo: '' } : current
    );
    this.emitState();
  }

  // ---------------------------------------------------------------------------
  // The move
  // ---------------------------------------------------------------------------

  /**
   * Performs the move — legacy `FormDataSave` (`EncMove.vb:786-825`).
   *
   * The presence and distinctness checks are re-asserted here rather than relying only on `canMove`
   * disabling the button, so the guarantee holds even if the button is reached some other way; each
   * failure raises legacy's own message text.
   */
  moveEncounter(): void {
    if (!this.canMove()) {
      if (!(this.selectedEncounterOID() > 0)) {
        this.openMessage(MOVE_ENCOUNTER_TITLE, NO_ENCOUNTER_SELECTED_MESSAGE, MessageIcon.error);
      } else if (!(this.destinationPatientOID() > 0)) {
        this.openMessage(MOVE_ENCOUNTER_TITLE, NO_DESTINATION_SELECTED_MESSAGE, MessageIcon.error);
      } else if (this.destinationPatientOID() === this.sourcePatientOID()) {
        this.openMessage(MOVE_ENCOUNTER_TITLE, SAME_PATIENT_MESSAGE, MessageIcon.error);
      }
      return;
    }

    this.moving.set(true);
    const sourcePatientOID = this.sourcePatientOID();
    const encounterOID = this.selectedEncounterOID();
    const destinationPatientOID = this.destinationPatientOID();

    this.subSink.sink = this.encMove
      .moveEncounter({
        EncounterOID: encounterOID,
        DestinationPatientOID: destinationPatientOID,
        SourcePatientOID: sourcePatientOID,
        LockID: this.lockId(),
        // SessionId is set server-side from the auth token; sending it here would be ignored.
      })
      .subscribe({
        next: (result) => {
          this.moving.set(false);
          // CF-008: branch on `Succeeded`, never on whether `Message` is empty — an empty string is
          // exactly what the server routine returns on success.
          if (result?.Succeeded) {
            this.onMoveSucceeded(encounterOID, sourcePatientOID, destinationPatientOID);
          } else {
            this.openMessage(
              MOVE_ENCOUNTER_TITLE,
              result?.Message || 'The encounter could not be moved.',
              MessageIcon.error
            );
          }
          this.cd?.detectChanges();
        },
        error: (err) => {
          this.moving.set(false);
          console.error('Unable to move the encounter', err);
          this.toastService.ErrorToast(
            'Unable to move encounter',
            'The encounter was not moved. No change has been made.'
          );
          this.cd?.detectChanges();
        },
      });
  }

  /**
   * Post-success cleanup.
   *
   * The lock is **not** released: `EncMoveSet` released it as part of the move, and releasing a
   * recycled id afterwards could free another session's lock. `lockId` is zeroed locally so no later
   * teardown path tries either.
   *
   * Updated behavior (per user requirements):
   * 1. Keep the pill open (don't emit moveSucceeded, which triggers page close)
   * 2. Filter out the moved encounter from the table (it now belongs to destination patient)
   * 3. Close the Move Encounter sidebar
   * 4. Clear the selected row
   * 5. Clear the destination patient
   * 6. Keep the source patient loaded (so user can continue moving other encounters)
   */
  private onMoveSucceeded(encounterOID: number, sourcePatientOID: number, destinationPatientOID: number): void {
    this.logModify(encounterOID, sourcePatientOID, destinationPatientOID);

    // Remove the moved encounter from the table
    const updatedEncounters = this.encounters().filter((enc) => enc.OID !== encounterOID);
    this.encounters.set(updatedEncounters);

    // Close the sidebar and clear the selection
    this.panelOpen.set(false);
    this.selectedEncounterOID.set(0);
    this.encounter.set(null);
    this.lockId.set(0);
    this.lockMessage.set('');

    // Clear destination patient
    this.destinationDemographicsSubscription?.unsubscribe();
    this.destinationPatientOID.set(0);
    this.destinationPatientLabel.set('');
    this.destinationPatientDOB.set('');
    this.destinationPatientMRN.set('');
    this.destinationPatientMrnLabel.set('MRN / ID');

    // Emit updated state (source patient and filtered encounters remain)
    this.emitState();

    this.toastService.genericToast(MOVE_SUCCEEDED_HEADER, MOVE_SUCCEEDED_MESSAGE, 'success');
    // DO NOT emit moveSucceeded — that triggers pill close via afterSuccessfulSave
  }

  /**
   * The audit entry legacy posts on a successful move (`EncMove.vb:800-818`).
   *
   * `IncorrectPatientOID` carries the patient the encounter came *from* and `PatientOID` the one it
   * went *to* — that pairing is what makes the audit row reconstructable, so both are set explicitly
   * rather than left to the default.
   *
   * Deliberately **not** routed through `subSink`: the entry has already been earned by a completed
   * move, and a teardown that cancelled the POST would lose an audit record for a change that did
   * happen. `addAuditLog` is a one-shot call with nothing left to leak.
   */
  private logModify(encounterOID: number, sourcePatientOID: number, destinationPatientOID: number): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const accessLog = this.accessLogService.setAccessLogAction(AccessLogAction.Modify, 0, GetDefaultAccessLog());
    accessLog.FunctionCode = MidasFunctions.MVENC;
    accessLog.EncounterOID = encounterOID;
    accessLog.PatientOID = destinationPatientOID;
    accessLog.IncorrectPatientOID = sourcePatientOID;
    accessLog.EntryLog = true;
    accessLog.OID = 0;

    if (accessLog.Action === null) {
      return;
    }

    this.accessLogService.addAuditLog(accessLog).subscribe({
      error: (err) => console.error('Error adding audit log', err),
    });
  }

  // ---------------------------------------------------------------------------
  // Panel lifecycle
  // ---------------------------------------------------------------------------

  /**
   * Closes the panel and releases the lock.
   *
   * Closing the panel abandons the move, so holding the encounter afterwards would block every other
   * session (including the legacy client) on a record nobody is working on.
   */
  closePanel(): void {
    this.panelOpen.set(false);
    this.releaseCurrentLock();
    this.selectedEncounterOID.set(0);
    this.encounter.set(null);
    this.destinationPatientOID.set(0);
    this.destinationPatientLabel.set('');
    this.lockMessage.set('');
    this.emitState();
  }

  /**
   * Fire-and-forget release of the lock this tab holds, if any.
   *
   * Not routed through `subSink` for the same reason the audit POST is not: this also runs while the
   * page is being torn down, and cancelling it would leave the encounter locked for everyone. A zero
   * or already-released id is a server-side no-op, so calling it more than once is safe.
   */
  private releaseCurrentLock(): void {
    const held = this.lockId();
    this.lockId.set(0);
    this.lockAcquiredLive = false;
    if (held > 0) {
      this.encMove.releaseLock(held).subscribe({
        error: (err) => console.error(`Unable to release encounter lock ${held}`, err),
      });
    }
  }

  // ---------------------------------------------------------------------------
  // State plumbing
  // ---------------------------------------------------------------------------

  /** The current state, as the shell persists it. */
  currentState(): MoveEncounterState {
    return {
      sourcePatientOID: this.sourcePatientOID(),
      sourcePatientLabel: this.sourcePatientLabel(),
      sourcePatientDOB: this.sourcePatientDOB(),
      sourcePatientMRN: this.sourcePatientMRN(),
      sourcePatientMrnLabel: this.sourcePatientMrnLabel(),
      encounters: this.encounters(),
      selectedEncounterOID: this.selectedEncounterOID(),
      encounter: this.encounter(),
      lockId: this.lockId(),
      lockMessage: this.lockMessage(),
      destinationPatientOID: this.destinationPatientOID(),
      destinationPatientLabel: this.destinationPatientLabel(),
      destinationPatientDOB: this.destinationPatientDOB(),
      destinationPatientMRN: this.destinationPatientMRN(),
      destinationPatientMrnLabel: this.destinationPatientMrnLabel(),
      panelOpen: this.panelOpen(),
    };
  }

  /**
   * Applies a state snapshot onto the signals.
   *
   * Every field is defensively coerced because the restore path's source is session storage, which is
   * client-writable: a tampered `lockId` must not become a lock id this tab will send on a save, and a
   * tampered `encounters` must not become a non-array the table iterates.
   */
  private applyState(state: MoveEncounterState): void {
    this.sourcePatientOID.set(Number(state?.sourcePatientOID) > 0 ? Number(state.sourcePatientOID) : 0);
    this.sourcePatientLabel.set(`${state?.sourcePatientLabel ?? ''}`);
    this.sourcePatientDOB.set(`${state?.sourcePatientDOB ?? ''}`);
    this.sourcePatientMRN.set(`${state?.sourcePatientMRN ?? ''}`);
    this.sourcePatientMrnLabel.set(`${state?.sourcePatientMrnLabel || 'MRN / ID'}`);
    this.encounters.set(Array.isArray(state?.encounters) ? state.encounters : []);
    this.selectedEncounterOID.set(Number(state?.selectedEncounterOID) > 0 ? Number(state.selectedEncounterOID) : 0);
    this.encounter.set(state?.encounter ?? null);
    this.lockId.set(Number(state?.lockId) > 0 ? Number(state.lockId) : 0);
    this.lockMessage.set(`${state?.lockMessage ?? ''}`);
    this.destinationPatientOID.set(Number(state?.destinationPatientOID) > 0 ? Number(state.destinationPatientOID) : 0);
    this.destinationPatientLabel.set(`${state?.destinationPatientLabel ?? ''}`);
    this.destinationPatientDOB.set(`${state?.destinationPatientDOB ?? ''}`);
    this.destinationPatientMrnLabel.set(`${state?.destinationPatientMrnLabel || 'MRN / ID'}`);
    this.destinationPatientMRN.set(`${state?.destinationPatientMRN ?? ''}`);
    this.panelOpen.set(!!state?.panelOpen);
  }

  private emitState(): void {
    this.stateChange.emit(this.currentState());
  }

  // ---------------------------------------------------------------------------
  // Display helpers
  // ---------------------------------------------------------------------------

  /** Row identity for `p-table`'s `dataKey`/`trackBy`. */
  trackRow = (_index: number, row: MoveEncounterRow): number => row.OID;

  /**
   * True when the lookup payload hid this field behind the user's privacy profile.
   *
   * The encounters table is fed straight from the patient-lookup payload (`applySourcePatient`), so it
   * inherits that payload's `'<Blocked>'` sentinel — which must never be rendered as literal text, the
   * way plain interpolation would.
   *
   * Every field on `PatLUResultsEncounter` is optional, and `applyState`'s rows come from
   * client-writable session storage, so all three of these helpers take a nullable value rather than
   * trusting `MoveEncounterRow`'s non-null declarations at runtime.
   */
  isBlocked(value: string | null | undefined): boolean {
    return value === BLOCKED_FIELD_VALUE;
  }

  /**
   * A grid cell's text: blank for a blocked field (the `.private` class then supplies the lock glyph),
   * an em dash for a genuinely empty one.
   *
   * `fieldMarkupText` is the shared equivalent, but its empty-value placeholder is `'--'`; this grid's
   * placeholder is `'—'` throughout, so the blanking is done here rather than diverging on the dash.
   */
  cellText(value: string | null | undefined): string {
    return this.isBlocked(value) ? '' : value || '—';
  }

  /**
   * A grid cell's tooltip: `'Private'` on a blocked field, matching the patient-lookup modal's grids.
   *
   * Falls back to `''` — not the raw value — for anything empty, so a null/undefined field cannot reach
   * `[tooltip]` and hover as the literal text "null". An empty string is also what suppresses the popup
   * over `cellText`'s em-dash placeholder.
   */
  cellTooltip(value: string | null | undefined): string {
    return this.isBlocked(value) ? BLOCKED_FIELD_TOOLTIP : value || '';
  }

  /**
   * A date cell's text: the full date and time.
   *
   * The lookup payload's `StartDate`/`EndDate` are server-formatted display strings that can carry a
   * time component after the date (`'6/16/2010 14:30'`). Shows the full value as-is since the columns
   * are now titled "Start date/time" / "End date/time". The string is already in the user's display
   * format from the server, so no parsing/reformatting is needed.
   */
  dateText(value: string | null | undefined): string {
    return this.cellText(value);
  }

  /**
   * A date cell's tooltip. Matches what `dateText` renders — the full date and time — while keeping
   * the `'Private'` tooltip a blocked date still needs.
   */
  dateTooltip(value: string | null | undefined): string {
    return this.isBlocked(value) ? BLOCKED_FIELD_TOOLTIP : value || '';
  }

  /** The date portion of a display string, dropping any time the payload appended. */
  private datePart(value: string | null | undefined): string {
    return (value ?? '').split(/[ T]/)[0];
  }

  /**
   * `p-table`'s `[customSort]="true"` handler (`(sortFunction)`).
   *
   * `StartDate`/`EndDate` are pre-formatted display strings (e.g. `"11/6/2023 3:35 PM"`, `"9/15/2026"`)
   * — the lookup payload never sends a raw/ISO date, only what the info card and this grid both render
   * verbatim. PrimeNG's own default sort (`value.sort()` in `sortSingle()`) falls back to
   * `String.localeCompare` for two strings, which orders those chronologically ONLY by coincidence
   * (lexicographic order agrees with calendar order only within the same month-and-day-width — it
   * reliably breaks across different months, e.g. `"10/30/2023"` sorts before `"9/15/2026"` because
   * `'1' < '9'`). Every other column is a plain string and keeps that same `localeCompare` behavior;
   * only the two date fields are parsed to real timestamps first.
   */
  sortEncounters = (event: SortEvent): void => {
    const field = event.field;
    const order = event.order ?? 1;
    const isDateField = field === 'StartDate' || field === 'EndDate';
    // `''` (e.g. an open encounter's `EndDate`) is the actual "no value" for these string-typed rows,
    // not `null`/`undefined` — `== null` alone let it fall through to `new Date('').getTime()`, which
    // is `NaN`, and any comparator that can return `NaN` breaks `Array.sort`'s ordering (the whole
    // reason EndDate sorting looked broken: rows with no end date scrambled the rest of the column).
    const isEmpty = (value: unknown): boolean => value == null || value === '';

    // Track sort field and order for custom icon display (matching certification tab pattern).
    this.sortField.set(field ?? null);
    this.sortOrder.set(order);

    event.data?.sort((rowA, rowB) => {
      const value1 = field ? rowA?.[field] : null;
      const value2 = field ? rowB?.[field] : null;
      const empty1 = isEmpty(value1);
      const empty2 = isEmpty(value2);
      let result: number;

      if (empty1 && !empty2) {
        result = -1;
      } else if (!empty1 && empty2) {
        result = 1;
      } else if (empty1 && empty2) {
        result = 0;
      } else if (isDateField) {
        result = new Date(value1).getTime() - new Date(value2).getTime();
      } else if (typeof value1 === 'string' && typeof value2 === 'string') {
        result = value1.localeCompare(value2);
      } else {
        result = value1 < value2 ? -1 : value1 > value2 ? 1 : 0;
      }

      return order * result;
    });
  };
}
