import { CommonModule } from '@angular/common';
import {
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  Input,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { DictTerm, MidasFunctions, SmarTrackRulesQualifyingConditions, SmarTrackVariableType } from 'projects/cm-midas-api';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictionaryService } from 'src/cm-services/core/dictionary.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { decodeValues, isCheckboxSet, isDateLike, isLikeRow, modeOfRow, StValueMode } from '../condition-adapter';
import { SmartrackLogicTreeHost } from '../smartrack-logic-tree-host';
import { StConditionMessages } from '../smartrack-condition-builder.messages';
import { SMARTRACK_CONDITION_SOURCE } from '../smartrack-condition-source';
import { StConditionBlockTestIds } from '../smartrack-condition-builder.testids';

/**
 * One SmarTrack condition (the leaf body `cm-logic-tree` renders through the builder's `leafTemplate`).
 *
 * Module:Field picker → `ConditionNew` (the server decides `ConditionType`, `SetItems`, `ElapsedCombo`,
 * `ConditionDictionary`) → value mode radios → a values grid shaped by the type. Ports the per-condition
 * half of `IndicatorRuleDefn.vb` (`cboFields_Validated` `:2640-2700`, the values grid `:2520-2600`,
 * the elapsed grid, and `rdoValueMode` handling).
 */
@Component({
  standalone: true,
  selector: 'cm-st-condition-block',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './st-condition-block.component.html',
  styleUrls: ['./st-condition-block.component.scss'],
})
export class StConditionBlockComponent implements OnInit {
  @Input({ required: true }) node: FormGroup;
  @Input() readOnly: boolean = false;
  @Input() functionCode: MidasFunctions;
  /** A blocked save: show required-style errors that are otherwise held back. */
  @Input() submittedInvalid: boolean = false;
  /** Id suffix (the tree path) so test ids stay unique per condition. */
  @Input() path: string = '';

  readonly testIds = StConditionBlockTestIds;
  readonly messages = StConditionMessages;

  /** Set while `ConditionNew` is in flight for a newly picked field. */
  loading = false;

  /**
   * The `DictionaryEnum` key `cm-dictionary` takes for a `Dictionary` condition's value lookup. The server
   * names the dictionary (legacy `DictionaryValueToEnum(qcond.ConditionDictionary)`, `:4068`); a FileMan
   * number cannot be mapped to a key here (131 is `Payer_31`, not `PhysicianQMNumAssign_131`).
   */
  valueDictionaryKey: string | null = null;
  /** `loading` while the server names the dictionary, `error` when it names none we can open. */
  dictionaryState: 'idle' | 'loading' | 'error' = 'idle';

  private readonly dictionaryService = inject(DictionaryService);
  private readonly host = inject(SmartrackLogicTreeHost);
  private readonly source = inject(SMARTRACK_CONDITION_SOURCE);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cd = inject(ChangeDetectorRef);
  private fieldRequest: Subscription | null = null;

  ngOnInit(): void {
    this.node
      ?.get('Field')
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((term: DictTerm) => this.onFieldChosen(term));
    // A loaded definition arrives with its row already set
    this.resolveValueDictionary();
  }

  // -------------------------------------------------------------------------------------------
  // Readers
  // -------------------------------------------------------------------------------------------

  get row(): SmarTrackRulesQualifyingConditions | null {
    return (this.node?.get('Row')?.value as SmarTrackRulesQualifyingConditions) ?? null;
  }

  get mode(): StValueMode {
    return (this.node?.get('ValueMode')?.value as StValueMode) ?? 'has';
  }

  get values(): FormArray<FormGroup> {
    return this.node?.get('Values') as FormArray<FormGroup>;
  }

  /** The Module:Field picker locks once a field is chosen (legacy disables `cboFields` after Validated). */
  get fieldLocked(): boolean {
    return this.readOnly || this.loading || !!this.row;
  }

  get isDate(): boolean {
    return !!this.row && isDateLike(this.row);
  }

  get isElapsed(): boolean {
    return !!this.row?.ElapsedCombo;
  }

  get isDictionary(): boolean {
    return this.row?.ConditionType === SmarTrackVariableType.Dictionary;
  }

