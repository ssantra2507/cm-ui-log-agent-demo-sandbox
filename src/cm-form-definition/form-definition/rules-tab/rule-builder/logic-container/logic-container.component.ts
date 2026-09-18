import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { merge, Observable, Subscription } from 'rxjs';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { SymplBindingModule, SymplFormBindingModule } from '@symplr-ux/alloy-ng';
import { DictTerm, FocusCriteriaDefnCriteria, RuleAction } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictLookupAndLookupResults } from 'src/cm-core/classes/dictionaries';
import { RuleOption, RulesTabService } from 'src/cm-services/core/rules-tab.service';
import { LogicGroupComponent } from '../logic-group/logic-group.component';
import { LogicPillComponent } from '../logic-pill/logic-pill.component';

/**
 * The `If … Then …` shell: the condition tree on top, the single action card below.
 *
 * It exists as its own component so the *rule* concerns (name, mode, save gating, the grid's selection)
 * stay in `RuleBuilderComponent` while the *logic* concerns (what the rule tests and does) live here.
 * Both panes — View and Edit — render this same component with `readOnly` flipped, which is what keeps
 * the two presentations from drifting into different field sets.
 *
 * The action half carries most of legacy's conditional shape: which actions are even offered depends on
 * the rule's event type and its `Apply Always` flag, and the action then decides whether its payload is a
 * field list, a message, or a field + value pair. All three come from `RulesTabService` rather than being
 * re-derived here.
 */
@Component({
  standalone: true,
  selector: 'cm-fd-logic-container',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    TooltipModule,
    CmCoreModule,
    SymplBindingModule,
    SymplFormBindingModule,
    LogicGroupComponent,
    LogicPillComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './logic-container.component.html',
  styleUrls: ['./logic-container.component.scss'],
})
export class LogicContainerComponent implements OnChanges {
  /** The rule row `FormGroup` from `RulesTabService.buildRuleGroup`. */
  @Input() rule: FormGroup;
  @Input() criteria: FocusCriteriaDefnCriteria[] = [];
  @Input() readOnly: boolean = false;

  @Output() treeChanged = new EventEmitter<void>();

  public actionOptions: RuleOption[] = [];
  public actionFieldOptions: RuleOption[] = [];
  /** The action-field domain wrapped for `cm-dictionarylocal` — legacy `dicActionField.UseLocalDataSource
   * = True` / `DictDataSource = mActionHideVisList`; the "dictionary" is the definition's own criteria. */
  public actionFieldDict: DictLookupAndLookupResults = { Results: { Results: [], ColumnHeaders: ['Name'] } };

  private readonly destroyRef = inject(DestroyRef);
  /** Live subscription to the selected rule's `EventType` / `Apply Always` changes; re-armed whenever the
   * `rule` input swaps to a different row, torn down on the previous rule before re-subscribing. */
  private ruleWatch?: Subscription;

  constructor(public rulesTabService: RulesTabService, private cdRef: ChangeDetectorRef) {}

  public ngOnChanges(changes: SimpleChanges): void {
    if (changes?.rule || changes?.criteria) {
      this.refreshActionOptions();
      this.refreshActionFieldOptions();
    }
    if (changes?.rule) {
      this.watchEventType();
    }
  }

