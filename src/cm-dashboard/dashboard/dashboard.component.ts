import {
  AfterViewInit,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import {
  AuthenticationService,
  OpenitemsService,
  PatientService,
  CoreService,
  DictionaryService,
} from 'src/cm-services/public-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { MidasUser } from 'src/cm-model/user';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { DashboardService, MidasGridsterItem } from 'src/cm-services/app/dashboard.service';
import { map, Subscription } from 'rxjs';
import { GridsterConfig, GridsterComponent, GridsterItemComponent, GridsterItem } from 'angular-gridster2';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { Dashboard, DictItem, DictTerm, MidasFunctions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { SmarTrackCompileTrend } from 'projects/cm-midas-api';
import { PredefinedPeriods } from 'projects/cm-midas-api';
import { HeaderComponent } from '../header/header.component';
import { FooterComponent } from '../footer/footer.component';
import { DynamicWidgetComponent } from './widgets/dynamicwidget.component';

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
    CommonModule,
    GridsterComponent,
    GridsterItemComponent,
    DynamicWidgetComponent,
  ],
})
export class DashboardComponent
  extends OpenComponent<DashboardStorageEntity>
  implements OnInit, OnDestroy, AfterViewInit
{
  private subscription: Subscription;
  public validationError = Utilities.validationError;

  /** object containing user information and preferences */
  midasUser: MidasUser;

  /** store lists for modal lookups */
  public facilityList: ISymplDropdownOption[] = [];
  public indicatorList: ISymplDropdownOption[] = [];

  // Dashboard Title
  title: string = 'Dashboard Management';

  public sidebarEnabled: boolean = false;

  /** Gridster Properties */
  public dashboardOptions: GridsterConfig;

  public resizeEvent: EventEmitter<GridsterItem> = new EventEmitter<GridsterItem>();

  @ViewChild('modalEditDashboard', { static: false })
  // eslint-disable-next-line no-undef
  modalRefEditDashboard!: ElementRef<HTMLSymplModalElement>;

  @ViewChild('modalRemoveDashboard', { static: false })
  // eslint-disable-next-line no-undef
  modalRefRemoveDashboard!: ElementRef<HTMLSymplModalElement>;

  @ViewChild('modalWidgetDefinition', { static: false })
  // eslint-disable-next-line no-undef
  modalRefWidgetDefinition!: ElementRef<HTMLSymplModalElement>;

  @ViewChild('modalUnsavedChanges', { static: false })
  // eslint-disable-next-line no-undef
  modalRefUnsavedChanges!: ElementRef<HTMLSymplModalElement>;

  @ViewChild('modalAddDashboard', { static: false })
  // eslint-disable-next-line no-undef
  modalRefAddDashboard!: ElementRef<HTMLSymplModalElement>;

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
  formWidgetDefinition = this.fb.group({
    title: ['', [Validators.required, this.customValidators.noInvalidCacheCharacters()]],
    indicators: new FormControl<string | string[]>('', [Validators.required]),
    facilities: new FormControl<string | string[]>('', [Validators.required]),
    chartType: ['', [Validators.required]],
    chartTheme: ['', [Validators.required]],
    trend: ['', [Validators.required]],
    period: ['', [Validators.required]],
  });

  // Active Widget being edited, if applicable
  activeWidgetIndex: number = null;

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
   * @param coreService is the core service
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
    private coreService: CoreService,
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
    //console.log('selectedDashboard: ', this.dashboardService.selectedDashboard);
    this.midasUser = this.authenticationService.getUser();

    const functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.dashboardService.isReadOnly = functionCode === null ? true : false;
    this.dashboardOptions = this.dashboardService.getDashboardOptions(this.dashboardService.isReadOnly);

    this.dashboardOptions.itemResizeCallback = (item) => {
      this.resizeEvent.emit(item);
    };

    this.dashboardOptions.itemRemovedCallback = () => {
      setTimeout(() => {
        let elements = document.body.getElementsByTagName('gridster-preview');
        if (elements?.length > 0) {
          elements[0].remove(); //this is workaround of bug in gridster to display "preview" when widget removed.
          //May cause issues in other places but did not see any so far.
        }
      }, 50);
    };

    this.subSink.sink = this.authenticationService.sideBarVisibilityChanged.subscribe(() => {
      if (this.dashboardOptions?.api?.resize) {
        this.dashboardOptions.api.resize();
      }
    });

    this.subSink.sink = this.dashboardService.selectedDashboardChanged.subscribe(() => {
      if (this.dashboardOptions?.api?.resize) {
        this.dashboardOptions.api.resize();
      }
    });

    // Subscribe to Edit Widget Subject to identify when Edit Widget Settings icon clicked in widget component(s)
    this.subSink.sink = this.dashboardService.selectedWidget$.subscribe((widget) => {
      this.modalOpenWidgetDefinition(widget);
    });

    // Subscribe to Change Dashboard Subject to identify when an attempt to change dashboard is executed
    //  in order to determine Unsaved Changes to currently selected dashboard
    this.subSink.sink = this.dashboardService.changeDashboardOid$.subscribe((changedDashboardOid) => {
      if (changedDashboardOid) {
        this.modalRefUnsavedChanges.nativeElement.open();
      }
    });

    if (this.dashboardOptions?.api?.optionsChanged) {
      this.dashboardOptions.api.optionsChanged();
    }

    // clear patient
    this.patientService.clearPatient();
    // Set up to properly call initializePageTracking
    if (!this.dashboardService.isReadOnly && this.midasUser?.SessionID) {
      this.initializePageTracking({ functionCode });
    }

    // set list options for modals
    this.setFacilityList();
    this.setIndicatorList();

    if (!this.dashboardService.isReadOnly) {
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

    this.dashboardOptions.itemResizeCallback = null;

    // Store data in session to restore when coming back to this page, unless logging out.
    if (!this.dashboardService.isReadOnly && this.authenticationService.getUser()) {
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
      console.log(event);
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  // HEADER CALL BACK METHODS
  /** toggleDashboardSidebar shows/hides the dashboard list from sidebar component */
  toggleDashboardSidebar() {
    this.dashboardService.setDashboardSidebarStatus(!this.sidebarEnabled);
    this.authenticationService.setSideBarState(this.sidebarEnabled, true);
  }
  /** addDashboard is called from header component */
  addDashboard() {
    this.modalOpenAddDashboard();
  }

  /** ADD DASHBOARD MODAL Methods */
  /** opens Add Dashboard Modal */
  modalOpenAddDashboard() {
    // Notify to change dashboard
    this.dashboardService.changeDashboard(0);
    // Check if current selected dashboard is dirty
    if (this.dashboardService.isDashboardDirty) {
      this.modalRefUnsavedChanges.nativeElement.open();
    } else {
      this.modalRefAddDashboard.nativeElement.open();
    }
  }
  /** closes Add Dashboard Modal */
  modalCancelAddDashboard() {
    this.modalRefAddDashboard.nativeElement.close();
  }
  /** adds new dashboard given form values */
  modalConfirmAddDashboard() {
    const dashboard: Dashboard = {};
    // Update Dashboard Details
    dashboard.ID = 0;
    dashboard.Name = this.formAddDashboard.value.name;
    dashboard.Title = this.formAddDashboard.value.description;
    dashboard.Widgets = [];
    // Save dashboard
    this.dashboardService.saveDashboard(dashboard);
    // Close modal
    this.modalRefAddDashboard.nativeElement.close();
  }

  // FOOTER CALL BACK METHODS
  /** cancelForm is called when closing the module from the pill or clicking 'Cancel' button.
   * @param closeForm determines if module should force close
   */
  cancelForm(closeForm: boolean = false) {
    // Handle unsaved changes if form is dirty
    if (this.dashboardService.isDashboardDirty && !closeForm) {
      this.modalRefUnsavedChanges.nativeElement.open();
    } else {
      this.purgeSelf();
      this.router.navigate([this.getReturnRoute()]);
    }
  }
  /** saveForm is called when clicking 'Save' or 'Save & close' buttons
   * @param closeForm determines if module should close after save
   */
  saveForm(closeForm: boolean = false) {
    this.dashboardService.saveDashboard();
    // Save & Close clicked
    if (closeForm) {
      this.cancelForm(true);
    }
  }

  /** UNSAVED CHANGES MODAL Methods */
  /** closes Unsaved Changes modal */
  modalCancelUnsavedChanges() {
    const newDashboardOid = this.dashboardService.changeDashboardOid?.getValue();
    // If opened via sidebar component, reset selectedKey from list
    if (newDashboardOid) {
      this.dashboardService.resetSidebarDashboardList();
    }
    // Reset change dashboard notification
    this.dashboardService.changeDashboard(null);
    this.modalRefUnsavedChanges.nativeElement.close();
  }
  /** discards changes from Unsaved Changes modal */
  modalDiscardUnsavedChanges() {
    const newDashboardOid = this.dashboardService.changeDashboardOid?.getValue();
    // If opened via dashboard footer component, discard changes to selected dashboard and close module
    if (newDashboardOid === null) {
      this.cancelForm(true);
    } // If opened via Add Dashboard modal, continue to open Add Dashboard modal only
    else if (newDashboardOid === 0) {
      this.dashboardService.changeDashboard(null);
      this.modalRefAddDashboard.nativeElement.open();
    } // Otherwise, opened via sidebar component so load new dashboard
    else {
      this.dashboardService.loadDashboard(newDashboardOid);
    }
    this.modalRefUnsavedChanges.nativeElement.close();
  }
  /** confirms save Unsaved Changes modal */
  modalConfirmUnsavedChanges() {
    const newDashboardOid = this.dashboardService.changeDashboardOid?.getValue();
    // If opened via dashboard footer component, save changes to selected dashboard and close module
    if (newDashboardOid === null) {
      this.saveForm(true);
    } // If opened via Add Dashboard modal, save current dashboard and open Add Dashboard modal
    else if (newDashboardOid === 0) {
      this.saveForm(false);
      this.modalRefAddDashboard.nativeElement.open();
    } // Otherwise, opened via sidebar component so save selected dashboard and then load new dashboard
    else {
      this.saveForm(false);
      this.dashboardService.loadDashboard(newDashboardOid);
    }
    this.modalRefUnsavedChanges.nativeElement.close();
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
    this.dashboardService.saveDashboard();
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

  /** WIDGET DEFINITION MODAL Methods */
  /** opens Widget Definition modal */
  modalOpenWidgetDefinition(widget: SmarTrackCompile = null) {
    if (widget) {
      //set active widget index for use in adding/editing
      this.activeWidgetIndex = this.dashboardService.selectedDashboard?.Widgets?.findIndex(
        (w) => w.options === JSON.stringify(widget)
      );

      this.formWidgetDefinition.setValue({
        title: widget.chartTitle,
        indicators: this.getDropdownValues(widget.Indicators),
        facilities: this.getDropdownValues(widget.Facilities?.Facilities),
        chartType: widget.chartType,
        chartTheme: widget.chartTheme,
        trend: widget.Trend,
        period: widget.predefinedPeriod,
      });
    } else {
      this.activeWidgetIndex = null;
      this.formWidgetDefinition.reset();
    }
    this.modalRefWidgetDefinition.nativeElement.open();
  }
  /** closes Widget Definition modal */
  modalCancelWidgetDefinition() {
    this.formWidgetDefinition.reset();
    this.modalRefWidgetDefinition.nativeElement.close();
  }
  /** adds/updates widget to selected dashboard */
  modalConfirmWidgetDefinition() {
    // Define Indicator Widget based on form values
    const indicatorWidget: SmarTrackCompile = {};

    indicatorWidget.Indicators = [];
    for (let indicator of this.formWidgetDefinition.value.indicators) {
      const ind: DictItem = {};
      ind.OID = Number(indicator);
      ind.Name = this.indicatorList.find((d) => d.key === indicator)?.text;
      ind.Code = 'string';
      // Get Dictionary Item and set into widget
      indicatorWidget.Indicators.push(ind);
    }

    indicatorWidget.Facilities = { Facilities: [] };
    for (let facility of this.formWidgetDefinition.value.facilities) {
      const fac: DictItem = {};
      fac.OID = Number(facility);
      fac.Name = this.facilityList.find((d) => d.key === facility)?.text;
      fac.Code = 'string';
      // Get Dictionary Item and set into widget
      indicatorWidget.Facilities.Facilities.push(fac);
    }

    indicatorWidget.Facilities.AllFacilities = indicatorWidget.Facilities.Facilities.length === 0;

    indicatorWidget.chartTitle = this.formWidgetDefinition.value.title;
    indicatorWidget.chartType = this.formWidgetDefinition.value.chartType;
    indicatorWidget.chartTheme = this.formWidgetDefinition.value.chartTheme;
    indicatorWidget.Trend = SmarTrackCompileTrend[this.formWidgetDefinition.value.trend];
    indicatorWidget.predefinedPeriod = PredefinedPeriods[this.formWidgetDefinition.value.period];

    //console.log('indicatorWidget: ', indicatorWidget);
    //console.log('json: ', JSON.stringify(indicatorWidget));

    // Initialize widgets if none exist
    if (!this.dashboardService.selectedDashboard.Widgets) {
      this.dashboardService.selectedDashboard.Widgets = [];
    }
    // Define MidasGridsterItem
    const item: MidasGridsterItem = {
      x: 0,
      y: 0,
      cols: 1,
      rows: 1,
      type: 'IndicatorWidgetComponent',
      options: JSON.stringify(indicatorWidget),
    };
    // Push/Update widget into selected dashboard
    if (this.activeWidgetIndex === null) {
      // New widget
      this.dashboardService.selectedDashboard.Widgets.push(item);
    } else {
      // Update previously defined widget
      this.dashboardService.selectedDashboard.Widgets[this.activeWidgetIndex] = item;
    }
    // Set isDashboardDirty
    this.dashboardService.isDashboardDirty = true;
    // Close modal
    this.formWidgetDefinition.reset();
    this.modalRefWidgetDefinition.nativeElement.close();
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
      .getDictionary(
        DictionaryEnum.SmarTrackRules,
        { FunctionCode: MidasFunctions.GIND, Filter: 'IndicatorDefnRules', MaxToReturn: 10000 },
        false
      )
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

  /** Returns symplr Dropdown Alloy component Value[] array from DictTerm[] array */
  getDropdownValues(items: DictTerm[]): string[] {
    const values: string[] = [];
    for (let i of items) {
      values.push(i.OID?.toString());
    }
    return values;
  }
}
