import {
  AfterViewInit,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AuthenticationService, OpenitemsService, PatientService } from 'src/cm-services/public-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { MidasUser } from 'src/cm-model/user';
import { SymplBindingModule } from '@symplr-ux/alloy-ng';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { map, Subscription } from 'rxjs';
import { GridsterConfig, GridsterComponent, GridsterItemComponent, GridsterItem } from 'angular-gridster2';
import { AppComponent } from 'src/cm-app/app/app.component';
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
  imports: [SymplBindingModule, HeaderComponent, GridsterComponent, GridsterItemComponent],
})
export class DashboardComponent
  extends OpenComponent<DashboardStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  /** object containing user information and preferences */
  midasUser: MidasUser;
  // Dashboard Title
  title: string = 'Dashboard Management';

  /** isInquiryMode is a boolean to determine if we're in inquiry mode or not */
  isInquiryMode: boolean = this.route.snapshot.paramMap.get('FunctionCode') === null ? true : false;

  public sidebarEnabled: boolean = false;

  private subscription: Subscription;

  /** Gridster Properties */
  public options: GridsterConfig;
  public dashboard: Array<GridsterItem>;

  static itemChange(item, itemComponent) {
    console.info('itemChanged', item, itemComponent);
  }

  static itemResize(item, itemComponent) {
    console.info('itemResized', item, itemComponent);
  }

  @ViewChild('modalEditDashboard', { static: false })
  // eslint-disable-next-line no-undef
  modalRefEditDashboard!: ElementRef<HTMLSymplModalElement>;

  @ViewChild('modalRemoveDashboard', { static: false })
  // eslint-disable-next-line no-undef
  modalRefRemoveDashboard!: ElementRef<HTMLSymplModalElement>;

  @ViewChild('modalAddWidget', { static: false })
  // eslint-disable-next-line no-undef
  modalRefAddWidget!: ElementRef<HTMLSymplModalElement>;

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
    if (!this.isInquiryMode && this.midasUser?.SessionID) {
      this.initializePageTracking({ functionCode });
    }

    this.options = {
      itemChangeCallback: AppComponent.itemChange,
      itemResizeCallback: AppComponent.itemResize,
    };

    this.dashboard = [
      { cols: 2, rows: 1, y: 0, x: 0 },
      { cols: 2, rows: 2, y: 0, x: 2 },
    ];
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
    if (!this.isInquiryMode && this.authenticationService.getUser()) {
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

  toggleDashboardSidebar() {
    this.dashboardService.setDashboardSidebarStatus(!this.sidebarEnabled);
    this.authenticationService.setSideBarState(this.sidebarEnabled, true);
  }

  changedOptions() {
    this.options.api.optionsChanged();
  }

  removeItem(item) {
    this.dashboard.splice(this.dashboard.indexOf(item), 1);
  }

  addItem() {
    this.dashboard.push({
      x: 0,
      y: 0,
      rows: 0,
      cols: 0,
    });
  }

  /** Edit Dashboard Modal Methods */
  openModalEditDashboard() {
    console.log('openModalEditDashboard: ' + this.dashboardService.selectedDashboard?.Name);
    this.modalRefEditDashboard.nativeElement.open();
  }

  cancelModalEditDashboard() {
    console.log('cancelModalEditDashboard');
    this.modalRefEditDashboard.nativeElement.close();
  }

  confirmModalEditDashboard() {
    console.log('confirmModalEditDashboard');
  }

  /** Remove Dashboard Modal Methods */
  openModalRemoveDashboard() {
    console.log('openModalRemoveDashboard');
    this.modalRefRemoveDashboard.nativeElement.open();
  }

  cancelModalRemoveDashboard() {
    console.log('cancelModalRemoveDashboard');
    this.modalRefRemoveDashboard.nativeElement.close();
  }

  confirmModalRemoveDashboard() {
    console.log('confirmModalRemoveDashboard');
  }

  /** Add Widget Modal Methods */
  openModalAddWidget() {
    console.log('openModalAddWidget');
    this.modalRefAddWidget.nativeElement.open();
  }

  cancelModalAddWidget() {
    console.log('cancelModalAddWidget');
    this.modalRefAddWidget.nativeElement.close();
  }

  confirmModalAddWidget() {
    console.log('confirmModalAddWidget');
  }
}
