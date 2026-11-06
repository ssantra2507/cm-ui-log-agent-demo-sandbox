import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  EventEmitter,
  OnDestroy,
  OnInit,
  ViewChild,
  ChangeDetectionStrategy
} from '@angular/core';

import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { AuthenticationService, OpenitemsService, PatientService, DictionaryService } from 'src/cm-services/public-api';
import { LockingService } from 'src/cm-services/public-api';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { MidasUser } from 'src/cm-model/user';
import { AlloyFormsModule } from '@symplr-ux/alloy-ng';
import { DashboardService, MidasGridsterItem } from 'src/cm-services/app/dashboard.service';
import { map, Subscription } from 'rxjs';
import { GridsterConfig, Gridster, GridsterItem, GridsterItemConfig } from 'angular-gridster2';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { ISymplDropdownOption, SymplLabelData } from '@symplr-ux/alloy-components';
import { Dashboard, DictItem, DictTerm, MidasFunctions } from 'projects/cm-midas-api';
import { Utilities } from 'src/cm-core/classes/utilities';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { SmarTrackCompileTrend } from 'projects/cm-midas-api';
import { PredefinedPeriods } from 'projects/cm-midas-api';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { getPalette } from 'devextreme/viz/palette';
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
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [
    AlloyFormsModule,
    HeaderComponent,
    FooterComponent,
    ReactiveFormsModule,
    Gridster,
    GridsterItem,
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

  public resizeEvent: EventEmitter<GridsterItemConfig> = new EventEmitter<GridsterItemConfig>();

  // eslint-disable-next-line no-undef
  @ViewChild('overlayPanelViewers') overlayPanelViewers!: ElementRef<HTMLSymplOverlayPanelElement>;

  // eslint-disable-next-line no-undef
  @ViewChild('overlayPanelMessageBar') overlayPanelMessageBar!: ElementRef<HTMLSymplMessageBarElement>;

  // eslint-disable-next-line no-undef
  @ViewChild('modalDashboardDefinition') modalRefDashboardDefinition!: ElementRef<HTMLSymplModalElement>;

  // eslint-disable-next-line no-undef
  @ViewChild('modalDeleteDashboard') modalRefDeleteDashboard!: ElementRef<HTMLSymplModalElement>;

  // eslint-disable-next-line no-undef
  @ViewChild('modalWidgetDefinition') modalRefWidgetDefinition!: ElementRef<HTMLSymplModalElement>;

  // eslint-disable-next-line no-undef
  @ViewChild('modalUnsavedChanges') modalRefUnsavedChanges!: ElementRef<HTMLSymplModalElement>;

  // eslint-disable-next-line no-undef
  @ViewChild('modalLockedDashboard') modalRefLockedDashboard!: ElementRef<HTMLSymplModalElement>;

  // flag to identify add vs. update within Dashboard Definition form
  newDashboard: boolean = true;

  // Initialize Dashboard Definition Form
  formDashboardDefinition = this.fb.group({
    name: [
      '',
      [
        Validators.required,
        Validators.maxLength(50),
        this.customValidators.noDuplicateDashboardName(this.dashboardService),
        this.customValidators.noInvalidCacheCharacters(),
      ],
    ],
    description: [
      '',
      [Validators.required, Validators.maxLength(225), this.customValidators.noInvalidCacheCharacters()],
    ],
  });

  // Initialize Add Widget Form
  formWidgetDefinition = this.fb.group(
    {
      title: ['', [Validators.required, Validators.maxLength(100), this.customValidators.noInvalidCacheCharacters()]],
      indicators: new FormControl<string | string[]>('', [Validators.required]),
      facilities: new FormControl<string | string[]>(''),
      allFacilitiesSelected: new FormControl({ value: false, disabled: false }, { nonNullable: true }),
      chartType: ['', [Validators.required]],
      chartTheme: ['', [Validators.required]],
      trend: ['', [Validators.required]],
      period: ['', [Validators.required]],
      includeLegend: new FormControl({ value: false, disabled: true }, { nonNullable: true }),
    },
    { validators: this.atLeastOneFacilityValidator }
  );

  // Active Widget being edited, if applicable
  activeWidgetIndex: number = null;
  activeWidget: SmarTrackCompile = null;

  /**
   * Creates an instance of DashboardComponent.
   * @param modalService is the service handling modal pop-ups
   * @param router to access current Router
   * @param route to access current ActivatedRoute.
   * @param authenticationService service to control the business logic for the token validation.
   * @param lockingService is the locking service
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
    private lockingService: LockingService,
    protected patientService: PatientService,
    protected openItemsService: OpenitemsService,
    public dashboardService: DashboardService,
    private fb: FormBuilder,
    protected customValidators: CMValidators,
    private dictionaryService: DictionaryService,
    private changeDetector: ChangeDetectorRef,
    private toastService: ToastNotificationService
  ) {
    super(openItemsService, modalService, router);
  }

  /** custom labels */
  public labelPeriod: SymplLabelData = {
    text: 'Period',
    icon: 'si-info-square',
    hoverText: 'Set the time range for the data shown in your chart.',
  };
  public labelTrend: SymplLabelData = {
    text: 'Trend',
    icon: 'si-info-square',
    hoverText: 'Choose how changes over time are calculated based on the selected period.',
  };
  public labelTheme: SymplLabelData = {
    text: 'Chart theme',
    icon: 'si-info-square',
    hoverText: 'Set the color theme for the data shown in your chart.  Click for color palettes.',
  };

  /** on init */
  ngOnInit() {
    this.midasUser = this.authenticationService.getUser();

    const functionCode = this.route.snapshot.paramMap.get('FunctionCode');
    this.dashboardService.isReadOnly = functionCode === null ? true : false;
    // If switching to Dashboard Management, lock pre-selected dashboard
    if (!this.dashboardService.isReadOnly) {
      this.dashboardService.manageLocks(
        this.dashboardService.selectedDashboardOID,
        this.dashboardService.selectedDashboardOID
      );
    }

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
    // 'newSelectedDashboardOid' input values:
    //   null   = reset for future comparisons
    //   0      = new dashboard (Add new dashboard button clicked) -  unsaved changes called within New Dashboard modal, so not needed here
    //   number = new selected dashboard oid
    this.subSink.sink = this.dashboardService.changeDashboardOid$.subscribe((newSelectedDashboardOid) => {
      if (newSelectedDashboardOid) {
        // Current selected dashboard is dirty
        if (this.dashboardService.isDashboardDirty) {
          // open Unsaved Changes modal
          this.modalRefUnsavedChanges.nativeElement.open();
        } else {
          // Otherwise, load new dashboard
          this.dashboardService.loadDashboard(newSelectedDashboardOid);
        }
      }
    });

    // Subscribe to Lock Object Subject - required to identify a new lock in case user is switching dashboards from within sidebar.
    this.subSink.sink = this.dashboardService.lockObject$.subscribe(() => {
      if (this.dashboardService.isLocked) {
        this.modalOpenLockedDashboard();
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
    // open dashboard sidebar by default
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

    // Set footerItemIndex in service component for use throughout various update methods
    this.dashboardService.footerItemIndex = this.footerItemIndex;

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.title = storedData.Title;
      }
    } else {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    // Monitor closing of pill in order to check for unsaved changes
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.cancelForm();
      }
    });
  }

  /** overrides opencomponent getter inorder to save lockId into session storage  */
  protected get dataLockId(): number {
    return this.dashboardService.lock?.LockID;
  }

  // HEADER CALL BACK METHODS
  /** toggleDashboardSidebar shows/hides the dashboard list from sidebar component */
  toggleDashboardSidebar() {
    this.dashboardService.setDashboardSidebarStatus(!this.sidebarEnabled);
    this.authenticationService.setSideBarState(this.sidebarEnabled, true);
  }
  /** addDashboard is called from header component */
  addDashboard() {
    this.modalOpenDashboardDefinition(true);
  }

  /** toggleOverlayPanelViewers shows/hides the assigned viewers and roles for the dashboard */
  toggleOverlayPanelViewers() {
    const panel = this.overlayPanelViewers.nativeElement;
    const message = this.overlayPanelMessageBar.nativeElement;
    if (panel.visible) {
      panel.hide();
      message.hide();
    } else {
      panel.show();
      message.show();
    }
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
      this.lockingService.removeLock(this.dashboardService.lock?.LockID);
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
      this.modalRefDashboardDefinition.nativeElement.open();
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
      this.modalRefDashboardDefinition.nativeElement.open();
    } // Otherwise, opened via sidebar component so save selected dashboard and then load new dashboard
    else {
      this.saveForm(false);
      this.dashboardService.loadDashboard(newDashboardOid);
    }
    this.modalRefUnsavedChanges.nativeElement.close();
  }

  /** DASHBOARD DEFINITION MODAL Methods */
  /** opens Dashboard Definition Modal */
  modalOpenDashboardDefinition(newDashboard: boolean = true) {
    // Update newDashboard flag at component level
    this.newDashboard = newDashboard;
    // If called from Add Dashboard
    if (newDashboard) {
      // Reset form
      this.formDashboardDefinition.reset();
      // Notify to change dashboard
      this.dashboardService.changeDashboard(0);
      // Check if current selected dashboard is dirty
      if (this.dashboardService.isDashboardDirty) {
        this.modalRefUnsavedChanges.nativeElement.open();
      } else {
        this.modalRefDashboardDefinition.nativeElement.open();
      }
    }
    // Otherwise, called from Edit Dashboard Details
    else {
      //Add selected dashboard details to form
      this.formDashboardDefinition.setValue({
        name: this.dashboardService.selectedDashboard?.Name,
        description: this.dashboardService.selectedDashboard?.Title,
      });
      this.modalRefDashboardDefinition.nativeElement.open();
    }
  }
  /** closes Dashboard Definition Modal */
  modalCancelDashboardDefinition() {
    // Reset change dashboard notification in case opened via Add new dashboard
    this.dashboardService.changeDashboard(null);
    this.modalRefDashboardDefinition.nativeElement.close();
  }
  /** adds new dashboard given form values */
  modalConfirmDashboardDefinition() {
    // If called from Add Dashboard
    if (this.newDashboard) {
      const dashboard: Dashboard = {};
      // Update Dashboard Details
      dashboard.ID = 0;
      dashboard.Name = this.formDashboardDefinition.value.name;
      dashboard.Title = this.formDashboardDefinition.value.description;
      dashboard.Widgets = [];
      // Save dashboard
      this.dashboardService.saveDashboard(dashboard);
      // Display toast
      this.toastService.genericToast(
        'Dashboard created',
        '"' + dashboard.Name + '" is now available.  You can start adding widgets and assigning viewers.',
        'success'
      );
      // Close modal
      this.modalRefDashboardDefinition.nativeElement.close();
    }
    // Otherwise, called from Edit Dashboard Details
    else {
      // Update Dashboard Details
      this.dashboardService.selectedDashboard.Name = this.formDashboardDefinition.value.name;
      this.dashboardService.selectedDashboard.Title = this.formDashboardDefinition.value.description;
      // Set dashboard
      this.dashboardService.saveDashboard();
      // Close modal
      this.modalRefDashboardDefinition.nativeElement.close();
    }
  }

  /** DELETE DASHBOARD MODAL Methods */
  /** opens Delete Dashboard modal */
  modalOpenDeleteDashboard() {
    this.modalRefDeleteDashboard.nativeElement.open();
  }
  /** closes Delete Dashboard modal */
  modalCancelDeleteDashboard() {
    this.modalRefDeleteDashboard.nativeElement.close();
  }
  /** deletes selected dashboard */
  modalConfirmDeleteDashboard() {
    const dashboard = this.dashboardService.selectedDashboard;
    // Set dashboard
    this.subSink.sink = this.dashboardService.deleteDashboard(dashboard.ID).subscribe((response) => {
      if (response) {
        // Display toast
        this.toastService.genericToast(
          'Dashboard deleted',
          '"' + dashboard.Name + '" was successfully deleted.',
          'success'
        );
        // remove currently selected dashboard OID to ensure updateDashboardList method loads from updated list
        this.dashboardService.selectedDashboardOID = 0;
        // Refresh dashboard list
        this.dashboardService.updateDashboardList();
        // Close modal
        this.modalRefDeleteDashboard.nativeElement.close();
      }
    });
  }

  /** WIDGET DEFINITION MODAL Methods */
  /** opens Widget Definition modal */
  modalOpenWidgetDefinition(widget: SmarTrackCompile = null) {
    // if IND-SINGLE FACILITY site parameter is true, disable 'All facilities' option and set value to false, since only single facility can be selected
    if (this.dashboardService.siteParameters.INDSingleFacility) {
      this.formWidgetDefinition.controls.allFacilitiesSelected.disable();
      this.formWidgetDefinition.controls.allFacilitiesSelected.setValue(false);
    }
    this.activeWidget = widget;
    if (widget) {
      //set active widget index for use in adding/editing
      this.activeWidgetIndex = this.dashboardService.selectedDashboard?.Widgets?.findIndex(
        (w) => w.options === JSON.stringify(widget)
      );
      // Previously saved widgets prior to all facility checkbox being implemented must be initiated as false.
      if (!widget.allFacilitiesSelected) {
        widget.allFacilitiesSelected = false;
      }
      //set form values
      this.formWidgetDefinition.setValue({
        title: widget.chartTitle,
        indicators: this.getDropdownValues(widget.Indicators),
        facilities: this.getDropdownValues(widget.Facilities?.Facilities),
        allFacilitiesSelected: this.dashboardService.siteParameters.INDSingleFacility
          ? false
          : widget.allFacilitiesSelected,
        chartType: widget.chartType,
        chartTheme: widget.chartTheme,
        trend: widget.Trend,
        period: widget.predefinedPeriod,
        includeLegend: widget?.includeLegend ? widget?.includeLegend : false,
      });
    } else {
      this.activeWidgetIndex = null;
      this.formWidgetDefinition.reset();
      this.formWidgetDefinition.controls.includeLegend.disable();
    }
    //disable entire form, if locked
    if (this.dashboardService.isLocked) {
      this.formWidgetDefinition.disable();
    }

    // Set up validators to trigger when either facilities or allFacilitiesSelected changes
    this.subSink.sink = this.formWidgetDefinition.get('facilities').valueChanges.subscribe(() => {
      this.formWidgetDefinition.updateValueAndValidity({ emitEvent: false });
    });

    this.subSink.sink = this.formWidgetDefinition.get('allFacilitiesSelected').valueChanges.subscribe(() => {
      this.formWidgetDefinition.updateValueAndValidity({ emitEvent: false });
    });

    //show() method allows for drop down selects to go outside bounds of modal
    this.modalRefWidgetDefinition.nativeElement.show();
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

    indicatorWidget.allFacilitiesSelected = this.formWidgetDefinition.value.allFacilitiesSelected;
    indicatorWidget.Facilities.AllFacilities = this.formWidgetDefinition.value.allFacilitiesSelected;

    indicatorWidget.chartTitle = this.formWidgetDefinition.value.title;
    indicatorWidget.chartType = this.formWidgetDefinition.value.chartType;
    indicatorWidget.chartTheme = this.formWidgetDefinition.value.chartTheme;
    indicatorWidget.Trend = SmarTrackCompileTrend[this.formWidgetDefinition.getRawValue().trend];
    indicatorWidget.predefinedPeriod = PredefinedPeriods[this.formWidgetDefinition.value.period];
    indicatorWidget.includeLegend = this.formWidgetDefinition.value.includeLegend;

    // Initialize widgets if none exist
    if (!this.dashboardService.selectedDashboard.Widgets) {
      this.dashboardService.selectedDashboard.Widgets = [];
    }
    // Define MidasGridsterItem with default sizing (cols,rows) and positioning (x,y)
    const item: MidasGridsterItem = {
      x: 0,
      y: 0,
      cols: 1,
      rows: 2,
      type: 'IndicatorWidgetComponent',
      options: JSON.stringify(indicatorWidget),
    };
    // Push/Update widget into selected dashboard
    if (this.activeWidgetIndex === null) {
      // New widget
      this.dashboardService.selectedDashboard.Widgets.push(item);
      // Display toast
      this.toastService.genericToast(
        'Widget added',
        '"' + indicatorWidget.chartTitle + '" was successfully added to the dashboard.',
        'success'
      );
    } else {
      // Update previously defined widget and retain existing sizing/positioning
      const existingGridsterItem = this.dashboardService.selectedDashboard.Widgets[this.activeWidgetIndex];
      item.x = existingGridsterItem.x;
      item.y = existingGridsterItem.y;
      item.cols = existingGridsterItem.cols;
      item.rows = existingGridsterItem.rows;
      this.dashboardService.selectedDashboard.Widgets[this.activeWidgetIndex] = item;
    }
    // Set isDashboardDirty
    this.dashboardService.setIsDirty(true);
    // Close modal
    this.formWidgetDefinition.reset();
    this.modalRefWidgetDefinition.nativeElement.close();
  }

  /** LOCKED DASHBOARD MODAL Methods */
  /** opens Locked Dashboard modal */
  modalOpenLockedDashboard() {
    this.modalRefLockedDashboard.nativeElement.open();
  }
  /** closes Locked Dashboard modal */
  modalConfirmLockedDashboard() {
    this.modalRefLockedDashboard.nativeElement.close();
  }

  // Get array of color values used in given palette
  getPaletteColors(themeName: string = ''): unknown {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return getPalette(themeName).simpleSet;
  }

  // Get 'background-color' styling for given color value;
  getBackgroundColor(color: string = ''): string {
    return 'background-color: ' + color + ';';
  }

  /**Change Chart Time Period of widget
   * @param key is the key value of the chart time period model
   */
  changeTimePeriod(key: string = null) {
    const newTrends = this.dashboardService.getTrendsByTimePeriod(key);
    // If changed, filter trends based on selection
    if (key) {
      // Update list of available chartTrends
      this.dashboardService.chartTrends = newTrends;
      // Reset current chartTrend if it not valid
      if (
        !this.dashboardService.chartTrends.find(
          (chartTrend) => chartTrend.key === this.formWidgetDefinition.getRawValue().trend
        )
      ) {
        this.formWidgetDefinition.get('trend').setValue(null);
      }
      this.changeDetector.detectChanges();
    }
  }

  /**Change Chart Type of widget
   * @param key is the key value of the chart type model
   */
  changeChartType(key: string = null) {
    // If changed, update dependent form options
    if (key) {
      if (this.dashboardService.isCommonChart(key)) {
        // Enable and reset includeLegend option for common charts
        this.formWidgetDefinition.controls.includeLegend.enable();
        // If IND-SINGLE FACILITY site parameter is false, enable allFacilitiesSelected option since multiple facilities can be selected
        if (!this.dashboardService.siteParameters.INDSingleFacility) {
          this.formWidgetDefinition.controls.allFacilitiesSelected.enable();
        }
      } else {
        // Disable and reset includeLegend option for non-common charts since legend is only supported for common charts
        this.formWidgetDefinition.controls.includeLegend.disable();
        this.formWidgetDefinition.controls.includeLegend.setValue(false);
        // Disable and reset allFacilitiesSelected option for non-common charts
        this.formWidgetDefinition.controls.allFacilitiesSelected.disable();
        this.formWidgetDefinition.controls.allFacilitiesSelected.setValue(false);
      }
    }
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

  /**
   * Custom validator to ensure at least one of facilities or allFacilitiesSelected has a value
   * @param control FormGroup control
   * @returns ValidationErrors or null
   */
  private atLeastOneFacilityValidator(control: AbstractControl): ValidationErrors | null {
    const facilities = control.get('facilities')?.value;
    const allFacilitiesSelected = control.get('allFacilitiesSelected')?.value;

    // Check if facilities array has values or allFacilitiesSelected is true
    const hasFacilities = Array.isArray(facilities) && facilities.length > 0;
    const hasAllFacilities = allFacilitiesSelected === true;

    if (!hasFacilities && !hasAllFacilities) {
      return { atLeastOneFacilityRequired: true };
    }

    return null;
  }
}
