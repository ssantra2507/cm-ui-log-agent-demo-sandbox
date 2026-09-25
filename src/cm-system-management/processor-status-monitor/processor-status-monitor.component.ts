import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { BsModalService } from 'ngx-bootstrap/modal';
import { Subscription, interval } from 'rxjs';
import { MidasFunctions, ProcStatusDatabase, ProcStatusDrive, ProcStatusProcessor } from 'projects/cm-midas-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { HelpService } from 'src/cm-help/service/help.service';
import { CMFunctionsTree } from 'src/cm-model/classes/care-management-functions';
import { PillEntity } from 'src/cm-model/core';
import { OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { SessionStorageService } from 'src/cm-services/core/session-storage.service';
import { ProcessorStatusDataService } from 'src/cm-services/system-management/processor-status.service';
import { DatabasesTabComponent } from './databases-tab/databases-tab.component';
import { DisksTabComponent } from './disks-tab/disks-tab.component';
import { ProcessorsTabComponent } from './processors-tab/processors-tab.component';

/** The three tabs, as a union of the exact `sympl-tab` `name` strings. */
type ProcessorStatusTab = 'Processors' | 'Disks' | 'Databases';

/** Session-storage shape for the Monitor Processor Status pill (survives navigate-away + reopen). */
export interface ProcessorStatusMonitorStorageEntity extends PillEntity {
  Title: string;
  ActiveTab: ProcessorStatusTab;
  RefreshIntervalSeconds: number;
}

/** Refresh-interval choices, in seconds. 0 = polling off; 10 is legacy's load default (D-4). */
const REFRESH_INTERVAL_OPTIONS: { key: number; text: string }[] = [
  { key: 0, text: '0s' },
  { key: 10, text: '10s' },
  { key: 20, text: '20s' },
  { key: 30, text: '30s' },
  { key: 40, text: '40s' },
  { key: 50, text: '50s' },
  { key: 60, text: '60s' },
];

/**
 * TODO(help-key): the MIDAS help document key for this screen is not known. The Help control is wired
 * and rendered, but no key is passed — `loadHelpDocument('')` opens the help root rather than a
 * fabricated topic name that would silently resolve to the wrong document. Same deliberate placeholder
 * as `files-and-interfaces.component.ts` and `dictionary-maintenance.component.ts:582`.
 */
const HELP_DOCUMENT_KEY_TODO = '';

/**
 * System Manager -> Monitor Processor Status (legacy SystemManager/ProcessorStatusMonitor.vb,
 * "Midas Processors", function code MPS).
 *
 * A read-only, auto-refreshing system-health dashboard with three tabs — Processors, Disks and
 * Databases. Every value is recomputed server-side on each refresh; there is no persisted record, no
 * OID, no lock and no Save workflow, so there is no footer, no dirty-state tracking and no round-trip
 * to check. Server side is `Midas.WebAPI/Controllers/ProcessorStatusController.cs`.
 *
 * Extends `OpenComponent`, not `ModuleComponent`: like the other System Management shells
 * (FilesAndInterfaces, SystemSecurity, PatientDataManagement) there is no patient/encounter/episode
 * context, and `ModuleComponent.beforeOnInit` would call `getPatDemo` for OIDs that do not exist here.
 * `FeatureLevel.System` pins the route's `lockCheckID` to a constant, so the pre-navigation lock check
 * always passes — see `CMFunctionsTree.ProcessorStatusMonitor`.
 *
 * ## Auto-refresh (D-4, D-8, D-10)
 *
 * Legacy's `tmrRefresh` ticks continuously, but `TimerEventProcessor` is a no-op unless the Processors
 * tab is the active one ("refresh only if user is on the processor screen tab") — Disks/Databases never
 * auto-refresh; they only reload on tab-switch (`SelectedTabPageIndexChanged`) or `btnRefresh_Click`.
 * The web analogues:
 * - Each poll tick reloads only if the Processors tab is active ({@link startPolling}); Disks/Databases
 *   load solely via {@link onTabSelect} (tab-switch) or {@link onRefresh} (explicit Refresh) — matching
 *   legacy's `TimerEventProcessor` guard exactly, not a per-tab auto-refresh.
 * - The interval is user-selectable (0/10/20/…/60s; 0 = off) via the Processors-tab selector, default
 *   10s (D-4). Changing it restarts the poll ({@link startPolling}).
 * - Polling pauses when the tab/window is hidden and resumes when visible, via the Page Visibility API
 *   ({@link onVisibilityChange}) — the web analogue of legacy's `Activated`/`Deactivate` (D-8). The
 *   immediate refresh-on-return is likewise Processors-only, for the same reason.
 * - Refresh ({@link onRefresh}) lives inside EACH tab's own toolbar (right of the Refresh Interval
 *   selector on Processors; the same top-right spot, alone, on Disks/Databases) rather than as one
 *   page-level button — matching legacy's `btnRefresh`, which reloads whichever tab is active via the
 *   same `SelectedTabPageIndexChanged` the tab-switch and timer paths use (D-10). The Refresh
 *   *Interval* selector is separate and Processors-tab-only, since it governs only that tab's poll
 *   cadence.
 *
 * ## Not applicable
 *
 * - **Record lock / secure comments / User Fields / collapsed-column contract.** No record, no comment
 *   field, no `ExtScreenID`, and the three grids are read-only display lists (no editable grid,
 *   `FormArray` or `cm-app-grid`).
 * - **Save / round-trip / legacy deep-compare.** No save path anywhere on the screen.
 */
@Component({
  selector: 'cm-processor-status-monitor',
  templateUrl: './processor-status-monitor.component.html',
  styleUrls: ['./processor-status-monitor.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [CommonModule, AlloyFormsModule, ProcessorsTabComponent, DisksTabComponent, DatabasesTabComponent],
})
export class ProcessorStatusMonitorComponent
  extends OpenComponent<ProcessorStatusMonitorStorageEntity>
  implements OnInit, OnDestroy
{
  private processorStatusService = inject(ProcessorStatusDataService);

  @ViewChild('processorsTab') processorsTab?: ProcessorsTabComponent;
  @ViewChild('disksTab') disksTab?: DisksTabComponent;
  @ViewChild('databasesTab') databasesTab?: DatabasesTabComponent;

  title = 'Monitor Processor Status';

  functionCode: MidasFunctions;

  protected readonly refreshIntervalOptions = REFRESH_INTERVAL_OPTIONS;

  /** Active tab. Plain field (not a signal) so the `sympl-tabs` `[selected]` bindings compare directly. */
  protected activeTab: ProcessorStatusTab = 'Processors';

  /** Refresh interval in seconds; 0 = polling off. Legacy default 10 (D-4). */
  protected refreshIntervalSeconds = 10;

  protected processors: ProcStatusProcessor[] = [];
  protected disks: ProcStatusDrive[] = [];
  protected databases: ProcStatusDatabase[] = [];

  /** Databases sort state, mirrored to the server on each column click (1-based column, toggling order). */
  private dbSortColumn = 1;
  private dbSortOrder = 0;

  /**
   * Held explicitly (not via `subSink`) because the poll must be torn down and rebuilt when the
   * interval changes ({@link startPolling}), which a `subSink`-owned subscription can't do
   * selectively.
   */
  private pollSub?: Subscription;

  /**
   * Holds whichever tab-data request (Processors/Disks/Databases) is currently in flight. Unlike
   * `subSink`, which only accumulates subscriptions and unsubscribes them all in bulk on destroy, this
   * is explicitly unsubscribed and replaced on every call to {@link loadActiveTab}/{@link loadDatabases}
   * — cancelling any still-in-flight request before starting the next one. Without this, a slow older
   * response could land after a faster newer one and silently overwrite it with stale data (the poll
   * tick, manual Refresh, tab-switch and visibility-restore paths all funnel through these two methods,
   * so one shared field covers all of them). Same rationale as {@link pollSub}.
   */
  private dataLoadSub?: Subscription;

  /** Bound instance so `addEventListener`/`removeEventListener` reference the same function. */
  private readonly onVisibilityChange = (): void => {
    if (document.hidden) {
      this.pollSub?.unsubscribe();
      this.pollSub = undefined;
      return;
    }
    // Became visible again — refresh immediately only if Processors (the only auto-refreshing tab) is
    // active, matching the same tab guard as the poll tick itself, then resume the timer.
    if (this.activeTab === 'Processors') {
      this.loadActiveTab();
    }
    this.startPolling();
  };

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    fieldRulesService: FieldRulesService,
    sessionStorage: SessionStorageService,
    private route: ActivatedRoute,
    private patientService: PatientService,
    private helpService: HelpService
  ) {
    super(openItemsService, modalService, router, fieldRulesService, sessionStorage);
  }

  ngOnInit(): void {
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode') as MidasFunctions;

    // CF-030: this system-level screen has no <app-patheader>; drop any patient the previous pill left
    // in the service, or the header keeps showing a banner this form has no context for. First, before
    // any load.
    this.patientService.clearPatient();

    const moduleFunction = CMFunctionsTree.ProcessorStatusMonitor;
    const pillKey = moduleFunction.GetPillKey(this.functionCode, 0);
    const routeParams = moduleFunction.GetRouteParams(moduleFunction.DefaultRoute, this.functionCode, 0);
    const newRoute = routeParams.join('');
    const foundPill = this.getOrInitializePill({
      Name: this.title,
      Description: this.activeTab,
      Route: newRoute,
      componentKey: pillKey,
    });

    if (foundPill) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title ?? this.title;
        this.activeTab = storedData.ActiveTab ?? this.activeTab;
        this.refreshIntervalSeconds = storedData.RefreshIntervalSeconds ?? this.refreshIntervalSeconds;
      }
    }

    this.updateMyFooter({ description: this.activeTab });

    // Load all tab data on initialization so all tabs show data when rendered, regardless of which is
    // active. The poll (Processors only) still runs on its own schedule after this.
    this.loadAllTabs();
    this.startPolling();

    // Recalculate height for the active tab after view initialization completes
    setTimeout(() => {
      switch (this.activeTab) {
        case 'Processors':
          this.processorsTab?.recalculateMaxHeight();
          break;
        case 'Disks':
          this.disksTab?.recalculateMaxHeight();
          break;
        case 'Databases':
          this.databasesTab?.recalculateMaxHeight();
          break;
      }
    }, 200);

    // D-8: pause polling while the tab/window is hidden, resume on return.
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    // CF-005: closing the pill from the footer "X" must tear this page down.
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  /** `sympl-tabs` selected-tab handler. Switches the active tab and loads it if not already current. */
  onTabSelect(tabName: string): void {
    if (!this.isProcessorStatusTab(tabName) || this.activeTab === tabName) {
      return;
    }
    this.activeTab = tabName;
    this.updateMyFooter({ description: this.activeTab });
    this.loadActiveTab();
    // Not required for correctness — the poll tick already re-checks activeTab each time — but restarts
    // the phase so a switch back onto Processors gets a fresh full interval rather than an already-aged one.
    this.startPolling();

    // Recalculate height for the newly active tab after it becomes visible
    setTimeout(() => {
      switch (this.activeTab) {
        case 'Processors':
          this.processorsTab?.recalculateMaxHeight();
          break;
        case 'Disks':
          this.disksTab?.recalculateMaxHeight();
          break;
        case 'Databases':
          this.databasesTab?.recalculateMaxHeight();
          break;
      }
    }, 100);
  }

  private isProcessorStatusTab(tab: string): tab is ProcessorStatusTab {
    return tab === 'Processors' || tab === 'Disks' || tab === 'Databases';
  }

  /** Page-level Refresh (D-10): reloads whichever tab is currently active, from any tab. */
  onRefresh(): void {
    this.loadActiveTab();
  }

  /** Processors-tab Refresh Interval selector change (D-4). Restarts the poll on the new interval. */
  onRefreshIntervalChange(event: CustomEvent<number>): void {
    const value = event?.detail;
    if (value === null || value === undefined) {
      return;
    }
    this.refreshIntervalSeconds = value;
    this.startPolling();
  }

  /** Databases column-click: server-side re-sort (fresh round-trip), mirroring legacy exactly. */
  onDatabasesSortChanged(change: { column: number; order: number }): void {
    this.dbSortColumn = change.column;
    this.dbSortOrder = change.order;
    this.loadDatabases();
  }

  private startPolling(): void {
    this.pollSub?.unsubscribe();
    this.pollSub = undefined;
    if (this.refreshIntervalSeconds === 0) {
      return;
    }
    // Legacy's TimerEventProcessor guard: the tick is a no-op unless Processors is the active tab.
    // Disks/Databases must never auto-refresh — they only load on tab-switch or explicit Refresh.
    this.pollSub = interval(this.refreshIntervalSeconds * 1000).subscribe(() => {
      if (this.activeTab === 'Processors') {
        this.loadActiveTab();
      }
    });
  }

  /**
   * Loads data for all three tabs. Called on initialization so all tabs have data ready when rendered.
   * After this, the poll (Processors only) and manual refresh/tab-switch paths use {@link loadActiveTab}.
   * Triggers height recalculation after data loads to ensure grids display correctly when returning
   * to the page.
   */
  private loadAllTabs(): void {
    this.processorStatusService.getProcessors().subscribe((r) => {
      this.processors = r.Processors ?? [];
      // Trigger height recalculation after data loads and DOM updates
      setTimeout(() => this.processorsTab?.recalculateMaxHeight(), 100);
    });
    this.processorStatusService.getDisks().subscribe((r) => {
      this.disks = r.Drives ?? [];
      setTimeout(() => this.disksTab?.recalculateMaxHeight(), 100);
    });
    // loadDatabases() already handles height recalculation
    this.loadDatabases();
  }

  private loadActiveTab(): void {
    switch (this.activeTab) {
      case 'Processors':
        this.dataLoadSub?.unsubscribe();
        this.dataLoadSub = this.processorStatusService.getProcessors().subscribe((r) => {
          this.processors = r.Processors ?? [];
          setTimeout(() => this.processorsTab?.recalculateMaxHeight(), 100);
        });
        break;
      case 'Disks':
        this.dataLoadSub?.unsubscribe();
        this.dataLoadSub = this.processorStatusService.getDisks().subscribe((r) => {
          this.disks = r.Drives ?? [];
          setTimeout(() => this.disksTab?.recalculateMaxHeight(), 100);
        });
        break;
      case 'Databases':
        this.loadDatabases();
        break;
    }
  }

  private loadDatabases(): void {
    this.dataLoadSub?.unsubscribe();
    this.dataLoadSub = this.processorStatusService.getDatabases(this.dbSortColumn, this.dbSortOrder).subscribe((r) => {
      this.databases = r.Databases ?? [];
      // Trigger height recalculation after database data loads
      setTimeout(() => this.databasesTab?.recalculateMaxHeight(), 100);
    });
  }

  onHelp(): void {
    // See HELP_DOCUMENT_KEY_TODO — an empty key opens the help root; a guessed topic would silently
    // open the wrong document.
    this.helpService.loadHelpDocument(HELP_DOCUMENT_KEY_TODO);
  }

  /** Cancel (close) — mirrors MessageBoardComponent.onCancel. Navigates to the return route or home. */
  onCancel(): void {
    const returnRoute = this.getReturnRoute();
    const targetRoute = returnRoute && returnRoute !== '' ? returnRoute : '/home';
    this.router.navigate([targetRoute]);
  }

  /**
   * Launches Interface Status (Monitor Processor Status / Midas Interface) in its own pill.
   * Legacy `ProcessorStatusMonitor.vb` has a "Midas Interface" button that opens `InterfaceStatus.vb`
   * via `CallMain(MPS)`. Interface Status borrows the MPS function code because legacy has no separate
   * code for it — MPS is Processor Status Monitor's own code, but Interface Status is launched from it.
   */
  onLaunchInterfaceStatus(): void {
    // Navigate to Interface Status using its route: /interface-status/MPS
    // CMFunctionsTree.InterfaceStatus defines DefaultRoute='/interface-status/' with MPS function code
    this.router.navigate(['/interface-status', MidasFunctions.MPS]);
  }

  /** Closes the page: releases the pill and navigates back. No dirty-state gate — nothing to save. */
  cancelForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): ProcessorStatusMonitorStorageEntity {
    return {
      Title: this.title,
      ActiveTab: this.activeTab,
      RefreshIntervalSeconds: this.refreshIntervalSeconds,
    };
  }

  override ngOnDestroy(): void {
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.pollSub?.unsubscribe();
    this.dataLoadSub?.unsubscribe();

    // OpenComponent.ngOnDestroy only unsubscribes subSink — persisting the pill's session-storage
    // state (active tab + interval) is the derived class's job, so it survives navigate-away + reopen.
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }
}
