import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { DictTerm, SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import { Observable, of } from 'rxjs';
import { catchError, filter, map, switchMap, take } from 'rxjs/operators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictlookupSelectValueComponent } from 'src/cm-core/modal/dictlookup-select-value/dictlookup-select-value.component';
import { MessageButtonType, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { openRipDialog, showRipMessage } from 'src/cm-system-management/rule-indicator-processing/shared/rip-dialogs';
import { WorklistRuleDefinitionApiService } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { CustomizeLogicModalComponent } from '../customize-logic/customize-logic-modal.component';
import {
  cloneNodes,
  conditionCaption,
  conditionEditorKind,
  conditionEntryCount,
  ConditionNode,
  conditionValueLines,
  conditionValuesFromRows,
  deriveLogicMode,
  dictionaryForCondition,
  emptyValueRow,
  isGroupNode,
  isLikeCondition,
  LogicMode,
  LogicOperator,
  needsServerValidation,
  newConditionNode,
  operatorForNewCondition,
  operatorText,
  removeCustomLogic,
  rowsFromCondition,
  ValueRow,
} from '../models/condition-tree';
import {
  CONDITION_TEXTS,
  ELAPSED_OPERATOR_OPTIONS,
  IS_LIKE_PATTERN,
  LOGIC_MESSAGES,
  MAX_LENGTH,
  WRD_DIALOG_TITLE,
  WRD_MESSAGES,
} from '../models/worklist-rule-definition.constants';
import { DictValue, hasTerm } from '../models/worklist-rule-definition.model';

/** The selected row of the condition list: a condition / group / member, or the `<Add New Condition>` row. */
export interface ConditionSelection {
  /** `-1` top level, otherwise the group index whose member is meant. */
  level: number;
  index: number;
  add: boolean;
}

type ValueRowGroup = FormGroup<{
  text: FormControl<string>;
  oid: FormControl<number>;
  op: FormControl<string>;
  days: FormControl<string>;
  hours: FormControl<string>;
}>;

type ValueChoice = 'has' | 'not' | 'missing';

const ADD_SELECTION: ConditionSelection = { level: -1, index: -1, add: true };

const NON_NEGATIVE_NUMBER = /^\d*\.?\d*$/;
const DATE_TEXT = /^(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])\/\d{4}$/;

const nonNegativeNumber = (control: AbstractControl): ValidationErrors | null =>
  NON_NEGATIVE_NUMBER.test(`${control?.value ?? ''}`) ? null : { invalidNumber: true };

const dateText = (control: AbstractControl): ValidationErrors | null => {
  const text = `${control?.value ?? ''}`.trim();
  return text === '' || DATE_TEXT.test(text) ? null : { dateSyntax: true };
};

/**
 * The **condition editor** of the General tab — legacy `tvwConditions` + the ` If ` value panel
 * (`gbValues`) + the ` Condition Logic ` group (`gbParameterJoin`), WorklistRuleDefn.vb L2212-2301,
 * L2810-3141, L3142-3423.
 *
 * Decision T0.18b: a nested list (groups indent their members) with the legacy texts, instead of a tree.
 * Custom logic is edited in the Customize Logic dialog. Local to the feature (cm-core promotion candidate).
 *
 * The list is a two-way `model()` of nested {@link ConditionNode}s; the host flattens it for the save. Every
 * mutation replaces the array (signals see the change) and emits `edited` so the host marks itself dirty.
 */
@Component({
  selector: 'cm-wrd-condition-editor',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, TooltipModule],
  templateUrl: './condition-editor.component.html',
  styleUrls: ['./condition-editor.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class ConditionEditorComponent {
  readonly conditions = model.required<ConditionNode[]>();
  readonly logicMode = model.required<LogicMode>();
  readonly readOnly = input(false);
  /** Rule description, for the Customize Logic caption. */
  readonly ruleName = input('');
  /** Bumped by the host when it loads a different rule, so the selection resets. */
  readonly loadRevision = input(0);
  readonly edited = output<void>();

  private readonly api = inject(WorklistRuleDefinitionApiService);
  private readonly modalService = inject(BsModalService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly logicRadio = viewChild<ElementRef<HTMLElement & { value?: string }>>('logicRadio');

  readonly texts = CONDITION_TEXTS;
  readonly maxValueLength = MAX_LENGTH.conditionValue;
  readonly elapsedOperatorOptions = ELAPSED_OPERATOR_OPTIONS;

  readonly selection = signal<ConditionSelection>(ADD_SELECTION);
  /** Module:Field: — the variable picker on the add row; read-only display of a selected condition's variable. */
  readonly fieldControl = new FormControl<DictValue>(null);
  readonly valueRows = new FormArray<ValueRowGroup>([]);
  /** The committed text of each row, for revert-on-invalid (legacy `e.CancelAction`). */
  private committedText: string[] = [];
  private addingCondition = false;

  readonly entryCount = computed(() => conditionEntryCount(this.conditions()));
  readonly topLevelCount = computed(() => this.conditions().length);
  /** `gbParameterJoin.Enabled` (L3112, L3396). */
  readonly logicEnabled = computed(() => this.topLevelCount() > 0 && !this.readOnly());
  /** `rbANDOR` enabled when the tree has more than 3 nodes = two or more top-level entries (L3114, L5578). */
  readonly customEnabled = computed(() => this.topLevelCount() > 1 && !this.readOnly());
  readonly selectedNode = computed<ConditionNode | null>(() => {
    const sel = this.selection();
    if (sel.add) {
      return null;
    }
    const list = sel.level < 0 ? this.conditions() : this.conditions()[sel.level]?.children ?? [];
    return list[sel.index] ?? null;
  });
  readonly selectedCond = computed<SmarTrackRulesQualifyingConditions | null>(() => this.selectedNode()?.cond ?? null);
  readonly selectedIsGroup = computed(() => isGroupNode(this.selectedNode()));
  readonly selectedIsMember = computed(() => !this.selection().add && this.selection().level >= 0);
  /** AND / OR are disabled while a group member is selected (L3168-3171). */
  readonly andOrEnabled = computed(() => this.logicEnabled() && !this.selectedIsMember());
  /** Delete Condition: a top-level, non-group condition (L3158-3171). */
  readonly canDeleteCondition = computed(
    () => !this.readOnly() && !this.selection().add && !this.selectedIsMember() && !!this.selectedNode() && !this.selectedIsGroup()
  );
  readonly editorKind = computed(() => conditionEditorKind(this.selectedCond()));
  readonly isLike = computed(() => isLikeCondition(this.selectedCond()));
  readonly valueChoice = computed<ValueChoice>(() => {
    const cond = this.selectedCond();
    if (cond?.CheckIfDataMissing) {
      return 'missing';
    }
    return cond?.UnlessCondition ? 'not' : 'has';
  });
  readonly valueChoiceOptions = computed(() =>
    this.isLike()
      ? [{ key: 'has', text: 'Has Value' }]
      : [
          { key: 'has', text: 'Has Value' },
          { key: 'not', text: 'Does Not Have Value' },
          { key: 'missing', text: 'Is Not Entered' },
        ]
  );
  readonly valuesEditable = computed(() => !this.readOnly() && this.valueChoice() !== 'missing');
  readonly setOptions = computed(() =>
    (this.selectedCond()?.SetItems ?? []).map((item) => ({ key: item.ExternalValue ?? '', text: item.ExternalValue ?? '' }))
  );
  readonly logicOptions = computed(() => [
    { key: 'And', text: 'AND' },
    { key: 'Or', text: 'OR' },
    ...(this.customEnabled() || this.logicMode() === 'Custom' ? [{ key: 'Custom', text: 'Custom' }] : []),
  ]);

  /** The rendered list (legacy tree), with the operator between entries and the value lines under each. */
  readonly rows = computed(() => {
    const out: {
      key: string;
      selection: ConditionSelection | null;
      caption: string;
      lines: string[];
      kind: 'condition' | 'group' | 'member' | 'operator' | 'add';
    }[] = [];
    const items = this.conditions();
    items.forEach((node, index) => {
      const group = isGroupNode(node);
      out.push({
        key: node.key,
        selection: { level: -1, index, add: false },
        caption: conditionCaption(node.cond),
        lines: conditionValueLines(node.cond),
        kind: group ? 'group' : 'condition',
      });
      node.children.forEach((child, childIndex) => {
        out.push({
          key: child.key,
          selection: { level: index, index: childIndex, add: false },
          caption: conditionCaption(child.cond),
          lines: conditionValueLines(child.cond),
          kind: 'member',
        });
        if (childIndex < node.children.length - 1) {
          out.push({ key: `${child.key}-op`, selection: null, caption: operatorText(child.cond), lines: [], kind: 'operator' });
        }
      });
      out.push({ key: `${node.key}-op`, selection: null, caption: operatorText(node.cond), lines: [], kind: 'operator' });
    });
    if (!this.readOnly()) {
      out.push({ key: 'add', selection: ADD_SELECTION, caption: CONDITION_TEXTS.addNewCondition, lines: [], kind: 'add' });
    }
    return out;
  });

  constructor() {
    // A different rule (or read-only switch) resets the selection the way LoadConditions does (L5019).
    effect(() => {
      this.loadRevision();
      const readOnly = this.readOnly();
      untracked(() => {
        const first = this.conditions().length > 0 ? { level: -1, index: 0, add: false } : ADD_SELECTION;
        this.select(readOnly ? first : ADD_SELECTION);
      });
    });

    this.fieldControl.valueChanges
      .pipe(
        filter((term) => this.selection().add && !this.readOnly() && hasTerm(term) && !this.addingCondition),
        switchMap((term) => this.addCondition(term)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }

  isSelected(sel: ConditionSelection | null): boolean {
    const current = this.selection();
    return !!sel && current.add === sel.add && current.level === sel.level && current.index === sel.index;
  }

  /** `tvwConditions_AfterSelect` → `SelectCondition` (L3142-3383). */
  select(sel: ConditionSelection | null): void {
    if (!sel) {
      return;
    }
    this.selection.set(sel);
    const cond = this.selectedCond();
    this.addingCondition = true;
    if (sel.add) {
      this.fieldControl.setValue(null, { emitEvent: false });
      if (this.readOnly()) {
        this.fieldControl.disable({ emitEvent: false });
      } else {
        this.fieldControl.enable({ emitEvent: false });
      }
    } else {
      const variable = cond?.Variable;
      this.fieldControl.setValue(variable ? { OID: variable.OID, Name: variable.Name ?? '', Code: variable.Code ?? '' } : null, {
        emitEvent: false,
      });
      this.fieldControl.disable({ emitEvent: false });
    }
    this.addingCondition = false;
    this.rebuildRows(cond);
  }

  // ---------------------------------------------------------------------------------------------------
  // Add / delete
  // ---------------------------------------------------------------------------------------------------

  /** `dicField_Validated` (L3083-3140): `condition/new`, appended with the operator the logic mode gives. */
  private addCondition(term: DictValue): Observable<unknown> {
    return this.api.newCondition(Number(term.OID)).pipe(
      take(1),
      map((cond) => {
        if (!cond) {
          return;
        }
        const node = newConditionNode(cond);
        node.cond.LogicalOperator = operatorForNewCondition(this.conditions(), this.logicMode());
        const next = [...cloneNodes(this.conditions()), node];
        this.conditions.set(next);
        this.edited.emit();
        this.select({ level: -1, index: next.length - 1, add: false });
      }),
      catchError(() => {
        this.addingCondition = true;
        this.fieldControl.setValue(null, { emitEvent: false });
        this.addingCondition = false;
        return of(null);
      })
    );
  }

  /** `btnDeleteCondition_Click` (L3385-3422). */
  deleteCondition(): void {
    if (!this.canDeleteCondition()) {
      return;
    }
    const index = this.selection().index;
    const next = cloneNodes(this.conditions());
    next.splice(index, 1);
    this.conditions.set(next);
    if (this.logicMode() === 'Custom' && next.length < 2 && deriveLogicMode(next) !== 'Custom') {
      this.logicMode.set(deriveLogicMode(next));
    }
    this.edited.emit();
    this.select(ADD_SELECTION);
  }

  // ---------------------------------------------------------------------------------------------------
  // Condition Logic (AND / OR / Custom)
  // ---------------------------------------------------------------------------------------------------

  /** `JoinRadioButtons_CheckChanged` (L2257-2300) and `rbANDOR_CheckedChanged` (L2249-2256). */
  onLogicModeChanged(event: CustomEvent<string> | Event): void {
    const value = `${(event as CustomEvent<string>)?.detail ?? ''}`;
    if (value === this.logicMode() || this.readOnly()) {
      return;
    }
    if (value === 'Custom') {
      this.logicMode.set('Custom');
      return;
    }
    if (value !== 'And' && value !== 'Or') {
      return;
    }
    const op = value as LogicOperator;
    if (deriveLogicMode(this.conditions()) !== 'Custom') {
      this.applyOperator(op);
      return;
    }
    openRipDialog(this.modalService, WRD_DIALOG_TITLE, WRD_MESSAGES.customLogicReset(op), MessageIcon.warning, [
      { text: 'Cancel', value: 'cancel', role: 'cancel', type: MessageButtonType.secondary },
      { text: 'OK', value: 'ok', role: 'confirm', type: MessageButtonType.primary },
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((answer) => {
        if (answer === 'ok') {
          this.applyOperator(op);
          return;
        }
        // Cancel keeps the custom logic: put the radio back on Custom (legacy `rbANDOR.Checked = True`).
        this.logicMode.set('Custom');
        const radio = this.logicRadio()?.nativeElement;
        if (radio) {
          radio.value = 'Custom';
        }
      });
  }

  private applyOperator(op: LogicOperator): void {
    this.conditions.set(removeCustomLogic(this.conditions(), op));
    this.logicMode.set(op);
    this.edited.emit();
    this.select(ADD_SELECTION);
  }

  /** `btnEditLogic_Click` (L2212-2247) → Customize Logic. */
  openCustomizeLogic(): void {
    if (this.readOnly()) {
      return;
    }
    if (conditionEntryCount(this.conditions()) < 2) {
      this.message(LOGIC_MESSAGES.twoOrMoreConditions);
      return;
    }
    const ref = this.modalService.show(
      CustomizeLogicModalComponent,
      Utilities.getModalOptions<CustomizeLogicModalComponent>(
        { conditions: cloneNodes(this.conditions()), ruleName: this.ruleName() },
        'dictionary-lookup-modal',
        false
      )
    );
    const hidden$ = (ref?.onHidden ?? this.modalService.onHidden) as Observable<unknown>;
    hidden$.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const result = ref?.content?.result;
      if (!result) {
        return;
      }
      const mode = deriveLogicMode(result);
      // LoadConditions + the radio set (L2232-2245): a non-custom result re-applies its single operator.
      this.conditions.set(mode === 'Custom' ? result : removeCustomLogic(result, mode));
      this.logicMode.set(mode);
      this.edited.emit();
      this.select(ADD_SELECTION);
    });
  }

  // ---------------------------------------------------------------------------------------------------
  // Has Value / Does Not Have Value / Is Not Entered
  // ---------------------------------------------------------------------------------------------------

  /** `rbValue_CheckedChanged` (L2810-2865). */
  onValueChoiceChanged(event: CustomEvent<string> | Event): void {
    const choice = `${(event as CustomEvent<string>)?.detail ?? ''}` as ValueChoice;
    if (this.readOnly() || choice === this.valueChoice() || !this.selectedCond()) {
      return;
    }
    this.updateSelected((cond) => {
      cond.CheckIfDataMissing = choice === 'missing';
      cond.UnlessCondition = choice === 'not';
      cond.ConditionValues = choice === 'missing' ? [] : conditionValuesFromRows(cond, this.currentRows());
    });
    this.rebuildRows(this.selectedCond());
  }

  // ---------------------------------------------------------------------------------------------------
  // Values grid
  // ---------------------------------------------------------------------------------------------------

  rowCaption(index: number): string {
    if (index === 0) {
      return 'Of';
    }
    return this.selectedCond()?.UnlessCondition ? 'Nor' : 'Or';
  }

  addValueRow(): void {
    if (!this.valuesEditable()) {
      return;
    }
    if (this.editorKind() === 'dictionary') {
      this.openValueLookup();
      return;
    }
    this.valueRows.push(this.rowGroup(emptyValueRow()));
    this.committedText.push('');
  }

  removeValueRow(index: number): void {
    if (!this.valuesEditable()) {
      return;
    }
    this.valueRows.removeAt(index);
    this.committedText.splice(index, 1);
    this.commitRows();
  }

  /** Text cell left (`GrdBeforeColUpdate` L2867-2923): server-validated types are checked first. */
  onTextBlur(index: number): void {
    const row = this.valueRows.at(index);
    const cond = this.selectedCond();
    if (!row || !cond) {
      return;
    }
    const text = row.controls.text.value ?? '';
    if (text === (this.committedText[index] ?? '')) {
      return;
    }
    this.validateText(cond, text)
      .pipe(take(1), takeUntilDestroyed(this.destroyRef))
      .subscribe((error) => {
        if (error) {
          row.controls.text.setValue(this.committedText[index] ?? '', { emitEvent: false });
          this.cdr.markForCheck();
          this.message(error);
          return;
        }
        this.committedText[index] = text;
        this.commitRows();
      });
  }

  /** A date / set / elapsed cell changed. Elapsed rows get the default `=` operator (L2880-2882). */
  onCellChanged(index: number): void {
    const row = this.valueRows.at(index);
    if (!row) {
      return;
    }
    if (this.editorKind() === 'elapsed' && !row.controls.op.value && (row.controls.days.value || row.controls.hours.value)) {
      row.controls.op.setValue('=', { emitEvent: false });
    }
    if (row.invalid) {
      return;
    }
    this.committedText[index] = row.controls.text.value ?? '';
    this.commitRows();
  }

  onDropdownCell(index: number, controlName: 'text' | 'op', event: CustomEvent<string> | Event): void {
    const value = `${(event as CustomEvent<string>)?.detail ?? ''}`;
    const row = this.valueRows.at(index);
    if (!row || row.controls[controlName].value === value) {
      return;
    }
    row.controls[controlName].setValue(value, { emitEvent: false });
    this.onCellChanged(index);
  }

  /**
   * Dictionary values (legacy dictionary-lookup cell, L3220-3236): the shared multi-select lookup, bound to
   * the condition's own dictionary and `DictLookupID`; tracking-list conditions use the
   * `SmarTrackDefnFilter` / `6` filter and hide deactivated terms.
   */
  private openValueLookup(): void {
    const cond = this.selectedCond();
    const dictionary = dictionaryForCondition(cond);
    if (!cond || !dictionary) {
      this.message(`The dictionary for ${cond?.Variable?.Name ?? 'this condition'} could not be resolved.`);
      return;
    }
    const tracking = !!cond.IsTrackingListCondition;
    const ref = this.modalService.show(
      DictlookupSelectValueComponent,
      Utilities.getModalOptions<DictlookupSelectValueComponent>(
        {
          dictionary,
          filter: tracking ? 'SmarTrackDefnFilter' : undefined,
          filterParameter: tracking ? '6' : undefined,
          showDeactivate: !tracking,
          addlParams: cond.DictLookupID ? { LookupID: cond.DictLookupID } : {},
          title: cond.Variable?.Name ?? 'Value',
          lookuptitle: cond.Variable?.Name ?? 'Value',
          fieldLabelText: cond.Variable?.Name ?? 'Value',
          selectionMode: 'multiple',
          ignoreList: [],
          searchSelectors: ['Description', 'Code'],
        },
        'dictionary-lookup-modal',
        false
      )
    );
    const hidden$ = (ref?.onHidden ?? this.modalService.onHidden) as Observable<unknown>;
    hidden$.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const content = ref?.content;
      if (!content || content.isClosedByXButton !== false) {
        return;
      }
      const existing = new Set(this.currentRows().map((row) => row.oid));
      (content.selectedData ?? [])
        .map((term: DictTerm) => ({ OID: Number(term?.OID) || 0, Name: term?.Name ?? '' }))
        .filter((term) => term.OID > 0 && !existing.has(term.OID))
        .forEach((term) => {
          this.valueRows.push(this.rowGroup({ ...emptyValueRow(), text: term.Name, oid: term.OID }));
          this.committedText.push(term.Name);
        });
      this.commitRows();
    });
  }

  private validateText(cond: SmarTrackRulesQualifyingConditions, text: string): Observable<string | null> {
    if (!needsServerValidation(cond) || text === '') {
      return of(null);
    }
    return this.api.validateCondition({ VarOID: Number(cond.Variable?.OID) || 0, Input: text }).pipe(
      map((result) => {
        if (!result?.ValidResult) {
          return result?.ValidationMessage || 'Invalid value.';
        }
        if (cond.IsLike && !IS_LIKE_PATTERN.test(text)) {
          return WRD_MESSAGES.isLike;
        }
        return null;
      }),
      catchError(() => of('The value could not be validated.'))
    );
  }

  private currentRows(): ValueRow[] {
    return this.valueRows.controls.map((row) => ({
      text: row.controls.text.value ?? '',
      oid: Number(row.controls.oid.value) || 0,
      op: row.controls.op.value ?? '',
      days: row.controls.days.value ?? '',
      hours: row.controls.hours.value ?? '',
    }));
  }

  /** `UpdateConditionValues` (L4547-4753): grid rows → the selected condition's `ConditionValues`. */
  private commitRows(): void {
    const cond = this.selectedCond();
    if (!cond) {
      return;
    }
    const values = conditionValuesFromRows(cond, this.currentRows());
    // A cell re-emitting its own value (cm-date / cm-dictionary emit on writeValue) is not an edit.
    if (JSON.stringify(values) === JSON.stringify(cond.ConditionValues ?? [])) {
      return;
    }
    this.updateSelected((target) => (target.ConditionValues = values));
    this.cdr.markForCheck();
  }

  private updateSelected(mutate: (cond: SmarTrackRulesQualifyingConditions) => void): void {
    const sel = this.selection();
    if (sel.add) {
      return;
    }
    const next = cloneNodes(this.conditions());
    const list = sel.level < 0 ? next : next[sel.level]?.children ?? [];
    const node = list[sel.index];
    if (!node) {
      return;
    }
    mutate(node.cond);
    this.conditions.set(next);
    this.edited.emit();
  }

  private rowGroup(row: ValueRow): ValueRowGroup {
    const kind = this.editorKind();
    return new FormGroup({
      text: new FormControl<string>(row.text ?? '', { nonNullable: true, validators: kind === 'date' ? [dateText] : [] }),
      oid: new FormControl<number>(row.oid ?? 0, { nonNullable: true }),
      op: new FormControl<string>(row.op ?? '', { nonNullable: true }),
      days: new FormControl<string>(row.days ?? '', { nonNullable: true, validators: [nonNegativeNumber] }),
      hours: new FormControl<string>(row.hours ?? '', { nonNullable: true, validators: [nonNegativeNumber] }),
    });
  }

  private rebuildRows(cond: SmarTrackRulesQualifyingConditions | null): void {
    this.valueRows.clear({ emitEvent: false });
    const rows = cond && !cond.GroupName ? rowsFromCondition(cond) : [];
    rows.forEach((row) => this.valueRows.push(this.rowGroup(row), { emitEvent: false }));
    this.committedText = rows.map((row) => row.text);
    if (this.readOnly() || cond?.CheckIfDataMissing) {
      this.valueRows.disable({ emitEvent: false });
    } else {
      this.valueRows.enable({ emitEvent: false });
    }
    this.cdr.markForCheck();
  }

  private message(text: string): void {
    showRipMessage(this.modalService, WRD_DIALOG_TITLE, text, MessageIcon.warning)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }
}
