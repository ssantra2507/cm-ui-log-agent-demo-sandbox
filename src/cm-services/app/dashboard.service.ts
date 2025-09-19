import { Injectable } from '@angular/core';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { GridsterConfig, GridsterItem, GridsterItemComponentInterface } from 'angular-gridster2/public_api';
import { BehaviorSubject, Observable } from 'rxjs';
import { ISymplListOption } from '@symplr-ux/alloy-components';
import { AuthenticationService } from 'src/cm-services/public-api';
import { DashboardService as ApiDashboardService } from 'projects/cm-midas-api/api/dashboard.service';
import { Dashboard, UserDashboardReferenceItem } from 'projects/cm-midas-api';
import { SubSink } from 'subsink';

export type WidgetType = 'WhitespaceWidgetComponent' | 'IndicatorWidgetComponent';

export type WidgetOption = {
  title: string;
  type: WidgetType;
};

export class MidasGridsterItem implements GridsterItem {
  type: string;
  options?: string;
  x: number;
  y: number;
  rows: number;
  cols: number;
  initCallback?: (item: GridsterItem, itemComponent: GridsterItemComponentInterface) => void;
  resizeEnabled?: boolean;
  minItemRows?: number;
  minItemCols?: number;
}

/** Injectable declarator for the service */
@Injectable({
  providedIn: 'root',
})
/** Export class for the service */
export class DashboardService {
  showDashboardSidebar = new BehaviorSubject<boolean>(false);

  public isLoaded: boolean = false;
  public hasDashboards: boolean = false;
  public totalDashboards: number = 0;

  /** Selected Dashboard */
  selectedDashboardOID: number = 0;
  selectedDashboard: Dashboard = {};

  public userDashboards: Dashboard[] = [];
  public userDashboardList: ISymplDropdownOption[] = [];

  /** List of all dashboards */
  dashboards: Dashboard[] = [];
  dashboardList: ISymplListOption[];
  protected subSink = new SubSink();

  /** Constructor for current instance
   * @param authenticationService is the service that manages authentication
   * @param dictionaryService is the dictionary service
   * @param apiDashboardService is the API dashboard service
   */
  constructor(private authenticationService: AuthenticationService, private apiDashboardService: ApiDashboardService) {}

  /** returns chart type options */
  public getChartTypes(): ISymplDropdownOption[] {
    const options = [
      {
        key: '1',
        text: 'Area',
      },
      {
        key: '2',
        text: 'Bar',
      },
      {
        key: '3',
        text: 'Line',
      },
      {
        key: '4',
        text: 'Spline Area',
      },
      {
        key: '5',
        text: 'Step Area',
      },
      {
        key: '6',
        text: 'Stacked Area',
      },
      {
        key: '7',
        text: 'Full Stacked Area',
      },
      {
        key: '8',
        text: 'Stacked Bar',
      },
      {
        key: '9',
        text: 'Stacked Line',
      },
      {
        key: '10',
        text: 'Full Stacked Line',
      },
      {
        key: '11',
        text: 'Pie',
      },
      {
        key: '12',
        text: 'Doughnut',
      },
      {
        key: '13',
        text: 'Polar Area',
      },
      {
        key: '14',
        text: 'Polar Bar',
      },
      {
        key: '15',
        text: 'Polar Line',
      },
      {
        key: '16',
        text: 'Polar Scatter',
      },
      {
        key: '17',
        text: 'Polar Stacked Bar',
      },
    ];
    return options;
  }

  /** returns chart theme options */
  public getChartThemes(): ISymplDropdownOption[] {
    const options = [
      {
        key: '1',
        text: 'Bright',
      },
      {
        key: '2',
        text: 'Harmony Light',
      },
      {
        key: '3',
        text: 'Ocean',
      },
      {
        key: '4',
        text: 'Pastel',
      },
      {
        key: '5',
        text: 'Soft',
      },
      {
        key: '6',
        text: 'Soft Pastel',
      },
      {
        key: '7',
        text: 'Vintage',
      },
      {
        key: '8',
        text: 'Violet',
      },
    ];
    return options;
  }

