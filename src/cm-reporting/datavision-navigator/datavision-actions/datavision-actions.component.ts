import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';

@Component({
  selector: 'cm-app-datavision-actions',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './datavision-actions.component.html',
  styleUrl: './datavision-actions.component.scss'
})
export class DatavisionActionsComponent {
  @Input() selectedNode: DatavisionNode | null = null;
  @Output() actionClick = new EventEmitter<string>();

  isNodeSelected(): boolean {
    return this.selectedNode !== null;
  }

  onActionClick(action: string): void {
    if (!this.isNodeSelected()) return;
    this.actionClick.emit(action);
  }
}
