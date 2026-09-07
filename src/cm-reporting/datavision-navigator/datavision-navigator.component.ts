import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, AfterViewInit, ChangeDetectionStrategy, inject, ViewChild, ElementRef, ChangeDetectorRef, HostListener } from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { signal, computed } from '@angular/core';
import { SubSink } from 'subsink';
import { switchMap, of, Observable, EMPTY, forkJoin, map, catchError } from 'rxjs';
import { AccessLog, AccessLogAction, MidasFunctions } from 'projects/cm-midas-api';
import { AuthenticationService, CoreService, HomeService, PatientService } from 'src/cm-services/public-api';

import { LoaderComponent } from 'src/cm-app/app/ui/spinner/loader.component';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { OpenitemsService, closePillEventData } from 'src/cm-services/app/openitems.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AccessLogService } from 'src/cm-services/core/accesslog.service';
import { BsModalService } from 'ngx-bootstrap/modal';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { DatavisionNavigatorService } from 'src/cm-services/reporting/datavision-navigator.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { DatavisionNode, DatavisionNavigatorState } from 'src/cm-model/datavision-navigator';
import { DatavisionSection } from 'src/cm-model/datavision-mock-data';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { DatavisionTreeComponent } from './datavision-tree/datavision-tree.component';
import { DatavisionActionsComponent } from './datavision-actions/datavision-actions.component';


