import { Injectable } from '@angular/core';
import { GridsterConfig, GridsterItem, GridsterItemComponentInterface } from 'angular-gridster2/public_api';
// import { UIUXDashboardsDashboard, UIUXDashboardsDashboardWidget } from 'projects/cm-midas-api';
import { AuthenticationService, HomeService } from 'src/app/cm-services/public-api';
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
  /** Constructor for current instance
   * @param authenticationService is the service that manages authentication
   * @param homeService is the service that handles HTTP calls for the home page
   */
  constructor(
    private authenticationService: AuthenticationService,
    private homeService: HomeService,
    private storageService: LocalStorageService
  ) {}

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
    result.push({ title: 'Rss Feed', type: 'RssWidgetComponent' });
    return result;
  }
}
