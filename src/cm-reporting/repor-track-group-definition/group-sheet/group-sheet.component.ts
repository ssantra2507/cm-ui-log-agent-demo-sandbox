import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  output,
  signal,
  input,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { take } from 'rxjs';
import {
  AbstractControl,
  FormsModule,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictDisplayFields, DictTerm, MidasFunctions } from 'projects/cm-midas-api';
import { DictFilter } from 'projects/cm-midas-api/model/dictFilter';
import { DictSearchIndices } from 'projects/cm-midas-api/model/dictSearchIndices';
import { ReporTrackGroupItem } from 'projects/cm-midas-api/model/reporTrackGroupItem';
import { ReporTrackGroupItemList } from 'projects/cm-midas-api/model/reporTrackGroupItemList';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { constantRDE } from 'src/cm-core/classes/constant';
import { DictionaryConfigs, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { NgxSpinnerService } from 'ngx-spinner';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/** What the parent hands the Sheet when it opens. */
export interface GroupSheetData {
  mode: 'create' | 'edit';
  group: ReporTrackGroupItemList | null;
  /**
   * In-progress values restored from session storage (AB#1722252 issue 2).
   *
   * Present only on a pill restore. When set it is applied AFTER `group`, so the user's unsaved edits win
   * over the persisted record — which is the whole point of restoring. `group` is still needed alongside
   * it because `restorePreviousFunction` and `documentsDirty` both read `data().group` as the baseline.
   */
  restoredState?: GroupSheetState | null;
}

/**
 * The Sheet's own state, round-tripped through the parent's pill session storage.
 *
 * Plain data only — it goes through `JSON.stringify`, so no signals, controls or class instances.
 */
export interface GroupSheetState {
  groupName: string;
  functionTerm: DictTermItem | null;
  focusTerm: DictTermItem | null;
  functionCode: string;
  documents: ReporTrackGroupItem[];
  /** Preserved so a restored Sheet still shows the errors the user had already triggered. */
  submittedInvalid: boolean;
  documentsError: string;
  /**
   * The duplicate-Name message, carried across the round-trip for the same reason `documentsError` is
   * (AB#1735799). It cannot be re-derived on restore — the check is a server call keyed off a blur that
   * the restore does not replay — so a message not carried here is a message silently lost.
   */
  nameDuplicateError: string;
  /** Whether the user had unsaved edits, so the restored pill keeps its dirty badge. */
  isDirty: boolean;
}

/**
 * Create / edit Sheet for a ReporTrack report group.
 *
 * Legacy source: `SQLReporting/ReporTrackGroupDefn.vb`. One reactive form (Name, Function, Focus) plus
 * the document collection, which is held as a signal and validated as a collection rather than a form
 * array — the rows are add/remove only, never individually editable, so the collapsed-row grid
 * contract does not arise here.
 */
// `standalone` is omitted — default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-group-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './group-sheet.component.html',
  styleUrl: './group-sheet.component.scss',
})
export class GroupSheetComponent {
  readonly data = input<GroupSheetData | null>(null);
  readonly closed = output<void>();
  readonly saved = output<void>();
  /**
   * Unsaved-changes state, for the footer pill's save badge (AB#1722252 issue 1).
   *
   * The badge is driven by the open-item's `isDirty` prop, which only the pill-owning parent can write —
   * and the editable form lives here, not there. `ModuleComponent` would have fed the prop automatically
   * (`modulecomponent.ts`:1904); this screen extends `OpenComponent`, which assigns no common flags
   * (`opencomponent.ts`:238-240), so the signal has to be carried up explicitly.
   */
  readonly dirtyChanged = output<boolean>();
  /**
   * Emitted whenever something worth persisting changes, so the parent always holds a current copy.
   *
   * Pushed rather than pulled at destroy time: the parent's `ngOnDestroy` can run before this child's, so
   * a `viewChild` read from there is not reliable. Same reasoning as
   * `scheduled-report-maintenance.component.ts`:103-110.
   */
  readonly stateChanged = output<GroupSheetState>();

  private formBuilder = inject(UntypedFormBuilder);
  private reportingService = inject(ReportingService);
  private modalService = inject(BsModalService);
  private toastService = inject(ToastNotificationService);
  // The overlay `<ngx-spinner>` element lives in the parent list template, but the service is
  // root-provided, so the Sheet raises the same full-screen mask rather than owning a second one.
  private spinner = inject(NgxSpinnerService);

  // Every subscribe below fires from an event handler, outside the injection context, so the
  // `DestroyRef` is captured here and passed to `takeUntilDestroyed` explicitly.
  private destroyRef = inject(DestroyRef);
  private customValidators = new CMValidators();

  /**
   * The field values as last seeded, i.e. what "no unsaved changes" looks like. `isDirty` compares against
   * this instead of `theForm.dirty` — see `isDirty` for why the control flag cannot be trusted here.
   */
  private pristineValues: { groupName: string; functionName: string; focusOID: number } | null = null;

  /**
   * Set when a pill restore brought back edits that were unsaved when the user navigated away.
   *
   * The restored values become the new comparison baseline (there is nothing else to compare them to —
   * the record they diverge from is not re-fetched field by field), so the dirty state has to be carried
   * across the round-trip as a flag rather than re-derived. Cleared on save and on any fresh seed.
   */
  private restoredDirty = false;

  /**
   * Set while a seed is in flight, to stop `valueChanges` publishing a half-seeded state.
   *
   * `cm-dictionary`'s ControlValueAccessor propagates the value it is handed back through its own
   * `onChange`, so a `patchValue(..., { emitEvent: false })` still produces `valueChanges` emissions —
   * *during* the patch, one per dictionary control, before the seeding method can record its baseline.
   * Those emissions compared the incoming values against the previous record's baseline and reported a
   * plain load as dirty. Each seeding path clears the flag and publishes exactly once when it is done.
   */
  private seeding = false;