  /** returns chart trend options */
  public getChartTrends(): ISymplDropdownOption[] {
    const options = [
      {
        key: '1',
        text: 'Daily',
      },
      {
        key: '2',
        text: 'Weekly',
      },
      {
        key: '3',
        text: 'Monthly',
      },
      {
        key: '4',
        text: 'Quarterly',
      },
      {
        key: '5',
        text: 'Semiannually',
      },
      {
        key: '6',
        text: 'Annually',
      },
    ];
    return options;
  }

  /** returns chart predefined period options */
  public getChartPredefinedPeriods(): ISymplDropdownOption[] {
    const options = [
      {
        key: '1',
        text: 'Last 3 Months',
      },
      {
        key: '2',
        text: 'Last 6 Months',
      },
      {
        key: '3',
        text: 'This Month',
      },
      {
        key: '4',
        text: 'Last Year',
      },
      {
        key: '5',
        text: 'Year To Date',
      },
    ];
    return options;
  }

  /** returns list of indicators for drop down list */
  getIndicators(): ISymplDropdownOption[] {
    // TO DO: Get dictionary results and map to drop down options
    const options = [
      {
        key: '1',
        text: 'Indicator 1',
      },
      {
        key: '2',
        text: 'Indicator 2',
      },
      {
        key: '3',
        text: 'Indicator 3',
      },
      {
        key: '4',
        text: 'Indicator 4',
      },
    ];
    return options;
  }

  /** returns list of facilities for drop down list */
  getFacilities(): ISymplDropdownOption[] {
    // TO DO: Get dictionary results and map to drop down options
    const options = [
      {
        key: '1',
        text: 'Facility 1',
      },
      {
        key: '2',
        text: 'Facility 2',
      },
      {
        key: '3',
        text: 'Facility 3',
      },
      {
        key: '4',
        text: 'Facility 4',
      },
    ];
    return options;
  }

  /** getDashboardOptions - Returns list of dashboard options for UI
   * @returns GridsterConfig instance
   */
  public getDashboardOptions(): GridsterConfig {
    return {
      draggable: { enabled: false, ignoreContentClass: 'btn' },
      margin: 5,
      gridType: 'verticalFixed',
      resizable: { enabled: false },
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
    return result;
  }

  /** setDashboardData is called from home.component primarily to load initial list of user-assigned dashboards and select first in list
   * Note: User-assigned dashboard list must return prior to rendering homepage
   * Other dashboard data may be loaded at this time as well but will not be needed immediately for UI rendering
   */
  setDashboardData() {
    this.subSink.sink = this.getUserDashboards().subscribe((response) => {
      if (response) {
        this.userDashboards = response;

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
      }
      // User Dashboards Loaded
      this.hasDashboards = response?.length > 0 ? true : false;
      this.isLoaded = true;
    });
    // Set all dashboards in memory
    this.setDashboardList();
  }

  getDashboardSidebarStatus(): Observable<boolean> {
    return this.showDashboardSidebar.asObservable();
  }

  setDashboardSidebarStatus(state: boolean): void {
    this.showDashboardSidebar.next(state);
  }

  /**Load selected dashboard
   * @param dashboardOid is the Dashboard Object ID
   */
  loadDashboard(dashboardOid: number = 0) {
    this.selectedDashboardOID = dashboardOid;
    if (this.selectedDashboardOID) {
      this.subSink.sink = this.getDashboard(dashboardOid).subscribe((response) => {
        if (response) {
          this.selectedDashboard = response;
        }
      });
    }
  }

  /** setDashboardList sets all dashboards into 'dashboardList' property */
  setDashboardList() {
    this.subSink.sink = this.getDashboards().subscribe((response) => {
      if (response) {
        this.dashboards = response;

        //set total dashboard count
        this.totalDashboards = response.length;

        // map Dashboard[] object arry to ISymplListOption[] object array
        const listNEW: ISymplListOption[] = this.dashboards.map((item) => {
          const db = {
            key: item.ID,
            text: item.Name,
            secondaryText: item.Title,
          };
          return db;
        });
        this.dashboardList = listNEW;
      }
    });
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
}
