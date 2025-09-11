import { Injectable } from '@angular/core';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { GridsterConfig, GridsterItem, GridsterItemComponentInterface } from 'angular-gridster2/public_api';
import { BehaviorSubject, Observable } from 'rxjs';
import { ISymplListOption } from 'src/cm-case-management/concurrent-review-history/concurrent-review-history.component';
import { AuthenticationService } from 'src/cm-services/public-api';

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
  showDashboardSidebar = new BehaviorSubject<boolean>(false);
  listDashboards: ISymplListOption[] = this.getDashboardList();

  /** Constructor for current instance
   * @param authenticationService is the service that manages authentication
   */
  constructor(private authenticationService: AuthenticationService) {}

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

  getDashboardSidebarStatus(): Observable<boolean> {
    return this.showDashboardSidebar.asObservable();
  }

  setDashboardSidebarStatus(state: boolean): void {
    this.showDashboardSidebar.next(state);
  }

  addDashboard() {
    console.log('addDashboard');
  }

  /** getDashboardList returns the list of all dashboards
   * @returns dashboardList
   */
  getDashboardList(): ISymplListOption[] {
    const list = [
      {
        key: 0,
        text: 'Test Dashboard 1',
        secondaryText: 'Single line description',
        icon: '',
      },
      {
        key: 1,
        text: 'Test Dashboard 2',
        secondaryText:
          'A much longer description to show how the various screens may wrap text (e.g. Monitors key quality metrics such as patient outcomes, safety incidents, and compliance rates to ensure high standards of care are maintained across healthcare services.)',
        icon: '',
      },
      {
        key: 3,
        text: 'Test Dashboard 3',
        secondaryText: 'This should not be shown in user list.',
        icon: '',
      },
    ];
    return list;
  }

  /** getDashboardList returns the list of dashboards the user has assigned
   * @returns dashboardList
   */
  getDashboardListUser(): ISymplDropdownOption[] {
    const list = [
      {
        key: '0',
        text: 'Test Dashboard 1',
      },
      {
        key: '1',
        text: 'Test Dashboard 2',
      },
    ];
    return list;
  }
}
