import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormControl, FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components/dist/types/model/SymplDropdownOption.model';
import { Dictionary } from 'projects/cm-midas-api/model/dictionary';
import { DictTerm } from 'projects/cm-midas-api/model/dictTerm';
import { ReporTrackDataSource } from 'projects/cm-midas-api/model/reporTrackDataSource';
import { ReporTrackDataSourceField } from 'projects/cm-midas-api/model/reporTrackDataSourceField';
import { ReporTrackFormula } from 'projects/cm-midas-api/model/reporTrackFormula';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { fieldSqlDataType, SqlDataType, sqlDataTypeFromName } from '../../../../services/canvas-rules';
import { VALUE_REQUIRED_MESSAGE } from '../../../../services/criteria-tree';
import { fieldKey, isTraversable, pickDisplayName, sortAttributes } from '../../../../services/field-tree';
import { TraversalAttributeModalComponent } from '../../../traversal-attribute-modal/traversal-attribute-modal.component';
import {
  LIST_OPERATORS,
  operatorLabel,
  ParameterType,
  RANGE_OPERATORS,
  REPORT_OPERATORS,
  ReportOperator,
  resolveDateShortcut,
  VALUELESS_OPERATORS,
} from '../../../../services/record-selection-data';
import { FieldTreeSelection } from '../../../field-picker/field-picker.component';
import { SourceFieldPickerComponent } from '../source-field-picker/source-field-picker.component';

/** Which chooser the dialog shows (prototype `initialFieldSource`, `ReportDefinitionPage.tsx:777`). */
export type CriterionKind = 'field' | 'formula';

/** One inline attribute level: the pointed-at table and the field chosen from it. */
interface AttributeLevel {
  source: ReporTrackDataSource;
  chosen: ReporTrackDataSourceField | null;
}

/** What Save hands back: the criterion, and the sources the chosen field needs listed (root → subtable). */
export interface CriterionModalResult {
  parameter: ReporTrackReportParameter;
  sourcePath: ReporTrackDataSource[];
}

/** `data-testid` constants. */
export const CriterionModalTestIds = {
  dialog: 'rde-criterion-dialog',
  close: 'rde-criterion-close',
  kind: 'rde-criterion-kind',
  field: 'rde-criterion-field',
  attribute: 'rde-criterion-attribute',
  formula: 'rde-criterion-formula',
  formulaSearch: 'rde-criterion-formula-search',
  operator: 'rde-criterion-operator',
  mode: 'rde-criterion-mode',
  value1: 'rde-criterion-value-1',
  value2: 'rde-criterion-value-2',
  listValue: 'rde-criterion-list-value',
  addListValue: 'rde-criterion-add-list-value',
  lookup: 'rde-criterion-lookup',
  displayable: 'rde-criterion-displayable',
  error: 'rde-criterion-error',
  cancel: 'rde-criterion-cancel',
  save: 'rde-criterion-save',
} as const;

/** Characters Cache rejects (`CMValidators.noInvalidCacheCharacters`, `validators.ts:861-891`) — D-7. */
const INVALID_CACHE_CHARACTERS = /[~^\\]/;
/** Date bounds — user-report-processing.component.ts:2406-2407. */
const MIN_DATE = new Date(1800, 0, 1);
const MAX_DATE = new Date(2700, 0, 1);

