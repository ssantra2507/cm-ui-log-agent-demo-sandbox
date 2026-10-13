import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output, signal } from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { ISymplMenuItem } from '@symplr-ux/alloy-components/dist/types/model/SymplMenuItem.model';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import {
  buildCriteriaTree,
  CriterionChips,
  criterionChips,
  CriterionNode,
  groupAndDescendants,
  groupNameError,
  isGroup,
  isIndicator,
  levelJoin,
} from '../../services/criteria-tree';
import { CriterionKind } from './components/criterion-modal/criterion-modal.component';

/** `data-testid` constants. */
export const RecordSelectionPanelTestIds = {
  panel: 'rde-record-selection-panel',
  close: 'rde-record-selection-close',
  footerClose: 'rde-record-selection-footer-close',
  addCondition: 'rde-record-selection-add-condition',
  addConditionMenu: 'rde-record-selection-add-condition-menu',
  addGroup: 'rde-record-selection-add-group',
  groupAddCondition: 'rde-record-selection-group-add-condition',
  levelJoin: 'rde-record-selection-level-join',
  node: 'rde-record-selection-node',
  edit: 'rde-record-selection-edit',
  remove: 'rde-record-selection-remove',
  rename: 'rde-record-selection-rename',
  ungroup: 'rde-record-selection-ungroup',
  empty: 'rde-record-selection-empty',
} as const;

/** A move request: put `parameter` into `containerOid` (`0` = top level), before `before` when given, else last. */
export interface CriterionMove {
  parameter: ReporTrackReportParameter;
  containerOid: number;
  before: ReporTrackReportParameter | null;
}

/** An "Add condition" request: `kind` null lets the dialog offer Field / Formula (group "Add condition"). */
export interface ConditionRequest {
  kind: CriterionKind | null;
  containerOid: number;
}

/** Where a dragged row would land. */
interface DropTarget {
  containerOid: number;
  before: ReporTrackReportParameter | null;
}

/**
 * Record selection right-rail panel (§6 Phase 5; user decisions C-3 / D-28: legacy NESTED groups; 2026-09-30: prototype
 * layout, `ReportDefinitionPage.tsx:2148-2426`).
 *
 * Legacy splits this across the "Record Selection" tab (`SQLReporting/ReporTrack.vb:1529-1813`) and the "Custom
 * AND/OR Logic" dialog (`ParameterGrouping.vb`). Here both live in one tree:
 *  - no "Criteria joined by" radios — the mode is derived, never persisted; each level carries ONE operator
 *    (`AndOrGroupNodeChange`, `ParameterGrouping.vb:544-563`), shown as an AND / OR pill between its rows;
 *  - drag and drop moves a row before another row or into a group (legacy drag onto a group node, `:648-667`); a
 *    group never moves into itself or a descendant, an indicator never into a group;
 *  - Add group is unavailable while an indicator exists, Add indicator while a group exists
 *    (`btnAddInd.Enabled = Not HasCustomANDOR`, `ReporTrack.vb:5283`; `:8227-8233`).
 *
 * Presentational — the host applies every change through `services/criteria-tree.ts`.
 */
@Component({
  selector: 'cm-app-rde-record-selection-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgTemplateOutlet, TooltipModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './record-selection-panel.component.html',
  styleUrl: './record-selection-panel.component.scss',
})
export class RecordSelectionPanelComponent {
  readonly parameters = input<ReporTrackReportParameter[]>([]);
  readonly readOnly = input<boolean>(false);

  readonly addCondition = output<ConditionRequest>();
  readonly addIndicator = output<void>();
  readonly addGroup = output<number>();
  readonly levelJoinChanged = output<{ containerOid: number; join: 'AND' | 'OR' }>();
  readonly edit = output<ReporTrackReportParameter>();
  readonly remove = output<ReporTrackReportParameter>();
  readonly moved = output<CriterionMove>();
  readonly renamed = output<{ group: ReporTrackReportParameter; name: string }>();
  readonly ungrouped = output<ReporTrackReportParameter>();
  readonly closed = output<void>();

  readonly testIds = RecordSelectionPanelTestIds;

  readonly tree = computed<CriterionNode[]>(() => buildCriteriaTree(this.parameters() ?? []));
  readonly hasIndicator = computed(() => (this.parameters() ?? []).some(isIndicator));
  readonly hasGroup = computed(() => (this.parameters() ?? []).some(isGroup));

  readonly addMenuOpen = signal(false);
  readonly addMenuItems = computed<ISymplMenuItem[]>(() => [
    { key: 'field', text: 'Add field', icon: 'si-table' },
    { key: 'formula', text: 'Add formula', icon: 'si-function-square' },
    { key: 'indicator', text: 'Add indicator', icon: 'si-activity', disabled: this.hasGroup() },
  ]);

