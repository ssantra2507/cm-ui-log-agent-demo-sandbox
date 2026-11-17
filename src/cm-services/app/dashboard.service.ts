import { EventEmitter, Injectable } from '@angular/core';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { GridsterConfig, GridsterItemConfig, GridsterItem } from 'angular-gridster2';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { ISymplListOption } from '@symplr-ux/alloy-components';
import { AuthenticationService, OpenitemsService } from 'src/cm-services/public-api';
import { LockingService } from 'src/cm-services/public-api';
import { DashboardService as ApiDashboardService } from 'projects/cm-midas-api/api/dashboard.service';
import {
  Dashboard,
  DashboardWidget,
  LockFunction,
  PredefinedPeriods,
  SmarTrackCompileGINDIndicator,
  UserDashboardReferenceItem,
  CoreService as ApiCoreService,
} from 'projects/cm-midas-api';
import { SubSink } from 'subsink';
import { chartTypes, chartThemes, chartTrends, chartTimePeriods } from 'src/cm-dashboard/cm-dashboard';
import { ActivatedRoute, Router } from '@angular/router';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import orderBy from 'lodash/orderBy';

// NOTE: Dynamic widget component was part of original proof of concept and is being retained in case additional widget types are added in future.
export type WidgetType = 'WhitespaceWidgetComponent' | 'IndicatorWidgetComponent';

export type WidgetOption = {
  title: string;
  type: WidgetType;
};

export class MidasGridsterItem implements DashboardWidget, GridsterItemConfig {
  ID?: string;
  type: string;
  options?: string;
  x: number;
  y: number;
  rows: number;
  cols: number;
  initCallback?: (item: GridsterItemConfig, itemComponent: GridsterItem) => void;
  resizeEnabled?: boolean;
  minItemRows?: number;
  minItemCols?: number;
  [propName: string]: unknown;
}

/** Injectable declarator for the service */
@Injectable({
  providedIn: 'root',
})
/** Export class for the service */
export class DashboardService {
  showDashboardSidebar = new BehaviorSubject<boolean>(false);
  /* eslint-disable @typescript-eslint/no-explicit-any */
  graphPayload$ = new BehaviorSubject<any>(null);

  /** isReadOnly is a boolean to determine dashboard mode (view on Home Page or Edit in Dashboard Management) */
  isReadOnly: boolean = true;

  /** isDashboardDirty is a boolean to keep track if dashboard definition has been edited without save */
  isDashboardDirty: boolean = false;
  /** footerItemIndex is the open item (pill) index and is set when loading dashboard component */
  footerItemIndex: number = 0;
  /** set isDirty flag and syncing openitemService property for pill mechanics */
  setIsDirty(value: boolean) {
    this.isDashboardDirty = value;
    this.openItemsService.setItemIsDirty(this.footerItemIndex, value);
  }

  /** lock is the LockFunction object for the dashboard (LockID needed for unlocking via closing inactive pill) */
  lock: LockFunction = {};
  public get isLocked(): boolean {
    return !this.isReadOnly && this.lock?.LockID === 0;
  }
  /** Lock Dashboard subscription needed for selecting new dashboards */
  lockObject = new Subject<LockFunction>();
  lockObject$ = this.lockObject.asObservable();
  setLock(lockFunction: LockFunction) {
    this.lockObject.next(lockFunction);
  }

  /** Edit Widget Subscription Subject
   * 'Subject' does not require initial value and does not emit value upon being subscribed to (as opposed to BehavioralSubject)
   * This allows settings menu on widgets to invoke Widget Definition modal on-demand only (and not when dashboard component loads)
   */
  private selectedWidget = new Subject<SmarTrackCompile>();
  selectedWidget$ = this.selectedWidget.asObservable();
  openWidgetDefinition(widget: SmarTrackCompile) {
    this.selectedWidget.next(widget);
  }

  /** Change Dashboard Subscription
   *  Allows for dashboard.component and sidebar.component to check for unsaved changes to current selected dashboard
   */
  changeDashboardOid = new BehaviorSubject<number>(null);
  changeDashboardOid$ = this.changeDashboardOid.asObservable();
  changeDashboard(dashboardOid: number = null) {
    this.changeDashboardOid.next(dashboardOid);
  }

