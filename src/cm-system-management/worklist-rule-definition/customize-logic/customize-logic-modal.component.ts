import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { MessageIcon } from 'src/cm-core/modal/message/message.component';
import { showRipMessage } from 'src/cm-system-management/rule-indicator-processing/shared/rip-dialogs';
import {
  cloneNodes,
  conditionCaption,
  ConditionNode,
  isGroupNode,
  LogicOperator,
  operatorText,
} from '../models/condition-tree';
import { WRD_DIALOG_TITLE } from '../models/worklist-rule-definition.constants';
import {
  addGroup,
  canMoveDown,
  canMoveUp,
  emptyGroupError,
  groupCount,
  LogicSelection,
  moveDown,
  moveUp,
  renameGroup,
  selectedNode,
  setLevelOperator,
  setNot,
  ungroup,
} from './customize-logic.ops';

/** One rendered row of the dialog list (a condition, a group header, a member, or an operator). */
export interface LogicRow {
  key: string;
  selection: LogicSelection;
  text: string;
  kind: 'condition' | 'group' | 'member' | 'operator' | 'memberOperator';
}

/**
 * **Customize Logic** (legacy `Utilities/CustomizeLogic.vb`, opened by the General tab's `Edit...`,
 * WorklistRuleDefn.vb L2212-2248).
 *
 * A nested list with up/down instead of the legacy drag-and-drop tree (decision T0.18b). All rules live in
 * `customize-logic.ops.ts`; this component renders them and shows the legacy messages.
 *
 * Opened through `BsModalService` with `initialState: { conditions, ruleName }`. On OK it sets `result` to
 * the edited list and hides; Close / ✕ leave `result` `null` (legacy `Canceled`).
 */