  get isSet(): boolean {
    return this.row?.ConditionType === SmarTrackVariableType.SetOfCodes;
  }

  /** The values grid shows for Has / Does Not Have, never for dates (D-18) or Is Not Entered. */
  get showValues(): boolean {
    return !!this.row && !this.isDate && this.mode !== 'missing';
  }

  /** Tracking-list dictionaries filter with `SmarTrackDefnFilter` / "6" and hide deactivated terms. */
  get valueDictionaryFilter(): string {
    return this.row?.IsTrackingListCondition ? 'SmarTrackDefnFilter' : 'DefaultValue';
  }

  get valueDictionaryFilterParameter(): string {
    return this.row?.IsTrackingListCondition ? '6' : '';
  }

  get modeOptions(): ISymplRadioGroupOption[] {
    const row = this.row;
    const options: ISymplRadioGroupOption[] = [{ key: 'has', text: 'Has value' }];
    if (row && !isDateLike(row) && !isLikeRow(row)) {
      options.push({ key: 'not', text: 'Does not have value' });
    }
    if (row && !isLikeRow(row)) {
      options.push({ key: 'missing', text: 'Is not entered' });
    }
    return options;
  }

  /** Legacy caption above the values grid: Of / Or / Nor. */
  captionFor(index: number): string {
    if (index === 0) {
      return this.isLike ? 'Is like' : 'Of';
    }
    return this.mode === 'not' ? 'Nor' : 'Or';
  }

  get isLike(): boolean {
    return !!this.row && isLikeRow(this.row);
  }

  get setOptions(): Array<{ key: string; text: string }> {
    return (this.row?.SetItems ?? []).map((s) => ({ key: s.ExternalValue ?? '', text: s.ExternalValue ?? '' }));
  }

  /** CF-021: a new value row only after the last one is filled and valid. */
  get canAddValue(): boolean {
    if (this.readOnly || !this.showValues) {
      return false;
    }
    if (this.isSet && this.values.length >= this.setOptions.length) {
      return false;
    }
    const last = this.values.length ? this.values.at(this.values.length - 1) : null;
    return !last || (!this.isEmptyEntry(last) && !last.invalid && !last.pending);
  }

  error(control: AbstractControl | null, label: string = ''): string | boolean {
    if (!control || control.valid || control.pending) {
      return '';
    }
    if (!this.submittedInvalid && !control.dirty && !control.touched) {
      return '';
    }
    return Utilities.validationError(control, label, this.submittedInvalid);
  }

  /** Leaf-level problems (D-21 checkbox, missing value) surface after a blocked save. */
  get leafError(): string {
    if (!this.submittedInvalid || !this.row) {
      return '';
    }
    const errors = this.node?.errors;
    if (errors?.checkboxValueRequired) {
      return `${errors.checkboxValueRequired}`;
    }
    return '';
  }

  get fieldError(): string | boolean {
    const field = this.node?.get('Field');
    if (!field || field.valid) {
      return '';
    }
    return this.submittedInvalid ? this.messages.fieldRequired : '';
  }

  // -------------------------------------------------------------------------------------------
  // Mutators
  // -------------------------------------------------------------------------------------------

  onModeChange(event: CustomEvent<string>): void {
    const mode = (event?.detail as StValueMode) || 'has';
    if (this.readOnly || mode === this.mode) {
      return;
    }
    this.node.get('ValueMode')?.setValue(mode);
    if (mode === 'missing') {
      this.values.clear();
    } else if (this.values.length === 0 && !this.isDate) {
      this.values.push(this.host.newValueEntry(this.row));
    }
    this.node.updateValueAndValidity();
    this.node.markAsDirty();
  }

  addValue(): void {
    if (!this.canAddValue) {
      return;
    }
    this.values.push(this.host.newValueEntry(this.row));
    this.node.updateValueAndValidity();
    this.node.markAsDirty();
  }

  removeValue(index: number): void {
    if (this.readOnly) {
      return;
    }
    this.values.removeAt(index);
    if (this.values.length === 0 && this.showValues) {
      this.values.push(this.host.newValueEntry(this.row));
    }
    this.node.updateValueAndValidity();
    this.node.markAsDirty();
  }

