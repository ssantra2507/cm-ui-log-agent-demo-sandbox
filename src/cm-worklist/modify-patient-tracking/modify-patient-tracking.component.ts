import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
  computed,
  signal,
} from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { TableModule } from 'primeng/table';
import { Subscription, filter, skip, take } from 'rxjs';
import {
  AccessLog,
  AccessLogAction,
  DictFilter,
  DictTerm,
  MidasFunctions,
  ModifyPatientTracking,
  ModifyPatientTrackingPatients,
} from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { FormFooterComponent } from 'src/cm-core/layout/form-footer/form-footer.component';
import { FormHeaderComponent } from 'src/cm-core/layout/form-header/form-header.component';
import { MessageAction, MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { PatientlookupComponent } from 'src/cm-core/modal/patientlookup/patientlookup.component';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunction, CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  ModifyPatientTrackingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import {
  MODIFY_PATIENT_TRACKING_MESSAGES,
  ModifyPatientTrackingStorageEntity,
} from './modify-patient-tracking.model';
import { ModifyPatientTrackingTestIds } from './modify-patient-tracking.testids';

/**
 * System Management > System Management Utilities > Modify Patient Tracking List (`STTL`, legacy
 * `SmarTrackWorklists/PatTrackMod.vb`). Maintains the patient membership of a Patient Tracking rule.
 *
 * Extends `ModuleComponent` (not `OpenComponent`) for dirty tracking, the Modify audit entry, the pill
 * lifecycle and `cleanupPage(lockID)` — but, being patient-less, it does its own init rather than
 * calling the patient-centric `beforeOnInit()`.
 *
 * THE ONE THING TO UNDERSTAND BEFORE CHANGING ANYTHING HERE: the server holds the pending edit.
 * `load()` copies the rule's list into a per-session `^TPO` scratch and locks the rule's LFN in
 * `MIDIC(136,<ruleOID>)`; `addPatient`/`removePatient` mutate that scratch; `save()` commits it and
 * releases the lock; `cancel()` discards it. The grid is a MIRROR of server state, not the source of
 * truth — which is why there is no `FormArray`, why the duplicate check is a server response rather
 * than a client validator, and why every non-save exit path MUST `cancel()` + `cleanupPage(lockID)`.
 */
@Component({
  selector: 'cm-app-modify-patient-tracking',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  // CmCoreModule rather than DictionaryComponent directly: `cm-dictionary` is `standalone: false`
  // (dictionary.component.ts:26), as is `cm-core-patientlookup`, which this form opens via
  // `modalService.show()` and therefore also needs declared in a loaded NgModule.
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CmCoreModule,
    TableModule,
    TooltipModule,
    NgxSpinnerModule,
    FormHeaderComponent,
    FormFooterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modify-patient-tracking.component.html',
  styleUrl: './modify-patient-tracking.component.scss',
})
export class ModifyPatientTrackingComponent
  extends ModuleComponent<ModifyPatientTracking, ModifyPatientTrackingStorageEntity>
  implements OnInit, OnDestroy
{
  readonly testIds = ModifyPatientTrackingTestIds;
  readonly messages = MODIFY_PATIENT_TRACKING_MESSAGES;

  /**
   * Term set and filter read off the legacy source lines, NOT inferred from the field's label
   * (CF-015). `ServerClasses.vb` also carries `PatientTrackingLists_78`, `PatientTrackingRules` and
   * `PatientTrackingList` — three decoys whose names match this screen's domain far better than
   * `SmarTrackRules_136` does. Binding any of them would save an OID that re-resolves blank.
   * Source: `PatTrackMod.vb:116` (`dicRule.Dictionary`) and `:114` (`dicRule.DictFilter`).
   *
   * `[dictionary]` takes the enum's KEY, not its value: `CommonDictionaryComponent` resolves
   * `dictionaryList[this.dictionary]` (`commondictionary.component.ts:562`) to produce `DictNum`, so
   * passing `DictionaryEnum.SmarTrackRules` ('SmarTrackRules_136') indexes to `undefined`, `DictNum`
   * is dropped from the `DictLookupParameters` body, and Cache fails the lookup with
   * "Cache ServerMethod errored". Typed as `keyof typeof DictionaryEnum` so the key is still checked
   * at compile time rather than being a bare string literal like the sibling screens use.
   */
  readonly ruleDictionary: keyof typeof DictionaryEnum = 'SmarTrackRules';
  readonly ruleFilter = DictFilter.ModifyPatientTracking;

  /**
   * No `#define` for Modify Patient Tracking exists in `Midas.WebAPI/wwwroot/help/CareMgmt.h`, so
   * there is no real topic to pass. `cm-form-header` does NOT call `HelpService` itself for a falsy
   * key — it emits `helpRequested` and leaves the index fallback to the consumer, wired below via
   * `onHelpRequested()`. Open question Q9.
   */
  readonly helpDocumentKey = '';

  /** The grid's rows — a plain signal, NOT a `FormArray`. The authoritative list is server-side in
   *  `^TPO`; these rows are read-only display plus the `PatientOID` the Remove action needs (CF-016
   *  does not apply — its absence here is the design, not an omission). */
  readonly rows = signal<ModifyPatientTrackingPatients[]>([]);

  /** Highlights the first row once a rule's list loads. Cosmetic only — Remove is a per-row button,
   *  not selection-based. Never re-targeted on add/remove. */
  readonly selectedRow = signal<ModifyPatientTrackingPatients | null>(null);

  /** Set once a rule's list has actually loaded. Needed SEPARATELY from `LockID` because
   *  `theData.LockID === 0` is ALSO the before-any-rule-is-picked state — gating the lock
   *  announcement on `LockID` alone fires a spurious "record is locked" message on an empty screen
   *  (CF-024, and the form-specific twist the catalog entry cannot know). */
  readonly ruleLoaded = signal(false);

  /** Legacy `BtnToggle` (`PatTrackMod.vb:349-365`): disabled in read-only; otherwise enabled whenever
   *  a rule is loaded. Deliberately NOT disabled on an empty list — legacy exempts Add by name
   *  (`:357`), so an emptied rule can still be repopulated. A `computed()`, never a template getter. */
  readonly canAddPatient = computed(() => this.ruleLoaded() && !this.inquiry());

  /** Row `✕ Remove`. Same `IsReadOnly` branch; no permission component — `PatTrackMod.vb` contains
   *  ZERO `HasFunctionSecurity` calls, so there is no per-button function code to gate on. Bound to
   *  the button's `[disabled]` by hand: `theForm.disable()` cannot reach a button (CF-014). */
  readonly canRemoveRow = computed(() => this.ruleLoaded() && !this.inquiry());

  /** D-7, revised again 2026-10-14 per product confirmation: the Rule field is NEVER disabled —
   *  not for dirtiness (legacy instead made it read-only PERMANENTLY after the first load, `:275`;
   *  superseded 2026-10-13), and now not for lock-forced inquiry mode either (superseding that same
   *  day's revision below). Viewing a rule another session holds must not block switching to a
   *  DIFFERENT, unlocked rule — only the grid/Add/Remove actions stay gated on `inquiry()`
   *  (`canAddPatient`/`canRemoveRow`). Switching rules while edits are staged is still CONFIRMED via
   *  a modal (`confirmSwitchRuleWithUnsavedChanges`), independent of this flag.
   *  ~~Earlier (2026-10-13): disabled only while `this.inquiry()`.~~ Kept as a `computed()` (not a
   *  bare `false`) so the binding sites below stay self-documenting read-only call sites rather than
   *  callers needing to know the flag was retired. */
  readonly ruleFieldDisabled = computed(() => false);

  /** Empty-state split (D-15). Before a rule is picked the body stays blank with NO message — a
   *  "no records" line there reads as "this rule has no patients" when no rule has been chosen. */
  readonly showEmptyMessage = computed(() => this.ruleLoaded() && this.rows().length === 0);

  /**
   * `isInquiryMode` and `theForm.dirty` are plain fields, not signals, so an `OnPush` template
   * reading them through a `computed()` would never see a change. These two mirrors are written from
   * every code path that mutates the underlying state, and the `computed()`s above read the mirrors.
   */
  private readonly inquiry = signal(false);
  private readonly formDirty = signal(false);

  /** The rule the CURRENTLY staged edits belong to — set whenever `loadRule()` succeeds, cleared in
   *  `clearList()`. Needed because `theForm.get('Rule')` cannot be used for this once the Rule field
   *  is no longer disabled while dirty: by the time `onRuleChanged()` sees a dirty form, the control
   *  already holds the NEW selection (the `(changed)` event fires after the value is set), not the
   *  rule the staged edits are actually against. */
  private loadedRule: DictTerm | null = null;

  /** Set only for the "Save Changes" branch of `confirmSwitchRuleWithUnsavedChanges` — the rule to
   *  load once `saveForm()`'s own post-save reload fires, INSTEAD of re-loading the rule it just
   *  saved. `saveForm()` clears it (success or error) so an unrelated plain Save never reads a stale
   *  value. */
  private pendingRuleSwitch: DictTerm | null = null;

  /** `cm-dictionary.writeValue()` (`dictionary.component.ts:146,174-176`) emits `(changed)` based on
   *  its OWN old-vs-new OID check, run EVERY time Angular's forms module calls `writeValue()` —
   *  which happens on every `setValue()`/`patchValue()`, `{emitEvent: false}` or not. `emitEvent`
   *  only suppresses the FormControl's own `valueChanges`/`statusChanges`; it does nothing to the
   *  `ControlValueAccessor` callback the `(changed)` output is wired through. Every programmatic
   *  `setValue()` on the Rule control in this component MUST set this flag first (and clear it
   *  right after), or it re-enters `onRuleChanged()` synchronously — this is exactly how a Save was
   *  re-opening the Unsaved-Changes modal a second time: restoring the control to the previous rule
   *  before saving fired `(changed)` while `formDirty()` was still true. */
  private suppressRuleChangedEvent = false;

  /** At most one armed patient lookup at a time. `patientService.patientLookupDetails` is an
   *  app-wide `BehaviorSubject`, so two live subscriptions both receive one selection. */
  private lookupSubscription: Subscription;

  /** Guards `leavePage()` so Save & close (which already released the lock server-side) and a
   *  second Cancel/pill-close pass do not fire a redundant `cancel()`. */
  private discarded = false;

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: FormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    protected toastService: ToastNotificationService,
    private trackingService: ModifyPatientTrackingService
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      CMFunctionsTree.ModifyPatientTrackingList,
      helpService,
      toastService
    );

    this.formName = 'ModifyPatientTracking';
  }

  /**
   * The screen opens EMPTY — legacy's `Form_Load` fetches nothing (`PatTrackMod.vb:440-452`).
   * Deliberately does NOT call `beforeOnInit()`: that path reads `PatientOID`/`EncounterOID` route
   * params this route does not carry and fetches patient demographics this form has no use for.
   */
  public ngOnInit(): void {
    this.functionCode = (this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions) ?? MidasFunctions.STTL;

    // CF-030 — this template has no `<app-patheader>`, so stale patient context from a prior page
    // would otherwise render the patient banner. Must run before any load.
    this.patientService.clearPatient();

    // theData exists from the start so `theData.LockID` is always a safe read (the base's
    // `cleanupPage`/`leavePage` dereference it unguarded on some paths).
    this.theData = { LockID: 0 } as ModifyPatientTracking;

    const fromStorage = this.getOrInitializePill({
      Name: this.messages.pageTitle,
      Description: '',
      Route: `/modify-patient-tracking/${this.functionCode}`,
      // GetPillKey returns the bare code — ONE pill per session. Load-bearing, not cosmetic: the
      // server-side ^TPO scratch is keyed by SessionID alone, so a second concurrent instance in one
      // session would overwrite the first's staged edits.
      componentKey: this.functionCode,
    });

    // CF-005 — subscribe on BOTH the fresh-launch and the restored-from-storage branch, or closing a
    // RESTORED pill leaves the component mounted. `beforeOnInit()` would have done this; this form
    // does not call it, so it is wired by hand.
    this.subscribeToPillClose();

    // Access-on-load, posted unconditionally on a fresh launch — matching the base's `!fromStorage`
    // rule. Do NOT add an `OID !== 0` gate: this form has no record OID, so such a gate would
    // suppress the Access entry entirely (CF-034).
    if (!fromStorage) {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog, this.functionCode, this.theData);
    }

    if (fromStorage) {
      const stored = this.getStoredData();
      if (stored?.SelectedRule?.OID) {
        this.suppressRuleChangedEvent = true;
        this.theForm.get('Rule').setValue(stored.SelectedRule, { emitEvent: false });
        // Reset on the NEXT microtask, not synchronously here. `cm-dictionary`'s first real
        // `writeValue()` for this brand-new instance (`_value`/`hasBeenInitialized` both start
        // unset) does not fire synchronously from the `setValue()` call above — Angular's
        // `FormControlName` directive only wires up and calls the accessor's initial `writeValue()`
        // once it finishes initializing the `cm-dictionary` view, which happens AFTER this
        // `ngOnInit()` returns. Resetting the flag synchronously closed the suppression window
        // before that real, deferred call ever fired, so `onRuleChanged()` ran for real on every
        // restore and (once `resumeDirtySession()` below had already marked the form dirty)
        // compared the just-restored rule against itself and popped the "switch rule" modal.
        queueMicrotask(() => (this.suppressRuleChangedEvent = false));

        if (stored.isDirty && stored.DataLockID > 0) {
          this.resumeDirtySession(stored);
        } else {
          this.loadRule(stored.SelectedRule, stored.SelectedPatientOID);
        }
      }
    }
  }

  /**
   * Restores a staged-but-unsaved edit session WITHOUT calling `loadRule()` — `load()`'s first-page
   * call (`LastPatientOID=0`, which is every call this client makes) unconditionally re-`LINIT`s the
   * server's `^TPO` scratch from the rule's COMMITTED state (`mmModifyPatTracking.MAC:33-39`), so a
   * re-`GET` here would silently discard the staged add/remove and bring back the original list — the
   * bug this method exists to avoid. The lock itself IS still held (never released on a plain pill
   * switch, see `ngOnDestroy`'s doc comment), so there is nothing to re-acquire: just mirror the rows
   * and lock id this component already had before it was torn down.
   *
   * `this.isDirty` must be set too — this component skips `beforeOnInit()`, the only place that base
   * field normally gets restored, so `ngAfterViewInit()`'s `setFormStatus()` would otherwise silently
   * `markAsPristine()` right after this (AB#1780598). */
  private resumeDirtySession(stored: ModifyPatientTrackingStorageEntity): void {
    this.theData = { LockID: stored.DataLockID } as ModifyPatientTracking;
    this.rows.set(stored.Rows ?? []);
    // Restore whichever row was highlighted before the pill switch, falling back to the first row
    // only if that one is gone (e.g. removed while away) or never stored.
    this.selectedRow.set(
      (stored.SelectedPatientOID != null
        ? this.rows().find((row) => row.PatientOID === stored.SelectedPatientOID)
        : undefined) ??
        this.rows()[0] ??
        null
    );
    this.ruleLoaded.set(true);
    this.loadedRule = stored.SelectedRule;
    this.inquiry.set(false);
    this.isInquiryMode = false;
    this.theForm.enable({ emitEvent: false });
    this.theForm.markAsDirty();
    this.formDirty.set(true);
    this.isDirty = true;
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, true);
  }

  /**
   * Deliberately does NOT cancel the staged `^TPO` scratch or release the lock here. `ngOnDestroy`
   * fires on every router-driven teardown of this component — which, in this pill-based app, is
   * indistinguishable from "the user switched to a different (still-open) pill and intends to come
   * back": `!this.pageCleanup` (true for exactly that case, same flag the base class's own
   * `ngOnDestroy` uses to decide whether to `saveDataToSessionStorage()` for resumption) used to also
   * gate a `discardStagedEdits()` call here, so switching pills while a rule had staged add/remove
   * edits silently cancelled them server-side — the next visit's `loadRule()` then re-GETs the
   * rule's ORIGINAL committed list instead of the edits, which read as "my changes vanished."
   * A real browser/tab close does not even reach this method (Angular tears the runtime down without
   * running `ngOnDestroy`; the base's `pagehide` handler only persists to `sessionStorage`, it never
   * calls this component's `cancel()`), so there was no exit path this safety net actually protected
   * that `leavePage`'s override (Cancel, pill `X`) and `saveForm()` do not already cover. */
  public override ngOnDestroy(): void {
    this.lookupSubscription?.unsubscribe();
    super.ngOnDestroy();
  }

  /**
   * One control. Legacy marks it explicitly NOT mandatory (`MandatoryValidator1.SetMandatory(
   * Me.dicRule, False)`, `PatTrackMod.vb:126`); the target adds a required gate as a `Codebase
   * standard` divergence (D-6) so a Save with no rule is GATED rather than posting `ruleOID = 0`.
   * `Validators.required` is needed ALONGSIDE `dictionaryRequiredValidator()`: the control's initial
   * value is `null`, and that validator's guard only catches a truthy `{ OID: 0 }`, not `null`
   * (AB#1780586 — infinite spinner on Save with no rule picked).
   *
   * `cv.rowRequired()` is deliberately NOT applied to the list — an empty list is a valid, saveable
   * state (`SetMandatory(lvwPatients, False)`, `:168`), and requiring a row would make "clear this
   * rule's population" impossible. There is no free-text control, so `noInvalidCacheCharacters()`
   * has no target, and no `cm-date`, so `dateSyntaxValidator()` has none either.
   */
  protected getReactiveForm(): FormGroup {
    return this.fb.group({
      Rule: [
        null as DictTerm,
        [Validators.required, this.customValidators.dictionaryRequiredValidator()],
      ],
    });
  }

  /** No tabs on this form — `PatTrackMod.vb` declares no `TabControl`, so there is no `TabHeaders`
   *  enum and nothing for `processInvalidSave` to navigate to. */
  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: {} };
  }

  /** Nothing to normalise before a save: the payload is three integers and the server already holds
   *  the list. There is no array on `theData` to strip empty rows from. */
  protected cleanUpForm(): void {
    return;
  }

  protected getDataToStore(): ModifyPatientTrackingStorageEntity {
    // `Rows` is only ever READ BACK on the dirty-restore path (`resumeDirtySession`) — see the model
    // file's comment for why a plain re-`GET` can't be used to resume a staged edit session.
    return {
      Title: this.messages.pageTitle,
      SelectedRule: this.theForm?.get('Rule')?.value,
      Rows: this.rows(),
      SelectedPatientOID: this.selectedRow()?.PatientOID,
    } as ModifyPatientTrackingStorageEntity;
  }

  protected override assignDataFromStorage(storedData: ModifyPatientTrackingStorageEntity): void {
    if (storedData?.SelectedRule) {
      this.theForm?.get('Rule')?.setValue(storedData.SelectedRule, { emitEvent: false });
    }
  }

  /** The only entry point to a data load — legacy `dicRule_Validated` (`PatTrackMod.vb:420-438`).
   *
   *  D-7, revised 2026-10-13 per product confirmation: the Rule field is NEVER disabled for
   *  dirtiness, so this handler can now fire mid-edit. Branches on `formDirty()`:
   *  - **Clean** — reset the Rule control's own interaction-dirty noise SYNCHRONOUSLY, before
   *    anything async. Picking a value marks `theForm` dirty on its own (ordinary reactive-forms
   *    behaviour on user interaction), and `ModuleComponent.ngDoCheck()` (`modulecomponent.ts:366-370`)
   *    latches the pill dirty the instant it sees that — it never un-latches on its own. Resetting
   *    here, before Angular's change-detection cycle for this event runs, means `ngDoCheck` never
   *    observes `theForm.dirty === true` at all, so the pill never flashes dirty for a plain
   *    rule pick.
   *  - **Dirty** — do NOT touch pristine/dirty state here (that would erase the genuine staged
   *    edits' dirty flag via `FormGroup._updatePristine`'s children-only recompute). The dropdown
   *    must NOT visibly show the new selection while the modal is pending a decision — it already
   *    does, because `cm-dictionary` emits `(changed)` AFTER its own value is set, so the UI has
   *    already flipped to `newRule` by the time this handler runs. Revert it to `this.loadedRule`
   *    (the rule the staged edits are actually against) immediately, synchronously, BEFORE opening
   *    the modal, so the field reads correctly for the entire time the user is deciding. Each modal
   *    outcome then re-commits to whichever rule it resolves to (Cancel: stays reverted; Discard/Save:
   *    `loadRule()`'s own success handler sets the control forward to `newRule` once it actually
   *    loads — see that method).
   *
   *  Guarded by `suppressRuleChangedEvent` — see that field's doc comment. Every programmatic
   *  `setValue()` this component makes on the Rule control re-enters here synchronously unless the
   *  caller set the flag first; without this check, restoring the control's value (the revert below,
   *  Cancel's own revert, the Save-Changes rule switch, the storage-restore branch in `ngOnInit`)
   *  would each run the whole dirty/clean decision tree again on a value the user never picked. */
  public onRuleChanged(): void {
    if (this.suppressRuleChangedEvent) {
      return;
    }

    const newRule: DictTerm = this.theForm.get('Rule')?.value;

    if (this.formDirty()) {
      const previousRule = this.loadedRule;
      this.suppressRuleChangedEvent = true;
      this.theForm.get('Rule')?.setValue(previousRule ?? null, { emitEvent: false });
      this.suppressRuleChangedEvent = false;
      this.cd.markForCheck();

      this.confirmSwitchRuleWithUnsavedChanges(previousRule, newRule);
      return;
    }

    this.theForm.markAsPristine();
    this.formDirty.set(false);
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);

    if (!newRule?.OID) {
      this.clearList();
      return;
    }

    // D-7: switching rules must discard the previous rule's scratch and release its lock FIRST.
    if (this.ruleLoaded() && this.theData?.LockID > 0) {
      this.cancelCurrentRuleThenLoad(newRule);
      return;
    }

    this.loadRule(newRule);
  }

  /** Cancels the currently-loaded rule's `^TPO` scratch and releases its lock, then loads `newRule`.
   *  Shared by the clean D-7 switch (`onRuleChanged`) and the dirty "Discard Changes" branch
   *  (`switchRuleDiscardingChanges`) — both are the same sequence, just reached with a different
   *  starting dirty state. */
  private cancelCurrentRuleThenLoad(newRule: DictTerm): void {
    const previousLockId = this.theData?.LockID ?? 0;
    this.subSink.sink = this.trackingService.cancel().subscribe({
      next: () => {
        this.cleanupLockOnly(previousLockId);
        this.loadRule(newRule);
      },
      error: () => {
        this.cleanupLockOnly(previousLockId);
        this.loadRule(newRule);
      },
    });
  }

  /** The product-confirmed modal for picking a different Rule while edits are staged — same
   *  three-button shape as `ModuleComponent.cancelForm()`'s "Unsaved Changes" modal
   *  (`modulecomponent.ts:960-977`), scoped to switching rules rather than leaving the page. */
  private confirmSwitchRuleWithUnsavedChanges(previousRule: DictTerm | null, newRule: DictTerm): void {
    const subscription = this.openMessage(
      this.messages.unsavedChangesTitle,
      this.messages.unsavedChangesRuleSwitchMessage,
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
        {
          text: 'Discard Changes',
          value: 'Discard',
          buttonType: MessageButtonType.secondary,
          action: MessageAction.save,
        },
        { text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save },
      ]
    )?.subscribe(() => {
      subscription?.unsubscribe();
      const choice = this.messageRef?.content?.value;
      if (choice === 'Save' && previousRule) {
        this.switchRuleSavingChanges(newRule);
      } else if (choice === 'Discard') {
        this.switchRuleDiscardingChanges(newRule);
      } else {
        // Cancel — the dropdown was already reverted to `previousRule` BEFORE this modal opened
        // (`onRuleChanged`'s dirty branch), so there is nothing left to undo. Repeated here anyway,
        // guarded the same way, as cheap insurance against anything re-dirtying the control value
        // between then and now. Nothing else changes: the form stays exactly as dirty as it was.
        this.suppressRuleChangedEvent = true;
        this.theForm.get('Rule')?.setValue(previousRule ?? null, { emitEvent: false });
        this.suppressRuleChangedEvent = false;
        this.cd.markForCheck();
      }
    });
  }

  private switchRuleDiscardingChanges(newRule: DictTerm): void {
    this.theForm.markAsPristine();
    this.formDirty.set(false);
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    this.cancelCurrentRuleThenLoad(newRule);
  }

  /** `saveForm()` reads the Rule control's CURRENT value to decide which rule to save against — and
   *  the control already shows `previousRule` by the time this runs (`onRuleChanged`'s dirty branch
   *  reverted it before the modal ever opened), so nothing further needs setting here. Just queue
   *  the real destination for `saveForm()`'s own post-save reload to pick up (`loadRule()`'s success
   *  handler then advances the control to `newRule`) instead of re-loading the rule it just saved. */
  private switchRuleSavingChanges(newRule: DictTerm): void {
    this.pendingRuleSwitch = newRule;
    this.saveForm(false);
  }

  /** Add Patient — legacy `btnAddPatient_Click` (`PatTrackMod.vb:370-418`).
   *  The modal is REUSED, not cloned, so CF-025's DTO→row `IsSecured` drop cannot occur: there is no
   *  new patient row type here and the modal's own `hasSecurityForPatient` gate on
   *  `okButtonDisabled()` stays intact. */
  public addPatient(): void {
    if (!this.canAddPatient()) {
      return;
    }

    // At most one armed lookup — `patientLookupDetails` is app-wide, and two live subscriptions both
    // receive a single selection.
    this.lookupSubscription?.unsubscribe();

    // FunctionCode 'CMDL' + ClickAction 'reportEncounterLookup' is what makes `okButtonFunction()`
    // take the `openPatientLookupDocumentUtility()` branch — push the selection onto
    // `patientLookupDetails` instead of NAVIGATING AWAY (which would abandon the staged ^TPO edits).
    // 'CMDL' not 'STTL' deliberately: the modal runs its own patient-level security check against
    // whatever code it is handed, and STTL is system-level with nothing for that check to succeed
    // against — the same reason legacy forces `PtFuncInfo.Level = FunctionLevel.Patient` on a
    // `FunctionInfo("STTL")` (`:379-383`). STTL's own gate is the endpoint `[RequiredPermissions]`.
    // FormLevel 'Patient' because legacy disallows adding encounters/episodes (`:376-378`) and only
    // `rtnPt.PatientOID` is used.
    const cmFunction: CMFunction = {
      FunctionCode: 'CMDL' as MidasFunctions,
      ClickAction: 'reportEncounterLookup',
      DisplayName: 'Patient',
      LookupOptions: {
        LookupTitle: 'Add Patient',
        FormLevel: 'Patient',
        ReadOnly: true,
        HideOptionOnlyFieldsWithData: true,
      },
    };

    const modalRef = this.modalService.show(
      PatientlookupComponent,
      Utilities.getModalOptions<PatientlookupComponent>({ cmFunction }, 'patient-lookup-modal')
    );

    // skip(1) steps over the BehaviorSubject's replayed current value; take(1) disarms on the first
    // real selection so a cancelled modal leaves nothing live and a later unrelated lookup cannot
    // deliver here. Scoped to THIS modal ref rather than the shared `modalService.onHidden`.
    this.lookupSubscription = this.patientService.patientLookupDetails
      .pipe(
        skip(1),
        filter((details) => !!(details?.OID || details?.Name)),
        take(1)
      )
      .subscribe((details) => this.stagePatient(details?.OID ?? 0));
    this.subSink.sink = this.lookupSubscription;

    this.subSink.sink = modalRef.onHidden?.pipe(take(1)).subscribe(() => {
      this.cd.markForCheck();
    });
  }

  /** Row Actions > `✕ Remove` — legacy `btnRemovePatient_Click` (`PatTrackMod.vb:455-491`). No
   *  confirmation prompt: legacy has none (D-3/D-4 carry the label forward, not a new modal). */
  public removeRow(row: ModifyPatientTrackingPatients): void {
    if (!this.canRemoveRow() || !row?.PatientOID) {
      return;
    }
    this.subSink.sink = this.trackingService.removePatient(row.PatientOID).subscribe({
      next: () => {
        this.rows.update((current) => current.filter((item) => item.PatientOID !== row.PatientOID));
        this.markDirty();
        this.cd.markForCheck();
      },
      error: (err) => this.handleError(err, 'Unable to remove the patient from this rule.'),
    });
  }

  /** `cm-form-footer` emits `true` = Save & close, `false` = Save, `null` = a split-button option
   *  (there is no split button here). */
  public onSave(saveAndClose: boolean | null): void {
    if (saveAndClose === null) {
      return;
    }
    this.saveForm(saveAndClose);
  }

  public saveForm(saveAndClose: boolean = false): void {
    // Group validators must RUN before `.valid` is read.
    updateFormValidity(this.theForm);
    if (!this.theForm.valid) {
      // ONE validation scope — no row grid, so exactly one call (CF-001: the error must also render,
      // which the template does via `validationError(...)` gated on `submittedInvalid`).
      this.processInvalidSave({});
      this.toastService.genericToast(this.messages.noRuleTitle, this.messages.noRuleMessage, 'error');
      this.cd.markForCheck();
      return;
    }

    const rule: DictTerm = this.theForm.get('Rule')?.value;
    const lockID: number = this.theData?.LockID ?? 0;
    // AB#1778958: a save after a dirty close left closeEvent 'Cancel', which turned the Modify log into a close
    this.closeEvent = 'Save';
    this.saveClicked = true;
    this.cleanUpForm();

    // CF-034 — post the audit entry BEFORE the save call, not inside its response handler: Save &
    // close's `router.navigate()` destroys the component, `ngOnDestroy` unsubscribes `subSink`, and an
    // in-flight audit POST is cancelled. `logAccessOnSave` would choose Create for an OID-less record;
    // this form CREATES NOTHING (the rule already exists), so Modify is posted explicitly instead.
    this.accessLogAdd(AccessLogAction.Modify, this.accessLog, this.functionCode, this.theData);
    this.afterAccessLoggedSave(AccessLogAction.Modify);

    this.subSink.sink = this.trackingService.save(rule?.OID ?? 0, lockID).subscribe({
      next: (result) => {
        this.saveClicked = false;

        // Q4 — inspect the result. Legacy discards it (`:226`) and so can never report a server-side
        // refusal. The failure representation is unverified, so the safe reading is
        // "non-empty => surface it and do NOT treat the save as successful".
        if (result) {
          this.toastService.ErrorToast('Unable to save', String(result));
          this.pendingRuleSwitch = null;
          this.cd.markForCheck();
          return;
        }

        // `ModifyPatTrackSet` releases the lock server-side (`:225` "unlocking is done here"), so zero
        // the id BEFORE `afterSuccessfulSave` or `cleanupPage` attempts a second release (Q3).
        this.theData.LockID = 0;
        this.discarded = true;
        this.theForm.markAsPristine();
        this.formDirty.set(false);
        this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
        this.submittedInvalid = false;

        // CF-004 — the 4th argument must be passed explicitly, or `undefined !== null` suppresses the
        // success toast. `noAccessLog = true` because the Modify entry was already posted above.
        this.afterSuccessfulSave(true, !saveAndClose, false, null);

        if (!saveAndClose) {
          // D-13 / Q1 — a plain Save leaves ^TPO consumed and the lock released while the form stays
          // open. Re-GET to re-stage and re-acquire, so a second Save cannot commit a partial list.
          // `pendingRuleSwitch` (set only by `switchRuleSavingChanges`) takes priority over `rule`
          // itself: a "Save Changes" rule switch has already saved `rule` and must now land on the
          // NEW rule the user actually picked, not re-load the one it just saved.
          const nextRule = this.pendingRuleSwitch ?? rule;
          this.pendingRuleSwitch = null;
          this.ruleLoaded.set(false);
          this.loadRule(nextRule);
        }
        this.cd.markForCheck();
      },
      error: (err) => {
        this.saveClicked = false;
        this.pendingRuleSwitch = null;
        this.handleError(err, 'Unable to save the patient tracking list.');
        this.cd.markForCheck();
      },
    });
  }

  /**
   * Every non-save exit path funnels here — Cancel, pill "X" and the unsaved-changes Discard branch
   * all reach `ModuleComponent.cancelForm()` → `leavePage()`.
   *
   * `cancel()` discards the `^TPO` scratch; `super.leavePage()` then calls
   * `cleanupPage(theData.LockID)` **with** the lockId (the arg is optional, so a bare call compiles
   * and orphans the rule's lock — CF-008's secondary effect). The navigation is deliberately deferred
   * until the Kill has completed: firing both at once lets `ngOnDestroy`'s `subSink.unsubscribe()`
   * cancel the in-flight Kill, which is the CF-034 race in a different costume.
   */
  public override leavePage(theData: ModifyPatientTracking, accessLog: AccessLog): void {
    if (this.discarded || !(theData?.LockID > 0)) {
      super.leavePage(theData, accessLog);
      return;
    }
    this.discarded = true;
    // Not registered on subSink on purpose — see the comment above.
    this.trackingService.cancel().subscribe({
      next: () => super.leavePage(theData, accessLog),
      error: () => super.leavePage(theData, accessLog),
    });
  }

  /**
   * `cm-form-header` only calls `HelpService` itself when `helpDocumentKey` is truthy — with an
   * empty key (see the field above) it emits `helpRequested` instead and leaves the open-the-index
   * fallback to the consumer. This form never wired that output, so Help was a dead click.
   * `loadHelpDocument('')` resolves to `HelpService.navigatetoHelpDoc('')`, which opens the help
   * index for a falsy topic.
   */
  protected onHelpRequested(): void {
    this.helpService.loadHelpDocument('');
  }

  /**
   * CF-024 mechanism 3 — this override is what actually puts `LockMessage` in front of the user.
   * `setInquiryMode` forces read-only from `LockID === 0` alone and NEVER reads `LockMessage`, where
   * legacy's `HandleLockInfo` (`PatTrackMod.vb:290`) shows it unconditionally.
   *
   * The base implementation is unusable here for a specific reason: it derives `isNewEntry` from
   * `!formdata?.OID`, and `ModifyPatientTracking` has **no** `OID` member at all — so the base would
   * always take the new-entry branch, withhold "Open as Read-Only" and tell the user "Data cannot be
   * entered at this time." This form has no new-entry concept; a contended rule is simply shown
   * read-only, so the override offers Cancel (leave) and Open as Read-Only (stay).
   */
  protected override showRecordLockedOnLoadMessage(formdata: ModifyPatientTracking): void {
    const lockMessage = formdata?.LockMessage;
    if (!lockMessage) {
      // Read-only for a reason other than lock contention, or no message supplied — nothing to report.
      return;
    }

    const subscription = this.openMessage(
      this.messages.lockedTitle,
      `${lockMessage} ${this.messages.lockedReadOnlySuffix}`,
      MessageIcon.warning,
      [
        { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        {
          text: 'Open as Read-Only',
          value: 'oaro',
          buttonType: MessageButtonType.primary,
          action: MessageAction.save,
        },
      ]
    )?.subscribe(() => {
      subscription?.unsubscribe();
      if (this.messageRef?.content?.value !== 'oaro') {
        this.leavePage(this.theData, this.accessLog);
      }
    });
  }

  private loadRule(rule: DictTerm, restoreSelectedOID?: number): void {
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.subSink.sink = this.trackingService.load(rule.OID).subscribe({
      next: (data) => {
        this.spinner.hide();
        this.theData = data ?? ({ LockID: 0 } as ModifyPatientTracking);
        // Legacy sorts ascending by Name once, after all rows load (`PatTrackMod.vb:311-315`,
        // `lvwPatients.Sorting = SortOrder.Ascending` on the primary/Name column) and never
        // re-sorts afterward — newly added patients are appended, not re-sorted into place (see
        // `stagePatient()` below). Replicate the initial pass here; the API itself returns rows
        // in server/unsorted order.
        this.rows.set([...(this.theData.Patients ?? [])].sort((a, b) => (a?.Name ?? '').localeCompare(b?.Name ?? '')));
        // A pill-switch restore passes the row that was highlighted before switching away; every
        // other caller (fresh pick, rule switch) has no prior selection to restore, so defaults to
        // the first row.
        this.selectedRow.set(
          (restoreSelectedOID != null ? this.rows().find((row) => row.PatientOID === restoreSelectedOID) : undefined) ??
            this.rows()[0] ??
            null
        );
        this.ruleLoaded.set(true);
        this.loadedRule = rule;
        this.discarded = false;

        // Guarantee the dropdown's displayed value always matches what actually loaded, regardless
        // of what it showed before this call. Covers every caller uniformly: the dirty "Discard
        // Changes"/"Save Changes" branches deliberately leave the control on the PREVIOUS rule while
        // their own async work runs (so it never shows `newRule` until this load actually succeeds —
        // see `onRuleChanged`'s dirty branch), and this is where it finally advances. A no-op
        // (`tChanged` false, no re-emit) for every other caller, which already shows `rule`.
        this.suppressRuleChangedEvent = true;
        this.theForm.get('Rule')?.setValue(rule, { emitEvent: false });
        this.suppressRuleChangedEvent = false;

        // Gate on "a rule WAS selected AND LockID is 0", never on LockID alone: 0 is also the
        // before-any-rule-is-picked state, and gating on it alone fires a spurious locked-record
        // modal on an empty screen (CF-024, form-specific twist).
        const locked = !this.theData.LockID;

        // `setInquiryMode()` (`modulecomponent.ts:641-694`) ALREADY calls the polymorphic
        // `showRecordLockedOnLoadMessage(formdata)` itself when it derives the same "LockID === 0"
        // condition as `locked` above (`modulecomponent.ts:688-690`). Calling it again below used to
        // double-fire the modal: `openMessage()` (`modulecomponent.ts:821-838`) assigns a single
        // shared `this.messageRef` and returns the shared `this.modalService.onHide` emitter, so a
        // second `modalService.show()` in the same tick stomped the first modal's reference before
        // its subscription ever resolved. Do not re-add the explicit call below.
        //
        // The 5th arg (`footerName`) MUST be passed explicitly here: `STTL` has no inquiry sibling
        // (this form's own `ruleFilter`/`ruleDictionary` doc comment), so `inquirycode` is `undefined`
        // on purpose. Left to its default, `setInquiryMode()`'s `if (!footerName)` branch
        // (`modulecomponent.ts:673-679`) calls `getFavoriteListDataForItem(undefined)`, which returns
        // `null` (no `FunctionCode` matches `undefined`), and `null.DisplayName` throws — synchronously,
        // INSIDE this `next` handler. That exception was swallowing everything after this call in one
        // shot: the Rule-dropdown re-enable below AND `setInquiryMode()`'s own
        // `showRecordLockedOnLoadMessage()` call (which sits even later in its method body, after the
        // crash point) never ran. This was the actual cause of both symptoms — not the double-call
        // alone.
        this.setInquiryMode(
          this.theData,
          undefined,
          this.functionCode,
          this.theForm,
          `${this.messages.pageTitle} - Read-Only`
        );

        if (locked) {
          this.inquiry.set(true);
          this.isInquiryMode = true;
          // Re-enable Rule after setInquiryMode() disables it — lock-forced read-only must still allow switching rules.
          this.theForm.get('Rule')?.enable({ emitEvent: false });
        } else {
          this.inquiry.set(false);
          this.isInquiryMode = false;
          this.theForm.enable({ emitEvent: false });
          // Clear the `- Read-Only` pill suffix setInquiryMode() leaves behind, or it suppresses the pill's dirty indicator.
          this.updateMyFooter({ name: this.messages.pageTitle });
        }

        // Legacy `ResetFormButtons` (`:431`): a freshly-loaded form must NOT be dirty — otherwise
        // closing prompts "SAVE? yes/no/cancel". `markAsPristine()` alone is not enough:
        // `ModuleComponent.ngDoCheck()` (`modulecomponent.ts:366-370`) only ever LATCHES the pill
        // dirty from `theForm.dirty`, never un-latches it, so the pill flag needs clearing
        // explicitly too, same as `support-services-entry.component.ts:276`. Defense-in-depth here —
        // the clean path in `onRuleChanged()` already resets both before this GET even starts; this
        // covers the dirty "Discard Changes" path (`switchRuleDiscardingChanges`), the storage-restore
        // branch, and belt-and-suspenders for everything else that reaches `loadRule()`.
        this.theForm.markAsPristine();
        this.formDirty.set(false);
        this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
        this.cd.markForCheck();
      },
      error: (err) => {
        // Legacy leaves the form stranded here (`:344-346` only reports, and `dicRule` is already
        // read-only). Do better: clear state so the user can retry with another rule.
        this.spinner.hide();
        this.clearList();
        this.handleError(err, 'Unable to load the patient list for this rule.');
        this.cd.markForCheck();
      },
    });
  }

  private stagePatient(patientOID: number): void {
    if (!patientOID) {
      return;
    }
    this.subSink.sink = this.trackingService.addPatient(patientOID).subscribe({
      next: (res) => {
        // The duplicate check is SERVER-SIDE and the message text is the SERVER'S (`:390-395`).
        // A rejected duplicate adds no row and must leave the form CLEAN — do not mark dirty here.
        // Do not pre-check against `this.rows()`: another session may have added the patient to the
        // same rule, and a stale local comparison would diverge from Cache's own answer.
        if (res?.AlreadyOnList) {
          this.toastService.genericToast(res.AlreadyOnList, '', 'warning');
          this.cd.markForCheck();
          return;
        }
        // Display values come from the ADD response, not from the lookup result (`:396-399`), and the
        // row is appended at the end rather than re-sorted into position — legacy appends after its
        // single ascending pass.
        const added = res?.Patients?.[0];
        if (added) {
          this.rows.update((current) => [...current, added]);
        }
        this.markDirty();
        this.cd.markForCheck();
      },
      error: (err) => this.handleError(err, 'Unable to add the patient to this rule.'),
    });
  }

  /** Legacy `MakeFormDirty` (`:409`, `:467`) — also disables the Rule field (D-7). */
  private markDirty(): void {
    this.theForm.markAsDirty();
    this.formDirty.set(true);
  }

  /** Releases a lock without the rest of `cleanupPage`'s teardown (which closes the pill and clears
   *  the patient). Used by the D-7 rule switch, where the screen stays open. */
  private cleanupLockOnly(lockId: number): void {
    if (lockId > 0) {
      this.lockingService.removeLock(lockId);
    }
    this.theData.LockID = 0;
  }

  /** PrimeNG emits null/undefined on a deselect (re-clicking the already-selected row); ignore that
   *  instead of clearing the highlight. */
  onSelectionChange(row: ModifyPatientTrackingPatients | null | undefined): void {
    if (row != null) {
      this.selectedRow.set(row);
    }
  }

  private clearList(): void {
    this.rows.set([]);
    this.selectedRow.set(null);
    this.ruleLoaded.set(false);
    this.theData = { LockID: 0 } as ModifyPatientTracking;
    this.loadedRule = null;
    this.pendingRuleSwitch = null;
    this.inquiry.set(false);
    this.isInquiryMode = false;
    this.theForm.enable({ emitEvent: false });
    this.theForm.markAsPristine();
    this.formDirty.set(false);
    // Same pill-latch reset as `loadRule()` — clearing the Rule field (OID 0) also dirties
    // `theForm` synchronously, ahead of this handler.
    this.openItemsService?.setItemIsDirty(this.footerItemIndex, false);
    // Same `- Read-Only` suffix reset as `loadRule()`'s unlocked branch — clearing the Rule selection
    // can follow a locked rule too, and the stale suffix would otherwise keep suppressing the pill's
    // dirty icon for the rest of the session.
    this.updateMyFooter({ name: this.messages.pageTitle });
  }

  private subscribeToPillClose(): void {
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm(this.theForm, this.theData, this.accessLog, event.closeDirtyForm);
      }
    });
  }
}
