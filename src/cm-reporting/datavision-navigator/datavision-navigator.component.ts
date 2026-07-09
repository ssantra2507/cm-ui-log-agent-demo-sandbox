import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { signal, computed } from '@angular/core';
import { SubSink } from 'subsink';
import { NgxSpinnerModule } from 'ngx-spinner';

import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { DatavisionNavigatorService } from 'src/cm-services/reporting/datavision-navigator.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { DatavisionNode, DatavisionNavigatorState } from 'src/cm-model/datavision-navigator';
import { DatavisionSection } from 'src/cm-model/datavision-mock-data';
import { DatavisionTreeComponent } from './datavision-tree/datavision-tree.component';
import { DatavisionActionsComponent } from './datavision-actions/datavision-actions.component';


@Component({
  selector: 'cm-app-datavision-navigator',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, NgxSpinnerModule, DatavisionTreeComponent, DatavisionActionsComponent],
  templateUrl: './datavision-navigator.component.html',
  styleUrl: './datavision-navigator.component.scss'
})
export class DatavisionNavigatorComponent extends OpenComponent<DatavisionNavigatorState> implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private navRouter = inject(Router);
  private datavisionService = inject(DatavisionNavigatorService);
  private toastService = inject(ToastNotificationService);
  protected subSink = new SubSink();

  functionCode: string = 'RSPRE';
  isLoading = signal(false);
  sections = signal<DatavisionSection[]>([]);
  selectedNode = signal<DatavisionNode | null>(null);
  expandedNodeKeys = signal<Set<string>>(new Set());
  nodeChildrenMap = signal<Map<string, DatavisionNode[]>>(new Map());
  nodeLoadingKeys = signal<Set<string>>(new Set());
  nodeLoadErrors = signal<Map<string, string>>(new Map());
  searchTerm = signal<string>('');
  hasLoadingError = signal(false);

  hasError = computed(() => !this.isLoading() && this.sections().length === 0 && this.hasLoadingError());
  showNoData = computed(() => !this.isLoading() && this.sections().length === 0 && !this.hasLoadingError());

  onSearchChange(value: string): void {
    this.searchTerm.set(value);
  }

  onFindNext(): void {
    const searchValue = this.searchTerm().trim();
    if (!searchValue) {
      this.toastService.genericToast('Info', 'Please enter a search term', 'warning');
      return;
    }
    this.toastService.genericToast('Info', `Finding next occurrence of "${searchValue}"`, 'success');
  }

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService = null,
    sessionStorage: SessionStorageService = new SessionStorageService(),
    protected helpService: HelpService,
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as string || 'RSPRE';

    const pillParams = {
      Name: 'DataVision',
      Description: 'Navigator',
      Route: `/reporting/datavision-navigator/${this.functionCode}`,
      componentKey: `DVN|${this.functionCode}|0|0`
    };

    const foundPill = this.getOrInitializePill(pillParams);

    if (foundPill) {
      const storedState = this.getStoredData();
      if (storedState) {
        this.restoreState(storedState);
        return;
      }
    }

    this.loadTopLevelNodes();
  }

  loadTopLevelNodes(): void {
    this.isLoading.set(true);
    this.hasLoadingError.set(false);
    this.subSink.sink = this.datavisionService.getSections().subscribe({
      next: (sections) => {
        this.isLoading.set(false);
        if (sections && sections.length > 0) {
          this.sections.set(sections);
          this.toastService.genericToast(
            'Success',
            `Loaded ${sections.length} navigation section(s)`,
            'success'
          );
        } else {
          this.hasLoadingError.set(true);
          this.toastService.genericToast(
            'No Data',
            'No navigation data available. Please contact support if this persists.',
            'warning'
          );
        }
      },
      error: (error) => {
        this.isLoading.set(false);
        this.hasLoadingError.set(true);
        this.toastService.genericToast(
          'Error',
          'Failed to load navigation data: ' + (error?.message || 'Unknown error'),
          'error'
        );
      }
    });
  }

  onNodeExpand(node: DatavisionNode): void {
    if (!node.HasChildren) return;

    const expanded = new Set(this.expandedNodeKeys());
    if (expanded.has(node.NodeKey)) {
      expanded.delete(node.NodeKey);
    } else {
      expanded.add(node.NodeKey);
      this.loadChildNodes(node);
    }
    this.expandedNodeKeys.set(expanded);
  }

  private loadChildNodes(node: DatavisionNode): void {
    const childrenMap = new Map(this.nodeChildrenMap());

    if (childrenMap.has(node.NodeKey)) {
      return;
    }

    this.setNodeLoading(node.NodeKey, true);
    this.setNodeError(node.NodeKey, undefined);

    this.subSink.sink = this.datavisionService.getChildNodes(node.NodeKey).subscribe({
      next: (children) => {
        this.setNodeLoading(node.NodeKey, false);
        if (children && children.length > 0) {
          this.setNodeError(node.NodeKey, undefined);
          childrenMap.set(node.NodeKey, children);
          this.nodeChildrenMap.set(childrenMap);
        } else {
          this.setNodeError(node.NodeKey, 'Unable to load children');
        }
      },
      error: () => {
        this.setNodeLoading(node.NodeKey, false);
        this.setNodeError(node.NodeKey, 'Unable to load children');
      }
    });
  }

  private setNodeLoading(nodeKey: string, isLoading: boolean): void {
    const loadingKeys = new Set(this.nodeLoadingKeys());
    if (isLoading) {
      loadingKeys.add(nodeKey);
    } else {
      loadingKeys.delete(nodeKey);
    }
    this.nodeLoadingKeys.set(loadingKeys);
  }

  private setNodeError(nodeKey: string, error: string | undefined): void {
    const errors = new Map(this.nodeLoadErrors());
    if (error) {
      errors.set(nodeKey, error);
    } else {
      errors.delete(nodeKey);
    }
    this.nodeLoadErrors.set(errors);
  }

  onNodeSelect(node: DatavisionNode): void {
    this.selectedNode.set(node);
  }

  onActionClick(action: string): void {
    const node = this.selectedNode();
    if (!node) return;

    switch (action) {
      case 'indicator-graph':
        this.navRouter.navigate(['/reporting/indicators', this.functionCode], {
          state: { selectedNode: node }
        });
        break;
      case 'indicator-profile':
        this.navRouter.navigate(['/reporting/indicators', this.functionCode], {
          state: { selectedNode: node }
        });
        break;
      case 'detail-profile':
        this.toastService.genericToast('Notice', 'Detail Profile navigation not yet implemented', 'warning');
        break;
      case 'report-toolpack':
        this.toastService.genericToast('Notice', 'Report Toolpack navigation not yet implemented', 'warning');
        break;
      case 'data-transfer':
        this.toastService.genericToast('Notice', 'Data Transfer navigation not yet implemented', 'warning');
        break;
      case 'comparative-reports':
        this.toastService.genericToast('Notice', 'Comparative Reports navigation not yet implemented', 'warning');
        break;
      case 'radar-graph':
        this.toastService.genericToast('Notice', 'Radar Graph navigation not yet implemented', 'warning');
        break;
      case 'zynx-database':
        this.toastService.genericToast('Notice', 'Zynx Database navigation not yet implemented', 'warning');
        break;
      case 'measure-definition':
        if (node.DocumentName) {
          this.toastService.genericToast('Notice', `Opening document: ${node.DocumentName}`, 'warning');
        }
        break;
    }
  }

  openDataVisionPage(): void {
    const dataVisionPillIndex = this.openItemsService.registerItem(
      'Data Vision',
      'Dashboard View',
      '/reporting/datavision-dashboard',
      'DVDashboard|0|0|0'
    );
    this.openItemsService.selectItem(dataVisionPillIndex);
    this.navRouter.navigate(['/reporting/datavision-dashboard']);
  }

  protected getDataToStore(): DatavisionNavigatorState {
    return {
      selectedNodeKey: this.selectedNode()?.NodeKey,
      expandedNodeKeys: Array.from(this.expandedNodeKeys()),
      sections: this.sections(),
      nodeChildrenMap: Array.from(this.nodeChildrenMap().entries()).map(([key, children]) => ({ key, children }))
    };
  }

  private restoreState(state: DatavisionNavigatorState): void {
    if (state.sections) {
      this.sections.set(state.sections);
    }

    const childrenMap = new Map<string, DatavisionNode[]>();
    if (state.nodeChildrenMap) {
      state.nodeChildrenMap.forEach((entry) => {
        childrenMap.set(entry.key, entry.children);
      });
    }
    this.nodeChildrenMap.set(childrenMap);

    if (state.expandedNodeKeys) {
      this.expandedNodeKeys.set(new Set(state.expandedNodeKeys));

      const allNodes: DatavisionNode[] = this.sections().flatMap(s => s.Nodes);
      state.expandedNodeKeys.forEach(nodeKey => {
        const node = this.findNodeByKey(nodeKey, allNodes);
        if (node && node.HasChildren && !childrenMap.has(nodeKey)) {
          this.loadChildNodes(node);
        }
      });
    }

    if (state.selectedNodeKey) {
      const allNodes: DatavisionNode[] = this.sections().flatMap(s => s.Nodes);
      const selected = this.findNodeByKey(state.selectedNodeKey, allNodes);
      if (selected) {
        this.selectedNode.set(selected);
      }
    }
  }

  private findNodeByKey(key: string, nodes: DatavisionNode[]): DatavisionNode | null {
    for (const node of nodes) {
      if (node.NodeKey === key) return node;
      const children = this.nodeChildrenMap().get(node.NodeKey) || [];
      const found = this.findNodeByKey(key, children);
      if (found) return found;
    }
    return null;
  }

  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }
    /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('Lookup_FocusLookup');
  }
}
