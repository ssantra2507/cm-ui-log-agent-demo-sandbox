import { AfterViewInit, Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { MidasUser } from 'src/cm-model/user';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { SymplBindingModule } from '@symplr-ux/alloy-ng';
import { DxDashboardControlModule } from 'devexpress-dashboard-angular';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { map, Subscription } from 'rxjs';
import { HeaderComponent } from '../header/header.component';

export interface DashboardStorageEntity extends PillEntity {
  Title: string;
}

/** Dashboard Editor Component */
@Component({
  selector: 'cm-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  standalone: true,
  imports: [SymplBindingModule, DxDashboardControlModule, HeaderComponent],
})
export class DashboardComponent
  extends OpenComponent<DashboardStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  /** object containing user information and preferences */
  midasUser: MidasUser;
  // Dashboard Title
  title: string = 'Dashboard Management';
  /** Dashboard User List */
  listUserDashboards: ISymplDropdownOption[] = this.dashboardService.getDashboardListUser();
  /** Selected Dashboard */
  selectedDashboardOID: number = 0;
  /** Dashboard check */
  hasDashboards: boolean = false;

  /** Properties for DevExpress components */
  dashboardEndpoint: string = 'https://localhost:7283/api/dashboard';
  workingMode: string = this.route.snapshot.paramMap.get('FunctionCode') === null ? 'Viewer' : '';

  public sidebarEnabled: boolean = false;

  private subscription: Subscription;

  /**
   * Creates an instance of TokenAuthenticationComponent.
   * @param modalService is the service handling modal pop-ups
   * @param router to access current Router
   * @param route to access current ActivatedRoute.
   * @param authenticationService service to control the business logic for the token validation.
   * @param patientService is the patient service
   * @param openItemsService is the Open Items service
   * @param dasboardService is the Dashboard service
   */
  constructor(
    protected modalService: BsModalService,
    protected router: Router,
    private route: ActivatedRoute,
    private authenticationService: AuthenticationService,
    protected patientService: PatientService,
    protected openItemsService: OpenitemsService,
    public dashboardService: DashboardService
  ) {
    super(openItemsService, modalService, router);
  }
  /** on init */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();
    const functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    // clear patient
    this.patientService.clearPatient();
    // Set up to properly call initializePageTracking
    if (this.workingMode !== 'Viewer' && this.midasUser?.SessionID) {
      this.initializePageTracking({ functionCode });
    }
  }

  ngAfterViewInit() {
    setTimeout(() => {
      if (this.sidebarEnabled) {
        this.dashboardService.setDashboardSidebarStatus(true);
      }
      this.registerForSidebarDashboard();
    }, 0);
  }

  /** ngOnDestroy - Destroy current instance */
  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
    this.dashboardService.setDashboardSidebarStatus(false);

    // Store data in session to restore when coming back to this page, unless logging out.
    if (this.workingMode !== 'Viewer' && this.authenticationService.getUser()) {
      this.saveDataToSessionStorage();
    }

    // Remove patient from patient service
    this.patientService.clearPatient();

    // Hide Modals
    this.closeAllModals();

    super.ngOnDestroy();
  }

  public registerForSidebarDashboard() {
    this.subSink.sink = this.dashboardService
      .getDashboardSidebarStatus()
      .pipe(
        map((status: boolean) => {
          this.sidebarEnabled = status;
        })
      )
      .subscribe();
  }

  protected getDataToStore(): string | DashboardStorageEntity {
    return {
      Title: this.title,
    };
  }

  /** initializePageTracking is used to update open items tabs, gather data from session, and set up local variables
   * @params parameters - JSON object of parameters from URL.
   */
  initializePageTracking(parameters) {
    const route = '/dashboards/' + parameters.functionCode;
    const pillParams = {
      Name: this.title,
      Description: '',
      Route: route,
      componentKey: parameters.functionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title;
      }
    } else {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
  }

  /** closeForm is called when closing the worklist from the pill. */
  closeForm() {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  /**Load selected dashboard */
  protected loadDashboard(event) {
    this.selectedDashboardOID = event.detail;
  }

  toggleDashboardSidebar() {
    this.dashboardService.setDashboardSidebarStatus(!this.sidebarEnabled);
    this.authenticationService.setSideBarState(this.sidebarEnabled, true);
  }
}
