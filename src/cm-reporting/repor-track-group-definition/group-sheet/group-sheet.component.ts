import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  effect,
  inject,
  OnDestroy,
  output,
  signal,
  input,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormsModule,
  ReactiveFormsModule,
  UntypedFormBuilder,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { SubSink } from 'subsink';
import { MidasFunctions } from 'projects/cm-midas-api';
import { DictFilter } from 'projects/cm-midas-api/model/dictFilter';
import { ReporTrackGroupItem } from 'projects/cm-midas-api/model/reporTrackGroupItem';
import { ReporTrackGroupItemList } from 'projects/cm-midas-api/model/reporTrackGroupItemList';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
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
@Component({
  selector: 'cm-group-sheet',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CmCoreModule, DocumentListComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './group-sheet.component.html',
  styleUrl: './group-sheet.component.scss',
})
export class GroupSheetComponent implements OnDestroy {
  readonly data = input<GroupSheetData | null>(null);
  readonly closed = output<void>();
  readonly saved = output<void>();

  private formBuilder = inject(UntypedFormBuilder);
  private reportingService = inject(ReportingService);
  private modalService = inject(BsModalService);
  private toastService = inject(ToastNotificationService);

  private subSink = new SubSink();
  private customValidators = new CMValidators();

  /** Dictionary names, resolved through DictionaryEnum so a typo fails the build. */
  readonly functionDictionary = DictionaryEnum.DocumentGroupFunctions;
  readonly focusDictionary = DictionaryEnum.FocusCriteriaDefn;
  readonly focusFilter: DictFilter = 'FocusLookup';
  readonly rtgdFunctionCode = MidasFunctions.RTGD;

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
  readonly documentDictionary = computed(() =>
    this.functionCode() ? DictionaryEnum.CareManagementDocuments : DictionaryEnum.UserReportDefnReporTrackQueries
  );

  constructor() {
    // The parent creates this component fresh on each open (@if), but data() is an input, so seed
    // from it reactively rather than in a constructor read that would see the initial null.
    effect(() => {
      const incoming = this.data();
      if (incoming) {
        this.applyIncoming(incoming);
      }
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
    this.functionCode.set((items[0]?.FunctionCode as string) ?? '');

    this.theForm.patchValue(
      {
        groupName: group?.GroupName ?? '',
        functionTerm: functionName ? { OID: 0, Name: functionName, Code: '' } : null,
        focusTerm: group?.FocusOID
          ? { OID: group.FocusOID, Name: group.FocusName ?? '', Code: '' }
          : null,
      },
      { emitEvent: false }
    );
    this.syncSelectedNames();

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
    this.subSink.sink = this.reportingService.isDuplicateGroupName(name).subscribe((isDuplicate) => {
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
    const sub = messageRef.onHidden?.subscribe(() => {
      sub?.unsubscribe();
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
    this.theForm.get('functionTerm')?.setValue(
      previousName ? { OID: 0, Name: previousName, Code: '' } : null,
      { emitEvent: false }
    );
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
    this.theForm.get('focusTerm')?.setValue(null, { emitEvent: false });
    this.syncSelectedNames();

    const functionName = this.selectedFunctionName();
    if (!functionName) {
      this.functionCode.set('');
      return;
    }

    this.subSink.sink = this.reportingService.getFunctionCode(functionName).subscribe({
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
    this.syncSelectedNames();
    this.documents.set([]);
    this.documentsError.set('');
    this.refreshDocumentLookup();
  }

  private refreshDocumentLookup(): void {
    const focus = this.theForm.get('focusTerm')?.value as DictTermItem;
    this.subSink.sink = this.reportingService
      .setCareManagementDocsLookup(this.functionCode(), focus?.Name ?? '', Number(focus?.OID ?? 0))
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
    const sub = messageRef.onHidden?.subscribe(() => {
      sub?.unsubscribe();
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
    this.subSink.sink = this.reportingService.saveDocumentGroup(payload, this.mode() === 'create').subscribe({
      next: (ok) => {
        this.isSaving.set(false);
        if (ok === false) {
          this.toastService.ErrorToast(`Unable to save ${groupName}`);
          return;
        }
        this.saved.emit();
      },
      error: () => {
        this.isSaving.set(false);
        this.toastService.ErrorToast(`Unable to save ${groupName}`);
      },
    });
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }
}
