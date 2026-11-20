import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  ViewChild,
  ViewEncapsulation,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Observable, of, take } from 'rxjs';
import {
  AbstractControl,
  FormsModule,
  ReactiveFormsModule,
  UntypedFormArray,
  UntypedFormBuilder,
  UntypedFormGroup,
  Validators,
} from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { DictDisplayFields } from 'projects/cm-midas-api';
import { Dictionary } from 'projects/cm-midas-api/model/dictionary';
import { MidasFunctions } from 'projects/cm-midas-api/model/midasFunctions';
import { UserReportDefn } from 'projects/cm-midas-api/model/userReportDefn';
import { UserReportDefnUserQuestions } from 'projects/cm-midas-api/model/userReportDefnUserQuestions';
import { DictTerm } from 'projects/cm-midas-api/model/dictTerm';
import { UserReportDefnUsers } from 'projects/cm-midas-api/model/userReportDefnUsers';
import { UserReportDefnCrystalReportNames } from 'projects/cm-midas-api/model/userReportDefnCrystalReportNames';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { constantRDE } from 'src/cm-core/classes/constant';
import { DictionaryConfigs, DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities, updateFormValidity } from 'src/cm-core/classes/utilities';
import { DictTermItem } from 'src/cm-core/controls/commondictionary.component';
import { StaticdropdownComponent } from 'src/cm-core/controls/staticdropdown/staticdropdown.component';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { REPORT_TYPES, ReportingService, UserReportDefnRow } from 'src/cm-services/reporting/reporting.service';
import { customTable, pTableParameters } from 'src/cm-case-management/cm-case-management';
import { CmCaseManagementService } from 'src/cm-case-management/cm-case-management.service';
import { GridComponent } from 'src/cm-case-management/avoidable-denied/grid/grid.component';
import { QuestionPreviewComponent } from '../question-preview/question-preview.component';
import { UserReportDefinitionTestIds } from '../user-report-definition.testids';

/** What the host hands the detail surface when it swaps into view. */
export interface DefinitionDetailData {
  mode: 'create' | 'edit';
  definition: UserReportDefn | null;
  /** Restored in-progress edits from the pill's session state, if any. */
  restoredState?: DefinitionDetailState | null;
}

/**
 * One `cm-dictionarymultr` row. The first key is the control's dictionary key (`templateItem`'s first
 * member); the `<key>Name` sibling is the text the typeahead input displays and is written by the control
 * itself, so it is carried here rather than recomputed.
 */
export interface CrystalReportRow {
  Report: DictTermItem | string;
  ReportName: string;
}

export interface UserRow {
  User: DictTermItem | string;
  UserName: string;
}

/** The slice of the detail's state that survives a pill close/re-open. */
export interface DefinitionDetailState {
  formValue: unknown;
  /**
   * Held OUTSIDE `formValue` even though both are now FormArrays on `theForm`: `patchValue` cannot grow a
   * FormArray, so a restore that only patched the form value would silently drop every row. They are
   * re-seeded through `reportsSeed` / `usersSeed`, which is what rebuilds the controls.
   */
  reports: CrystalReportRow[];
  users: UserRow[];
  reservedCode: string;
  submittedInvalid: boolean;
}

/** What `Save` / `Save & close` report back to the host. */
export interface DefinitionSaveResult {
  oid: number;
  /** `true` for `Save & close` — the host returns to a re-fetched list and leaves the lock released. */
  close: boolean;
}

/** The `pTableParam.id` the question grid dispatches its Add through. Must be unique app-wide. */
const QUESTION_TABLE_ID = 'UserReportQuestions';

/**
 * The two literals the `NewLine` member actually stores. Not `Y`/`N`: legacy writes the words
 * (`UserReportDefn.vb`:1205, :1235-1236) and reads them back by string comparison (`:1432`), so a flag
 * here saves a value legacy resolves to `False` for every row.
 */
const NEW_LINE = 'New Line';
const SAME_LINE = 'Same Line';

/**
 * AB#1775697 — the five hard-coded `UserReportDefnPromptType` terms, verbatim from
 * `DictEnumLoad^mmUserReportDefn`:196-200 (`arr(OID) = Name_D1_Code`).
 *
 * The wire `PromptType.Name` must be the **Code**, not the lookup's display Name: `Set^mmUserReportDefn`:661
 * stores `PromptType.Name` as-is, and `Get`:113 resolves it back to an OID through the CODE index
 * (`"C",prompttype`). Legacy's grid column displays — and therefore saves — the Code
 * (`UserReportDefn.resx`:222, `…^Code^…`). Sending the long Name stored text `Get` cannot resolve, so the
 * row reloaded with `OID: 0` and `dictionaryRequiredValidator()` flagged a visibly-filled Type as Required;
 * legacy `CalcWidth` (:737-751) and User Report Processing misread it too. OID 4 and 5 share the
 * `Text Box` code — `Get`:116 tells them apart by `DataType = 'UP'`.
 */
const PROMPT_TYPES: ReadonlyArray<{ OID: number; Name: string; Code: string }> = [
  { OID: 1, Name: 'ComboYN (Yes/No/NA Questions)', Code: 'ComboYN' },
  { OID: 2, Name: 'Descriptive Text (Label)', Code: 'Label' },
  { OID: 3, Name: 'List (multiple items)', Code: 'List' },
  { OID: 4, Name: 'Text Box (includes dates)', Code: 'Text Box' },
  { OID: 5, Name: 'Unevaluated Text (passed: not criteria)', Code: 'Text Box' },
];

/**
 * Surface 2 — the User Report Definition maintenance form (3.3–3.13).
 *
 * `ViewEncapsulation.None` is required, not stylistic: `cm-app-grid` is declared with
 * `encapsulation: ViewEncapsulation.None` and its stylesheet targets the expanded-row markup this
 * component projects into it. Scoped styles here would not reach that markup.
 */
// `standalone` is omitted — it is the default in this Angular version, and the flag is deprecated.
@Component({
  selector: 'cm-definition-detail',
  // NOT OnPush, and that is a requirement of `cm-app-grid`, not a preference. The grid publishes the array
  // its `p-table` renders from a bare timer — `ngOnChanges` → `of({}).pipe(delay(100))` →
  // `formArray$ = this.formArray` (`avoidable-denied/grid/grid.component.ts`:167-177). A timer callback marks
  // no view dirty, so under an OnPush ancestor Angular skips this whole subtree on the tick that follows and
  // the question rows are loaded but never rendered — until an unrelated DOM event (the grid's own
  // `@HostListener('document:mouseup')`) marks the ancestors dirty, i.e. "click anywhere and they appear".
  // All eight other consumers of this grid are default change detection for the same reason.
  changeDetection: ChangeDetectionStrategy.Default,
  // CF-003 — AlloyFormsModule is re-exported by CmCoreModule; importing CmCoreModule is what makes the
  // sympl-* form elements resolve. GridComponent is consumed, never re-declared or forked (D-5).
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CmCoreModule, GridComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './definition-detail.component.html',
  styleUrl: './definition-detail.component.scss',
})
export class DefinitionDetailComponent {
  readonly data = input<DefinitionDetailData | null>(null);

  /**
   * The landing list's rows, so the duplicate-Name check costs no round-trip: the host already fetched the
   * whole set (`getUserReportDefinitions` sends `PageSize: 9999`), and `isDuplicateDefinitionName` would
   * fetch it a second time. Empty when the list was never loaded (pill restore straight onto the form) —
   * `checkDuplicateName` falls back to the server there.
   */
  readonly existingRows = input<UserReportDefnRow[]>([]);

  readonly closed = output<void>();
  readonly saved = output<DefinitionSaveResult>();
  readonly dirtyChanged = output<boolean>();
  readonly stateChanged = output<DefinitionDetailState>();

