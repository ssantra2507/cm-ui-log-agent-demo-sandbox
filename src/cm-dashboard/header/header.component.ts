import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, ElementRef, ViewChild, Output } from '@angular/core';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { HelpService } from 'src/cm-help/service/help.service';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { AuthenticationService } from 'src/cm-services/public-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { Utilities } from 'src/cm-core/classes/utilities';
import { Dashboard } from 'projects/cm-midas-api';

@Component({
  selector: 'cm-app-header',
  standalone: true,
  imports: [AlloyFormsModule, ReactiveFormsModule, CommonModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent extends CleanUpComponent {
  @Output() toggleSidebarEvent = new EventEmitter();

  public validationError = Utilities.validationError;

  items = [
    {
      key: '1',
      text: 'Help',
      icon: 'si-help-circle',
      label: 'help',
    },
    {
      key: '2',
      text: this.getDashboardMenuText(),
      icon: 'si-layout-dashboard',
      label: 'dashboards',
    },
  ];

  @ViewChild('modalAddDashboard', { static: false })
  // eslint-disable-next-line no-undef
  modalRef!: ElementRef<HTMLSymplModalElement>;

  // Initialize Add Dashboard Form
  formAddDashboard = this.fb.group({
    name: [
      '',
      [
        Validators.required,
        this.customValidators.noDuplicateDashboardName(this.dashboardService),
        this.customValidators.noInvalidCacheCharacters(),
      ],
    ],
    description: [
      '',
      [Validators.required, Validators.maxLength(255), this.customValidators.noInvalidCacheCharacters()],
    ],
  });

  constructor(
    protected helpService: HelpService,
    protected authenticationService: AuthenticationService,
    protected dashboardService: DashboardService,
    public fb: FormBuilder,
    protected customValidators: CMValidators
  ) {
    super();
  }

  /** ADD DASHBOARD MODAL Methods */
  /** opens Add Dashboard Modal */
  modalOpenAddDashboard() {
    this.modalRef.nativeElement.open();
  }

  /** closes Add Dashboard Modal */
  modalCancelAddDashboard() {
    this.modalRef.nativeElement.close();
  }

  /** adds new dashboard given form values */
  modalConfirmAddDashboard() {
    const dashboard: Dashboard = {};
    // Update Dashboard Details
    dashboard.ID = 0;
    dashboard.Name = this.formAddDashboard.value.name;
    dashboard.Title = this.formAddDashboard.value.description;
    dashboard.Widgets = [];
    // Set dashboard
    this.subSink.sink = this.dashboardService.setDashboard(dashboard).subscribe((response) => {
      if (response) {
        // Refresh dashboard list
        this.dashboardService.updateDashboardList();
        // Update selected dashboard
        this.dashboardService.loadDashboard(response);
        // Close modal
        this.modalRef.nativeElement.close();
      }
    });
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
      // Loads Help Documentation
      this.helpService?.loadHelpDocument('');
    } else if (event?.detail === '2') {
      // Toggle side bar
      this.toggleSidebarEvent.emit();
    } else {
      /* do nothing, something went wrong */
    }
  }
}