/**
 * "Define Selection Criterion" — legacy `SQLReporting/SelectionCriteria.vb`. Legacy paths are relative to
 * `grc-cm-application-midasplus`.
 *
 * Contract:
 *  - the field tree + traversal (the shared `field-picker` / traversal dialog); `DataSourceFields` is one
 *    `Schema.Table.Field` per hop; `DisplayName` the hops' names joined with a space (`FieldPicker.vb:833-845`);
 *  - all 14 operators in enum order, none filtered by data type (`:812-829`; D-9 resolved: all 14);
 *  - "Choose Values at Report Time" (default, `:453-455`) → `PromptForValues`, no values; "Choose Values Now";
 *    the `*Entered` operators take no value and force Now (`:483-491`);
 *  - value controls by operator and lookup (`ChooseControl`, `:469-551`): range → two values, low then high
 *    (`PredicateValues(0)` / `(1)`, `:408-416`); list → many; Standard dictionary fields pick terms, except range /
 *    greater / less / like which take text (`:515-521`);
 *  - `PredicateValuesIsCode` when the last field ends in `.CODE` on a lookup (`:665-670`, `:951`) — a single code term
 *    posts `{OID: 0, Name: '', Code}` (`:952-960`);
 *  - a value is mandatory only in Now mode — `VALUE_REQUIRED_MESSAGE` (`FieldProcessingBaseForm.vb:659-663`);
 *  - "Displayable in output" → `DisplayInSelCritSpFld` (default True, `ReportParameter.vb:20`).
 *
 * Divergences: Encounter / Patient / SeekerProvider lookups and dictionaries `NotDefinedInEnum` have their own
 * legacy pickers (`:688-715`) that are not ported — for those fields only "Choose Values at Report Time" is offered,
 * with the reason shown, rather than accepting free text legacy would never have stored. Date values resolve legacy's
 * `T` / `T±n` shortcuts to `M/d/yyyy` on entry, as legacy's date box does. Formula criteria (Phase 10) pick from the
 * detail formulas available to the report's sources — a searchable list rather than legacy's Formula button that
 * opened the whole library. Layout follows the prototype `CriterionModal` (`ReportDefinitionPage.tsx:761-1516`):
 * chooser first, Condition / Value only after a pick.
 */
