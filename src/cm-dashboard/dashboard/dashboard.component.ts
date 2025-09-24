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
import { AuthenticationService, OpenitemsService, PatientService, DictionaryService } from 'src/cm-services/public-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { MidasUser } from 'src/cm-model/user';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { map, Subscription } from 'rxjs';
import { GridsterConfig, GridsterComponent, GridsterItemComponent, GridsterItem } from 'angular-gridster2';
import { AppComponent } from 'src/cm-app/app/app.component';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { Dictionary, DictLookupParameters, MidasFunctions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { HeaderComponent } from '../header/header.component';
import { FooterComponent } from '../footer/footer.component';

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
  imports: [
    AlloyFormsModule,
    HeaderComponent,
    FooterComponent,
    ReactiveFormsModule,
    GridsterComponent,
    GridsterItemComponent,
  ],
})
export class DashboardComponent
  extends OpenComponent<DashboardStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  public validationError = Utilities.validationError;

  /** object containing user information and preferences */
  midasUser: MidasUser;

  /** store lists for modal lookups */
  public facilityList: ISymplDropdownOption[] = [];
  public indicatorList: ISymplDropdownOption[] = [];

  // Dashboard Title
  title: string = 'Dashboard Management';

  /** isInquiryMode is a boolean to determine if we're in inquiry mode or not */
  isInquiryMode: boolean = this.route.snapshot.paramMap.get('FunctionCode') === null ? true : false;

  public sidebarEnabled: boolean = false;

  private subscription: Subscription;

  /** Gridster Properties */
  public dashboardOptions: GridsterConfig;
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

  // Initialize Edit Details Form
  formEditDetails = this.fb.group({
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

  // Initialize Add Widget  Form
  formAddWidget = this.fb.group({
    title: ['', [Validators.required, this.customValidators.noInvalidCacheCharacters()]],
    indicators: ['', [Validators.required]],
    facilities: ['', [Validators.required]],
    chartType: ['', [Validators.required]],
    chartTheme: ['', [Validators.required]],
    trend: ['', [Validators.required]],
    period: ['', [Validators.required]],
  });

  /**
   * Creates an instance of TokenAuthenticationComponent.
   * @param modalService is the service handling modal pop-ups
   * @param router to access current Router
   * @param route to access current ActivatedRoute.
   * @param authenticationService service to control the business logic for the token validation.
   * @param patientService is the patient service
   * @param openItemsService is the Open Items service
   * @param dasboardService is the Dashboard service
   * @param fb is the Form Builder
   * @param customValidators is the class that contains custom Care Management Validators for reference by the Form Builder
   * @param dictionaryService is the dictionary service
   */
  constructor(
    protected modalService: BsModalService,
    protected router: Router,
    private route: ActivatedRoute,
    private authenticationService: AuthenticationService,
    protected patientService: PatientService,
    protected openItemsService: OpenitemsService,
    public dashboardService: DashboardService,
    private fb: FormBuilder,
    protected customValidators: CMValidators,
    private dictionaryService: DictionaryService
  ) {
    super(openItemsService, modalService, router);
  }

  /** custom label for Trend field */
  public labelTrend: SymplLabelData = {
    text: 'Trend',
    icon: 'si-info',
    hoverText: 'Click for details',
  };

  /** on init */
  ngOnInit() {
    this.dashboardOptions = this.dashboardService.getDashboardOptions(this.isInquiryMode);

    this.midasUser = this.authenticationService.getUser();
    const functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    // clear patient
    this.patientService.clearPatient();
    // Set up to properly call initializePageTracking
    if (!this.isInquiryMode && this.midasUser?.SessionID) {
      this.initializePageTracking({ functionCode });
    }

    // set list options for modals
    this.setFacilityList();
    this.setIndicatorList();

    this.dashboardOptions = {
      itemChangeCallback: AppComponent.itemChange,
      itemResizeCallback: AppComponent.itemResize,
    };

    // Temporary dashboard definition for Gridster example only
    this.dashboard = [
      { cols: 2, rows: 1, y: 0, x: 0 },
      { cols: 2, rows: 2, y: 0, x: 2 },
    ];

    if (!this.isInquiryMode) {
      this.dashboardService?.setDashboardSidebarStatus(true);
      this.authenticationService.setSideBarState(true, true);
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
        this.cancelForm();
      }
    });
  }

  toggleDashboardSidebar() {
    this.dashboardService.setDashboardSidebarStatus(!this.sidebarEnabled);
    this.authenticationService.setSideBarState(this.sidebarEnabled, true);
  }

  changedOptions() {
    this.dashboardOptions.api.optionsChanged();
  }

  removeItem(item) {
    this.dashboard.splice(this.dashboard.indexOf(item), 1);
  }

  // Temporary dashboard definition for Gridster example only
  addItem() {
    this.dashboard.push({
      x: 0,
      y: 0,
      rows: 0,
      cols: 0,
    });
  }

  /** cancelForm is called when closing the module from the pill or clicking 'Cancel' button. */
  cancelForm() {
    // TODO: Check for unsaved changes in selected dashboard
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  /** saveForm is called when clicking 'Save' or 'Save & close' buttons */
  saveForm(closeForm: boolean = false) {
    this.saveSelectedDashboard(closeForm);
  }

  saveSelectedDashboard(closeForm: boolean = false) {
    // Set dashboard
    this.subSink.sink = this.dashboardService
      .setDashboard(this.dashboardService.selectedDashboard)
      .subscribe((response) => {
        if (response) {
          // Refresh dashboard list
          this.dashboardService.updateDashboardList();
        }
      });
    // Save & Close clicked
    if (closeForm) {
      this.cancelForm();
    }
  }

  /** EDIT DASHBOARD MODAL Methods */
  /** opens Edit Dashboard modal and sets form values */
  modalOpenEditDashboard() {
    //Add selected dashboard details to form
    this.formEditDetails.setValue({
      name: this.dashboardService.selectedDashboard?.Name,
      description: this.dashboardService.selectedDashboard?.Title,
    });
    this.modalRefEditDashboard.nativeElement.open();
  }

  /** closes Edit Dashboard modal */
  modalCancelEditDashboard() {
    this.modalRefEditDashboard.nativeElement.close();
  }

  /** updates selected dashboard given new form values */
  modalConfirmEditDashboard() {
    // Update Dashboard Details
    this.dashboardService.selectedDashboard.Name = this.formEditDetails.value.name;
    this.dashboardService.selectedDashboard.Title = this.formEditDetails.value.description;
    // Set dashboard
    this.saveSelectedDashboard();
    // Close modal
    this.modalRefEditDashboard.nativeElement.close();
  }

  /** REMOVE DASHBOARD MODAL Methods */
  /** opens Remove Dashboard modal */
  modalOpenRemoveDashboard() {
    this.modalRefRemoveDashboard.nativeElement.open();
  }

  /** closes Remove Dashboard modal */
  modalCancelRemoveDashboard() {
    this.modalRefRemoveDashboard.nativeElement.close();
  }

  /** deletes selected dashboard */
  modalConfirmRemoveDashboard() {
    const dashboard = this.dashboardService.selectedDashboard;
    // Set dashboard
    this.subSink.sink = this.dashboardService.deleteDashboard(dashboard.ID).subscribe((response) => {
      if (response) {
        // Refresh dashboard list
        this.dashboardService.updateDashboardList();
        // pre-select first dashboard for user
        this.dashboardService.loadDashboard(Number(this.dashboardService.dashboardList[0]?.key));
        // Close modal
        this.modalRefRemoveDashboard.nativeElement.close();
      }
    });
  }

  /** ADD WIDGET MODAL Methods */
  /** opens Add Widget modal */
  modalOpenAddWidget() {
    this.modalRefAddWidget.nativeElement.open();
  }

  /** closes Add Widget modal */
  modalCancelAddWidget() {
    this.formAddWidget.reset();
    this.modalRefAddWidget.nativeElement.close();
  }

  /** adds widget to selected dashboard */
  modalConfirmAddWidget() {
    console.log('modalConfirmAddWidget');
  }

  //* Maps Facility Dictionary result into symplr list options */
  setFacilityList() {
    this.subSink.sink = this.dictionaryService
      .getDictionary(DictionaryEnum.Facilities, {}, false)
      .subscribe((response) => {
        if (response) {
          this.facilityList = response.Results.Dict.map((item) => {
            const db = {
              key: item.OID,
              text: item.DisplayValue,
            };
            return db;
          });
        }
      });
  }

  //* Maps SmarTrack Rules Dictionary (filtered for indicators) result into symplr list options */
  setIndicatorList() {
    this.subSink.sink = this.dictionaryService
      .getDictionary(DictionaryEnum.SmarTrackRules, { FunctionCode: MidasFunctions.STDF }, false)
      .subscribe((response) => {
        if (response) {
          this.indicatorList = response.Results.Dict.map((item) => {
            const db = {
              key: item.OID,
              text: item.DisplayValue,
            };
            return db;
          });
        }
      });
  }

  test(dictNum: Dictionary, addlParameters: DictLookupParameters = {}, paging: boolean = true) {
    let list: ISymplDropdownOption[] = [];
    this.subSink.sink = this.dictionaryService.getDictionary(dictNum, addlParameters, paging).subscribe((response) => {
      if (response) {
        list = response.Results.Dict.map((item) => {
          const db = {
            key: item.OID,
            text: item.DisplayValue,
          };
          return db;
        });
        return list;
      }
    });
  }
}
