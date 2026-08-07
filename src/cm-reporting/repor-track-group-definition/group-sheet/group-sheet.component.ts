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
  UntypedFormBuilder,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictDisplayFields, MidasFunctions } from 'projects/cm-midas-api';
import { DictFilter } from 'projects/cm-midas-api/model/dictFilter';
import { DictSearchIndices } from 'projects/cm-midas-api/model/dictSearchIndices';
import { ReporTrackGroupItem } from 'projects/cm-midas-api/model/reporTrackGroupItem';
import { ReporTrackGroupItemList } from 'projects/cm-midas-api/model/reporTrackGroupItemList';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { constantRDE } from 'src/cm-core/classes/constant';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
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
import { DocumentListComponent } from './document-list/document-list.component';

/** What the parent hands the Sheet when it opens. */
export interface GroupSheetData {
  mode: 'create' | 'edit';
  group: ReporTrackGroupItemList | null;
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
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CmCoreModule, DocumentListComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './group-sheet.component.html',
  styleUrl: './group-sheet.component.scss',
})
export class GroupSheetComponent {
  readonly data = input<GroupSheetData | null>(null);
  readonly closed = output<void>();
  readonly saved = output<void>();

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
  readonly documents = signal<ReporTrackGroupItem[]>([]);
  readonly submittedInvalid = signal(false);
  readonly isSaving = signal(false);
  /** Set when the collection rule fails, so the message is surfaced rather than swallowed. */
  readonly documentsError = signal('');

  readonly theForm: UntypedFormGroup = this.formBuilder.group({
    // D-9 (Codebase standard): legacy wrote dicName straight to Cache with no character restriction.
    // noInvalidCacheCharacters() is the repo-wide rule for Cache-bound free text; `required` is
    // legacy (`btnAddNew_Click`:222 SetMandatory) and is applied in create mode only, in applyMode().
    groupName: ['', [this.customValidators.noInvalidCacheCharacters()]],
    functionTerm: [null],
    focusTerm: [null],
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
  }

  private applyIncoming(incoming: GroupSheetData): void {
    this.mode.set(incoming.mode);
    this.submittedInvalid.set(false);
    this.documentsError.set('');

    const group = incoming.group;
    const items = group?.Items ?? [];
    // CF-016 — patch the collection from the saved count, never from a fixed-size template, or a
    // group with more rows than the template silently loses the overflow.
    this.documents.set(items.map((item) => ({ ...item })));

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

    // Legacy rebuilds the document term set when an existing group is opened, not only when the
    // Function is changed (`dicName_Validated`:300 `CareManagementDocsLUSet(SessionID, sC, itm.FocusName,
    // itm.FocusOID)`). Without it the Documents lookup in edit mode searches whatever term set the
    // session last built — empty on a fresh session — so the field returned nothing (CF-015).
    if (functionCode) {
      this.refreshDocumentLookup();
    }

    this.applyMode(incoming.mode);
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
      return;
    }
    this.reportingService
      .isDuplicateGroupName(name)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isDuplicate) => {
        const control = this.theForm.get('groupName');
        if (isDuplicate) {
          control?.setErrors({ ...(control.errors ?? {}), duplicate: `${name} group is already defined.` });
        } else if (control?.hasError('duplicate')) {
          // Clear only the duplicate key — a concurrent noInvalidCacheCharacters error must survive.
          const rest = { ...(control.errors ?? {}) };
          delete rest.duplicate;
          control.setErrors(Object.keys(rest).length ? rest : null);
        }
      });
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
    this.knownFunctionName = incomingName;
    this.syncSelectedNames();
    if (this.documents().length === 0) {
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
        this.restorePreviousFunction();
      }
    });
  }

  /** Put the Function control back to what the loaded group / current code implies. */
  private restorePreviousFunction(): void {
    const previousName = this.data()?.group?.FunctionName ?? '';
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
    this.documents.set([]);
    this.documentsError.set('');
    // Clearing Focus is a consequence of the Function change, not a Focus edit — an unsuppressed write
    // would re-enter onFocusChanged and rebuild the document term set against the function code we are
    // still resolving.
    this.patchWithoutDictionaryEvents({ focusTerm: null });
    this.syncSelectedNames();

    const functionName = this.selectedFunctionName();
    if (!functionName) {
      this.functionCode.set('');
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
    this.documents.set([]);
    this.documentsError.set('');
    this.refreshDocumentLookup();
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

  onDocumentsChanged(rows: ReporTrackGroupItem[]): void {
    this.documents.set(rows);
    if (rows.length > 0) {
      this.documentsError.set('');
    }
  }

  /** Error text for a control, surfaced in the template. */
  validationError(field: AbstractControl | null): string | boolean {
    if (field?.hasError('duplicate')) {
      return field.errors?.duplicate as string;
    }
    return Utilities.validationError(field, '', this.submittedInvalid());
  }

  hasError(field: AbstractControl | null): boolean {
    return Utilities.hasError(field, this.submittedInvalid());
  }

  onCancel(): void {
    if (!this.theForm.dirty && !this.documentsDirty()) {
      this.closed.emit();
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
      if (messageRef?.content?.value === 'Close') {
        this.closed.emit();
      }
    });
  }

  private documentsDirty(): boolean {
    const original = this.data()?.group?.Items ?? [];
    const current = this.documents();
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
    const rows = this.documents().filter((row) => !!row.ReportName && !!row.ReportOID);
    if (rows.length === 0) {
      this.documentsError.set('At least one document must be chosen for the group.');
    } else {
      this.documentsError.set('');
    }

    if (this.theForm.invalid || this.documentsError()) {
      this.toastService.ErrorToast('Unable to save the form');
      return;
    }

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
            this.toastService.ErrorToast(`Unable to save ${groupName}`);
            return;
          }
          this.saved.emit();
        },
        error: () => {
          this.isSaving.set(false);
          this.spinner.hide();
          this.toastService.ErrorToast(`Unable to save ${groupName}`);
        },
      });
  }
}