  onSetValue(index: number, event: CustomEvent): void {
    const detail = event?.detail as unknown;
    const key = detail && typeof detail === 'object' ? `${(detail as { key?: string }).key ?? ''}` : `${detail ?? ''}`;
    const control = this.values.at(index)?.get('text');
    control?.setValue(key);
    control?.markAsDirty();
    this.node.updateValueAndValidity();
  }

  /** Elapsed: the attribute validator reads its row siblings, so a days/hours edit re-runs it. */
  revalidateRow(index: number): void {
    this.values.at(index)?.get('attr')?.updateValueAndValidity();
  }

  // -------------------------------------------------------------------------------------------
  // Private
  // -------------------------------------------------------------------------------------------

  private onFieldChosen(term: DictTerm): void {
    const oid = term?.OID ?? 0;
    if (this.row || !(oid > 0)) {
      return;
    }
    this.loading = true;
    this.fieldRequest?.unsubscribe();
    this.fieldRequest = this.source
      .conditionNew(oid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (row) => {
          this.loading = false;
          if (!row) {
            return;
          }
          const seeded: SmarTrackRulesQualifyingConditions = {
            ...row,
            Variable: row.Variable && (row.Variable.OID ?? 0) > 0 ? row.Variable : term,
            IsLike: isLikeRow(row),
          };
          this.node.get('Row')?.setValue(seeded);
          this.node.get('ValueMode')?.setValue(modeOfRow(seeded));
          this.values.clear();
          const decoded = decodeValues(seeded);
          if (decoded.length) {
            decoded.forEach((v) => this.values.push(this.host.newValueEntry(seeded, v)));
          } else if (!isDateLike(seeded)) {
            this.values.push(this.host.newValueEntry(seeded));
          }
          // A checkbox (Y/N set) starts with its one row; the D-21 validator then asks for Yes or No.
          if (isCheckboxSet(seeded) && this.values.length === 0) {
            this.values.push(this.host.newValueEntry(seeded));
          }
          this.node.updateValueAndValidity();
          this.node.markAsDirty();
          this.resolveValueDictionary();
          this.cd.markForCheck();
        },
        error: () => {
          this.loading = false;
          this.node.get('Field')?.setValue(null, { emitEvent: false });
          this.cd.markForCheck();
        },
      });
  }

  /** Asks the server which dictionary a `Dictionary` condition's values come from. Never falls back to free text. */
  private resolveValueDictionary(): void {
    const row = this.row;
    this.valueDictionaryKey = null;
    if (row?.ConditionType !== SmarTrackVariableType.Dictionary) {
      this.dictionaryState = 'idle';
      return;
    }
    const num = row.ConditionDictionary ?? 0;
    if (!(num > 0)) {
      this.dictionaryState = 'error';
      return;
    }
    this.dictionaryState = 'loading';
    this.dictionaryService
      .getFilemanDictionaryEnum(num)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dictionary) => {
          this.valueDictionaryKey = dictionary ? this.dictionaryKeyByValue.get(`${dictionary}`) ?? null : null;
          this.dictionaryState = this.valueDictionaryKey ? 'idle' : 'error';
          this.cd.markForCheck();
        },
        error: () => {
          this.dictionaryState = 'error';
          this.cd.markForCheck();
        },
      });
  }

  private readonly dictionaryKeyByValue = new Map<string, string>(
    Object.keys(DictionaryEnum).map((key) => [`${DictionaryEnum[key as keyof typeof DictionaryEnum]}`, key])
  );

  private isEmptyEntry(entry: FormGroup): boolean {
    const raw = entry.getRawValue() as { text: string; term: DictTerm | null; attr: string; days: string; hours: string };
    if (this.isElapsed) {
      return !`${raw.days ?? ''}`.trim() && !`${raw.hours ?? ''}`.trim();
    }
    if (this.isDictionary) {
      return !raw.term || !((raw.term.OID ?? 0) > 0);
    }
    return !`${raw.text ?? ''}`.trim();
  }
}