@Component({
  selector: 'cm-wrd-customize-logic-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  templateUrl: './customize-logic-modal.component.html',
  styleUrls: ['./customize-logic-modal.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CustomizeLogicModalComponent implements OnInit {
  /** Set through `initialState`: the editor's condition list (copied, never mutated). */
  conditions: ConditionNode[] = [];
  /** Set through `initialState`: the rule description for the caption. */
  ruleName = '';
  /** Read by the opener after `onHidden`: the edited list, or `null` when the dialog was closed. */
  result: ConditionNode[] | null = null;

  readonly modalRef = inject(BsModalRef);
  private readonly modalService = inject(BsModalService);
  private readonly destroyRef = inject(DestroyRef);

  readonly items = signal<ConditionNode[]>([]);
  readonly selection = signal<LogicSelection | null>(null);
  readonly renaming = signal(false);
  readonly renameControl = new FormControl<string>('', { nonNullable: true });
  private groupCounter = 0;

  readonly operatorOptions = [
    { key: 'And', text: 'And' },
    { key: 'Or', text: 'Or' },
  ];

  readonly caption = computed(() => `Edit Condition Logic - ${this.ruleName ?? ''}`);

  readonly rows = computed<LogicRow[]>(() => {
    const items = this.items();
    const rows: LogicRow[] = [];
    items.forEach((node, index) => {
      const group = isGroupNode(node);
      rows.push({
        key: node.key,
        selection: { level: -1, index, operator: false },
        text: conditionCaption(node.cond),
        kind: group ? 'group' : 'condition',
      });
      if (group) {
        node.children.forEach((child, childIndex) => {
          rows.push({
            key: child.key,
            selection: { level: index, index: childIndex, operator: false },
            text: conditionCaption(child.cond),
            kind: 'member',
          });
          if (childIndex < node.children.length - 1) {
            rows.push({
              key: `${child.key}-op`,
              selection: { level: index, index: childIndex, operator: true },
              text: operatorText(child.cond),
              kind: 'memberOperator',
            });
          }
        });
      }
      if (index < items.length - 1) {
        rows.push({
          key: `${node.key}-op`,
          selection: { level: -1, index, operator: true },
          text: operatorText(node.cond),
          kind: 'operator',
        });
      }
    });
    return rows;
  });

  readonly selectedEntry = computed(() => selectedNode(this.items(), this.selection()));
  readonly selectedIsGroup = computed(() => isGroupNode(this.selectedEntry()));
  readonly selectedOperator = computed<LogicOperator | ''>(() => {
    const sel = this.selection();
    if (!sel?.operator) {
      return '';
    }
    const list = sel.level < 0 ? this.items() : this.items()[sel.level]?.children ?? [];
    return operatorText(list[sel.index]?.cond);
  });
  readonly canUp = computed(() => canMoveUp(this.items(), this.selection()));
  readonly canDown = computed(() => canMoveDown(this.items(), this.selection()));
  /** `Delete Group` for an empty group, `Ungroup` otherwise (`tvwConditions_AfterSelect` L1040-1045). */
  readonly ungroupLabel = computed(() =>
    this.selectedIsGroup() && (this.selectedEntry()?.children.length ?? 0) === 0 ? 'Delete Group' : 'Ungroup'
  );

  ngOnInit(): void {
    const items = cloneNodes(this.conditions ?? []);
    this.items.set(items);
    this.groupCounter = groupCount(items);
    this.selection.set(items.length > 0 ? { level: -1, index: 0, operator: false } : null);
  }

  isSelected(row: LogicRow): boolean {
    const sel = this.selection();
    return !!sel && sel.level === row.selection.level && sel.index === row.selection.index && sel.operator === row.selection.operator;
  }

  select(row: LogicRow): void {
    this.cancelRename();
    this.selection.set(row.selection);
  }

  onAddGroup(): void {
    const result = addGroup(this.items(), this.groupCounter);
    this.groupCounter = result.counter;
    this.apply(result.items, result.selection);
  }

  onUngroup(): void {
    const sel = this.selection();
    if (!this.selectedIsGroup() || !sel) {
      return;
    }
    const result = ungroup(this.items(), sel.index);
    this.apply(result.items, result.selection);
  }

  onMoveUp(): void {
    this.applyMove(moveUp(this.items(), this.selection()));
  }

  onMoveDown(): void {
    this.applyMove(moveDown(this.items(), this.selection()));
  }

  onNotChanged(event: CustomEvent<boolean> | Event): void {
    const checked = !!(event as CustomEvent<boolean>)?.detail;
    if (!this.selectedEntry() || !!this.selectedEntry().cond.NotCondition === checked) {
      return;
    }
    this.items.set(setNot(this.items(), this.selection(), checked));
  }

  onOperatorChanged(event: CustomEvent<string> | Event): void {
    const value = `${(event as CustomEvent<string>)?.detail ?? ''}`;
    const sel = this.selection();
    if (!sel?.operator || (value !== 'And' && value !== 'Or') || value === this.selectedOperator()) {
      return;
    }
    this.items.set(setLevelOperator(this.items(), sel.level, value));
  }

  startRename(): void {
    if (!this.selectedIsGroup()) {
      return;
    }
    this.renameControl.setValue(this.selectedEntry().cond.GroupName ?? '');
    this.renaming.set(true);
  }

  applyRename(): void {
    const sel = this.selection();
    if (!sel || !this.selectedIsGroup()) {
      return;
    }
    const result = renameGroup(this.items(), sel.index, this.renameControl.value);
    if (result.error) {
      this.message(result.error);
      return;
    }
    this.renaming.set(false);
    this.apply(result.items, result.selection);
  }

  cancelRename(): void {
    this.renaming.set(false);
  }

  /** OK — legacy `FormDataSave`: refuse an empty group, otherwise hand the list back. */
  onOk(): void {
    const empty = emptyGroupError(this.items());
    if (empty) {
      this.selection.set({ level: -1, index: empty.index, operator: false });
      this.message(empty.message);
      return;
    }
    this.result = cloneNodes(this.items());
    this.modalRef.hide();
  }

  onClose(): void {
    this.result = null;
    this.modalRef.hide();
  }

  private applyMove(result: { items: ConditionNode[]; selection: LogicSelection | null; error?: string }): void {
    if (result.error) {
      this.message(result.error);
      return;
    }
    this.apply(result.items, result.selection);
  }

  private apply(items: ConditionNode[], selection: LogicSelection | null): void {
    this.items.set(items);
    this.selection.set(selection);
  }

  private message(text: string): void {
    showRipMessage(this.modalService, WRD_DIALOG_TITLE, text, MessageIcon.warning)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }
}
