import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DatavisionNode } from 'src/cm-model/datavision-navigator';
import { DatavisionTreeTestIds } from './datavision-tree.testids';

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
  readonly testIds: Readonly<Record<string, string>> = DatavisionTreeTestIds;


  @Input() nodes: DatavisionNode[] = [];
  @Input() searchTerm: string = '';
  @Input() expandedKeys: Set<string> = new Set();
  @Input() nodeChildrenMap: Map<string, DatavisionNode[]> = new Map();
  @Input() nodeLoadingKeys: Set<string> = new Set();
  @Input() nodeLoadErrors: Map<string, string> = new Map();
  @Input() selectedNode: DatavisionNode | null = null;
  @Input() clearHighlightsTrigger: number = 0;
  @Input() level: number = 0;

  @Output() nodeExpanded = new EventEmitter<DatavisionNode>();
  @Output() nodeSelected = new EventEmitter<DatavisionNode>();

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

  isNodeLoading(node: DatavisionNode): boolean {
    return this.nodeLoadingKeys.has(node.NodeKey);
  }

  getNodeError(node: DatavisionNode): string | undefined {
    return this.nodeLoadErrors.get(node.NodeKey);
  }

  hasVisibleChildren(node: DatavisionNode): boolean {
    return node.HasChildren && this.isExpanded(node) && this.getChildNodes(node).length > 0;
  }

  getDisplayNodes(): DatavisionNode[] {
    const searchValue = this.searchTerm?.toLowerCase().trim();
    if (!searchValue) {
      return this.nodes;
    }
    return this.nodes.filter(node => this.matchesSearch(node, searchValue));
  }

  shouldHighlightNode(node: DatavisionNode): boolean {
    // Use clearHighlightsTrigger to force re-evaluation when OnPush detects input change
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions
    void this.clearHighlightsTrigger;

    // Highlight only the node(s) the search/Find Next actually resolved to (isHighlighted is
    // set explicitly by the navigator on the matched node, and cleared on clear/new search).
    // Do NOT fall back to plain text matching here - that would highlight every node whose
    // description merely contains the search text instead of just the actual match(es).
    return !!node.isHighlighted;
  }

  private matchesSearch(node: DatavisionNode, searchTerm: string): boolean {
    return node.Description.toLowerCase().includes(searchTerm) ||
           (node.Indicator?.Code?.toLowerCase().includes(searchTerm) ?? false) ||
           (node.DocumentCode?.toLowerCase().includes(searchTerm) ?? false);
  }
}
