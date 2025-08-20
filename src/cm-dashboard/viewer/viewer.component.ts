import { Component, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { SymplBindingModule } from '@symplr-ux/alloy-ng';
import { DxDashboardControlModule } from 'devexpress-dashboard-angular';

@Component({
  selector: 'cm-dashboard-viewer',
  standalone: true,
  imports: [SymplBindingModule, DxDashboardControlModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './viewer.component.html',
  styleUrl: './viewer.component.scss',
})
export class DashboardViewerComponent {
  /** Dashboard List */
  dashboardList: ISymplDropdownOption[] = this.getDashboardList();
  /** Selected Dashboard */
  selectedDashboardOID: number = 0;

  dashboardEndpoint: string = 'https://localhost:7283/api/dashboard';
  workingMode: string = 'Viewer'; // default

  /** getDashboardList returns the list of dashboards the user has assigned
   * @returns dashboardList
   */
  getDashboardList(): ISymplDropdownOption[] {
    const list = [
      {
        key: '1',
        text: 'Dashboard 1',
      },
      {
        key: '2',
        text: 'Dashboard 2',
      },
    ];
    return list;
  }

  /**Load selected dashboard */
  protected loadDashboard(event) {
    const id = event.detail;
    this.selectedDashboardOID = id - 1;
  }
}