  /** The group being renamed, and the draft name. */
  readonly renaming = signal<ReporTrackReportParameter | null>(null);
  readonly renameDraft = signal('');
  readonly renameError = signal('');

  /** An Apply attempt was rejected and is still showing its error — the outer editor's Save must not look past it. */
  readonly hasPendingEdit = computed(() => !!this.renaming() && !!this.renameError());

  /** Drag state (native HTML5 drag, as `formula-builder-modal`). */
  readonly dragging = signal<ReporTrackReportParameter | null>(null);
  readonly dropTarget = signal<DropTarget | null>(null);

  isGroupNode(parameter: ReporTrackReportParameter): boolean {
    return isGroup(parameter);
  }

  chips(parameter: ReporTrackReportParameter): CriterionChips {
    return criterionChips(parameter);
  }

  joinOf(containerOid: number): 'AND' | 'OR' {
    return levelJoin(this.parameters() ?? [], containerOid);
  }

  onAddMenuSelected(event: Event): void {
    const key = (event as CustomEvent<string>).detail;
    this.addMenuOpen.set(false);
    if (key === 'indicator') {
      if (!this.hasGroup()) {
        this.addIndicator.emit();
      }
    } else if (key === 'field' || key === 'formula') {
      this.addCondition.emit({ kind: key, containerOid: 0 });
    }
  }

  onAddGroup(): void {
    if (!this.hasIndicator()) {
      this.addGroup.emit(0);
    }
  }

  setJoin(containerOid: number, join: 'AND' | 'OR'): void {
    if (!this.readOnly() && join !== this.joinOf(containerOid)) {
      this.levelJoinChanged.emit({ containerOid, join });
    }
  }

  // ---- drag and drop

  onDragStart(parameter: ReporTrackReportParameter, event: DragEvent): void {
    if (this.readOnly()) {
      event.preventDefault();
      return;
    }
    event.stopPropagation();
    this.dragging.set(parameter);
    event.dataTransfer?.setData('text/plain', String(parameter.OID ?? ''));
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
    }
  }

  /** Over a row: land before it, in its container. */
  onDragOverRow(target: ReporTrackReportParameter, containerOid: number, event: DragEvent): void {
    this.offer({ containerOid, before: target }, event);
  }

  /** Over a group's body or the list's end: land last in that container. */
  onDragOverContainer(containerOid: number, event: DragEvent): void {
    this.offer({ containerOid, before: null }, event);
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    const parameter = this.dragging();
    const target = this.dropTarget();
    this.onDragEnd();
    if (parameter && target && this.canDrop(parameter, target)) {
      this.moved.emit({ parameter, containerOid: target.containerOid, before: target.before });
    }
  }

  onDragEnd(): void {
    this.dragging.set(null);
    this.dropTarget.set(null);
  }

  isDropBefore(parameter: ReporTrackReportParameter): boolean {
    return this.dropTarget()?.before === parameter;
  }

  isDropInto(containerOid: number): boolean {
    const target = this.dropTarget();
    return !!target && target.before === null && target.containerOid === containerOid;
  }

  private offer(target: DropTarget, event: DragEvent): void {
    const parameter = this.dragging();
    if (!parameter) {
      return;
    }
    event.stopPropagation();
    if (!this.canDrop(parameter, target)) {
      return;
    }
    event.preventDefault();
    const current = this.dropTarget();
    if (current?.containerOid !== target.containerOid || current?.before !== target.before) {
      this.dropTarget.set(target);
    }
  }

  private canDrop(parameter: ReporTrackReportParameter, target: DropTarget): boolean {
    if (target.before === parameter) {
      return false;
    }
    if (target.containerOid && isIndicator(parameter)) {
      return false;
    }
    return !(
      isGroup(parameter) &&
      parameter.OID &&
      target.containerOid &&
      groupAndDescendants(this.parameters() ?? [], parameter.OID).has(target.containerOid)
    );
  }

  // ---- group rename

  startRename(group: ReporTrackReportParameter): void {
    if (this.readOnly()) {
      return;
    }
    this.renaming.set(group);
    this.renameDraft.set(group.DisplayName ?? '');
    this.renameError.set('');
  }

  onRenameDraft(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    const value = typeof detail === 'string' ? detail : '';
    this.renameDraft.set(value);
    const error = groupNameError(value);
    this.renameError.set(error);
  }

  commitRename(): void {
    const group = this.renaming();
    const error = groupNameError(this.renameDraft());
    this.renameError.set(error);
    if (!group || error) {
      return;
    }
    this.renamed.emit({ group, name: this.renameDraft().trim() });
    this.renaming.set(null);
  }

  cancelRename(): void {
    this.renaming.set(null);
    this.renameError.set('');
  }
}
