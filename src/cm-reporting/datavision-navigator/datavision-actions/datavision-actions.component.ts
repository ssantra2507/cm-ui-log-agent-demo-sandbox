import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, CUSTOM_ELEMENTS_SCHEMA, inject, OnChanges, SimpleChanges, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';
import { DatavisionActionVisibilityService, ActionButton } from 'src/cm-services/reporting/datavision-action-visibility.service';
import { DatavisionActionsTestIds } from './datavision-actions.testids';

@Component({
  selector: 'cm-app-datavision-actions',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './datavision-actions.component.html',
  styleUrl: './datavision-actions.component.scss'
})
export class DatavisionActionsComponent implements OnChanges {
  readonly testIds: Readonly<Record<string, string>> = DatavisionActionsTestIds;


  @Input() selectedNode: DatavisionNode | null = null;
  @Input() showNoData = false;
  @Input() hasError = false;
  @Output() actionClick = new EventEmitter<string>();

  private visibilityService = inject(DatavisionActionVisibilityService);
  private visibleActionsSignal = signal<ActionButton[]>([]);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.selectedNode) {
      const actions = this.visibilityService.getVisibleActions(this.selectedNode);
      this.visibleActionsSignal.set(actions);
    }
  }

  visibleActions(): ActionButton[] {
    return this.visibleActionsSignal();
  }

  isNodeSelected(): boolean {
    return this.selectedNode !== null;
  }

  hasVisibleActions(): boolean {
    return this.visibleActionsSignal().length > 0;
  }

  getNodeLevelDisplay(): string {
    if (!this.selectedNode) return '';
    return this.selectedNode.Description || 'Unknown';
  }

  onActionClick(action: ActionButton): void {
    if (!this.isNodeSelected()) return;
    this.actionClick.emit(action.id);
  }
}
