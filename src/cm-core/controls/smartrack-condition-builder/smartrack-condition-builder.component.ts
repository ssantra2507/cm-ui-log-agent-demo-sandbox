import { CommonModule } from '@angular/common';
import {
  afterNextRender,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  Injector,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { BsModalService } from 'ngx-bootstrap/modal';
import { firstValueFrom, Subscription } from 'rxjs';
import { filter, take } from 'rxjs/operators';
import { MidasFunctions, SmarTrackRulesQualifyingConditions } from 'projects/cm-midas-api';
import {
  markControlPathsTouched,
  ModalResponseButton,
  touchedControlPaths,
  Utilities,
} from 'src/cm-core/classes/utilities';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from 'src/cm-core/modal/message/message.component';
import { LOGIC_TREE_HOST } from '../logic-tree/logic-tree-host';
import { LogicTreeComponent } from '../logic-tree/logic-tree.component';
import { conditionCount, fromFlat,
 ST_AND, ST_OR, StElapsedDraft, StLogicMode, StTreeData, toFlat } from './condition-adapter';
import { messageHtml, StConditionMessages } from './smartrack-condition-builder.messages';
import { StConditionBuilderTestIds } from './smartrack-condition-builder.testids';
import { SmartrackLogicTreeHost } from './smartrack-logic-tree-host';
import { StConditionBlockComponent } from './st-condition-block/st-condition-block.component';

const LEAVE_CUSTOM_OK = 'ok';
const LEAVE_CUSTOM_CANCEL = 'cancel';

/**
 * SmarTrack condition builder: the Conditions section shared by Indicator Definition (15.10) and Worklist Rule
 * Definition (14.4). Wraps the generic `cm-logic-tree` with a SmarTrack host and leaf, and the AND / OR /
 * Custom Logic radio of `IndicatorRuleDefn.vb` (`rdoAND` / `rdoOR` / `rdoCustom` + `CustomizeLogic.vb`).
 *
 * The two-way `conditions` value is the legacy flat `QualifyingConditions[]` wire shape (see
 * `condition-adapter.ts`), so the host screen binds it straight onto its save payload. Each host provides
 * `SMARTRACK_CONDITION_SOURCE` for the per-screen, permission-gated server calls.
 */
@Component({
  standalone: true,
  selector: 'cm-st-condition-builder',
  imports: [CommonModule, ReactiveFormsModule, LogicTreeComponent, StConditionBlockComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  providers: [SmartrackLogicTreeHost, { provide: LOGIC_TREE_HOST, useExisting: SmartrackLogicTreeHost }],
  templateUrl: './smartrack-condition-builder.component.html',
  styleUrls: ['./smartrack-condition-builder.component.scss'],
  // A field is marked touched on blur: re-read the touched state once the blur handlers have run.
  changeDetection: ChangeDetectionStrategy.Eager,
  host: { '(focusout)': 'onFocusOut()' },
})
export class SmartrackConditionBuilderComponent {
  /** The flat legacy rows. Written back on every edit. */
  readonly conditions = model<SmarTrackRulesQualifyingConditions[]>([]);
  /**
   * Elapsed values typed into a condition's draft row but not yet added (one slot per condition, in tree order). Not part of
   * the saved rows: a host that restores a pill stores it beside `conditions` and hands it back.
   */
  readonly drafts = model<Array<StElapsedDraft | null>>([]);
  /**
   * The condition fields the user has touched or edited (control paths in the tree), so their inline errors are still
   * shown when a pill is restored. Like `drafts`, a host stores it beside `conditions`; it is applied on the first build only.
   */
  readonly touched = model<string[]>([]);
  readonly functionCode = input.required<MidasFunctions>();
  readonly readOnly = input<boolean>(false);
  /** A blocked save on the host: reveal held-back errors. */
  readonly submittedInvalid = input<boolean>(false);
  /** Logic (AND/OR/Custom) is meaningful from this many conditions (D-22: 2). */
  readonly logicMinConditions = input<number>(2);
  readonly showActions = input<boolean>(true);
  /**
   * Focus Study Definition style: no AND / OR / Custom radio. The tree is always fully editable (connective per
   * sibling set, groups, NOT, reorder / move), and the saved rows are the same flat legacy shape.
   */
  readonly alwaysCustom = input<boolean>(false);
  readonly valueRequired = input<boolean>(true);

  /** `true` when every condition, value and group name is valid (and no async check is pending). */
  readonly validityChange = output<boolean>();
  /** Emitted on a user edit (not on an external load), so the host can dirty its form. */
  readonly edited = output<void>();

  readonly testIds = StConditionBuilderTestIds;
  readonly messages = StConditionMessages;

  readonly root = signal<FormGroup | null>(null);
  readonly logicMode = signal<StLogicMode>(ST_AND as StLogicMode);
  readonly count = signal(0);

  /** Transient radio value while the leave-Custom prompt is open (`null` = follow `logicMode`). */
  readonly radioValue = signal<StLogicMode | null>(null);
  readonly shownLogic = computed(() => this.radioValue() ?? this.logicMode());
  readonly isCustom = computed(() => this.alwaysCustom() || this.logicMode() === 'Custom');
  readonly logicDisabled = computed(() => this.readOnly() || this.count() < this.logicMinConditions());
  readonly showToolbar = computed(() =>
    this.alwaysCustom() ? this.showActions() : this.showActions() || this.count() > 0 || this.isCustom()
  );
  readonly showEmptyState = computed(() => this.count() === 0 && (this.alwaysCustom() || !this.isCustom()));
  readonly logicOptions: ISymplRadioGroupOption[] = [
    { key: ST_AND, text: 'AND' },
    { key: ST_OR, text: 'OR' },
    { key: 'Custom', text: 'Custom' },
  ];

  private readonly host = inject(SmartrackLogicTreeHost);
  private readonly modalService = inject(BsModalService);
  private readonly injector = inject(Injector);
  private readonly tree = viewChild(LogicTreeComponent);

  /** The array this component last wrote, so its own emission does not rebuild the form. */
  private lastEmitted: SmarTrackRulesQualifyingConditions[] | null = null;
  private lastEmittedJson = '';
  private lastDraftsJson = '';
  private lastValid: boolean | null = null;
  private lastTouchedJson = '';
  /** `touched` is restored onto the first tree only; a later rebuild is new conditions from the host. */
  private touchedRestored = false;
  private rootSubscription: Subscription | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.rootSubscription?.unsubscribe());
    this.host.valueRequired = this.valueRequired;
    // A duplicated / loaded condition's value check settles silently; re-run the root so its status
    // subscribers (completeness, Add condition / Add grouping, validity, `settled()`) see the result.
    this.host.valueChecked.pipe(takeUntilDestroyed()).subscribe(() => {
      const root = this.root();
      if (root && !root.pending) {
        root.updateValueAndValidity();
      }
    });
    effect(() => {
      this.valueRequired();
      untracked(() => this.revalidateLeaves());
    });
    effect(() => {
      const value = this.conditions();
      if (value === this.lastEmitted) {
        return;
      }
      untracked(() => this.rebuild(value ?? []));
    });
    effect(() => {
      if (this.submittedInvalid()) {
        untracked(() => this.revealErrors());
      }
    });
    effect(() => {
      const ro = this.readOnly();
      untracked(() => {
        const root = this.root();
        if (!root) {
          return;
        }
        if (ro) {
          root.disable({ emitEvent: false });
        } else {
          root.enable({ emitEvent: false });
        }
        this.reportValidityAfterRender();
      });
    });
  }

  /** Resolves once no server value check is pending, with the builder's validity at that point. */
  async settled(): Promise<boolean> {
    const root = this.root();
    if (root?.pending) {
      await firstValueFrom(root.statusChanges.pipe(filter((status) => status !== 'PENDING')));
    }
    this.reportValidity();
    return this.isValid(root);
  }

  reveal(index: number): void {
    this.tree()?.reveal(index);
  }

  revealErrors(): void {
    const root = this.root();
    if (!root) {
      return;
    }
    root.markAllAsTouched();
    this.host.allGroups(root).forEach((g) => {
      if (this.host.groupProblem(g) || g.invalid) {
        g.get('ExpandNode')?.setValue(true, { emitEvent: false });
      }
    });
    this.host.revealErrorsTick.update((n) => n + 1);
  }

  // -------------------------------------------------------------------------------------------
  // Template handlers
  // -------------------------------------------------------------------------------------------

  /** The Logic radio. Leaving Custom flattens groups and NOTs, after the legacy OK/Cancel prompt. */
  onLogicChange(event: CustomEvent<string>): void {
    const next = (event?.detail as StLogicMode) || (ST_AND as StLogicMode);
    if (this.logicDisabled() || next === this.logicMode()) {
      return;
    }
    if (next === 'Custom') {
      this.logicMode.set('Custom');
      this.emit(true);
      return;
    }
    const root = this.root();
    const hasCustomShape =
      !!root &&
      (this.host.allGroups(root).length > 0 || this.host.allLeaves(root).some((l) => l.get('Not')?.value === true) ||
        this.host.allGroups(root).some((g) => g.get('Not')?.value === true));
    if (this.logicMode() !== 'Custom' || !hasCustomShape) {
      this.applyFlatMode(next);
      return;
    }
    this.confirmLeaveCustom(next);
  }

  /** Edit... = switch to Custom (legacy opens `CustomizeLogic`; here the tree edits in place). */
  editLogic(): void {
    if (this.logicDisabled() || this.isCustom()) {
      return;
    }
    this.logicMode.set('Custom');
    this.emit(true);
  }

  /** CF-021 (Add-only half): a new condition only once every existing one has its field chosen, a value, and is valid. */
  canAddCondition(): boolean {
    return this.host.canAddCondition();
  }

  addCondition(): void {
    const root = this.root();
    if (!root || this.readOnly() || !this.canAddCondition()) {
      return;
    }
    const rootConditions = root.get('Conditions') as FormArray;
    rootConditions.push(this.host.newCondition());
    root.markAsDirty();
    this.repaintTree();
    this.emit(true);
    this.revealAfterRender(rootConditions.length - 1);
  }

  /**
   * Legacy `btnAndOr` (Edit Logic, the only way to group) enables from two conditions (`IndicatorRuleDefn.vb`,
   * D-22), and, as Add condition, waits until every existing condition is complete.
   */
  canAddGroup(): boolean {
    return !this.readOnly() && this.count() >= this.logicMinConditions() && this.canAddCondition();
  }

  addGroup(): void {
    const root = this.root();
    if (!root || !this.canAddGroup()) {
      return;
    }
    if (!this.isCustom()) {
      this.logicMode.set('Custom');
    }
    const group = this.host.newGroup(this.host.allGroups(root).length, root.get('LogicalOperator')?.value || ST_AND);
    (group.get('Conditions') as FormArray).push(this.host.newCondition());
    const rootConditions = root.get('Conditions') as FormArray;
    rootConditions.push(group);
    root.markAsDirty();
    this.repaintTree();
    this.emit(true);
    this.revealAfterRender(rootConditions.length - 1);
  }

  /** AB#1801061: scroll the newly added root-level condition / group into view once it has rendered. */
  private revealAfterRender(index: number): void {
    afterNextRender(() => this.reveal(index), { injector: this.injector });
  }

  onTreeChanged(): void {

    this.host.revalidateGroupNames();
    this.emit(true);
  }

  onMoveRejected(): void {
    this.showInfo(this.messages.moveNotAllowed);
  }

  // -------------------------------------------------------------------------------------------
  // Private
  // -------------------------------------------------------------------------------------------

  private rebuild(rows: SmarTrackRulesQualifyingConditions[]): void {
    const tree = fromFlat(rows);
    const root = this.host.buildRoot(tree);
    this.logicMode.set(this.alwaysCustom() ? 'Custom' : tree.mode);
    if (this.readOnly()) {
      root.disable({ emitEvent: false });
    }
    this.rootSubscription?.unsubscribe();
    this.rootSubscription = new Subscription();
    this.rootSubscription.add(
      root.valueChanges.subscribe(() => {
        this.host.invalidateCompleteness();
        this.host.revalidateGroupNames();
        this.emit(true);
        // The tree is OnPush: Duplicate / Add condition depend on completeness, which a value edit changes
        this.repaintTree();
      })
    );
    this.rootSubscription.add(
      root.statusChanges.subscribe(() => {
        this.host.invalidateCompleteness();
        this.reportValidity();
        this.repaintTree();
      })
    );
    // Hand each condition its stored draft (the block takes it when it creates its draft row). A stored draft that no
    // longer fits its condition is dropped, and `drafts` is brought in line with what was actually applied.
    const storedDrafts = untracked(() => this.drafts()) ?? [];
    const applied = this.host.allLeaves(root).map((leaf, i): StElapsedDraft | null => {
      const draft = storedDrafts[i];
      if (draft && draft.oid > 0 && draft.oid === (leaf.get('Row')?.value?.Variable?.OID ?? 0)) {
        this.host.setPendingDraft(leaf, draft.entry, draft.touched);
        return draft;
      }
      return null;
    });
    this.lastDraftsJson = JSON.stringify(applied);
    if (this.lastDraftsJson !== JSON.stringify(storedDrafts)) {
      this.drafts.set(applied);
    }
    if (!this.touchedRestored) {
      this.touchedRestored = true;
      markControlPathsTouched(root, untracked(() => this.touched()));
    }
    this.syncTouchedPaths(root);
    this.root.set(root);
    this.count.set(conditionCount(tree));
    this.lastEmittedJson = JSON.stringify(toFlat(tree));
    this.lastValid = null;
    this.reportValidityAfterRender();
  }

  private readTree(): StTreeData | null {
    const root = this.root();
    return root ? this.host.readTree(root, this.logicMode()) : null;
  }

  /** Writes the flat rows back to `conditions` and reports validity. */
  private emit(userEdit: boolean): void {
    const tree = this.readTree();
    if (!tree) {
      return;
    }
    const root = this.root();
    this.count.set(this.host.allLeaves(root).length);
    if (
      !this.alwaysCustom() &&
      this.count() < this.logicMinConditions() &&
      this.logicMode() === 'Custom' &&
      !this.hasGroups() &&
      !this.host.allLeaves(root).some((leaf) => leaf.get('Not')?.value === true)
    ) {
      // Below two conditions Custom has no meaning (D-22); fall back to the root operator.
      this.logicMode.set((root?.get('LogicalOperator')?.value || ST_AND) as StLogicMode);
      tree.mode = this.logicMode();
    }
    this.syncDrafts(root);
    this.syncTouchedPaths(root);
    const flat = toFlat(tree);
    const json = JSON.stringify(flat);
    this.reportValidity();
    if (json === this.lastEmittedJson) {
      return;
    }
    this.lastEmittedJson = json;
    this.lastEmitted = flat;
    this.conditions.set(flat);
    if (userEdit) {
      this.edited.emit();
    }
  }

  private syncDrafts(root: FormGroup): void {
    const drafts = this.host.readDrafts(root);
    const draftsJson = JSON.stringify(drafts);
    if (draftsJson !== this.lastDraftsJson) {
      this.lastDraftsJson = draftsJson;
      this.drafts.set(drafts);
    }
  }

  /** Writes `touched` from the tree; the draft rows are left out (they ride `drafts`, not the saved rows). */
  private syncTouchedPaths(root: FormGroup): void {
    const touched = touchedControlPaths(root, (control) => this.host.isDraft(control));
    const json = JSON.stringify(touched);
    if (json !== this.lastTouchedJson) {
      this.lastTouchedJson = json;
      this.touched.set(touched);
    }
  }

  protected onFocusOut(): void {
    queueMicrotask(() => {
      const root = this.root();
      if (root) {
        this.syncDrafts(root);
        this.syncTouchedPaths(root);
      }
    });
  }

  private revalidateLeaves(): void {
    const root = this.root();
    if (!root) {
      return;
    }
    this.host.allLeaves(root).forEach((leaf) => leaf.updateValueAndValidity({ emitEvent: false }));
    this.host.invalidateCompleteness();
    this.repaintTree();
    this.reportValidityAfterRender();
  }

  private hasGroups(): boolean {
    const root = this.root();
    return !!root && this.host.allGroups(root).length > 0;
  }

  private isValid(root: FormGroup | null): boolean {
    const groupsOk = !root || this.host.allGroups(root).every((g) => !this.host.groupProblem(g));
    return !!root && (root.disabled || (root.valid && !root.pending)) && groupsOk;
  }

  /** A pending server check keeps the last reported validity; `settled()` waits it out on save. */
  private reportValidity(): void {
    const root = this.root();
    if (root?.pending && !root.disabled) {
      return;
    }
    const valid = this.isValid(root);
    if (valid !== this.lastValid) {
      this.lastValid = valid;
      this.validityChange.emit(valid);
    }
  }

  /** For changes made while the host is being checked, so its error bindings do not change mid-check. */
  private reportValidityAfterRender(): void {
    afterNextRender(() => this.reportValidity(), { injector: this.injector });
  }

  /** The OK path of the leave-Custom prompt: `RemoveGroups` — members join the root, NOT cleared. */
  private applyFlatMode(mode: StLogicMode): void {
    const root = this.root();
    if (!root) {
      this.logicMode.set(mode);
      return;
    }
    const conditions = root.get('Conditions') as FormArray<FormGroup>;
    const leaves = this.host.allLeaves(root);
    conditions.clear({ emitEvent: false });
    leaves.forEach((leaf) => {
      leaf.get('Not')?.setValue(false, { emitEvent: false });
      conditions.push(leaf, { emitEvent: false });
    });
    root.get('LogicalOperator')?.setValue(mode, { emitEvent: false });
    root.markAsDirty();
    this.logicMode.set(mode);
    root.updateValueAndValidity();
    this.repaintTree();
    this.emit(true);
  }

  /** `cm-logic-tree` is OnPush: a structural change made from outside it (not via its own events) must nudge it. */
  private repaintTree(): void {
    this.host.revealErrorsTick.update((n) => n + 1);
  }

  /** CF-008: OK and Cancel carry distinct values; closing the dialog any other way counts as Cancel. */
  private confirmLeaveCustom(next: StLogicMode): void {
    const buttons: ModalResponseButton[] = [
      { text: 'Cancel', value: LEAVE_CUSTOM_CANCEL, buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'OK', value: LEAVE_CUSTOM_OK, buttonType: MessageButtonType.primary, action: MessageAction.save },
    ];
    const ref = this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: this.messages.leaveCustomTitle,
          message: messageHtml(this.messages.leaveCustom(next === ST_OR ? 'OR' : 'AND')),
          icon: MessageIcon.warning,
          responseButtons: buttons,
        },
        'message-dialog'
      )
    );
    // The radio already shows the clicked option; Cancel must visibly put it back on Custom.
    this.radioValue.set(next);
    ref.onHidden?.pipe(take(1)).subscribe(() => {
      if (ref.content?.value === LEAVE_CUSTOM_OK) {
        this.applyFlatMode(next);
      } else {
        this.logicMode.set('Custom');
      }
      this.radioValue.set(null);
    });
  }

  private showInfo(text: string): void {
    this.modalService.show(
      MessageComponent,
      Utilities.getModalOptions<MessageComponent>(
        {
          title: 'Conditions',
          message: messageHtml(text),
          icon: MessageIcon.info,
          responseButtons: [
            { text: 'OK', value: 'ok', buttonType: MessageButtonType.primary, action: MessageAction.save },
          ],
        },
        'message-dialog'
      )
    );
  }
}
