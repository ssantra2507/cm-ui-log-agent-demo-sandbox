import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, input, output, signal } from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components/dist/types/model/SymplDropdownOption.model';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import {
  buildCriteriaTree,
  CriteriaMode,
  CriterionNode,
  criterionSummary,
  groupAndDescendants,
  groupNameError,
  isGroup,
  isIndicator,
  levelJoin,
} from '../../services/criteria-tree';

/** `data-testid` constants. */
export const RecordSelectionPanelTestIds = {
  panel: 'rde-record-selection-panel',
  close: 'rde-record-selection-close',
  mode: 'rde-record-selection-mode',
  addCriterion: 'rde-record-selection-add-criterion',
  addIndicator: 'rde-record-selection-add-indicator',
  addGroup: 'rde-record-selection-add-group',
  levelJoin: 'rde-record-selection-level-join',
  node: 'rde-record-selection-node',
  edit: 'rde-record-selection-edit',
  remove: 'rde-record-selection-remove',
  displayable: 'rde-record-selection-displayable',
  moveTo: 'rde-record-selection-move-to',
  rename: 'rde-record-selection-rename',
  ungroup: 'rde-record-selection-ungroup',
  empty: 'rde-record-selection-empty',
} as const;

/** A move request: put `parameter` into the container `containerOid` (`0` = the top level). */
export interface CriterionMove {
  parameter: ReporTrackReportParameter;
  containerOid: number;
}

/**
 * Record selection right-rail panel (§6 Phase 5; user decision C-3 / D-28: legacy NESTED groups).
 *
 * Legacy splits this across the "Record Selection" tab (`SQLReporting/ReporTrack.vb:1529-1813`: the criteria grid,
 * "Add Data/Formula Criterion", "Add Indicator Criterion", Edit, Remove, the Displayable column, "Criteria Joined By"
 * AND / OR / Custom) and the "Custom AND/OR Logic" dialog (`ParameterGrouping.vb`: groups, one operator per level,
 * drag into a group, rename, remove). Here both live in one tree:
 *  - AND / OR / Custom is a `sympl-radio-group` (D-34); groups exist only in Custom;
 *  - each level carries ONE operator (`AndOrGroupNodeChange`, `ParameterGrouping.vb:544-563`);
 *  - "Move to" replaces legacy's drag into a group (groups nest without a depth limit; a group never moves into
 *    itself or a descendant);
 *  - Add Indicator is unavailable in Custom (`btnAddInd.Enabled = Not HasCustomANDOR`, `ReporTrack.vb:5283`).
 * No NOT toggle and no move up/down: legacy has neither.
 *
 * Presentational — the host applies every change through `services/criteria-tree.ts`.
 */
@Component({
  selector: 'cm-app-rde-record-selection-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgTemplateOutlet],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './record-selection-panel.component.html',
  styleUrl: './record-selection-panel.component.scss',
})
export class RecordSelectionPanelComponent {
  readonly parameters = input<ReporTrackReportParameter[]>([]);
  readonly mode = input<CriteriaMode>('AND');
  readonly readOnly = input<boolean>(false);

  readonly modeChanged = output<CriteriaMode>();
  readonly addCriterion = output<number>();
  readonly addIndicator = output<void>();
  readonly addGroup = output<number>();
  readonly levelJoinChanged = output<{ containerOid: number; join: 'AND' | 'OR' }>();
  readonly edit = output<ReporTrackReportParameter>();
  readonly remove = output<ReporTrackReportParameter>();
  readonly displayableToggled = output<ReporTrackReportParameter>();
  readonly moved = output<CriterionMove>();
  readonly renamed = output<{ group: ReporTrackReportParameter; name: string }>();
  readonly ungrouped = output<ReporTrackReportParameter>();
  readonly closed = output<void>();

  readonly testIds = RecordSelectionPanelTestIds;

  readonly modeOptions = [
    { key: 'AND', text: 'AND' },
    { key: 'OR', text: 'OR' },
    { key: 'Custom', text: 'Custom' },
  ];
  readonly joinOptions = [
    { key: 'AND', text: 'AND' },
    { key: 'OR', text: 'OR' },
  ];

  readonly tree = computed<CriterionNode[]>(() => buildCriteriaTree(this.parameters() ?? []));
  readonly isCustom = computed(() => this.mode() === 'Custom');
  readonly hasIndicator = computed(() => (this.parameters() ?? []).some(isIndicator));
  readonly groups = computed(() => (this.parameters() ?? []).filter(isGroup));

  /** The group being renamed, and the draft name. */
  readonly renaming = signal<ReporTrackReportParameter | null>(null);
  readonly renameDraft = signal('');
  readonly renameError = signal('');

  isGroupNode(parameter: ReporTrackReportParameter): boolean {
    return isGroup(parameter);
  }

  summary(parameter: ReporTrackReportParameter): string {
    return criterionSummary(parameter);
  }

  joinOf(containerOid: number): 'AND' | 'OR' {
    return levelJoin(this.parameters() ?? [], containerOid);
  }

  /** "Move to" choices: the top level and every group this parameter may enter (never itself or a descendant). */
  moveOptions(parameter: ReporTrackReportParameter): ISymplDropdownOption[] {
    const blocked = isGroup(parameter) && parameter.OID ? groupAndDescendants(this.parameters() ?? [], parameter.OID) : new Set<number>();
    return [
      { key: 0, text: 'Top level' },
      ...this.groups()
        .filter((g) => !blocked.has(g.OID))
        .map((g) => ({ key: g.OID, text: g.DisplayName ?? '' })),
    ];
  }

  onMode(event: Event): void {
    this.modeChanged.emit(String((event as CustomEvent<string>).detail) as CriteriaMode);
  }

  onLevelJoin(containerOid: number, event: Event): void {
    const join = (event as CustomEvent<string>).detail === 'OR' ? 'OR' : 'AND';
    this.levelJoinChanged.emit({ containerOid, join });
  }

  onMove(parameter: ReporTrackReportParameter, event: Event): void {
    const containerOid = Number((event as CustomEvent<string | number>).detail ?? 0);
    if (containerOid !== (parameter.ContainerParameterOID ?? 0)) {
      this.moved.emit({ parameter, containerOid });
    }
  }

  startRename(group: ReporTrackReportParameter): void {
    this.renaming.set(group);
    this.renameDraft.set(group.DisplayName ?? '');
    this.renameError.set('');
  }

  onRenameDraft(event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    this.renameDraft.set(typeof detail === 'string' ? detail : '');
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
