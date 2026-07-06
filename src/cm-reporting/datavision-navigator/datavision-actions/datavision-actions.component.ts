import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, CUSTOM_ELEMENTS_SCHEMA, inject, OnChanges, SimpleChanges, signal, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';
import { DatavisionActionVisibilityService, ActionButton } from 'src/cm-services/reporting/datavision-action-visibility.service';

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
  @Input() selectedNode: DatavisionNode | null = null;
  @Output() actionClick = new EventEmitter<string>();

  private visibilityService = inject(DatavisionActionVisibilityService);
  private cdr = inject(ChangeDetectorRef);

  // Signal-based visible actions
  visibleActionsSignal = signal<ActionButton[]>([]);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.selectedNode) {
      this.updateVisibleActions();
    }
  }

  private updateVisibleActions(): void {
    const actions = this.visibilityService.getVisibleActions(this.selectedNode);
    this.visibleActionsSignal.set(actions);
    this.cdr.markForCheck();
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
