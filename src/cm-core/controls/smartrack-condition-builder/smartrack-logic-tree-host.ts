import { inject, Injectable, signal } from '@angular/core';
import {
  AbstractControl,
  AsyncValidatorFn,
  FormArray,
  FormControl,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import { MonoTypeOperatorFunction, Observable, of, Subject, timer } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';
import { DictTerm, SmarTrackRulesQualifyingConditions, SmarTrackVariableType } from 'projects/cm-midas-api';
import { touchedControlPaths } from '../../classes/utilities';
import { CMValidators } from '../../classes/validators';
import { LogicTreeHost } from '../logic-tree/logic-tree-host';
import {
  emptyValueEntry,
  groupNameProblem,
  isCheckboxSet,
  isEmptyEntry,
  isLikeRow,
  nextGroupName,
  ST_AND,
  StElapsedDraft,
  StGroupData,
  StItemData,
  StLeafData,
  StLogicMode,
  StTreeData,
  StValueEntry,
  StValueMode,
} from './condition-adapter';
import { StConditionMessages } from './smartrack-condition-builder.messages';
import { SMARTRACK_CONDITION_SOURCE } from './smartrack-condition-source';

const IS_LIKE_PATTERN = /^[A-Za-z0-9%\\_.]*$/;
const ELAPSED_ATTRIBUTES = ['<', '>', '='];

const custom = (message: string): ValidationErrors => ({ customPattern: message });

/**
 * Pings `settled` once the source completes or errors — unlike `finalize`, not when it is unsubscribed
 * (a control cancels its pending async validator on every new value). After a microtask: the control
 * applies the result only once its composed validators have all completed.
 */
const notifyOnSettle = <T>(settled: Subject<void>): MonoTypeOperatorFunction<T> => {
  const notify = (): void => queueMicrotask(() => settled.next());
  return tap({ complete: notify, error: notify });
};

/** The value the Module:Field picker holds once chosen. */
const hasTerm = (term: DictTerm | null | undefined): boolean => !!term && (term.OID ?? 0) > 0;

/**
 * `LOGIC_TREE_HOST` for SmarTrack. Builds the `FormGroup` nodes `cm-logic-tree` renders and converts them to
 * and from the adapter's `StTreeData`. Provided by `cm-st-condition-builder`, one instance per builder.
 *
 * Node shape (shared with the generic tree): `Conditions` (groups/root), `LogicalOperator`, `GroupName`,
 * `ExpandNode`, `Not`, `IsGroup`. A leaf also carries `Field` (the Module:Field term), `Row` (the server's
 * `SmarTrackRules_QualifyingConditions`), `ValueMode` and `Values`.
 */
@Injectable()
export class SmartrackLogicTreeHost implements LogicTreeHost {
  /** Bumped after a blocked save so the OnPush tree repaints group problems. */
  readonly revealErrorsTick = signal(0);

  /**
   * Fires when a server value check settles. A control built with a value (Duplicate, load) runs its first check
   * with `emitEvent: false`, so its result never reaches `statusChanges`; the builder listens here instead.
   */
  readonly valueChecked = new Subject<void>();

  /** The tree root, set by the builder; the group-name validator reads its siblings from here. */
  root: FormGroup | null = null;

  valueRequired: () => boolean = () => true;

  private readonly source = inject(SMARTRACK_CONDITION_SOURCE);
  private readonly cmValidators = new CMValidators();
  /** Template-bound (Duplicate / Add condition, per leaf per pass), so computed once per value/status change. */
  private completeness = new WeakMap<FormGroup, boolean>();
  private addAllowed: boolean | null = null;

  // -------------------------------------------------------------------------------------------
  // LogicTreeHost
  // -------------------------------------------------------------------------------------------

  /** Elapsed "draft" rows: the blank-or-half-typed row beside Add value. Not a value yet, so never read into the saved rows. */
  private readonly draftEntries = new WeakSet<AbstractControl>();
  private readonly pendingDrafts = new WeakMap<AbstractControl, { entry: StValueEntry; touched: string[] }>();

  isDraft(entry: AbstractControl): boolean {
    return this.draftEntries.has(entry);
  }

  markDraft(entry: AbstractControl): void {
    this.draftEntries.add(entry);
  }

  unmarkDraft(entry: AbstractControl): void {
    this.draftEntries.delete(entry);
  }

  /** A draft restored with the pill, handed to the condition's block when it creates its draft row. */
  setPendingDraft(leaf: AbstractControl, entry: StValueEntry, touched: string[] = []): void {
    this.pendingDrafts.set(leaf, { entry, touched });
  }

  /** The restored draft's values and the fields that were touched (re-marked so their errors stay shown). */
  takePendingDraft(leaf: AbstractControl): { entry: StValueEntry; touched: string[] } | undefined {
    const pending = this.pendingDrafts.get(leaf);
    this.pendingDrafts.delete(leaf);
    return pending;
  }

  /** One slot per condition (in `allLeaves` order): its half-typed elapsed draft, or null. */
  readDrafts(root: FormGroup): Array<StElapsedDraft | null> {
    return this.allLeaves(root).map((leaf) => {
      const draft = ((leaf.get('Values') as FormArray)?.controls ?? []).find((v) => this.draftEntries.has(v));
      const oid = (leaf.get('Row')?.value as SmarTrackRulesQualifyingConditions | null)?.Variable?.OID ?? 0;
      if (!draft || !(oid > 0)) {
        return null;
      }
      const entry = { ...emptyValueEntry(), ...((draft as FormGroup).getRawValue() as StValueEntry) };
      if (!`${entry.days ?? ''}`.trim() && !`${entry.hours ?? ''}`.trim()) {
        return null;
      }
      const touched = touchedControlPaths(draft);
      return touched.length ? { oid, entry, touched } : { oid, entry };
    });
  }

  newCondition(seed?: unknown): FormGroup {
    const leaf = this.leafFromSeed(seed);
    const row = leaf?.row ?? null;
    const values = new FormArray<FormGroup>([]);
    (leaf?.values ?? []).forEach((v) => values.push(this.newValueEntry(row, v)));
    // A loaded condition whose stored values decode to nothing still shows its Value input (as a new one does), also when read-only
    if (row && leaf?.mode !== 'missing' && values.length === 0) {
      values.push(this.newValueEntry(row));
    }
    return new FormGroup(
      {
        IsGroup: new FormControl(false),
        Not: new FormControl(!!leaf?.not),
        Field: new FormControl<DictTerm | null>(row?.Variable ?? null, [this.fieldRequired]),
        Row: new FormControl<SmarTrackRulesQualifyingConditions | null>(row),
        ValueMode: new FormControl<StValueMode>(leaf?.mode ?? 'has'),
        Values: values,
      },
      { validators: [this.leafValidator] }
    );
  }

  newGroup(existingGroups: number, operator: string): FormGroup {
    return this.buildGroup({
      kind: 'group',
      name: nextGroupName(this.groupNames()),
      not: false,
      operator: operator || ST_AND,
      members: [],
    });
  }

  /**
   * CF-021: a condition is complete once its field is chosen and it is valid and, unless it is Is Not Entered
   * or `valueRequired` is off, holds at least one value.
   */
  leafComplete(node: FormGroup): boolean {
    const cached = this.completeness.get(node);
    if (cached !== undefined) {
      return cached;
    }
    const complete = this.computeLeafComplete(node);
    this.completeness.set(node, complete);
    return complete;
  }

  /** Drops the memoised completeness; the builder calls it whenever the tree's value or status changes. */
  invalidateCompleteness(): void {
    this.completeness = new WeakMap<FormGroup, boolean>();
    this.addAllowed = null;
  }

  private computeLeafComplete(node: FormGroup): boolean {
    const row = node?.get('Row')?.value as SmarTrackRulesQualifyingConditions | null;
    if (!row || node.invalid || node.pending) {
      return false;
    }
    return !this.valueRequired() || node.get('ValueMode')?.value === 'missing' || this.hasValues(node);
  }

  /** A new condition waits until every existing one is complete. */
  canAddCondition(): boolean {
    this.addAllowed ??= !this.root || this.allLeaves(this.root).every((leaf) => this.leafComplete(leaf));
    return this.addAllowed;
  }

  /** True when the condition's field is picked and it holds at least one value (ignores the field's own validity). */
  hasValues(node: FormGroup): boolean {
    const row = node?.get('Row')?.value as SmarTrackRulesQualifyingConditions | null;
    if (!row) {
      return false;
    }
    const entries = ((node.get('Values') as FormArray)?.controls ?? []) as FormGroup[];
    return entries.some((entry) => !isEmptyEntry(row, entry.getRawValue() as StValueEntry));
  }

  isGroup(node: FormGroup): boolean {
    return node?.get('IsGroup')?.value === true;
  }

  groupProblem(node: FormGroup): string {
    if (!this.isGroup(node)) {
      return '';
    }
    const count = (node.get('Conditions') as FormArray)?.length ?? 0;
    return count === 0 ? StConditionMessages.groupEmpty(`${node.get('GroupName')?.value ?? ''}`.trim()) : '';
  }

  // -------------------------------------------------------------------------------------------
  // Tree <-> form
  // -------------------------------------------------------------------------------------------

  /** Builds the root node from the adapter's tree. */
  buildRoot(tree: StTreeData): FormGroup {
    const conditions = new FormArray<FormGroup>([]);
    (tree?.items ?? []).forEach((item) =>
      conditions.push(item.kind === 'group' ? this.buildGroup(item) : this.newCondition(item))
    );
    const root = new FormGroup({
      IsGroup: new FormControl(false),
      Not: new FormControl(false),
      GroupName: new FormControl(''),
      ExpandNode: new FormControl(true),
      LogicalOperator: new FormControl(tree?.operator || ST_AND),
      Conditions: conditions,
    });
    this.root = root;
    this.revalidateGroupNames();
    return root;
  }

  /** Reads the root node back into the adapter's tree. Leaves with no field chosen yet are left out. */
  readTree(root: FormGroup, mode: StLogicMode): StTreeData {
    const items: StItemData[] = [];
    this.childrenOf(root).forEach((child) => {
      if (this.isGroup(child)) {
        items.push({
          kind: 'group',
          name: `${child.get('GroupName')?.value ?? ''}`.trim(),
          not: child.get('Not')?.value === true,
          operator: child.get('LogicalOperator')?.value || ST_AND,
          members: this.childrenOf(child)
            .map((m) => this.readLeaf(m))
            .filter((m) => !!m),
        });
        return;
      }
      const leaf = this.readLeaf(child);
      if (leaf) {
        items.push(leaf);
      }
    });
    return { mode, operator: root?.get('LogicalOperator')?.value || ST_AND, items };
  }

  /** Every real condition node (root leaves and group members). */
  allLeaves(root: FormGroup): FormGroup[] {
    const out: FormGroup[] = [];
    this.childrenOf(root).forEach((child) => {
      if (this.isGroup(child)) {
        out.push(...this.childrenOf(child));
      } else {
        out.push(child);
      }
    });
    return out;
  }

  allGroups(root: FormGroup): FormGroup[] {
    return this.childrenOf(root).filter((c) => this.isGroup(c));
  }

  /** Re-runs every group-name validator (a rename can clear or cause a sibling's duplicate). */
  revalidateGroupNames(): void {
    if (!this.root) {
      return;
    }
    this.allGroups(this.root).forEach((g) => g.get('GroupName')?.updateValueAndValidity({ emitEvent: false }));
  }

  /** A value-grid row whose validators follow the row's `ConditionType`. */
  newValueEntry(row: SmarTrackRulesQualifyingConditions | null, entry?: StValueEntry): FormGroup {
    const e = entry ?? emptyValueEntry();
    const elapsed = !!row?.ElapsedCombo;
    const textValidators: ValidatorFn[] = [];
    const textAsync: AsyncValidatorFn[] = [];
    if (!elapsed && row) {
      if (isLikeRow(row)) {
        textValidators.push(this.isLikeValidator);
      }
      if (row.ConditionType === SmarTrackVariableType.FreeText) {
        textValidators.push(this.cmValidators.noInvalidCacheCharacters());
      }
      if (
        isLikeRow(row) ||
        row.ConditionType === SmarTrackVariableType.Range ||
        row.ConditionType === SmarTrackVariableType.FreeText
      ) {
        textAsync.push(this.serverValueValidator(row));
      }
    }
    return new FormGroup({
      text: new FormControl(e.text ?? '', textValidators, textAsync),
      term: new FormControl<DictTerm | null>(e.term ?? null),
      attr: new FormControl(e.attr ?? '=', elapsed ? [this.elapsedAttributeValidator] : []),
      days: new FormControl(e.days ?? '', elapsed ? [this.cmValidators.nonNegativeInteger()] : []),
      hours: new FormControl(
        e.hours ?? '',
        elapsed ? [this.cmValidators.nonNegativeNumeric()] : []
      ),
    });
  }

  // -------------------------------------------------------------------------------------------
  // Private
  // -------------------------------------------------------------------------------------------

  private leafFromSeed(seed: unknown): StLeafData | null {
    if (!seed || typeof seed !== 'object') {
      return null;
    }
    if ((seed as StLeafData).kind === 'condition') {
      return seed as StLeafData;
    }
    const raw = seed as { Row?: SmarTrackRulesQualifyingConditions | null; Not?: boolean; ValueMode?: StValueMode; Values?: StValueEntry[] };
    if (!raw.Row) {
      return null;
    }
    return {
      kind: 'condition',
      row: { ...raw.Row },
      not: !!raw.Not,
      mode: raw.ValueMode ?? 'has',
      values: (raw.Values ?? []).map((v) => ({ ...emptyValueEntry(), ...v })),
    };
  }

  private buildGroup(group: StGroupData): FormGroup {
    const conditions = new FormArray<FormGroup>([]);
    (group.members ?? []).forEach((m) => conditions.push(this.newCondition(m)));
    return new FormGroup({
      IsGroup: new FormControl(true),
      Not: new FormControl(!!group.not),
      GroupName: new FormControl(group.name ?? '', [this.groupNameValidator]),
      ExpandNode: new FormControl(true),
      LogicalOperator: new FormControl(group.operator || ST_AND),
      Conditions: conditions,
    });
  }

  private readLeaf(node: FormGroup): StLeafData | null {
    const row = node?.get('Row')?.value as SmarTrackRulesQualifyingConditions | null;
    if (!row) {
      return null;
    }
    const field = node.get('Field')?.value as DictTerm | null;
    const values = ((node.get('Values') as FormArray)?.controls ?? []).filter((v) => !this.draftEntries.has(v)).map((v) => {
      const raw = (v as FormGroup).getRawValue() as StValueEntry;
      return { ...emptyValueEntry(), ...raw };
    });
    return {
      kind: 'condition',
      row: { ...row, Variable: hasTerm(row.Variable) ? row.Variable : (field ?? row.Variable) },
      not: node.get('Not')?.value === true,
      mode: (node.get('ValueMode')?.value as StValueMode) ?? 'has',
      values,
    };
  }

  private childrenOf(node: FormGroup): FormGroup[] {
    return ((node?.get('Conditions') as FormArray)?.controls ?? []) as FormGroup[];
  }

  private groupNames(exclude?: AbstractControl): string[] {
    if (!this.root) {
      return [];
    }
    return this.allGroups(this.root)
      .map((g) => g.get('GroupName'))
      .filter((c) => !!c && c !== exclude)
      .map((c) => `${c.value ?? ''}`);
  }

  private readonly fieldRequired: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
    hasTerm(control.value as DictTerm) ? null : custom(StConditionMessages.fieldRequired);

  /** Legacy `CustomizeLogic.vb` label rules: blank, `@ . , !`, duplicate. */
  private readonly groupNameValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const problem = groupNameProblem(`${control.value ?? ''}`, this.groupNames(control));
    return problem ? custom(problem) : null;
  };

  /** D-21: a checkbox field with Has Value needs a Y/N row (only while `valueRequired`). */
  private readonly leafValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const row = control.get('Row')?.value as SmarTrackRulesQualifyingConditions | null;
    if (!this.valueRequired() || !row || control.get('ValueMode')?.value !== 'has' || !isCheckboxSet(row)) {
      return null;
    }
    const values = ((control.get('Values') as FormArray)?.controls ?? []).map((v) => `${v.get('text')?.value ?? ''}`.trim());
    return values.some((v) => !!v) ? null : { checkboxValueRequired: StConditionMessages.checkboxValueRequired };
  };

  private readonly isLikeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null =>
    IS_LIKE_PATTERN.test(`${control.value ?? ''}`) ? null : custom(StConditionMessages.isLikeChars);

  private readonly elapsedAttributeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
    const parent = control.parent;
    const days = `${parent?.get('days')?.value ?? ''}`.trim();
    const hours = `${parent?.get('hours')?.value ?? ''}`.trim();
    const attr = `${control.value ?? ''}`.trim();
    if (!attr && !days && !hours) {
      return null;
    }
    return ELAPSED_ATTRIBUTES.includes(attr) ? null : custom(StConditionMessages.elapsedAttribute);
  };

  /** Legacy cell-commit check `SmarTrackDefnValidate(Variable.OID, text)`; debounced per keystroke. */
  private serverValueValidator(row: SmarTrackRulesQualifyingConditions): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      const text = `${control.value ?? ''}`;
      const oid = row?.Variable?.OID ?? 0;
      if (!text.trim() || !(oid > 0)) {
        return of(null);
      }
      return timer(300).pipe(
        switchMap(() => this.source.validateValue(oid, text)),
        map((r) => (r?.ValidResult === false ? custom(r.ValidationMessage || 'Invalid value') : null)),
        catchError(() => of(custom(StConditionMessages.valueCheckFailed))),
        notifyOnSettle(this.valueChecked)
      );
    };
  }
}
