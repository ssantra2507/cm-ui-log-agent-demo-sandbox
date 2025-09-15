import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, ElementRef, ViewChild, Output } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { SymplModalService } from '@symplr-ux/alloy-ng';

@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent extends CleanUpComponent {
  @Output() toggleSidebarEvent = new EventEmitter();
  items = [
    {
      key: '1',
      text: this.getDashboardMenuText(),
      icon: 'si-layout-dashboard',
      label: 'dashboards',
    },
    {
      key: '2',
      text: 'Help',
      icon: 'si-help-circle',
      label: 'help',
    },
  ];

  @ViewChild('modalAddDashboard', { static: false })
  // eslint-disable-next-line no-undef
  modalRef!: ElementRef<HTMLSymplModalElement>;

  constructor(
    protected helpService: HelpService,
    protected authenticationService: AuthenticationService,
    protected dashboardService: DashboardService,
    private symplModalService: SymplModalService
  ) {
    super();
  }

  /** Add Dashboard Modal Methods */
  openModalAddDashboard() {
    console.log('openModalAddDashboard');
    this.modalRef.nativeElement.open();
  }

  cancelModalAddDashboard() {
    console.log('cancelModalAddDashboard');
    this.modalRef.nativeElement.close();
  }

  confirmModalAddDashboard() {
    console.log('confirmModalAddDashboard');
  }

  /** setDashboardMenuText */
  public getDashboardMenuText(): string {
    let text = 'Dashboards';
    if (this.dashboardService.totalDashboards) {
      text = text + ' (' + this.dashboardService.totalDashboards + ')';
    }
    return text;
  }

  /** selected event handler from Tools Menu Items */
  public toolsMenuSelected(event) {
    if (event?.detail === '1') {
      // Toggle side bar
      this.toggleSidebarEvent.emit();
    } else if (event?.detail === '2') {
      // Loads Help Documentation
      this.helpService?.loadHelpDocument('');
    } else {
      /* do nothing, something went wrong */
    }
  }
}