  /** Select Dashboard Subscription - used by sidebar.component to determine when to reset dashboard list */
  private resetSidebarList = new Subject<boolean>();
  resetSidebarList$ = this.resetSidebarList.asObservable();
  resetSidebarDashboardList() {
    this.resetSidebarList.next(true);
  }

  /** Add Widget modal constants */
  chartTypes: ISymplDropdownOption[] = chartTypes.sort((a, b) => a.text.localeCompare(b.text));
  chartThemes: ISymplDropdownOption[] = chartThemes.sort((a, b) => a.text.localeCompare(b.text));
  chartTrends: ISymplDropdownOption[] = chartTrends;
  chartTimePeriods: ISymplDropdownOption[] = chartTimePeriods;

  public isCommonChart(chartTypeKey: string = ''): boolean {
    return !this.isPieChart(chartTypeKey) && !this.isPolarChart(chartTypeKey);
  }

  public isPieChart(chartTypeKey: string = ''): boolean {
    return chartTypeKey === 'pie' || chartTypeKey === 'doughnut';
  }

  public isPolarChart(chartTypeKey: string = ''): boolean {
    return chartTypeKey.startsWith('Polar_');
  }

  public isLoaded: boolean = false;
  public totalDashboards: number = 0;

  /** Selected Dashboard */
  selectedDashboardOID: number = 0;
  selectedDashboard: Dashboard = {};
  selectedDashboardUserReferenceList: ISymplListOption[] = [];

  /** List of dashboards for current user session (home page view) */
  public userDashboards: Dashboard[] = [];
  public userDashboardList: ISymplDropdownOption[] = [];

  /** List of all dashboards */
  dashboards: Dashboard[] = [];
  dashboardList: ISymplListOption[];

  /** Dashboard List sorting options */
  sortBy: 'name' | 'oid' = 'name';
  sortOrder: 'asc' | 'desc' = 'asc';

  protected subSink = new SubSink();

  /** siteParameters - A JSON object containing all of the site parameters, all instantiated to false */
  public siteParameters = {
    INDSingleFacility: false,
  };

  /** Constructor for current instance
   * @param authenticationService is the service that manages authentication
   * @param lockingService is the locking service
   * @param openItemService is the open item service
   * @param apiDashboardService is the API dashboard service
   * @param apiCoreService - Core Service, used to access Cache backend through API.
   */
  constructor(
    private authenticationService: AuthenticationService,
    private lockingService: LockingService,
    private openItemsService: OpenitemsService,
    private apiDashboardService: ApiDashboardService,
    private apiCoreService: ApiCoreService,
    protected router: Router,
    private route: ActivatedRoute
  ) {
    this.loadParameters();
    // Service is a root singleton, so clear the previous user's dashboard state on logout (same-tab re-login)
    this.authenticationService?.logoutEvent?.subscribe(() => {
      this.resetDashboardState();
    });
  }

  /** resetDashboardState clears all user-specific dashboard data held in memory */
  resetDashboardState(): void {
    // Cancel any in-flight requests so they cannot repopulate state after reset
    this.subSink.unsubscribe();
    this.isLoaded = false;
    this.isReadOnly = true;
    this.isDashboardDirty = false;
    this.footerItemIndex = 0;
    this.lock = {};
    this.totalDashboards = 0;
    this.selectedDashboardOID = 0;
    this.selectedDashboard = {};
    this.selectedDashboardUserReferenceList = [];
    this.userDashboards = [];
    this.userDashboardList = [];
    this.dashboards = [];
    this.dashboardList = [];
    this.changeDashboardOid.next(null);
    this.showDashboardSidebar.next(false);
  }

  /** get IND-SINGLE FACILITY? site parameter to determine if single facility mode is enabled. This controls the 'Select all facilities' checkbox for widget definitions. */
  private loadParameters(): void {
    this.apiCoreService.getSiteParameter('IND-SINGLE FACILITY?').subscribe((parameter) => {
      if (parameter === 'Y') {
        this.siteParameters.INDSingleFacility = true;
      }
    });
  }

  // Event Emitter for when Selected Dashboard changes
  public selectedDashboardChanged = new EventEmitter<Dashboard>();