@Component({
  selector: 'cm-app-datavision-navigator',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, DatavisionTreeComponent, DatavisionActionsComponent, LoaderComponent],
  templateUrl: './datavision-navigator.component.html',
  styleUrl: './datavision-navigator.component.scss'
})
export class DatavisionNavigatorComponent extends OpenComponent<DatavisionNavigatorState> implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('scrollContainer', { read: ElementRef }) scrollContainer!: ElementRef<HTMLElement>;

  private route = inject(ActivatedRoute);
  private navRouter = inject(Router);
  private datavisionService = inject(DatavisionNavigatorService);
  private toastService = inject(ToastNotificationService);
  private cdr = inject(ChangeDetectorRef);
  private authenticationService = inject(AuthenticationService);
  private coreService = inject(CoreService);
  private homeService = inject(HomeService);
  private accessLogService = inject(AccessLogService);
  private patientService = inject(PatientService);

  protected subSink = new SubSink();

  /** accessLog used for audit logs */
  accessLog: AccessLog = GetDefaultAccessLog();
  /** accessLogID returned by auditlog */
  accessLogID: number;
  /** closeEvent used for access logs to know, if we are closing browser or logging out */
  closeEvent: string;

  /** Host Listener method - records an access-log Cancel entry when the browser tab is closed. */
  @HostListener('window:pagehide') pagehideHandler() {
    this.closeEvent = 'Destroy';
    this.accessLogAdd(AccessLogAction.Cancel, this.accessLog);
  }

  functionCode: string = 'RSPRE';
  isLoading = signal(false);
  isSearching = signal(false);
  progress = signal(0);
  sections = signal<DatavisionSection[]>([]);
  selectedNode = signal<DatavisionNode | null>(null);
  expandedNodeKeys = signal<Set<string>>(new Set());
  nodeChildrenMap = signal<Map<string, DatavisionNode[]>>(new Map());
  nodeLoadingKeys = signal<Set<string>>(new Set());
  nodeLoadErrors = signal<Map<string, string>>(new Map());
  searchTerm = signal<string>('');
  lastSearchedTerm = signal<string>('');
  searchResults: Array<{ sKey: string; displayText: string }> = [];
  private lastFoundNode: DatavisionNode | null = null;
  hasLoadingError = signal(false);
  // Signal to trigger re-render of highlights in tree component
  clearHighlightsTrigger = signal(0);

  hasError = computed(() => !this.isLoading() && this.sections().length === 0 && this.hasLoadingError());
  showNoData = computed(() => !this.isLoading() && this.sections().length === 0 && !this.hasLoadingError());

  /**
   * Find is enabled whenever there is text in the box that has not already been searched.
   */
  isFindDisabled = computed(() => {
    const term = this.searchTerm().trim();
    return !term || term === this.lastSearchedTerm();
  });

  private pendingScrollPosition: number | null = null;

  onSearchChange(event: string | CustomEvent | Event): void {
    let value = '';
    if (typeof event === 'string') {
      value = event;
    } else if ((event as CustomEvent).detail !== undefined) {
      value = (event as CustomEvent).detail;
    } else if ((event as Event).target) {
      value = ((event as Event).target as HTMLInputElement).value;
    }
    this.searchTerm.set(value);

    // Clear highlights and search state when search text is cleared
    if (!value.trim()) {
      this.clearAllHighlights();
      this.selectedNode.set(null);
      this.lastSearchedTerm.set('');
      this.searchResults = [];
      this.endSearch();
      // Increment trigger signal to force tree component re-render with OnPush detection
      this.clearHighlightsTrigger.update(v => v + 1);
    }
  }

  onSearchKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      this.executeSearch();
    }
  }

  onSearchIconClick(): void {
    this.executeSearch();
  }

  private executeSearch(): void {
    const searchValue = this.searchTerm().trim();

    if (!searchValue) {
      this.toastService.genericToast('Info', 'Please enter a search term', 'warning');
      return;
    }

    this.clearAllHighlights();
    this.lastSearchedTerm.set(searchValue);
    this.resetSearchState();
    // Increment trigger so tree component re-evaluates highlights
    this.clearHighlightsTrigger.update(v => v + 1);

    // Use selected node's key as starting point, or 'N' (root) if no node selected
    const currentNode = this.selectedNode();
    const startingNodeKey = currentNode?.NodeKey || 'N';

    this.subSink.sink = this.datavisionService.findNodeByIndicatorCode(startingNodeKey, searchValue).subscribe({
      next: (result) => {
        const matches = this.parseSearchResult(result);

        if (matches.length > 0) {
          this.searchResults = matches.map((sKey, idx) => ({
            sKey,
            displayText: `Match ${idx + 1} of ${matches.length}: ${sKey}`
          }));
          this.loadAllMatches(matches);
        } else {
          this.endSearch();
          this.toastService.genericToast('Not Found', `No results for "${searchValue}"`, 'warning');
        }
      },
      error: (err) => {
        this.endSearch();
        // The term was never actually searched, so let Find run it again — otherwise a transient failure
        // left the button disabled on that text and the box had to be cleared to retry it.
        this.lastSearchedTerm.set('');
        this.toastService.genericToast('Error', `Search failed: ${err.message}`, 'error');
      }
    });
  }

  private parseSearchResult(result: unknown): string[] {
    const resultStr = typeof result === 'string' ? result : JSON.stringify(result);
    return resultStr?.trim().length > 0 ? resultStr.trim().split(' ').filter(s => s.length > 0) : [];
  }

  private resetSearchState(clearResults = true): void {
    this.isSearching.set(true);
    this.progress.set(0);
    if (clearResults) {
      this.searchResults = [];
    }
  }

  private endSearch(): void {
    this.isSearching.set(false);
    this.progress.set(0);
  }

  private clearAllHighlights(): void {
    // Clear highlights from all nodes in sections
    this.sections().forEach(section => {
      this.clearHighlightsRecursive(section.Nodes);
    });
    // Also clear highlights from all nodes in nodeChildrenMap
    this.nodeChildrenMap().forEach(children => {
      this.clearHighlightsRecursive(children);
    });
    this.cdr.markForCheck();
  }

  private clearHighlightsRecursive(nodes: DatavisionNode[]): void {
    nodes.forEach(node => {
      node.isHighlighted = false;
      const children = this.nodeChildrenMap().get(node.NodeKey);
      if (children) {
        this.clearHighlightsRecursive(children);
      }
    });
  }

  onFindNext(): void {
    const searchTerm = this.searchTerm().trim();
    if (!searchTerm) {
      this.toastService.genericToast('Info', 'Please enter a search term first', 'warning');
      return;
    }

    const currentNode = this.lastFoundNode || this.selectedNode();
    const currentKey = currentNode?.NodeKey || 'N';

    this.resetSearchState(false); // Don't clear searchResults to keep Find Next enabled
    this.subSink.sink = this.datavisionService.findNodeByIndicatorCode(currentKey, searchTerm).subscribe({
      next: (result) => {
        if (result?.trim().length > 0) {
          this.loadNodeByKey(result.trim());
        } else {
          this.endSearch();
          this.toastService.genericToast('Info', 'No more matches. Wrapping to first result.', 'warning');
          this.executeSearch();
        }
      },
      error: () => {
        this.endSearch();
        this.toastService.genericToast('Error', 'Failed to find next occurrence', 'error');
      }
    });
  }

  private loadAllMatches(sKeys: string[]): void {
    const totalMatches = sKeys.length;
    const totalApiCalls = this.calculateTotalApiCalls(sKeys);

    let completedApiCalls = 0;
    let processed = 0;
    let lastNode: DatavisionNode | null = null;

    const onComplete = () => {
      if (lastNode) this.lastFoundNode = lastNode;
      this.endSearch();
      // Increment trigger so tree component shows new highlights
      this.clearHighlightsTrigger.update(v => v + 1);
      setTimeout(() => this.scrollToHighlightedNode(), 300);
    };

    sKeys.forEach(sKey => {
      this.subSink.sink = this.parseAndLoadNode(sKey, (increment) => {
        completedApiCalls += increment;
        this.updateProgress(completedApiCalls, totalApiCalls);
      }).subscribe({
        next: (node) => {
          if (node) {
            node.isHighlighted = true;
            lastNode = node;
          }
          if (++processed === totalMatches) onComplete();
        },
        error: () => {
          if (++processed === totalMatches) onComplete();
        }
      });
    });
  }

  private calculateTotalApiCalls(sKeys: string[]): number {
    return sKeys.reduce((sum, sKey) => {
      const pathChunks = Math.ceil(sKey.length / 2);
      return sum + Math.max(0, pathChunks - 1);
    }, 0);
  }

  private updateProgress(completed: number, total: number): void {
    const progressPercent = Math.round((completed / total) * 100);
    this.progress.set(Math.min(progressPercent, 100));
    this.cdr.detectChanges();
  }

  private loadNodeByKey(sKey: string): void {
    const pathChunks = Math.ceil(sKey.length / 2);
    const totalApiCalls = Math.max(1, pathChunks - 1);
    let completedApiCalls = 0;

    this.subSink.sink = this.parseAndLoadNode(sKey, (increment) => {
      completedApiCalls += increment;
      this.updateProgress(completedApiCalls, totalApiCalls);
    }).subscribe({
      next: (node) => {
        this.endSearch();
        if (node) {
          node.isHighlighted = true;
          this.lastFoundNode = node;
          // Increment trigger so tree component shows new highlight
          this.clearHighlightsTrigger.update(v => v + 1);
          this.cdr.detectChanges();
          setTimeout(() => this.scrollToHighlightedNode(), 300);
        } else {
          this.toastService.genericToast('Not Found', 'Could not load the matching node', 'warning');
        }
      },
      error: () => {
        this.endSearch();
        this.toastService.genericToast('Error', 'Failed to load node details', 'error');
      }
    });
  }

  private scrollToHighlightedNode(): void {
    if (!this.scrollContainer?.nativeElement) return;

    const highlightedElements = this.scrollContainer.nativeElement.querySelectorAll('.tree-node.highlighted .node-content');
    if (highlightedElements.length === 0) return;

    const highlightedElement = highlightedElements[highlightedElements.length - 1];
    const container = this.scrollContainer.nativeElement;
    const elementRect = highlightedElement.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    const elementTop = elementRect.top - containerRect.top + container.scrollTop;
    container.scrollTop = elementTop - (container.clientHeight / 2) + (elementRect.height / 2);
  }

  private parseAndLoadNode(sKey: string, progressCallback?: (increment: number) => void): Observable<DatavisionNode | null> {
    if (!sKey || sKey.length < 2) return of(null);

    const pathChunks = sKey.match(/.{1,2}/g) || [];

    if (this.sections().length === 0) {
      return this.datavisionService.getSections().pipe(
        switchMap((sections) => {
          this.sections.set(sections);
          return this.loadNodeRecursively('N', pathChunks, 0, progressCallback);
        })
      );
    }

    return this.loadNodeRecursively('N', pathChunks, 0, progressCallback);
  }

  private loadNodeRecursively(currentPath: string, pathChunks: string[], chunkIndex: number, progressCallback?: (increment: number) => void): Observable<DatavisionNode | null> {
    if (chunkIndex >= pathChunks.length) return of(null);

    const currentChunk = pathChunks[chunkIndex];
    const nextPath = currentPath + currentChunk;
    const isRoot = currentPath === 'N';

    const nodes$ = isRoot
      ? of(this.sections().flatMap(section => (section.Nodes || []) as DatavisionNode[]))
      : this.datavisionService.getChildNodes(currentPath);

    return nodes$.pipe(
      switchMap((nodes) => {
        if (progressCallback && !isRoot) progressCallback(1);
        if (!nodes?.length) return of(null);

        const nodeIndex = parseInt(currentChunk, 10) - 1;
        const matchingNode = nodes[nodeIndex];

        if (!matchingNode || nodeIndex < 0 || nodeIndex >= nodes.length) return of(null);

        if (!isRoot) {
          const childrenMap = new Map(this.nodeChildrenMap());
          const existingNodes = childrenMap.get(currentPath);

          // Preserve highlight state from existing nodes
          if (existingNodes) {
            nodes.forEach((newNode) => {
              const existingNode = existingNodes.find(n => n.NodeKey === newNode.NodeKey);
              if (existingNode?.isHighlighted) {
                newNode.isHighlighted = existingNode.isHighlighted;
              }
            });
          }

          childrenMap.set(currentPath, nodes);
          this.nodeChildrenMap.set(childrenMap);
        }

        const isLastChunk = chunkIndex === pathChunks.length - 1;

        if (!isLastChunk) {
          const expanded = new Set(this.expandedNodeKeys());
          expanded.add(matchingNode.NodeKey);
          this.expandedNodeKeys.set(expanded);
          this.triggerTreeUpdate();
        }

        return isLastChunk
          ? of(matchingNode)
          : this.loadNodeRecursively(nextPath, pathChunks, chunkIndex + 1, progressCallback);
      })
    );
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

  /**
   * Navigate to Profile tab, fetching Rate-level indicators if needed.
   * For container nodes (Profile, ExtendedTopic) with no direct indicator,
   * load children and pass every Rate child's indicator so the profile lists them all.
   */
  private navigateToProfile(node: DatavisionNode): void {
    // If node has a direct indicator (Rate or Indicator level), navigate immediately
    if (node.Indicator?.OID) {
      this.navigateWithIndicators(node, [this.toIndicatorEntry(node)]);
      return;
    }

    // Container node with no direct indicator - load children to gather their Rate indicators
    const childrenMap = this.nodeChildrenMap();
    const cachedChildren = childrenMap.get(node.NodeKey);

    if (cachedChildren?.length) {
      // Children already loaded, use them
      this.navigateWithIndicators(node, this.collectRateIndicators(cachedChildren));
      return;
    }

    // Load children from API
    this.subSink.sink = this.datavisionService.getChildNodes(node.NodeKey).subscribe({
      next: (children) => {
        const indicators = this.collectRateIndicators(children || []);
        this.navigateWithIndicators(node, indicators);
      },
      error: (error) => {
        console.warn(`Failed to load profile children for node ${node.Description}:`, error);
        // No children available - navigate with container node only
        this.navigateWithIndicators(node, []);
      }
    });
  }

  /**
   * Navigate to the Detail Profile view. Unlike the plain Indicator Profile (rates only), the detail
   * view lists each rate followed by its numerator/denominator detail indicators. Mirrors the legacy
   * ToRIND(bDetail=True) branch: for each rate child emit the rate itself (when it has an Indicator),
   * then drill one level into that rate and emit each detail grandchild's Indicator, in tree order.
   */
  private navigateToDetailProfile(node: DatavisionNode): void {
    const childrenMap = this.nodeChildrenMap();
    const cachedChildren = childrenMap.get(node.NodeKey);

    const rateChildren$ = cachedChildren?.length
      ? of(cachedChildren)
      : this.datavisionService.getChildNodes(node.NodeKey).pipe(
          catchError((error) => {
            console.warn('Failed to load detail profile children:', error);
            return of([]);
          })
        );

    this.subSink.sink = rateChildren$
      .pipe(
        switchMap((rates) => {
          const rateNodes = (rates || []).filter((r) => r.HasChildren || r.Indicator?.OID);
          if (!rateNodes.length) {
            return of([] as Array<NonNullable<DatavisionNode['Indicator']>>);
          }
          // Drill one level into each rate to gather its detail (N/D) grandchildren in parallel.
          // Each rate's lookup is caught individually so one rate's failure can't poison the
          // forkJoin and blank out every other rate's already-successful details.
          return forkJoin(
            rateNodes.map((rate) =>
              (this.nodeChildrenMap().get(rate.NodeKey)?.length
                ? of(this.nodeChildrenMap().get(rate.NodeKey) as DatavisionNode[])
                : this.datavisionService.getChildNodes(rate.NodeKey)
              ).pipe(
                map((details) => ({ rate, details: details || [] })),
                catchError((error) => {
                  console.warn(`Failed to load details for rate ${rate.Description}:`, error);
                  return of({ rate, details: [] as DatavisionNode[] });
                })
              )
            )
          ).pipe(
            map((groups) =>
              groups.flatMap(({ rate, details }) => [
                // The rate itself leads its group (when it carries an Indicator)
                ...(rate.Indicator?.OID ? [this.toIndicatorEntry(rate)] : []),
                // Followed by each detail grandchild's Indicator (numerator/denominator rows)
                ...this.collectRateIndicators(details),
              ])
            )
          );
        })
      )
      .subscribe({
        next: (indicators) => this.navigateWithIndicators(node, indicators),
        error: (error) => {
          console.error('Unexpected error in navigateToDetailProfile:', error);
          this.navigateWithIndicators(node, []);
        },
      });
  }

  /** Collect every immediate child's Indicator (in tree order) - the profile's flat indicator list. */
  private collectRateIndicators(nodes: DatavisionNode[]): Array<NonNullable<DatavisionNode['Indicator']>> {
    return nodes.filter((n) => n.Indicator?.OID).map((n) => this.toIndicatorEntry(n));
  }

  /**
   * Build an indicator entry from a node. The display name comes from the node's Description (the
   * clean profile label, trailing "*" format marker stripped) - NOT Indicator.Name, which is
   * code-prefixed (e.g. "CDB1264 - ..."). Mirrors legacy ToRIND: dic.Name = navNode.Description.
   */
  private toIndicatorEntry(node: DatavisionNode): NonNullable<DatavisionNode['Indicator']> {
    let name = node.Description || node.Indicator?.Name || '';
    if (name.endsWith('*')) {
      name = name.slice(0, -1);
    }
    // Callers only invoke this once node.Indicator?.OID has been confirmed truthy.
    return { OID: node.Indicator?.OID ?? 0, Code: node.Indicator?.Code || '', Name: name };
  }

  private navigateWithIndicators(node: DatavisionNode, indicators: Array<NonNullable<DatavisionNode['Indicator']>>): void {
    const [firstIndicator] = indicators;
    this.preNavigate();
    this.navRouter.navigate(['/reporting/indicators', 'GIND'], {
      state: {
        selectedNode: node,
        activeTab: 'ProfileTab',
        profileName: this.deriveProfileName(node),
        // Full flat list of Rate indicators for this profile (empty for a hint-only container)
        indicators: indicators.map((ind) => ({ OID: ind.OID, Code: ind.Code, Name: ind.Name })),
        // Kept for backward-compatible consumers that still read the singular fields
        indicatorOID: firstIndicator?.OID,
        indicatorCode: firstIndicator?.Code,
        indicatorName: firstIndicator?.Name,
      }
    });
  }

  // Override to return the previous pill route when DataVision Navigator is closed.
  public getReturnRoute(): string {
    return super.getReturnRoute();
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
        this.subscribeToPillClose();
        return;
      }
    }

    this.subscribeToPillClose();
    this.loadTopLevelNodes();
    // Guarded by accessLogAdd itself (accessLogID set on first call) - fires once per pill lifetime.
    setTimeout(() => {
      this.accessLogAdd(AccessLogAction.Access, this.accessLog);
    }, 100);
  }

  private subscribeToPillClose(): void {
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event: closePillEventData) => {
      if (event?.id === this.footerItemIndex) {
        this.purgeSelf();
        this.navRouter.navigate([this.getReturnRoute()]);
      }
    });
  }

  loadTopLevelNodes(): void {
    this.isLoading.set(true);
    this.hasLoadingError.set(false);
    this.subSink.sink = this.datavisionService.getSections().subscribe({
      next: (sections) => {
        this.isLoading.set(false);
        if (sections && sections.length > 0) {
          this.sections.set(sections);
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
          this.toastService.genericToast(
            'No Data',
            'No data available for this record. Please try again later.',
            'warning'
          );
        }
      },
      error: () => {
        this.setNodeLoading(node.NodeKey, false);
        this.toastService.genericToast(
          'No Data',
          'No data available for this record. Please try again later.',
          'warning'
        );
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

    this.logActionClick(action, node);

    switch (action) {
      case 'indicator-graph':
        this.preNavigate();
        this.navRouter.navigate(['/reporting/indicators', 'GIND'], {
          state: { selectedNode: node, activeTab: 'GraphTab' }
        });
        break;
      case 'indicator-profile':
        this.navigateToProfile(node);
        break;
      case 'detail-profile':
        this.navigateToDetailProfile(node);
        break;
      case 'report-toolpack':
        this.preNavigate();
        this.navRouter.navigate(['/reporting/report-data-transfer', this.functionCode], {
          state: { selectedNode: node, isMacro: true }
        });
        break;
      case 'report-data-transfer':
        // Reuse the existing Indicator pill (keyed by GIND) instead of opening a new DVN-keyed pill
        this.preNavigate();
        this.navRouter.navigate(['/reporting/indicators', 'GIND'], {
          state: { selectedNode: node, activeTab: 'Report_Data_Transfer', isMacro: false }
        });
        break;
      case 'comparative-reports':
        this.openComparativeReport(node);
        break;
      case 'radar-graph':
        this.openRadarGraph(node);
        break;
      case 'zynx-database':
        this.openZynxDatabase(node);
        break;
      case 'measure-definition':
        if (node.DocumentName) {
          this.openMeasureDefinition(node.DocumentName, this.deriveIndCode(node));
        } else {
          this.toastService.genericToast('Notice', 'Measure Definition is not available for this item', 'warning');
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

  ngAfterViewInit(): void {
    if (this.pendingScrollPosition !== null && this.scrollContainer?.nativeElement) {
      const pos = this.pendingScrollPosition;
      this.pendingScrollPosition = null;
      setTimeout(() => {
        this.scrollContainer.nativeElement.scrollTop = pos;
      }, 50);
    }
  }

  protected getDataToStore(): DatavisionNavigatorState {
    return {
      selectedNodeKey: this.selectedNode()?.NodeKey,
      expandedNodeKeys: Array.from(this.expandedNodeKeys()),
      scrollPosition: this.scrollContainer?.nativeElement?.scrollTop ?? 0,
      sections: this.sections(),
      nodeChildrenMap: Array.from(this.nodeChildrenMap().entries()).map(([key, children]) => ({ key, children })),
      searchTerm: this.searchTerm(),
      lastSearchedTerm: this.lastSearchedTerm(),
      accessLogID: this.accessLogID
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

    // Restore search state (search term and last searched term for pagination)
    if (state.searchTerm !== undefined) {
      this.searchTerm.set(state.searchTerm);
    }
    if (state.lastSearchedTerm !== undefined) {
      this.lastSearchedTerm.set(state.lastSearchedTerm);
    }

    // Restore scroll position — deferred to ngAfterViewInit when scrollContainer is ready
    if (state.scrollPosition) {
      this.pendingScrollPosition = state.scrollPosition;
    }

    if (state.accessLogID) {
      this.accessLogID = state.accessLogID;
    }
  }

  /** accessLogAdd - adds an entry to the audit trails
   *
   * @param action C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog accesslog to work with
   */
  accessLogAdd(action: AccessLogAction, accessLog: AccessLog): void {
    if (this.accessLogID && this.closeEvent !== 'Destroy') {
      return;
    }
    accessLog = this.accessLogService.setAccessLogAction(action, this.accessLogID, accessLog);
    const patientInfo = this.patientService.getPatient()?.Info;
    const selectedIndicatorOID = this.selectedNode()?.Indicator?.OID;
    accessLog.GenericID = selectedIndicatorOID ? String(selectedIndicatorOID) : '0';
    accessLog.EncounterOID = patientInfo?.EncounterOID || 0;
    accessLog.PatientOID = patientInfo?.PatientOID || 0;
    accessLog.FunctionCode = this.functionCode as MidasFunctions;

    this.subSink.sink = this.accessLogService.addAuditLog(accessLog).subscribe((response) => {
      if (!this.accessLogID) {
        this.accessLogID = response;
      }
    });
  }

  private resolveActionFunctionCode(action: string): string {
    switch (action) {
      case 'indicator-graph':
        return 'GIND';
      case 'indicator-profile':
      case 'detail-profile':
        return 'RIND';
      case 'report-toolpack':
      case 'report-data-transfer':
        return 'QIND';
      default:
        return this.functionCode;
    }
  }

  private logActionClick(action: string, node: DatavisionNode): void {
    const actionLog = this.accessLogService.setAccessLogAction(AccessLogAction.Access, undefined, GetDefaultAccessLog());
    const patientInfo = this.patientService.getPatient()?.Info;
    actionLog.GenericID = node?.Indicator?.OID ? String(node.Indicator.OID) : '0';
    actionLog.EncounterOID = patientInfo?.EncounterOID || 0;
    actionLog.PatientOID = patientInfo?.PatientOID || 0;
    actionLog.FunctionCode = this.resolveActionFunctionCode(action) as MidasFunctions;
    actionLog.FocusName = node?.Description || '';
    actionLog.ReportName = action;

    this.accessLogService.addAuditLog(actionLog).subscribe();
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

  /**
   * Derive the profile title the same way the legacy Navigator does in DVNav.vb's ToRIND():
   * strip the trailing "*" format marker, then for Profile ("P") or CME profile ("E") level
   * nodes below the top level, prefix with the parent node's description ("Parent - Title").
   */
  private deriveProfileName(node: DatavisionNode): string {
    let title = node.Description || '';
    if (title.endsWith('*')) {
      title = title.slice(0, -1);
    }

    const profileType = node.Level?.charAt(0)?.toUpperCase();
    const isProfileOrCme = profileType === 'P' || profileType === 'E';
    const isNotTopLevel = (node.NodeKey?.length ?? 0) > 3;

    if (isProfileOrCme && isNotTopLevel) {
      const parentKey = node.NodeKey.slice(0, -2);
      const allNodes = this.sections().flatMap((s) => s.Nodes);
      const parent = this.findNodeByKey(parentKey, allNodes);
      if (parent?.Description) {
        title = `${parent.Description} - ${title}`;
      }
    }

    return title;
  }
    private triggerTreeUpdate(): void {
    this.sections.set([...this.sections()]);
  }


  private openMeasureDefinition(documentName: string, indicatorCode: string): void {
    const user = this.authenticationService.getUser();
    if (!user) return;

    this.subSink.sink = this.buildMeasureDefinitionUrl(documentName, indicatorCode, user).subscribe({
      next: (url: string) => {
        if (url) {
          window.open(url, '_blank');
        }
      },
      error: () => {
        this.toastService.genericToast('Error', 'Failed to open measure definition', 'error');
      },
    });
  }

  private openComparativeReport(node: DatavisionNode): void {
    this.subSink.sink = this.buildComparativeReportUrl(node).subscribe({
      next: (url) => {
        if (url) {
          window.open(url, '_blank');
        }
      },
      error: () => {
        this.toastService.genericToast('Error', 'Failed to open comparative report', 'error');
      },
    });
  }

  private buildComparativeReportUrl(node: DatavisionNode): Observable<string> {
    const codeType = this.deriveCodeType(node.Level);
    const codeDest = this.deriveIndCode(node);

    if (!codeType || !codeDest) {
      this.toastService.genericToast('Notice', 'Comparative Reports are not available for this item', 'warning');
      return EMPTY;
    }

    return this.coreService.getSiteParameter('DV-WEB SERVER NAME').pipe(
      map((dvServer) => {
        if (!dvServer) {
          this.toastService.genericToast('Configuration', 'Comparative Reports are not configured for this site', 'warning');
          return '';
        }
        const encodedCode = encodeURIComponent(codeDest);
        return (
          `${dvServer}?Site=Midas` +
          `&IndCode=${encodedCode}` +
          `&Option=External` +
          `&CodeType=${codeType}`
        );
      })
    );
  }

  private deriveCodeType(level: string): string {
    if (!level) return '';
    return level.substring(0, 1).toUpperCase();
  }

  private deriveIndCode(node: DatavisionNode): string {
    const codeType = this.deriveCodeType(node.Level);

    // Clinical Topic: CT:{NodeKey}
    if (codeType === 'C') {
      const keyParts = node.NodeKey?.split('N') || [];
      return keyParts.length > 1 ? `CT:${keyParts[1]}` : '';
    }

    // Profile/Rate with indicator code: Indicator.Code
    if (node.Indicator?.Code) {
      return node.Indicator.Code;
    }

    // Profile/Rate without indicator: Anchor
    if (node.Anchor) {
      return node.Anchor;
    }

    return '';
  }

  private openZynxDatabase(node: DatavisionNode): void {
    if (!node.Anchor) {
      this.toastService.genericToast('Notice', 'Zynx Database is not available for this item', 'warning');
      return;
    }

    this.subSink.sink = this.buildZynxDatabaseUrl(node).subscribe({
      next: (url) => {
        if (url) {
          window.open(url, '_blank');
        }
      },
      error: () => {
        this.toastService.genericToast('Error', 'Failed to open Zynx Database', 'error');
      },
    });
  }

  private buildZynxDatabaseUrl(node: DatavisionNode): Observable<string> {
    const anchor = node.Anchor;
    return this.coreService.getSiteParameter('DV-WEB SERVER NAME').pipe(
      map((dvServer) => {
        if (!dvServer) {
          this.toastService.genericToast('Configuration', 'Zynx Database is not configured for this site', 'warning');
          return '';
        }
        const encodedAnchor = encodeURIComponent(anchor);
        return `${dvServer}?Site=Zynx&cndID=${encodedAnchor}`;
      })
    );
  }

  private openRadarGraph(node: DatavisionNode): void {
    if (!this.isCMEIndicator(node)) {
      this.toastService.genericToast('Notice', 'Radar Graph is only available for CME indicators', 'warning');
      return;
    }

    this.subSink.sink = this.buildRadarGraphUrl(node).subscribe({
      next: (url) => {
        if (url) {
          window.open(url, '_blank');
        }
      },
      error: () => {
        this.toastService.genericToast('Error', 'Failed to open Radar Graph', 'error');
      },
    });
  }

  private buildRadarGraphUrl(node: DatavisionNode): Observable<string> {
    const codeType = this.deriveCodeType(node.Level);
    const codeDest = this.deriveIndCode(node);

    if (!codeType || !codeDest) {
      this.toastService.genericToast('Notice', 'Radar Graph is not available for this item', 'warning');
      return EMPTY;
    }

    return this.coreService.getSiteParameter('DV-WEB SERVER NAME').pipe(
      map((dvServer) => {
        if (!dvServer) {
          this.toastService.genericToast('Configuration', 'Radar Graph is not configured for this site', 'warning');
          return '';
        }
        const encodedCode = encodeURIComponent(codeDest);
        return (
          `${dvServer}?Site=Midas` +
          `&IndCode=${encodedCode}` +
          `&Option=External` +
          `&CodeType=${codeType}`
        );
      })
    );
  }

  private isCMEIndicator(node: DatavisionNode): boolean {
    if (!node.Indicator?.Code) return false;
    return node.Indicator.Code.substring(0, 3).toUpperCase() === 'CME';
  }

  private buildMeasureDefinitionUrl(
    documentName: string,
    indicatorCode: string,
    user: { Code?: string; Preferences?: { ClientsOnlyUsername?: string } }
  ): Observable<string> {
    return this.coreService.getSiteParameter('DV-WEB SERVER NAME').pipe(
      switchMap((dvServer) => {
        if (!dvServer) {
          this.toastService.genericToast('Configuration', 'Measure Definition is not configured for this site', 'warning');
          return EMPTY;
        }
        const today = formatDate(new Date(), 'MM/dd/yyyy', 'en');
        return forkJoin({
          systemInfo: this.homeService.getSystemInfo(),
          token: this.authenticationService.encryptString(today),
        }).pipe(map((result) => ({ ...result, dvServer })));
      }),
      map(({ dvServer, systemInfo, token }) => {
        const cowUsername = user?.Preferences?.ClientsOnlyUsername || '';
        const cleanToken = token.replace(/[+&]/g, '');
        const resolvedDest = this.resolveCMECode(indicatorCode);
        return (
          `${dvServer}?Site=Document` +
          `&file=${documentName}` +
          `&Option=Doc` +
          `&Dest=${resolvedDest}` +
          `&Mid=${user.Code || ''}` +
          `&Wid=${cowUsername || ''}` +
          `&Token=${cleanToken}` +
          `&SiteCode=${systemInfo?.SiteCode || ''}` +
          `&NS=${systemInfo?.Namespace || ''}` +
          `&Machine=${window.location.hostname || ''}`
        );
      })
    );
  }

  private resolveCMECode(code: string): string {
    if (!code?.startsWith('CME')) return code;
    const suffix = code.slice(-1);
    const cmeMap: Record<string, string> = { F: 'CME:FREQ', A: 'CME:ALOS', H: 'CME:HOME', R: 'CME:READ', L: 'CME:LOS' };
    return cmeMap[suffix] || code;
  }

  /** preNavigate marks that this destroy is due to an in-app navigation (action button click),
   * not the pill/tab actually closing, so ngOnDestroy does not log a spurious Cancel entry. */
  private preNavigate(): void {
    this.closeEvent = 'gotoepisode';
  }

  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    if (this.closeEvent !== 'gotoepisode') {
      this.closeEvent = 'Destroy';
      this.accessLogAdd(AccessLogAction.Cancel, this.accessLog);
    }
    super.ngOnDestroy();
  }
    /**
   * Loads Help Documentation
   */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('DataVision_Navigator');
  }
}