@Component({
  selector: 'cm-app-rde-criterion-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, CmCoreModule, SourceFieldPickerComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [CMValidators],
  templateUrl: './criterion-modal.component.html',
  styleUrl: './criterion-modal.component.scss',
})
export class CriterionModalComponent implements OnInit, OnDestroy {
  private reportingService = inject(ReportingService);
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);
  private toastService = inject(ToastNotificationService);
  private readonly cv = inject(CMValidators);
  private readonly dateSyntax = this.cv.dateSyntaxValidator();

  readonly testIds = CriterionModalTestIds;

  // ---- initialState
  trees: ReporTrackDataSource[] = [];
  /** Detail formulas available to the report's sources — legacy's Formula button (`SelectionCriteria.vb:1020-1030`). */
  formulas: ReporTrackFormula[] = [];
  parameter: ReporTrackReportParameter = null;
  tempOid = 0;
  logicalJoin = 'AND';
  containerOid = 0;
  readOnly = false;
  /** Add field / Add formula fix the chooser; `null` (group "Add condition", edit) shows the Field / Formula radios. */
  kind: CriterionKind | null = null;

  readonly saved = new EventEmitter<CriterionModalResult>();

  readonly fieldSource = signal<CriterionKind>('field');
  readonly kindFixed = signal(false);
  readonly formulaTerm = signal('');
  readonly kindOptions: { key: CriterionKind; text: string }[] = [
    { key: 'field', text: 'Field' },
    { key: 'formula', text: 'Formula' },
  ];
  readonly title = computed(() => {
    const verb = this.parameter ? 'Edit' : 'Add';
    if (!this.kindFixed() && !this.parameter) {
      return 'Add data / formula criterion';
    }
    return `${verb} ${this.fieldSource()}`;
  });
  readonly filteredFormulas = computed<ReporTrackFormula[]>(() => {
    const needle = this.formulaTerm().trim().toLowerCase();
    const all = (this.formulas ?? []).filter((f) => (f.OID ?? 0) > 0);
    return needle ? all.filter((f) => (f.DisplayName ?? '').toLowerCase().includes(needle)) : all;
  });
  readonly selectedFieldKey = computed(() => this.pendingField()?.field ? fieldKey(this.pendingField().field) : (this.fieldKeys()[0] ?? ''));

  // ---- inline attribute (prototype `:1080-1135`; legacy FieldSelectionDialog.vb, up to three levels)
  /** The pointer field picked in the navigator, awaiting its attribute chain. */
  readonly pendingField = signal<FieldTreeSelection | null>(null);
  readonly attributeLevels = signal<AttributeLevel[]>([]);
  readonly attributeLoading = signal(false);
  readonly attributeError = signal('');
  /** Levels picked in the "Select field attribute" dialog after the inline one. */
  readonly deeperChain = signal<ReporTrackDataSourceField[]>([]);
  readonly attributeOptions = (level: AttributeLevel): ISymplDropdownOption[] =>
    sortAttributes(level.source.Fields ?? []).map((f) => ({ key: fieldKey(f), text: f.DisplayName ?? '' }));

  readonly treesSignal = signal<ReporTrackDataSource[]>([]);
  readonly fieldKeys = signal<string[]>([]);
  readonly displayName = signal('');
  readonly lastField = signal<ReporTrackDataSourceField>(null);
  readonly sourcePath = signal<ReporTrackDataSource[]>([]);
  readonly hasMethod = signal(false);
  readonly operator = signal<string>('EqualTo');
  readonly mode = signal<'report' | 'now'>('report');
  readonly value1 = signal('');
  readonly value2 = signal('');
  readonly listValues = signal<string[]>(['']);
  readonly terms = signal<DictTerm[]>([]);
  readonly displayable = signal(true);
  readonly submitted = signal(false);
  readonly blurred = signal<ReadonlySet<string>>(new Set());
  readonly errorMessage = signal('');
  /** A formula criterion's `FormulaOID` (0 = a field criterion). */
  readonly formulaOid = signal(0);
  /** The formula's `ResultDataType` name — a formula criterion's data type (`ReportParameter.DataType`, `:71-89`). */
  readonly formulaResultType = signal('');
  readonly isFormula = computed(() => this.formulaOid() > 0);
  readonly hasSelection = computed(() => this.isFormula() || this.fieldKeys().length > 0);

  readonly operatorOptions: ISymplDropdownOption[] = REPORT_OPERATORS.map((name) => ({ key: name, text: operatorLabel(name) }));
  /** Value timing with captions (prototype `:1273-1293`); native radios, since `sympl-radio-group` has no caption. */
  readonly modeOptions = [
    { key: 'now', text: 'Fixed value', caption: 'Set a value now' },
    { key: 'report', text: 'Ask when running', caption: 'Prompt user each time' },
  ] as const;

  readonly isValueless = computed(() => VALUELESS_OPERATORS.includes(this.operator() as ReportOperator));
  readonly isRange = computed(() => RANGE_OPERATORS.includes(this.operator() as ReportOperator));
  readonly isList = computed(() => LIST_OPERATORS.includes(this.operator() as ReportOperator));
  readonly lookupType = computed(() => (this.lastField()?.LookupType ?? 'None') || 'None');
  readonly lookupDictionary = computed(() => this.lastField()?.LookupDictionary ?? '');
  /** A Standard dictionary lookup this dialog can open. */
  readonly isDictionaryLookup = computed(
    () =>
      this.lookupType() === 'Standard' &&
      !!this.lookupDictionary() &&
      this.lookupDictionary() !== 'None' &&
      this.lookupDictionary() !== 'NotDefinedInEnum'
  );
  /** A lookup whose legacy picker is not ported — Now mode is not offered. */
  readonly nowUnsupported = computed(
    () =>
      ['Encounter', 'Patient', 'SeekerProvider'].includes(this.lookupType()) ||
      (this.lookupType() === 'Standard' && this.lookupDictionary() === 'NotDefinedInEnum')
  );
  /** Terms are picked (not typed) for single / list operators on a dictionary field (`SelectionCriteria.vb:663-685`). */
  readonly picksTerms = computed(
    () => this.isDictionaryLookup() && !this.isRange() && !['GreaterThan', 'NotGreaterThan', 'LessThan', 'NotLessThan', 'IsLike', 'IsNotLike'].includes(this.operator())
  );
  readonly returnsCode = computed(() => this.isDictionaryLookup() && /\.CODE$/i.test(this.fieldKeys()[this.fieldKeys().length - 1] ?? ''));
  /** Field types arrive raw from IRIS (`FILEMANDATE`, `TIMESTAMP`, …); formula result types as enum names. */
  readonly isDateField = computed(() =>
    [SqlDataType.Date, SqlDataType.DateTime, SqlDataType.Moment].includes(
      this.isFormula() ? sqlDataTypeFromName(this.formulaResultType()) : fieldSqlDataType(this.lastField()?.SQLDataType ?? '')
    )
  );
  /** Date box for a non-lookup date value except Like (`SelectionCriteria.vb:635-659`, `:771-779`). */
  readonly usesDateControl = computed(
    () => this.isDateField() && this.lookupType() === 'None' && !['IsLike', 'IsNotLike'].includes(this.operator())
  );
  /**
   * The criterion's `ReporTrack_SQLDataType` name, derived as legacy's read-only `ReportParameter.DataType`
   * (`Reporting/ReportParameter.vb:71-89`): the last field's type (`TimeAsString` when `TimeAsText`), else the
   * formula's result type. The run-time prompt only renders date inputs for a `Date`/`DateTime`/`Moment` criterion
   * (`parameter-processor.service.ts`), so it must travel on the parameter. `''` while a formula's type is unknown.
   */
  private readonly dataTypeName = computed(() => {
    if (this.isFormula()) {
      return this.formulaResultType();
    }
    if (this.lastField()?.TimeAsText) {
      return 'TimeAsString';
    }
    const type = fieldSqlDataType(this.lastField()?.SQLDataType ?? '');
    return type === SqlDataType.StringValue ? 'String' : SqlDataType[type];
  });
  readonly effectiveMode = computed<'report' | 'now'>(() => (this.isValueless() ? 'now' : this.mode()));

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.treesSignal.set(this.trees ?? []);
    this.kindFixed.set(!!this.kind);
    this.fieldSource.set(this.kind ?? 'field');
    const p = this.parameter;
    if (!p) {
      return;
    }
    if ((p.FormulaOID ?? 0) > 0 && !p.DataSourceFields?.length) {
      this.fieldSource.set('formula');
      this.formulaOid.set(p.FormulaOID);
      const known = (this.formulas ?? []).find((f) => f.OID === p.FormulaOID);
      if (known) {
        this.formulaResultType.set(known.ResultDataType ?? '');
      } else {
        // Not offered for this report's sources — still editable; its type is read without a lock.
        this.reportingService
          .getFormula(p.FormulaOID)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe({ next: (f) => this.formulaResultType.set(f?.ResultDataType ?? ''), error: () => undefined });
      }
    }
    this.fieldKeys.set([...(p.DataSourceFields ?? [])]);
    this.displayName.set(p.DisplayName ?? '');
    this.hasMethod.set(!!p.HasMethod);
    this.operator.set(p.Operator || 'EqualTo');
    this.mode.set(p.PromptForValues ? 'report' : 'now');
    this.displayable.set(p.DisplayInSelCritSpFld !== false);
    const values = p.PredicateValues ?? [];
    const text = (term: DictTerm): string => (p.PredicateValuesIsCode ? term?.Code : term?.Name) ?? '';
    this.value1.set(text(values[0]));
    this.value2.set(text(values[1]));
    this.listValues.set(values.length ? values.map(text) : ['']);
    this.terms.set([...values]);
    const last = p.DataSourceFields?.[p.DataSourceFields.length - 1];
    if (last) {
      this.reportingService
        .getDataSourceField(last)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ next: (field) => this.lastField.set(field ?? null), error: () => this.lastField.set(null) });
    }
  }

  ngOnDestroy(): void {
    this.saved.complete();
  }

  /**
   * A field from the tree. A pointer field (`FieldPicker.vb:655-667`) gets its attribute inline — an "Attribute"
   * dropdown under the navigator (prototype `:1080-1135`) instead of legacy's separate dialog.
   */
  onFieldPicked(selection: FieldTreeSelection): void {
    this.attributeLevels.set([]);
    this.attributeError.set('');
    if (!isTraversable(selection.field)) {
      this.pendingField.set(null);
      this.setPick(selection, [selection.field]);
      return;
    }
    this.pendingField.set(selection);
    this.clearPick();
    this.loadAttributeLevel(selection.field, 0);
  }

  /**
   * First level of the chain, inline: `ReporTrackIndirectFieldDictCreate(ForeignKeyTo, 0)` (`FieldSelectionDialog.vb:453`),
   * pre-selecting the table's `DefaultField` (`PopulateDefaultField`, `:497-514`).
   */
  private loadAttributeLevel(via: ReporTrackDataSourceField, level: number): void {
    const foreignKeyTo = via?.ForeignKeyTo ?? '';
    const failed = `Unable to locate the data source (${foreignKeyTo}) referenced by the currently selected field.`;
    this.attributeLoading.set(true);
    this.reportingService
      .getTraversalSource(foreignKeyTo, level)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (source) => {
          this.attributeLoading.set(false);
          if (!source?.Fields?.length) {
            this.attributeError.set(failed);
            return;
          }
          this.attributeLevels.set([{ source, chosen: null }]);
          const fallback = source.Fields.find((f) => !!f.DefaultField);
          if (fallback) {
            this.chooseAttribute(fallback, false);
          }
        },
        error: () => {
          this.attributeLoading.set(false);
          this.attributeError.set(failed);
        },
      });
  }

  onAttribute(event: Event): void {
    const key = String((event as CustomEvent<string | number>).detail ?? '');
    const field = (this.attributeLevels()[0]?.source.Fields ?? []).find((f) => fieldKey(f) === key);
    if (field) {
      this.chooseAttribute(field, true);
    }
  }

  /**
   * Choose the inline attribute; the pick becomes base + attribute. A pointer attribute the user chose opens the
   * "Select field attribute" dialog for the deeper levels (from level 1, so legacy's three-level cap holds). Cancelling
   * it keeps the pointer attribute itself, which legacy also accepts.
   */
  private chooseAttribute(field: ReporTrackDataSourceField, fromUser: boolean): void {
    const selection = this.pendingField();
    const level = this.attributeLevels()[0];
    if (!selection || !level) {
      return;
    }
    this.attributeLevels.set([{ ...level, chosen: field }]);
    this.deeperChain.set([]);
    this.setPick(selection, [selection.field, field]);
    if (!fromUser || !isTraversable(field)) {
      return;
    }
    const ref = this.modalService.show(
      TraversalAttributeModalComponent,
      Utilities.getModalOptions<TraversalAttributeModalComponent>(
        { sourceName: selection.source.DisplayName ?? '', baseField: field, startLevel: 1 },
        'modal-dialog-centered rde-traversal-dialog'
      )
    );
    ref.content?.confirmed
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((chain: ReporTrackDataSourceField[]) => {
        this.deeperChain.set(chain);
        this.setPick(selection, [selection.field, field, ...chain]);
      });
  }

  attributeKey(level: AttributeLevel): string {
    return level.chosen ? fieldKey(level.chosen) : '';
  }

  private clearPick(): void {
    this.fieldKeys.set([]);
    this.displayName.set('');
    this.lastField.set(null);
    this.sourcePath.set([]);
    this.hasMethod.set(false);
  }

  /**
   * A formula instead of a field — legacy `UseFormulaLibraryData` (`SelectionCriteria.vb:1034-1057`): the field list is
   * cleared, `Formula` / `FormulaOID` set, and the criterion is named `<formula> (Formula)`.
   */
  onFormulaPicked(formula: ReporTrackFormula): void {
    if (!formula || this.readOnly) {
      return;
    }
    this.fieldKeys.set([]);
    this.displayName.set(`${formula.DisplayName ?? ''} (Formula)`);
    this.lastField.set(null);
    this.sourcePath.set([]);
    this.hasMethod.set(false);
    this.formulaOid.set(formula.OID);
    this.formulaResultType.set(formula.ResultDataType ?? '');
    this.terms.set([]);
    this.value1.set('');
    this.value2.set('');
    this.listValues.set(['']);
    this.blurred.set(new Set());
  }

  private setPick(selection: FieldTreeSelection, fields: ReporTrackDataSourceField[]): void {
    this.formulaOid.set(0);
    this.formulaResultType.set('');
    this.fieldKeys.set(fields.map(fieldKey));
    this.displayName.set(pickDisplayName({ source: selection.source, sourcePath: selection.sourcePath, fields }));
    this.lastField.set(fields[fields.length - 1]);
    this.sourcePath.set(selection.sourcePath);
    this.hasMethod.set(fields.some((f) => !!f.HasMethod));
    this.terms.set([]);
    this.value1.set('');
    this.value2.set('');
    this.listValues.set(['']);
    this.blurred.set(new Set());
  }

  /** Field / Formula switch clears the pick (prototype `:997-1005`). */
  onKind(next: CriterionKind): void {
    if (next === this.fieldSource()) {
      return;
    }
    this.fieldSource.set(next);
    this.pendingField.set(null);
    this.attributeLevels.set([]);
    this.attributeError.set('');
    this.fieldKeys.set([]);
    this.displayName.set('');
    this.lastField.set(null);
    this.sourcePath.set([]);
    this.hasMethod.set(false);
    this.formulaOid.set(0);
    this.formulaResultType.set('');
    this.terms.set([]);
    this.value1.set('');
    this.value2.set('');
    this.listValues.set(['']);
    this.blurred.set(new Set());
  }

  onFormulaSearch(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.formulaTerm.set(typeof detail === 'string' ? detail : ((event.target as HTMLInputElement)?.value ?? ''));
  }

  onOperator(event: Event): void {
    this.operator.set(String((event as CustomEvent<string | number>).detail ?? 'EqualTo'));
    this.terms.set([]);
  }

  onMode(key: 'report' | 'now'): void {
    this.mode.set(key);
  }

  onText(target: 'value1' | 'value2', event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this[target].set(typeof detail === 'string' ? detail : '');
  }

  /** Legacy `DateTextBox_Validating` (`validate.vb:687-735`): a date shortcut becomes `M/d/yyyy` on tab-out. */
  onValueBlur(target: 'value1' | 'value2'): void {
    this.markBlurred(target);
    if (this.isDateField()) {
      this[target].update((text) => this.resolveValue(text));
    }
  }

  onListBlur(index: number): void {
    this.markBlurred('list', index);
    if (this.isDateField()) {
      this.listValues.update((list) => list.map((v, i) => (i === index ? this.resolveValue(v) : v)));
    }
  }

  /** Format errors show from first tab-out (per list row); Required stays submit-only. */
  markBlurred(target: 'value1' | 'value2' | 'list', index = 0): void {
    this.blurred.update((set) => new Set(set).add(target === 'list' ? `list-${index}` : target));
  }

  onDate(target: 'value1' | 'value2', value: string): void {
    this[target].set(value ?? '');
  }

  onListDate(index: number, value: string): void {
    this.listValues.update((list) => list.map((v, i) => (i === index ? (value ?? '') : v)));
  }

  onListText(index: number, event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.listValues.update((list) => list.map((v, i) => (i === index ? (typeof detail === 'string' ? detail : v) : v)));
  }

  addListValue(): void {
    this.listValues.update((list) => [...list, '']);
  }

  removeListValue(index: number): void {
    this.listValues.update((list) => (list.length > 1 ? list.filter((_, i) => i !== index) : ['']));
  }

  onDisplayable(event: Event): void {
    this.displayable.set(!!(event as CustomEvent<boolean>).detail);
  }

  /** The dictionary picker — the shared `DictLookupComponent` over the field's own `LookupDictionary`. */
  openLookup(): void {
    const multiple = this.isList();
    const ref = this.modalService.show(
      DictLookupComponent,
      Utilities.getModalOptions<DictLookupComponent>(
        {
          dictionary: this.lookupDictionary() as Dictionary,
          lookuptitle: this.displayName(),
          fieldLabelText: this.displayName(),
          selectionMode: multiple ? 'multiple' : 'single',
          searchSelectors: ['Code', 'Description'],
          ignoreList: multiple ? this.terms().map((t) => t.OID).filter((oid) => !!oid) : [],
        },
        'dictionary-lookup-modal',
        false
      )
    );
    ref.onHide?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const picked = (ref.content?.selectedData ?? []).filter((t) => (t?.OID ?? 0) > 0);
      if (!picked.length) {
        return;
      }
      this.terms.update((current) => (multiple ? [...current, ...picked.filter((t) => !current.some((c) => c.OID === t.OID))] : [picked[0]]));
    });
  }

  removeTerm(index: number): void {
    this.terms.update((list) => list.filter((_, i) => i !== index));
  }

  termText(term: DictTerm): string {
    return (this.returnsCode() ? term?.Code || term?.Name : term?.Name) ?? '';
  }

  /** Legacy date box: `T` / `T±n` become `M/d/yyyy` as soon as they are entered (on blur, and again at Save). */
  private resolveValue(text: string): string {
    const trimmed = (text ?? '').trim();
    return this.isDateField() ? (resolveDateShortcut(trimmed) ?? trimmed) : trimmed;
  }

  /** Validation error, or `''` (CF-001 — every blocker is rendered). */
  validationError(): string {
    if (!this.hasSelection()) {
      return this.fieldSource() === 'formula' ? 'Select a formula.' : 'Select a field.';
    }
    if (this.effectiveMode() === 'report') {
      return '';
    }
    if (this.nowUnsupported() && !this.isValueless()) {
      return 'Values for this field can only be chosen at report time in this release.';
    }
    if (this.isValueless()) {
      return '';
    }
    const texts = this.picksTerms()
      ? []
      : this.isRange()
        ? [this.value1(), this.value2()]
        : this.isList()
          ? this.listValues().filter((v) => v.trim())
          : [this.value1()];
    if (this.picksTerms() ? !this.terms().length : !texts.length || texts.some((v) => !v.trim())) {
      return VALUE_REQUIRED_MESSAGE;
    }
    const bad = texts.find((v) => INVALID_CACHE_CHARACTERS.test(v));
    if (bad) {
      return this.invalidCharsMessage(bad);
    }
    if (this.isRange()) {
      return this.dateError('value1') || this.dateError('value2');
    }
    return this.isList() ? (this.listValues().map((_, i) => this.dateError('list', i)).find((e) => !!e) ?? '') : this.dateError('value1');
  }

  /** Date bounds as user-report-processing.component.ts:2406-2546 (legacy `validate.vb:883-904`, `:970-990`). */
  private dateError(target: 'value1' | 'value2' | 'list', index = 0): string {
    if (!this.usesDateControl()) {
      return '';
    }
    const text = this.resolveValue((target === 'list' ? this.listValues()[index] : this[target]()) ?? '');
    const date = text ? new Date(text) : null;
    if (!date) {
      return '';
    }
    // new Date rolls an impossible M/D/YYYY (02/30/2021) over to 03/02 — the syntax check rejects it, as the run-time prompt does.
    const impossible = /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(text) && 'dateSyntax' in (this.dateSyntax(new FormControl(text)) ?? {});
    if (isNaN(date.getTime()) || date < MIN_DATE || impossible) {
      return 'Invalid date';
    }
    if (date >= MAX_DATE) {
      return 'Invalid date';
    }
    if (target === 'list' || !this.isRange()) {
      return '';
    }
    const start = new Date(this.resolveValue(this.value1()));
    const end = new Date(this.resolveValue(this.value2()));
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start <= end || start < MIN_DATE || end >= MAX_DATE) {
      return '';
    }
    return target === 'value1' ? 'Start cannot be after End' : 'End cannot be before Start';
  }

  /** Value is entered in this dialog (Fixed value, an operator that takes one, a field that allows it). */
  private valueEditable(): boolean {
    return this.effectiveMode() === 'now' && !this.isValueless() && !this.nowUnsupported();
  }

  /** Field-level value error for `[errorMessage]` (red border + text under the field), after a save attempt. */
  valueError(target: 'value1' | 'value2' | 'list', index = 0): string {
    if (!this.valueEditable() || this.picksTerms()) {
      return '';
    }
    const text = (target === 'list' ? this.listValues()[index] : this[target]()) ?? '';
    // `^ ~ \` show live while typing, as every other Cache-bound text field (`CMValidators.noInvalidCacheCharacters`).
    const invalid = this.invalidCharsMessage(text);
    if (invalid) {
      return invalid;
    }
    const submitted = this.submitted();
    const blurKey = target === 'list' ? `list-${index}` : target;
    if (!submitted && !this.blurred().has(blurKey)) {
      return '';
    }
    if (target === 'list') {
      if (index === 0 && !this.listValues().some((v) => v.trim())) {
        return submitted ? 'Required' : '';
      }
      return this.dateError('list', index);
    }
    if (!text.trim()) {
      return submitted ? 'Required' : '';
    }
    return this.dateError(target);
  }

  /** Same rule and message as every other Cache-bound field: `CMValidators.noInvalidCacheCharacters` + `noInvalidCacheCharactersErrMsg`. */
  private invalidCharsMessage(text: string): string {
    const result = this.cv.noInvalidCacheCharacters()({ value: text } as AbstractControl);
    return result ? CMValidators.noInvalidCacheCharactersErrMsg(result.invalidCacheCharacters) : '';
  }

  /** Dictionary-term value error, under the chosen-values list. */
  termsError(): string {
    return this.submitted() && this.valueEditable() && this.picksTerms() && !this.terms().length ? 'Required' : '';
  }

  private hasValueError(): boolean {
    const list = this.isList() ? this.listValues().some((_, i) => !!this.valueError('list', i)) : false;
    const range = this.isRange() ? !!this.valueError('value1') || !!this.valueError('value2') : false;
    const single = !this.isList() && !this.isRange() ? !!this.valueError('value1') : false;
    return list || range || single || !!this.termsError();
  }

  private predicateValues(): { values: DictTerm[]; isCode: boolean } {
    if (this.effectiveMode() === 'report' || this.isValueless()) {
      return { values: [], isCode: false };
    }
    if (this.picksTerms()) {
      const code = this.returnsCode();
      if (this.isList()) {
        return { values: this.terms().map((t) => (code ? { OID: t.OID, Name: '', Code: t.Code } : { OID: t.OID, Name: t.Name })), isCode: code };
      }
      const term = this.terms()[0];
      return { values: [code ? { OID: 0, Name: '', Code: term.Code } : { OID: term.OID, Name: term.Name }], isCode: code };
    }
    if (this.isRange()) {
      // Legacy's second range box never sets ReturnDicCode, so a range always posts IsCode False.
      return { values: [{ OID: 0, Name: this.resolveValue(this.value1()) }, { OID: 0, Name: this.resolveValue(this.value2()) }], isCode: false };
    }
    if (this.isList()) {
      return { values: this.listValues().filter((v) => v.trim()).map((v) => ({ OID: 0, Name: this.resolveValue(v) })), isCode: false };
    }
    return { values: [{ OID: 0, Name: this.resolveValue(this.value1()) }], isCode: false };
  }

  save(): void {
    if (this.readOnly) {
      return;
    }
    this.submitted.set(true);
    const error = this.validationError();
    // Value errors show on the field itself; only the rest go to the dialog-level line.
    this.errorMessage.set(this.hasValueError() ? '' : error);
    if (error) {
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      return;
    }
    const original = this.parameter;
    const formula = this.isFormula();
    const sameField = !formula && !!original && (original.DataSourceFields ?? []).join('|') === this.fieldKeys().join('|');
    // Same identity question as `sameField`, for the formula half of the pick: editing an existing formula
    // criterion WITHOUT swapping its formula resolves `dataTypeName()` from `formulaResultType()`, which
    // `ngOnInit` can ALSO populate over HTTP (`getFormula`, for a formula not offered in `this.formulas`) —
    // the identical async-race shape as the field case below, just on a different signal.
    const sameFormula = formula && !!original && (original.FormulaOID ?? 0) === this.formulaOid();
    const { values, isCode } = this.predicateValues();
    const base: ReporTrackReportParameter = original ?? {
      OID: this.tempOid,
      LogicalJoin: this.logicalJoin,
      ContainerParameterOID: this.containerOid,
      Mandatory: false,
      DatesRelative: false,
      Monthly: false,
    };
    const lastName = this.lastField()?.DisplayName ?? '';
    this.saved.emit({
      parameter: {
        ...base,
        ParameterType: ParameterType.Data,
        DisplayName: this.displayName(),
        DataSourceFields: this.fieldKeys(),
        Operator: this.operator(),
        PromptForValues: this.effectiveMode() === 'report',
        PredicateValues: values,
        PredicateValuesIsCode: isCode,
        DisplayInSelCritSpFld: this.displayable(),
        HasMethod: this.hasMethod(),
        HasCollection: !formula && /_COL$/i.test(lastName),
        // A re-picked field drops the old field's right-click operation (no picker source for it yet). A formula
        // criterion carries its `FormulaOID` and no fields; legacy leaves `ParameterType` at its default, Data.
        RightClickCode: sameField ? (original.RightClickCode ?? '') : '',
        RightClickSourceSchemaTable: sameField ? (original.RightClickSourceSchemaTable ?? '') : '',
        FormulaOID: formula ? this.formulaOid() : sameField ? (original.FormulaOID ?? 0) : 0,
        // `base.DataType` wins whenever the pick itself didn't change (`sameField` / `sameFormula`):
        // `dataTypeName()` depends on `lastField()`/`formulaResultType()`, and `ngOnInit` can populate EITHER
        // over HTTP for an EXISTING criterion — `getDataSourceField` when the field needs a fresh lookup,
        // `getFormula` when the formula isn't in `this.formulas`. Saving before that call returns left the
        // signal at its unresolved default, and for the field path that default resolves through
        // `fieldSqlDataType('')` to the TRUTHY string `'String'` — silently overwriting a correct 'Date' (or
        // any other type) and permanently breaking the date-field rendering everywhere this parameter is read
        // (compile/schedule/export), not just here. A field or formula that WAS re-picked is unaffected:
        // `setPick`/`onFormulaPicked` set the signal synchronously from data already on screen, no HTTP round trip.
        DataType:
          (sameField && !formula) || sameFormula
            ? base.DataType || this.dataTypeName()
            : this.dataTypeName() || base.DataType,
      },
      sourcePath: this.sourcePath(),
    });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