  private readonly fb = inject(UntypedFormBuilder);
  private readonly modalService = inject(BsModalService);
  private readonly reportingService = inject(ReportingService);
  private readonly toastService = inject(ToastNotificationService);
  private readonly caseManagementService = inject(CmCaseManagementService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly customValidators = new CMValidators();

  /** AB#1808881 — lets `restorePreviousReportType` force a resync; see `StaticdropdownComponent.forceValue`. */
  @ViewChild('reportTypeDropdown') private reportTypeDropdown?: StaticdropdownComponent;

  readonly testIds = UserReportDefinitionTestIds;
  readonly asterisksMessage = constantRDE.asterisksMessage;
  readonly reportTypes = REPORT_TYPES;
  readonly functionCode = MidasFunctions.RPD;

  /** `cm-staticdropdown` is event-based, not a CVA, and takes `{ key, text }[]`. */
  readonly reportTypeOptions = REPORT_TYPES.map((type) => ({ key: type, text: type }));

  readonly submittedInvalid = signal(false);
  readonly isSaving = signal(false);

  /**
   * Seeds for the two `cm-dictionarymultr` frames. The control rebuilds its FormArray from `parentArray`
   * in its own `ngOnChanges`, so a *new array reference* is what loads rows — mutating in place does not.
   */
  readonly reportsSeed = signal<CrystalReportRow[]>([]);
  readonly usersSeed = signal<UserRow[]>([]);
  readonly reportsError = signal('');

  /** `cm-dictionarymultr` contract: `templateItem`'s FIRST key is the dictionary key. */
  readonly reportTemplate = { Report: [''], ReportName: '' };
  readonly userTemplate = { User: [''], UserName: '' };

  /**
   * The Report/Document lookups are name-only: a Crystal report or a ReporTrack item is identified by its
   * name, and `Name` is the set that returns the single `Description` column
   * (`dictlookup.component.ts`:431).
   */
  readonly lookupDisplayFields = DictDisplayFields.Name;

  /**
   * User/Role is the exception: it shows `Code` alongside `Description`. `DefaultValue` is the set that
   * makes Cache return that generic column pair (`commondictionary.component.ts`:290-295) — and it is
   * legacy parity, not an addition: `UserReportDefn.vb`'s `grdUser` never assigns `DictDisplayFields`
   * (contrast `dicReportName`, :484), so it falls through to the same default pair. Users are picked by
   * login code as often as by name, so a name-only lookup hides the column people search on.
   */
  readonly userDisplayFields = DictDisplayFields.DefaultValue;

  /**
   * The typeahead path always sends `DictionaryConfigs.MaxToReturn`
   * (`commondictionary.component.ts`:548), but the magnifier MODAL only gets one when this input is set
   * (:515-518) — so without it the Report/Document lookups were capped at the server default and the list
   * looked incomplete. Same fix, same constant as the sibling Group Definition sheet.
   */
  readonly dictionaryMaxToReturn = DictionaryConfigs.MaxToReturn;

  /** The live Report Type, mirrored into a signal so the mode engine is not a template getter (3.4). */
  readonly reportType = signal<string>('');
  /** Mirrors the chosen report/document name — the SQL-radio visibility needs it (3.4). */
  readonly reportName = signal<string>('');

  /**
   * The code reserved for a NOT-YET-SAVED record. Must be committed on save and cancelled on every
   * other exit, including when the user hand-edits the field, or the reservation leaks and the next
   * record skips a number (3.6).
   */
  readonly reservedCode = signal('');

  /** Previous Report Type, for the decline branch of the change guard — legacy's `cboType.Tag` (3.5). */
  private previousReportType = '';
  /**
   * The Name the duplicate check last ran against — legacy's `msDescText` (`MaintenanceBaseForm.vb`:390).
   * Without it, tabbing back through an unchanged Name re-asks a question already answered.
   */
  private lastCheckedName = '';
  /** The Name the user explicitly said "add this term also" for; legacy ALLOWS the duplicate once asked. */
  private acceptedDuplicateName = '';
  /** Set while this component writes the dropdown itself, so the guard does not re-enter. */
  private suppressReportTypeChange = false;
  /**
   * Legacy `msAutoCode` (`MaintenanceBaseForm.vb`:178). Held SEPARATELY from `reservedCode()`, which is
   * the live reservation: the reservation is released the moment the user hand-edits the field, but the
   * generated string must survive that so it can be restored (`:242`).
   */
  private generatedCode = '';
  /** Legacy `msOrigCode` (`:181`) — the code an EXISTING record loaded with, restored on that path (`:244`). */
  private originalCode = '';

  readonly theForm: UntypedFormGroup = this.fb.group({
    // D-8 — labelled `Name`, per Figma. D-13 — a plain text field, no magnifier: selecting a term must
    // never load another record over the open one, so there is no term to select.
    name: ['', [Validators.required, this.customValidators.noInvalidCacheCharacters(), Validators.maxLength(80)]],
    // Code is MANDATORY here by product direction, which re-aligns this form with
    // `MaintenanceBaseForm.vb`:109 (`SetMandatory(txtCode, True)`) and away from `UserReportDefn.vb`:103's
    // local override — a divergence from legacy on this one screen, deliberately taken. MaxLength 15 and
    // the `~ \ ^` set are both legacy (`MaintenanceBaseForm.vb`:106,:110).
    code: ['', [Validators.required, Validators.maxLength(15), this.customValidators.noInvalidCacheCharacters()]],
    reportType: ['', [Validators.required]],
    reportName: [null as DictTermItem | null],
    // Derived, but a real control: legacy PERSISTS nothing here, yet the value must live on a control the
    // save payload could read rather than in a display-only computed (legacy-roundtrip-pattern.md).
    reportSqlType: [''],
    // D-15 is a FALSE divergence: `UserReportDefn.vb`:1712 does `SetMandatory(.dicGroup, True)` in the
    // Group branch, so required-in-Group-mode IS legacy. Applied conditionally in `applyMode`.
    group: [null as DictTermItem | null],
    // The two multi-select collections are now REAL controls on the form, because that is
    // `cm-dictionarymultr`'s contract: it deletes and re-registers `controls[fgName]` with its own
    // FormArray, carrying over whatever validator was declared here. Declaring them keeps the
    // duplicate validators, and the collections join `theForm.dirty` / `valueChanges` instead of needing
    // a manual `markAsDirty()` on every edit.
    crystalReports: this.fb.array([], this.customValidators.noDuplicateValidator('Report')),
    users: this.fb.array([], this.customValidators.noDuplicateValidator('User')),
    userQuestions: this.fb.array([]),
  });

  get userQuestions(): UntypedFormArray {
    return this.theForm.get('userQuestions') as UntypedFormArray;
  }

  /**
   * `cm-app-grid` declares `@Input() theForm: FormGroup` but is passed a FormArray by every existing
   * consumer (`entries.component.html`:3). The cast keeps that established contract without weakening
   * the array's type here.
   */
  get questionsGrid(): UntypedFormGroup {
    return this.userQuestions as unknown as UntypedFormGroup;
  }

  // --- Mode engine (3.4) -------------------------------------------------------------------------
  // One place, driven by `reportType()`. Deliberately NOT template getters.

  readonly isCrystal = computed(() => this.reportType() === 'Crystal');
  readonly isReporTrackReport = computed(() => this.reportType() === 'ReporTrack Report');
  readonly isReporTrackDocument = computed(() => this.reportType() === 'ReporTrack Document');
  readonly isGroup = computed(() => this.reportType() === 'ReporTrack Group');
  readonly isReporTrackItem = computed(() => this.isReporTrackReport() || this.isReporTrackDocument());

  /** `Report:` in Report mode, `Document:` in Document mode — legacy `InitForm()`. */
  readonly reportNameLabel = computed(() => (this.isReporTrackDocument() ? 'Document' : 'Report'));

  readonly reportNameDictionary = computed<keyof typeof DictionaryEnum>(() =>
    this.isReporTrackDocument() ? 'ReporTrackDocumentsOnly' : 'ReporTrackReportsOnly'
  );

  readonly groupDictionary: keyof typeof DictionaryEnum = 'AllReporTrackGroups';
  readonly crystalDictionary: keyof typeof DictionaryEnum = 'UserReportDefnCrystalReports';
  readonly userDictionary: keyof typeof DictionaryEnum = 'UserDefn';
  readonly promptTypeDictionary: keyof typeof DictionaryEnum = 'UserReportDefnPromptType';
  readonly sqlViewDictionary: keyof typeof DictionaryEnum = 'UserReportDefnSQLViewNames';
  readonly sqlColumnDictionary: keyof typeof DictionaryEnum = 'UserReportDefnSQLColumnNames';

  /**
   * D-3 is a FALSE divergence. `UserReportDefn.vb`:751 and :763 BOTH set `Enabled = False`; only
   * `Visible` is toggled (:1822-1823). Nothing here is ever selectable, so it renders as read-only text
   * rather than two permanently disabled radios.
   *
   * `:1821` — Report OR Document, and only once one is chosen.
   */
  readonly showSqlType = computed(() => this.isReporTrackItem() && !!this.reportName());

  /**
   * Derived `ReportSQLType`. A signal because `refreshSqlType` writes the control with `emitEvent: false`.
   * `null` = not derived yet; `''` is a real answer (`GetRptType` returns nothing for a custom report).
   */
  private readonly sqlType = signal<string | null>(null);

  /**
   * `UserReportDefn.vb`:1828 — `"KB"` is KBSQL, EVERY other value including empty is CSQL. Captions are the
   * legacy radios' own (`:756`, `:768`).
   */
  readonly sqlTypeLabel = computed(() => {
    const type = this.sqlType();
    if (type === null) {
      return '';
    }
    return type === 'KB' ? 'KBSQL' : 'CSQL';
  });

  /** Preview is enabled in Crystal mode with at least one question row (3.11). */
  readonly canPreview = computed(() => this.isCrystal() && this.questionCount() > 0);
  readonly questionCount = signal(0);

  readonly primaryTitle = computed(() =>
    this.data()?.mode === 'create' ? 'New user report definition' : 'User report definition'
  );

  // --- Question grid config (3.7) ----------------------------------------------------------------
  // All six columns are declared, per the collapsed-column contract in common-grid-pattern.md: every
  // control in the expanded row has a matching collapsed column, so a value is never invisible when the
  // row is closed.
  readonly questionColumns: Array<customTable> = [
    {
      tableHeader: { headerName: 'Prompt', headerCssClass: 'promptWidth', isSortEnabled: true },
      formControl: 'Prompt',
    },
    { tableHeader: { headerName: 'Type', headerCssClass: 'typeWidth' }, formControl: 'PromptType' },
    { tableHeader: { headerName: 'SQL View Name', headerCssClass: 'typeWidth' }, formControl: 'SQLViewName' },
    { tableHeader: { headerName: 'SQL Column Name', headerCssClass: 'typeWidth' }, formControl: 'SQLColumnName' },
    { tableHeader: { headerName: 'Data Type', headerCssClass: 'shortWidth' }, formControl: 'DataType' },
    { tableHeader: { headerName: 'New Line', headerCssClass: 'shortWidth' }, formControl: 'NewLine' },
  ];

  readonly questionTableParam: pTableParameters = {
    cssClass: 'color-table',
    id: QUESTION_TABLE_ID,
    dataKey: 'value.FieldID',
    lazy: true,
    responsiveLayout: 'scroll',
    // Legacy's own empty text.
    emptyGridMessage: 'No User Report Question Fields have been added.',
    actionsRowFrozen: false,
    // `Add entry`, per Figma — the same caption the Avoidable/Denied grid this is modelled on uses.
    addText: 'Add entry',
    addTitle: 'Add new User Report Question Fields',
    editText: 'Edit entry',
    deleteText: 'User Report Question Field',
    deleteTitle: 'question field?',
    tableHeight: '224px',
    heightPro: '224px',
    scrollHeight: 240,
    SelectionRequired: true,
    // CF-021 — row containment: Add / Duplicate / Close stay disabled while the open row is invalid.
    isExpandInError: true,
  };

  readonly expandedRowIndex = { ID: -1, Status: false };

  constructor() {
    // Apply whatever the host hands us. `effect` because `data` is a signal input.
    //
    // `untracked` is load-bearing, not defensive: `applyIncoming` READS signals it also WRITES
    // (`reportType()` via `isGroup()`), so without it the effect re-registers `reportType` as its own
    // dependency and every mode change re-runs the whole load — resetting the form, hiding the mode
    // section that was just selected and burning a second reserved code. `data()` is the ONLY dependency
    // this effect may have.
    effect(() => {
      const incoming = this.data();
      if (incoming) {
        untracked(() => this.applyIncoming(incoming));
      }
    });

    // `cm-app-grid`'s Add button does not mutate the FormArray — it dispatches through
    // `CmCaseManagementService.setNewRow({ length, pTableId })` and expects the CONSUMER to push the row.
    // Filtering on `pTableId` is mandatory: the subject is app-wide and every open grid sees every Add.
    this.caseManagementService
      .getNewRow()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value: unknown) => {
        const request = value as { pTableId?: string; length?: number };
        if (request?.pTableId === QUESTION_TABLE_ID) {
          this.userQuestions.push(this.buildQuestionRow(null, request.length ?? this.userQuestions.length));
          this.afterQuestionsChanged();
        }
      });

