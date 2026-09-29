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
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { ReportingService } from 'src/cm-services/reporting/reporting.service';
import { VALUE_REQUIRED_MESSAGE } from '../../../../services/criteria-tree';
import { fieldKey, isTraversable, pickDisplayName } from '../../../../services/field-tree';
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
import { FieldPickerComponent, FieldTreeSelection } from '../../../field-picker/field-picker.component';
import { TraversalAttributeModalComponent } from '../../../traversal-attribute-modal/traversal-attribute-modal.component';

/** What Save hands back: the criterion, and the sources the chosen field needs listed (root → subtable). */
export interface CriterionModalResult {
  parameter: ReporTrackReportParameter;
  sourcePath: ReporTrackDataSource[];
}

/** `data-testid` constants. */
export const CriterionModalTestIds = {
  dialog: 'rde-criterion-dialog',
  close: 'rde-criterion-close',
  field: 'rde-criterion-field',
  formula: 'rde-criterion-formula',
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
 * detail formulas available to the report's sources — a dropdown beside the tree rather than legacy's Formula button
 * that opened the whole library.
 */
@Component({
  selector: 'cm-app-rde-criterion-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FieldPickerComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './criterion-modal.component.html',
  styleUrl: './criterion-modal.component.scss',
})
export class CriterionModalComponent implements OnInit, OnDestroy {
  private reportingService = inject(ReportingService);
  private modalService = inject(BsModalService);
  private destroyRef = inject(DestroyRef);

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

  readonly saved = new EventEmitter<CriterionModalResult>();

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
  readonly errorMessage = signal('');
  /** A formula criterion's `FormulaOID` (0 = a field criterion). */
  readonly formulaOid = signal(0);
  /** The formula's `ResultDataType` name — a formula criterion's data type (`ReportParameter.DataType`, `:71-89`). */
  readonly formulaResultType = signal('');
  readonly formulaOptions = signal<ISymplDropdownOption[]>([]);
  readonly isFormula = computed(() => this.formulaOid() > 0);
  readonly hasSelection = computed(() => this.isFormula() || this.fieldKeys().length > 0);

  readonly operatorOptions: ISymplDropdownOption[] = REPORT_OPERATORS.map((name) => ({ key: name, text: operatorLabel(name) }));
  readonly modeOptions = [
    { key: 'report', text: 'Choose values at report time' },
    { key: 'now', text: 'Choose values now' },
  ];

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
  readonly isDateField = computed(() =>
    /date|moment/i.test((this.isFormula() ? this.formulaResultType() : this.lastField()?.SQLDataType) ?? '')
  );
  readonly effectiveMode = computed<'report' | 'now'>(() => (this.isValueless() ? 'now' : this.mode()));

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    this.treesSignal.set(this.trees ?? []);
    this.formulaOptions.set(
      (this.formulas ?? []).filter((f) => (f.OID ?? 0) > 0).map((f) => ({ key: f.OID, text: f.DisplayName ?? '' }))
    );
    const p = this.parameter;
    if (!p) {
      return;
    }
    if ((p.FormulaOID ?? 0) > 0 && !p.DataSourceFields?.length) {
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

  /** A field from the tree; a pointer field goes through the traversal dialog first (`FieldPicker.vb:655-667`). */
  onFieldPicked(selection: FieldTreeSelection): void {
    if (!isTraversable(selection.field)) {
      this.setPick(selection, [selection.field]);
      return;
    }
    const ref = this.modalService.show(
      TraversalAttributeModalComponent,
      Utilities.getModalOptions<TraversalAttributeModalComponent>(
        { sourceName: selection.source.DisplayName ?? '', baseField: selection.field },
        'rde-traversal-dialog'
      )
    );
    ref.content?.confirmed
      ?.pipe(take(1), takeUntilDestroyed(this.destroyRef))
      ?.subscribe((chain: ReporTrackDataSourceField[]) => this.setPick(selection, [selection.field, ...chain]));
  }

  /**
   * A formula instead of a field — legacy `UseFormulaLibraryData` (`SelectionCriteria.vb:1034-1057`): the field list is
   * cleared, `Formula` / `FormulaOID` set, and the criterion is named `<formula> (Formula)`.
   */
  onFormulaChosen(event: Event): void {
    const oid = Number((event as CustomEvent<string | number>).detail ?? 0);
    const formula = (this.formulas ?? []).find((f) => f.OID === oid);
    if (!formula) {
      return;
    }
    this.fieldKeys.set([]);
    this.displayName.set(`${formula.DisplayName ?? ''} (Formula)`);
    this.lastField.set(null);
    this.sourcePath.set([]);
    this.hasMethod.set(false);
    this.formulaOid.set(oid);
    this.formulaResultType.set(formula.ResultDataType ?? '');
    this.terms.set([]);
    this.value1.set('');
    this.value2.set('');
    this.listValues.set(['']);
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
  }

  onOperator(event: Event): void {
    this.operator.set(String((event as CustomEvent<string | number>).detail ?? 'EqualTo'));
    this.terms.set([]);
  }

  onMode(event: Event): void {
    this.mode.set((event as CustomEvent<string>).detail === 'now' ? 'now' : 'report');
  }

  onText(target: 'value1' | 'value2', event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this[target].set(typeof detail === 'string' ? detail : '');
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

  /** Legacy date box: `T` / `T±n` become `M/d/yyyy` as soon as they are entered. */
  private resolveValue(text: string): string {
    const trimmed = (text ?? '').trim();
    return this.isDateField() ? (resolveDateShortcut(trimmed) ?? trimmed) : trimmed;
  }

  /** Validation error, or `''` (CF-001 — every blocker is rendered). */
  validationError(): string {
    if (!this.hasSelection()) {
      return 'Select a field.';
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
    return bad ? `Cannot contain ${bad.match(INVALID_CACHE_CHARACTERS)[0]}` : '';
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
    this.errorMessage.set(error);
    if (error) {
      return;
    }
    const original = this.parameter;
    const formula = this.isFormula();
    const sameField = !formula && !!original && (original.DataSourceFields ?? []).join('|') === this.fieldKeys().join('|');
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
      },
      sourcePath: this.sourcePath(),
    });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