  /**
   * Dictionary names for `cm-dictionary`.
   *
   * The control resolves its `dictionary` input as `DictionaryEnum[value]`
   * (`commondictionary.component.ts`:533, `dictionary.component.ts`:330), so the input must be the enum
   * **KEY**, not the enum value — which is why every other caller in the repo passes a key literal
   * (`dictionary="FocusCriteriaDefn"`). Passing `DictionaryEnum.FocusCriteriaDefn` sent
   * `'FocusCriteriaDefn_27'`, and `DictionaryEnum['FocusCriteriaDefn_27']` is `undefined` — a lookup
   * with no dictionary number, which returns nothing and reports no error. Typed as
   * `keyof typeof DictionaryEnum` so a mistyped key still fails the build, which is what indexing the
   * enum was meant to buy.
   */
  readonly functionDictionary: keyof typeof DictionaryEnum = 'DocumentGroupFunctions';
  readonly focusDictionary: keyof typeof DictionaryEnum = 'FocusCriteriaDefn';
  readonly focusFilter: DictFilter = 'FocusLookup';
  /** Legacy `dicFocus.DictSearchIndices = Name` (`ReporTrackGroupDefn.designer.vb`:286). */
  readonly focusSearchIndices: DictSearchIndices = 'Name';
  readonly rtgdFunctionCode = MidasFunctions.RTGD;

  /**
   * Legacy overrides the designer's `DefaultValue` for the Function lookup at form load
   * (`ReporTrackGroupDefn.vb`:72 `dicFunction.DictDisplayFields = Name`). A function is a name-only term,
   * so the service default `DefaultValue` (`dictionary.service.ts`:70) asked Cache for a `Code` column
   * that carries nothing and headed the name "Description".
   *
   * Not applied to Focus: `FocusCriteriaDefn` is not a real Cache dictionary and the lookup modal already
   * forces `TypeName` for it (`dictlookup.component.ts`:396), which is the same fix by another route.
   */
  readonly functionDisplayFields = DictDisplayFields.Name;

  /**
   * Display-only OID for the loaded Function term.
   *
   * Legacy stores a group's function as a NAME only (`ReporTrack_GroupItemList.FunctionName`;
   * `ServerClasses.vb`:5921) and sets `dicFunction.Text` with `dicFunction.OID` left at 0
   * (`dicName_Validated`:283) — a WinForms lookup renders text without an OID. `cm-dictionary` cannot:
   * its value setter rewrites any term with `OID === 0` to the empty term
   * (`dictionary.component.ts`:129-134), so patching `{ OID: 0, Name: functionName }` cleared the field
   * and edit mode showed a blank Function. A non-zero sentinel is what makes the loaded name render;
   * it is never persisted — the save payload reads `functionTerm.Name` and the resolved `functionCode`,
   * never this OID.
   */
  private static readonly FUNCTION_DISPLAY_OID = -1;

  /**
   * Suppresses `onFunctionChanged` for a Function write this component made itself.
   *
   * `cm-dictionary`'s `changed` output is NOT gated by Angular's `emitEvent` — the control emits from its
   * own value setter (`dictionary.component.ts`:159-167), so `patchValue(..., { emitEvent: false })`
   * silences `valueChanges` and nothing else. Its one guard against emitting on a first programmatic
   * write cannot fire either: `if (!this.hasBeenInitialized && !this._value)` tests `_value` *after*
   * line 143 has already assigned it, so `_value` is never falsy there and any write whose OID differs
   * emits `changed`.
   *
   * The consequence was a Change Function confirm the moment an existing group was opened: loading the
   * group patches `functionTerm` with the display sentinel above, the control emitted `changed`,
   * `onFunctionChanged()` saw the group's own rows and asked whether to discard them — a destructive
   * prompt for something the user never did. Cancel then re-patched the same term and asked again.
   *
   * Guarding here rather than fixing the setter's guard: that broken condition is years old and every
   * other `cm-dictionary` caller in the repo has been written against its current behaviour, so
   * correcting it is a repo-wide change, not this screen's.
   */
  private suppressFunctionChange = false;

  /** Same problem, Focus control — see `suppressFunctionChange`. */
  private suppressFocusChange = false;

  /**
   * The Function / Focus values this component considers current, so a `changed` emission that carries
   * one of them is known not to be a user edit.
   *
   * The flags above only cover an emission raised *inside* the `patchValue` call. That is not the only
   * time `cm-dictionary` emits: the control receives its value through `writeValue` from the
   * `formControlName` accessor (`dictionary.component.ts`:230-234), and the accessor registers when the
   * directive initialises — which can be *after* the seeding effect has already written the form model.
   * The replayed write then runs its value setter with the flag long since cleared, `tChanged` is true
   * because `_value` was still the empty term, and `changed` fires as though the user had picked the
   * Function. That is the "Change Function confirm on open" defect, and it is a race, so it appears or
   * hides with directive-initialisation order rather than consistently.
   *
   * Comparing values instead of timing cannot race: whatever route the emission takes, if the term it
   * carries is the one this component last put there, no user chose it. Names, not OIDs, because a
   * loaded Function carries the `FUNCTION_DISPLAY_OID` sentinel rather than a real OID.
   */
  private knownFunctionName = '';
  private knownFocusOID = 0;

  /**
   * Write to the form without `cm-dictionary`'s `changed` handlers treating it as a user edit.
   *
   * Both guards apply: the flags cover the synchronous emission, and recording the written values covers
   * a later replay through `writeValue`. `finally` clears the flags even if a handler throws.
   */
  private patchWithoutDictionaryEvents(patch: Record<string, unknown>): void {
    if ('functionTerm' in patch) {
      this.knownFunctionName = (patch.functionTerm as DictTermItem)?.Name ?? '';
    }
    if ('focusTerm' in patch) {
      this.knownFocusOID = Number((patch.focusTerm as DictTermItem)?.OID ?? 0);
    }
    this.suppressFunctionChange = true;
    this.suppressFocusChange = true;
    try {
      this.theForm.patchValue(patch, { emitEvent: false });
    } finally {
      this.suppressFunctionChange = false;
      this.suppressFocusChange = false;
    }
  }