  /** removeWidget - Removes Widget from Dashboard Definition
   * @param MidasGridsterItem is the widget being removed
   */
  public removeWidget(widget: MidasGridsterItem): void {
    this.selectedDashboard?.Widgets.splice(this.selectedDashboard?.Widgets.indexOf(widget), 1);
    this.setIsDirty(true);
  }

  /** getDashboardOptions - Returns Gridster Configuration options for UI based on inquiry mode
   * @returns GridsterConfig instance
   */
  public getDashboardOptions(readonly: boolean = true): GridsterConfig {
    return {
      draggable: { enabled: !readonly, ignoreContentClass: 'btn' },
      resizable: { enabled: !readonly },
      margin: 5,
      gridType: 'verticalFixed',
      pushItems: false,
      scrollToNewItems: true,
      fixedRowHeight: Math.max(Math.round((window.innerHeight - 130) / 6), 120),
      mobileBreakpoint: 700,
      outerMarginTop: 10,
      outerMarginBottom: 10,
      outerMarginLeft: 5,
      outerMarginRight: 5,
    };
  }

  /** getWidgetsList - returns list of available widgets to add to dashboard
   * @returns Array of WidgetOptions
   */
  public getWidgetsList(): Array<WidgetOption> {
    let result = new Array<WidgetOption>();
    result.push({ title: 'Indicator Chart', type: 'IndicatorWidgetComponent' });
    return result;
  }

  /** setDashboardData is called from home.component primarily to load initial list of user-assigned dashboards and select first in list
   * Note: User-assigned dashboard list must return prior to rendering homepage (e.g. 'isLoaded' = 'true')
   * Other dashboard data may be loaded at this time as well but will not be needed immediately for UI rendering
   */
  setDashboardData() {
    this.subSink.sink = this.getUserDashboards().subscribe((response) => {
      if (response) {
        // Filter dashboards that have no widgets defined
        this.userDashboards = response.filter((dashboard) => dashboard.Widgets?.length > 0);

        // map Dashboard[] object arry to ISymplDropdownOption[] object array
        const list: ISymplDropdownOption[] = this.userDashboards.map((item) => {
          const db = {
            key: item.ID,
            text: item.Name,
          };
          return db;
        });
        this.userDashboardList = list;

        // pre-select first dashboard for user
        this.loadDashboard(Number(list[0]?.key));
      } else {
        // No dashboards assigned to user, ensure no stale dashboards are displayed
        this.userDashboards = [];
        this.userDashboardList = [];
      }
      // User Dashboards Loaded
      this.isLoaded = true;
    });
    // Set all dashboards in memory
    this.updateDashboardList();
  }

  getDashboardSidebarStatus(): Observable<boolean> {
    return this.showDashboardSidebar.asObservable();
  }

  setDashboardSidebarStatus(state: boolean): void {
    this.showDashboardSidebar.next(state);
  }

  /** saveDashboard will save given Dashboard object (default is the current selected dashboard) */
  saveDashboard(dashboard: Dashboard = this.selectedDashboard) {
    // Set dashboard
    this.subSink.sink = this.setDashboard(dashboard).subscribe((response) => {
      if (response) {
        // Refresh dashboard list
        this.updateDashboardList();
        // Select dashboard if not already selected
        if (dashboard !== this.selectedDashboard) {
          this.loadDashboard(response);
        }
        // Reset isDashboardDirty flag
        this.setIsDirty(false);
        this.changeDashboard(null);
      }
    });
  }

  /** updateDashboardList sets all dashboards into 'dashboardList' property
   * @param sortBy is the field name to sort by (optional)
   * @param orderBy is the direction to order by (optional)
   */
  updateDashboardList(sortBy: 'name' | 'oid' | '' = '', sortOrder: 'asc' | 'desc' | '' = '') {
    // Update service-level property values in case these are being updated
    this.sortBy = sortBy ? sortBy : this.sortBy;
    this.sortOrder = sortOrder ? sortOrder : this.sortOrder;
    // Get list
    this.subSink.sink = this.getDashboards().subscribe((response) => {
      if (response) {
        this.dashboards = response;

        //set total dashboard count
        this.totalDashboards = response.length;

        // map Dashboard[] object arry to ISymplListOption[] object array
        const list: ISymplListOption[] = this.dashboards.map((item) => {
          const db = {
            key: item.ID,
            text: item.Name,
            secondaryText: item.Title,
          };
          return db;
        });
        // Order list by translating field name to ISymplListOption property name
        this.dashboardList = orderBy(list, [this.sortBy === 'name' ? 'text' : 'key'], [this.sortOrder]);

        // If no selected dashboard, pre-select first dashboard
        if (!this.selectedDashboardOID) {
          this.loadDashboard(Number(this.dashboardList[0]?.key));
        }
      } else {
        // No dashboards returned, reset all memory items
        this.totalDashboards = 0;
        this.dashboards = [];
        this.dashboardList = [];
      }
    });
  }