    this.theForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.publishDirty();
      this.publishState();
    });

    // When the name is cleared (e.g. via the cm-text clear button) after an auto-code was reserved,
    // release the code and clear the field — a code without a name must not persist.
    this.theForm
      .get('name')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        if (!String(value ?? '').trim() && this.reservedCode()) {
          this.releaseReservedCode();
          this.generatedCode = '';
          this.theForm.get('code')?.setValue('', { emitEvent: false });
        }
      });

    // Cancel any still-open code reservation if the component goes away without an explicit exit
    // (route away, pill close, host swap) — otherwise the number is burned (3.6).
    this.destroyRef.onDestroy(() => this.releaseReservedCode());
  }

  // --- Load --------------------------------------------------------------------------------------

  private applyIncoming(incoming: DefinitionDetailData): void {
    const defn = incoming.definition;
    this.submittedInvalid.set(incoming.restoredState?.submittedInvalid ?? false);

    this.suppressReportTypeChange = true;
    this.theForm.reset({
      name: defn?.Name ?? '',
      code: defn?.Code ?? '',
      reportType: defn?.ReportType ?? '',
      // Same DictTermItem rule as the grid's SQL fields: the name is all the record stores, and an `OID: 0`
      // term is blanked by the control as a partial — so seed a term with NO OID, not a zero one.
      reportName: DefinitionDetailComponent.toTerm(defn?.ReporTrackName),
      // NEVER read `ReportSQLType` back off a saved record: `Set^mmUserReportDefn`:623-625 overwrites the
      // caller's value with what is already on disk, so it does not round-trip. Re-derived below.
      reportSqlType: '',
      group: null,
    });
    // Cleared with the control; `refreshSqlType` re-derives it.
    this.sqlType.set(null);
    this.userQuestions.clear();
    // The two multi-select frames normally rebuild themselves from their seeds, but a frame that is
    // currently HIDDEN (no Report Type picked) has no control to do the rebuilding — so the LIVE arrays are
    // cleared here too. Otherwise rows from the previous record survive a reseed and are written into the
    // next payload, which `Set^mmUserReportDefn` would persist without complaint.
    (this.theForm.get('crystalReports') as UntypedFormArray | null)?.clear();
    (this.theForm.get('users') as UntypedFormArray | null)?.clear();
    this.reportsError.set('');
    (defn?.UserQuestions ?? []).forEach((question, index) =>
      this.userQuestions.push(this.buildQuestionRow(question, index))
    );

    // Crystal report names persist as bare TEXT, so the seeded term deliberately carries NO `OID` — the
    // same rule as `toTerm` below: an `OID: 0` object is blanked by the dictionary control as a partial.
    this.reportsSeed.set(
      (defn?.CrystalReportNames ?? []).map((row: UserReportDefnCrystalReportNames) => ({
        Report: DefinitionDetailComponent.toTerm(row?.Name) ?? '',
        ReportName: row?.Name ?? '',
      }))
    );
    this.usersSeed.set(
      (defn?.Users ?? []).map((row: UserReportDefnUsers) => ({
        // Users persist by OID (`Set^mmUserReportDefn`:694), so the real term — OID included — is seeded.
        User: {
          OID: row?.User?.OID ?? 0,
          Name: row?.User?.Name ?? '',
          Code: row?.User?.Code ?? '',
          // CF-025 — sub-level access must survive every DTO→row mapping.
          IsSecured: false,
        } as unknown as DictTermItem,
        UserName: row?.User?.Name ?? '',
      }))
    );

    this.reportType.set(defn?.ReportType ?? '');
    this.previousReportType = this.reportType();
    // A loaded record's own Name is not a "new" entry, so it must not trigger the duplicate prompt the
    // first time the user tabs through the field.
    this.lastCheckedName = (defn?.Name ?? '').trim();
    this.acceptedDuplicateName = '';
    this.originalCode = defn?.Code ?? '';
    this.generatedCode = '';
    this.reportName.set(defn?.ReporTrackName ?? '');
    this.suppressReportTypeChange = false;

    // Group mode stores the group's name in the same `ReporTrackName` slot as a report/document, so it
    // is moved onto the right control only after the mode is known.
    if (this.isGroup() && defn?.ReporTrackName) {
      this.theForm.get('group')?.setValue(DefinitionDetailComponent.toTerm(defn.ReporTrackName), { emitEvent: false });
      this.theForm.get('reportName')?.setValue(null, { emitEvent: false });
    }

    this.applyMode();
    this.afterQuestionsChanged();
    this.refreshSqlType();

    if (incoming.restoredState) {
      this.restore(incoming.restoredState);
      return;
    }
    // NO code reservation here. Legacy assigns the auto code in `dicDesc_Validated`
    // (`MaintenanceBaseForm.vb`:470-476) — i.e. only once a Name exists — so opening New and walking away
    // must not burn a number. `onNameEntered` owns it.
    this.theForm.markAsPristine();
    this.publishDirty();
  }

  private restore(state: DefinitionDetailState): void {
    this.suppressReportTypeChange = true;
    this.theForm.patchValue(state.formValue as Record<string, unknown>, { emitEvent: false });
    this.suppressReportTypeChange = false;
    this.reportsSeed.set(state.reports ?? []);
    this.usersSeed.set(state.users ?? []);
    this.reservedCode.set(state.reservedCode ?? '');
    // A restored pill carries the reservation but not the bookkeeping, so the reserved code is also what
    // the restore path has to treat as "the code we generated".
    this.generatedCode = state.reservedCode ?? '';
    this.reportType.set((this.theForm.get('reportType')?.value as string) ?? '');
    this.previousReportType = this.reportType();
    this.reportName.set(((this.theForm.get('reportName')?.value as DictTermItem)?.Name as string) ?? '');
    this.applyMode();
    this.theForm.markAsDirty();
    this.publishDirty();
  }

  // --- Question rows -----------------------------------------------------------------------------

  /**
   * One question row. `FieldID` and `isNew` are `cm-app-grid`'s own bookkeeping — the grid's `dataKey`
   * is `value.FieldID` and its Duplicate/Delete both key off it, so a row without them breaks the grid,
   * not just the save.
   */
  private buildQuestionRow(question: UserReportDefnUserQuestions | null, fieldId: number): UntypedFormGroup {
    const row = this.fb.group({
      FieldID: [fieldId],
      isNew: [!question],
      // D-10 — the blanket `noInvalidCacheCharacters()` on Prompt. Legacy constrains it not at all, so
      // this is a `Codebase standard` divergence, signed off, and it only rejects `~ \ ^`.
      Prompt: [question?.Prompt ?? '', [Validators.required, this.customValidators.noInvalidCacheCharacters()]],
      // `Set^mmUserReportDefn`:661 persists PromptType by **Name**, not OID — the reverse of
      // `Users[].User` (:694), which persists by OID. So the whole DictTerm is held here and both members
      // are sent. `cm-app-grid`'s `duplicateRow` clones `control.value` wholesale, which is exactly what
      // makes a duplicated row carry the Name as well as the OID (D-5) rather than an empty prompt type.
      PromptType: [
        DefinitionDetailComponent.toPromptTypeTerm(question?.PromptType),
        [Validators.required, this.customValidators.dictionaryRequiredValidator()],
      ],
      // These two are `cm-dictionary` controls, so their value must be a DictTermItem, NOT the bare name
      // string the DTO carries — `DictionaryComponent.value` reads `val.Name` to decide what to display and
      // renders NOTHING for a string, which is why a saved row showed its values in the collapsed summary
      // (the grid cell falls back to `value` itself) but an EMPTY editor when expanded.
      SQLViewName: [DefinitionDetailComponent.toTerm(question?.SQLViewName)],
      SQLColumnName: [DefinitionDetailComponent.toTerm(question?.SQLColumnName)],
      DataType: [question?.DataType ?? ''],
      NewLine: [question?.NewLine ?? ''],
    });
    this.lastSqlView.set(row, question?.SQLViewName ?? '');
    return row;
  }

  // `cm-dictionary` emits `changed` on its OWN initial `writeValue`, not just on a real user edit — so
  // the load-time patch of a saved row fires `onQuestionFieldChanged(row, 'SQLViewName')` too. Baselined
  // per row here so that call is told apart from a genuine view change (see `onQuestionFieldChanged`).
  private readonly lastSqlView = new WeakMap<UntypedFormGroup, string>();

  /**
   * Rows that have already been asked (regardless of Yes/No) "Do you want a range of dates?" for their
   * CURRENT SQL View. Same root cause as `lastSqlView` above — the SQLColumnName lookup fires `changed`
   * on its own `writeValue`, not just on a real pick — but here the un-guarded re-fire wasn't just a
   * wrong clear, it re-ran `offerDateRange`: merely EXPANDING the paired "To: …" row `offerDateRange`
   * itself creates (`patchValue`'d with the same DATE column) asked the question again, and each `Yes`
   * appended ANOTHER paired row whose Prompt was built from the row's OWN (already `"To: "`-prefixed)
   * text — a runaway "To: To: To: …" cascade with one extra row per re-fire. Cleared on a genuine
   * SQLViewName change so picking a different view can still offer the range once.
   */
  private readonly dateRangeOffered = new WeakSet<UntypedFormGroup>();

  // Per-row SQL Column Name `beforeLookup` hooks, cached so the template binding is stable.
  private readonly sqlColumnHooks = new WeakMap<UntypedFormGroup, () => Observable<boolean>>();

  /**
   * A persisted SQL view/column name as a DictTermItem the dictionary control can display.
   *
   * **Deliberately no `OID`.** Legacy stores only the text and resolves the OID lazily, on demand, via
   * `UserReportDefnSQLViewOIDGet` (`UserReportDefn.vb`:1493-1500) — `CellOIDValue = 0` on a loaded row is
   * legacy's own "not resolved yet". An OID of `0` here would be worse than absent: the control's setter
   * blanks any `OID === 0` object outright as a partial (`dictionary.component.ts`:132-134), which is the
   * same empty field by another route.
   */
  private static toTerm(name: string | null | undefined): DictTermItem | null {
    return name ? ({ Name: name, Code: '' } as DictTermItem) : null;
  }

  /**
   * AB#1775697 — a loaded prompt type as the same full term the lookup picks (OID + display Name + Code).
   * `Get` returns `{ OID, Name: <Code> }`; a row saved before this fix carries the long Name with `OID` blank
   * (unresolvable by `Get`:113), so the stored text is also matched against the Names — which heals the row
   * instead of leaving it stuck on Required. Unknown text is passed through untouched.
   */
  private static toPromptTypeTerm(term: DictTerm | null | undefined): DictTermItem | null {
    if (!term) {
      return null;
    }
    const oid = Number(term.OID ?? 0);
    const text = String(term.Name ?? '').trim();
    const match =
      PROMPT_TYPES.find((type) => type.OID === oid) ??
      PROMPT_TYPES.find((type) => type.Name === text || type.Code === text);
    return (match ? { ...match } : term) as unknown as DictTermItem;
  }

  /** AB#1775697 — the text `Set^mmUserReportDefn`:661 must persist for a prompt type: its legacy Code. */
  private static promptTypeWireName(term: DictTermItem | null): string {
    const oid = Number(term?.OID ?? 0);
    return PROMPT_TYPES.find((type) => type.OID === oid)?.Code ?? String(term?.Code || term?.Name || '');
  }

  /** The display/persisted text behind a dictionary-backed grid control. */
  private static termName(value: unknown): string {
    return String((value as DictTermItem | null)?.Name ?? '');
  }

  private afterQuestionsChanged(): void {
    this.questionCount.set(this.userQuestions.length);
    // Re-apply the Prompt Type 2/5 lock and the SQL Column dependency lock on every load and every
    // structural change (3.8).
    this.userQuestions.controls.forEach((row) => {
      this.applyPromptTypeLock(row as UntypedFormGroup);
      this.applySqlColumnLock(row as UntypedFormGroup);
    });
  }

  onQuestionRowDeleted(): void {
    // `cm-app-grid` has already removed the row from the FormArray and marked it dirty; the count and
    // the Preview gate are what still need refreshing here.
    this.afterQuestionsChanged();
    this.publishDirty();
    this.publishState();
  }

  onExpandedRowChanged(state: { ID: unknown; Status: unknown }): void {
    this.expandedRowIndex.ID = Number(state?.ID ?? -1);
    this.expandedRowIndex.Status = !!state?.Status;
  }

  /**
   * The `grdQuestions_AfterColUpdate` port (3.8). Runs on view/column/prompt-type change for one row.
   */
  onQuestionFieldChanged(row: UntypedFormGroup, changedControl?: 'SQLViewName' | 'SQLColumnName'): void {
    const promptTypeOid = this.promptTypeOid(row);

    // A row that ALREADY carries a resolved DATE type before this fire — a duplicated row (`cm-app-grid`'s
    // `duplicateRow` clones control values directly, bypassing `buildQuestionRow`/`lastSqlView`) or a
    // loaded row — is not a genuine pick; the fire is the SQLViewName/SQLColumnName control's own initial
    // `changed` on `writeValue` (same quirk as `lastSqlView` above), not a user action. Mark it answered
    // so the date-range question below is not re-asked for state that was already there.
    if (row.get('DataType')?.value === 'DATE' && !this.dateRangeOffered.has(row)) {
      this.dateRangeOffered.add(row);
    }

    // Legacy blanks the Data Type FIRST, unconditionally (`:1196`), and only re-derives it when both the
    // view and the column are present — so a cleared view leaves no stale type behind.
    row.get('DataType')?.setValue('', { emitEvent: false });

    // Prompt Type 2 (free text) and 5 (user id) have no SQL source at all: clear AND disable both
    // lookups, and 5 additionally fixes the data type to 'UP'.
    if (promptTypeOid === '2' || promptTypeOid === '5') {
      // `null`, not `''` — these hold DictTermItems, and the control's own "cleared" value is a null term.
      row.get('SQLViewName')?.setValue(null, { emitEvent: false });
      row.get('SQLColumnName')?.setValue(null, { emitEvent: false });
      if (promptTypeOid === '5') {
        row.get('DataType')?.setValue('UP', { emitEvent: false });
      }
      this.applyPromptTypeLock(row);
      return;
    }
    this.applyPromptTypeLock(row);
    this.applySqlColumnLock(row);

    const view = DefinitionDetailComponent.termName(row.get('SQLViewName')?.value);
    // Legacy wipes SQL Column Name when the view TEXT actually changes (`UserReportDefn.vb`:1174-1180) — guarded
    // against `lastSqlView` because `cm-dictionary` also fires `changed` on a saved row's initial load.
    if (changedControl === 'SQLViewName' && view !== this.lastSqlView.get(row)) {
      row.get('SQLColumnName')?.setValue(null, { emitEvent: false });
      // A genuinely different view can legitimately raise the date-range question again.
      this.dateRangeOffered.delete(row);
    }
    this.lastSqlView.set(row, view);
    // Legacy primes the column session on view change (`UserReportDefn.vb`:1263-1269), not just on focus (AB#1755478).
    if (view) {
      this.reportingService.primeSqlColumns(view).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }

    const column = DefinitionDetailComponent.termName(row.get('SQLColumnName')?.value);
    if (!view || !column) {
      return;
    }
    this.reportingService
      .getQuestionFieldDataType(view, column)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((dataType) => {
        // `setValue` onto the control the save payload reads — not a display-only computed. A computed
        // here is the "saves in Angular, blank in legacy" class (legacy-roundtrip-pattern.md).
        let resolved = dataType ?? '';
        // Prompt Type 3 (list box) over a dictionary-backed field is rewritten to the multi-select
        // `MDICT\<n>` form. The rewrite target is the **DATA TYPE**, not the view name: legacy reads the
        // type into `sTag` (`:1202`) and writes `"MDICT\" & dictnum` back to `CellText(4, …)` — column 4
        // is Data Type (`:1244-1258`). Rewriting the view name instead corrupts the view reference and
        // never produces a multi-select prompt.
        if (this.promptTypeOid(row) === '3' && resolved.includes('DICT\\')) {
          resolved = `MDICT\\${resolved.split('\\')[1] ?? ''}`;
        }
        row.get('DataType')?.setValue(resolved, { emitEvent: false });
        // The stored New Line value is the WORD, not a flag (`:1205`, and `:1432` reads it back by
        // comparing against `"New Line"`).
        if (!row.get('NewLine')?.value) {
          row.get('NewLine')?.setValue(NEW_LINE, { emitEvent: false });
        }
        // Prompt Type 4 over a DATE field offers a range, which legacy implements by appending a
        // paired "To:" row rather than by widening the one row. Asked at most once per row per view
        // (`dateRangeOffered`) — see its declaration for why the guard is needed.
        if (this.promptTypeOid(row) === '4' && resolved.toUpperCase() === 'DATE' && !this.dateRangeOffered.has(row)) {
          this.dateRangeOffered.add(row);
          this.offerDateRange(row);
        }
      });
  }

  /** A view must be chosen before a column can be looked up (3.8). Priming itself is `sqlColumnBeforeLookup`. */
  onSqlColumnFocus(row: UntypedFormGroup): void {
    if (!DefinitionDetailComponent.termName(row.get('SQLViewName')?.value)) {
      this.toastService.ErrorToast('A view name must be entered before choosing a column name.');
    }
  }

  /**
   * SQL Column Name `beforeLookup`: the column dictionary has to be BUILT in the session before it can return
   * anything — legacy `grdQuestions_BeforeDictionaryLookup` (`UserReportDefn.vb`:1484-1500): resolve the view's
   * OID, then `UserReportDefnColumnLoad` it. The session holds ONE view's columns and the lookup names no view,
   * so every lookup (typeahead and search modal) waits for its own row's view to be primed. Fire-and-forget
   * priming let the lookup race the load and return `Dict: []`.
   */
  sqlColumnBeforeLookup(row: UntypedFormGroup): () => Observable<boolean> {
    if (!this.sqlColumnHooks.has(row)) {
      this.sqlColumnHooks.set(row, () =>
        this.reportingService.primeSqlColumns(DefinitionDetailComponent.termName(row.get('SQLViewName')?.value))
      );
    }
    return this.sqlColumnHooks.get(row);
  }

  /**
   * The prompt type as legacy branches on it: the **OID** (`1`..`5`), never the `Code`.
   *
   * `DictEnumLoad^mmUserReportDefn`:196-200 hard-codes the five terms as `OID → name_D1_code`, and the
   * codes are WORDS, not numbers — `ComboYN` (1), `Label` (2), `List` (3), `Text Box` (4 **and** 5). So
   * `Code` is neither numeric nor unique, and every legacy branch reads `CellOIDValue(1, row)` instead:
   * the 2/5 lock (`UserReportDefn.vb`:1282), the DATE range offer (:1213), the `MDICT\` rewrite (:1245)
   * and the Preview's field-type mapping (:1387). Comparing `Code` against `'2'`/`'5'` matches nothing,
   * which silently disables all four.
   */
  private promptTypeOid(row: UntypedFormGroup): string {
    const term = row.get('PromptType')?.value as DictTermItem | null;
    return String(term?.OID ?? '');
  }

  /**
   * Prompt Type 2/5 lock. Applied on edit AND re-applied on load, so a stored row is not editable.
   *
   * It also owns the two SQL fields' **mandatory** state, because legacy keys both off the same prompt
   * type: `grdQuestions_RowColChange` (`UserReportDefn.vb`:1327-1352) and `CheckLastRowBeforeSave`
   * (:1611-1621) require grid columns 0-3 — Prompt, Type, SQL View Name, SQL Column Name — on every row
   * whose prompt type is not 2 (Label) or 5 (UP), and require only Prompt on the two that are. Enablement
   * alone is not that rule: a disabled control is excluded from the group's validity either way, so
   * without the validators the row stayed valid with both SQL fields empty and Save went through
   * (CF-001). Both validators are needed — `Validators.required` misses a `cm-dictionary` cleared to
   * `{ OID: 0, Name: '' }` (a truthy object), and `dictionaryRequiredValidator()` misses a null value and
   * a loaded row, whose term deliberately carries no `OID` at all (see `toTerm`).
   */
  private applyPromptTypeLock(row: UntypedFormGroup): void {
    const code = this.promptTypeOid(row);
    const locked = code === '2' || code === '5';
    ['SQLViewName', 'SQLColumnName'].forEach((name) => {
      const control = row.get(name);
      if (!control) {
        return;
      }
      // Array form, never `Validators.compose` (common-validator-pattern.md §2).
      control.setValidators(locked ? [] : [Validators.required, this.customValidators.dictionaryRequiredValidator()]);
      control.updateValueAndValidity({ emitEvent: false });
      if (locked && control.enabled) {
        control.disable({ emitEvent: false });
      } else if (!locked && control.disabled) {
        control.enable({ emitEvent: false });
      }
    });
  }

  /**
   * Is this row's SQL View / SQL Column mandatory? Drives the template's asterisk off the SAME prompt-type
   * reading `applyPromptTypeLock` validates against, so the label and the validator cannot disagree.
   */
  isSqlRequired(row: UntypedFormGroup | null | undefined): boolean {
    if (!row) {
      return false;
    }
    const code = this.promptTypeOid(row);
    return code !== '2' && code !== '5';
  }

  /**
   * Does any question row fail the row-completeness rule? Used only to pick the save-blocked WORDING —
   * legacy's own "Every row must be complete." (`CheckLastRowBeforeSave`, `UserReportDefn.vb`:1611-1621)
   * instead of the generic pair. Scoped to `required`-class errors so a different row error (e.g.
   * `invalidCacheCharacters` on Prompt) still falls through to the generic message.
   */
  private hasIncompleteQuestionRow(): boolean {
    return this.userQuestions.controls.some((row) =>
      ['Prompt', 'PromptType', 'SQLViewName', 'SQLColumnName'].some((name) =>
        (row as UntypedFormGroup).get(name)?.hasError('required')
      )
    );
  }

  /**
   * SQL Column Name is only meaningful once a SQL View Name is chosen — the column dictionary is built
   * from the view (`onSqlColumnFocus`), so without a view the column lookup is always empty. Disable and
   * clear it when the view is absent; re-enable when one is present. Does not interfere with the Prompt
   * Type 2/5 lock: if the view control is already disabled by that lock, nothing is touched here.
   */
  private applySqlColumnLock(row: UntypedFormGroup): void {
    const viewControl = row.get('SQLViewName');
    const columnControl = row.get('SQLColumnName');
    if (!viewControl || !columnControl) {
      return;
    }
    if (viewControl.disabled) {
      return;
    }
    const hasView = !!DefinitionDetailComponent.termName(viewControl.value);
    if (!hasView && columnControl.enabled) {
      columnControl.setValue(null, { emitEvent: false });
      columnControl.disable({ emitEvent: false });
    } else if (hasView && columnControl.disabled) {
      columnControl.enable({ emitEvent: false });
    }
  }

  /** Confirm, then append the paired `To:` row legacy appends for a Prompt Type 4 DATE range. */
  private offerDateRange(row: UntypedFormGroup): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Date Range',
        message: 'Do you want to prompt for a range of dates ?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // CF-008 — only the affirmative value mutates anything; a dismiss leaves `value` unset.
      if (messageRef?.content?.value !== 'Yes') {
        return;
      }
      const source = row.getRawValue() as Record<string, unknown>;
      const paired = this.buildQuestionRow(null, this.nextFieldId());
      paired.patchValue({ ...source, FieldID: this.nextFieldId(), isNew: true }, { emitEvent: false });
      paired.get('Prompt')?.setValue(`To: ${String(source.Prompt ?? '')}`, { emitEvent: false });
      // Legacy puts the SECOND date on a new line and moves the first onto the same line (`:1234-1236`).
      paired.get('NewLine')?.setValue(NEW_LINE, { emitEvent: false });
      row.get('NewLine')?.setValue(SAME_LINE, { emitEvent: false });
      // The paired row IS the answer to the range question — it must never ask it again for itself once
      // expanded (it carries the same DATE column, which would otherwise re-fire `offerDateRange` on
      // this row too and cascade a "To: To: …" row per re-fire).
      this.dateRangeOffered.add(paired);
      this.userQuestions.push(paired);
      this.afterQuestionsChanged();
      this.theForm.markAsDirty();
    });
  }

  private nextFieldId(): number {
    const ids = this.userQuestions.value as Array<{ FieldID?: number }>;
    return ids.length ? Math.max(...ids.map((row) => Number(row?.FieldID ?? 0))) + 1 : 0;
  }

  // --- Mode changes ------------------------------------------------------------------------------

  /**
   * Report Type changed (3.5). D-2 — the dropdown shows no clear-`x`, so this only ever receives one of
   * the four values; a mandatory field whose cleared state legacy cannot represent must not be
   * clearable.
   */
  onReportTypeChanged(value: string): void {
    if (this.suppressReportTypeChange || value === this.previousReportType) {
      return;
    }
    const leavingCrystalWithQuestions =
      this.previousReportType === 'Crystal' && this.userQuestions.length > 0 && value !== 'Crystal';
    if (!leavingCrystalWithQuestions) {
      this.commitReportType(value);
      return;
    }

    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Change Report Type',
        message: 'User Report Question Fields will be deleted.\n\nContinue ?',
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
      // CF-008 — Continue is the only branch that discards rows; anything else restores the previous
      // value, which is legacy's `cboType.Tag` behaviour.
      if (messageRef?.content?.value === 'Continue') {
        this.userQuestions.clear();
        this.afterQuestionsChanged();
        this.commitReportType(value);
      } else {
        this.restorePreviousReportType();
      }
    });
  }

  private commitReportType(value: string): void {
    this.previousReportType = value;
    this.theForm.get('reportType')?.setValue(value);
    this.reportType.set(value);
    // `InitForm()` blanks all three on EVERY type change, not just entering Crystal (`UserReportDefn.vb`
    // :1670, :1693, :1699, :1715, :1722). Report↔Document matters most: different dictionaries, so a
    // carried-over value can no longer be looked up. Mode fallout, so written without re-entering the guard.
    this.theForm.get('reportName')?.setValue(null, { emitEvent: false });
    this.theForm.get('group')?.setValue(null, { emitEvent: false });
    this.reportName.set('');
    // Live array as well as the seed — the seed only lands next change detection, and the payload reads the array.
    this.reportsSeed.set([]);
    (this.theForm.get('crystalReports') as UntypedFormArray | null)?.clear();
    this.reportsError.set('');
    this.applyMode();
    this.refreshSqlType();
    this.publishState();
  }

  /**
   * AB#1808881: `cm-staticdropdown`/`sympl-dropdown` is event-based, NOT a CVA (see the template's note
   * at the `cm-staticdropdown` binding) — its own click handler mutates its internal `value` Prop the
   * instant the user picks an option, bypassing the `(dropdownValueChanged)` round-trip entirely. Because
   * `onReportTypeChanged` never calls `commitReportType` before this confirm modal resolves, `reportType`
   * (and `theForm`'s control) never actually left the previous type on the Angular side — so writing them
   * back to the SAME value they already held is a no-op from Angular's own change-detection diffing: the
   * `[value]="reportType()"` binding never re-fires, and the dropdown's self-mutated, now-stale display
   * never gets corrected. `forceValue` writes the native element's property directly, bypassing that
   * dirty-check, so the resync happens in one synchronous step — no transient value, no flicker. The
   * sibling `cm-dictionary`-based restore (`group-sheet.component.ts`'s `restorePreviousFunction`)
   * doesn't need this: a CVA's `writeValue()` is always called by `setValue`/`patchValue`, with no such
   * dirty-check skip.
   */
  private restorePreviousReportType(): void {
    this.suppressReportTypeChange = true;
    this.theForm.get('reportType')?.setValue(this.previousReportType, { emitEvent: false });
    this.reportType.set(this.previousReportType);
    this.reportTypeDropdown?.forceValue(this.previousReportType);
    this.suppressReportTypeChange = false;
    this.applyMode();
  }

  /**
   * The `InitForm()` port: conditional mandatory state per mode. Visibility is the template's job via
   * the `computed()`s above; what cannot live in the template is the validator wiring.
   */
  private applyMode(): void {
    const reportNameControl = this.theForm.get('reportName');
    const groupControl = this.theForm.get('group');

    if (this.isReporTrackItem()) {
      reportNameControl?.setValidators([Validators.required, this.customValidators.dictionaryRequiredValidator()]);
    } else {
      reportNameControl?.setValidators(null);
    }
    // D-15 — required in Group mode is legacy (`UserReportDefn.vb`:1712), not an added rule.
    groupControl?.setValidators(
      this.isGroup() ? [Validators.required, this.customValidators.dictionaryRequiredValidator()] : null
    );

    reportNameControl?.updateValueAndValidity({ emitEvent: false });
    groupControl?.updateValueAndValidity({ emitEvent: false });
  }

  /** Report/document selection changed — re-derive the SQL type and re-check the document lock. */
  onReportNameChanged(): void {
    const term = this.theForm.get('reportName')?.value as DictTermItem | null;
    this.reportName.set(term?.Name ?? '');
    this.refreshSqlType();
    if (this.isReporTrackDocument() && term?.Name) {
      // The document carries a SECOND lock, held alongside the definition's own; the host releases it.
      this.reportingService
        .getDocumentInfo(term.Name)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (info) => {
            if (info?.LockMessage) {
              this.toastService.ErrorToast(info.LockMessage);
            }
            this.documentLockId.set(info?.LockID ?? 0);
          },
          error: () => this.toastService.ErrorToast('Unable to resolve the selected document'),
        });
    }
    this.publishState();
  }

  readonly documentLockId = signal(0);

  /**
   * Re-derive `reportSqlType` and `setValue` it onto the control. Always derived, never round-tripped —
   * `Set^mmUserReportDefn`:623-625 makes it write-once on insert.
   */
  private refreshSqlType(): void {
    if (!this.isReporTrackItem() || !this.reportName()) {
      this.theForm.get('reportSqlType')?.setValue('', { emitEvent: false });
      this.sqlType.set(null);
      return;
    }
    this.reportingService
      .getReportSqlType(this.reportName())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((type) => {
        this.theForm.get('reportSqlType')?.setValue(type ?? '', { emitEvent: false });
        this.sqlType.set(type ?? '');
      });
  }

  // --- Multi-select collections (3.9) ------------------------------------------------------------

  /**
   * Live rows off one of the two `cm-dictionarymultr` FormArrays.
   *
   * CF-016 — filtered on a REAL value, never on a fixed length. The control always keeps one trailing
   * empty row (`fillLastItem`), so a length-based read sends a blank row to the server.
   */
  private currentRows<T>(fgName: string): T[] {
    const fa = this.theForm.get(fgName) as UntypedFormArray | null;
    const key = fgName === 'users' ? 'User' : 'Report';
    return ((fa?.value ?? []) as Array<Record<string, unknown>>).filter(
      (row) => !!(row?.[key] as DictTermItem | null)?.Name
    ) as T[];
  }

  private currentReportRows(): CrystalReportRow[] {
    return this.currentRows<CrystalReportRow>('crystalReports');
  }

  private currentUserRows(): UserRow[] {
    return this.currentRows<UserRow>('users');
  }

  onReportsChanged(): void {
    // The array lives on `theForm`, so `valueChanges` has already published dirty and state. Only the
    // collection-level error still needs clearing — it is held in a signal `valueChanges` cannot see.
    if (this.currentReportRows().length > 0 && this.reportsError()) {
      this.reportsError.set('');
    }
    this.publishState();
  }

  onUsersChanged(): void {
    this.publishState();
  }

  // --- Name entry: duplicate check + code assignment ---------------------------------------------

  /**
   * The `dicDesc_Validating` / `dicDesc_Validated` port (`MaintenanceBaseForm.vb`:363-496).
   *
   * Legacy does three things when focus leaves the Name field, in this order, and all three are here:
   *   1. an all-blanks entry is blanked outright (`:365-372`);
   *   2. a CHANGED, non-empty name is checked for a duplicate and, if there is one, the user is asked
   *      *"This term already exists. / Add this term also?"* — **No restores the previous text** (empty on a
   *      new record, so the field clears), **Yes lets the duplicate stand** (`:390-405`);
   *   3. only then, on a new record with an empty Code, is the auto code assigned (`:470-476`).
   */
  /**
   * Is `name` already taken by another record?
   *
   * Answered from the list rows the host already holds — same comparison as
   * `ReportingService.isDuplicateDefinitionName` (trimmed, case-insensitive, own OID excluded), but with no
   * `UserReportDefnList` round-trip. Falls back to the service when there are no rows, so the check is
   * never silently skipped.
   */
  private checkDuplicateName(name: string, oid: number): Observable<boolean> {
    const rows = this.existingRows();
    if (!rows.length) {
      return this.reportingService.isDuplicateDefinitionName(name, oid);
    }
    const candidate = name.trim().toLowerCase();
    return of(rows.some((row) => row.oid !== oid && (row.name ?? '').trim().toLowerCase() === candidate));
  }

  onNameEntered(): void {
    const control = this.theForm.get('name');
    const name = String(control?.value ?? '').trim();

    if (!name) {
      // Entered all blanks — legacy empties the field rather than storing whitespace.
      if (control?.value) {
        control.setValue('', { emitEvent: false });
      }
      this.lastCheckedName = '';
      this.acceptedDuplicateName = '';
      return;
    }

    // Legacy's `msDescText` guard: an unchanged name is not re-checked, so tabbing back through the field
    // does not re-ask a question the user already answered.
    if (name === this.lastCheckedName) {
      this.afterNameSettled();
      return;
    }
    this.lastCheckedName = name;
    this.acceptedDuplicateName = '';

    const oid = this.data()?.definition?.OID ?? 0;
    this.checkDuplicateName(name, oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isDuplicate) => {
        if (!isDuplicate) {
          this.afterNameSettled();
          return;
        }
        this.confirmDuplicateName(
          () => {
            this.acceptedDuplicateName = name;
            this.afterNameSettled();
          },
          () => this.clearName()
        );
      });
  }

  /**
   * *"This term already exists. / Add this term also?"* — legacy's exact wording and its Yes-default
   * (`Utilities.vb`:929-932). Shared by the field-level check and the save-time safety net so the two can
   * never ask differently. CF-008 — only the affirmative value proceeds; a dismiss is a No.
   */
  private confirmDuplicateName(onYes: () => void, onNo: () => void): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Duplicate Name',
        message: 'This term already exists.\n\nAdd this term also?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'No', value: 'No', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          { text: 'Yes', value: 'Yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (messageRef?.content?.value === 'Yes') {
        onYes();
      } else {
        onNo();
      }
    });
  }

  /** The No branch: legacy restores the previous text, which on a new record means an empty field. */
  private clearName(): void {
    this.theForm.get('name')?.setValue('', { emitEvent: false });
    this.lastCheckedName = '';
    this.acceptedDuplicateName = '';
    this.publishState();
  }

  // --- Code reservation (3.6) --------------------------------------------------------------------

  /**
   * Everything the Code field owes the Name field's focus-out, in legacy's order: put back a code that was
   * cleared (a rejected duplicate, or a hand-cleared field), and only then assign one if there still is none.
   */
  private afterNameSettled(): void {
    this.restoreCodeIfCleared();
    this.assignCodeIfNeeded();
  }

  /**
   * Restore the code that was there before a duplicate was typed over it — legacy's `FormDataSave` restore
   * (`MaintenanceBaseForm.vb`:241-245), deferred to the next focus-out of Name so the user first SEES which
   * value was rejected instead of having it silently swapped underneath them.
   *
   * A new record restores the generated code, an existing one the code it loaded with — the same two
   * branches legacy picks between on `dicDesc.OID = 0`.
   */
  private restoreCodeIfCleared(): void {
    const control = this.theForm.get('code');
    if (String(control?.value ?? '').trim()) {
      return;
    }
    const isNewRecord = this.data()?.mode === 'create' && (this.data()?.definition?.OID ?? 0) === 0;
    const restored = isNewRecord ? this.generatedCode : this.originalCode;
    if (!restored) {
      return;
    }
    control?.setValue(restored, { emitEvent: false });
    // Ours again, so commit-on-save / cancel-on-exit stays paired: `onCodeEdited` released the reservation
    // when the user typed over it, and putting the value back has to put the obligation back with it.
    if (isNewRecord) {
      this.reservedCode.set(restored);
    }
    this.publishState();
  }

  /** Legacy assigns the auto code only for a NEW record whose Code is still empty (`:470-476`). */
  private assignCodeIfNeeded(): void {
    if (this.data()?.mode !== 'create' || (this.data()?.definition?.OID ?? 0) !== 0) {
      return;
    }
    if (this.reservedCode() || String(this.theForm.get('code')?.value ?? '')) {
      return;
    }
    this.reserveCodeForNewRecord();
  }

  private reserveCodeForNewRecord(): void {
    this.reportingService
      .reserveCode(Dictionary.UserReportDefinition529)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (code) => {
          if (!code) {
            return;
          }
          this.reservedCode.set(code);
          // Kept beyond the reservation's own life, so a rejected duplicate can be restored to it.
          this.generatedCode = code;
          // `setValue`, not a placeholder — the save payload reads this control.
          this.theForm.get('code')?.setValue(code, { emitEvent: false });
        },
        error: () => this.toastService.ErrorToast('Unable to reserve a code'),
      });
  }

  /** The user hand-edited the code, so the reservation is no longer ours to commit (3.6). */
  onCodeEdited(): void {
    const reserved = this.reservedCode();
    if (reserved && String(this.theForm.get('code')?.value ?? '') !== reserved) {
      this.releaseReservedCode();
    }
  }

  private releaseReservedCode(): void {
    const code = this.reservedCode();
    if (!code) {
      return;
    }
    this.reservedCode.set('');
    // Deliberately not `takeUntilDestroyed` — this also runs FROM `onDestroy`, where that operator would
    // cancel the request before it left.
    this.reportingService.cancelCode(Dictionary.UserReportDefinition529, code).subscribe();
  }

  // --- Exit / save -------------------------------------------------------------------------------

  onCancel(): void {
    this.requestDiscard(
      () => { this.releaseReservedCode(); this.closed.emit(); },
      () => this.onSave(true)
    );
  }

  /**
   * The dirty guard the host also routes its own exits through, so the confirm and the pill's dirty
   * badge can never disagree — they read the same `isDirty()`.
   *
   * When `save` is provided (Cancel button path), the standard 3-button CM modal is shown.
   * When omitted (pill-close path), "Save Changes" is excluded — navigating away mid-save is confusing.
   */
  requestDiscard(proceed: () => void, save?: () => void): void {
    if (!this.isDirty()) {
      proceed();
      return;
    }
    const saveButton = save
      ? [{ text: 'Save Changes', value: 'Save', buttonType: MessageButtonType.primary, action: MessageAction.save }]
      : [];
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Unsaved Changes',
        message: 'Would you like to save your changes before closing this page?',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.tertiary, action: MessageAction.close },
          { text: 'Discard Changes', value: 'Discard', buttonType: MessageButtonType.secondary, action: MessageAction.save },
          ...saveButton,
        ],
      },
      'message-dialog'
    );
    const messageRef = this.modalService.show(MessageComponent, modalOptions);
    messageRef.onHidden?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      // CF-008 — Cancel and the modal's own dismiss both leave `value` unset, so the edits stay put.
      if (messageRef?.content?.value === 'Discard') {
        proceed();
      } else if (messageRef?.content?.value === 'Save') {
        save?.();
      }
    });
  }

  isDirty(): boolean {
    return this.theForm.dirty;
  }

  /** `Save` (stays open) and `Save & close` differ only in the `close` flag (D-7). */
  onSave(close: boolean): void {
    this.submittedInvalid.set(true);
    updateFormValidity(this.theForm);

    // Crystal mode requires at least one report row (AB#1807787 — the repo-standard mandatory-field
    // message and the common failed-save toast, matching every other field on this form).
    if (this.isCrystal() && this.currentReportRows().length === 0) {
      this.reportsError.set('Required');
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      return;
    }
    if (this.theForm.invalid) {
      // An incomplete question row gets legacy's own wording rather than the generic pair — it is the
      // message the rule has always raised (`UserReportDefn.vb`:1611-1621) and it says WHICH rule failed,
      // where "One or more problems found" over a collapsed grid says nothing.
      if (this.isCrystal() && this.hasIncompleteQuestionRow()) {
        this.toastService.genericToast(
          'Cannot Save Form',
          'Every row must be complete.\nAny changes made to the data on this form were not saved.',
          'error'
        );
        return;
      }
      // The repo-standard failed-validation pair. This component has no ModuleComponent and no tabs
      // enum, so it raises the toast `processInvalidSave` would have raised rather than calling it.
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      return;
    }

    const name = String(this.theForm.get('name')?.value ?? '').trim();
    const oid = this.data()?.definition?.OID ?? 0;

    // Safety net for the field-level check in `onNameEntered` — a name can reach Save unchecked (paste +
    // click Save without ever leaving the field). It ASKS rather than blocks: legacy permits a duplicate
    // name once the user has confirmed it (`Utilities.vb`:920-935), so a hard block here would make the
    // Yes answer unhonourable. `checkDuplicateName` answers from the list rows, so this no longer delays
    // `UserReportDefnSet` behind a `UserReportDefnList` round-trip.
    this.isSaving.set(true);
    this.checkDuplicateName(name, oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((isDuplicate) => {
        if (!isDuplicate || this.acceptedDuplicateName === name) {
          this.saveAfterCodeCheck(oid, close);
          return;
        }
        this.isSaving.set(false);
        this.confirmDuplicateName(
          () => {
            this.acceptedDuplicateName = name;
            this.lastCheckedName = name;
            this.isSaving.set(true);
            this.saveAfterCodeCheck(oid, close);
          },
          () => {
            // No — the name is gone, so there is nothing to save. Surface the now-empty mandatory field.
            this.clearName();
            this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
          }
        );
      });
  }

  /**
   * The duplicate-CODE gate, and the one place `performSave` is reached from.
   *
   * Unlike the duplicate-NAME check this **blocks** and does not ask: `FormDataSave`
   * (`MaintenanceBaseForm.vb`:233-251) returns `False` outright, because a code is the dictionary's key
   * for lookups — there is no "add this one also" to honour.
   */
  private saveAfterCodeCheck(oid: number, close: boolean): void {
    const code = String(this.theForm.get('code')?.value ?? '').trim();
    this.reportingService
      .codeDuplicateOwner(Dictionary.UserReportDefinition529, code, oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (owner) => {
          if (!owner) {
            this.performSave(oid, close);
            return;
          }
          this.isSaving.set(false);
          this.rejectDuplicateCode(owner);
        },
        error: () => {
          // A check that could not run must NOT be read as "the code is free" — the save is refused, not
          // waved through, so a duplicate can never be created by a failed lookup.
          this.isSaving.set(false);
          this.toastService.ErrorToast('Unable to verify the code', 'Please try again.');
        },
      });
  }

  /**
   * Refuse the save and clear the offending code, with legacy's two messages in legacy's order:
   * `Code already assigned to <owner>` (`Utilities.vb`:909-910), then the stop-save line
   * (`MaintenanceBaseForm.vb`:240 through `ErrorMessageStopSaveDisplay`, which appends the second
   * sentence — `Utilities.vb`:1115).
   */
  private rejectDuplicateCode(owner: string): void {
    this.toastService.ErrorToast('Code already assigned to', owner);
    this.toastService.genericToast(
      'Cannot Save Form',
      'Duplicate code not allowed. Restoring original code.\nAny changes made to the data on this form were not saved.',
      'error'
    );
    // Cleared rather than overwritten in place: the field is left empty and mandatory, so the refusal is
    // visible, and the previous code comes back on the next focus-out of Name (`restoreCodeIfCleared`).
    this.theForm.get('code')?.setValue('', { emitEvent: false });
    // Code is mandatory, so the now-empty field owes its own error — `emitEvent: false` above means
    // validity has to be re-run explicitly.
    updateFormValidity(this.theForm);
    this.publishState();
  }

  private performSave(oid: number, close: boolean): void {
    const payload = this.buildPayload(oid);
    this.reportingService
      .saveUserReportDefinition(payload, oid === 0)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (savedOid) => {
          this.isSaving.set(false);
          const code = this.reservedCode();
          if (code) {
            this.reservedCode.set('');
            this.reportingService.commitCode(Dictionary.UserReportDefinition529, code).subscribe();
          }
          this.theForm.markAsPristine();
          this.publishDirty();
          this.toastService.genericToast('Saved successfully', `${payload.Name} saved.`, 'success');
          // The host owns what happens next, because both branches are lock operations:
          // `Set^mmUserReportDefn`:711 releases the lock UNCONDITIONALLY, so a plain Save leaves the
          // record open but unlocked and the host must RE-ACQUIRE; only `Save & close` may leave it
          // released (D-7 × CF-027 row 3).
          this.saved.emit({ oid: savedOid || oid, close });
        },
        error: () => {
          this.isSaving.set(false);
          this.toastService.ErrorToast(`Unable to save ${payload.Name}`, 'Please try again.');
        },
      });
  }

  /**
   * Build the wire payload.
   *
   * Three contract rules, all verified against `Set^mmUserReportDefn` and all silent-data-loss classes
   * if broken (CF-016 / CF-027):
   *
   *   1. **`ReportType` is sent as the full four-value text.** It is NOT collapsed to the bare
   *      `"ReporTrack"` literal. `Set` (:635-648) branches on the LONG values only, so a bare
   *      `"ReporTrack"` matches no branch, `Repnames` stays empty, the report association is wiped —
   *      and the save still returns an OID and reports success. (The task file's own 3.13 says to
   *      collapse it; that instruction is wrong and is corrected in the file.)
   *   2. **The child collections are sent complete every time.** `Set` opens by killing every child node
   *      (:626), so a null or short array DELETES those rows and still returns an OID.
   *   3. **`UserQuestions[].PromptType` carries `Name` as well as `OID`** — it persists by Name (:661),
   *      the reverse of `Users[].User`, which persists by OID (:694).
   *
   * `ReportSQLType` is deliberately absent: it is write-once on insert (:623-625), so sending it is at
   * best a no-op and at worst misleading. `ReportName` is likewise absent — it is dead code in the
   * legacy form and was never a persisted member.
   */
  private buildPayload(oid: number): UserReportDefn {
    const value = this.theForm.getRawValue() as {
      name: string;
      code: string;
      reportType: string;
      reportName: DictTermItem | null;
      group: DictTermItem | null;
      userQuestions: Array<Record<string, unknown>>;
    };

    // Group mode stores the group's name in the same slot a report/document name uses.
    const reporTrackName = this.isGroup()
      ? value.group?.Name ?? ''
      : this.isReporTrackItem()
      ? value.reportName?.Name ?? ''
      : '';

    return {
      OID: oid,
      Name: value.name?.trim() ?? '',
      Code: value.code ?? '',
      // Rule 1 — the full text, never collapsed.
      ReportType: value.reportType ?? '',
      ReporTrackName: reporTrackName,
      // Rule 2 — complete collections, never null and never short.
      CrystalReportNames: this.isCrystal()
        ? this.currentReportRows().map(
            (row) => ({ Name: (row.Report as DictTermItem)?.Name ?? '' } as UserReportDefnCrystalReportNames)
          )
        : [],
      Users: this.currentUserRows().map((row) => {
        const term = row.User as DictTermItem;
        return {
          User: { OID: Number(term?.OID ?? 0), Name: term?.Name ?? '', Code: term?.Code ?? '' },
        } as UserReportDefnUsers;
      }),
      UserQuestions: this.isCrystal()
        ? (value.userQuestions ?? []).map((row) => {
            const promptType = row.PromptType as DictTermItem | null;
            return {
              Prompt: String(row.Prompt ?? ''),
              // Rule 3 — both members. An OID-only DictTerm stores an EMPTY prompt type, and the Name member
              // must carry the legacy CODE, not the display Name (AB#1775697 — see `PROMPT_TYPES`).
              PromptType: {
                OID: promptType?.OID ?? 0,
                Name: DefinitionDetailComponent.promptTypeWireName(promptType),
                Code: promptType?.Code ?? '',
              },
              DataType: String(row.DataType ?? ''),
              // The wire members are the bare NAMES; the controls hold DictTermItems so the dictionary can
              // render them, so unwrap here rather than stringifying an object into the payload.
              SQLViewName: DefinitionDetailComponent.termName(row.SQLViewName),
              SQLColumnName: DefinitionDetailComponent.termName(row.SQLColumnName),
              NewLine: String(row.NewLine ?? ''),
            } as UserReportDefnUserQuestions;
          })
        : [],
    } as UserReportDefn;
  }

  // --- Preview (3.11) ----------------------------------------------------------------------------

  /**
   * Read-only preview of the prompts this definition will ask for. **Not** a report viewer (D-12).
   */
  onPreview(): void {
    if (!this.canPreview()) {
      return;
    }
    const modalOptions = Utilities.getModalOptions<QuestionPreviewComponent>(
      {
        questions: (this.userQuestions.getRawValue() as Array<Record<string, unknown>>).map((row) => ({
          prompt: String(row.Prompt ?? ''),
          // The OID, because that is what `btnPreview_Click` branches on (`UserReportDefn.vb`:1387).
          promptTypeOid: Number((row.PromptType as DictTermItem | null)?.OID ?? 0),
          promptTypeName: String((row.PromptType as DictTermItem | null)?.Name ?? ''),
          dataType: String(row.DataType ?? ''),
          newLine: String(row.NewLine ?? '') === NEW_LINE,
        })),
      },
      'preview-report-modal'
    );
    this.modalService.show(QuestionPreviewComponent, modalOptions);
  }

  // --- Error surfacing ---------------------------------------------------------------------------

  validationError(field: AbstractControl | null): string | boolean {
    return Utilities.validationError(field, '', this.submittedInvalid());
  }

  hasError(field: AbstractControl | null): boolean {
    return Utilities.hasError(field, this.submittedInvalid());
  }

  // --- Host plumbing -----------------------------------------------------------------------------

  private publishDirty(): void {
    this.dirtyChanged.emit(this.isDirty());
  }

  private publishState(): void {
    this.stateChanged.emit({
      formValue: this.theForm.getRawValue(),
      reports: this.currentReportRows(),
      users: this.currentUserRows(),
      reservedCode: this.reservedCode(),
      submittedInvalid: this.submittedInvalid(),
    });
  }
}