  /** Shared required-fields legend — the one string every screen shows (constant.ts:31). */
  readonly asterisksMessage = constantRDE.asterisksMessage;

  readonly mode = signal<'create' | 'edit'>('create');
  /** Resolved function code for the chosen Function term (legacy `msFuncCode`). */
  readonly functionCode = signal('');
  /**
   * Document rows as last seeded (load, Function/Focus clear, or pill restore) — feeds
   * `cm-dictionarymultr`'s `[parentArray]`. Not re-derived on every edit: that control only rebuilds its
   * FormArray when this reference changes, so a fresh array per keystroke would blow away the row being typed.
   */
  readonly documentsSeed = signal<{ Document: DictTerm; DocumentName: string }[]>([]);
  /** `templateItem` for `cm-dictionarymultr` — the empty-row shape it requires. */
  readonly documentTemplate = { Document: [''], DocumentName: '' };
  readonly submittedInvalid = signal(false);
  readonly isSaving = signal(false);
  /** Set when the collection rule fails, so the message is surfaced rather than swallowed. */
  readonly documentsError = signal('');
  /**
   * The duplicate-Name message from `onNameBlur` (AB#1735799).
   *
   * A signal, NOT `control.setErrors({ duplicate })`. The error is produced by a server call, not by a
   * validator, so `updateFormValidity` — which is `updateValueAndValidity()` per control
   * (`utilities.ts`:1405-1420) and therefore recomputes `errors` from the registered validators alone —
   * erased it on the very click that needed it. Holding it here is what `documentsError` above already
   * does for the collection rule, which is why THAT message survived Save and this one did not.
   */
  readonly nameDuplicateError = signal('');

  readonly theForm: UntypedFormGroup = this.formBuilder.group({
    // D-9 (Codebase standard): legacy wrote dicName straight to Cache with no character restriction.
    // noInvalidCacheCharacters() is the repo-wide rule for Cache-bound free text; `required` is
    // legacy (`btnAddNew_Click`:222 SetMandatory) and is applied in create mode only, in applyMode().
    groupName: ['', [this.customValidators.noInvalidCacheCharacters()]],
    functionTerm: [null],
    focusTerm: [null],
    // `cm-dictionarymultr` reapplies this control's own validator on every rebuild, so the duplicate
    // check survives reseeds. Keyed 'Document', matching `documentTemplate`'s dict-key field.
    documents: this.formBuilder.array([], this.customValidators.noDuplicateValidator('Document')),
  });

  /** Focus is revealed only for the five Focus-type function codes (legacy `dicFunction_Validated`:450). */
  readonly showFocus = computed(() => ReportingService.FocusFunctionCodes.includes(this.functionCode()));

  /** Header text: the design shows the group name when editing. */
  readonly sheetTitle = computed(() =>
    this.mode() === 'edit'
      ? this.data()?.group?.GroupName || 'Report Group Definition'
      : 'New Report Group Definition'
  );

  readonly primaryButtonText = computed(() => (this.mode() === 'create' ? 'Create' : 'Save'));

  /**
   * Selected Function / Focus display names, mirrored into signals.
   *
   * The form controls are not reactive sources, so a `computed()` that read
   * `theForm.get('functionTerm').value` directly would cache its first result and never recompute:
   * the only signal it touches is `showFocus()`, whose value stays `false` when the user goes from
   * no function to a non-Focus function — an equal value stops propagation and the caption stays
   * stale. Mirroring the names into signals is what makes the caption actually track the fields.
   */
  readonly selectedFunctionName = signal('');
  readonly selectedFocusName = signal('');

  /**
   * Document lookup title. Legacy sets the grid caption to "ReporTrack Documents/Reports" with no
   * function, "<FunctionName> Documents" with one, and "<FocusName> Documents" for a Focus type
   * (`dicName_Validated`:296-311, `dicFunction_Validated`:436-462).
   */
  readonly documentSectionTitle = computed(() => {
    const focusName = this.selectedFocusName();
    if (this.showFocus() && focusName) {
      return `${focusName} Documents`;
    }
    const functionName = this.selectedFunctionName();
    return functionName ? `${functionName} Documents` : 'ReporTrack Documents/Reports';
  });

  /**
   * Which dictionary the document search reads. With no function code legacy uses
   * `UserReportDefnReporTrackQueries`; once a function is resolved it uses `CareManagementDocuments`,
   * whose term set the server rebuilds per function via `CareManagementDocsLUSet`.
   */
  readonly documentDictionary = computed<keyof typeof DictionaryEnum>(() =>
    this.functionCode() ? 'CareManagementDocuments' : 'UserReportDefnReporTrackQueries'
  );

  /** Legacy's `ReporTrackNameTracer` display set (`ReporTrackGroupDefn.vb`:241) — Name plus Tracer. */
  readonly documentDisplayFields = DictDisplayFields.ReporTrackNameTracer;
  /**
   * AB#1722260 — the search-icon modal has no `MaxToReturn` of its own, so it fell back to the
   * environment's `Config.DictLookupMaxToReturn` (1000 on CMQA5), truncating the list well short of
   * legacy's full data. Overriding via this input reaches both the modal and the inline typeahead.
   */
  readonly documentMaxToReturn = DictionaryConfigs.MaxToReturn;

  /** `ReporTrackGroupItem[]` → `cm-dictionarymultr`'s row shape, for seeding `documentsSeed`. */
  private toDocumentControlRows(items: ReporTrackGroupItem[]): { Document: DictTerm; DocumentName: string }[] {
    return items.map((item) => ({
      Document: { OID: item.ReportOID, Name: item.ReportName, Code: '' } as DictTerm,
      DocumentName: item.ReportName,
    }));
  }

