import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  Input,
  OnInit,
  Output,
  signal,
  ViewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ToastrService } from 'ngx-toastr';
import { Observable, of, Subscription } from 'rxjs';
import { filter, map, skip, take } from 'rxjs/operators';

import {
  AccessLogAction,
  MidasFunctions,
  PatExplorerDetails,
  PatExplorerNode,
  RecordDeleteResult,
} from 'projects/cm-midas-api';
import { Navigation } from 'src/cm-core/classes/navigation';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { CMFunction, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import { PatientLookupDetails } from 'src/cm-model/patient';
import { CMComponent, GetDefaultAccessLog } from 'src/cm-model/public-api';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { EncounterService } from 'src/cm-services/encounter/encounter.service';
import { PatientService } from 'src/cm-services/core/patient.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { RecordDeleteDataService } from 'src/cm-services/system-management/record-delete.service';

import {
  PdmRecordTreeComponent,
  RecordTreeNodeSelectedEvent,
  RecordTreeRowSelectedEvent,
} from '../../components/pdm-record-tree/pdm-record-tree.component';
import { RecordDeleteState, resolveMrnIdDisplay } from '../../models/patient-data-management-tab';
import {
  DeleteScope,
  DeleteScopeSource,
  EpisodeSelection,
  NO_DELETE_SCOPE,
  RecordTreeSelection,
  checkAllowDelete,
  composeAuditDesc,
  isFutureConcurrentReviewSelection,
  resolveAuditGlobal,
  resolveDeleteScope,
  sanitizeDeleteScope,
} from './delete-scope';
import {
  activeSiblingTabsMessage,
  BLOCKED_FIELD_TOOLTIP,
  BLOCKED_FIELD_VALUE,
  CLEAR_CONFIRM_MESSAGE,
  CLEAR_CONFIRM_TITLE,
  DELETE_SUCCEEDED_HEADER,
  DELETE_TRANSPORT_ERROR_HEADER,
  DELETE_TRANSPORT_ERROR_MESSAGE,
  DETAILS_LOAD_ERROR_HEADER,
  DETAILS_LOAD_ERROR_MESSAGE,
  FUTURE_CONCURRENT_REVIEW_MESSAGE,
  FUTURE_CONCURRENT_REVIEW_TITLE,
  IGNORED_HOME_ROUTE,
  IGNORED_OPEN_ITEM_ROUTE,
  NOTHING_SELECTED_DESCRIPTION,
  OTHER_WINDOWS_OPEN_MESSAGE,
  PATIENT_LOOKUP_TITLE,
  RECORD_DELETE_TITLE,
  RECORD_DELETE_WARNING,
  SELECTED_FOR_DELETION_LABEL,
  TREE_LOAD_ERROR_HEADER,
  TREE_LOAD_ERROR_MESSAGE,
  UNKNOWN_FAILURE_REASON,
  WORKLIST_FUNCTION_CODE,
  WORKLIST_OPEN_MESSAGE,
  deleteSucceededMessage,
  deletionFailedMessage,
  messageToHtml,
} from './record-delete.constants';
import { RecordDeleteTestIds } from './record-delete.testids';

/** An empty tab state — also what a whole-patient delete resets to (D-11). */
export const emptyRecordDeleteState = (): RecordDeleteState => {
  return {
    patientOID: 0,
    patientLabel: '',
    patientDOB: '',
    patientMRN: '',
    patientMrnLabel: 'MRN / ID',
    selectedNodeKey: '',
    expandedNodeKeys: [],
    tree: null,
    selectedRowIndex: -1,
    source: 'none',
    scope: null,
    refusalMessage: '',
    deletionCount: 0,
  };
};

/**
 * **Record Delete** — the migrated `SystemManager/PatDelete.vb` (function code `PTDEL`), tab 5 of the
 * Patient Data Management shell. Permanently removes a patient, an encounter, every episode of one
 * record type, or a single episode.
 *
 * ## What this tab is, structurally
 *
 * Legacy `PatDelete.vb` **inherits** `Navigator/PatExplorer.vb` and adds a Delete button: the tree, the
 * episode list, the demographics header and the `PatExplorerGet`/`PatExplorerDetailsGet` plumbing are
 * all the base form's. Here that inheritance is composition instead — `<cm-pdm-record-tree>` renders
 * the two panes and emits selections, this component owns the delete decision. `cm-pt-explorer` is
 * deliberately **not** reused (divergence D-2); see the child component's class doc for why.
 *
 * ## The scope is the whole problem (D-3)
 *
 * Legacy decides *what* to delete from `mbTreeHasFocus` — which of two controls last had focus. A tree
 * node means "the patient / this encounter / all episodes of this type"; a list row means "this one
 * episode". Carried into a web UI unchanged, that is how a user deletes an entire encounter while
 * believing they are deleting one episode. So the resolved scope is rendered as an explicit
 * `Selected for deletion: …` line, and the resolution itself lives in the pure, unit-tested
 * `delete-scope.ts` rather than in a click handler.
 *
 * ## The lock (D-4, D-10)
 *
 * The lock is `PatMergeLock(patOID, 0, sessionId)` and it is taken **server-side, per delete**, inside
 * the command handler — so there is no acquire call here and no lock id to hold. It is keyed by
 * *session*, not by record, and it is **shared with Merge Patient, Merge Encounter and Move Encounter**:
 * a lock this tab fails to release strands its sibling tabs, not just itself. Three consequences:
 *
 * 1. The server releases in a `finally` on **every** outcome — success, refusal, lock rejection,
 *    failure, exception (D-4 corrects legacy, which leaks it on the failure path).
 * 2. This component still calls {@link releaseSessionLock} from `ngOnDestroy` and the shell calls it on
 *    tab-switch-away and page teardown, as a safety net for a response that never arrives.
 * 3. The whole refusal matrix is evaluated *before* the server is called at all, so a refused delete
 *    never takes the shared lock. See `checkAllowDelete`'s doc block.
 *
 * ## Result shape (CF-008, D-6)
 *
 * ⚠ All four `PatDel*` routines return **"null or error message"** — an *empty* string means success,
 * which is the exact inverse of the Merge Patient family's "always true" boolean. The WebAPI projects
 * that onto `RecordDeleteResult { Succeeded, Message }` and this component branches on `Succeeded`
 * only. Testing `!Message` here would read a *failed* delete as a successful one.
 *
 * ## Never dirty, and never closing
 *
 * This tab deliberately never sets the shell's dirty flag. There is nothing pending — the delete is
 * immediate and irreversible — and a dirty flag would surface the shared Unsaved-Changes modal whose
 * "Save Changes" button would then *perform a permanent delete* from a prompt about losing edits. The
 * cross-tab obligation the shell implements instead is the D-4 lock release on switching away.
 *
 * Nor does a success close anything (product **R34** / D-11): every success path clears or refreshes in
 * place and re-offers Patient Lookup, keeping the pill and the sibling tabs open. There is no
 * `pillCloseEvent` and no `cancelForm()` on a success path, not even for a whole-patient delete where
 * legacy calls `btnCancel.PerformClick()`.
 *
 * ## No reactive form
 *
 * Nothing on this tab is typed, so there is no field-level validation and no save gating: the gate is
 * the per-node-type `CheckAllowDelete` refusal matrix plus scope resolution. `MidasTabComponent` is
 * still the base, for `openMessage`, the shared `subSink` and the shell's binding contract.
 */
@Component({
  selector: 'cm-record-delete-tab',
  standalone: true,
  encapsulation: ViewEncapsulation.Emulated,
  templateUrl: './record-delete-tab.component.html',
  styleUrls: ['./record-delete-tab.component.scss'],
  imports: [CommonModule, PdmRecordTreeComponent, TooltipModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class RecordDeleteTabComponent extends MidasTabComponent<RecordDeleteState> implements OnInit {
  readonly testIds = RecordDeleteTestIds;

  readonly warningMessage = RECORD_DELETE_WARNING;
  readonly scopeLabel = SELECTED_FOR_DELETION_LABEL;
  readonly treeEmptyMessage = TREE_LOAD_ERROR_MESSAGE;

  /**
   * State restored from the pill, applied once in `ngOnInit`.
   *
   * A one-shot `@Input()` rather than a live binding, for the same reason as the sibling tab: the shell
   * *persists* this state, it does not own it, and a live binding would let a `stateChange` emission
   * echo back in and overwrite the signals it came from.
   */
  @Input() restoredState: RecordDeleteState | null = null;

  /**
   * The access-log id the **shell** created when this tab was first opened
   * (`patient-data-management.component.ts logAccessOnce()`), which writes its entry log under this
   * tab's own `PTDEL` descriptor.
   *
   * This is legacy's `PatDelete_load` entry log, and the first deletion in the pill must chain its exit
   * log off it rather than writing a second entry (`PatDelete.vb:227-230`: *"Initial Entry log is
   * created in PatDelete_load"*, so `iNumberOfDeletions > 0` is what gates a fresh one).
   */
  @Input() entryAccessLogID = 0;

  /**
   * The display names of whichever of Change Encounter Facility, Move Encounter, Merge Patient, or Merge
   * Encounter — the other four tabs of this shell — currently has a patient (or encounter pair) selected.
   * Empty when none does.
   *
   * Read live, not one-shot: unlike `restoredState`, this reflects whatever the sibling tabs are doing
   * *right now*, computed by the shell (`activePatientDataManagementTabNames()`) from each tab's own
   * mirrored state. See `openWindowsRefusal()` for why Record Delete needs this at all.
   */
  @Input() activeSiblingTabNames: string[] = [];

  /** Emitted on every state transition; the shell stores the latest into `theData.recordDelete`. */
  @Output() stateChange = new EventEmitter<RecordDeleteState>();

  /**
   * Emitted after each successful delete, so the shell can clear its own dirty/footer state.
   *
   * It is explicitly **not** a request to close the page — see the class doc's R34/D-11 note. The
   * shell's handler must not call `afterSuccessfulSave`, `cancelForm` or `pillCloseEvent`.
   */
  @Output() deleteSucceeded = new EventEmitter<void>();

  @ViewChild(PdmRecordTreeComponent) private recordTree?: PdmRecordTreeComponent;

  /**
   * The expand/collapse snapshot handed down from `restoredState`, held until `loadTree`'s restore
   * branch can apply it (AB#1766513) — the tree itself refetches on every mount, so this can only be
   * applied once the freshly-rebuilt nodes exist, mirroring how `selectedNodeKey` is re-applied via
   * `selectNodeByKey` in that same branch. `[]` on a fresh (non-restored) open, which is a no-op for
   * `PdmRecordTreeComponent.applyExpandedKeys`.
   */
  private restoredExpandedKeys: string[] = [];

  /**
   * The in-flight `loadTree` request, held so a second call (e.g. a fast navigate-away-and-back that
   * remounts this tab before the first request's response has landed) can cancel it explicitly rather
   * than leaving it to resolve later and mutate `tree`/selection state out from under whatever the
   * second call already set up. Unlike every other subscription on this tab, this one is **not** routed
   * through `subSink` for that reason — `subSink` only unsubscribes wholesale on `ngOnDestroy`, which is
   * too late to stop an earlier call's response from landing in between two calls on the *same*
   * instance (a tab that stays mounted across an in-page tab switch, unlike a full pill teardown).
   */
  private treeLoadSubscription?: Subscription;

  private readonly router = inject(Router);
  private readonly recordDelete = inject(RecordDeleteDataService);
  private readonly patientService = inject(PatientService);
  private readonly accessLogService = inject(AccessLogService);
  private readonly authenticationService = inject(AuthenticationService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly toastr = inject(ToastrService);
  private readonly lockingService = inject(LockingService);
  private readonly encounterService = inject(EncounterService);
  private readonly openItems = inject(OpenitemsService);
  private readonly cd = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  /** The one live subscription on the shared patient-lookup result stream, if any. */
  private lookupResultSubscription?: Subscription;

  /**
   * The one live subscription on the real-MRN fetch, if any — see {@link refreshPatientMRN}.
   *
   * Not left to `subSink` alone: `subSink` only unsubscribes everything on teardown, it does not cancel
   * an individual in-flight request when a *newer* one of the same kind starts. Without this field,
   * picking patient A then quickly picking patient B leaves both HTTP requests alive; whichever
   * response lands last wins, so A's MRN can land after B's and overwrite the screen — and the
   * `emitState()` that follows would persist patient A's MRN under patient B's pill state.
   */
  private mrnSubscription?: Subscription;

  /**
   * Set once this component's view is gone, so the in-flight delete's callbacks can still post their
   * audit row and release the lock without calling `detectChanges()` on a destroyed view (which throws).
   *
   * Needed because the delete response handler is deliberately **not** on `subSink` — see
   * {@link performDelete}. Everything on `subSink` is cancelled before this flag could matter.
   */
  private viewDestroyed = false;

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  readonly patientOID = signal(0);
  readonly patientLabel = signal('');
  readonly patientDOB = signal('');
  readonly patientMRN = signal('');
  /** The info card's MRN/ID field *label*, paired with {@link patientMRN}. See {@link resolveMrnIdDisplay}. */
  readonly patientMrnLabel = signal('MRN / ID');

  /**
   * The tree and episode payloads.
   *
   * AB#1778083. `tree` is now persisted (`RecordDeleteState.tree`'s own doc has the full trade-off);
   * `details` stays unpersisted — it's rebuilt cheaply, by a single-node fetch, as part of
   * `finishTreeLoad`'s own reselect logic, so caching it separately would add state to keep in sync
   * for no real cost saved.
   */
  readonly tree = signal<PatExplorerNode | null>(null);
  readonly details = signal<PatExplorerDetails | null>(null);

  readonly selectedNode = signal<RecordTreeSelection | null>(null);
  readonly selectedRow = signal<EpisodeSelection | null>(null);
  /** Legacy's `mbTreeHasFocus`, as a value rather than a focus side effect. */
  readonly source = signal<DeleteScopeSource>('none');
  /** The child's key/index for the selection, so a refetch can re-select it. */
  readonly selectedNodeKey = signal('');
  readonly selectedRowIndex = signal(-1);

  readonly refusalMessage = signal('');
  readonly loadingTree = signal(false);
  readonly loadingDetails = signal(false);
  /**
   * The selected node carries no globref, so no episode list was requested. Drives the child's
   * "select an item under this folder" state, which is kept distinct from D-8's genuinely-empty list —
   * see {@link loadDetails}.
   */
  readonly nodeHasNoEpisodeList = signal(false);
  /** True between the confirm and the response, so a double-click cannot delete twice. */
  readonly deleting = signal(false);
  /**
   * Legacy's `iNumberOfDeletions` (`PatDelete.vb:230`, `:257`). No longer gates anything on this
   * screen — the access-log call is now success-only regardless of how many deletions preceded it in
   * this pill (see {@link logDeleteOutcome}) — but kept as a simple count of deletions this pill has
   * performed, persisted across a pill round-trip for the same reason any other view state is.
   */
  readonly deletionCount = signal(0);

  /**
   * The scope restored from the pill, used only until a live selection replaces it.
   *
   * The tree is refetched rather than persisted, so on restore there is a window with no selection at
   * all. Without this the scope line would read "Nothing selected" and Delete would abort on a pill the
   * user left with a node selected — the restore would look like it had silently dropped the selection.
   */
  private readonly restoredScope = signal<DeleteScope | null>(null);

  /**
   * The row index a pending re-selection should re-apply once the episode list lands, handed from
   * {@link loadTree} to {@link onNodeSelected}.
   *
   * A plain field rather than a signal: nothing renders it, and it is consumed once.
   *
   * **Why the handover is needed at all.** `selectNodeByKey` re-enters this component through the
   * child's `nodeSelected` output, and `onNodeSelected` clears `selectedRow`/`selectedRowIndex` before
   * calling `loadDetails` — correct for a user click, where a new node invalidates the old row, but on a
   * restore it destroyed the very index the restore was there to re-apply. The result was that
   * `loadDetails`' `reselectRowIndex` branch could never be reached from production code, and a pill
   * left with **one episode row** selected came back with its **parent node** as the delete target: a
   * silently *widened* scope on an irreversible action. The row is re-selected instead.
   *
   * Between the node re-selection and the list arriving, the scope legitimately reads as the node — the
   * same window a user's own click has, and the scope line shows it accurately, so `Delete` is not
   * gated on it (see {@link canAttemptDelete}, which is deliberately never gated on a selection).
   */
  private pendingRowReselect = -1;

  /**
   * The resolved delete target. One `computed()`, never a template getter, and never resolved inline in
   * the click handler — every argument of an irreversible call comes from here.
   */
  readonly scope = computed<DeleteScope>(() => {
    const live = resolveDeleteScope({
      source: this.source(),
      node: this.selectedNode(),
      row: this.selectedRow(),
      // Authoritative when the selected node carries no `PatientOID` of its own, which is the normal
      // case for the folder nodes — see `resolveDeleteScope`'s own note. Without it `patOID` reaches
      // `PatMergeLock` as 0 and the D-10 guard refuses a valid delete.
      patientOID: this.patientOID(),
    });
    if (live.kind !== 'none') {
      return live;
    }
    return this.restoredScope() ?? NO_DELETE_SCOPE;
  });

  /** The D-3 "Selected for deletion:" value. */
  readonly scopeDescription = computed(() => this.scope().description || NOTHING_SELECTED_DESCRIPTION);

  /** Heading above the episode pane — the selected node's own caption, as legacy's list is captioned. */
  readonly episodesHeading = computed(() => this.selectedNode()?.nodeText || 'Episodes');

  /**
   * `Delete`'s enabled state.
   *
   * Deliberately **not** gated on having a selection: the layout box is explicit that Delete stays
   * enabled so the handler can raise the *specific* legacy-worded refusal for whichever gate failed,
   * including `"None selected. Deletion aborted"`. Disabling it would replace every one of those
   * messages with silence. Only in-flight and inquiry states disable it.
   */
  readonly canAttemptDelete = computed(() => !this.deleting() && !this.isInquiry);

  constructor(modalService: BsModalService) {
    super(modalService);

    // Registered here rather than in `ngOnDestroy` because it must be set *before* `super.ngOnDestroy()`
    // tears the view down, and because an in-flight delete's callbacks are the only readers.
    this.destroyRef.onDestroy(() => {
      this.viewDestroyed = true;
    });
  }

  override ngOnInit(): void {
    if (this.restoredState) {
      this.applyState(this.restoredState);
      this.emitState();
      if (this.patientOID() > 0) {
        if (this.tree()) {
          // AB#1778083. The tree is now persisted (see `RecordDeleteState.tree`'s own doc) — restore
          // it straight from the cached payload rather than refetching, matching Patient Explorer's
          // own restore pattern. `applyState` has already set `this.tree`; detect changes so the
          // child `PdmRecordTreeComponent`'s `[tree]` input setter rebuilds its nodes before
          // `finishTreeLoad` looks for `selectedNodeKey` inside them — same ordering `loadTree`'s own
          // success handler uses after a fresh fetch.
          this.cd.detectChanges();
          this.finishTreeLoad(this.selectedNodeKey(), this.selectedRowIndex(), { reselect: true });
        } else {
          // No cached tree (first-ever restore, or a session storage write that never landed) — fall
          // back to the original refetch path, which re-selects once the payload lands.
          this.loadTree(this.patientOID(), { reselect: true });
        }
      }
    }
  }

  /**
   * Safety net only. The server releases the shared merge/delete lock in a `finally` on every delete
   * outcome, so in the normal case there is nothing held here — but a response lost in transit after
   * the server locked would otherwise strand Merge Patient, Merge Encounter and Move Encounter for the
   * rest of the session.
   */
  override ngOnDestroy(): void {
    this.releaseSessionLock();
    // Deliberately not in `subSink` — see `treeLoadSubscription`'s own doc. Still has to be unsubscribed
    // somewhere, or a still-in-flight request's callback runs against this now-destroyed instance
    // (`this.tree.set(...)`, `this.recordTree?.…` etc. on signals/a ViewChild nothing reads any more).
    this.treeLoadSubscription?.unsubscribe();
    super.ngOnDestroy();
  }

  // ---------------------------------------------------------------------------
  // Patient selection
  // ---------------------------------------------------------------------------

  /**
   * Opens the shared patient-lookup modal at **patient** level.
   *
   * Patient level, not encounter level: this screen's browse surface is the record tree, which is keyed
   * by patient OID alone (`PatExplorerGet(patOID)`), so an encounter-level pick would carry an
   * encounter selection nothing here consumes.
   *
   * ⚠ Two product constraints bind inside the modal and are **server-side**, verified rather than
   * implemented here: the patient/encounter set is filtered by `A009` (**R24**) and the fields rendered
   * in the rows are filtered by the user's privacy profile (**R26**).
   *
   * The `CMFunction` shape — `'CMDL'` + `ClickAction: 'reportEncounterLookup'` — is the established
   * caller-gets-the-result-back path (the same one `move-encounter-tab.component.ts` documents at
   * length): it makes the modal push its selection onto `patientService.patientLookupDetails` instead
   * of **navigating away** to the encounter screen, which would abandon this tab. `'CMDL'` rather than
   * `'PTDEL'` because the modal runs its own patient-level security check against whatever code it is
   * handed, and `PTDEL` is a system-level code with no patient-level configuration to satisfy it. This
   * lookup is a search affordance; the authorisation boundary is `[RequiredPermissions(PTDEL)]` on
   * every endpoint plus the shell's own tab access check.
   */
  openPatientLookup(): void {
    if (this.isInquiry) {
      return;
    }

    // Any still-armed subscription from a cancelled lookup is dropped first: two live subscriptions on
    // the same shared `BehaviorSubject` would both receive the next selection.
    this.lookupResultSubscription?.unsubscribe();

    const cmFunction: CMFunction = {
      FunctionCode: 'CMDL' as MidasFunctions,
      // AB#1764032 (new mechanism): must be 'reportEncounterLookup', not 'openPatientLookup' — the shared
      // PatientlookupComponent (patientlookup.component.ts:979) checks this exact value to route a
      // selected-encounter pick into the safe `selectRecentPatient()` path; any other value falls to the
      // `else` branch and calls `openEncounterOrFocus()`, which navigates away from this tab entirely.
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Patient',
      LookupOptions: {
        LookupTitle: PATIENT_LOOKUP_TITLE,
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
      .subscribe((details) => this.applyPatient(details));
    this.subSink.sink = this.lookupResultSubscription;

    // AB#1764032 (new mechanism): the comment above only guards re-opening *this* tab's own lookup — it
    // does nothing for a cancelled lookup followed by picking a patient in a *different* PDM tab, since
    // this component is never destroyed on tab switch (only on pill close) and Cancel never emits on the
    // shared subject. `onHidden` fires on every close (pick or cancel); if a pick already arrived,
    // `take(1)` already auto-unsubscribed, so this is a harmless no-op then.
    this.subSink.sink = modalRef.onHidden?.subscribe(() => {
      this.lookupResultSubscription?.unsubscribe();
    });
  }

  /**
   * "Clear" — confirms with the user first (Yes/No, defaulting to No, matching this tab's other
   * confirmations — see {@link confirmThenDelete}), then resets this tab back to its own default (empty)
   * state.
   */
  clearPatient(): void {
    if (this.isInquiry) {
      return;
    }

    const onHide = this.openMessage(CLEAR_CONFIRM_TITLE, CLEAR_CONFIRM_MESSAGE, MessageIcon.warning, [
      { text: 'No', value: 'no', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Yes', value: 'yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ]);

    const confirmSubscription = onHide?.subscribe(() => {
      confirmSubscription?.unsubscribe();
      if (this.messageRef?.content?.value === 'yes') {
        this.performClearPatient();
      }
    });
  }

  /**
   * Resets this tab back to its own default (empty) state. The same target `emptyRecordDeleteState()` a
   * successful whole-patient delete already resets to (`onDeleteSucceeded` below), but reachable directly
   * by the user rather than only as a side effect of a delete succeeding.
   *
   * `deletionCount` is preserved across the reset for the same reason `onDeleteSucceeded` preserves it:
   * it is a running count for this pill's whole life, unrelated to whether the user is looking at a
   * patient right now. The session lock is released unconditionally — cheap and always safe, since the
   * server routine is session-keyed and a no-op when nothing is held.
   */
  private performClearPatient(): void {
    const patientOID = this.patientOID();
    this.releaseSessionLock();
    this.logClearAccess(patientOID);
    const deletionCount = this.deletionCount();
    this.applyState(emptyRecordDeleteState());
    this.deletionCount.set(deletionCount);
    this.tree.set(null);
    this.details.set(null);
    this.emitState();
    this.cd.detectChanges();
  }

  /**
   * Audit trail for the session lock `clearPatient()` releases.
   *
   * Mirrors `logDeleteOutcome`'s own Access exit log (`EntryLog: false`, `DataSaved: false`) — clearing
   * ends this session's engagement with the loaded patient's PHI exactly as a failed delete attempt
   * would, without a delete having happened. HIPAA's audit requirement is about the PHI touch itself, not
   * only about a completed delete, so a lock release with no accompanying record here would be a silent
   * gap in the trail. `patientOID` is captured by the caller *before* `applyState(emptyRecordDeleteState())`
   * zeroes it — this method never reads the signal itself.
   *
   * Not routed through `subSink`, for the same reason as `logDeleteOutcome`/`releaseSessionLock`: the
   * lock release this documents already happened regardless of whether the tab survives, so the record
   * of it must not be cancelled by a teardown that runs a moment later.
   */
  private logClearAccess(patientOID: number): void {
    if (!(patientOID > 0) || !this.isLoggedIn()) {
      return;
    }

    const accessLog = this.accessLogService.setAccessLogAction(
      AccessLogAction.Access,
      this.entryAccessLogID,
      GetDefaultAccessLog()
    );
    accessLog.FunctionCode = MidasFunctions.PTDEL;
    // AB#1778958: the clear is its own row, closed as soon as it is written. It exited the shell's tab row, which the
    // shell closes again on close (two exits on one row), and with OID 0 after a pill restore.
    accessLog.OID = 0;
    accessLog.EntryLog = true;
    accessLog.DataSaved = false;
    accessLog.PatientOID = patientOID;
    accessLog.EncounterOID = 0;

    if (accessLog.Action === null) {
      return;
    }

    this.accessLogService.addAuditLog(accessLog).subscribe({
      next: (logID: number) => {
        if (logID > 0) {
          this.accessLogService.addAuditLog({ ...accessLog, EntryLog: false, OID: logID }).subscribe();
        }
      },
      error: (err) => console.error('Error adding clear-patient audit log', err),
    });
  }

  /**
   * Applies a patient selection and loads their record tree.
   *
   * Changing patient resets the tree, the episode list, the selection and the refusal — which is also
   * what makes `Change patient` the affordance product **R34** requires for working through successive
   * patients without leaving the function.
   */
  private applyPatient(details: PatientLookupDetails): void {
    const patientOID = details?.OID ?? 0;
    this.patientOID.set(patientOID);
    this.patientLabel.set(details?.Name ?? '');
    this.patientDOB.set(details?.BirthDate ?? '');
    // Label and value both come from `patientdemographics`' `PrivacyProfileInfo`, fetched below — left blank until
    // that resolves.
    this.patientMRN.set('');
    this.patientMrnLabel.set('MRN / ID');
    this.clearSelection();
    this.tree.set(null);
    this.details.set(null);
    this.emitState();
    this.cd.detectChanges();

    if (patientOID > 0) {
      this.loadTree(patientOID, { reselect: false });
      // AB#1764032 (reopened, 3rd time): this lookup is opened with `FormLevel: 'Patient'` (`:464`), under
      // which `okButtonDisabled()` only requires `selectedPatient` — the user is never required to pick a
      // specific encounter to confirm. Any `SelectedEncounter` the modal resolves anyway (its own
      // Recent/search row matching, `patientlookup.component.ts:1498-1501`) is therefore incidental, not a
      // deliberate choice made here, and registering it leaked an unrelated encounter into every other
      // PDM tab's Recent list via the shared cache. Always register patient-only.
      this.refreshPatientMRN(patientOID);
    }
  }

  /**
   * Fetches the info card's MRN/ID label + value from `patientdemographics`' `PrivacyProfileInfo` — always the
   * whole-patient `PatientID1Label`/`PatientID1` pair (see `resolveMrnIdDisplay`): this screen's browse
   * surface is the whole patient's record tree, never a specific encounter, so there is no
   * Encounter-level pair to switch to here. Takes no lock, so browsing here has no side effect on the
   * shared merge/delete lock.
   *
   * The same call also doubles as AB#1763182 (reopened)'s "recent patients" cache registration — a
   * patient picked here never showed up in the patient-lookup modal's own "Recent Patients" list on a
   * later open, since this shell is `FeatureLevel.System` and deliberately skips
   * `ModuleComponent.beforeOnInit()`'s own `getPatDemo` call entirely. Always registered patient-only
   * (`encounterOID` 0) — see `applyPatient`'s own comment on why `SelectedEncounter` is never read here.
   *
   * Re-emits state once the response lands: `applyPatient` above already emitted with a blank MRN/ID
   * before this async call resolves, so a pill saved in that window would otherwise persist the
   * pre-fetch blank instead of the real value.
   *
   * Any still-armed subscription from a previous pick is dropped first — see {@link mrnSubscription}.
   */
  private refreshPatientMRN(patientOID: number): void {
    this.mrnSubscription?.unsubscribe();
    this.mrnSubscription = this.patientService.getPatDemo(patientOID, 0).subscribe({
      next: (payload) => {
        const { label, value } = resolveMrnIdDisplay(payload?.PrivacyProfileInfo);
        this.patientMrnLabel.set(label);
        this.patientMRN.set(value);
        this.emitState();
        this.cd.detectChanges();
      },
      // No `err` in the log: the demographics response/URL can carry PHI (patient name, MRN, OID), and
      // logging it verbatim would put that in front of browser dev-tools and any log-scraping
      // infrastructure. This is a display-only fetch failure, not a delete failure, so there is nothing
      // else to surface to the user either — the MRN/ID simply stays blank.
      error: () => console.error('Unable to load the patient MRN/ID'),
    });
    this.subSink.sink = this.mrnSubscription;
  }

  /**
   * Whether this user may be offered Patient Explorer at all.
   *
   * **Gated on `NAV` — the target's code, not this tab's.** `PTDEL` and `NAV` are separate secured
   * functions, so holding Record Delete implies nothing about holding Patient Explorer, and a
   * cross-function launch is an entry point into the target exactly like a menu item is
   * (`launch-paths-pattern.md` §5). Argument shape is the mega menu's own
   * (`menu.service.ts traverseCMFunctionForAccess`): `checkAuth` on, `checkWorklist` off — this is not a
   * worklist launch — `checkEditFromView` off, and `moduleFunction` on so an unlicensed module hides the
   * link rather than offering a dead end.
   *
   * A method rather than a `computed()` because its input is the cached `midasUser`, not a signal; it is
   * called once per render of a card that only appears when a patient is selected.
   */
  canOpenPatientExplorer(): boolean {
    return this.authenticationService.hasFunctionOrWorklistFunctionSecurity(
      MidasFunctions.NAV,
      true,
      false,
      false,
      true
    );
  }

  /**
   * "Open in Patient Explorer" — the same `/pt-explorer/NAV/<PatientOID>/<EncounterOID>` route
   * `patheader.component.ts handlePTLink()` uses. No encounter is implied, so `EncounterOID` is `0`.
   *
   * The permission is re-checked here as well as in the template. The template gate is the affordance;
   * this one is the control, and it is what makes the method safe to call from a test, a keyboard path,
   * or a future caller that forgets the gate.
   *
   * **`router.navigate`, deliberately, not `Navigation.navigateToFunction`.** `Navigation` is the launcher
   * for a *CM function* — it takes the lock, registers the open-item pill and applies the mode. Patient
   * Explorer reached this way is a read-only browse of the patient the user already has, and the
   * established precedent for this exact route is a direct navigate (`patheader.component.ts:193`,
   * `move-encounter-tab.component.ts:341`). Routing it through `Navigation` would additionally register a
   * `NAV` pill that legacy's `PatDelete` never creates, so the pill set would diverge from the legacy MDI
   * window set — which is the thing D-5's gate reads. Left as a direct navigate for that reason rather
   * than for expedience.
   */
  openPatientExplorer(): void {
    const patientOID = this.patientOID();
    if (!(patientOID > 0) || !this.canOpenPatientExplorer()) {
      return;
    }
    this.router.navigate(['/pt-explorer/', 'NAV', patientOID, 0]);
  }

  // ---------------------------------------------------------------------------
  // Tree / episode loading
  // ---------------------------------------------------------------------------

  /**
   * Loads the patient's record structure (`PatExplorerGet`). Takes **no** lock — browsing must not
   * block the sibling tabs that contend for the same session-scoped globref.
   *
   * @param reselect re-apply `selectedNodeKey` **and** `selectedRowIndex` once the payloads land. Used
   *   by the restore path and by the D-11 post-delete refresh; a key or index that no longer matches
   *   simply leaves nothing selected.
   */
  private loadTree(patientOID: number, options: { reselect: boolean }): void {
    this.loadingTree.set(true);
    const nodeKey = this.selectedNodeKey();
    // Read *before* the request: `selectNodeByKey` below re-enters `onNodeSelected`, which clears the
    // row selection, so by the time the details land this signal is already `-1`. See
    // {@link pendingRowReselect}. The D-11 post-delete path sets it to `-1` on purpose first
    // (`onDeleteSucceeded`), so nothing is re-selected there — which is the intended behaviour.
    const rowIndex = this.selectedRowIndex();

    // Cancel a still-in-flight previous call before starting this one — see the field's own doc.
    this.treeLoadSubscription?.unsubscribe();
    this.treeLoadSubscription = this.recordDelete.getRecordTree(patientOID).subscribe({
      next: (payload) => {
        this.loadingTree.set(false);
        this.tree.set(payload ?? null);
        // Detect changes first so the child's `tree` input setter has rebuilt its nodes before the
        // re-selection below looks for a key inside them.
        this.cd.detectChanges();
        this.finishTreeLoad(nodeKey, rowIndex, options);
      },
      error: (err) => {
        this.loadingTree.set(false);
        console.error('Unable to load the patient record tree', err);
        this.toastService.ErrorToast(TREE_LOAD_ERROR_HEADER, TREE_LOAD_ERROR_MESSAGE);
        this.cd.detectChanges();
      },
    });
  }

  /**
   * Re-selects the restored node/row (or falls back to the default) and re-applies the restored
   * expand/collapse state, once the tree payload — fresh off the server or, since AB#1778083,
   * restored straight from the cached {@link RecordDeleteState.tree} — is sitting in `this.tree()`
   * and the child `PdmRecordTreeComponent` has rebuilt its nodes from it.
   *
   * Split out of {@link loadTree}'s own `next` handler so the cache-restore path in `ngOnInit` can
   * reuse the exact same reselect/re-expand logic without needing a server round trip of its own.
   *
   * @param nodeKey the node to reselect, read from `selectedNodeKey()` **before** either caller's own
   *   re-entrant mutation of it (`loadTree`'s own comment on why; the cache-restore path has the same
   *   requirement since `selectNodeByKey` below re-enters `onNodeSelected`).
   * @param rowIndex likewise, read before either caller's own mutation.
   */
  private finishTreeLoad(nodeKey: string, rowIndex: number, options: { reselect: boolean }): void {
    if (options.reselect && nodeKey) {
      this.selectedNodeKey.set(nodeKey);
      // Handed over before the emission, not after — `onNodeSelected` runs synchronously inside
      // `selectNodeByKey` and starts the details load itself.
      this.pendingRowReselect = rowIndex;
      if (!this.recordTree?.selectNodeByKey(nodeKey)) {
        this.pendingRowReselect = -1;
        // The node is gone (deleted here, or by another session). Drop the stale scope rather than
        // leaving a description on screen for a record that no longer exists.
        this.clearSelection();
        // Land on the deleted node's own parent, not the patient root — the user was working inside
        // that branch of the tree and a post-delete jump all the way back to the top is disorienting.
        // `parentKeyOf` reuses the same positional-key scheme `expandAncestorsOf` already relies on,
        // so the parent folder (still present — only the one node under it was deleted) resolves
        // correctly even though sibling positions after the deleted node may have shifted.
        const parentKey = this.parentKeyOf(nodeKey);
        if (!parentKey || !this.recordTree?.selectNodeByKey(parentKey)) {
          // No parent to land on (a top-level folder with no patient root above it, or the parent
          // itself is also gone) — only then fall back to the default node.
          this.recordTree?.selectDefaultNode();
        }
        this.emitState();
      }
    } else {
      // First arrival on this patient. Selects the patient root by default (requirement change —
      // see `selectDefaultNode()`'s own doc comment), so the pane is never blank before the user has
      // clicked anything.
      this.recordTree?.selectDefaultNode();
    }
    // AB#1766513: applied LAST, deliberately after selection restore, not before. `selectNodeByKey`
    // above calls `expandAncestorsOf`, which unconditionally forces every root open (its own,
    // pre-existing contract: a restored selection must never come back hidden inside a collapsed
    // ancestor) — running that first and this after means this is the one that actually sticks, so
    // a root the user explicitly collapsed (Collapse All) doesn't get silently re-opened by the
    // selection restore that happens to run after it. Safe to apply last even when the selection is
    // nested deep: whichever ancestors were open when the user selected that node are exactly the
    // ancestors this snapshot already has recorded as expanded (selecting a node only ever happens
    // while it — and therefore its whole ancestor chain — is visible), so this never re-collapses an
    // ancestor `expandAncestorsOf` just opened for a real reason. Gated on `options.reselect` (never
    // a fresh patient selection) precisely so `applyExpandedKeys` never has to guess whether an empty
    // `restoredExpandedKeys` means "nothing persisted yet" or "the user collapsed everything" — only
    // a genuine restore reaches it at all.
    if (options.reselect) {
      // AB#1778083. `applyExpandedKeys` now applies across several animation frames (so a
      // restored Expand-All doesn't replay the same mass-mount freeze on every return to the
      // pill) — `emitState()` has to wait for its `onDone`, not run immediately after, or it
      // would re-confirm an incomplete, mid-batch snapshot back into the persisted state.
      this.recordTree?.applyExpandedKeys(this.restoredExpandedKeys, () => this.emitState());
    }
    this.cd.detectChanges();
  }

  /**
   * The owning folder's key for a positional node key — `'n-0-3-1'` → `'n-0-3'` — the same prefix scheme
   * `PdmRecordTreeComponent.expandAncestorsOf` already relies on. A top-level folder (`'n-0'`, exactly
   * two segments) has no folder-level parent of its own; its parent is the whole-patient root, whose key
   * (`'n-patient'`) is deliberately outside this prefix chain (see `PdmRecordTreeComponent.toPatientRootNode`).
   * `''` for a key with no recoverable parent at all (empty/malformed), so the caller falls back to
   * {@link PdmRecordTreeComponent.selectDefaultNode}.
   */
  private parentKeyOf(key: string): string {
    const parts = key.split('-');
    if (parts.length < 2) {
      return '';
    }
    return parts.length === 2 ? 'n-patient' : parts.slice(0, -1).join('-');
  }

  /** A tree node was selected in the child pane. */
  onNodeSelected(event: RecordTreeNodeSelectedEvent): void {
    const selection = event?.selection ?? null;
    // Consumed here, and cleared unconditionally: a user's own next click must not inherit a row index
    // left over from a restore. See {@link pendingRowReselect}.
    const reselectRowIndex = this.pendingRowReselect;
    this.pendingRowReselect = -1;
    this.selectedNode.set(selection);
    this.selectedNodeKey.set(event?.key ?? '');
    this.selectedRow.set(null);
    this.selectedRowIndex.set(-1);
    this.source.set(selection ? 'tree' : 'none');
    this.restoredScope.set(null);
    this.refusalMessage.set('');
    this.details.set(null);
    // Reset before the load decides: a cleared selection is neither "no list" nor "empty list".
    this.nodeHasNoEpisodeList.set(false);
    this.emitState();

    if (selection) {
      this.loadDetails(selection, { reselectRowIndex });
    }
  }

  /**
   * Loads the selected node's episode list (`PatExplorerDetailsGet`).
   *
   * All six arguments are forwarded from the node. `ListEncOIDs` and `Level` look optional and are
   * not — dropping either does not error, it silently returns a different, plausible-looking result
   * set, which on this screen means deleting from the wrong list.
   *
   * ## Two guards, both of which were shipped defects
   *
   * **`PatOID` falls back to the tab's own patient.** `PatExplorerGet` leaves `PatientOID` unset on the
   * folder nodes, and the handler returns `null` for `PatOID <= 0`. The result was a 200 with an empty
   * body on exactly the nodes a user selects first, rendering as D-8's "no items" state with no error
   * anywhere — reported from the live app as "no details showing". Patient Explorer passes
   * `this.patientOID` for the same call (`pt-explorer.component.ts:638-644`) rather than the node's.
   *
   * **A node with no globref makes no request at all.** Patient Explorer's guard is
   * `if (patient && encounter >= 0 && level && global)` (`:346`): a node without a globref is one it
   * never asks about. That is mirrored here, with one deliberate difference — Patient Explorer leaves
   * the *previous* node's rows on screen, which on a delete screen would offer rows that do not belong
   * to the selection. {@link NO_EPISODE_LIST_MESSAGE} is shown instead, kept distinct from D-8's
   * {@link NO_EPISODES_MESSAGE} so "this node has no list" never reads as "this node's list is empty".
   */
  private loadDetails(selection: RecordTreeSelection, options: { reselectRowIndex: number }): void {
    const patOID = selection.patientOID || this.patientOID();

    if (!(patOID > 0) || !selection.global || !selection.level) {
      this.loadingDetails.set(false);
      this.details.set(null);
      this.nodeHasNoEpisodeList.set(true);
      this.cd.detectChanges();
      return;
    }

    this.nodeHasNoEpisodeList.set(false);
    this.loadingDetails.set(true);

    this.subSink.sink = this.recordDelete
      .getRecordTreeDetails({
        Global: selection.global,
        PatOID: patOID,
        EncOID: selection.encounterOID,
        ListEncOIDs: selection.listOfEncounterOIDs,
        Level: selection.level,
        // SessionId is set server-side from the auth token; sending it here would be ignored.
      })
      .subscribe({
        next: (payload) => {
          this.loadingDetails.set(false);
          this.details.set(payload ?? null);
          this.cd.detectChanges();
          if (options.reselectRowIndex >= 0) {
            this.recordTree?.selectRowByIndex(options.reselectRowIndex);
            this.cd.detectChanges();
          }
        },
        error: (err) => {
          this.loadingDetails.set(false);
          console.error('Unable to load the episode list', err);
          this.toastService.ErrorToast(DETAILS_LOAD_ERROR_HEADER, DETAILS_LOAD_ERROR_MESSAGE);
          this.cd.detectChanges();
        },
      });
  }

  /**
   * An episode row was selected (or cleared) in the child pane.
   *
   * A cleared row falls back to `'tree'` while a node is still selected, rather than to `'none'`: the
   * tree selection is still a valid, wider scope, and dropping it would silently turn a selected node
   * into nothing selected.
   */
  onRowSelected(event: RecordTreeRowSelectedEvent): void {
    const selection = event?.selection ?? null;
    this.selectedRow.set(selection);
    this.selectedRowIndex.set(selection ? event?.index ?? -1 : -1);
    this.source.set(selection ? 'list' : this.selectedNode() ? 'tree' : 'none');
    this.restoredScope.set(null);
    this.refusalMessage.set('');
    this.emitState();
  }

  /** Drops every selection-derived value, including the restored scope. */
  private clearSelection(): void {
    this.selectedNode.set(null);
    this.selectedRow.set(null);
    this.selectedNodeKey.set('');
    this.selectedRowIndex.set(-1);
    this.source.set('none');
    this.restoredScope.set(null);
    this.refusalMessage.set('');
  }

  // ---------------------------------------------------------------------------
  // "Open" — redirect to the owning module (Patient Explorer parity)
  // ---------------------------------------------------------------------------

  /**
   * An episode row's Open affordance — `pt-explorer.component.ts:1223-1240` `goToEpisode`'s row branch.
   * The Focus branch (`goToForm`) has no counterpart here: `PdmRecordTreeComponent.isRowOpenDisabled`
   * already keeps a Focus episode's Open affordance from firing at all (see that component's class doc),
   * so this only ever needs to resolve the ordinary entry/inquiry choice.
   *
   * ⚠ **Reproduces `goToEpisode`'s own function-code selection verbatim, including its apparent
   * asymmetry.** The entry branch computes its access check off `getEditFromView(functionCodeEntry)`
   * (falling back to `functionCodeEntry` itself) but then assigns the **raw** `functionCodeEntry` as the
   * function to navigate to, not the computed one. That is Patient Explorer's own behaviour, not a typo
   * introduced here — matching it is what "Refer patient explorer redirection logic" means for this
   * affordance, and diverging would make this tab route somewhere Patient Explorer would not.
   */
  onOpenEpisodeRequested(selection: EpisodeSelection): void {
    if (!selection) {
      return;
    }

    // AB#1774830. Neither `isRowOpenDisabled` (Focus/secured) nor the function-code resolution below
    // know about this rule — it lives outside `goToEpisode` entirely (Patient Explorer's grid template,
    // Review History's own handler), so it has to be checked here, ahead of them, rather than folded
    // into either. See {@link isFutureConcurrentReviewSelection}.
    if (isFutureConcurrentReviewSelection(selection)) {
      this.openMessage(FUTURE_CONCURRENT_REVIEW_TITLE, FUTURE_CONCURRENT_REVIEW_MESSAGE, MessageIcon.warning, [
        { text: 'Ok', value: 'Ok', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      ]);
      return;
    }

    const midasUser = this.authenticationService.getUser();
    let functionCode: MidasFunctions | null = null;

    if (midasUser?.AuthFunctionsObj?.hasOwnProperty(selection.functionCodeInquiry)) {
      functionCode = selection.functionCodeInquiry as MidasFunctions;
    }

    const editAccessCheckCode =
      this.authenticationService.cmFunctions.getEditFromView(selection.functionCodeEntry as MidasFunctions) ||
      selection.functionCodeEntry;
    const hasEntryAccess = midasUser?.AuthFunctions?.some((item) => item?.FuncCode === editAccessCheckCode);

    if (hasEntryAccess && !selection.isSecured) {
      functionCode = selection.functionCodeEntry as MidasFunctions;
    }

    if (!functionCode) {
      return;
    }

    let navParam = {};
    const moduleFunction = this.authenticationService.cmFunctions.getFunctionFromFunctionCode(functionCode);
    if (moduleFunction?.FeatureLevel === FeatureLevel.Encounter) {
      navParam = { episodeOID: selection.episodeOID };
    }

    this.navigateToFunction(
      functionCode,
      selection.patientOID || this.patientOID(),
      selection.encounterOID,
      selection.episodeOID,
      navParam
    );
  }

  /**
   * Launches a target module — `pt-explorer.component.ts:1253-1273`'s own `Navigation` construction and
   * `navigate()` call, reused verbatim. Unlike {@link openPatientExplorer}'s direct `router.navigate`
   * (a read-only browse of a patient already loaded here, deliberately not a `Navigation` launch — see
   * that method's doc block), this **is** an entry point into another secured function: it takes that
   * function's lock and registers its own pill, exactly as a menu launch or a Patient Explorer row-open
   * would.
   */
  private navigateToFunction(
    functionCode: MidasFunctions,
    patientOID: number,
    encounterOID: number,
    episodeOID: number,
    navParams: {}
  ): void {
    const nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authenticationService,
      this.modalService,
      this.openItems,
      this.lockingService,
      this.encounterService
    );
    nv.navigate(functionCode, patientOID, encounterOID, episodeOID, null, this.messageRef, null, navParams);
  }

  // ---------------------------------------------------------------------------
  // The delete
  // ---------------------------------------------------------------------------

  /**
   * D-5 — legacy `FormsOpenForPatient` (`PatDelete.vb:482-527`), called from `DeleteNode` at `:144`.
   *
   * Returns the refusal message, or `''` to proceed. Legacy's four steps, plus a fifth this port adds:
   *
   * 1. Collect the open windows that count, ignoring this screen and Home
   *    (`htIgnoreForms.Add(Me.Name, …)` / `htIgnoreForms.Add("Home", …)`).
   * 2. Nothing else open → fall through to Step 5 rather than proceeding outright.
   * 3. Any open SmarTrack Worklist → refuse with {@link WORKLIST_OPEN_MESSAGE}. Deliberately **not**
   *    patient-scoped, matching legacy.
   * 4. Anything else still open → refuse with {@link OTHER_WINDOWS_OPEN_MESSAGE}.
   * 5. **Not in legacy — see the divergence note below.** Any of the other four Patient Data Management
   *    tabs still holding a picked patient/encounter → refuse with {@link activeSiblingTabsMessage},
   *    naming the specific tab(s) rather than the generic Step 4 text.
   *
   * **Step 4 is not patient-scoped, and reading legacy's source as though it were is the bug this
   * comment exists to stop being re-introduced.** Legacy's step 4 reads
   * `OpenFormsForPatientFind(iPtOID)` with `iPtOID = Me.FormPatientInfo.PatientOID`, which *looks* like
   * "is another window open on this same patient". It is a **tautology**:
   *
   * - `OpenFormsForPatientFind` (`FormFunctions/FormCollection.vb:134-152`) iterates
   *   `FormsCollection.Forms` and returns `True` on the first form whose
   *   `FormPatientInfo.PatientOID = iSearchPatOID`. It takes **no ignore list** and excludes **no
   *   caller** — unlike step 2's `OpenFormsFind(htIgnoreForms)`, which is the reason the ignore list
   *   exists at all.
   * - `PatDelete` is itself a member of that collection: `PatDelete` inherits `PatExplorer`
   *   (`Navigator/PatExplorer.vb:9-11`), which inherits `ModuleBaseForm`, whose constructor runs
   *   `FormsCollection.Forms.Add(Me)` (`FormFunctions/ModuleBaseForm.vb:206-208`).
   *
   * So the scan finds `PatDelete` itself, compares its own `PatientOID` with the value it just passed
   * in, matches, and returns `True` — for any patient OID, including `0`. Step 4 therefore always
   * refuses once step 2 has found *anything* open, and legacy's effective behaviour is: **any** other
   * open window blocks the delete, whatever patient it is for. That is what this method implements.
   *
   * Two consequences worth stating, because the tidier-looking reading fails both:
   * - The patient is not read at all. Not the selection's (`scope.patOID` is `0` with nothing selected,
   *   since `resolveDeleteScope` supplies the tab-patient fallback only on its `'list'` and `'tree'`
   *   branches — `delete-scope.ts:446`, `:466`), and not the tab's either. Only index 0 of
   *   `componentKey` is read, for the worklist test.
   * - The refusal fires with **nothing selected**. A patient-scoped gate fell through to
   *   `checkAllowDelete` and reported `"None selected. Deletion aborted"` — the wrong message for the
   *   actual condition, from the one gate whose stated purpose is preventing data corruption.
   *
   * **Scope of the guarantee — read before trusting this.** This is a *client-side convenience* gate
   * only. `OpenitemsService.cmItemList` is this browser session's own pill registry: it cannot see
   * another user's session, another browser tab, or the legacy WinForms client running against the same
   * database. The real cross-session guard is `PatMergeLock(patOID, 0, SessionID)` on the server, which
   * the delete still takes. Legacy has exactly the same limitation — its `OpenForms` scan is one
   * process's MDI children — so this is parity, not a weakening.
   *
   * The ignore test is on `route`, not function code: `MVENC` and `PTDEL` are different function codes
   * on one shared `DefaultRoute: '/patient-data-management/'`
   * (`care-management-functions.ts:1447-1449`, `:1490-1492`), and the shell keeps **one** pill whose
   * `componentKey` and `route` it rewrites on every tab switch
   * (`patient-data-management.component.ts:579-596` `syncPillToTab`) — after a switch that key is the
   * bare function code with no delimiter at all. A code-based test would exclude only the launched code
   * and, once the user had visited a sibling tab, let this shell's own pill block every delete.
   *
   * ⚠ **Divergence from legacy — narrower than D-5's original gap.** Legacy's ignore list is keyed on
   * the form *name* (`htIgnoreForms.Add(Me.Name, …)`, i.e. `PatDelete` alone), so an open `EncMove` or
   * `PatEncMerge` **does** block a delete there — each is a separate MDI child form that self-registers
   * into `FormsCollection.Forms` (`ModuleBaseForm`'s own base behaviour), so legacy's scan catches them
   * the same way it catches any other open window. Here those four are tabs of one shell behind one route
   * prefix, one pill and one patient context, so the whole prefix is excluded from the *pill* scan below —
   * but Step 5 (`hasSiblingTabActivity`) closes the resulting gap by checking those four tabs' own mirrored
   * state directly, restoring the same practical protection legacy had via a different mechanism.
   *
   * `componentKey` is read defensively. `isSameEncounter` (`openitems.service.ts:291`) splits it
   * unguarded, but a pill can exist without one, and an exception thrown here would abort the delete
   * through a stack trace rather than a message.
   */
  openWindowsRefusal(): string {
    const others = (this.openItems.getItemList() ?? []).filter((item) => {
      if (!item || item.isHidden !== false) {
        // Step 1: `isHidden === false` is the live-pill test, per `isSameEncounter`. A closed pill
        // lingers in the list, and treating it as open would refuse every delete after the first.
        return false;
      }
      const route = item.route ?? '';
      return !route.startsWith(IGNORED_OPEN_ITEM_ROUTE) && !route.startsWith(IGNORED_HOME_ROUTE);
    });

    if (others.length > 0) {
      // Index 0 of `componentKey` is the function code in **every** `GetPillKey` shape in
      // `care-management-functions.ts` — the delimited ones and the 35 system-level ones that return the
      // bare code — so this is the one slot that can be read without knowing the pill's `FeatureLevel`.
      // No other index is read: step 4 is unconditional, so the patient slot's inconsistencies (index 1
      // carries an *EmployeeOID* for `EmployeeHealth` `:287-289` and `WorkersComp` `:314-316`) cannot
      // affect this gate.
      const keyPart = (item: CMComponent, index: number): string => (item.componentKey ?? '').split('|')[index] ?? '';

      // Step 3 — the worklist branch runs **first** and stays first: legacy tests it before the general
      // one (`:505-513` before `:516-520`) and its message is different, so ordering is observable.
      if (others.some((item) => keyPart(item, 0) === WORKLIST_FUNCTION_CODE)) {
        return WORKLIST_OPEN_MESSAGE;
      }

      // Step 4 — legacy `:516-520`. Unconditional: see the tautology proof in the doc block above. Any
      // window that survived the step-1 ignore filter refuses the delete, whatever patient it is for.
      return OTHER_WINDOWS_OPEN_MESSAGE;
    }

    // Step 5 — the sibling-tab gap the class doc above describes. `activeSiblingTabNames` is computed by
    // the shell (`activePatientDataManagementTabNames()`) from Change Encounter Facility's, Move
    // Encounter's, Merge Patient's and Merge Encounter's own mirrored state — the one thing the pill scan
    // above structurally cannot see, since all five tabs share one pill that Step 1's route filter
    // deliberately excludes. Named rather than generic (`activeSiblingTabsMessage`, not
    // `OTHER_WINDOWS_OPEN_MESSAGE`): the user is still on this same shell, so telling them which of its
    // own tabs to clear is actionable in a way "close all other windows" is not — there is nothing else
    // open to close.
    if (this.activeSiblingTabNames.length > 0) {
      return activeSiblingTabsMessage(this.activeSiblingTabNames);
    }

    return '';
  }

  /**
   * `btnDelete` — legacy `DeleteNode()` (`PatDelete.vb:140-290`).
   *
   * The refusal matrix runs **client-side first**, which is a deliberate reordering of legacy (which
   * locks at `:187`, before the `bCanDelete` refusal at `:194`): a refused delete must not take the
   * session-wide lock that Merge Patient, Merge Encounter and Move Encounter share.
   *
   * **What the server does and does not re-check.** `canDelete`/`isSecured` *are* re-established
   * server-side — `RecordDeleteAuthority` re-reads IRIS's own `PatExplorerGet` /
   * `PatExplorerDetailsGet` verdict inside the locked window, so a stale or tampered flag cannot reach
   * a `PatDel*` routine. The rest of this matrix — the Discharge / QM / HCM / Case-Management rules in
   * `checkAllowDelete` — has **no** server counterpart, because legacy's own `CheckAllowDelete`
   * (`PatDelete.vb:383`) is a `Private Function` of the form with no server-method equivalent. Those
   * rules are therefore client-authoritative here exactly as they are in legacy, and a direct API
   * caller bypasses them in both products alike.
   *
   * Called by the shell's footer `Delete` action (the tab has no second in-tab trigger — one button for
   * an irreversible action).
   */
  requestDelete(): void {
    if (!this.canAttemptDelete()) {
      return;
    }

    const scope = this.scope();

    // D-5: legacy's `FormsOpenForPatient` gate runs **first** — before the refusal matrix and before
    // anything takes `PatMergeLock` — mirroring `PatDelete.vb:144-146`, whose `Exit Sub` precedes
    // `:187`'s `PatMergeLock`. A refused delete must leave no lock behind.
    const openWindowsRefusal = this.openWindowsRefusal();
    if (openWindowsRefusal) {
      this.refusalMessage.set(openWindowsRefusal);
      // `messageToHtml` is what satisfies D-9 here now that the inline bar is gone (product feedback):
      // the modal body is an `[innerHTML]` sink (`message.component.html:14`) that collapses newlines
      // and space runs on its own, and every one of these strings — including the two that say
      // "…from the Navigator." — must render verbatim. See the helper's own doc comment.
      this.openMessage(RECORD_DELETE_TITLE, messageToHtml(openWindowsRefusal), MessageIcon.warning);
      this.cd.detectChanges();
      return;
    }

    const verdict = checkAllowDelete(scope);

    if (verdict.outcome === 'refuse' || verdict.outcome === 'abort') {
      // `refusalMessage` is still tracked (see the class doc's "Result shape" note and the template's
      // note at the old bar's site) even though it is no longer rendered inline — only the modal
      // announces this now.
      this.refusalMessage.set(verdict.message);
      this.openMessage(RECORD_DELETE_TITLE, messageToHtml(verdict.message), MessageIcon.warning);
      this.cd.detectChanges();
      return;
    }

    this.refusalMessage.set('');

    if (verdict.outcome === 'allow') {
      this.performDelete(scope);
      return;
    }

    this.confirmThenDelete(scope, verdict.message);
  }

  /**
   * The per-node-type confirmation.
   *
   * **Defaults to No**, matching legacy's `MessageBoxDefaultButton.Button2` on every one of these
   * prompts — so the primary (default-focused) button is the one that does nothing. The read-back
   * follows the codebase's established pattern (`modulecomponent.ts showRecordLockedOnLoadMessage`):
   * subscribe to the returned emitter, unsubscribe inside the handler, then test
   * `messageRef.content.value`.
   *
   * CF-008: the cancel sentinel is `'no'`, never `''`. An empty-string sentinel is indistinguishable
   * from "no value read back at all", which on this screen would mean a *dismissed* dialog deleting.
   */
  private confirmThenDelete(scope: DeleteScope, message: string): void {
    const onHide = this.openMessage(RECORD_DELETE_TITLE, messageToHtml(message), MessageIcon.warning, [
      { text: 'No', value: 'no', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Yes', value: 'yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ]);

    const confirmSubscription = onHide?.subscribe(() => {
      confirmSubscription?.unsubscribe();
      if (this.messageRef?.content?.value === 'yes') {
        this.performDelete(scope);
      }
    });
  }

  /**
   * Dispatches to one of the four `PatDel*` routines — legacy's `Select Case sGlobalName`
   * (`PatDelete.vb:259-277`), with the mapping already resolved onto `scope.kind`.
   *
   * Two arguments are easy to get wrong and are both taken straight off the scope:
   *
   * - **`Global` is the full, unsplit globref** (`'MIDFOC(70,'`). The `MIDFOC` conditional in legacy
   *   applies to the *audit* field only, never to these arguments — see `resolveAuditGlobal`.
   * - **`EpInfo` is a string**, and can be a composite subscript (`'67,1,2,'`). Coercing it to a number
   *   truncates it to `67` and irreversibly deletes a different record.
   *
   * **Access-log timing differs by scope, per explicit product direction.** For encounter/episodes/
   * episode scopes: the access-log API is invoked only once the delete API itself has reported success
   * — never before the delete, never on a failed/refused attempt. See {@link onDeleteSucceeded}.
   * **Whole-patient scope is the one exception**: {@link logDeleteOutcome} is called **first**, here,
   * and `deleteRequestFor`'s request is only issued once that log call succeeds — patient-level only,
   * because that is the one scope where the record itself is gone by the time a post-delete log could
   * otherwise capture it.
   *
   * **CF-034 — the delete request is deliberately NOT on `subSink`.** `subSink` is unsubscribed by
   * `MidasTabComponent.ngOnDestroy`, and this tab is destroyed by an ordinary tab switch, not only by
   * leaving the shell. A delete parked on `subSink` therefore had its subscription torn down mid-flight
   * whenever the user switched tabs after confirming — and the request had already reached IRIS, so the
   * record was gone while `logDeleteOutcome()` never ran. That is CF-034's exact symptom (a permanent
   * change with no audit row) on the one screen where the change cannot be undone, and it also skipped
   * the `error` path's `releaseSessionLock()`, stranding the lock the merge tabs share.
   *
   * The exit audit post at {@link logDeleteOutcome} and {@link releaseSessionLock} are off `subSink` for
   * the same reason, so the whole tail of this operation now survives teardown. What the flag
   * {@link viewDestroyed} guards is the other half: `detectChanges()` and `openMessage()` must NOT run
   * against a destroyed view. The ordering below is what makes that safe — the audit post and the lock
   * release happen before anything touches the view.
   */
  private performDelete(scope: DeleteScope): void {
    this.deleting.set(true);
    this.cd.detectChanges();

    const request = this.deleteRequestFor(scope);
    if (!request) {
      this.deleting.set(false);
      this.cd.detectChanges();
      return;
    }

    this.deletionCount.update((count) => count + 1);

    if (scope.kind === 'patient') {
      // Patient-level only: log first, call the actual delete only once that log call succeeds.
      this.logDeleteOutcome(scope).subscribe({
        next: () => this.issueDeleteRequest(scope, request),
        error: (err) => {
          this.deleting.set(false);
          console.error('Unable to write the pre-delete audit log; delete not attempted', err);
          this.refusalMessage.set(DELETE_TRANSPORT_ERROR_MESSAGE);
          this.toastService.ErrorToast(DELETE_TRANSPORT_ERROR_HEADER, DELETE_TRANSPORT_ERROR_MESSAGE);
          this.syncView();
        },
      });
      return;
    }

    this.issueDeleteRequest(scope, request);
  }

  private issueDeleteRequest(scope: DeleteScope, request: Observable<RecordDeleteResult>): void {
    request.subscribe({
      next: (result) => {
        this.deleting.set(false);
        // CF-008 / D-6: `Succeeded` only. Every `PatDel*` routine signals success with an EMPTY
        // string, so a `!Message` test would read failure as success.
        if (result?.Succeeded) {
          this.onDeleteSucceeded(scope);
        } else {
          const reason = result?.Message || UNKNOWN_FAILURE_REASON;
          // Legacy has TWO failure presentations, not one, and picking the wrong one misinforms the
          // user about whose problem it is. A *refusal* is shown bare — `PatDelete.vb:188-192` puts
          // `PatMergeLock`'s "patient is in use by …" text straight into the dialog — while
          // "Deletion failed. / Reason: … / Notify Midas+ Support of this problem." is reserved for a
          // `PatDel*` routine that actually ran and returned a reason (`:281-285`). `IsRefusal` is the
          // server's discriminator (`RecordDeleteResult.IsRefusal`); without honouring it, an everyday
          // "another user has this patient open" told the user to report a product fault.
          const message = result?.IsRefusal ? reason : deletionFailedMessage(reason);
          this.refusalMessage.set(message);
          // No access-log call here, per the explicit "only on success" direction above — a failed or
          // refused delete leaves no audit row. (Patient scope already posted its log *before* this
          // call ran — see `performDelete` — so this branch is unreachable for that scope's own log,
          // which is unaffected by what the delete itself does.)
          if (!this.viewDestroyed) {
            this.openMessage(RECORD_DELETE_TITLE, messageToHtml(message), MessageIcon.error);
          }
        }
        this.syncView();
      },
      error: (err) => {
        this.deleting.set(false);
        console.error('Unable to complete the delete', err);
        this.refusalMessage.set(DELETE_TRANSPORT_ERROR_MESSAGE);
        this.toastService.ErrorToast(DELETE_TRANSPORT_ERROR_HEADER, DELETE_TRANSPORT_ERROR_MESSAGE);
        // Safety net: the server's `finally` releases the lock, but a request that never reached it
        // (or whose response was lost) may have left it held. Runs even after teardown — that is
        // precisely the case where nothing else will release it.
        this.releaseSessionLock();
        this.syncView();
      },
    });
  }

  /** Builds the command for `scope.kind`. `null` for `'none'`, which `checkAllowDelete` already aborted. */
  private deleteRequestFor(scope: DeleteScope) {
    switch (scope.kind) {
      case 'patient':
        return this.recordDelete.deletePatient({
          PatOID: scope.patOID,
          Level: scope.level,
        });
      case 'encounter':
        // `EncOID: 0` is a documented mode ("all encounters"), not a missing value — it is the branch
        // the `Encounters` folder node takes, and the confirmation text distinguishes the two.
        return this.recordDelete.deleteEncounter({
          PatOID: scope.patOID,
          EncOID: scope.encOID,
          Level: scope.level,
        });
      case 'episodes':
        return this.recordDelete.deleteEpisodes({
          PatOID: scope.patOID,
          EncOID: scope.encOID,
          EpInfo: scope.epInfo,
          Global: scope.global,
          Level: scope.level,
        });
      case 'episode':
        return this.recordDelete.deleteSingleEpisode({
          PatOID: scope.patOID,
          EncOID: scope.encOID,
          EpInfo: scope.epInfo,
          Global: scope.global,
          Level: scope.level,
          // Client-composed, server-persisted display text. The server cannot re-derive it — it has no
          // access to the rendered column headers — so an empty value here permanently mis-records an
          // irreversible deletion. AB#1774813: falls back to `epInfo` when the row has no display text.
          AuditDesc: composeAuditDesc(scope.columnZeroHeader, scope.rowText, scope.epInfo),
        });
      default:
        return null;
    }
  }

  // ---------------------------------------------------------------------------
  // Audit
  // ---------------------------------------------------------------------------

  /**
   * The delete audit log. For encounter/episodes/episode scopes this is invoked **after** a successful
   * delete (see {@link onDeleteSucceeded}) and writes exactly one row — `Action: Delete`, `DataSaved:
   * true`. For a **whole-patient delete**, `performDelete` calls this method **first**, before the
   * delete request is issued, and only proceeds to the delete once this call succeeds — see
   * `performDelete`'s own class doc. Either way the row shape is identical; only the timing differs.
   *
   * OIDs: `PatientOID` and `OID` are **always zero** — confirmed by live reproduction: a non-zero
   * `PatientOID` makes the server-side write silently fail (200 OK, no row), and a non-zero `OID`
   * referencing the shell's own tab-open Access log causes the server to update that row instead of
   * inserting a separate Delete row (collapsing two log entries into one). `EncounterOID` is zero for a
   * whole-patient or whole-encounter delete (the encounter itself, like the patient, no longer exists to
   * point at), otherwise carried from the scope. `NonPatientName` carries the patient's display name —
   * `PatientOID` being zero means nothing can resolve the name by OID afterward.
   *
   * Returns an `Observable<boolean>` — `true` once the row either posts or is determined to not apply
   * (not logged in, or `Action === null`) — so `performDelete`'s patient-scope gate always has something
   * to subscribe to; it never emits `false`, only `error` on a genuine transport/exception failure.
   *
   * Not routed through `subSink` for the post-success call: the record has already been deleted, and a
   * teardown that cancelled the POST would lose the audit trail for a change that did happen.
   */
  private logDeleteOutcome(scope: DeleteScope): Observable<boolean> {
    if (!this.isLoggedIn()) {
      return of(true);
    }

    const accessLog = this.accessLogService.setAccessLogAction(AccessLogAction.Delete, 0, GetDefaultAccessLog());
    accessLog.FunctionCode = MidasFunctions.PTDEL;
    accessLog.PatDeleteGlobal = resolveAuditGlobal(scope);
    accessLog.OID = 0;
    accessLog.EntryLog = true;
    accessLog.DataSaved = true;
    accessLog.PatientOID = scope.patOID;

    // Zero for a whole-patient or whole-encounter delete: the encounter itself no longer exists to
    // point at (`MENC` deleted it), same reasoning as the patient OID above but for the encounter.
    accessLog.EncounterOID = scope.kind === 'patient' || scope.kind === 'encounter' ? 0 : scope.encOID;

    if (accessLog.Action === null) {
      return of(true);
    }

    return this.accessLogService.addAuditLog(accessLog).pipe(
      map((result) => {
        if (!result) {
          console.error('Delete audit log was not written (server declined with no error)', accessLog);
        }
        return true;
      })
    );
  }

  private isLoggedIn(): boolean {
    return !!(this.authenticationService.isUserLoggedIn() || this.authenticationService.loggedIn);
  }

  // ---------------------------------------------------------------------------
  // Post-delete reset (product R34 / D-11)
  // ---------------------------------------------------------------------------

  /**
   * Success handling. **Resets, never closes** — see the class doc.
   *
   * Legacy ends a whole-patient delete with `btnCancel.PerformClick()`, closing the form. Product
   * **R34** requires the opposite: the user stays in the function and Patient Lookup is re-offered for
   * the next patient, so the pill and every sibling tab stay open. Hence no `pillCloseEvent` and no
   * `cancelForm()` on this path.
   *
   * - **patient scope** → the patient is gone, so everything clears and the picker returns.
   * - **every other scope** → the patient stays loaded and the tree is refetched, re-selecting the same
   *   node where it still exists. Refetching rather than pruning locally is deliberate: a delete
   *   cascades server-side (deleting an encounter removes its episodes), so a locally-pruned tree would
   *   keep offering records that no longer exist.
   */
  private onDeleteSucceeded(scope: DeleteScope): void {
    // First, unconditionally, and off `subSink`: the audit row for a deletion that has already
    // happened. Everything after this point is view state. Patient scope is the one exception — its
    // log already posted *before* the delete ran (`performDelete`), so posting it again here would
    // double-log.
    if (scope.kind !== 'patient') {
      this.logDeleteOutcome(scope).subscribe({
        error: (err) => console.error('Error adding delete audit log', err),
      });
    }

    if (this.viewDestroyed) {
      // The delete landed after the tab was torn down (CF-034's window). The audit row is written and
      // the server released the lock in its own `finally`; there is no view left to reset, and the tab
      // refetches the tree from scratch when it is next opened, so the work below is both unsafe
      // (`detectChanges` on a destroyed view) and unnecessary.
      return;
    }

    // NB: `deletionCount` is **not** incremented here — `performDelete` already did.
    this.refusalMessage.set('');
    this.restoredScope.set(null);

    const patientOID = this.patientOID();
    this.toastService.genericToast(DELETE_SUCCEEDED_HEADER, deleteSucceededMessage(scope.description), 'success');

    if (scope.kind === 'patient') {
      const deletionCount = this.deletionCount();
      this.applyState(emptyRecordDeleteState());
      // Preserved across the reset — it is a running count for this pill's whole life, not view state.
      this.deletionCount.set(deletionCount);
      this.tree.set(null);
      this.details.set(null);
      this.emitState();
      this.deleteSucceeded.emit();
      this.cd.detectChanges();
      return;
    }

    // Keep the node selection so the refetch can restore it; drop the row, whose index is meaningless
    // against a list that is about to be re-read.
    this.selectedRow.set(null);
    this.selectedRowIndex.set(-1);
    this.source.set(this.selectedNodeKey() ? 'tree' : 'none');
    this.details.set(null);
    // Captured fresh off the live tree, not left to whatever `restoredExpandedKeys` happened to hold
    // (which is only ever populated by a pill restore, `applyState`) — `loadTree`'s `reselect: true`
    // branch applies this snapshot after the refetch, so without this the tree would collapse to just
    // the reselected node's ancestor chain on every in-session delete.
    this.restoredExpandedKeys = this.recordTree?.getExpandedKeys() ?? [];
    this.emitState();
    this.deleteSucceeded.emit();
    this.loadTree(patientOID, { reselect: true });
  }

  /**
   * Clears this session's shared merge/delete lock.
   *
   * Public because the **shell** calls it on tab-switch-away and page teardown (D-4). Needs no lock id:
   * the server routine is keyed by session, so a caller can only ever clear its own lock and unlocking
   * a session that holds none is a no-op — which is what makes it safe to call unconditionally.
   *
   * Not routed through `subSink`: this also runs during teardown, and a cancelled release would leave
   * the sibling tabs locked out for the rest of the session.
   */
  releaseSessionLock(): void {
    this.recordDelete.releaseLock().subscribe({
      error: (err) => console.error('Unable to release the record delete session lock', err),
    });
  }

  /**
   * `detectChanges()`, except after teardown.
   *
   * `ViewEncapsulation.None` + manual change detection is this tab's rendering contract, so the delete
   * handlers have to push the view themselves — but those handlers now deliberately outlive the
   * component (CF-034, see {@link performDelete}), and pushing a destroyed view throws. One helper so
   * the two call sites cannot diverge on the guard.
   */
  private syncView(): void {
    if (!this.viewDestroyed) {
      this.cd.detectChanges();
    }
  }

  // ---------------------------------------------------------------------------
  // State plumbing
  // ---------------------------------------------------------------------------

  /** The current state, as the shell persists it. */
  currentState(): RecordDeleteState {
    return {
      patientOID: this.patientOID(),
      patientLabel: this.patientLabel(),
      patientDOB: this.patientDOB(),
      patientMRN: this.patientMRN(),
      patientMrnLabel: this.patientMrnLabel(),
      selectedNodeKey: this.selectedNodeKey(),
      // Read fresh off the tree every time rather than cached: `expandAll`/`collapseAll`/an individual
      // node's own chevron never touch a signal on this component, only `PdmRecordTreeComponent`'s own
      // `nodes()` — this is the one place that state gets pulled into what the shell persists (AB#1766513).
      expandedNodeKeys: this.recordTree?.getExpandedKeys() ?? [],
      // AB#1778083. Persisted now — see `RecordDeleteState.tree`'s own doc for why.
      tree: this.tree(),
      selectedRowIndex: this.selectedRowIndex(),
      source: this.source(),
      // The resolved scope, so the D-3 line and Delete are correct the instant the pill reopens rather
      // than only once the tree refetch lands.
      scope: this.scope().kind === 'none' ? null : this.scope(),
      refusalMessage: this.refusalMessage(),
      deletionCount: this.deletionCount(),
    };
  }

  /**
   * Applies a state snapshot onto the signals.
   *
   * Every field is defensively coerced: the restore path's source is session storage, which is
   * client-writable, and on this screen a tampered `patientOID` or `scope` is a tampered *delete
   * target*. The scope lands in `restoredScope`, never in `selectedNode`/`selectedRow` — those are
   * rebuilt from the refetched server payload, so a hand-edited scope cannot survive a selection.
   *
   * **The scope object is coerced too, not just the scalars around it.** `restoredScope` was previously
   * assigned the persisted object whole, so "every field is defensively coerced" was true of the seven
   * scalars and false of the one composite that actually carries the delete target — including
   * `canDelete`, the flag the refusal matrix tests. `sanitizeDeleteScope` rebuilds it with restrictive
   * defaults; it is exported so it can be tested against a hostile snapshot directly.
   */
  private applyState(state: RecordDeleteState): void {
    this.patientOID.set(Number(state?.patientOID) > 0 ? Number(state.patientOID) : 0);
    this.patientLabel.set(`${state?.patientLabel ?? ''}`);
    this.patientDOB.set(`${state?.patientDOB ?? ''}`);
    this.patientMRN.set(`${state?.patientMRN ?? ''}`);
    this.patientMrnLabel.set(`${state?.patientMrnLabel || 'MRN / ID'}`);
    this.selectedNodeKey.set(`${state?.selectedNodeKey ?? ''}`);
    this.restoredExpandedKeys = Array.isArray(state?.expandedNodeKeys)
      ? state.expandedNodeKeys.map((key) => `${key}`)
      : [];
    // AB#1778083. A malformed/tampered value (not a plain object) falls back to `null` rather than
    // handing something unexpected to `PdmRecordTreeComponent`'s `[tree]` setter — `ngOnInit`'s own
    // `this.tree()` check then takes the refetch path exactly as it would for a genuinely empty cache.
    this.tree.set(
      state?.tree && typeof state.tree === 'object' && !Array.isArray(state.tree) ? state.tree : null
    );
    this.selectedRowIndex.set(Number(state?.selectedRowIndex) >= 0 ? Number(state.selectedRowIndex) : -1);
    this.source.set(
      state?.source === 'tree' || state?.source === 'list' || state?.source === 'none' ? state.source : 'none'
    );
    this.selectedNode.set(null);
    this.selectedRow.set(null);
    this.restoredScope.set(sanitizeDeleteScope(state?.scope));
    this.refusalMessage.set(`${state?.refusalMessage ?? ''}`);
    this.deletionCount.set(Number(state?.deletionCount) > 0 ? Number(state.deletionCount) : 0);
  }

  private emitState(): void {
    this.stateChange.emit(this.currentState());
  }

  // ---------------------------------------------------------------------------
  // Display helpers
  // ---------------------------------------------------------------------------

  /**
   * True when the server substituted the `'<Blocked>'` sentinel for a demographic this user may not see
   * under their privacy profile (CF-025) — same check the sibling tabs' encounter-grid cells use, here
   * for the info card's MRN/ID field. The marker text itself is never rendered.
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