  /**
   * Keep the Action dropdown's domain in step with the rule's `EventType` (Apply Rule) and `Apply Always`.
   *
   * Both are edited in the *grid*, on the very same rule `FormGroup` this pane already holds — so the
   * `[rule]` input stays reference-equal and Angular's `ngOnChanges` never fires for those edits. Without
   * this, switching Apply Rule to **On Save** left the Action dropdown still offering the On Load/Change
   * actions (Disable, Visible, …) instead of On Save's `Prevent Save` / `Warning`. Subscribing to the two
   * controls' `valueChanges` re-derives `actionOptions` (via `getActionsForEventType`, which withholds
   * `Prevent Save` while Apply Always is on) the moment either changes, and marks for check (OnPush).
   */
  private watchEventType(): void {
    this.ruleWatch?.unsubscribe();
    const streams = [this.rule?.get('EventType')?.valueChanges, this.rule?.get('ApplyAlways')?.valueChanges].filter(
      (s): s is Observable<unknown> => !!s
    );
    if (!streams.length) {
      return;
    }
    this.ruleWatch = merge(...streams)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.refreshActionOptions();
        // A stale action the new event type no longer offers is reset to a legal one by the grid's
        // `onEventTypeChange`; refresh the payload field-domain here so it stays in step with it.
        this.refreshActionFieldOptions();
        this.cdRef.markForCheck();
      });
  }

  /** The `DictTerm` the `Set Value` focus-field picker shows. */
  public get setValueFieldTerm(): DictTerm {
    const term = this.actionGroup?.get('FieldTerm')?.value as DictTerm;
    return term?.OID ? term : { OID: 0, Code: '', Name: '' };
  }

  /** The `DictTerm` the field-list action's picker shows inside its input. A field-list action targets a
   * single field, held as `FieldIDs[0]`, so this is the selected field (or empty). */
  public get actionFieldTerm(): DictTerm {
    const term = this.fieldIds?.at(0)?.value as DictTerm;
    return term?.OID ? term : { OID: 0, Code: '', Name: '' };
  }

  public get rootCondition(): FormGroup {
    return this.rule?.get('RootCondition') as FormGroup;
  }

  public get actionGroup(): FormGroup {
    return (this.rule?.get('Actions') as FormArray)?.at(0) as FormGroup;
  }

  public get eventType(): string {
    return (this.rule?.get('EventType')?.value as string) ?? '';
  }

  public get applyAlways(): boolean {
    return !!this.rule?.get('ApplyAlways')?.value;
  }

  public get selectedAction(): RuleAction {
    return this.actionGroup?.get('Action')?.value as RuleAction;
  }

  public get isFieldListAction(): boolean {
    return this.rulesTabService.isFieldListAction(this.selectedAction);
  }

  public get isMessageAction(): boolean {
    return this.rulesTabService.isMessageAction(this.selectedAction);
  }

  public get isSetValueAction(): boolean {
    return this.rulesTabService.isSetValueAction(this.selectedAction);
  }

  /** The selected Set Value focus field's response type, resolved from the criteria. */
  public get setValueResponseType(): string {
    const fieldId = Number((this.actionGroup?.get('FieldTerm')?.value as DictTerm)?.OID) || 0;
    if (!fieldId) {
      return '';
    }
    const row = (this.criteria ?? []).find((c) => c?.FieldID === fieldId);
    return (row?.ResponseValidation?.Name ?? '').toUpperCase();
  }

  /** True when the Set Value focus field has a fixed value list (Checkbox, Yes/No family). */
  public get setValueHasFixedOptions(): boolean {
    return this.rulesTabService.responseTypeHasFixedValueList(this.setValueResponseType);
  }

  /** The fixed dropdown options for the Set Value's value slot (e.g. True/False for Checkbox). */
  public get setValueFixedOptions(): RuleOption[] {
    return this.rulesTabService.getFixedValueOptions(this.setValueResponseType);
  }

  public get fieldIds(): FormArray {
    return this.actionGroup?.get('FieldIDs') as FormArray;
  }

  /** Read-only pills for the action's target fields. */
  public get actionFieldPills(): string[] {
    return ((this.fieldIds?.value ?? []) as DictTerm[]).map((f) => f?.Name).filter((n) => !!n);
  }

  public get actionLabel(): string {
    return this.rulesTabService.getActionLabel(this.selectedAction);
  }

  /** Action change — swap the payload slot and clear the slots that no longer apply.
   *
   * Clearing matters: `Message`, `Value` and `FieldIDs` are all persisted, so a value left behind from a
   * previously-chosen action would still be written on save and would then be read back by legacy
   * against an action that never uses it. */
  public onActionChange(key: string): void {
    // Ignore `sympl-dropdown`'s re-bind echo (see `logic-block.onOperatorChange`): on re-entering Edit the
    // recreated Action dropdown re-emits its value — empty — and writing that back would blank the action.
    // That is doubly visible here: the control reads "undefined" (its `[value]` mirrors the model), and the
    // payload slot below it (Fields / Message / Value) keys off the action, so it collapses and the field
    // row "disappears" after editing a saved rule. `showClear` is off, so a real selection is never empty.
    if (!key || key === this.actionGroup?.get('Action')?.value) {
      return;
    }
    this.actionGroup?.get('Action')?.setValue(key);
    const action = key as RuleAction;
    if (!this.rulesTabService.isMessageAction(action)) {
      this.actionGroup?.get('Message')?.setValue('');
    }
    this.actionGroup?.get('Value')?.setValue('');
    this.actionGroup?.get('FieldTerm')?.setValue(null);
    this.actionGroup?.get('DictionaryTerm')?.setValue(null);
    this.actionGroup?.get('Dictionary')?.setValue(null);
    this.fieldIds?.clear();
    this.refreshActionFieldOptions();
    this.rule?.markAsDirty();
    this.treeChanged.emit();
  }

  /** Field-list action's single target field. The picker shows the selection inside its input (no chip
   * row), so a pick replaces `FieldIDs[0]`. Mirrors `onSetValueFieldChange`: `cm-dictionarylocal` emits
   * `changed` when its `[value]` is first bound, so ignore an echo of the field already held. */
  public onActionFieldChange(term: DictTerm): void {
    const oid = Number(term?.OID) || 0;
    if (oid === (Number((this.fieldIds?.at(0)?.value as DictTerm)?.OID) || 0)) {
      return;
    }
    this.fieldIds?.clear();
    if (oid) {
      this.fieldIds?.push(new FormControl<DictTerm>({ OID: oid, Code: '', Name: term?.Name ?? '' }));
    }
    this.rule?.markAsDirty();
    this.treeChanged.emit();
  }

  /** `Set Value`'s single target field. */
  public onSetValueFieldChange(term: DictTerm): void {
    const oid = Number(term?.OID) || 0;
    // `cm-dictionarylocal` emits `changed` when its `[value]` is first bound, so ignore an echo of the
    // field already held — otherwise merely opening a hydrated Set Value rule would dirty the form.
    if (oid === (Number((this.actionGroup?.get('FieldTerm')?.value as DictTerm)?.OID) || 0)) {
      return;
    }
    this.actionGroup?.get('FieldTerm')?.setValue({ OID: oid, Code: '', Name: term?.Name ?? '' });
    this.actionGroup?.get('Value')?.setValue('');
    this.rule?.markAsDirty();
    this.treeChanged.emit();
  }

  /** Recomputed whenever the event type or `Apply Always` changes — see `getActionsForEventType`. */
  public refreshActionOptions(): void {
    this.actionOptions = this.rulesTabService.getActionsForEventType(this.eventType, this.applyAlways);
  }

  private refreshActionFieldOptions(): void {
    this.actionFieldOptions = this.rulesTabService.getActionFieldOptions(this.selectedAction, this.criteria);
    this.actionFieldDict = this.rulesTabService.toLocalFieldDict(this.actionFieldOptions);
  }

}
