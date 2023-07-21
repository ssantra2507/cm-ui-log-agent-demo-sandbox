import { EventEmitter, Injectable } from '@angular/core';
import { GridsterConfig, GridsterItem, GridsterItemComponentInterface } from 'angular-gridster2/public_api';
import { from } from 'linq-to-typescript';
import { UIUXDashboardsDashboard, UIUXDashboardsDashboardWidget } from 'projects/cm-midas-api';
import { AuthenticationService, HomeService } from 'src/cm-services/public-api';
import { LocalStorageService } from '../core/local-storage.service';

export type WidgetType =
  | 'WhitespaceWidgetComponent'
  | 'MessagesWidgetComponent'
  | 'RssWidgetComponent'
  | 'IndicatorWidgetComponent';

export type WidgetOption = {
  title: string;
  type: WidgetType;
};

export class MidasGridsterItem implements UIUXDashboardsDashboardWidget, GridsterItem {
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
  /** Constructor for current instance
   * @param authenticationService is the service that manages authentication
   * @param homeService is the service that handles HTTP calls for the home page
   */
  constructor(
    private authenticationService: AuthenticationService,
    private homeService: HomeService,
    private storageService: LocalStorageService
  ) {}

  // Dashboards Array
  public dashboards: Array<UIUXDashboardsDashboard>;

  // Active Dashboard
  private _activeDashboard: UIUXDashboardsDashboard;

  // Event Emitter for when Active Dashboard changes
  public activeDashboardChanged = new EventEmitter<UIUXDashboardsDashboard>();

  /** SETTER for activeDashboard property
   * @param UIUXDashboardsDashboard instance
   */
  // public set activeDashboard(dashboard: UIUXDashboardsDashboard) {
  //   this._activeDashboard = dashboard;
  //   this.storageService.setItem('ActiveDashboard', dashboard.OID);
  //   this.activeDashboardChanged.emit(this._activeDashboard);
  // }

  // /** GETTER for activeDashboard property
  //  * @returns UIUXDashboardsDashboard instance
  //  */
  // public get activeDashboard(): UIUXDashboardsDashboard {
  //   return this._activeDashboard;
  // }

  // /** loadDashboardsList - Loads dashboards from server */
  // public async loadDashboardsList() {
  //   // Get list of dashboards from server
  //   // (if no dashboards exist, server method creates/returns default HOME dashboard)
  //   let response = await this.homeService.getDashboards().toPromise();
  //   // build array of dashboards
  //   this.dashboards = response?.Dashboards;
  //   this.reorderDashboards();
  //   // get current (active) dashboard
  //   let oid = this.storageService.getItemAsValue<number>('ActiveDashboard');
  //   this._activeDashboard = this.dashboards?.find((d) => d.OID === oid);
  //   // If no active dashboard, set to first one in list
  //   if (!this._activeDashboard) {
  //     this._activeDashboard = this.dashboards.find((d) => d.Active) ?? this.dashboards[0];
  //   }
  //   this.activeDashboardChanged.emit(this._activeDashboard);
  // }

  // /** addDashboard - Creates New Dashboard (local instance only)
  //  * @param dashboardName - String - Name of Dashboard
  //  * @returns UIUXDashboardsDashboard
  //  */
  // public addDashboard(dashboardName: string): UIUXDashboardsDashboard {
  //   // Update local instance
  //   //   No need to save empty dashboard to server at this time
  //   //   If dashboard not eventually editted/saved, local instance will be removed on logout
  //   let newDashboard: UIUXDashboardsDashboard = {};
  //   newDashboard.OID = 0;
  //   newDashboard.UserOID = this.authenticationService.getUser().OID;
  //   newDashboard.Title = dashboardName;
  //   newDashboard.Active = true;
  //   newDashboard.Widgets = [];
  //   this.dashboards.push(newDashboard);
  //   // Set active dashboard to newly added (blank) dashboard
  //   // this.activeDashboard = newDashboard;
  //   return newDashboard;
  // }

  /** renameDashboard - Renames Dashboard
   * @param dashboardName - String - New Name of Dashboard
   */
  // public renameDashboard(dashboardName: string): void {
  //   // Update local instance
  //   this.activeDashboard.Title = dashboardName;
  //   this.dashboards.find((d) => d.OID === this.activeDashboard.OID).Title = dashboardName;
  //   // Update server, if active dashboard has previously been saved.
  //   if (this._activeDashboard.OID) {
  //     this.homeService.renameDashboard(this._activeDashboard.OID, dashboardName).subscribe();
  //   }
  // }

  /** deleteDashboard - Deletes Dashboard
   * @param UIUXDashboardsDashboard instance
   */
  // public deleteDashboard(dashboard: UIUXDashboardsDashboard): void {
  //   // Update local instance
  //   this.dashboards.splice(
  //     this.dashboards.findIndex((d) => d.OID === dashboard.OID),
  //     1
  //   );
  //   // Update server, if active dashboard has previously been saved.
  //   if (this._activeDashboard.OID) {
  //     this.homeService.deleteDashboard(this._activeDashboard.OID).subscribe();
  //   }
  //   // Set active dashboard to first in list
  //   this.dashboards[0].Active = true;
  //   this.activeDashboard = this.dashboards[0];
  // }

  // /** saveActiveDashboard - Saves Active Dashboard */
  // public saveActiveDashboard(): void {
  //   // Update server, no wait
  //   this.homeService.setDashboard(this._activeDashboard).subscribe((response) => {
  //     // Reload dashboards to update any new oids and active property values
  //     if (response) {
  //       this.loadDashboardsList();
  //     }
  //   });
  // }

  /** removeWidget - Removes Widget from Dashboard Definition
   * @param MidasGridsterItem is the widget being removed
   */
  public removeWidget(widget: MidasGridsterItem): void {
    this._activeDashboard?.Widgets.splice(this._activeDashboard?.Widgets.indexOf(widget), 1);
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
    // Only show option for Messages Widget if not already in dashboard definition
    if (!this._activeDashboard?.Widgets?.find((widget) => widget.type === 'MessagesWidgetComponent')) {
      result.push({ title: 'Messages', type: 'MessagesWidgetComponent' });
    }
    result.push({ title: 'Rss Feed', type: 'RssWidgetComponent' });
    result.push({ title: 'Indicator Chart', type: 'IndicatorWidgetComponent' });
    result.push({ title: 'Spacer', type: 'WhitespaceWidgetComponent' });
    return result;
  }

  // /** Alphabetize dashboard list for menu (case-insensitive) */
  // private reorderDashboards() {
  //   this.dashboards = from(this.dashboards)
  //     .orderBy((d) => d.Title.toUpperCase())
  //     .toArray();
  // }
}