  /**
   * Writes `rows` onto the live `documents` FormArray immediately, so `currentDocumentRows()` is correct
   * the instant this returns — `documentsSeed.set(...)` alone only reaches the control on the next change
   * detection pass (when `cm-dictionarymultr` sees `[parentArray]` change and rebuilds), which is too late
   * for a `publishState()` called synchronously right after a seed/clear. `cm-dictionarymultr`'s own
   * rebuild later replaces this array wholesale from the same `documentsSeed` value — harmless, since it
   * reproduces the same rows.
   */
  private syncDocumentsFormArray(rows: { Document: DictTerm; DocumentName: string }[]): void {
    const fa = this.theForm.get('documents') as UntypedFormArray;
    if (!fa) {
      return;
    }
    fa.clear({ emitEvent: false });
    for (const row of rows) {
      fa.push(
        new UntypedFormGroup({
          Document: new UntypedFormControl(row.Document),
          DocumentName: new UntypedFormControl(row.DocumentName),
        }),
        { emitEvent: false }
      );
    }
  }

  /** Live rows read off `theForm`'s `documents` FormArray. CF-016 — filtered by a real OID, never a fixed size. */
  private currentDocumentRows(): ReporTrackGroupItem[] {
    const fa = this.theForm.get('documents') as UntypedFormArray;
    const value = (fa?.value ?? []) as { Document?: DictTerm; DocumentName?: string }[];
    return value
      .filter((row) => Number(row?.Document?.OID))
      .map((row) => ({
        ReportName: row.Document.Name,
        ReportOID: Number(row.Document.OID),
        FunctionCode: (this.functionCode() || '') as MidasFunctions,
      }));
  }

  /**
   * The `data()` object already seeded, so a re-run of the seeding effect cannot re-seed it.
   *
   * `applyIncoming` both reads and writes signals — it reads `functionCode()` through
   * `refreshDocumentLookup()` and writes it directly — so it registered `functionCode` as a dependency of
   * the effect below. Changing the Function then re-entered the effect: `resolveFunctionAndReload()` set
   * `functionCode`, the effect re-ran with the SAME `data()`, and `applyIncoming` re-patched the old
   * Function term and re-set `documents` from the old group's `Items`. Continue looked like it did
   * nothing; in fact the clear happened and was immediately overwritten by a stale re-seed.
   *
   * Identity, not a boolean: the parent hands over a fresh object per open, so this stays correct if a
   * component instance is ever reused across two opens.
   */
  private seededFrom: GroupSheetData | null = null;

