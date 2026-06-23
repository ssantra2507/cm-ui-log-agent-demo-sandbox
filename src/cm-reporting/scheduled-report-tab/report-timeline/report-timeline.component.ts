import { Component, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, ViewChild, input, computed, signal, Output, EventEmitter, effect } from '@angular/core';
import { DxTreeListModule, DxTreeListComponent } from 'devextreme-angular';
import { CommonModule } from '@angular/common';
import { NgxSpinnerModule } from 'ngx-spinner';
import { LoaderComponent } from 'src/cm-app/app/ui/spinner/loader.component';
import {
  TimelineRow,
  ReportItem,
  TimelineColumn,
  RowPreparedEvent,
  CellTemplateOptions,
  SidebarReportDetail,
  DateRange,
  TimelineStateSnapshot,
} from 'src/cm-model/scheduled-reports';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { ClickOutsideDirective } from 'src/cm-core/directives/click-outside.directive';
import { ScheduledReportsSidebarComponent } from '../scheduled-reports-sidebar/scheduled-reports-sidebar.component';



@Component({
  selector: 'cm-report-timeline',
  standalone: true,
  imports: [DxTreeListModule, ScheduledReportsSidebarComponent, ClickOutsideDirective, CommonModule,LoaderComponent, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-timeline.component.html',
  styleUrl: './report-timeline.component.scss',
})
export class ReportTimelineComponent {
  private destroyRef = inject(DestroyRef);
  @ViewChild(DxTreeListComponent) treeList!: DxTreeListComponent;
  @ViewChild('sidebarRef') sidebar!: ScheduledReportsSidebarComponent;

  dataSource: TimelineRow[] = [];
  columns: TimelineColumn[] = [];
  expandedRowKeys: number[] = [];
  private expandedRowsMap: Map<string, boolean> = new Map(); // Key: "recipientName|reportName"
  private isRestoringExpandedRows = false;
  columnSortOrder: Array<{ selector: string; desc: boolean }> = [];

  /** Incremental loading: build the full tree once, then reveal top-level groups in batches on scroll. */
  private readonly recipientBatchSize = 20;
  private loadedRecipientCount = 0;
  private allRows: TimelineRow[] = [];
  private topLevelStartIndexes: number[] = [];
  private isLoadingMore = false;
  private scrollListenerAttached = false;
  readonly isGroupingLoading = signal(false);
  monthColumns: { month: string; columns: TimelineColumn[] }[] = [];
  readonly viewMode = signal<'week' | 'month' | 'quarter'>('month');
  readonly currentDate = signal<Date>(new Date());
  headerLabel: string = '';
  activeTab: 'user' | 'scheduled' = 'scheduled';

  readonly selectedRange = input<DateRange | null>(null);
  readonly includeAllReports = input<boolean>(false);
  readonly reportsData = input<ReportItem[]>([]);
  @Output() reportDeleted = new EventEmitter<SidebarReportDetail>();
  @Output() stateChanged = new EventEmitter<TimelineStateSnapshot>();

  private lastClickedCellKey: string | null = null;
  private selectedCellElement: HTMLElement | null = null;

  get isSidebarVisible(): boolean {
    return this.sidebar?.showSidebar ?? false;
  }

  readonly isPreviousDisabled = computed<boolean>(() => {
    const range = this.selectedRange();
    if (!range) return true;
    const windowStart = this.startOfDay(this.getWindowStart());
    return this.startOfDay(range.start) >= windowStart;
  });

  readonly isNextDisabled = computed<boolean>(() => {
    const range = this.selectedRange();
    if (!range) return true;
    const windowEnd = this.startOfDay(this.getWindowEnd());
    return this.startOfDay(range.end) <= windowEnd;
  });

  showGroupDropdown = false;

// Current working values (what user sees in dropdown while editing)
groupBy: string = 'recipient';
thenBy1: string = 'none';
thenBy2: string = 'none';

groupBySortAsc: boolean = true;
thenBy1SortAsc: boolean = true;
thenBy2SortAsc: boolean = true;

// Committed values (only updated when "Apply" is clicked)
private committedGroupBy: string = 'recipient';
private committedThenBy1: string = 'none';
private committedThenBy2: string = 'none';
private committedGroupBySortAsc: boolean = true;
private committedThenBy1SortAsc: boolean = true;
private committedThenBy2SortAsc: boolean = true;

private allGroupOptions: ISymplDropdownOption[] = [
  { key: 'none', text: '(None)' },
  { key: 'recipient', text: 'Recipient' },
  { key: 'sourceReport', text: 'Source Report' },
  { key: 'reportType', text: 'Report Type' },
  { key: 'reportName', text: 'Report Name' }
];

get groupByOptions(): ISymplDropdownOption[] {
  // GROUP BY dropdown: show all options
  return this.allGroupOptions;
}

get thenBy1Options(): ISymplDropdownOption[] {
  return this.allGroupOptions.filter(opt =>
    opt.key === 'none' || opt.key !== this.groupBy
  );
}

get thenBy2Options(): ISymplDropdownOption[] {
  return this.allGroupOptions.filter(opt => {
    if (opt.key === 'none') return true;
    if (this.groupBy !== 'none' && opt.key === this.groupBy) return false;
    if (this.thenBy1 !== 'none' && opt.key === this.thenBy1) return false;
    return true;
  });
}

  dropdownPosition = { top: '0px', left: '0px' };


  constructor() {
    effect(() => {
      const data = this.reportsData();
      if (data.length > 0) {
        this.isGroupingLoading.set(true);
        this.currentDate.set(new Date());
        setTimeout(() => {
          this.reportsList = [...data];
          this.generateColumns();
          this.generateDataSource();
        }, 0);
      }
    });

    this.destroyRef.onDestroy(() => {
      document.body.classList.remove('timeline-sidebar-open');
      this.isGroupingLoading.set(false);
    });
  }


  getTotalReportCount(): number {
    return this.reportsList.length;
  }

  getRecipientCellValue = (rowData: TimelineRow): string => {
    if (rowData.isRecipient) {
      return rowData.recipientName;
    }
    return `  ${rowData.reportName}`;
  };

  onRowPrepared(eachRow: RowPreparedEvent): void {
    if (eachRow.rowType === 'data' && eachRow.data && eachRow.data.isRecipient) {
      eachRow.rowElement.classList.add('recipient-row-highlight');
    }
  }


  /**
   * DevExtreme fires this after each render. We use it to:
   *  - attach a one-time scroll listener for incremental batch loading
   *  - re-expand rows that should be expanded based on saved state (only during restore)
   */
  onContentReady(domRef: { element: HTMLElement }): void {
    this.isGroupingLoading.set(false);

    // Re-expand rows only during restore phase
    if (this.isRestoringExpandedRows && this.expandedRowKeys.length > 0 && this.treeList?.instance) {
      const retryExpand = (attempt = 0) => {
        const toExpand = this.expandedRowKeys.filter(rowId => {
          try {
            const row = this.dataSource.find(r => r.id === rowId);
            return row && !this.treeList.instance.isRowExpanded(rowId);
          } catch {
            return false;
          }
        });

        if (toExpand.length > 0) {
          toExpand.forEach(rowId => {
            try {
              this.treeList.instance.expandRow(rowId);
            } catch {
              // Row might not be in DOM yet
            }
          });
        }

        if (attempt < 10 && toExpand.length > 0) {
          setTimeout(() => retryExpand(attempt + 1), 150);
        } else {
          // Done restoring
          this.isRestoringExpandedRows = false;
        }
      };
      retryExpand();
    }

    if (this.scrollListenerAttached) return;
    const scrollContainer = domRef.element.querySelector('.dx-scrollable-container') as HTMLElement | null;
    if (!scrollContainer) return;

    this.scrollListenerAttached = true;
    scrollContainer.addEventListener('scroll', () => this.onTimelineScroll(scrollContainer), { passive: true });
  }

  /** Appends the next recipient batch when the scroll position nears the bottom. */
  private onTimelineScroll(scrollContainer: HTMLElement): void {
    if (this.isLoadingMore || !this.hasMoreRecipients()) return;

    const { scrollTop, clientHeight, scrollHeight } = scrollContainer;
    const distanceFromBottom = scrollHeight - (scrollTop + clientHeight);
    const threshold = clientHeight; // start loading one viewport's height before the end

    if (distanceFromBottom <= threshold) {
      this.isLoadingMore = true;
      this.appendRecipientBatch();
      this.isLoadingMore = false;
    }
  }


  onViewModeChange(mode: 'week' | 'month' | 'quarter'): void {
    this.closeSidebar();
    this.executeGroupingWithLoader(() => {
      this.viewMode.set(mode);
      this.generateColumns();
      this.generateDataSource();
      this.emitStateChanged();

      // Force TreeList refresh
      setTimeout(() => {
        if (this.treeList && this.treeList.instance) {
          this.treeList.instance.refresh();
          this.treeList.instance.repaint();
        }
      }, 0);
    });
  }

  onCellClick(eachCell: { data?: TimelineRow; column?: { dataField?: string }; cellElement?: HTMLElement }): void {
    if (!eachCell.data || !eachCell.column?.dataField) return;
    const field = eachCell.column.dataField;
    if (!field.startsWith('day_') && !field.startsWith('week_')) return;

    const cellValue = eachCell.data[field];
    if (!cellValue || (typeof cellValue === 'number' && cellValue <= 0)) return;

    const cellKey = `${eachCell.data.id}_${field}`;
    if (this.sidebar?.showSidebar && this.lastClickedCellKey === cellKey) {
      this.closeSidebar();
      return;
    }

    this.clearSelectedCell();
    if (eachCell.cellElement) {
      eachCell.cellElement.classList.add('selected-cell');
      this.selectedCellElement = eachCell.cellElement;
    }

    const targetDate = this.getDateFromField(field);
    if (!targetDate) return;

    this.lastClickedCellKey = cellKey;

    // Get the report OIDs stored in this cell
    const reportOids = eachCell.data.reportOidsByColumn?.[field] || [];

    // Filter reports by the OIDs in this cell
    const cellReports = reportOids.length > 0
      ? this.reportsList.filter(r => reportOids.includes(r.oid))
      : [];

    if (cellReports.length === 0) {
      // No reports found, don't open sidebar
      return;
    }

    // Check if this is default grouping (Recipient) with report sub-rows
    const isDefaultGrouping = this.groupBy === 'recipient' && this.thenBy1 === 'none';

    if (isDefaultGrouping) {
      // Default grouping: Recipient → Report Name hierarchy
      if (!eachCell.data.isRecipient && eachCell.data.reportName && eachCell.data.parentId !== undefined) {
        // Report sub-row: find parent recipient and filter by both recipient + report name
        const parentRow = this.dataSource.find(row => row.id === eachCell.data.parentId);
        const recipientName = parentRow?.recipientName;
        if (recipientName) {
          this.sidebar.openSidebar(targetDate, this.reportsList, recipientName, eachCell.data.reportName);
        } else {
          this.sidebar.openSidebar(targetDate, this.reportsList, undefined, eachCell.data.reportName);
        }
      } else if (eachCell.data.isRecipient && eachCell.data.recipientName) {
        // Recipient row: filter by recipient name only
        this.sidebar.openSidebar(targetDate, this.reportsList, eachCell.data.recipientName, undefined);
      } else {
        this.sidebar.openSidebar(targetDate, this.reportsList);
      }
    } else {
      // Custom grouping: use OID-based filtering with time-based grouping
      this.sidebar.openSidebarWithReports(targetDate, cellReports, this.reportsList);
    }

    this.emitStateChanged();
  }

  closeSidebar(): void {
    this.lastClickedCellKey = null;
    this.clearSelectedCell();
    this.sidebar?.closeSidebar();
    this.emitStateChanged();
  }

  private emitStateChanged(): void {
    this.stateChanged.emit(this.getStateForStorage());
  }

  onRowExpanded(event: any): void { // eslint-disable-line @typescript-eslint/no-explicit-any
    const rowId = event?.key;
    if (rowId === undefined) return;

    const row = this.dataSource.find(r => r.id === rowId) || this.allRows.find(r => r.id === rowId);
    if (row) {
      const key = this.getRowKey(row);
      this.expandedRowsMap.set(key, true);

      // Update expandedRowKeys to include this row
      if (!this.expandedRowKeys.includes(rowId)) {
        this.expandedRowKeys = [...this.expandedRowKeys, rowId];
      }

      this.emitStateChanged();
    }
  }

  onRowCollapsed(event: any): void { // eslint-disable-line @typescript-eslint/no-explicit-any
    const rowId = event?.key;
    if (rowId === undefined) return;

    const row = this.dataSource.find(r => r.id === rowId) || this.allRows.find(r => r.id === rowId);
    if (row) {
      const key = this.getRowKey(row);
      this.expandedRowsMap.set(key, false);

      // Update expandedRowKeys to remove this row
      this.expandedRowKeys = this.expandedRowKeys.filter(id => id !== rowId);

      this.emitStateChanged();
    }
  }

  private getRowKey(row: TimelineRow): string {
    return `${row.recipientName}|${row.reportName || ''}`;
  }

  onTreeListOptionChanged(e: { name?: string; fullName?: string }): void {
    // Track column sorting changes
    if (e.name === 'columns' && e.fullName?.includes('sortOrder')) {
      if (this.treeList?.instance) {
        const visibleColumns = this.treeList.instance.getVisibleColumns();
        this.columnSortOrder = visibleColumns
          .filter((col: { sortOrder?: string; dataField?: string }) => col.sortOrder && col.dataField)
          .map((col: { sortOrder?: string; dataField?: string }) => ({
            selector: col.dataField || '',
            desc: col.sortOrder === 'desc'
          }))
          .filter(item => item.selector !== '');
        // Save state immediately when column sorting changes
        this.emitStateChanged();
      }
    }
  }

  private clearSelectedCell(): void {
    if (this.selectedCellElement) {
      this.selectedCellElement.classList.remove('selected-cell');
      this.selectedCellElement = null;
    }
  }

  /** Re-apply the .selected-cell class on every render so the highlight survives expand/collapse and batch loading. */
  onCellPrepared(eachRow: { rowType?: string; data?: TimelineRow; column?: { dataField?: string }; cellElement?: HTMLElement }): void {
    if (eachRow.rowType !== 'data' || !eachRow.data || !eachRow.column?.dataField || !eachRow.cellElement) return;
    const cellKey = `${eachRow.data.id}_${eachRow.column.dataField}`;
    if (this.lastClickedCellKey === cellKey) {
      eachRow.cellElement.classList.add('selected-cell');
      this.selectedCellElement = eachRow.cellElement;
    }
  }

  getStateForStorage(): TimelineStateSnapshot {
    // Convert map to array for serialization (only expanded rows)
    const expandedRowContent: Array<{ recipientName: string; reportName?: string }> = [];
    this.expandedRowsMap.forEach((isExpanded, key) => {
      if (isExpanded) {
        const [recipientName, reportName] = key.split('|');
        expandedRowContent.push({ recipientName, reportName: reportName || undefined });
      }
    });

    return {
      viewMode: this.viewMode(),
      currentDate: this.currentDate(),
      expandedRowIds: [...this.expandedRowKeys],
      expandedRowContent: expandedRowContent.length > 0 ? expandedRowContent : undefined,
      lastClickedCellKey: this.lastClickedCellKey,
      sidebar: this.sidebar?.getStateForStorage() ?? null,
      columnSortOrder: this.columnSortOrder,
      groupBy: {
        showGroupDropdown: this.showGroupDropdown,
        groupBy: this.committedGroupBy,
        thenBy1: this.committedThenBy1,
        thenBy2: this.committedThenBy2,
        groupBySortAsc: this.committedGroupBySortAsc,
        thenBy1SortAsc: this.committedThenBy1SortAsc,
        thenBy2SortAsc: this.committedThenBy2SortAsc,
      },
    };
  }

  restoreState(state: TimelineStateSnapshot | null): void {
    if (!state) return;

    this.viewMode.set(state.viewMode);
    this.currentDate.set(state.currentDate ? new Date(state.currentDate) : new Date());

    if (state.groupBy) {
      this.groupBy = state.groupBy.groupBy;
      this.thenBy1 = state.groupBy.thenBy1;
      this.thenBy2 = state.groupBy.thenBy2;
      this.groupBySortAsc = state.groupBy.groupBySortAsc;
      this.thenBy1SortAsc = state.groupBy.thenBy1SortAsc;
      this.thenBy2SortAsc = state.groupBy.thenBy2SortAsc;
      this.showGroupDropdown = state.groupBy.showGroupDropdown;

      this.committedGroupBy = state.groupBy.groupBy;
      this.committedThenBy1 = state.groupBy.thenBy1;
      this.committedThenBy2 = state.groupBy.thenBy2;
      this.committedGroupBySortAsc = state.groupBy.groupBySortAsc;
      this.committedThenBy1SortAsc = state.groupBy.thenBy1SortAsc;
      this.committedThenBy2SortAsc = state.groupBy.thenBy2SortAsc;
    }

    // Restore expanded rows map
    this.expandedRowsMap.clear();
    if (state.expandedRowContent) {
      state.expandedRowContent.forEach(row => {
        const key = `${row.recipientName}|${row.reportName || ''}`;
        this.expandedRowsMap.set(key, true);
      });
      // Signal that we're in restore phase
      this.isRestoringExpandedRows = true;
    }

    this.generateColumns();
    this.generateDataSource();
    this.lastClickedCellKey = state.lastClickedCellKey;

    // Restore column sorting if available
    if (state.columnSortOrder) {
      this.columnSortOrder = state.columnSortOrder;
      // Apply sorting to the TreeList after it's initialized
      setTimeout(() => {
        if (this.treeList?.instance && state.columnSortOrder) {
          state.columnSortOrder.forEach((sort, index) => {
            this.treeList.instance.columnOption(sort.selector, 'sortOrder', sort.desc ? 'desc' : 'asc');
            this.treeList.instance.columnOption(sort.selector, 'sortIndex', index);
          });
        }
      }, 100);
    }

    setTimeout(() => {
      if (state.sidebar) {
        this.sidebar?.restoreState(state.sidebar, this.reportsList);
      }
    }, 0);
  }


  onReportsDeletedByOids(deletedOids: string[]): void {
    // Remove all reports with the deleted OIDs
    this.reportsList = this.reportsList.filter((r) => !deletedOids.includes(r.oid));
    // Regenerate the timeline view
    this.generateColumns();
    this.generateDataSource();
    // Emit deletion events to parent component to update total count
    deletedOids.forEach(oid => {
      this.reportDeleted.emit({ oid } as SidebarReportDetail);
    });
  }

  private getDateFromField(field: string): Date | null {
    if (this.viewMode() ==='month') {
      const day = parseInt(field.replace('day_', ''), 10);
      return new Date(this.currentDate().getFullYear(), this.currentDate().getMonth(), day);
    } else if (this.viewMode() ==='week') {
      const index = parseInt(field.replace('day_', ''), 10);
      const monday = this.getMonday(this.currentDate());
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      return date;
    } else if (this.viewMode() ==='quarter') {
      const weekNum = parseInt(field.replace('week_', ''), 10);
      const col = this.columns.find((c) => c.dataField === field);
      if (col?.weekStartDate) return new Date(col.weekStartDate);
      const quarterStart = this.getQuarterStart(this.currentDate());
      const date = new Date(quarterStart);
      date.setDate(date.getDate() + (weekNum - 1) * 7);
      return this.getMonday(date);
    }
    return null;
  }

  navigateToday(): void {
    this.closeSidebar();
    this.currentDate.set(new Date());
    this.generateColumns();
    this.generateDataSource();
    this.emitStateChanged();
  }

  navigatePrevious(): void {
    this.closeSidebar();
    this.executeGroupingWithLoader(() => {
      const newDate = new Date(this.currentDate());
      if (this.viewMode() ==='week') {
        newDate.setDate(newDate.getDate() - 7);
      } else if (this.viewMode() ==='month') {
        newDate.setMonth(newDate.getMonth() - 1);
      } else if (this.viewMode() ==='quarter') {
        newDate.setMonth(newDate.getMonth() - 3);
      }
      this.currentDate.set(newDate);
      this.generateColumns();
      this.generateDataSource();
      this.emitStateChanged();

      // Force TreeList refresh
      setTimeout(() => {
        if (this.treeList && this.treeList.instance) {
          this.treeList.instance.refresh();
        }
      }, 0);
    });
  }

  navigateNext(): void {
    this.closeSidebar();
    this.executeGroupingWithLoader(() => {
      const newDate = new Date(this.currentDate());
      if (this.viewMode() ==='week') {
        newDate.setDate(newDate.getDate() + 7);
      } else if (this.viewMode() ==='month') {
        newDate.setMonth(newDate.getMonth() + 1);
      } else if (this.viewMode() ==='quarter') {
        newDate.setMonth(newDate.getMonth() + 3);
      }
      this.currentDate.set(newDate);
      this.generateColumns();
      this.generateDataSource();
      this.emitStateChanged();

      // Force TreeList refresh
      setTimeout(() => {
        if (this.treeList && this.treeList.instance) {
          this.treeList.instance.refresh();
        }
      }, 0);
    });
  }

  private reportsList: ReportItem[] = [];

  reload(): void {
    this.closeSidebar();
    this.reportsList = [...this.reportsData()];
    this.generateColumns();
    this.generateDataSource();
  }

  private generateColumns(): void {
    this.columns = [];
    const recipientColumnWidth = 200;
    const scrollbarWidth = 10;
    const containerWidth = window.innerWidth - recipientColumnWidth - scrollbarWidth - 20; // 20px padding
    let columnCount = 0;
    let columnWidth = 60; // default

    if (this.viewMode() ==='month') {
      const daysInMonth = new Date(this.currentDate().getFullYear(), this.currentDate().getMonth() + 1, 0).getDate();
      columnCount = daysInMonth;
      columnWidth = Math.floor(containerWidth / columnCount);
      const today = new Date();

      for (let day = 1; day <= daysInMonth; day++) {
        const isToday =
          day === today.getDate() &&
          this.currentDate().getMonth() === today.getMonth() &&
          this.currentDate().getFullYear() === today.getFullYear();

        this.columns.push({
          dataField: `day_${day}`,
          caption: day.toString(),
          width: columnWidth,
          minWidth: columnWidth,
          alignment: 'center',
          cssClass: isToday ? 'today-column' : '',
        });
      }

      this.headerLabel = this.currentDate().toLocaleString('default', { month: 'long', year: 'numeric' });
    } else if (this.viewMode() ==='week') {
      columnCount = 7;
      columnWidth = Math.floor(containerWidth / columnCount);
      const monday = this.getMonday(this.currentDate());
      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const today = new Date();

      for (let i = 0; i < 7; i++) {
        const colDate = new Date(monday);
        colDate.setDate(monday.getDate() + i);

        const isToday =
          colDate.getDate() === today.getDate() &&
          colDate.getMonth() === today.getMonth() &&
          colDate.getFullYear() === today.getFullYear();

        this.columns.push({
          dataField: `day_${i}`,
          caption: `${dayNames[i]} ${colDate.getDate()}`,
          width: columnWidth,
          minWidth: columnWidth,
          alignment: 'center',
          cssClass: isToday ? 'today-column' : '',
        });
      }

      const weekEnd = new Date(monday);
      weekEnd.setDate(monday.getDate() + 6);
      this.headerLabel = `${monday.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })} - ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    } else if (this.viewMode() ==='quarter') {
      const quarterStart = this.getQuarterStart(this.currentDate());
      const quarterEnd = new Date(quarterStart);
      quarterEnd.setMonth(quarterEnd.getMonth() + 3);
      quarterEnd.setDate(quarterEnd.getDate() - 1);

      const today = new Date();
      const currentWeekStart = this.getMonday(today);

      // Calculate quarter weeks
      let tempWeekCounter = 0;
      const tempCurrentWeek = new Date(quarterStart);
      while (tempCurrentWeek < quarterEnd) {
        tempWeekCounter++;
        tempCurrentWeek.setDate(tempCurrentWeek.getDate() + 7);
      }
      columnCount = tempWeekCounter;
      columnWidth = Math.floor(containerWidth / columnCount);

      // Generate week columns
      let weekCounter = 1;
      const currentWeek = quarterStart;

      while (currentWeek < quarterEnd) {
        const weekStart = this.getMonday(new Date(currentWeek));
        const isCurrentWeek = this.isSameDay(weekStart, currentWeekStart);

        this.columns.push({
          dataField: `week_${weekCounter}`,
          caption: `W${weekCounter}`,
          width: columnWidth,
          minWidth: columnWidth,
          alignment: 'center',
          cssClass: isCurrentWeek ? 'today-column' : '',
          monthName: weekStart.toLocaleString('default', { month: 'long' }),
          weekStartDate: new Date(weekStart),
        });

        currentWeek.setDate(currentWeek.getDate() + 7);
        weekCounter++;
      }

      const quarter = Math.floor(quarterStart.getMonth() / 3) + 1;
      this.headerLabel = `Q${quarter} ${quarterStart.getFullYear()}`;
    }

    this.monthColumns = this.buildMonthColumns();
  }

  private generateDataSource(): void {
    const rowId = 1;

    // Use selected groupBy value, default to 'recipient' if none
    const primaryGroup = (this.groupBy && this.groupBy !== 'none') ? this.groupBy : 'recipient';

    // Build grouping dimensions array
    const dimensions: string[] = [primaryGroup];
    if (this.thenBy1 && this.thenBy1 !== 'none') dimensions.push(this.thenBy1);
    if (this.thenBy2 && this.thenBy2 !== 'none') dimensions.push(this.thenBy2);

    // Group reports by the selected dimensions
    const groupedData = this.groupReportsByDimensions(this.reportsList, dimensions);

    // Build the full tree once into a buffer, then reveal top-level groups in batches on scroll.
    this.allRows = [];
    this.buildTreeRows(groupedData, this.allRows, 0, undefined, rowId);

    // Index of each top-level group (parentId undefined) so we can slice batches cheaply.
    this.topLevelStartIndexes = this.allRows.reduce<number[]>((acc, row, idx) => {
      if (row.parentId === undefined) acc.push(idx);
      return acc;
    }, []);

    // Remap expanded row IDs based on stored recipient+report names
    this.expandedRowKeys = this.allRows
      .filter(row => this.expandedRowsMap.get(this.getRowKey(row)) === true)
      .map(row => row.id);

    this.loadedRecipientCount = 0;
    this.dataSource = [];
    this.appendRecipientBatch();
  }

  /** Whether there are more top-level groups still to render. */
  private hasMoreRecipients(): boolean {
    return this.loadedRecipientCount < this.topLevelStartIndexes.length;
  }

  /** Appends the next batch of top-level groups (with all their descendant rows) to the data source. */
  private appendRecipientBatch(): void {
    const start = this.loadedRecipientCount;
    const end = Math.min(start + this.recipientBatchSize, this.topLevelStartIndexes.length);
    if (start >= end) return;

    // Slice from the first group's row index up to the next batch's first group (or end of buffer).
    const sliceStart = this.topLevelStartIndexes[start];
    const sliceEnd = end < this.topLevelStartIndexes.length ? this.topLevelStartIndexes[end] : this.allRows.length;

    this.loadedRecipientCount = end;
    // New array reference so DevExtreme/Angular detects the change.
    this.dataSource = [...this.dataSource, ...this.allRows.slice(sliceStart, sliceEnd)];
  }


  private groupReportsByDimensions(reports: ReportItem[], dimensions: string[]): ReportItem[] | Record<string, unknown> {
    if (dimensions.length === 0) {
      return reports;
    }

    const [currentDimension, ...remainingDimensions] = dimensions;
    const grouped = new Map<string, ReportItem[]>();

    reports.forEach((report) => {
      const key = this.getGroupKey(report, currentDimension);
      const existing = grouped.get(key);
      if (existing) {
        existing.push(report);
      } else {
        grouped.set(key, [report]);
      }
    });

    // Sort by the current dimension
    const sortedKeys = Array.from(grouped.keys()).sort((a, b) => {
      const sortOrder = this.getSortOrderForDimension(currentDimension);
      return sortOrder ? a.localeCompare(b) : b.localeCompare(a);
    });

    const result: Record<string, unknown> = {};
    sortedKeys.forEach((key) => {
      const groupedValue = grouped.get(key);
      if (groupedValue) {
        if (remainingDimensions.length > 0) {
          result[key] = this.groupReportsByDimensions(groupedValue, remainingDimensions);
        } else {
          result[key] = groupedValue;
        }
      }
    });

    return result;
  }

  private getGroupKey(report: ReportItem, dimension: string): string {
    switch (dimension) {
      case 'recipient':
        return report.recipientName;
      case 'reportType':
        return report.reportType;
      case 'sourceReport':
        return report.reportName;
      case 'reportName':
        return report.userReportName || report.reportName;
      default:
        return report.recipientName;
    }
  }

  private getSortOrderForDimension(dimension: string): boolean {
    if (dimension === this.groupBy) return this.groupBySortAsc;
    if (dimension === this.thenBy1) return this.thenBy1SortAsc;
    if (dimension === this.thenBy2) return this.thenBy2SortAsc;
    return true;
  }

  private buildTreeRows(data: ReportItem[] | Record<string, unknown>, rows: TimelineRow[], level: number, parentId: number | undefined, startRowId: number): number {
    let rowId = startRowId;

    if (Array.isArray(data)) {
      return rowId;
    }

    const dataRecord = data as Record<string, unknown>;
    Object.keys(dataRecord).forEach((key) => {
      const groupRow: TimelineRow = {
        id: rowId,
        recipientName: key,
        reportCount: 0,
        isRecipient: true,
        parentId,
      };

      // Get all reports under this group
      const groupValue = dataRecord[key] as ReportItem[] | Record<string, unknown>;
      const allReports = this.getAllReportsFromGroup(groupValue);
      this.addDayCounts(groupRow, allReports);

      // Calculate total report count
      let totalReports = 0;
      Object.keys(groupRow).forEach((field) => {
        if (field.startsWith('day_') || field.startsWith('week_')) {
          const value = groupRow[field];
          if (typeof value === 'number' && value > 0) {
            totalReports += value;
          }
        }
      });
      groupRow.reportCount = totalReports;

      rows.push(groupRow);
      const currentRowId = rowId;
      rowId++;

      // Build child rows recursively
      if (Array.isArray(groupValue)) {
        // Leaf level - create report rows
        const reportGroups = this.groupByReport(groupValue);
        reportGroups.forEach((reportGroup) => {
          const reportRow: TimelineRow = {
            id: rowId++,
            recipientName: '',
            reportName: reportGroup.reportName,
            parentId: currentRowId,
            isRecipient: false,
          };
          this.addDayCounts(reportRow, reportGroup.reports);
          rows.push(reportRow);
        });
      } else {
        // Recursive for nested groups
        rowId = this.buildTreeRows(groupValue, rows, level + 1, currentRowId, rowId);
      }
    });

    return rowId;
  }

  private getAllReportsFromGroup(group: ReportItem[] | Record<string, unknown>): ReportItem[] {
    if (Array.isArray(group)) {
      return group;
    }

    const reports: ReportItem[] = [];
    Object.values(group).forEach((value) => {
      reports.push(...this.getAllReportsFromGroup(value as ReportItem[] | Record<string, unknown>));
    });
    return reports;
  }

  private addDayCounts(row: TimelineRow, reports: ReportItem[]): void {
    row.reportOidsByColumn = {}; // Initialize storage

    if (this.viewMode() ==='month') {
      const daysInMonth = new Date(this.currentDate().getFullYear(), this.currentDate().getMonth() + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        const dayReports = reports.filter((r) => {
          return (
            r.date.getDate() === day &&
            r.date.getMonth() === this.currentDate().getMonth() &&
            r.date.getFullYear() === this.currentDate().getFullYear()
          );
        });
        const columnKey = `day_${day}`;
        row[columnKey] = dayReports.length > 0 ? dayReports.length : null;

        // Store report OIDs for this cell
        if (dayReports.length > 0 && row.reportOidsByColumn) {
          row.reportOidsByColumn[columnKey] = dayReports.map(r => r.oid);
        }
      }
    } else if (this.viewMode() ==='week') {
      const monday = this.getMonday(this.currentDate());
      for (let i = 0; i < 7; i++) {
        const colDate = new Date(monday);
        colDate.setDate(monday.getDate() + i);
        const dayReports = reports.filter((r) => this.isSameDay(r.date, colDate));
        const columnKey = `day_${i}`;
        row[columnKey] = dayReports.length > 0 ? dayReports.length : null;

        // Store report OIDs for this cell
        if (dayReports.length > 0 && row.reportOidsByColumn) {
          row.reportOidsByColumn[columnKey] = dayReports.map(r => r.oid);
        }
      }
    } else if (this.viewMode() ==='quarter') {
      const quarterStart = this.getQuarterStart(this.currentDate());
      const quarterEnd = new Date(quarterStart);
      quarterEnd.setMonth(quarterEnd.getMonth() + 3);
      quarterEnd.setDate(quarterEnd.getDate() - 1);

      let weekCounter = 1;
      const currentWeek = new Date(quarterStart);

      while (currentWeek < quarterEnd) {
        const weekStart = this.getMonday(new Date(currentWeek));
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);

        const weekReports = reports.filter((r) => r.date >= weekStart && r.date <= weekEnd);
        const columnKey = `week_${weekCounter}`;
        row[columnKey] = weekReports.length > 0 ? weekReports.length : null;

        // Store report OIDs for this cell
        if (weekReports.length > 0 && row.reportOidsByColumn) {
          row.reportOidsByColumn[columnKey] = weekReports.map(r => r.oid);
        }

        currentWeek.setDate(currentWeek.getDate() + 7);
        weekCounter++;
      }
    }
  }

  private groupByReport(reports: ReportItem[]): { reportName: string; reports: ReportItem[] }[] {
    const groups = new Map<string, ReportItem[]>();
    reports.forEach((report) => {
      const key = report.userReportName || report.reportName;
      const existing = groups.get(key);
      if (existing) {
        existing.push(report);
      } else {
        groups.set(key, [report]);
      }
    });

    return Array.from(groups.entries())
      .map(([reportName, groupReports]) => ({ reportName, reports: groupReports }))
      .sort((a, b) => a.reportName.localeCompare(b.reportName));
  }

  private getMonday(date: Date): Date {
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(date.getFullYear(), date.getMonth(), diff);
  }

  private isSameDay(date1: Date, date2: Date): boolean {
    return (
      date1.getFullYear() === date2.getFullYear() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getDate() === date2.getDate()
    );
  }

  private getQuarterStart(date: Date): Date {
    const quarter = Math.floor(date.getMonth() / 3);
    return new Date(date.getFullYear(), quarter * 3, 1);
  }

  private startOfDay(date: Date): number {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  }

  private getWindowStart(): Date {
    if (this.viewMode() ==='week') {
      return this.getMonday(this.currentDate());
    } else if (this.viewMode() ==='quarter') {
      return this.getQuarterStart(this.currentDate());
    }
    return new Date(this.currentDate().getFullYear(), this.currentDate().getMonth(), 1);
  }

  private getWindowEnd(): Date {
    if (this.viewMode() ==='week') {
      const end = this.getMonday(this.currentDate());
      end.setDate(end.getDate() + 6);
      return end;
    } else if (this.viewMode() ==='quarter') {
      const end = this.getQuarterStart(this.currentDate());
      end.setMonth(end.getMonth() + 3);
      end.setDate(end.getDate() - 1);
      return end;
    }
    return new Date(this.currentDate().getFullYear(), this.currentDate().getMonth() + 1, 0);
  }

  private buildMonthColumns(): { month: string; columns: TimelineColumn[] }[] {
    if (this.viewMode() !=='quarter') return [];

    const grouped = new Map<string, TimelineColumn[]>();
    this.columns.forEach((col) => {
      const monthName = col.monthName;
      if (monthName) {
        const existing = grouped.get(monthName);
        if (existing) {
          existing.push(col);
        } else {
          grouped.set(monthName, [col]);
        }
      }
    });

    return Array.from(grouped.entries()).map(([month, columns]) => ({ month, columns }));
  }

  getCellTemplate(container: HTMLElement, options: CellTemplateOptions): void {
    const value = options.value;
    if (value && value > 0) {
      const div = document.createElement('div');
      div.className = options.data.isRecipient ? 'day-indicator recipient-indicator' : 'day-indicator report-indicator';
      div.textContent = value.toString();
      container.appendChild(div);
    }
  }


  toggleGroupDropdown(event?: Event) {
  const willOpen = !this.showGroupDropdown;
  // stale 0,0 position and the border stays clipped until an interaction forces a re-layout.
  if (willOpen && event) {
    const button = (event.target as HTMLElement).closest('sympl-secondary-button');
    if (button) {
      const rect = button.getBoundingClientRect();
      this.dropdownPosition = {
        top: `${rect.bottom + 5}px`,
        left: `${rect.right - 260}px` // 260px is dropdown width, align to right
      };
    }
  }

  this.showGroupDropdown = willOpen;
  // Don't emit state change - only when Apply is clicked
}

applyGrouping() {
  this.showGroupDropdown = false;
  // Close sidebar when grouping is applied
  this.closeSidebar();

  // Commit current grouping values when Apply is clicked
  this.committedGroupBy = this.groupBy;
  this.committedThenBy1 = this.thenBy1;
  this.committedThenBy2 = this.thenBy2;
  this.committedGroupBySortAsc = this.groupBySortAsc;
  this.committedThenBy1SortAsc = this.thenBy1SortAsc;
  this.committedThenBy2SortAsc = this.thenBy2SortAsc;

  this.executeGroupingWithLoader(() => {
    this.applyGroupingLogic();
    // Emit state only when Apply is clicked
    this.emitStateChanged();
  });
}

clearGrouping() {
  this.groupBy = 'recipient';
  this.thenBy1 = 'none';
  this.thenBy2 = 'none';
  this.groupBySortAsc = true;
  this.thenBy1SortAsc = true;
  this.thenBy2SortAsc = true;

  // Commit cleared values
  this.committedGroupBy = this.groupBy;
  this.committedThenBy1 = this.thenBy1;
  this.committedThenBy2 = this.thenBy2;
  this.committedGroupBySortAsc = this.groupBySortAsc;
  this.committedThenBy1SortAsc = this.thenBy1SortAsc;
  this.committedThenBy2SortAsc = this.thenBy2SortAsc;

  this.executeGroupingWithLoader(() => {
    this.applyGroupingLogic();
    this.emitStateChanged();
  });
}

private applyGroupingLogic() {
  this.reportsList = [...this.reportsData()];
  this.generateColumns();
  this.generateDataSource();
}

toggleGroupBySort() {
  // Only flip the flag; the sort is applied on Apply (applyGrouping()).
  this.groupBySortAsc = !this.groupBySortAsc;
    this.emitStateChanged();

}

toggleThenBy1Sort() {
  if (!this.thenBy1 || this.thenBy1 === 'none') return;
  // Only flip the flag; the sort is applied on Apply (applyGrouping()).
  this.thenBy1SortAsc = !this.thenBy1SortAsc;
    this.emitStateChanged();
}

toggleThenBy2Sort() {
  if (!this.thenBy2 || this.thenBy2 === 'none') return;
  // Only flip the flag; the sort is applied on Apply (applyGrouping()).
  this.thenBy2SortAsc = !this.thenBy2SortAsc;
    this.emitStateChanged();
}

closeGroupDropdown() {
  this.showGroupDropdown = false;
  // Don't emit state - user cancelled without clicking Apply
}

onGroupByChange(value: string) {
  const isChange = this.groupBy !== 'none' && this.groupBy !== value;

  this.groupBy = value;

  if (isChange) {
    this.thenBy1 = 'none';
    this.thenBy2 = 'none';
  }
  // Don't emit state - changes are transient until Apply
}

private executeGroupingWithLoader(action: () => void): void {
  this.isGroupingLoading.set(true);
  setTimeout(() => {
    action();
  }, 0);
}

onThenBy1Change(value: string) {
  const isChange = this.thenBy1 !== 'none' && this.thenBy1 !== value;

  this.thenBy1 = value;

  if (isChange) {
    this.thenBy2 = 'none';
  }
  // Don't emit state - changes are transient until Apply
}

onThenBy2Change(value: string) {
  this.thenBy2 = value;
  // Don't emit state - changes are transient until Apply
}
}
