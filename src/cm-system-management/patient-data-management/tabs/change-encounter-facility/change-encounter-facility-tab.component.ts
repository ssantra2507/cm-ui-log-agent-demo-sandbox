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
} from '@angular/core';
import { UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SortEvent } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { Subscription } from 'rxjs';
import { filter, retry, skip, take } from 'rxjs/operators';

import { AccessLogAction, DictTerm, MidasFunctions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { EncFacilityChangeDataService } from 'src/cm-services/system-management/enc-facility-change.service';

import { EncFacilityChangeRow, EncFacilityChangeState, resolveMrnIdDisplay } from '../../models/patient-data-management-tab';
import {
  BLOCKED_FIELD_TOOLTIP,
  BLOCKED_FIELD_VALUE,
  CHANGE_FACILITY_ACTION_LABEL,
  CHANGE_FACILITY_PANEL_TITLE,
  CHANGE_FACILITY_SUCCEEDED_HEADER,
  CHANGE_FACILITY_SUCCEEDED_MESSAGE,
  CHANGE_FACILITY_TITLE,
  CHANGE_FACILITY_WARNING,
  CHANGE_FACILITY_WARNING_HEADER,
  CLEAR_CONFIRM_MESSAGE,
  CLEAR_CONFIRM_TITLE,
  LOCK_CONTENTION_PREFIX,
  NEW_FACILITY_REQUIRED_MESSAGE,
  NO_ENCOUNTER_SELECTED_MESSAGE,
  NO_LOCK_HELD_MESSAGE,
  SAME_FACILITY_MESSAGE,
} from './change-encounter-facility.constants';
import { ChangeEncounterFacilityTestIds } from './change-encounter-facility.testids';

/** An empty tab state — also what a cleared/completed change resets to. */
export const emptyEncFacilityChangeState = (): EncFacilityChangeState => {
  return {
    sourcePatientOID: 0,
    sourcePatientLabel: '',
    sourcePatientDOB: '',
    sourcePatientMRN: '',
    sourcePatientMrnLabel: 'MRN / ID',
    encounters: [],
    selectedEncounterOID: 0,
    lockId: 0,
    lockMessage: '',
    currentFacilityOID: 0,
    currentFacilityName: '',
    newFacilityOID: 0,
    newFacilityName: '',
    newFacilityCode: '',
    newFacilityError: '',
    panelOpen: false,
  };
};

/**
 * **Change Encounter Facility** — the migrated `SystemManager/EncFacilityChange.vb` (function code
 * `CFAC`), tab 1 of the Patient / Encounter Data shell. Moves one encounter, and its ancillary records,
 * to a different facility.
 *
 * ## What is different from legacy, and why it matters here
 *
 * Legacy has **no picker at all**: `FormDataLoad()` binds to whatever `MidasObj.CurrentPatient` happens
 * to be open elsewhere in the MDI shell, and reads both the patient name and the current facility from
 * `MidasObj.CurrentPatient.DemographicInfo` (`EncFacilityChange.vb:286-288`). A web tab has no ambient
 * "currently open patient" to inherit, so — exactly as the sibling Move Encounter tab does — this screen
 * adds an explicit source-patient → encounter flow, and then sources the current facility from
 * `GET /api/Patient/patientdemographics/{patientOID}/{encounterOID}`, which is the *same*
 * `PatDemographicInfo.EncFacility` legacy reads. Everything downstream of the selection — the server
 * routines, the lock, the caution text, the audit entry, the "must differ" refusal — is legacy's,
 * unchanged.
 *
 * ## The lock (CF-024)
 *
 * There is **no separate lock-acquire call**. `EncFacilityChangeGet` takes the record lock server-side
 * and returns `LockID`/`LockMessage`; legacy's `HandleLockInfo` merely *reads* those two values
 * (`EncFacilityChange.vb:280-281`). So the lock is taken the moment a row is selected — with the real
 * encounter OID, never 0 — and adding a `lockingService.lockCheck` call would double-lock. A non-empty
 * `LockMessage` means another session, another web app, **or the legacy WinForms client** holds it; the
 * whole panel converts to inquiry and the message is surfaced both once (modal) and standing (inline
 * banner). Contention is always *announced*, never a silent degradation.
 *
 * The lock is released on every exit path that is not a successful change: closing the panel, choosing a
 * different encounter, clearing the source patient, and page/pill teardown (the shell's `cleanupPage`
 * override, driven by the `stateChange` output below). A **successful** change must not release it —
 * `EncFacilityChangeSet` already did, and releasing a recycled id could free someone else's lock.
 *
 * ## Save gating (CF-008)
 *
 * `EncFacilityChangeSet` returns a result object whose `ChangeMessage` is non-empty on **success as well
 * as** failure (legacy displays it either way, `EncFacilityChange.vb:356-358`), so the WebAPI projects it
 * onto `ChangeEncounterFacilityResult { Succeeded, Message }` and this component branches on `Succeeded`
 * only — never on whether `Message` is empty.
 *
 * ## The one reactive control
 *
 * New Facility is a real `cm-dictionary`, so unlike the sibling tab this one does own a form group. It is
 * validated with `Validators.required` **plus** `dictionaryRequiredValidator()`, because a
 * `cm-dictionary` whose value is the empty `{ OID: 0, Code: '', Name: '' }` sentinel is a non-empty
 * object that `required` alone accepts. The action button is deliberately **never disabled** on that
 * validity (see {@link changeFacility}): the click is what surfaces the inline error, matching the
 * sibling panel's "the parent's per-check messaging is what the user sees" contract.
 */
@Component({
  selector: 'cm-change-encounter-facility-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './change-encounter-facility-tab.component.html',
  styleUrls: ['./change-encounter-facility-tab.component.scss'],
  imports: [CommonModule, CmCoreModule, TableModule, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ChangeEncounterFacilityTabComponent extends MidasTabComponent<EncFacilityChangeState> implements OnInit {
  readonly testIds = ChangeEncounterFacilityTestIds;

  /** Condensed rewrite of legacy's two-paragraph `txtWarning`. See the constants file. */
  readonly warningMessage = CHANGE_FACILITY_WARNING;
  readonly warningMessageHeader = CHANGE_FACILITY_WARNING_HEADER;
  readonly panelTitle = CHANGE_FACILITY_PANEL_TITLE;
  readonly actionLabel = CHANGE_FACILITY_ACTION_LABEL;

  /**
   * State restored from the pill, applied once in `ngOnInit`.
   *
   * A one-shot `@Input()` rather than a live binding: the shell is the *persister* of this state, not its
   * owner, and a live binding would let a `stateChange` emission echo back in and overwrite the signal it
   * came from.
   */
  @Input() restoredState: EncFacilityChangeState | null = null;

  /**
   * Emitted on every state transition. The shell stores the latest emission into
   * `theData.encFacilityChange` so `getDataToStore` has it, and reads `lockId` off it in `cleanupPage` to
   * release the lock on teardown.
   */
  @Output() stateChange = new EventEmitter<EncFacilityChangeState>();

  /**
   * Emitted once, only on a successful `EncFacilityChangeSet`, for the same reason the sibling tab emits
   * its own: the shell's `saveForm()` — reached from the Unsaved-Changes modal's "Save Changes" button —
   * calls `changeFacility()` directly and has no other way to learn whether that specific attempt
   * succeeded (`stateChange` alone cannot be told apart from a plain `closePanel()`, which resets the
   * same fields).
   */
  @Output() changeSucceeded = new EventEmitter<void>();

  private readonly router = inject(Router);
  private readonly encFacilityChange = inject(EncFacilityChangeDataService);
  private readonly patientService = inject(PatientService);
  private readonly accessLogService = inject(AccessLogService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly sidebarCommentService = inject(SidebarCommentsService);
  private readonly cd = inject(ChangeDetectorRef);

  /** The one live subscription on the shared patient-lookup result stream, if any. */
  private lookupResultSubscription?: Subscription;

  /**
   * The one live subscription on the MRN/ID demographics fetch, if any — shared between
   * {@link applySourcePatient}'s patient-level fetch and {@link loadCurrentFacility}'s encounter-level
   * one, since both write `sourcePatientMrnLabel`/`sourcePatientMRN`.
   *
   * Not left to `subSink` alone: picking patient A then quickly picking patient B (or selecting encounter
   * A then quickly encounter B, or picking a patient and quickly selecting one of its encounters) would
   * otherwise leave more than one of these HTTP requests alive at once, and whichever response lands last
   * wins — a stale one landing after a fresher one would overwrite the screen (and, via `emitState()`, the
   * persisted pill state) with the wrong patient's or the wrong level's data. Starting either fetch cancels
   * whichever of the two was still outstanding. Same fix already shipped on Record Delete's own MRN fetch.
   */
  private demographicsSubscription?: Subscription;

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  readonly sourcePatientOID = signal(0);
  readonly sourcePatientLabel = signal('');
  readonly sourcePatientDOB = signal('');
  readonly sourcePatientMRN = signal('');
  /** The info card's MRN/ID field *label* — site-configured, from `patientdemographics`. See {@link EncFacilityChangeState.sourcePatientMrnLabel}. */
  readonly sourcePatientMrnLabel = signal('MRN / ID');
  readonly encounters = signal<EncFacilityChangeRow[]>([]);
  readonly selectedEncounterOID = signal(0);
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
  readonly currentFacilityOID = signal(0);
  readonly currentFacilityName = signal('');
  readonly newFacilityOID = signal(0);
  readonly newFacilityName = signal('');
  readonly newFacilityCode = signal('');
  readonly panelOpen = signal(false);
  /** True between the Change Facility click and the response, so a double-click cannot change twice. */
  readonly changing = signal(false);
  /** True while a GET is in flight, so a double row-click cannot take two locks. */
  readonly loadingEncounter = signal(false);
  /** Inline error under New Facility, `''` when the field is fine. */
  readonly newFacilityError = signal('');
  /** Current sort field name, or `null` when unsorted. */
  readonly sortField = signal<string | null>(null);
  /** Sort order: 1 ascending, -1 descending, `null` unsorted. */
  readonly sortOrder = signal<number | null>(null);

  /**
   * Full inquiry mode for the panel: lock contention **or** the shell-level inquiry flag. Every action in
   * the panel is gated on this explicitly, rather than trusting an inherited read-only flag.
   */
  readonly isPanelInquiry = computed(() => !!this.lockMessage() || !!this.isInquiry);

  /** The inline lock banner's text, or `''`. */
  readonly lockBanner = computed(() => {
    const message = this.lockMessage();
    return message ? `${LOCK_CONTENTION_PREFIX} ${message}` : '';
  });

  constructor(modalService: BsModalService) {
    super(modalService);

    // The tab owns the reactive form the panel renders into. `dictionaryRequiredValidator()` is what
    // actually catches an empty pick — `Validators.required` sees the empty dictionary sentinel
    // (`{ OID: 0, Code: '', Name: '' }`) as a present value and passes it.
    this.theForm = new UntypedFormGroup({
      NewFacility: new UntypedFormControl(this.emptyDictEntry, [
        Validators.required,
        this.customValidators.dictionaryRequiredValidator(),
      ]),
    });

    // Mirrors `panelOpen` into the shared status subject the same way the sibling panel does — the app's
    // `LayoutComponent` reacts to this to force the Favorites/Notifications flyout closed whenever this
    // panel opens. In the CONSTRUCTOR, not `ngOnInit`: `effect()` needs an injection context (NG0203).
    effect(() => this.sidebarCommentService.setEncFacilityChangeSidebarStatus(this.panelOpen()));
  }

  override ngOnInit(): void {
    if (this.restoredState) {
      this.applyState(this.restoredState);
      // Emit after restoration so the shell re-syncs its own mirror signal and the sidebar's visibility;
      // without this, restored state exists here but the panel stays closed.
      this.emitState();
      // The constructor's `effect()` mirrors `panelOpen()` into the shared status subject too, but
      // effects are scheduled asynchronously — they don't flush synchronously inside `ngOnInit`. On a
      // fresh open that's invisible (there's already been a render or two for the effect to catch up
      // on), but on a *restore* (this component was just constructed, panel already `true` on arrival)
      // it left a real window where the panel had already rendered but Favorites/Notifications had not
      // yet been force-closed — reproduced live as both the docked panel and the Favorites rail showing
      // at once. Calling it here directly makes the mutual exclusion take effect in the same synchronous
      // pass that restores everything else, rather than trusting the effect to have flushed by the time
      // anyone looks at the screen.
      this.sidebarCommentService.setEncFacilityChangeSidebarStatus(this.panelOpen());
    }

    // When the user opens Favorites/Notifications while this panel is open, `LayoutComponent` asks the
    // panel to close itself (rather than just hiding it), so the held lock is released too — then reopens
    // Favorites once `setEncFacilityChangeSidebarStatus(false)` confirms the close.
    this.subSink.sink = this.sidebarCommentService.encFacilityChangeCloseRequest$.subscribe(() => {
      this.closePanel();
    });
  }

  /**
   * Without this, navigating away while the panel is still open (a mega-menu link instead of Cancel)
   * leaves `showEncFacilityChangeSidebar` stuck `true` in the app-root-scoped `SidebarCommentsService` —
   * the constructor's `effect` stops mirroring `panelOpen` once this component is destroyed, so it never
   * gets a final `false`, and every other module's `LayoutComponent` then routes every future Favorites
   * click into a close request that is a no-op.
   *
   * Deliberately does NOT call `closePanel()`: that emits cleared state to the shell, which would
   * overwrite the persisted pill state with empty values. Cleanup here is the minimum — release the lock,
   * reset the shared status.
   */
  override ngOnDestroy(): void {
    if (this.panelOpen()) {
      this.releaseCurrentLock();
    }
    this.sidebarCommentService.setEncFacilityChangeSidebarStatus(false);
    super.ngOnDestroy();
  }

  // ---------------------------------------------------------------------------
  // Source patient + encounter selection
  // ---------------------------------------------------------------------------

  /**
   * Opens the shared patient-lookup modal at `'Encounter'` level.
   *
   * Encounter level, not patient level: the encounters table this screen renders is fed from the lookup
   * payload's own `Encounters` array, and encounter-level lookup is the mode guaranteed to populate it.
   * The modal's own `SelectedEncounter` is deliberately **not** read to auto-open the panel — the panel
   * opens only from an explicit row click.
   */
  openSourcePatientLookup(): void {
    this.openPatientLookup('Encounter', CHANGE_FACILITY_TITLE, (details) => this.applySourcePatient(details));
  }

  /**
   * "Open in Patient Explorer" — the same `/pt-explorer/NAV/<PatientOID>/<EncounterOID>` route
   * `patheader.component.ts handlePTLink()` navigates to. No specific encounter is implied, so 0.
   */
  openPatientExplorer(): void {
    const patientOID = this.sourcePatientOID();
    if (!(patientOID > 0)) {
      return;
    }
    this.router.navigate(['/pt-explorer/', 'NAV', patientOID, 0]);
  }

  /**
   * The one place this component touches `PatientlookupComponent`.
   *
   * `FunctionCode: 'CMDL'` + `ClickAction: 'reportEncounterLookup'` is the established
   * caller-gets-the-result-back combination (see `move-encounter-tab.component.ts`'s own note and
   * `report-selection-criteria.component.ts`): it makes `okButtonFunction()` close the modal and push the
   * selection onto `patientService.patientLookupDetails` instead of navigating away to the encounter
   * screen, which would abandon this tab. `'CMDL'` rather than `'CFAC'` because the modal runs its own
   * patient-level security check against whatever code it is handed, and `CFAC` is a system-level code
   * with no patient-level configuration for that check to succeed against — `CFAC`'s real gate is the
   * `[RequiredPermissions(MidasFunctions.CFAC)]` on every endpoint plus the shell's own tab access check.
   *
   * `skip(1)` steps over the `BehaviorSubject`'s current value and `take(1)` unsubscribes as soon as a
   * real selection arrives. `lookupResultSubscription` unsubscribes any previous still-armed lookup first,
   * so a cancelled modal can never leave a second live subscription that a later, unrelated pick would
   * also satisfy.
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
   * Applies a source-patient selection: releases any lock the previous selection held and replaces the
   * encounters table.
   *
   * The MRN/ID label and value both come from `patientdemographics`' `PrivacyProfileInfo`, mirroring
   * `patheader.component.html`'s own switch: no specific encounter is in context yet here (a patient was
   * just picked, no row selected below), so `PatientID1Label`/`PatientID1` is used — the same pair
   * patheader shows for its own "Patient version" header. Once a row is selected, {@link loadCurrentFacility}
   * switches the card over to the encounter-level `EncLevelIDLabel`/`EncLevelID` pair instead. Takes no
   * lock, so browsing here has no side effect on the shared record lock. The same demographics call also
   * registers the pick with the server-side "recent patients" cache, which this shell otherwise never
   * populates (it is `FeatureLevel.System` and skips `ModuleComponent.beforeOnInit()`).
   */
  private applySourcePatient(details: PatientLookupDetails): void {
    this.releaseCurrentLock();

    const patientOID = details?.OID ?? 0;
    this.sourcePatientOID.set(patientOID);
    this.sourcePatientLabel.set(details?.Name ?? '');
    this.sourcePatientDOB.set(details?.BirthDate ?? '');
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
    this.currentFacilityOID.set(0);
    this.currentFacilityName.set('');
    this.resetNewFacility();
    // The panel opens ONLY from an explicit row click, never as a side effect of picking a patient.
    this.panelOpen.set(false);
    this.emitState();
    this.cd?.detectChanges();

    if (patientOID > 0) {
      this.demographicsSubscription?.unsubscribe();
      // AB#1764032: the modal already resolves `SelectedEncounter` whenever the row the user picked (a
      // Recent entry or a search result) carried a specific encounter (`patientlookup.component.ts:1498-
      // 1501`/`:595`) — read it here rather than hardcoding 0, so re-picking an already-combo'd Recent
      // entry re-affirms its own patient+encounter recency instead of flattening it back to patient-only,
      // and so the MRN/ID card already shows the encounter-level pair when the pick arrived pre-combo'd.
      const selectedEncounterOID = details?.SelectedEncounter?.OID ?? 0;
      this.demographicsSubscription = this.patientService.getPatDemo(patientOID, selectedEncounterOID).subscribe({
        next: (payload) => {
          const { label, value } = resolveMrnIdDisplay(payload?.PrivacyProfileInfo, selectedEncounterOID > 0);
          this.sourcePatientMrnLabel.set(label);
          this.sourcePatientMRN.set(value);
          // Re-emit: the snapshot above was taken before this call resolved, so a pill saved immediately
          // afterwards would otherwise store the pre-fetch (blank) MRN/ID.
          this.emitState();
          this.cd?.detectChanges();
        },
        // No `err` in the log: the demographics response/URL can carry PHI (patient name, MRN, OID) —
        // see the identical fix already shipped on Record Delete's own MRN fetch.
        error: () => console.error('Unable to load the patient MRN/ID'),
      });
      this.subSink.sink = this.demographicsSubscription;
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
    this.applyState(emptyEncFacilityChangeState());
    this.emitState();
  }

  /**
   * Row action ("Change facility" on a row): takes the lock via `EncFacilityChangeGet` and opens the
   * panel.
   *
   * A previously held lock is released first — selecting a different encounter must not leave the earlier
   * one locked for everyone else. `loadingEncounter` blocks a second concurrent GET, so a double click
   * cannot produce two locks of which only one is ever released.
   *
   * `retry({ count: 1, delay: 300 })`: `EncFacilityChangeGet` takes the lock as a side effect of being
   * *called* server-side, not of the response arriving. If the response is lost in transit after the
   * server already ran it, this session holds a lock whose id never reached the client and which no exit
   * path can release. A same-session re-request of the same encounter re-affirms its own lock and returns
   * an ordinary response, so one bounded retry turns most transient failures into a success that *is*
   * captured.
   */
  selectEncounter(encounterOID: number): void {
    if (this.isInquiry || this.loadingEncounter()) {
      return;
    }
    if (!(encounterOID > 0)) {
      // CF-024: a zero/absent OID must never reach the server call that locks.
      this.openMessage(CHANGE_FACILITY_TITLE, NO_ENCOUNTER_SELECTED_MESSAGE, MessageIcon.error);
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
    this.resetNewFacility();

    this.subSink.sink = this.encFacilityChange
      .getEncounter(encounterOID)
      .pipe(retry({ count: 1, delay: 300 }))
      .subscribe({
        next: (payload) => {
          this.loadingEncounter.set(false);
          this.selectedEncounterOID.set(encounterOID);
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
          this.loadCurrentFacility(encounterOID);
        },
        error: (err) => {
          this.loadingEncounter.set(false);
          console.error('Unable to load the encounter whose facility is to be changed', err);
          this.toastService.ErrorToast(
            'Unable to open encounter',
            'The encounter could not be read. Try again, or use the desktop application.'
          );
          this.cd?.detectChanges();
        },
      });
  }

  /**
   * Loads the encounter's current facility — legacy's read-only `dicCurrentFacility`.
   *
   * `EncFacilityChangeGet` deliberately returns none of this (the server class has four lock/outcome
   * members and nothing else), and legacy does not read it from there either: it reads
   * `MidasObj.CurrentPatient.DemographicInfo.EncFacility` (`EncFacilityChange.vb:287-288`), which is the
   * same `PatDemographicInfo.EncFacility` this endpoint returns for the patient *and encounter* pair. The
   * encounter's `FacilityName` from the grid row is shown in the summary block above it, but the **OID**
   * is only available here — and the OID is what the "must differ from current" guard compares
   * (`EncFacilityChange.vb:332`), so a failure to resolve it must degrade to "guard not applied" rather
   * than to a wrong comparison.
   *
   * The same response also carries this encounter's `EncLevelIDLabel`/`EncLevelID`, so the info card's
   * MRN/ID field is switched over to the encounter-level pair here — a specific encounter is now in
   * context, matching `patheader.component.html`'s own Patient-vs-Encounter switch.
   *
   * Routed through {@link demographicsSubscription}, the same cancel-token `applySourcePatient` uses —
   * not just `subSink` — because this is the *other* writer of `sourcePatientMrnLabel`/`sourcePatientMRN`
   * in this tab. Without a shared token, picking a patient (patient-level fetch) and then quickly
   * selecting one of its encounters (this encounter-level fetch) — or selecting encounter A then
   * quickly encounter B — leaves more than one of these requests in flight at once; whichever response
   * lands last would overwrite the card with the wrong level's or the wrong encounter's MRN/ID. Starting
   * either fetch now cancels whichever of the two was still outstanding.
   */
  private loadCurrentFacility(encounterOID: number): void {
    const patientOID = this.sourcePatientOID();
    if (!(patientOID > 0 && encounterOID > 0)) {
      return;
    }
    this.demographicsSubscription?.unsubscribe();
    this.demographicsSubscription = this.patientService.getPatDemo(patientOID, encounterOID).subscribe({
      next: (payload) => {
        const facility = payload?.Info?.EncFacility;
        this.currentFacilityOID.set(Number(facility?.OID) > 0 ? Number(facility.OID) : 0);
        this.currentFacilityName.set(
          facility?.Name || this.encounters().find((row) => row.OID === encounterOID)?.FacilityName || ''
        );
        const { label, value } = resolveMrnIdDisplay(payload?.PrivacyProfileInfo, true);
        this.sourcePatientMrnLabel.set(label);
        this.sourcePatientMRN.set(value);
        this.emitState();
        this.cd?.detectChanges();
      },
      error: (err) => {
        console.error('Unable to load the current facility for this encounter', err);
        // Fall back to the grid row's display name so the panel is never blank; the OID stays 0, which
        // the server treats as "current facility not supplied" and skips its own equality guard for —
        // the write itself is still authorised by the lock.
        this.currentFacilityName.set(this.encounters().find((row) => row.OID === encounterOID)?.FacilityName || '');
        this.emitState();
        this.cd?.detectChanges();
      },
    });
    this.subSink.sink = this.demographicsSubscription;
  }

  /**
   * The "record is locked" modal, shown once per row selection — never a silent read-only (CF-024).
   * Single-`Continue`-button form, copying the System Security precedent rather than
   * `Navigation.showRecordIsLockedMessage`'s Cancel / Open-as-Read-Only pair: `CFAC` has no inquiry code
   * to relaunch under, so there is nothing for a second button to do. The inline banner stays up for as
   * long as the panel is open — the modal is the one-time announcement, the banner the standing one.
   */
  private showLockContentionModal(lockMessage: string): void {
    this.openMessage(
      `${CHANGE_FACILITY_TITLE} is locked`,
      `${lockMessage} Every action in this panel is disabled except Cancel.`,
      MessageIcon.warning,
      [{ text: 'Continue', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  // ---------------------------------------------------------------------------
  // New facility
  // ---------------------------------------------------------------------------

  /**
   * The `cm-dictionary`'s `(changed)` — a facility was picked.
   *
   * The same-facility refusal is checked **here**, at pick time, not only when "Change Facility" is
   * clicked — legacy checks it in `FormDataSave` because the WinForms field has no per-pick event handler
   * worth adding a check to, but a web control has one, and refusing immediately (with the field cleared
   * back to empty, same as legacy's own clear-on-refusal) is a tighter loop than letting the user click a
   * button first to discover the pick was invalid.
   */
  onNewFacilityChanged(term: DictTerm): void {
    const pickedOID = Number(term?.OID) > 0 ? Number(term.OID) : 0;

    if (pickedOID > 0 && this.currentFacilityOID() > 0 && pickedOID === this.currentFacilityOID()) {
      this.openMessage(CHANGE_FACILITY_TITLE, SAME_FACILITY_MESSAGE, MessageIcon.error);
      this.resetNewFacility();
      this.emitState();
      return;
    }

    this.newFacilityOID.set(pickedOID);
    this.newFacilityName.set(term?.Name ?? '');
    this.newFacilityCode.set(term?.Code ?? '');
    // The inline error is raised by the action, so a fresh valid pick always clears it.
    this.newFacilityError.set('');
    this.emitState();
  }

  /** The `cm-dictionary`'s `(cleared)` — its ✕ was clicked. */
  onNewFacilityCleared(): void {
    this.resetNewFacility();
    this.emitState();
  }

  /**
   * Returns the control to the empty dictionary sentinel.
   *
   * `emptyDictEntry` (`{ OID: 0, Code: '', Name: '' }` from `MidasTabComponent`), never `null`:
   * `cm-dictionary` reads `.OID`/`.Name` off its own value, so a null would make the control throw on the
   * next render instead of showing as empty.
   */
  private resetNewFacility(): void {
    this.newFacilityOID.set(0);
    this.newFacilityName.set('');
    this.newFacilityCode.set('');
    this.newFacilityError.set('');
    this.theForm.get('NewFacility')?.setValue(this.emptyDictEntry);
    this.theForm.get('NewFacility')?.markAsPristine();
  }

  // ---------------------------------------------------------------------------
  // The change
  // ---------------------------------------------------------------------------

  /**
   * Performs the facility change — legacy `FormDataSave` (`EncFacilityChange.vb:324-380`).
   *
   * **Never gated behind a disabled button** (the panel's own button is enabled whenever the panel is not
   * in inquiry mode): each prerequisite is checked here and reported in the place that makes it
   * actionable. A missing facility is an *inline* error under the field it belongs to — not a toast and
   * not a silently dead button — while a missing encounter or a missing lock is a modal, because neither
   * has a field to sit against.
   *
   * The same-facility refusal reproduces legacy exactly, including clearing the field afterwards
   * (`EncFacilityChange.vb:333-343`), and is enforced server-side as well with the identical wording so
   * an API caller cannot bypass it.
   */
  changeFacility(): void {
    if (this.isPanelInquiry() || this.changing()) {
      return;
    }

    if (!(this.selectedEncounterOID() > 0)) {
      this.openMessage(CHANGE_FACILITY_TITLE, NO_ENCOUNTER_SELECTED_MESSAGE, MessageIcon.error);
      return;
    }

    if (!(this.lockId() > 0)) {
      // CF-024: a zero lock id means the load never succeeded, so the write would be unauthorised.
      this.openMessage(CHANGE_FACILITY_TITLE, NO_LOCK_HELD_MESSAGE, MessageIcon.error);
      return;
    }

    if (!(this.newFacilityOID() > 0)) {
      // The inline error, not a modal and not a disabled button — the field is what is missing, so the
      // message sits against the field. `submittedInvalid` is what makes the control's own error styling
      // appear at the same time (`MidasTabComponent.hasError`).
      this.submittedInvalid = true;
      this.newFacilityError.set(NEW_FACILITY_REQUIRED_MESSAGE);
      this.updateFormValidity(this.theForm);
      // Without this, the error lived only on this component's own signal — never reaching the shell's
      // persisted `EncFacilityChangeState` — so navigating away and back always restored an empty error
      // regardless of what `applyState()` does with it, since there was never anything but '' to restore.
      this.emitState();
      this.cd?.detectChanges();
      return;
    }

    if (this.currentFacilityOID() > 0 && this.currentFacilityOID() === this.newFacilityOID()) {
      this.openMessage(CHANGE_FACILITY_TITLE, SAME_FACILITY_MESSAGE, MessageIcon.error);
      // Legacy clears the field on this refusal so the user must pick again rather than re-submitting the
      // same value (`EncFacilityChange.vb:341`).
      this.resetNewFacility();
      this.emitState();
      return;
    }

    this.changing.set(true);
    const encounterOID = this.selectedEncounterOID();
    const previousFacilityOID = this.currentFacilityOID();
    const newFacilityOID = this.newFacilityOID();
    const newFacilityName = this.newFacilityName();

    this.subSink.sink = this.encFacilityChange
      .changeFacility({
        EncounterOID: encounterOID,
        NewFacilityOID: newFacilityOID,
        CurrentFacilityOID: previousFacilityOID,
        LockID: this.lockId(),
        // SessionId is set server-side from the auth token; sending it here would be ignored.
      })
      .subscribe({
        next: (result) => {
          this.changing.set(false);
          // CF-008: branch on `Succeeded`, never on whether `Message` is empty — legacy shows
          // `ChangeMessage` on the success path too, so the message carries no verdict.
          if (result?.Succeeded) {
            this.onChangeSucceeded(encounterOID, previousFacilityOID, newFacilityName, result?.Message ?? '');
          } else {
            this.openMessage(
              CHANGE_FACILITY_TITLE,
              result?.Message || 'The facility could not be changed.',
              MessageIcon.error
            );
          }
          this.cd?.detectChanges();
        },
        error: (err) => {
          this.changing.set(false);
          console.error('Unable to change the encounter facility', err);
          this.toastService.ErrorToast(
            'Unable to change facility',
            'The encounter\'s facility was not changed. No change has been made.'
          );
          this.cd?.detectChanges();
        },
      });
  }

  /**
   * Post-success cleanup.
   *
   * The lock is **not** released: `EncFacilityChangeSet` released it as part of the set, and releasing a
   * recycled id afterwards could free another session's lock. `lockId` is zeroed locally so no later
   * teardown path tries either.
   *
   * The pill deliberately stays open and the source patient stays loaded, matching the sibling tab's
   * shipped behaviour — the changed encounter's row is updated in place with its new facility so the
   * grid and the server agree, and the panel closes. `changeSucceeded` is therefore **not** emitted here
   * (it would close the page through `afterSuccessfulSave`); the shell's save-then-leave flow reaches
   * this method through its own call to `changeFacility()`.
   */
  private onChangeSucceeded(
    encounterOID: number,
    previousFacilityOID: number,
    newFacilityName: string,
    serverMessage: string
  ): void {
    this.logModify(encounterOID, previousFacilityOID, true);

    this.encounters.update((rows) =>
      rows.map((row) =>
        row.OID === encounterOID ? { ...row, FacilityName: newFacilityName || row.FacilityName } : row
      )
    );

    this.panelOpen.set(false);
    this.selectedEncounterOID.set(0);
    this.lockId.set(0);
    this.lockMessage.set('');
    this.currentFacilityOID.set(0);
    this.currentFacilityName.set('');
    this.resetNewFacility();
    this.submittedInvalid = false;
    this.emitState();

    // Legacy shows `ChangeMessage` even on success (`EncFacilityChange.vb:356-358`), so a server-supplied
    // message is preferred over the generic one rather than dropped — the two clients then say the same
    // thing for the same save.
    this.toastService.genericToast(
      CHANGE_FACILITY_SUCCEEDED_HEADER,
      serverMessage || CHANGE_FACILITY_SUCCEEDED_MESSAGE,
      'success'
    );
  }

  /**
   * The audit entry legacy posts for the change (`EncFacilityChange.vb:360-377`).
   *
   * `IncorrectFacilityOID` carries the facility the encounter was on *before* the change — the one field
   * only the client knows, and the reason this entry is posted from here at all rather than left to the
   * server's generic `LogActionFilter`. `DataSaved` mirrors legacy's `ChangeSucceeded`.
   *
   * Deliberately **not** routed through `subSink`: the entry has already been earned by a completed
   * change, and a teardown that cancelled the POST would lose an audit record for a change that did
   * happen.
   */
  private logModify(encounterOID: number, previousFacilityOID: number, dataSaved: boolean): void {
    if (!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn)) {
      return;
    }

    const accessLog = this.accessLogService.setAccessLogAction(AccessLogAction.Modify, 0, GetDefaultAccessLog());
    accessLog.FunctionCode = MidasFunctions.CFAC;
    accessLog.EncounterOID = encounterOID;
    accessLog.PatientOID = this.sourcePatientOID();
    accessLog.IncorrectFacilityOID = previousFacilityOID;
    accessLog.DataSaved = dataSaved;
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
   * Closing the panel abandons the change, so holding the encounter afterwards would block every other
   * session (including the legacy client) on a record nobody is working on.
   */
  closePanel(): void {
    this.panelOpen.set(false);
    this.releaseCurrentLock();
    this.selectedEncounterOID.set(0);
    this.lockMessage.set('');
    this.currentFacilityOID.set(0);
    this.currentFacilityName.set('');
    this.resetNewFacility();
    this.submittedInvalid = false;
    this.emitState();
  }

  /**
   * Fire-and-forget release of the lock this tab holds, if any.
   *
   * Not routed through `subSink`: this also runs while the page is being torn down, and cancelling it
   * would leave the encounter locked for everyone. A zero or already-released id is a server-side no-op
   * (and the server additionally refuses to release a lock this session does not own), so calling it more
   * than once is safe.
   */
  private releaseCurrentLock(): void {
    const held = this.lockId();
    this.lockId.set(0);
    this.lockAcquiredLive = false;
    if (held > 0) {
      this.encFacilityChange.releaseLock(held).subscribe({
        error: (err) => console.error(`Unable to release encounter lock ${held}`, err),
      });
    }
  }

  // ---------------------------------------------------------------------------
  // State plumbing
  // ---------------------------------------------------------------------------

  /** The current state, as the shell persists it. */
  currentState(): EncFacilityChangeState {
    return {
      sourcePatientOID: this.sourcePatientOID(),
      sourcePatientLabel: this.sourcePatientLabel(),
      sourcePatientDOB: this.sourcePatientDOB(),
      sourcePatientMRN: this.sourcePatientMRN(),
      sourcePatientMrnLabel: this.sourcePatientMrnLabel(),
      encounters: this.encounters(),
      selectedEncounterOID: this.selectedEncounterOID(),
      lockId: this.lockId(),
      lockMessage: this.lockMessage(),
      currentFacilityOID: this.currentFacilityOID(),
      currentFacilityName: this.currentFacilityName(),
      newFacilityOID: this.newFacilityOID(),
      newFacilityName: this.newFacilityName(),
      newFacilityCode: this.newFacilityCode(),
      newFacilityError: this.newFacilityError(),
      panelOpen: this.panelOpen(),
    };
  }

  /**
   * Applies a state snapshot onto the signals and the form control.
   *
   * Every field is defensively coerced because the restore path's source is session storage, which is
   * client-writable: a tampered `lockId` must not become a lock id this tab sends on a save, a tampered
   * `encounters` must not become a non-array the table iterates, and the dictionary control is rebuilt
   * from the stored OID/Code/Name triple rather than from a stored object, so no arbitrary shape can be
   * written straight into a form control.
   */
  private applyState(state: EncFacilityChangeState): void {
    this.sourcePatientOID.set(Number(state?.sourcePatientOID) > 0 ? Number(state.sourcePatientOID) : 0);
    this.sourcePatientLabel.set(`${state?.sourcePatientLabel ?? ''}`);
    this.sourcePatientDOB.set(`${state?.sourcePatientDOB ?? ''}`);
    this.sourcePatientMRN.set(`${state?.sourcePatientMRN ?? ''}`);
    this.sourcePatientMrnLabel.set(`${state?.sourcePatientMrnLabel || 'MRN / ID'}`);
    this.encounters.set(Array.isArray(state?.encounters) ? state.encounters : []);
    this.selectedEncounterOID.set(Number(state?.selectedEncounterOID) > 0 ? Number(state.selectedEncounterOID) : 0);
    this.lockId.set(Number(state?.lockId) > 0 ? Number(state.lockId) : 0);
    this.lockMessage.set(`${state?.lockMessage ?? ''}`);
    this.currentFacilityOID.set(Number(state?.currentFacilityOID) > 0 ? Number(state.currentFacilityOID) : 0);
    this.currentFacilityName.set(`${state?.currentFacilityName ?? ''}`);

    const newFacilityOID = Number(state?.newFacilityOID) > 0 ? Number(state.newFacilityOID) : 0;
    this.newFacilityOID.set(newFacilityOID);
    this.newFacilityName.set(`${state?.newFacilityName ?? ''}`);
    this.newFacilityCode.set(`${state?.newFacilityCode ?? ''}`);
    // Restored, not force-cleared: a required-field error the user has not yet resolved must survive a
    // navigate-away-and-back, the same as every other field in this state. `submittedInvalid` is set
    // alongside it so the control's own error styling (`MidasTabComponent.hasError`) comes back too, not
    // just the message text — see `changeFacility()`'s identical pairing when the error is first raised.
    const restoredError = `${state?.newFacilityError ?? ''}`;
    this.newFacilityError.set(restoredError);
    if (restoredError) {
      this.submittedInvalid = true;
    }
    this.theForm
      .get('NewFacility')
      ?.setValue(
        newFacilityOID > 0
          ? { OID: newFacilityOID, Code: this.newFacilityCode(), Name: this.newFacilityName() }
          : this.emptyDictEntry
      );

    this.panelOpen.set(!!state?.panelOpen);
  }

  private emitState(): void {
    this.stateChange.emit(this.currentState());
  }

  // ---------------------------------------------------------------------------
  // Display helpers
  // ---------------------------------------------------------------------------

  /** Row identity for `p-table`'s `dataKey`/`trackBy`. */
  trackRow = (_index: number, row: EncFacilityChangeRow): number => row.OID;

  /**
   * True when the lookup payload hid this field behind the user's privacy profile.
   *
   * The encounters table is fed straight from that payload, so it inherits its `'<Blocked>'` sentinel —
   * which must never be rendered as literal text, the way plain interpolation would. Nullable parameter
   * on purpose: every field on `PatLUResultsEncounter` is optional and restored rows come from
   * client-writable session storage.
   */
  isBlocked(value: string | null | undefined): boolean {
    return value === BLOCKED_FIELD_VALUE;
  }

  /** A grid cell's text: blank for a blocked field (the `.private` class supplies the lock glyph), an em
   * dash for a genuinely empty one. */
  cellText(value: string | null | undefined): string {
    return this.isBlocked(value) ? '' : value || '—';
  }

  /** A grid cell's tooltip: `'Private'` on a blocked field, `''` (not the raw value) for anything empty,
   * so a null cannot hover as the literal text "null". */
  cellTooltip(value: string | null | undefined): string {
    return this.isBlocked(value) ? BLOCKED_FIELD_TOOLTIP : value || '';
  }

  /** A date cell's text — the server-formatted display string as-is, date and time. */
  dateText(value: string | null | undefined): string {
    return this.cellText(value);
  }

  /** A date cell's tooltip, keeping the `'Private'` tooltip a blocked date still needs. */
  dateTooltip(value: string | null | undefined): string {
    return this.isBlocked(value) ? BLOCKED_FIELD_TOOLTIP : value || '';
  }

  /**
   * `p-table`'s `[customSort]="true"` handler.
   *
   * `StartDate`/`EndDate` are pre-formatted display strings, and PrimeNG's default string sort orders
   * those chronologically only by coincidence (`"10/30/2023"` sorts before `"9/15/2026"` because
   * `'1' < '9'`), so the two date fields are parsed to real timestamps first. `''` — an open encounter's
   * `EndDate` — is the real "no value" here, not `null`, and must be sorted as empty rather than parsed
   * into the `NaN` that would break `Array.sort`'s ordering for the whole column.
   */
  sortEncounters = (event: SortEvent): void => {
    const field = event.field;
    const order = event.order ?? 1;
    const isDateField = field === 'StartDate' || field === 'EndDate';
    const isEmpty = (value: unknown): boolean => value == null || value === '';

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