  /** selectDashboard is called from sidebar.component when a user selects a dashboard in Dashboard Management
   * @param dashboardOid is the Object ID of the dashboard in the list
   */
  selectDashboard(dashboardOid: number = 0) {
    // If user is selecting a new dashboard from list
    if (this.selectedDashboardOID !== dashboardOid) {
      // update change dashboard subscription
      this.changeDashboard(dashboardOid);
    }
  }

  /**Load selected dashboard
   * @param dashboardOid is the Dashboard Object ID
   */
  loadDashboard(dashboardOid: number = 0) {
    // may need to track currently selected dashboard oid through locking process
    const currentDashboardOid = this.selectedDashboardOID;
    // dashboardOid should always be passed, but verify just in case
    if (dashboardOid) {
      // Set selectedDashboardOID service property value prior to calling 'getDashboard(id)' API - return delay may cause problems
      this.selectedDashboardOID = dashboardOid;
      // Get dashboard object from database
      this.subSink.sink = this.getDashboard(dashboardOid).subscribe((response) => {
        if (response) {
          // manage locks, if applicable
          if (!this.isReadOnly) {
            this.manageLocks(currentDashboardOid, dashboardOid);
          }
          // update selected dashboard details
          this.selectedDashboard = response;
          // set User References for loaded dashboard
          this.setDashboardUserReferences(this.selectedDashboardOID);
          // reset tracking items
          this.setIsDirty(false);
          this.changeDashboard(null);
        }
      });
    }
  }

  /** manageLocks will manage dashboard locks, if applicable
   * @param oldDashboardOid is the dashboard oid to be unlocked
   * @param newDashboardOid is the dashboard oid to be locked
   */
  manageLocks(oldDshboardOid: number, newDashboardOid: number) {
    // Changing dashboards, remove current lock
    if (oldDshboardOid !== newDashboardOid) {
      this.lockingService.removeLock(this.lock?.LockID);
    }
    // Lock new dashboard
    if (newDashboardOid) {
      this.lockingService.setLock('MidasPlus.Dashboard', newDashboardOid).subscribe((response) => {
        this.lock = response;
        this.setLock(response);
      });
    }
  }

  /** Sets selected dashboard user references
   * @param dashboardOid is the Dashboard Object ID
   */
  setDashboardUserReferences(dashboardOid: number = 0) {
    if (dashboardOid) {
      // Reset list
      this.selectedDashboardUserReferenceList = [];
      // Set new list
      this.subSink.sink = this.getUserDashboardReferences(dashboardOid).subscribe((response) => {
        if (response) {
          // map UserDashboardReferenceItem[] object arry to ISymplListOption[] object array
          const list: ISymplListOption[] = response.map((item) => {
            const db = {
              key: item.UserId,
              text: item.UserName,
              secondaryText: item.UserOrRole,
            };
            return db;
          });
          this.selectedDashboardUserReferenceList = list;
        }
      });
    }
  }

  /** getDashboardUserReferencList returns list of users or roles assigned to selected dashboard in ISymplListOption[] array format
   * @param UserOrRole is an optional flag to either return full list or list filtered by UserOrRole designation ('User' | 'Role')
   */
  getDashboardUserReferenceList(UserOrRole: string = ''): ISymplListOption[] {
    return UserOrRole === ''
      ? this.selectedDashboardUserReferenceList
      : this.selectedDashboardUserReferenceList.filter((item) => item.secondaryText === UserOrRole);
  }

