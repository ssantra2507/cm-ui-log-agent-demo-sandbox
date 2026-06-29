import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, CUSTOM_ELEMENTS_SCHEMA, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';

@Component({
  selector: 'cm-app-datavision-tree',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  templateUrl: './datavision-tree.component.html',
  styleUrl: './datavision-tree.component.scss'
})
export class DatavisionTreeComponent {
  @Input() nodes: DatavisionNode[] = [];
  @Input() expandedKeys: Set<string> = new Set();
  @Input() nodeChildrenMap: Map<string, DatavisionNode[]> = new Map();
  @Input() selectedNode: DatavisionNode | null = null;
  @Input() level: number = 0;

  @Output() nodeExpanded = new EventEmitter<DatavisionNode>();
  @Output() nodeSelected = new EventEmitter<DatavisionNode>();

  searchText = signal('');

  filteredNodes = signal<DatavisionNode[]>([]);

  isExpanded(node: DatavisionNode): boolean {
    return this.expandedKeys.has(node.NodeKey);
  }

  isSelected(node: DatavisionNode): boolean {
    return this.selectedNode?.NodeKey === node.NodeKey;
  }

  onExpandClick(event: Event, node: DatavisionNode): void {
    event.stopPropagation();
    this.nodeExpanded.emit(node);
  }

  onNodeClick(node: DatavisionNode): void {
    this.nodeSelected.emit(node);
  }

  getChildNodes(node: DatavisionNode): DatavisionNode[] {
    return this.nodeChildrenMap.get(node.NodeKey) || [];
  }

  hasVisibleChildren(node: DatavisionNode): boolean {
    return node.HasChildren && this.isExpanded(node) && this.getChildNodes(node).length > 0;
  }

  onSearchChange(value: string): void {
    this.searchText.set(value);
    this.filterNodes();
  }

  private filterNodes(): void {
    const searchTerm = this.searchText().toLowerCase().trim();
    if (!searchTerm) {
      this.filteredNodes.set(this.nodes);
      return;
    }
    const filtered = this.nodes.filter(node =>
      this.matchesSearch(node, searchTerm)
    );
    this.filteredNodes.set(filtered);
  }

  private matchesSearch(node: DatavisionNode, searchTerm: string): boolean {
    return node.Description.toLowerCase().includes(searchTerm) ||
           (node.Indicator?.Code?.toLowerCase().includes(searchTerm) ?? false) ||
           (node.DocumentCode?.toLowerCase().includes(searchTerm) ?? false);
  }

  getDisplayNodes(): DatavisionNode[] {
    return this.searchText().trim() ? this.filteredNodes() : this.nodes;
  }

  clearSearch(): void {
    this.searchText.set('');
    this.filteredNodes.set(this.nodes);
  }
}