  constructor() {
    // The parent creates this component fresh on each open (@if), but data() is an input, so seed
    // from it reactively rather than in a constructor read that would see the initial null.
    effect(() => {
      const incoming = this.data();
      if (!incoming || incoming === this.seededFrom) {
        return;
      }
      this.seededFrom = incoming;
      // untracked: applyIncoming reads signals as a side effect of seeding, and any signal read inside
      // an effect becomes a dependency. Only `data()` above should re-trigger this.
      untracked(() => this.applyIncoming(incoming));
    });

    // Dirty + persistable state both change on any field edit. `takeUntilDestroyed` with the argless
    // overload is valid here because the constructor IS the injection context.
    // Seeding writes are `{ emitEvent: false }` (`patchWithoutDictionaryEvents`), so a restore or a load
    // does not trip this — only a real user edit does.
    this.theForm.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.publishState());
  }

  /**
   * Push the current dirty flag and persistable state to the parent.
   *
   * Called from every mutation path — form edits, document add/remove, mode changes and save — so the
   * parent's cached copy and the pill's badge never lag behind what is on screen.
   */
  private publishState(): void {
    if (this.seeding) {
      return;
    }
    this.dirtyChanged.emit(this.isDirty());
    this.stateChanged.emit(this.getStateForStorage());
  }

  /**
   * True when the user has unsaved edits — either form fields or the document collection.
   *
   * Deliberately NOT `theForm.dirty`. `cm-dictionary` is a ControlValueAccessor that dirties its control
   * from its own value setter, and it does so *after* the seeding call returns, so neither
   * `{ emitEvent: false }` nor a `markAsPristine()` at the end of `applyIncoming` survives it. Since
   * `onRowClick` seeds twice by design (row values first, then the fetched group), relying on the control
   * flag made merely OPENING a group report dirty — a false positive on the very badge AB#1722252 issue 1
   * adds, and a spurious "Changes have not been saved" confirm on the way out. Comparing values against
   * the baseline captured at seed time is immune to that ordering.
   */
  private isDirty(): boolean {
    return this.restoredDirty || this.formValuesChanged() || this.documentsDirty();
  }

  /** Form fields differ from the values seeded by the last `applyIncoming` / `applyRestoredState`. */
  private formValuesChanged(): boolean {
    const baseline = this.pristineValues;
    if (!baseline) {
      return this.theForm.dirty;
    }
    const current = this.currentValues();
    return (
      current.groupName !== baseline.groupName ||
      current.functionName !== baseline.functionName ||
      current.focusOID !== baseline.focusOID
    );
  }

  /** The three comparable field values, read the same way by `formValuesChanged` and `captureBaseline`. */
  private currentValues(): { groupName: string; functionName: string; focusOID: number } {
    return {
      groupName: (this.theForm.get('groupName')?.value as string) ?? '',
      functionName: (this.theForm.get('functionTerm')?.value as DictTermItem)?.Name ?? '',
      focusOID: Number((this.theForm.get('focusTerm')?.value as DictTermItem)?.OID ?? 0),
    };
  }

  /**
   * Snapshot the seeded values so `isDirty` has something to compare against. Called at the end of every
   * seeding path, once the patch has landed.
   */
  private captureBaseline(): void {
    this.pristineValues = this.currentValues();
  }

  /**
   * Snapshot for the parent's session storage (AB#1722252 issue 2).
   *
   * `getRawValue` is not used: the form is untyped and no control is disabled, so `.value` already
   * carries every field.
   */
  getStateForStorage(): GroupSheetState {
    return {
      groupName: (this.theForm.get('groupName')?.value as string) ?? '',
      functionTerm: (this.theForm.get('functionTerm')?.value as DictTermItem) ?? null,
      focusTerm: (this.theForm.get('focusTerm')?.value as DictTermItem) ?? null,
      functionCode: this.functionCode(),
      documents: this.currentDocumentRows(),
      submittedInvalid: this.submittedInvalid(),
      documentsError: this.documentsError(),
      nameDuplicateError: this.nameDuplicateError(),
      isDirty: this.isDirty(),
    };
  }

  private applyIncoming(incoming: GroupSheetData): void {
    // Nothing publishes until the whole seed has landed — see `seeding`. `try/finally` so an unexpected
    // throw mid-seed cannot leave the component permanently unable to report its state.
    this.seeding = true;
    try {
      this.seedFrom(incoming);
    } finally {
      this.seeding = false;
    }

    // Exactly one publication per seed, now that the baseline is in place. A restore has already asserted
    // its own dirty flag inside `applyRestoredState`, so this reports it rather than overwriting it.
    this.publishState();
  }

  private seedFrom(incoming: GroupSheetData): void {
    this.mode.set(incoming.mode);
    this.submittedInvalid.set(false);
    this.documentsError.set('');
    // A fresh seed is a different record: the previous group's duplicate message must not carry over.
    // A pill restore re-asserts its own further down, in `applyRestoredState`.
    this.nameDuplicateError.set('');

    const group = incoming.group;
    const items = group?.Items ?? [];
    // CF-016 — patch the collection from the saved count, never from a fixed-size template, or a
    // group with more rows than the template silently loses the overflow.
    const documentRows = this.toDocumentControlRows(items);
    this.documentsSeed.set(documentRows);
    this.syncDocumentsFormArray(documentRows);

    // The list row and DocumentGroupGet both carry FunctionName; the code comes off the first item
    // (legacy `dicName_Validated`:284 reads itm.FunctionCode, not a second server call).
    const functionName = group?.FunctionName ?? '';
    const functionCode = (items[0]?.FunctionCode as string) ?? '';
    this.functionCode.set(functionCode);

    // Focus is carried on the child rows as well as the parent (legacy reads it off Items(0) at
    // `dicName_Validated`:308), so fall back to the row when the parent members come back empty.
    const focusName = group?.FocusName || (items[0]?.FocusName as string) || '';
    const focusOID = Number(group?.FocusOID || items[0]?.FocusOID || 0);

    // Not a bare patchValue: this write is what makes the loaded Function and Focus render, and
    // `cm-dictionary` emits `changed` from its own value setter regardless of `emitEvent`, so a bare
    // patch here fired onFunctionChanged / onFocusChanged and popped the Change Function confirm as soon
    // as an existing group was opened.
    this.patchWithoutDictionaryEvents({
      groupName: group?.GroupName ?? '',
      functionTerm: functionName
        ? { OID: GroupSheetComponent.FUNCTION_DISPLAY_OID, Name: functionName, Code: '' }
        : null,
      focusTerm: focusOID ? { OID: focusOID, Name: focusName, Code: '' } : null,
    });
    this.syncSelectedNames();

    // A load is not an edit: the values just seeded ARE the clean baseline `isDirty` measures against.
    this.theForm.markAsPristine();
    this.restoredDirty = false;
    this.captureBaseline();

    // Legacy rebuilds the document term set when an existing group is opened, not only when the
    // Function is changed (`dicName_Validated`:300 `CareManagementDocsLUSet(SessionID, sC, itm.FocusName,
    // itm.FocusOID)`). Without it the Documents lookup in edit mode searches whatever term set the
    // session last built — empty on a fresh session — so the field returned nothing (CF-015).
    if (functionCode) {
      this.refreshDocumentLookup();
    }

    this.applyMode(incoming.mode);

    // A pill restore overlays the user's unsaved edits on top of the loaded record (AB#1722252 issue 2).
    // Applied last, so it wins over `group` on every field it carries.
    if (incoming.restoredState) {
      this.applyRestoredState(incoming.restoredState);
    }
  }

  /**
   * Re-apply the values the user had on screen before navigating away.
   *
   * Written through `patchWithoutDictionaryEvents` for the same reason `applyIncoming` is: `cm-dictionary`
   * emits `changed` from its own value setter regardless of `emitEvent`, so a bare patch here would fire
   * `onFunctionChanged` and pop the Change Function confirm — clearing the very documents being restored.
   *
   * `markAsDirty` is explicit because those writes are all `{ emitEvent: false }`, so neither the form's
   * own dirty tracking nor the `valueChanges` subscription would notice them. Without it a restored pill
   * would come back with its edits but no save badge.
   */
  private applyRestoredState(state: GroupSheetState): void {
    this.functionCode.set(state.functionCode ?? '');
    const documentRows = this.toDocumentControlRows(state.documents ?? []);
    this.documentsSeed.set(documentRows);
    this.syncDocumentsFormArray(documentRows);
    this.patchWithoutDictionaryEvents({
      groupName: state.groupName ?? '',
      functionTerm: state.functionTerm ?? null,
      focusTerm: state.focusTerm ?? null,
    });
    this.syncSelectedNames();
    this.submittedInvalid.set(state.submittedInvalid ?? false);
    this.documentsError.set(state.documentsError ?? '');
    this.nameDuplicateError.set(state.nameDuplicateError ?? '');
    // The restored values ARE the new baseline, so the dirty state cannot be re-derived from them — it is
    // carried across the round-trip in `state.isDirty` and re-asserted here.
    this.captureBaseline();
    this.restoredDirty = state.isDirty ?? false;
    if (this.restoredDirty) {
      this.theForm.markAsDirty();
    }
    // No emit here — `applyIncoming` publishes once after this returns, which is what re-asserts the badge
    // on the restored pill (the parent cleared it while the pill was inactive).
  }

  /**
   * Mandatory-ness and read-only state per mode.
   *
   * D-7 — the task file and its divergence table both cite `FormDataLoad`:65 as evidence that opening
   * an existing group makes Function AND the documents grid read-only. Reading the legacy source, that
   * is not what it says: `FormDataLoad`:79-80 makes them read-only on the **initial blank form**, and
   * the existing-group path, `dicName_Validated`:275-277, does the opposite —
   * `MakeControlReadOnly(dicName, True)`, `(dicFunction, False)`, `(grdDocuments, False)`. So legacy
   * locks the **Name** when a group is opened and leaves Function and documents editable, which is
   * also what the design's edit Sheet shows. Implemented as legacy actually codes it; enforcing the
   * task's stated D-7 would have been a regression against both legacy and the design.
   */
  private applyMode(mode: 'create' | 'edit'): void {
    const name = this.theForm.get('groupName');
    if (mode === 'create') {
      name?.setValidators([Validators.required, this.customValidators.noInvalidCacheCharacters()]);
    } else {
      name?.setValidators([this.customValidators.noInvalidCacheCharacters()]);
    }
    name?.updateValueAndValidity({ emitEvent: false });
    // AB#1732687 — Function is NOT mandatory in either mode. Legacy designer default
    // (`ReporTrackGroupDefn.designer.vb:203` `SetMandatory(dicFunction, False)`) is never overridden
    // to True anywhere in `ReporTrackGroupDefn.vb`; a prior fix (AB#1722062) wrongly added a required
    // validator here, citing `btnAddNew_Click:222`, which is actually `SetMandatory(dicName, True)`.
  }

  /** Pull the Function / Focus display names off the controls into the signals the caption reads. */
  private syncSelectedNames(): void {
    this.selectedFunctionName.set((this.theForm.get('functionTerm')?.value as DictTermItem)?.Name ?? '');
    this.selectedFocusName.set((this.theForm.get('focusTerm')?.value as DictTermItem)?.Name ?? '');
  }

  /** Name is a display-only value once the group exists (legacy `dicName_Validated`:275). */
  readonly nameReadOnly = computed(() => this.mode() === 'edit');

  /**
   * Name blur in create mode — legacy `dicName_Validating`:358 rejects a duplicate with
   * "<name> group is already defined." before the user can go any further.
   */
  onNameBlur(): void {
    if (this.mode() !== 'create') {
      return;
    }
    const name = (this.theForm.get('groupName')?.value as string)?.trim();
    if (!name) {
      // An emptied Name is a `required` failure, not a duplicate one — drop the stale message, or it
      // would outlive the value it was about (the signal now survives Save and a pill restore).
      this.setNameDuplicateError('');
      return;
    }
    this.reportingService
      .isDuplicateGroupName(name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isDuplicate) => {
        const current = (this.theForm.get('groupName')?.value as string)?.trim();
        if (current !== name) {
          return;
        }
        this.setNameDuplicateError(isDuplicate ? `${name} group is already defined.` : '');
      });
  }

  /**
   * Single writer for `nameDuplicateError`, so the message can never change without the parent's stored
   * copy changing with it.
   *
   * The parent's cached state is refreshed explicitly, for the reason `onDocumentsChanged` publishes: the
   * message is a signal, not part of `theForm`, so the form's own `valueChanges` subscription cannot see
   * this mutation, and `getDataToStore` falls back to the cache when the child view is already detached.
   *
   * Deliberately `stateChanged` alone and NOT the full `publishState()`: a duplicate-Name message does not
   * change `isDirty()`, so re-emitting `dirtyChanged` here would push an unchanged flag back through
   * `openItemsService.setItemIsDirty` on a path that previously never emitted at all — widening the blast
   * radius of a display fix for no gain. `onSheetStateChanged` is a plain field assignment and is inert.
   */
  private setNameDuplicateError(message: string): void {
    if (this.nameDuplicateError() === message) {
      return;
    }
    this.nameDuplicateError.set(message);
    if (!this.seeding) {
      this.stateChanged.emit(this.getStateForStorage());
    }
  }

  /**
   * Function changed. Legacy clears the whole document grid (`dicFunction_Validated`:432) because the
   * document term set is scoped to the function. Confirm first when rows would be lost — the confirm
   * is additive and changes nothing about what is stored.
   */
  onFunctionChanged(): void {
    // A write this component made, not a user pick — see `suppressFunctionChange` / `knownFunctionName`.
    // The name check is the one that survives a replayed `writeValue`; the flag catches the synchronous
    // case where the form model has not been read back yet.
    const incomingName = (this.theForm.get('functionTerm')?.value as DictTermItem)?.Name ?? '';
    if (this.suppressFunctionChange || incomingName === this.knownFunctionName) {
      return;
    }
    // AB#1722062: capture the name currently on screen BEFORE overwriting it. The Cancel path's
    // restorePreviousFunction() runs from an async onHidden handler — by then knownFunctionName already
    // holds the incoming (new) value, so it can't be used as the "previous" source. Capturing it here,
    // synchronously, is the only safe window.
    const nameBeforeChange = this.knownFunctionName;
    this.knownFunctionName = incomingName;
    this.syncSelectedNames();
    if (this.currentDocumentRows().length === 0) {
      this.resolveFunctionAndReload();
      return;
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Change Function',
        message:
          'Modifying the selected Function will clear the document list.\n\nContinue ?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Continue', value: 'Continue', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // CF-008 — only the Continue branch mutates anything; Cancel restores the previous term.
      if (messageRef?.content?.value === 'Continue') {
        this.resolveFunctionAndReload();
      } else {
        this.restorePreviousFunction(nameBeforeChange);
      }
    });
  }

  /**
   * Put the Function control back to what was on screen before the change dialog appeared.
   *
   * AB#1722062: the parameter is the name captured synchronously in onFunctionChanged() before
   * knownFunctionName was overwritten. Reading this.data()?.group?.FunctionName instead was wrong:
   * in create mode group is null (previousName always ''), and in edit mode it only holds the
   * original loaded value, not a function the user had chosen in the current session.
   */
  private restorePreviousFunction(previousName: string): void {
    // Suppressed for the same reason as applyIncoming, and here it is not cosmetic: restoring the term
    // is itself a value change, so an unsuppressed write would emit `changed`, re-enter
    // onFunctionChanged, and re-open the confirm the user just cancelled.
    this.patchWithoutDictionaryEvents({
      // Same display-only sentinel as applyIncoming — an OID of 0 is rewritten to the empty term by the
      // control's value setter, so Cancel would blank the field instead of restoring it.
      functionTerm: previousName
        ? { OID: GroupSheetComponent.FUNCTION_DISPLAY_OID, Name: previousName, Code: '' }
        : null,
    });
    this.syncSelectedNames();
  }

  /**
   * Resolve the display name to a function code, then rebuild the server-side document term set.
   * `setCareManagementDocsLookup` applies the CMRE/CMEE/CMTE expansions — without it the lookup
   * returns the *previous* function's documents (CF-015 class: the visible field is right, the term
   * set behind it is stale).
   */
  private resolveFunctionAndReload(): void {
    this.documentsSeed.set([]);
    this.syncDocumentsFormArray([]);
    this.documentsError.set('');
    // Clearing Focus is a consequence of the Function change, not a Focus edit — an unsuppressed write
    // would re-enter onFocusChanged and rebuild the document term set against the function code we are
    // still resolving.
    this.patchWithoutDictionaryEvents({ focusTerm: null });
    this.syncSelectedNames();

    const functionName = this.selectedFunctionName();
    if (!functionName) {
      this.functionCode.set('');
      this.publishState();
      return;
    }

    this.reportingService
      .getFunctionCode(functionName)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (code) => {
          this.functionCode.set(code ?? '');
          if (!ReportingService.FocusFunctionCodes.includes(code ?? '')) {
            this.refreshDocumentLookup();
          }
          // The resolved code is persisted state, and the document clear above is invisible to
          // `theForm.valueChanges`.
          this.publishState();
          // For a Focus-type function legacy waits for the Focus term before calling
          // CareManagementDocsLUSet, because the term set is scoped by FocusName/FocusOID too.
        },
        error: () => this.toastService.ErrorToast('Unable to resolve the selected Function'),
      });
  }

  /** Focus changed — the document term set is scoped by focus, so rebuild it. */
  onFocusChanged(): void {
    // Same two-part guard as onFunctionChanged. Focus carries a real OID, so identity is by OID.
    const incomingOID = Number((this.theForm.get('focusTerm')?.value as DictTermItem)?.OID ?? 0);
    if (this.suppressFocusChange || incomingOID === this.knownFocusOID) {
      return;
    }
    this.knownFocusOID = incomingOID;
    this.syncSelectedNames();
    this.documentsSeed.set([]);
    this.syncDocumentsFormArray([]);
    this.documentsError.set('');
    this.refreshDocumentLookup();
    // Clearing the collection is a state change `theForm.valueChanges` cannot see.
    this.publishState();
  }

  private refreshDocumentLookup(): void {
    const focus = this.theForm.get('focusTerm')?.value as DictTermItem;
    this.reportingService
      .setCareManagementDocsLookup(this.functionCode(), focus?.Name ?? '', Number(focus?.OID ?? 0))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ error: () => this.toastService.ErrorToast('Unable to load the document list') });
  }

  /** `FilterParameter` for the Focus dictionary (legacy `SetFocusFilterParameter`:377). */
  readonly focusFilterParameter = computed(() => ReportingService.focusFilterParameter(this.functionCode()));

  /** `cm-dictionarymultr` (changed) — clears the collection error once a row exists, publishes state. */
  onDocumentsChanged(): void {
    // `documents` lives on `theForm`, so its own `valueChanges` subscription has already published this
    // same mutation before `cm-dictionarymultr` gets to emitting `(changed)` — publish again here only
    // when clearing the error is itself a further change `valueChanges` cannot see (documentsError is a
    // separate signal, not part of the form).
    if (this.currentDocumentRows().length > 0 && this.documentsError()) {
      this.documentsError.set('');
      this.publishState();
    }
  }

  /** Error text for a control, surfaced in the template. */
  validationError(field: AbstractControl | null): string | boolean {
    return Utilities.validationError(field, '', this.submittedInvalid());
  }

  hasError(field: AbstractControl | null): boolean {
    return Utilities.hasError(field, this.submittedInvalid());
  }

  /**
   * Name-field error state — the control's own validators OR the duplicate check (AB#1735799).
   *
   * Two accessors rather than the generic pair above because the duplicate message lives outside the
   * control (see `nameDuplicateError`), so `Utilities.hasError` / `validationError` cannot see it.
   * Plain methods, not `computed()`: a computed reading `theForm.get(...)` caches its first result and
   * never recomputes, since a control is not a signal — the same trap documented on `selectedFunctionName`.
   */
  nameHasError(): boolean {
    return !!this.nameDuplicateError() || this.hasError(this.theForm.get('groupName'));
  }

  /** Duplicate wins: legacy raises it before anything else can proceed (`dicName_Validating`:362-365). */
  nameError(): string | boolean {
    return this.nameDuplicateError() || this.validationError(this.theForm.get('groupName'));
  }

  onCancel(): void {
    this.requestDiscard(() => this.closed.emit());
  }

  /**
   * Gate any action that would throw away the Sheet's in-progress edits behind the unsaved-changes confirm.
   *
   * `proceed` runs synchronously when there is nothing to lose, and only on the `Close` branch when there is.
   *
   * Public and callback-shaped because the parent has to gate transitions the Sheet knows nothing about: the
   * X / Cancel buttons close it, but clicking a DIFFERENT list row or `+ New definition` re-seeds it, and
   * that re-seed re-baselines the form (`seedFrom` → `markAsPristine`/`captureBaseline`) — so the edits are
   * not merely discarded unprompted, the dirty state is erased with them and nothing can ask about it after
   * the fact (AB#1724195). Keeping the modal's text and buttons in this one place is the point; the
   * alternative was a second copy of this config in the parent that could drift from it.
   */
  requestDiscard(proceed: () => void): void {
    // Same `isDirty` the badge uses, so the confirm and the badge can never disagree — and so opening a
    // group and closing it again does not pop a bogus "Changes have not been saved" (see `isDirty`).
    if (!this.isDirty()) {
      proceed();
      return;
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'Changes have not been saved.\n\nClose without saving ?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // CF-008 — only the affirmative value proceeds; Cancel and the modal's own dismiss leave `value`
      // unset, so the edits stay exactly where they are.
      if (messageRef?.content?.value === 'Close') {
        proceed();
      }
    });
  }

  private documentsDirty(): boolean {
    const original = this.data()?.group?.Items ?? [];
    const current = this.currentDocumentRows();
    if (original.length !== current.length) {
      return true;
    }
    return current.some((row, index) => row.ReportOID !== original[index]?.ReportOID);
  }

  /**
   * Save. Gated through the validator pattern rather than `[disabled]` so the user is told which
   * field failed (`common-validator-pattern.md`).
   */
  saveForm(): void {
    this.submittedInvalid.set(true);
    updateFormValidity(this.theForm);

    // Legacy `ReportItemsBuildFromGrid`:92 — mandatory check first, then the collection rule.
    const rows = this.currentDocumentRows();
    if (rows.length === 0) {
      this.documentsError.set('At least one document must be chosen for the group.');
    } else {
      this.documentsError.set('');
    }

    if (this.theForm.invalid || this.documentsError() || this.nameDuplicateError()) {
      this.raiseInvalidSaveToast();
      return;
    }

    // Legacy `dicName_Validating`:362-365 sets `e.Cancel = True`, so a duplicate name can never reach the
    // save at all. The blur check alone cannot give that guarantee here: clicking Create DOES fire
    // `focusout`, but its server response is still in flight when this runs, so the gate above sees no
    // message yet. Re-verify before committing. Create mode only — an existing group keeps its own name,
    // which is read-only (`nameReadOnly`) and would match itself.
    if (this.mode() !== 'create') {
      this.commitSave();
      return;
    }

    const nameToCheck = (this.theForm.get('groupName')?.value as string)?.trim() ?? '';
    // No spinner for this hop — `isSaving` disables the Create button, which is all that needs blocking,
    // and `commitSave` raises the page mask the moment the real save is issued.
    this.isSaving.set(true);
    this.reportingService
      .isDuplicateGroupName(nameToCheck)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((isDuplicate) => {
        this.isSaving.set(false);
        if (isDuplicate) {
          this.setNameDuplicateError(`${nameToCheck} group is already defined.`);
          this.raiseInvalidSaveToast();
          return;
        }
        this.setNameDuplicateError('');
        this.commitSave();
      });
  }

  /**
   * The repo-standard failed-validation toast — the two-line pair `processInvalidSave` raises
   * (`modulecomponent.ts`:1648), matched by focus-entry:672, rde-parameter-lookup:129 and others.
   * `ErrorToast(primary)` leaves `secondaryText` undefined (`toast-notification.service.ts`:29-31), which
   * renders as a single header line and does not match any other screen's save-blocked toast. This Sheet
   * cannot call `processInvalidSave` — no ModuleComponent, no tabs enum — so it raises the same toast
   * directly. See `common-validator-pattern.md` §4.
   */
  private raiseInvalidSaveToast(): void {
    this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
    // Republish so the badge reflects the errors now surfaced on the restored/blocked form.
    this.publishState();
  }

  /** Build the payload and issue the save. Reached only once every gate in `saveForm` has passed. */
  private commitSave(): void {
    const rows = this.currentDocumentRows();
    const groupName = (this.theForm.get('groupName')?.value as string)?.trim() ?? '';
    const functionTerm = this.theForm.get('functionTerm')?.value as DictTermItem;
    const focusTerm = this.theForm.get('focusTerm')?.value as DictTermItem;
    const isFocus = this.showFocus();
    const focusName = isFocus ? focusTerm?.Name ?? '' : '';
    const focusOID = isFocus ? Number(focusTerm?.OID ?? 0) : 0;

    // Legacy stamps GroupName / FunctionCode / FocusName / FocusOID onto EVERY child row
    // (`ReportItemsBuildFromGrid`:116-134). A row saved without them loads back blank in legacy —
    // CF-018 / the round-trip contract: the payload the server reads must carry the resolved values,
    // not just what the UI displayed.
    const payload: ReporTrackGroupItemList = {
      GroupName: groupName,
      FunctionName: functionTerm?.Name ?? '',
      FocusName: focusName,
      FocusOID: focusOID,
      Items: rows.map((row) => ({
        GroupName: groupName,
        ReportName: row.ReportName,
        ReportOID: row.ReportOID,
        FunctionCode: (this.functionCode() || '') as MidasFunctions,
        FocusName: focusName,
        FocusOID: focusOID,
      })),
    };

    this.isSaving.set(true);
    // `isSaving` only disables the Save button — on its own the save round-trip ran with the page still
    // unmasked, and the loader did not appear until the parent's post-save `loadGroups()`, a full
    // round-trip after the click. Mask from the moment the save is ISSUED. The success branch does NOT
    // hide: it hands off to the parent's `loadGroups()` (via `saved`), which shows the spinner again in
    // the same tick and owns the final `hide`. Hiding here first would flash the page between the two.
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.reportingService
      .saveDocumentGroup(payload, this.mode() === 'create')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (ok) => {
          this.isSaving.set(false);
          if (ok === false) {
            this.spinner.hide();
            // Second line so a server-side failure is not a single-line toast either (AB#1722252 issue 4).
            this.toastService.ErrorToast(`Unable to save ${groupName}`, 'The server rejected the save.');
            return;
          }
          // Saved values are the new baseline, so the pill badge must drop before the parent reloads.
          this.theForm.markAsPristine();
          this.restoredDirty = false;
          this.captureBaseline();
          this.dirtyChanged.emit(false);
          this.saved.emit();
        },
        error: () => {
          this.isSaving.set(false);
          this.spinner.hide();
          this.toastService.ErrorToast(`Unable to save ${groupName}`, 'Please try again.');
        },
      });
  }
}