  /** Returns list of available Time Periods by Trend
   * @param key is the key value of the chart time period model
   */
  getTrendsByTimePeriod(key: string = null): ISymplDropdownOption[] {
    let newTrends = chartTrends;
    if (key === 'Last7Days') {
      // Daily
      newTrends = [...chartTrends.filter((_, index) => index < 1)];
    }
    if (key === 'Last14Days') {
      // Daily, Weekly, Biweekly
      newTrends = [...chartTrends.filter((_, index) => index < 3)];
    }
    if (key === 'Last30Days') {
      // Daily, Weekly, Biweekly, Monthly
      newTrends = [...chartTrends.filter((_, index) => index < 4)];
    }
    if (key === 'Last3Months') {
      // Weekly, Biweekly, Monthly, Quarterly
      newTrends = [...chartTrends.filter((_, index) => index < 5 && index > 0)];
    }
    if (key === 'Last6Months') {
      // Weekly, Biweekly, Monthly, Quarterly, Semiannually
      newTrends = [...chartTrends.filter((_, index) => index < 6 && index > 0)];
    }
    if (key === 'Last12Months' || key === 'Last24Months' || key === 'Last36Months') {
      // Monthly, Quarterly, Semiannually, Annually
      newTrends = [...chartTrends.filter((_, index) => index > 2)];
    }
    return newTrends;
  }

  /** getUserDashboards calls into the dashboard api service and retrieves the user-assigned Dashboards for session user.
   * @return Dashboard[] array observable (HTTP Get)
   */
  public getUserDashboards(): Observable<Dashboard[]> {
    return this.apiDashboardService.dashboardlistGet();
  }

  /** getDashboards calls into the dashboard api service and retrieves all Dashboards.
   * @return Dashboard[] array observable (HTTP Get)
   */
  public getDashboards(): Observable<Dashboard[]> {
    return this.apiDashboardService.dashboardsGet();
  }

  /**
   * Rebuilds the server-side Dashboard lookup (legacy: `MidasObj.Server.DashboardBuildLU(SessionID)`,
   * called unconditionally on every User Definition form load — UserDefinition.vb:3189 — right before
   * the Dashboard Access grid's dependent-field lookup is used). AB#1773590: without this, a dashboard
   * created/changed since app startup can fail to round-trip through the grid's dependent lookup.
   * @return boolean observable (HTTP Get)
   */
  public buildDashboardLookup(): Observable<boolean> {
    return this.apiDashboardService.dashboardBuildLU();
  }

  /** getDashboard calls into the dashboard api service and retrieves the Dashboards given the Dashboard ID.
   * @param dashboardId is the Dashboard ID
   * @return Dashboard observable (HTTP Get)
   */
  public getDashboard(dashboardId: number): Observable<Dashboard> {
    return this.apiDashboardService.dashboardGet(dashboardId);
  }

  /** getDashboardReferences calls into the dashboard api service and returns an array of UserDashboardReferenceItem (users assigned to dashboard).
   * @param dashboardId is the Dashboard ID
   * @return UserDashboardReferenceItem[] array observable (HTTP Get)
   */
  public getUserDashboardReferences(dashboardId: number): Observable<UserDashboardReferenceItem[]> {
    return this.apiDashboardService.dashboardReferencesGet(dashboardId);
  }

  /** setDashboard calls into the dashboard api service and saves the Dashboard.
   * @param Dashboard is the Dashboard object to save
   * @return dashboard Id as observerable
   */
  public setDashboard(dashboard: Dashboard): Observable<number> {
    return this.apiDashboardService.dashboardSet(dashboard);
  }

  /** deleteDashboard calls into the dashboard api service and deletes the Dashboard given the Dashboard ID.
   * @param dashboardId is the Dashboard ID
   * @return Boolean status as observable
   */
  public deleteDashboard(dashboardId: number): Observable<boolean> {
    return this.apiDashboardService.dashboardDelete(dashboardId);
  }

  /** getIndicatorData calls into the dashboard api service and gets the Indicator Data.
   * @param input is the SmarTrackCompile parameters/options
   * @param predefinedPeriod is the pre-defined period
   * @return Boolean status as observable
   */
  public getIndicatorData(
    input: SmarTrackCompile,
    predefinedPeriod: PredefinedPeriods
  ): Observable<SmarTrackCompileGINDIndicator[]> {
    return this.apiDashboardService.getIndicatorData(input, predefinedPeriod);
  }
}
