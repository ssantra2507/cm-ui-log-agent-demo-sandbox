import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
} from '@angular/core';
import DataSource from 'devextreme/data/data_source';
import CustomStore from 'devextreme/data/custom_store';
import {
  CoreService as ApiCoreService,
  DashboardService as DashboardServiceAPI,
  DictTerm,
  MidasFunctions,
  SmarTrackCompileGINDIndicator,
} from 'projects/cm-midas-api';
import { CoreService } from 'src/cm-services/public-api';
import { AccessLogService, AuthenticationService, LockingService, PatientService } from 'src/cm-services/public-api';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DxChartComponent, DxChartModule, DxPieChartModule, DxPolarChartModule } from 'devextreme-angular';
import { PointClickEvent, SeriesClickEvent } from 'devextreme/viz/chart';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ActivatedRoute, Router } from '@angular/router';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { chartThemes } from 'src/cm-dashboard/cm-dashboard';
import { CommonModule } from '@angular/common';
import { lastValueFrom, of } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';

import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { IndicatorEntity } from 'src/cm-model/indicator';
import { ToastrService } from 'ngx-toastr';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { HelpService } from 'src/cm-help/service/help.service';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DisplayGraphStorageEntity } from 'src/cm-model/indicatorStorageEntity';
import {
  SidebarCommentsService,
  SidebarSelectionData,
  SelectedSidebarItem,
} from 'src/cm-services/app/sidebar-comments.service';
import { CrosstabSidebarComponent } from '../crosstab-sidebar/crosstab-sidebar.component';
import { EditTitleModalComponent, EditTitleModalData } from './edit-title-modal/edit-title-modal.component';
import { EditAxisModalComponent, EditAxisTabData, AxisTitleData } from './edit-axis-modal/edit-axis-modal.component';
import { EditLegendsModalComponent } from './edit-legends-modal/edit-legends-modal.component';
import { ActionsGraphComponent } from './actions-graph/actions-graph';

/** DevExtreme tooltip customization argument */
interface TooltipCustomizationArg {
  argument?: Date | string | number;
  valueText: string;
  seriesName: string;
}

@Component({
  selector: 'cm-app-display-graph',
  standalone: true,
  imports: [
    DxChartModule,
    FormsModule,
    ReactiveFormsModule,
    CommonModule,
    CrosstabSidebarComponent,
    EditTitleModalComponent,
    EditAxisModalComponent,
    EditLegendsModalComponent,
    DxPieChartModule,
    DxPolarChartModule,
    NgxSpinnerModule,
    ActionsGraphComponent,
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './display-graph.component.html',
  styleUrl: './display-graph.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DisplayGraphComponent
  extends ModuleComponent<IndicatorEntity, DisplayGraphStorageEntity>
  implements OnInit
{
  showGraphDropdown = false;
  showDetailsPopup = false;
  rawIndicatorData: SmarTrackCompileGINDIndicator[] = [];
  protected pieChartData: { label: string; value: number }[] = [];

  protected graphTextColor: string;
  protected graphFontFamily: string;
  @ViewChild('editTitleModal') editTitleModal!: EditTitleModalComponent;
  @ViewChild('editAxisModal') editAxisModal!: EditAxisModalComponent;
  @ViewChild('editLegendsModal') editLegendsModal!: EditLegendsModalComponent;
  @ViewChild('crosstabSidebar') crosstabSidebar!: CrosstabSidebarComponent;

  protected graphHeaderTitle: string = '';
  public dataSource: DataSource;
  protected indData: unknown[];
  protected graphYears: string[] = [];
  protected chartData = [];
  protected series = [];
  protected options: SmarTrackCompile;
  protected includeLegendToggle: boolean = false;
  protected showAxesDropdown: boolean = false;
  protected showCrossTabSidebar: boolean = false;
  protected readonly MAX_LEGENDS_DISPLAY = 8; // Show "Show more" if more than 8 legends
  protected isCrosstabGraph: boolean = false; // Track if this is a crosstab graph page
  protected isProviderGraph: boolean = false; // Track if this is a provider graph page

  // Graph details for modal
  protected graphStartMonth: string = '';
  protected graphEndMonth: string = '';
  protected graphTrend: string = '';
  protected graphIndicators: string = '';
  protected graphFacilities: string = '';

  functionCode: MidasFunctions;
  protected title: string = 'Graph';
  protected showPalettePopover: boolean = false;
  protected graphTitle: string = 'Graph';
  protected chartMargin = { left: 10, right: 10, top: 10, bottom: 10 };

  // X Axis flags
  protected xGrid = false;
  protected verticalLabels = false;
  protected staggeredLabels = true;
  protected showXLabels = true;
  protected yGrid = false;
  protected yInterlaced = false;

  // Value axis (Y-axis) individual properties — bound via <dxi-value-axis> sub-components
  protected valueAxisTickInterval: number = 1;
  protected valueAxisStrips: { startValue?: number; endValue?: number; color?: string }[] = [];
  protected valueAxisTitleText = '';
  protected valueAxisTitleAlignment = 'center';
  protected valueAxisLabelFont: Record<string, string | number> = {
    family: 'Tahoma',
    size: 12,
    weight: 400,
    color: '#292e35',
  };
  protected valueAxisLabelDisplayMode = 'standard';
  protected valueAxisLabelRotationAngle = 0;
  protected valueAxisLabelOverlapping = 'hide';

  @ViewChild('chart', { static: false }) chart!: DxChartComponent;
  xAxisMargin: { bottom: number } = { bottom: 60 };

  xAxisLabelConfig = {
    visible: true,
    rotationAngle: 0,
    overlappingBehavior: 'hide',
  };
  private pointClickHandled = false;
  // Argument axis (X-axis) properties for template binding
  protected argumentAxisLabelRotationAngle = 0;
  protected argumentAxisLabelDisplayMode: 'rotate' | 'stagger' | 'standard' = 'stagger';
  graphPayload: SmarTrackCompile;
  detailStartDate = '';
  detailEndDate = '';
  detailTrend = '';
  detailIndicators = '';
  detailFacilities = '';

  private cachedDataSource: DataSource | null = null;

  // Additional titles from tabs 2 and 3
  protected graphHeaderTitle2: string = '';
  protected graphTextColor2: string = '';
  protected graphFontFamily2: string = '';

  protected graphHeaderTitle3: string = '';
  protected graphTextColor3: string = '';
  protected graphFontFamily3: string = '';
  seriesType: string;

  showGraphGalleryDropdown = false;

  // Store restored chartType from storage to apply after graphPayload is loaded
  private restoredChartType?: string;
  private pendingSpinnerHide = false;

  // Fiscal year start month from site parameter (default: 7 = July)
  private fiscalYearStartMonth: number = 7;

  // Map to store unique colors for each indicator-facility combination (used in chart)
  // Key format: 'indicatorOID-facilityOID'
  private seriesColorMap: Map<string, string> = new Map();
  // Map to store indicator colors for legend (shows representative color per indicator)

  // Axis properties for Value Axis and Time Line Axis
  private static readonly EMPTY_TITLE: AxisTitleData = {
    text: '',
    alignment: 'center',
    textColor: '#292e35',
    fontFamily: 'Tahoma',
    fontStyle: 'regular',
    fontSize: '12',
    bold: false,
    italic: false,
    underline: false,
    strikeout: false,
  };
  protected valueAxisData: EditAxisTabData = {
    titles: [
      { ...DisplayGraphComponent.EMPTY_TITLE },
      { ...DisplayGraphComponent.EMPTY_TITLE },
      { ...DisplayGraphComponent.EMPTY_TITLE },
    ],
    labelAngle: '0',
    labelStaggered: false,
    labelFontFamily: 'Tahoma',
    labelFontStyle: 'regular',
    labelFontSize: '12',
    labelBold: false,
    labelItalic: false,
    labelUnderline: false,
    labelStrikeout: false,
    labelTextColor: '#767676',
    automaticScaling: true,
    scaleMinimum: '',
    scaleMaximum: '',
    scaleTickInterval: '',
    scaleDecimals: '',
    scaleFormat: 'number',
  };
  protected timeLineAxisData: EditAxisTabData = {
    titles: [
      { ...DisplayGraphComponent.EMPTY_TITLE },
      { ...DisplayGraphComponent.EMPTY_TITLE },
      { ...DisplayGraphComponent.EMPTY_TITLE },
    ],
    labelAngle: '0',
    labelStaggered: true,
    labelFontFamily: 'Tahoma',
    labelFontStyle: 'regular',
    labelFontSize: '12',
    labelBold: false,
    labelItalic: false,
    labelUnderline: false,
    labelStrikeout: false,
    labelTextColor: '#767676',
    automaticScaling: true,
    scaleMinimum: '',
    scaleMaximum: '',
    scaleTickInterval: '',
    scaleDecimals: '',
    scaleFormat: 'number',
  };

  constructor(
    authenticationService: AuthenticationService,
    patientService: PatientService,
    fb: UntypedFormBuilder,
    router: Router,
    route: ActivatedRoute,
    toastr: ToastrService,
    modalService: BsModalService,
    openItemsService: OpenitemsService,
    customValidators: CMValidators,
    lockingService: LockingService,
    cd: ChangeDetectorRef,
    coreService: CoreService,
    accesslogService: AccessLogService,
    fieldRulesService: FieldRulesService,
    loaderService: LoaderService,
    rulesService: RulesService,
    spinner: NgxSpinnerService,
    helpService: HelpService,
    toastService: ToastNotificationService,
    private dashboardServiceApi: DashboardServiceAPI,
    protected modalRef: BsModalRef,
    private elementRef: ElementRef,
    protected dashboardService: DashboardService,
    private cdr: ChangeDetectorRef,
    private apiCoreService: ApiCoreService,
    private sidebarService: SidebarCommentsService
  ) {
    super(
      authenticationService,
      patientService,
      fb,
      router,
      route,
      toastr,
      modalService,
      openItemsService,
      customValidators,
      lockingService,
      cd,
      coreService,
      accesslogService,
      fieldRulesService,
      loaderService,
      rulesService,
      spinner,
      null,
      helpService,
      toastService
    );
    this.subSink.sink = this.dashboardService.graphPayload$.subscribe((payload) => {
      this.graphPayload = payload;
      this.updateDetailProperties(payload);
      // if (payload) {
      //   // Only accept payload if we don't have data yet
      //   // This prevents existing tabs from being overwritten when new crosstab tabs open
      //   if (!this.options && !this.chartData?.length && !this.indData?.length) {
      //     this.graphPayload = payload;
      //     this.options = payload;
      //     this.updateDetailProperties(payload);
      //   }
      // }
    });
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const sideMenu = this.elementRef.nativeElement.querySelector('.side-menu-graph');
    if (sideMenu && !sideMenu.contains(event.target)) {
      this.closeAllDropdowns();
    }
    const detailsBtn = this.elementRef.nativeElement.querySelector('.details-trigger');
    const detailsPopup = this.elementRef.nativeElement.querySelector('.details-popup');
    if (
      this.showDetailsPopup &&
      detailsBtn &&
      !detailsBtn.contains(event.target) &&
      detailsPopup &&
      !detailsPopup.contains(event.target)
    ) {
      this.showDetailsPopup = false;
    }
  }

  facilitiesWithData: DictTerm[] = [];
  showPaletteDropdown: boolean = false;
  chartThemes: ISymplDropdownOption[] = chartThemes.sort((a, b) => a.text.localeCompare(b.text));
  chartPalette = this.chartThemes[0].key;

  ngOnInit(): void {
    this.patientService.clearPatient();
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;

    // Initialize page tracking (sets footerItemIndex, then restores from storage)
    this.initializePageTracking();
    this.initializeAxisConfiguration();

    // Close sidebar initially when loading any graph pill (regular, crosstab, or provider)
    this.sidebarService.setCrossTabSidebarStatus(false);
    this.showCrossTabSidebar = false;

    // Subscribe to crosstab sidebar visibility
    this.subSink.sink = this.sidebarService.getCrossTabSidebarStatus().subscribe((status) => {
      this.showCrossTabSidebar = status;
      this.cdr.detectChanges();
    });

    // Subscribe to indicator selection from sidebar
    this.subSink.sink = this.sidebarService.indicatorSelected$.subscribe((indicatorOID) => {
      this.onIndicatorSelectedFromSidebar(indicatorOID);
    });

    // Subscribe to crosstab application from sidebar
    this.subSink.sink = this.sidebarService.crosstabApplied$.subscribe((data) => {
      if (data && data.indicator && data.selectedItems) {
        this.applyCrosstabSelectionFromSidebar(data);
      }
    });

    // Subscribe to provider application from sidebar
    this.subSink.sink = this.sidebarService.providerApplied$.subscribe((data) => {
      if (data && data.indicator && data.selectedItems) {
        this.applyProviderSelectionFromSidebar(data);
      }
    });

    // Fetch fiscal year start month from site parameter before loading data
    this.fetchFiscalYearStartMonth();
  }

  private fetchFiscalYearStartMonth(): void {
    this.subSink.sink = this.apiCoreService
      ?.getSiteParameter('IND-FISCAL YEAR START MONTH')
      .pipe(
        catchError(() => {
          // If API call fails, use default value (7 = July)
          return of('');
        })
      )
      .subscribe((response) => {
        const sp = (response ?? '').toString().trim();
        if (sp.length > 0) {
          const month = parseInt(sp, 10);
          if (!isNaN(month) && month >= 1 && month <= 12) {
            this.fiscalYearStartMonth = month;
          }
        }
        // Load graph data after fiscal year start month is set (or uses default 7)
        this.getData();
      });
  }

  private initializeAxisConfiguration(): void {
    // Sync component properties with data model for initial state
    const tAxisLabelAngle = parseFloat(this.timeLineAxisData.labelAngle) || 0;
    this.argumentAxisLabelRotationAngle = tAxisLabelAngle;
    this.argumentAxisLabelDisplayMode = this.timeLineAxisData.labelStaggered
      ? 'stagger'
      : tAxisLabelAngle !== 0
      ? 'rotate'
      : 'standard';

    // Sync checkbox values with data model
    this.verticalLabels = tAxisLabelAngle === 90;
    this.staggeredLabels = this.timeLineAxisData.labelStaggered;
  }

  // Helper: Build argument axis configuration
  private buildArgumentAxisConfig(axisData: EditAxisTabData, showLabels: boolean): Record<string, unknown> {
    const labelAngle = parseFloat(axisData.labelAngle) || 0;
    const overlappingBehavior = axisData.labelStaggered ? 'stagger' : labelAngle !== 0 ? 'rotate' : 'hide';

    const titleText = axisData.titles
      .map((t) => t.text)
      .filter(Boolean)
      .join('\n');
    const firstTitle = axisData.titles[0] || DisplayGraphComponent.EMPTY_TITLE;

    return {
      title: titleText
        ? {
            text: titleText,
            alignment: firstTitle.alignment,
            font: {
              family: firstTitle.fontFamily || 'Tahoma',
              size: this.resolveFontSize(firstTitle.fontSize),
              weight: firstTitle.bold ? 700 : this.resolveFontWeight(firstTitle.fontStyle),
              color: firstTitle.textColor || '#292e35',
            },
          }
        : { text: '' },
      label: {
        visible: showLabels,
        rotationAngle: labelAngle,
        overlappingBehavior,
        wordWrap: 'none',
        font: {
          family: axisData.labelFontFamily || 'Tahoma',
          size: this.resolveFontSize(axisData.labelFontSize),
          weight: axisData.labelBold ? 700 : this.resolveFontWeight(axisData.labelFontStyle),
          color: axisData.labelTextColor || '#767676',
          style: axisData.labelItalic ? 'italic' : 'normal',
        },
      },
      margin: this.xAxisMargin,
      grid: { visible: this.xGrid },
    };
  }

  // Separate method to apply config to instance without triggering re-render loop
  private applyAxisConfigToInstance(): void {
    const chartInstance = this.chart?.instance;
    if (!chartInstance) return;

    /* eslint-disable @typescript-eslint/no-explicit-any */
    chartInstance.option('argumentAxis', this.buildArgumentAxisConfig(this.timeLineAxisData, this.showXLabels) as any);
    chartInstance.render();
  }

  protected getDataToStore(): DisplayGraphStorageEntity {
    return {
      Title: this.title,
      // Edit Title data (3 tabs)
      graphHeaderTitle: this.graphHeaderTitle,
      graphTextColor: this.graphTextColor,
      graphFontFamily: this.graphFontFamily,
      graphHeaderTitle2: this.graphHeaderTitle2,
      graphTextColor2: this.graphTextColor2,
      graphFontFamily2: this.graphFontFamily2,
      graphHeaderTitle3: this.graphHeaderTitle3,
      graphTextColor3: this.graphTextColor3,
      graphFontFamily3: this.graphFontFamily3,
      // Edit Axis data (deep copy titles arrays)
      valueAxisData: { ...this.valueAxisData, titles: this.valueAxisData.titles.map((t) => ({ ...t })) },
      timeLineAxisData: { ...this.timeLineAxisData, titles: this.timeLineAxisData.titles.map((t) => ({ ...t })) },
      // Chart theme
      chartPalette: this.chartPalette,
      // Chart type (from graph gallery)
      chartType: this.options?.chartType,
      // X-axis flags
      xGrid: this.xGrid,
      verticalLabels: this.verticalLabels,
      staggeredLabels: this.staggeredLabels,
      showXLabels: this.showXLabels,
      yGrid: this.yGrid,
      yInterlaced: this.yInterlaced,
      // Legend toggle
      includeLegendToggle: this.includeLegendToggle,
      // Chart data cache
      indData: this.indData,
      chartData: this.chartData,
      rawIndicatorData: this.rawIndicatorData,
      options: this.options,
      graphYears: this.graphYears,
    };
  }

  protected assignDataFromStorage(storedData: DisplayGraphStorageEntity): void {
    if (!storedData) return;

    // Restore Edit Title data (3 tabs)
    if (storedData.graphHeaderTitle !== undefined) this.graphHeaderTitle = storedData.graphHeaderTitle;
    if (storedData.graphTextColor !== undefined) this.graphTextColor = storedData.graphTextColor;
    if (storedData.graphFontFamily !== undefined) this.graphFontFamily = storedData.graphFontFamily;
    if (storedData.graphHeaderTitle2 !== undefined) this.graphHeaderTitle2 = storedData.graphHeaderTitle2;
    if (storedData.graphTextColor2 !== undefined) this.graphTextColor2 = storedData.graphTextColor2;
    if (storedData.graphFontFamily2 !== undefined) this.graphFontFamily2 = storedData.graphFontFamily2;
    if (storedData.graphHeaderTitle3 !== undefined) this.graphHeaderTitle3 = storedData.graphHeaderTitle3;
    if (storedData.graphTextColor3 !== undefined) this.graphTextColor3 = storedData.graphTextColor3;
    if (storedData.graphFontFamily3 !== undefined) this.graphFontFamily3 = storedData.graphFontFamily3;

    // Restore Edit Axis data (deep copy titles arrays)
    if (storedData.valueAxisData) {
      this.valueAxisData = {
        ...storedData.valueAxisData,
        titles: storedData.valueAxisData.titles.map((t) => ({ ...t })),
      };
    }
    if (storedData.timeLineAxisData) {
      this.timeLineAxisData = {
        ...storedData.timeLineAxisData,
        titles: storedData.timeLineAxisData.titles.map((t) => ({ ...t })),
      };
    }

    // Restore Chart theme
    if (storedData.chartPalette !== undefined) {
      this.chartPalette = storedData.chartPalette;
    }

    // Restore Chart type (from graph gallery)
    // Store it temporarily to apply after graphPayload is loaded in getData()
    if (storedData.chartType !== undefined) {
      this.restoredChartType = storedData.chartType;
      if (this.options) {
        this.options = {
          ...this.options,
          chartType: storedData.chartType,
        };
      }
    }

    // Restore X-axis flags
    if (storedData.xGrid !== undefined) this.xGrid = storedData.xGrid;
    if (storedData.verticalLabels !== undefined) this.verticalLabels = storedData.verticalLabels;
    if (storedData.staggeredLabels !== undefined) this.staggeredLabels = storedData.staggeredLabels;
    if (storedData.showXLabels !== undefined) this.showXLabels = storedData.showXLabels;
    if (storedData.yGrid !== undefined) this.yGrid = storedData.yGrid;
    if (storedData.yInterlaced !== undefined) this.yInterlaced = storedData.yInterlaced;

    // Restore Legend toggle - if not in storage, use payload default
    if (storedData.includeLegendToggle !== undefined) {
      this.includeLegendToggle = storedData.includeLegendToggle;
    } else if (this.graphPayload?.includeLegend !== undefined) {
      // Fallback to payload value if not in storage
      this.includeLegendToggle = this.graphPayload.includeLegend;
    }

    // Restore cached chart data
    if (storedData.indData) {
      this.indData = storedData.indData;
    }
    if (storedData.chartData) {
      this.chartData = storedData.chartData;
    }
    if (storedData.rawIndicatorData) {
      this.rawIndicatorData = storedData.rawIndicatorData as SmarTrackCompileGINDIndicator[];
    }
    if (storedData.options) {
      this.options = storedData.options;
      // Also set graphPayload to options for consistency
      this.graphPayload = storedData.options;
    }
    if (storedData.graphYears) {
      this.graphYears = storedData.graphYears;
    }

    // Note: Axis settings will be applied in getData() after chart is ready with data
    this.cd.markForCheck();
  }

  initializePageTracking() {
    const route = this.router.url;

    // Check if this is a crosstab or provider route
    const isCrosstabRoute = route.includes('display-graph-crosstab');
    const isProviderRoute = route.includes('display-graph-provider');
    this.isCrosstabGraph = isCrosstabRoute; // Store flag for template usage
    this.isProviderGraph = isProviderRoute; // Store flag for template usage
    const timestamp = Date.now();
    const componentKey = isCrosstabRoute
      ? `INDICATOR_GRAPH_CROSSTAB_${timestamp}`
      : isProviderRoute
      ? `INDICATOR_GRAPH_PROVIDER_${timestamp}`
      : 'INDICATOR_GRAPH';

    const pillParams = {
      Name: 'Graph',
      Description: isCrosstabRoute ? 'Crosstab Graph' : isProviderRoute ? 'Provider Graph' : 'IndicatorGraph',
      Route: route,
      componentKey,
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
      // Restore state from session storage
      const stored = this.getStoredData();
      if (stored) {
        this.assignDataFromStorage(stored);
      }
    } else {
      // New pill - initialize legend toggle from graphPayload
      if (this.graphPayload?.includeLegend !== undefined) {
        this.includeLegendToggle = this.graphPayload.includeLegend;
      }
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });

    // Close sidebar when switching pills - do this for ALL pills
    this.subSink.sink = this.openItemsService.notifyPillEvent.subscribe(() => {
      // Always close sidebar immediately when any pill switch happens
      this.sidebarService.requestCloseCrossTabSidebar();
      this.sidebarService.setCrossTabSidebarStatus(false);
      this.sidebarService.setCrossTabDetails(null);
      this.sidebarService.crossTabCheckedCount.set(0);
      this.showCrossTabSidebar = false;
      this.cdr.detectChanges();
    });

    // Only set default title if not restored from storage
    if (!this.graphHeaderTitle) {
      this.graphTitle = this.graphPayload.Indicators.length === 1 ? this.graphPayload.Indicators[0].Name : '';
      this.graphHeaderTitle = this.graphTitle;
    }

    this.updateMyFooter({
      description: this.graphHeaderTitle || this.graphTitle || 'Graph',
    });
  }

  closeForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  updateXAxisLabel() {
    // Sync checkbox values with timeLineAxisData properties
    this.timeLineAxisData.labelAngle = this.verticalLabels ? '90' : '0';
    this.timeLineAxisData.labelStaggered = this.staggeredLabels;

    const rotationAngle = this.verticalLabels ? 90 : 0;
    this.xAxisLabelConfig = {
      visible: this.showXLabels,
      rotationAngle,
      overlappingBehavior: this.verticalLabels ? 'rotate' : this.staggeredLabels ? 'stagger' : 'hide',
    };

    // Update template-bound properties
    this.argumentAxisLabelRotationAngle = rotationAngle;
    this.argumentAxisLabelDisplayMode = this.verticalLabels ? 'rotate' : this.staggeredLabels ? 'stagger' : 'standard';

    this.updateXAxisBottomMargin();
    this.applyAxisConfigToInstance();

    // Save state to session storage
    this.saveDataToSessionStorage();
  }

  private updateXAxisBottomMargin() {
    /* eslint-disable @typescript-eslint/no-unsafe-return */
    const labels = this.chartData?.map((d) => d?.label).filter(Boolean) ?? [];
    const longest = labels.reduce((m, s) => Math.max(m, String(s).length), 0);

    const labelAngle = parseFloat(this.timeLineAxisData.labelAngle) || 0;
    let bottom = 20;

    if (labelAngle === 90) {
      // Vertical labels
      bottom = Math.min(200, Math.max(60, 8 * Math.log2(longest + 3) * 7));
    } else if (labelAngle === 45) {
      // 45-degree labels need more space
      bottom = Math.min(150, Math.max(50, 6 * Math.log2(longest + 3) * 7));
    } else if (this.staggeredLabels) {
      // Staggered labels
      bottom = 40;
    } else {
      // Horizontal labels
      bottom = 20;
    }

    this.xAxisMargin = { bottom };
  }

  openEditTitleModel(): void {
    // Set initial data for the modal - array for 3 tabs
    this.closeAllDropdowns();
    this.editTitleModal.initialData = [
      {
        titleText: this.graphHeaderTitle || '',
        textColor: this.graphTextColor || '#292e35',
        fontFamily: this.graphFontFamily || 'Lato',
      },
      {
        titleText: this.graphHeaderTitle2 || '',
        textColor: this.graphTextColor2 || '#292e35',
        fontFamily: this.graphFontFamily2 || 'Lato',
      },
      {
        titleText: this.graphHeaderTitle3 || '',
        textColor: this.graphTextColor3 || '#292e35',
        fontFamily: this.graphFontFamily3 || 'Lato',
      },
    ];

    // Load the data into the form
    this.editTitleModal.ngOnInit();

    // Open the modal
    this.editTitleModal.open();
  }

  onTitleSaved(dataArray: EditTitleModalData[]): void {
    // Update the graph with values from all 3 tabs
    const tab1Data = dataArray[0];
    const tab2Data = dataArray[1];
    const tab3Data = dataArray[2];

    // Main title (Tab 1)
    this.graphHeaderTitle = tab1Data.titleText;
    this.graphTextColor = tab1Data.textColor;
    this.graphFontFamily = tab1Data.fontFamily;

    // Title 2 (Tab 2)
    this.graphHeaderTitle2 = tab2Data.titleText;
    this.graphTextColor2 = tab2Data.textColor;
    this.graphFontFamily2 = tab2Data.fontFamily;

    // Title 3 (Tab 3)
    this.graphHeaderTitle3 = tab3Data.titleText;
    this.graphTextColor3 = tab3Data.textColor;
    this.graphFontFamily3 = tab3Data.fontFamily;

    // Save state to session storage
    this.saveDataToSessionStorage();
  }

  /**
   * Extract legend items directly from the rendered chart.
   * This captures the exact names and colors displayed in the chart.
   */
  private extractColorsFromChart(): void {
    const chartInstance = this.chart?.instance;
    if (!chartInstance) {
      return;
    }

    // Clear existing color map
    this.seriesColorMap.clear();

    try {
      // Get all series from the chart
      const allSeries = chartInstance.getAllSeries();

      allSeries.forEach((series: { name?: string; getColor: () => string }) => {
        // Get the series name and color directly from the chart
        // This ensures the modal shows exactly what's in the chart
        const seriesName = series.name || '';
        const seriesColor = series.getColor();

        // Store as legend item (name and color only - no keys needed)
        this.seriesColorMap.set(seriesName, seriesColor);
      });
    } catch (error) {
      console.warn('Could not extract colors from chart:', error);
    }
  }

  /**
   * Build legend items array from the extracted series colors
   * @returns Array of legend items with names and colors from the chart
   */
  private buildLegendItems(): { name: string; color: string }[] {
    const items: { name: string; color: string }[] = [];

    // Convert the seriesColorMap to an array of legend items
    this.seriesColorMap.forEach((color, name) => {
      items.push({ name, color });
    });

    return items;
  }

  onPointClick(e: PointClickEvent): void {
    this.pointClickHandled = true;
    const value = e.target.originalValue;

    if (!value) {
      this.toastService.genericToast('No data available', 'No data available for the selected point.', 'warning');
      return;
    }

    this.router.navigate([`/reporting/indicator-drilldown/${this.functionCode}`]);
  }

  onSeriesClick(e: SeriesClickEvent): void {
    // Skip if onPointClick already handled this click (bar, line, scatter, etc.)
    if (this.pointClickHandled) {
      this.pointClickHandled = false;
      return;
    }

    // For area-type charts (area, stackedArea, stepArea), onPointClick doesn't fire
    // when clicking the filled region. Grab the first point for its name, data and value.
    const series = e.target;
    const point = series.getAllPoints()?.[0];

    if (!point || !point.originalValue) {
      this.toastService.genericToast('No data available', 'No data available for the selected point.', 'warning');
      return;
    }

    this.router.navigate([`/reporting/indicator-drilldown/${this.functionCode}`]);
  }

  /**
   * Called when the chart is drawn/redrawn.
   * Extract colors from the rendered chart.
   */
  onChartDrawn(): void {
    if (this.pendingSpinnerHide) {
      this.pendingSpinnerHide = false;
      this.spinner.hide();
    }
    this.extractColorsFromChart();
    this.applyAxisTextDecoration();

    // Auto-open sidebar for new crosstab/provider pills
    const stored = this.getStoredData();
    if (stored?.shouldAutoOpenSidebar) {
      // Clear the flag immediately to prevent reopening on subsequent renders
      const storageKey = `OpenItems|${this.footerItemIndex}`;
      const updatedStorage: DisplayGraphStorageEntity = {
        ...stored,
        shouldAutoOpenSidebar: false,
      };
      sessionStorage.setItem(storageKey, JSON.stringify(updatedStorage));

      // Auto-open the appropriate sidebar after a short delay
      setTimeout(() => {
        if (this.isCrosstabGraph) {
          this.openCrosstabsGraph();
        } else if (this.isProviderGraph) {
          this.openProvidersGraph();
        }
      }, 100);
    }
  }

  openEditLegendsModal(): void {
    // Extract colors before opening modal to ensure we have the latest colors
    this.extractColorsFromChart();

    this.closeAllDropdowns();
    this.showPaletteDropdown = false;

    // Build legend items directly from the chart and pass to modal
    const legendItems = this.buildLegendItems();
    this.editLegendsModal.setLegendItems(legendItems);

    // Open the edit legends modal
    this.editLegendsModal.open();
  }

  openEditAxisModal(): void {
    // Close the axes dropdown so it doesn't show behind the modal
    this.closeAllDropdowns();
    // Deep copy to prevent modal from modifying original data
    this.editAxisModal.initialData = [
      { ...this.valueAxisData, titles: this.valueAxisData.titles.map((t) => ({ ...t })) },
      { ...this.timeLineAxisData, titles: this.timeLineAxisData.titles.map((t) => ({ ...t })) },
    ];

    // Pass chart min/max values so the modal can populate them when automatic scaling is unchecked
    this.editAxisModal.chartMinMax = this.getChartMinMax();

    // Load the data into the form
    this.editAxisModal.ngOnInit();

    // Open the modal
    this.editAxisModal.open();
  }

  private getChartMinMax(): { min: number; max: number; step: number } {
    const chartInstance = this.chart?.instance;
    if (!chartInstance) return { min: 0, max: 0, step: 0 };

    try {
      const vAxis = chartInstance.getValueAxis();
      const range = vAxis?.visualRange?.() ?? {};
      const min = typeof range.startValue === 'number' ? range.startValue : 0;
      const max = typeof range.endValue === 'number' ? range.endValue : 0;
      const step = this.calculateTickInterval(min, max);
      return { min, max, step };
    } catch {
      return { min: 0, max: 0, step: 0 };
    }
  }

  /**
   * Calculate tick interval using the same 'nice numbers' algorithm DevExtreme uses.
   * Produces ~10 evenly spaced ticks with round step values (1, 2, 2.5, 5 × 10^n).
   */
  private calculateTickInterval(min: number, max: number): number {
    const range = max - min;
    if (range <= 0) return 1;
    const desiredTicks = 10;
    const roughStep = range / desiredTicks;
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const normalized = roughStep / magnitude;
    let niceStep: number;
    if (normalized <= 1) niceStep = 1;
    else if (normalized <= 2) niceStep = 2;
    else if (normalized <= 2.5) niceStep = 2.5;
    else if (normalized <= 5) niceStep = 5;
    else niceStep = 10;
    return niceStep * magnitude;
  }

  onAxisSaved(dataArray: EditAxisTabData[]): void {
    // Deep copy to preserve nested titles array
    const vRaw = dataArray[0];
    this.valueAxisData = {
      ...vRaw,
      titles: vRaw.titles.map((t) => ({ ...t })),
    };

    const tRaw = dataArray[1];
    this.timeLineAxisData = {
      ...tRaw,
      titles: tRaw.titles.map((t) => ({ ...t })),
    };

    // Apply to chart
    this.applyAxisSettings();

    // Save state to session storage
    this.saveDataToSessionStorage();
  }

  private applyAxisSettings(): void {
    // Sync timeLineAxisData with checkbox properties for backwards compatibility
    const tLabelAngle = parseFloat(this.timeLineAxisData.labelAngle) || 0;
    this.verticalLabels = tLabelAngle === 90;
    this.staggeredLabels = this.timeLineAxisData.labelStaggered;

    // --- Value Axis → Y axis (via individual template-bound properties) ---
    const vData = this.valueAxisData;
    const vTitleText = vData.titles
      .map((t) => t.text)
      .filter(Boolean)
      .join('\n');
    const vFirstTitle = vData.titles[0] || DisplayGraphComponent.EMPTY_TITLE;

    // Title properties
    this.valueAxisTitleText = vTitleText;
    this.valueAxisTitleAlignment = vFirstTitle.alignment;

    // Apply title text via chart instance API for post-render updates
    const chartInstance = this.chart?.instance;
    if (chartInstance) {
      chartInstance.option('valueAxis[0].title', {
        text: vTitleText || undefined,
        alignment: vFirstTitle.alignment,
        font: {
          family: vFirstTitle.fontFamily || 'Tahoma',
          size: this.resolveFontSize(vFirstTitle.fontSize),
          weight: vFirstTitle.bold ? 700 : this.resolveFontWeight(vFirstTitle.fontStyle),
          color: vFirstTitle.textColor || '#292e35',
        },
      });
    }

    // Label properties
    const labelAngle = parseFloat(vData.labelAngle) || 0;
    this.valueAxisLabelFont = {
      family: vData.labelFontFamily,
      size: this.resolveFontSize(vData.labelFontSize),
      weight: vData.labelBold ? 700 : this.resolveFontWeight(vData.labelFontStyle),
      color: vData.labelTextColor || '#767676',
      style: vData.labelItalic ? 'italic' : 'normal',
    };
    this.valueAxisLabelRotationAngle = labelAngle;

    // Scale properties
    /* eslint-disable @typescript-eslint/no-explicit-any */

    if (!vData.automaticScaling) {
      // Manual scaling — bind user values to Y-axis
      this.valueAxisTickInterval = vData.scaleTickInterval !== '' ? parseFloat(vData.scaleTickInterval) || 1 : 1;

      if (chartInstance) {
        const visualRange: Record<string, number> = {};
        if (vData.scaleMinimum !== '') visualRange.startValue = parseFloat(vData.scaleMinimum);
        if (vData.scaleMaximum !== '') visualRange.endValue = parseFloat(vData.scaleMaximum);
        if (Object.keys(visualRange).length > 0) {
          chartInstance.option('valueAxis[0].visualRange', visualRange);
        }
      }
    } else {
      this.valueAxisTickInterval = 1;
      if (chartInstance) {
        chartInstance.getValueAxis().visualRange({});
      }
    }

    // Strips
    this.valueAxisStrips = this.yInterlaced ? this.buildYStrips() : [];

    // Label format & decimals via chart instance
    if (chartInstance) {
      const decimals = vData.scaleDecimals !== '' ? parseInt(vData.scaleDecimals, 10) : undefined;
      const formatType = vData.scaleFormat || 'number';

      if (formatType === 'percentage') {
        chartInstance.option('valueAxis[0].label.format', {
          type: 'percent',
          precision: decimals,
        });
      } else if (formatType === 'currency') {
        chartInstance.option('valueAxis[0].label.format', {
          type: 'currency',
          precision: decimals,
        });
      } else if (formatType === 'scientific') {
        chartInstance.option('valueAxis[0].label.format', {
          type: 'exponential',
          precision: decimals,
        });
      } else if (decimals !== undefined) {
        chartInstance.option('valueAxis[0].label.format', {
          type: 'fixedPoint',
          precision: decimals,
        });
      } else {
        chartInstance.option('valueAxis[0].label.format', undefined);
      }
    }

    // --- Time Line Axis → X axis (argument axis title and labels via chart instance) ---
    if (chartInstance) {
      const tData = this.timeLineAxisData;
      const tAxisLabelAngle = parseFloat(tData.labelAngle) || 0;

      // Update template-bound properties for argument axis
      this.argumentAxisLabelRotationAngle = tAxisLabelAngle;
      this.argumentAxisLabelDisplayMode = tData.labelStaggered
        ? 'stagger'
        : tAxisLabelAngle !== 0
        ? 'rotate'
        : 'standard';

      // Recalculate margin based on the current label angle
      this.updateXAxisBottomMargin();

      // Apply argument axis configuration
      chartInstance.option('argumentAxis', this.buildArgumentAxisConfig(tData, this.showXLabels) as any);

      // Force chart to re-render with new axis configuration
      chartInstance.render();
    }

    // Text decoration is applied via onChartDrawn after the chart re-renders
  }

  private applyAxisTextDecoration(): void {
    const chartEl = this.elementRef.nativeElement.querySelector('dx-chart');
    if (!chartEl) return;

    // Value axis title (Y axis) — font styling via SVG attributes
    const vTitle = this.valueAxisData.titles[0];
    const vTitleText = this.valueAxisData.titles
      .map((t) => t.text)
      .filter(Boolean)
      .join('\n');
    if (vTitle && vTitleText) {
      const vDecoration = this.resolveTextDecoration(vTitle);
      chartEl.querySelectorAll('.dxc-val-title text, .dxc-val-title tspan').forEach((el: SVGElement) => {
        el.setAttribute('text-decoration', vDecoration);
        el.setAttribute('font-weight', vTitle.bold ? '700' : '400');
        el.setAttribute('font-style', vTitle.italic ? 'italic' : 'normal');
        el.setAttribute('fill', vTitle.textColor || '#292e35');
        el.setAttribute('font-family', vTitle.fontFamily || 'Tahoma');
        el.setAttribute('font-size', String(this.resolveFontSize(vTitle.fontSize)));
      });
    }

    // Argument axis title (X axis) — font styling via SVG attributes
    const tTitle = this.timeLineAxisData.titles[0];
    const tTitleText = this.timeLineAxisData.titles
      .map((t) => t.text)
      .filter(Boolean)
      .join('\n');
    if (tTitle && tTitleText) {
      const tDecoration = this.resolveTextDecoration(tTitle);
      chartEl.querySelectorAll('.dxc-arg-title text, .dxc-arg-title tspan').forEach((el: SVGElement) => {
        el.setAttribute('text-decoration', tDecoration);
        el.setAttribute('font-weight', tTitle.bold ? '700' : '400');
        el.setAttribute('font-style', tTitle.italic ? 'italic' : 'normal');
        el.setAttribute('fill', tTitle.textColor || '#292e35');
        el.setAttribute('font-family', tTitle.fontFamily || 'Tahoma');
        el.setAttribute('font-size', String(this.resolveFontSize(tTitle.fontSize)));
      });
    }

    // Collect Y-axis label elements (exclude title elements)
    const valTitleEls = new Set(chartEl.querySelectorAll('.dxc-val-title text, .dxc-val-title tspan'));
    const vLabelEls: SVGTextElement[] = [];
    chartEl.querySelectorAll('.dxc-val-elements text, .dxc-val-elements tspan').forEach((el: SVGTextElement) => {
      if (!valTitleEls.has(el)) {
        vLabelEls.push(el);
      }
    });

    // Y-axis labels — font style and text decoration
    const vLabelDec = this.resolveLabelTextDecoration(this.valueAxisData);
    const vLabelItalic = this.valueAxisData.labelItalic;
    if (vLabelDec !== 'none' || vLabelItalic) {
      vLabelEls.forEach((el) => {
        if (vLabelDec !== 'none') el.setAttribute('text-decoration', vLabelDec);
        if (vLabelItalic) el.setAttribute('font-style', 'italic');
      });
    }

    // Y-axis labels — rotation (SVG transform, since DevExtreme ignores rotationAngle on valueAxis)
    const vAngle = parseFloat(this.valueAxisData.labelAngle) || 0;
    if (vAngle !== 0) {
      vLabelEls.forEach((el) => {
        const bbox = el.getBBox();
        const cx = bbox.x + bbox.width / 2;
        const cy = bbox.y + bbox.height / 2;
        const existing = el.getAttribute('transform') || '';
        el.setAttribute('transform', `${existing} rotate(${vAngle}, ${cx}, ${cy})`);
      });
    }

    // Y-axis labels — stagger (offset alternate labels horizontally)
    if (this.valueAxisData.labelStaggered && vLabelEls.length > 1) {
      vLabelEls.forEach((el, idx) => {
        if (idx % 2 === 1) {
          const currentX = parseFloat(el.getAttribute('x') || '0');
          el.setAttribute('x', String(currentX - 20));
        }
      });
    }

    // Argument axis labels (X-axis labels) — font style and text decoration
    const tLabelDec = this.resolveLabelTextDecoration(this.timeLineAxisData);
    const tLabelItalic = this.timeLineAxisData.labelItalic;
    if (tLabelDec !== 'none' || tLabelItalic) {
      const argTitleEls = new Set(chartEl.querySelectorAll('.dxc-arg-title text, .dxc-arg-title tspan'));
      chartEl.querySelectorAll('.dxc-arg-elements text, .dxc-arg-elements tspan').forEach((el: SVGElement) => {
        if (!argTitleEls.has(el)) {
          if (tLabelDec !== 'none') el.setAttribute('text-decoration', tLabelDec);
          if (tLabelItalic) el.setAttribute('font-style', 'italic');
        }
      });
    }
  }

  private resolveTextDecoration(title: AxisTitleData): string {
    if (!title) return 'none';
    const parts: string[] = [];
    if (title.underline) parts.push('underline');
    if (title.strikeout) parts.push('line-through');
    return parts.length > 0 ? parts.join(' ') : 'none';
  }

  private resolveLabelTextDecoration(data: EditAxisTabData): string {
    const parts: string[] = [];
    if (data.labelUnderline) parts.push('underline');
    if (data.labelStrikeout) parts.push('line-through');
    return parts.length > 0 ? parts.join(' ') : 'none';
  }

  private resolveFontSize(size: string): number {
    return parseFloat(size) || 12;
  }

  private resolveFontWeight(fontStyle: string): number {
    return fontStyle === 'bold' || fontStyle === 'boldItalic' ? 700 : 400;
  }

  //apply the styles on the header
  getStyles() {
    return {
      color: this.graphTextColor ? this.graphTextColor : '#292e35',
      'font-family': this.graphFontFamily ? this.graphFontFamily : 'Lato',
      'text-align': 'center',
    };
  }

  updateYAxis(): void {
    // Grid is handled by template binding [visible]='yGrid'
    // Strips need to be updated for interlaced toggle
    this.valueAxisStrips = this.yInterlaced ? this.buildYStrips() : [];
  }

  private buildYStrips(): { startValue: number; endValue: number; color: string }[] {
    const vAxis = this.chart?.instance?.getValueAxis();
    if (!vAxis) return [];

    const range = vAxis.visualRange() ?? {};
    const start = typeof range.startValue === 'number' ? range.startValue : 0;
    const end = typeof range.endValue === 'number' ? range.endValue : 0;

    if (end <= start) return [];

    const step = this.valueAxisTickInterval > 0 ? this.valueAxisTickInterval : (end - start) / 10;
    const strips: { startValue: number; endValue: number; color: string }[] = [];
    let currentPos = Math.floor(start / step) * step;
    let shouldPaint = false;

    while (currentPos < end) {
      if (shouldPaint) {
        strips.push({
          startValue: currentPos,
          endValue: Math.min(currentPos + step, end),
          color: 'rgba(198, 198, 198, 1)',
        });
      }
      shouldPaint = !shouldPaint;
      currentPos += step;
    }

    return strips;
  }

  getStyles2() {
    return {
      color: this.graphTextColor2 ? this.graphTextColor2 : '#292e35',
      'font-family': this.graphFontFamily2 ? this.graphFontFamily2 : 'Lato',
      'font-size': '0.875rem',
      'margin-top': '0.5rem',
      'text-align': 'center',
    };
  }

  getStyles3() {
    return {
      color: this.graphTextColor3 ? this.graphTextColor3 : '#292e35',
      'font-family': this.graphFontFamily3 ? this.graphFontFamily3 : 'Lato',
      'font-size': '0.875rem',
      'margin-top': '0.5rem',
      'text-align': 'center',
    };
  }

  public getData(): void {
    this.options = this.restoredChartType
      ? { ...this.graphPayload, chartType: this.restoredChartType }
      : this.graphPayload;

    // Create dataSource only once and cache it
    if (!this.cachedDataSource) {
      // Check if we have cached data from storage
      if (this.indData?.length) {
        this.cachedDataSource = new DataSource({
          store: this.indData,
          paginate: false,
        });
        // Defer spinner hide until chart is actually painted (onChartDrawn)
        this.pendingSpinnerHide = true;
      } else {
        // Load data from API
        this.cachedDataSource = new DataSource({
          store: new CustomStore({
            load: () =>
              lastValueFrom(
                this.dashboardServiceApi.getIndicatorGraphData(this.options, this.options?.predefinedPeriod).pipe(
                  map((results) => {
                    this.rawIndicatorData = results;
                    return this.isPieChart ? this.buildDataForPieChart(results) : this.buildDataForCommonChart(results);
                  }),
                  tap((results) => {
                    this.indData = results;
                    this.saveDataToSessionStorage();
                    this.spinner.hide();
                    this.cd.markForCheck();
                  })
                )
              ),
            loadMode: 'raw',
          }),
          paginate: false,
        });
      }
    }

    this.dataSource = this.cachedDataSource;
    this.cd.markForCheck();

    requestAnimationFrame(() => {
      setTimeout(() => {
        this.applyAxisSettings();
        this.applyAxisConfigToInstance();
        this.cd.markForCheck();
      }, 0);
    });
  }

  toggleLegend(): void {
    this.closeAllDropdowns();
    this.includeLegendToggle = !this.includeLegendToggle;
    this.saveDataToSessionStorage();
  }

  hasFacilityData(facility: DictTerm): boolean {
    if (!this.chartData || this.chartData.length === 0) return false;
    return this.chartData.some((record) => {
      const seriesOid = this.getSeriesOid(this.indicators[0], facility);
      const value = record[seriesOid];
      return value !== undefined && value !== null && value !== '' && value !== 0;
    });
  }

  public get indicators(): DictTerm[] {
    return this.options?.Indicators;
  }

  public get includeLegend(): boolean {
    return this.options?.includeLegend;
  }

  public get facilities(): DictTerm[] {
    return this.options?.Facilities.Facilities;
  }

  public get chartType(): string {
    return this.options?.chartType ?? 'bar';
  }

  public get chartTheme(): string {
    return this.options?.chartTheme ?? 'Bright';
  }

  public getSeriesName(indicator: DictTerm, facility: DictTerm): string {
    // For crosstab graphs with single indicator, show only the crosstab value (facility) name
    // since the indicator name is already in the graph title
    const isCrosstabGraph = this.options?.CrossTab?.CrossTabVar?.OID && this.indicators?.length === 1;
    if (isCrosstabGraph) {
      return facility.Name;
    }
    return indicator.Name + ' (' + facility.Name + ')';
  }

  public get hasComaprisonYearandNotPeriod() {
    const isTrendPeriod = this?.options?.Trend === 'Period';

    return this.hasComparisonYear && !isTrendPeriod;
  }

  /**
   * Check if we should aggregate facility data (when ALL facilities checkbox is explicitly selected)
   * This is true only when user clicks the "Select all facilities" checkbox, not when manually selecting multiple facilities
   * Also returns true when there are no facilities in the data (e.g., multi-year comparisons without facility breakdown)
   */
  public get shouldAggregate(): boolean {
    // Aggregate if explicitly selected OR if facilities array is empty/missing
    const hasFacilities = this.facilities && this.facilities.length > 0;
    return this.options?.allFacilitiesSelected === true || !hasFacilities;
  }

  /**
   * Extract fiscal year from indicator name
   * Indicator names have format: "Name-YYYY-YYYY" (e.g., "AAB TEST RACE 09/08-2018-2019")
   * @param indicatorName - Full indicator name
   * @returns Fiscal year start (e.g., "2018") or empty string if not found
   */
  private extractFiscalYearFromIndicatorName(indicatorName: string): string {
    // Match pattern: -YYYY-YYYY (fiscal year range) or -YYYY (single year for same-year date ranges)
    const rangeMatch = indicatorName.match(/-(\d{4})-\d{4}$/);
    if (rangeMatch) {
      return rangeMatch[1]; // Fiscal year start from range
    }

    const singleYearMatch = indicatorName.match(/-(\d{4})$/);
    return singleYearMatch ? singleYearMatch[1] : '';
  }

  /**
   * buildDataForCommonChart - build the data object from API response
   * @param results - API response
   * @returns - data point object array
   */
  private buildDataForCommonChart(results: SmarTrackCompileGINDIndicator[]): unknown[] {
    let data = new Map<string, unknown>();
    const fiscalYearsSet = new Set<string>();

    // Check if all facilities are selected (aggregate mode)
    const shouldAggregate = this.shouldAggregate;

    for (let indicatorData of results) {
      // When ByFiscalYear is checked, extract fiscal year from indicator name ONCE
      // This ensures all periods for the same indicator use the same fiscal year
      const fiscalYearFromName = this.options?.ByFiscalYear
        ? this.extractFiscalYearFromIndicatorName(indicatorData.Indicator?.Name || '')
        : '';

      indicatorData.Values.map((v, ind) => {
        if (indicatorData.Labels[ind].Label !== 'Total') {
          const fullLabel = indicatorData.Labels[ind].Label;

          if (this.hasComaprisonYearandNotPeriod) {
            // Group by time period label, separate series per year
            const parts = fullLabel.split(' ');

            // Handle different trend formats:
            // Monthly: "Jun 2020" -> ["Jun", "2020"]
            // Quarterly: "Q1 2020" -> ["Q1", "2020"] OR "Quarter 1 2020" -> ["Quarter", "1", "2020"]
            // Yearly: "2020" -> ["2020"]
            // Semiannually: "First Half 2020" or "Second Half 2020"
            let periodLabel = '';
            let calendarYear = '';

            if (parts.length === 1) {
              // Yearly: "2020"
              periodLabel = parts[0];
              calendarYear = parts[0];
            } else if (parts.length === 2) {
              // Monthly: "Jun 2020" or Quarterly: "Q1 2020"
              // Also handles: "Jul-Mar 2026(FY)" when ByFiscalYear is checked
              periodLabel = parts[0];
              calendarYear = parts[1];
            } else if (parts.length >= 3) {
              // Quarterly: "Quarter 1 2020" or Semiannually: "First Half 2020"
              periodLabel = parts.slice(0, -1).join(' '); // Everything except last part
              calendarYear = parts[parts.length - 1]; // Last part is the year
            }

            // Strip "(FY)" suffix if present (when ByFiscalYear is checked)
            calendarYear = calendarYear.replace(/\(FY\)$/i, '');

            const monthOnly = periodLabel;

            // For Annually trend with full-year labels (API returns just the year, e.g. "2020"),
            // group all comparison years under a shared x-axis label derived from the date range
            // so bars appear grouped (e.g., "Jan-Dec") instead of one separate bar per year.
            const xAxisKey =
              this.options?.Trend === 'Annually' && parts.length === 1 ? this.getAnnualPeriodLabel() : monthOnly;

            // Adjust calendar year for periods that span across calendar years or for ByFiscalYear quirks
            // E.g., "Jul-Mar 2026" means July 2025 to March 2026, so we need year 2025 for calculation
            let adjustedCalendarYear = calendarYear;

            // Handle month-range periods (e.g., "Apr-Dec", "Jan-Mar") for all trends with ByFiscalYear
            if (periodLabel.includes('-') && this.options?.ByFiscalYear) {
              const months = periodLabel.split('-');
              if (months.length === 2) {
                const monthMap: Record<string, number> = {
                  Jan: 1,
                  Feb: 2,
                  Mar: 3,
                  Apr: 4,
                  May: 5,
                  Jun: 6,
                  Jul: 7,
                  Aug: 8,
                  Sep: 9,
                  Oct: 10,
                  Nov: 11,
                  Dec: 12,
                };
                const firstMonth = monthMap[months[0]];
                const lastMonth = monthMap[months[1]];

                // Get fiscal year start month
                // When ByFiscalYear is checked, use site parameter value
                // Otherwise, derive from StartDate
                let fiscalStartMonth = 7; // Default to July
                if (this.options?.ByFiscalYear) {
                  fiscalStartMonth = this.fiscalYearStartMonth;
                } else if (this.options?.StartDate) {
                  const startDateStr = this.options.StartDate;
                  const monthMatch = startDateStr.match(/^(\d{1,2})[\/\-]/) || startDateStr.match(/\-(\d{2})\-/);
                  if (monthMatch) {
                    fiscalStartMonth = parseInt(monthMatch[1], 10);
                  }
                }

                // If first month > last month, the period crosses calendar year boundary
                // E.g., "Jul-Mar" (7 > 3) means it spans two years
                if (firstMonth && lastMonth && firstMonth > lastMonth) {
                  // The year in the label represents the END year, so subtract 1 to get START year
                  adjustedCalendarYear = String(parseInt(calendarYear, 10) - 1);
                }
                // For Quarterly trends with ByFiscalYear, backend uses year+1 for Q2 and Q3
                // Q2 starts at fiscalStartMonth + 3, Q3 starts at fiscalStartMonth + 6
                else if (this.options?.Trend === 'Quarterly' && firstMonth) {
                  const q2StartMonth = ((fiscalStartMonth + 2) % 12) + 1; // +3 months from fiscal start
                  const q3StartMonth = ((fiscalStartMonth + 5) % 12) + 1; // +6 months from fiscal start

                  if (firstMonth === q2StartMonth || firstMonth === q3StartMonth) {
                    // Backend uses year+1 for Q2 and Q3, so subtract 1 to get correct year
                    adjustedCalendarYear = String(parseInt(calendarYear, 10) - 1);
                  }
                }
                // For Semiannually trends with ByFiscalYear, backend uses year+1 for the middle period
                // E.g., for FY starting in April: "Jul-Dec" period gets year+1 from backend
                // The middle period starts at fiscalStartMonth + 3
                else if (this.options?.Trend === 'Semiannually' && firstMonth) {
                  const middlePeriodStartMonth = ((fiscalStartMonth + 2) % 12) + 1; // +3 months from fiscal start

                  if (firstMonth === middlePeriodStartMonth) {
                    // Backend uses year+1 for this middle period, so subtract 1 to get correct year
                    adjustedCalendarYear = String(parseInt(calendarYear, 10) - 1);
                  }
                }
              }
            }

            // Determine fiscal year to use for grouping
            let fiscalYearStart: string;

            // When ByFiscalYear is checked AND we have a fiscal year in the indicator name,
            // use that instead of calculating from the label
            if (this.options?.ByFiscalYear && fiscalYearFromName) {
              fiscalYearStart = fiscalYearFromName;
            } else {
              // Calculate fiscal year from the period label (legacy behavior)
              if (this.options?.Trend === 'Annually') {
                // For split fiscal years (e.g., "Apr-Dec 2023" and "Jan-Mar 2024"), both parts
                // should belong to the same fiscal year (2023-2024)
                fiscalYearStart = adjustedCalendarYear
                  ? this.getFiscalYearStartFromMonthAndYear(
                      monthOnly,
                      adjustedCalendarYear,
                      !!this.options?.ByFiscalYear
                    )
                  : '';
              } else {
                // For other trends, calculate fiscal year based on the period
                fiscalYearStart = adjustedCalendarYear
                  ? this.getFiscalYearStartFromMonthAndYear(
                      monthOnly,
                      adjustedCalendarYear,
                      !!this.options?.ByFiscalYear
                    )
                  : '';
              }
            }

            if (fiscalYearStart) {
              fiscalYearsSet.add(fiscalYearStart);
            }

            let record = data.get(xAxisKey);
            if (!record) {
              record = { label: xAxisKey };
              data.set(xAxisKey, record);
            }

            // Use fiscal year start for series OID
            // Handle missing Facility property (use aggregated series OID as fallback)
            const seriesOid =
              shouldAggregate || !indicatorData.Facility
                ? this.getSeriesOidAggregated(indicatorData.Indicator, fiscalYearStart)
                : this.getSeriesOidWithYear(indicatorData.Indicator, indicatorData.Facility, fiscalYearStart);

            // Parse value safely
            const numericValue = parseFloat(v.Value) || 0;

            // Aggregate values when all facilities are selected
            if (shouldAggregate) {
              const previousValue = record[seriesOid] || 0;
              record[seriesOid] = previousValue + numericValue;
            } else {
              record[seriesOid] = numericValue;
            }
          } else {
            // No comparison year — use label as-is (original behavior)
            let record = data.get(fullLabel);
            if (!record) {
              record = { label: fullLabel };
              data.set(fullLabel, record);
            }

            // Handle missing Facility property (use aggregated series OID as fallback)
            const seriesOid =
              shouldAggregate || !indicatorData.Facility
                ? this.getSeriesOidAggregated(indicatorData.Indicator, '')
                : this.getSeriesOid(indicatorData.Indicator, indicatorData.Facility);

            // Parse value safely
            const numericValue = parseFloat(v.Value) || 0;

            // Aggregate values when all facilities are selected
            if (shouldAggregate) {
              const previousValue = record[seriesOid] || 0;
              record[seriesOid] = previousValue + numericValue;
            } else {
              record[seriesOid] = numericValue;
            }
          }
        }
      });
    }
    this.graphYears = Array.from(fiscalYearsSet).sort();

    // Limit to the most recent N fiscal years based on NoofComparisonPeriods
    // For Quarterly/Semiannual trends WITHOUT ByFiscalYear, skip slicing because early periods (Q1, Q2) can create
    // an extra fiscal year at the beginning that we need to keep
    // When ByFiscalYear is checked, always slice to remove the extra year
    // For Monthly and Annually trends, slice normally since Annually now uses calendar years directly
    const isQuarterlyOrSemiannual = this.options?.Trend === 'Quarterly' || this.options?.Trend === 'Semiannually';
    const shouldSlice = !isQuarterlyOrSemiannual || this.options?.ByFiscalYear;

    if (shouldSlice && this.options?.NoofComparisonPeriods && +this.options.NoofComparisonPeriods > 0) {
      const numYears = +this.options.NoofComparisonPeriods + 1; // Add 1 to include current year

      if (this.graphYears.length > numYears) {
        // Keep the most recent N+1 years (current year + N previous years)
        this.graphYears = this.graphYears.slice(-numYears);
      }

      // For Annually trend, backend already sends the correct years, so don't filter
      // The slicing above is sufficient
    }

    // If no comparison year, use a single empty-string year so template still renders series
    if (this.graphYears.length === 0) {
      this.graphYears = [''];
    }

    return Array.from(data.values());
  }

  /**
   * Derive a shared x-axis period label from the graph's start/end month options.
   * Used for Annually trend when the API returns just the year (e.g. "2020") so that
   * all comparison-year bars group under a single label (e.g. "Jan-Dec") instead of
   * each year appearing as its own x-axis entry.
   */
  private getAnnualPeriodLabel(): string {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    if (this.options?.StartDate && this.options?.EndDate) {
      let startMonth: number | undefined;
      let endMonth: number | undefined;

      const startStr = this.options.StartDate;
      const endStr = this.options.EndDate;

      if (startStr.includes('/')) {
        startMonth = parseInt(startStr.split('/')[0], 10);
      } else {
        const d = new Date(startStr);
        if (!isNaN(d.getTime())) startMonth = d.getMonth() + 1;
      }

      if (endStr.includes('/')) {
        endMonth = parseInt(endStr.split('/')[0], 10);
      } else {
        const d = new Date(endStr);
        if (!isNaN(d.getTime())) endMonth = d.getMonth() + 1;
      }

      if (startMonth >= 1 && startMonth <= 12 && endMonth >= 1 && endMonth <= 12) {
        return `${monthNames[startMonth - 1]}-${monthNames[endMonth - 1]}`;
      }
    }

    return 'Annual';
  }

  /**
   * Get fiscal year start year from period label and calendar year
   * @param periodLabel - Period label (e.g., "Jan", "Jun", "Q1", "Quarter 1", "First Half", "2020")
   * @param calendarYear - Calendar year as string
   * @returns Fiscal year start year as string
   */
  private getFiscalYearStartFromMonthAndYear(
    periodLabel: string,
    calendarYear: string,
    byFiscalYear: boolean = false
  ): string {
    // Get fiscal year start month
    // When byFiscalYear is true, use site parameter value
    // Otherwise, derive from StartDate
    let fiscalStartMonth = 7; // Default to July
    if (byFiscalYear) {
      fiscalStartMonth = this.fiscalYearStartMonth;
    } else if (this.options?.StartDate) {
      const startDateStr = this.options.StartDate;
      const monthMatch = startDateStr.match(/^(\d{1,2})[\/\-]/) || startDateStr.match(/\-(\d{2})\-/);
      if (monthMatch) {
        fiscalStartMonth = parseInt(monthMatch[1], 10);
      }
    }

    // Map month names to numbers
    const monthMap: Record<string, number> = {
      Jan: 1,
      Feb: 2,
      Mar: 3,
      Apr: 4,
      May: 5,
      Jun: 6,
      Jul: 7,
      Aug: 8,
      Sep: 9,
      Oct: 10,
      Nov: 11,
      Dec: 12,
      January: 1,
      February: 2,
      March: 3,
      April: 4,
      June: 6,
      July: 7,
      August: 8,
      September: 9,
      October: 10,
      November: 11,
      December: 12,
    };

    // Map quarterly periods to their starting month
    const quarterMap: Record<string, number> = {
      Q1: 1,
      Q2: 4,
      Q3: 7,
      Q4: 10,
      'Quarter 1': 1,
      'Quarter 2': 4,
      'Quarter 3': 7,
      'Quarter 4': 10,
    };

    // Map semiannual periods to their starting month
    // For calendar year: First Half = Jan (1), Second Half = Jul (7)
    // For fiscal year: First Half = fiscal start month, Second Half = fiscal start month + 6
    const semiannualMap: Record<string, number> =
      byFiscalYear && this.options?.Trend === 'Semiannually'
        ? {
            'First Half': fiscalStartMonth,
            'Second Half': ((fiscalStartMonth + 5) % 12) + 1, // +6 months from fiscal start
          }
        : {
            'First Half': 1,
            'Second Half': 7,
          };

    const year = parseInt(calendarYear, 10);

    // For Yearly trends, the label is just the year itself (e.g., "2020")
    // Return it as-is without fiscal year calculation
    if (periodLabel === calendarYear || /^\d{4}$/.test(periodLabel)) {
      // Yearly period - return the year directly
      return String(year);
    }

    let currentMonth: number;

    // Determine the period type and get the representative month
    if (monthMap[periodLabel]) {
      // Monthly period
      currentMonth = monthMap[periodLabel];
    } else if (quarterMap[periodLabel]) {
      // Quarterly period
      currentMonth = quarterMap[periodLabel];
    } else if (semiannualMap[periodLabel]) {
      // Semiannual period
      currentMonth = semiannualMap[periodLabel];
    } else if (periodLabel.includes('-')) {
      // Handle period ranges like "Apr-Dec" or "Jan-Mar" for Annually trends
      // Extract the first month from the range to determine fiscal year
      const firstMonthStr = periodLabel.split('-')[0];
      if (monthMap[firstMonthStr]) {
        currentMonth = monthMap[firstMonthStr];
      } else {
        // Unknown format - use fiscal start month
        currentMonth = fiscalStartMonth;
      }
    } else {
      // Unknown period - use fiscal start month
      currentMonth = fiscalStartMonth;
    }

    // If month is before fiscal year start, the fiscal year started in the previous calendar year
    // Example: If fiscal year starts in April (4), and current month is January (1), then FY started last year
    const fiscalYear = currentMonth < fiscalStartMonth ? year - 1 : year;

    return String(fiscalYear);
  }

  public getSeriesOidWithYear(indicator: DictTerm, facility: DictTerm, year: string): string {
    if (!indicator || !facility) {
      console.warn('Missing indicator or facility:', { indicator, facility });
      return 'unknown';
    }
    const safeyear = year ?? ''; // ← never let undefined through
    return 'val' + indicator.OID + '-' + facility.OID + (safeyear ? '-' + safeyear : '');
  }

  public getSeriesNameWithYear(indicator: DictTerm, facility: DictTerm, year: string): string {
    // For crosstab graphs with single indicator, show only the crosstab value (facility) name
    const isCrosstabGraph = this.options?.CrossTab?.CrossTabVar?.OID && this.indicators?.length === 1;
    const baseName = isCrosstabGraph ? facility.Name : indicator.Name + ' (' + facility.Name + ')';
    const safeYear = year ?? '';

    if (!safeYear) {
      return baseName;
    }

    // Check if fiscal year mode OR comparison years are enabled
    const showAsFiscalYear = this.options?.ByFiscalYear || this.hasComparisonYear;

    if (showAsFiscalYear && !safeYear.includes('-')) {
      // Convert calendar year to fiscal year range
      const calendarYear = parseInt(safeYear, 10);
      if (!isNaN(calendarYear)) {
        const fiscalYearRange = this.calculateFiscalYearRange(calendarYear);
        return baseName + ' -- ' + fiscalYearRange;
      }
    }

    return baseName + ' -- ' + safeYear;
  }

  /**
   * Calculate fiscal year range based on calendar year
   * @param calendarYear - Calendar year (fiscal year start year)
   * @returns Fiscal year range (e.g., "2024-2025") or single year (e.g., "2024") if selected date range is within same calendar year
   */
  private calculateFiscalYearRange(calendarYear: number): string {
    // Check if the selected date range is within a single calendar year
    if (this.options?.StartDate && this.options?.EndDate) {
      try {
        // Parse start and end dates
        let startDate: Date;
        let endDate: Date;

        // Handle different date formats (MM/DD/YYYY or YYYY-MM-DD)
        const startStr = this.options.StartDate;
        const endStr = this.options.EndDate;

        if (startStr.includes('/')) {
          const startParts = startStr.split('/');
          const endParts = endStr.split('/');

          if (startParts.length === 2) {
            // MM/YYYY format
            const [startMonth, startYr] = startParts.map(Number);
            startDate = new Date(startYr, startMonth - 1, 1);
            const [endMonth, endYr] = endParts.map(Number);
            endDate = new Date(endYr, endMonth - 1, 1);
          } else {
            // MM/DD/YYYY format
            const [startMonth, startDay, startYr] = startParts.map(Number);
            startDate = new Date(startYr, startMonth - 1, startDay);
            const [endMonth, endDay, endYr] = endParts.map(Number);
            endDate = new Date(endYr, endMonth - 1, endDay);
          }
        } else {
          // Assume ISO format
          startDate = new Date(startStr);
          endDate = new Date(endStr);
        }

        const dateStartYear = startDate.getFullYear();
        const dateEndYear = endDate.getFullYear();

        // If both dates are in the same calendar year, show only single year for all comparison years
        // Example: if date range is 1/2024 to 12/2024, show "2021", "2022", "2023", "2024" instead of "2021-2022", etc.
        if (dateStartYear === dateEndYear) {
          return `${calendarYear}`;
        }
      } catch (_e) {
        // If date parsing fails, fall through to default behavior
      }
    }

    // Default: show fiscal year range (e.g., "2024-2025")
    return `${calendarYear}-${calendarYear + 1}`;
  }

  public getSeriesOid(indicator: DictTerm, facility: DictTerm): string {
    if (!indicator || !facility) {
      console.warn('Missing indicator or facility:', { indicator, facility });
      return 'unknown';
    }
    return 'val' + indicator.OID + '-' + facility.OID;
  }

  /**
   * Get series OID for aggregated facility data (when all facilities are selected)
   * @param indicator - Indicator term
   * @param year - Optional year for series differentiation
   * @returns Series OID without facility information
   */
  public getSeriesOidAggregated(indicator: DictTerm, year: string): string {
    if (!indicator) {
      console.warn('Missing indicator:', { indicator });
      return 'unknown';
    }
    const safeYear = year ?? '';
    return 'val' + indicator.OID + (safeYear ? '-' + safeYear : '');
  }

  /**
   * Get series name for aggregated facility data (when all facilities are selected)
   * @param indicator - Indicator term
   * @param year - Optional year for series differentiation
   * @returns Series name with "(All Facilities)" label
   */
  public getSeriesNameAggregated(indicator: DictTerm, year: string): string {
    const baseName = indicator.Name + ' (All Facilities)';
    const safeYear = year ?? '';

    if (!safeYear) {
      return baseName;
    }

    // Check if fiscal year mode OR comparison years are enabled
    const showAsFiscalYear = this.options?.ByFiscalYear || this.hasComparisonYear;

    if (showAsFiscalYear && !safeYear.includes('-')) {
      // Convert calendar year to fiscal year range
      const calendarYear = parseInt(safeYear, 10);
      if (!isNaN(calendarYear)) {
        const fiscalYearRange = this.calculateFiscalYearRange(calendarYear);
        return baseName + ' -- ' + fiscalYearRange;
      }
    }

    return baseName + ' -- ' + safeYear;
  }

  /**
   * buildDataForPieChart - aggregate indicator data into a flat list for a single-series pie/doughnut chart.
   * Each slice represents one indicator–facility combination with the total value summed across all time periods.
   * When multiple facilities are selected, aggregates across all facilities.
   */
  private buildDataForPieChart(results: SmarTrackCompileGINDIndicator[]): { argument: string; value: number }[] {
    const aggregated = new Map<string, { argument: string; value: number }>();
    const shouldAggregate = this.shouldAggregate;

    for (const indicatorData of results) {
      // Use aggregated or facility-specific series key
      const key = shouldAggregate
        ? this.getSeriesOidAggregated(indicatorData.Indicator, '')
        : this.getSeriesOid(indicatorData.Indicator, indicatorData.Facility);

      const seriesName = shouldAggregate
        ? this.getSeriesNameAggregated(indicatorData.Indicator, '')
        : this.getSeriesName(indicatorData.Indicator, indicatorData.Facility);

      if (!aggregated.has(key)) {
        aggregated.set(key, { argument: seriesName, value: 0 });
      }

      const entry = aggregated.get(key);
      indicatorData.Values.forEach((v, ind) => {
        if (indicatorData.Labels[ind]?.Label !== 'Total') {
          entry.value += +v.Value || 0;
        }
      });
    }

    return Array.from(aggregated.values()).filter((d) => d.value !== 0);
  }

  closeAllDropdowns(): void {
    this.showGraphDropdown = false;
    this.showPaletteDropdown = false;
    this.showAxesDropdown = false;
  }

  toggleGraphDropdown() {
    const wasOpen = this.showGraphDropdown;
    this.closeAllDropdowns();
    this.showGraphDropdown = !wasOpen;
  }

  public customizeTooltip = (arg: TooltipCustomizationArg) => {
    const argument = arg.argument instanceof Date ? arg.argument.toDateString() : arg.argument;
    const value = parseFloat(arg.valueText).toLocaleString();

    // Build tooltip text with HTML formatting
    // Series name is displayed in normal font (not bold) and includes year range if applicable
    let tooltipText = `<div style="padding: 8px;">`;
    tooltipText += `<div style="margin-bottom: 4px;">${arg.seriesName}</div>`;
    tooltipText += `<div style="color: #666; margin-bottom: 4px;">${argument}</div>`;
    tooltipText += `<div style=" font-size: 14px;">${value}</div>`;
    tooltipText += `</div>`;

    return {
      html: tooltipText,
    };
  };

  selectChartType() {
    this.showGraphDropdown = false;
  }

  closeDropdown() {
    this.showGraphDropdown = false;
  }

  toggleAxesDropdown() {
    const wasOpen = this.showAxesDropdown;
    this.closeAllDropdowns();
    this.showAxesDropdown = !wasOpen;
  }

  togglePaletteDropdown(): void {
    const wasOpen = this.showPaletteDropdown;
    this.closeAllDropdowns();
    this.showPaletteDropdown = !wasOpen;
  }

  closePaletteDropdown(): void {
    this.showPaletteDropdown = false;
  }

  toggleDetailsPopup(): void {
    this.showDetailsPopup = !this.showDetailsPopup;
  }

  copyChartAsImage(): void {
    const chartWrapper = this.elementRef.nativeElement.querySelector('.chart-wrapper');
    const svgElement = chartWrapper?.querySelector('svg');
    if (!svgElement) return;

    const titleArea = this.elementRef.nativeElement.querySelector('.title-area');
    const titleElements: HTMLElement[] = titleArea ? Array.from(titleArea.querySelectorAll('h2, h4')) : [];

    const titleAreaStyles = titleArea ? window.getComputedStyle(titleArea) : null;
    const padding = titleAreaStyles ? parseFloat(titleAreaStyles.paddingTop) + parseFloat(titleAreaStyles.paddingBottom) : 0;

    const titles = titleElements
      .filter((el) => el.textContent?.trim())
      .map((el) => {
        const computed = window.getComputedStyle(el);
        return {
          text: el.textContent.trim(),
          font: `${computed.fontWeight} ${computed.fontSize} ${computed.fontFamily}`,
          color: computed.color,
          lineHeight: parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.4,
        };
      });

    Utilities.copySvgAsImage(svgElement, titles, padding).then(() => {
      this.toastService.genericToast('Graph copied as an image', 'You can now paste it anywhere you need.', 'success');
    });
  }

  private updateDetailProperties(payload: SmarTrackCompile): void {
    this.detailStartDate = payload?.StartDate ?? '';
    this.detailEndDate = payload?.EndDate ?? '';
    this.detailTrend = payload?.Trend ?? '';
    this.detailIndicators = payload?.Indicators?.map((i: DictTerm) => i.Name).join(', ') ?? '';
    const fac = payload?.Facilities;
    this.detailFacilities = fac?.AllFacilities
      ? 'All facilities'
      : fac?.Facilities?.map((f: DictTerm) => f.Name).join(', ') ?? '';
  }

  applyTheme(paletteName: string): void {
    this.chartPalette = paletteName;

    // Wait for chart to re-render with new palette, then extract colors
    setTimeout(() => {
      this.extractColorsFromChart();

      // Update edit legends modal with new legend items from the chart
      if (this.editLegendsModal) {
        const legendItems = this.buildLegendItems();
        this.editLegendsModal.setLegendItems(legendItems);
      }
    }, 10);

    this.closePaletteDropdown();
    this.saveDataToSessionStorage();
  }

  customizeLegendItems = (items: { text: string; visible: boolean }[]) => {
    // If legend is explicitly toggled off, hide all items
    if (!this.includeLegendToggle) {
      return [];
    }
    // If legend is toggled on, show all items
    return items;
  };

  @HostListener('window:resize')
  onResize() {
    this.chartMargin = { left: 10, right: 10, top: 10, bottom: 10 };
  }

  public saveForm(): void {}

  protected cleanUpForm(): void {}

  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: {} };
  }

  public get isPolarChart(): boolean {
    return this.dashboardService.isPolarChart(this.options?.chartType);
  }

  private mapChartType(key: string): string {
    switch (key) {
      case 'Area':
        return 'area';

      case 'Line':
        return 'line';

      case 'Bar':
        return 'bar';

      case 'Scatter':
        return 'scatter';

      case 'steparea':
        return 'stepArea';

      case 'stackedarea':
        return 'stackedArea';

      case 'stackedBar':
        return 'stackedBar';

      case 'pie':
        return 'pie';

      case 'doughnut':
        return 'doughnut';

      case 'Polar_Area':
        return 'Polar_Area';

      case 'Polar_Scatter':
        return 'Polar_Scatter';

      default:
        return 'bar';
    }
  }

  get isPieChart(): boolean {
    return this.chartType === 'pie' || this.chartType === 'doughnut';
  }

  get hasComparisonYear(): boolean {
    return this.options?.NoofComparisonPeriods && +this.options.NoofComparisonPeriods > 0;
  }

  isChartTypeDisabled(key: string): boolean {
    // Disable all special chart types for crosstab and provider graphs
    if (this.isCrosstabGraph || this.isProviderGraph) {
      return key === 'pie' || key === 'doughnut' || key === 'Polar_Area' || key === 'Polar_Scatter';
    }

    // Only check special chart types for regular graphs
    if (key !== 'pie' && key !== 'doughnut' && key !== 'Polar_Area' && key !== 'Polar_Scatter') return false;

    // Pie and doughnut charts: disabled if comparison years OR multiple indicators
    if (key === 'pie' || key === 'doughnut') {
      return this.hasComparisonYear || this.indicators?.length > 1;
    }

    // Polar charts (Polar_Area, Polar_Scatter): only disabled if comparison years
    // Multiple indicators are now allowed for polar charts
    return this.hasComparisonYear;
  }

  get isCartesianChart(): boolean {
    return !this.isPieChart && !this.isPolarChart;
  }
  public get isCommonChart(): boolean {
    return this.dashboardService.isCommonChart(this.options?.chartType);
  }

  isSelectedChartType(key: string): boolean {
    return this.chartType === this.mapChartType(key);
  }

  changeGraph(key: string): void {
    const previousChartType = this.options?.chartType;

    this.options = {
      ...this.options,
      chartType: this.mapChartType(key),
    };

    this.showGraphDropdown = false;

    // Check if we have raw indicator data to rebuild the chart
    if (!this.rawIndicatorData?.length) {
      console.warn('No raw indicator data available to rebuild chart');
      return;
    }

    // Clear cached data source to force a fresh rebuild
    this.cachedDataSource = null;

    // Load appropriate data source based on chart type
    if (this.isPolarChart) {
      this.loadPolarDataSource();
    } else {
      this.loadChartDataSource();
    }

    // Reapply axis settings when switching between chart type categories
    const wasPieOrPolar = ['pie', 'doughnut', 'Polar_Area', 'Polar_Scatter'].includes(previousChartType);
    const isNowRegularChart = this.isCommonChart && !this.isPieChart;
    const needsAxisReapply = (wasPieOrPolar && isNowRegularChart) || this.isPolarChart;

    if (needsAxisReapply) {
      setTimeout(() => {
        this.applyAxisSettings();
        this.applyAxisConfigToInstance();
      }, 10);
    }

    this.saveDataToSessionStorage();
    this.cdr.markForCheck();
  }

  private loadChartDataSource(): void {
    const data = this.buildDataForCommonChart(this.rawIndicatorData);
    if (this.isPieChart) {
      this.chartData = data;
    }

    this.createAndLoadDataSource(data);
  }

  private loadPolarDataSource(): void {
    const polarData = this.buildDataForPolarChart(this.rawIndicatorData);
    this.chartData = polarData;
    this.createAndLoadDataSource(polarData);
  }

  private createAndLoadDataSource(data: unknown[]): void {
    const newDataSource = new DataSource({
      store: new CustomStore({
        load: () => Promise.resolve(data),
        loadMode: 'raw',
      }),
      paginate: false,
    });

    this.dataSource = newDataSource;
    this.indData = data;

    // Force chart to reload the data with a slight delay to ensure proper rendering
    setTimeout(() => {
      this.dataSource?.reload().then(() => this.cdr.markForCheck());
    }, 0);
  }

  /**
   * buildDataForPolarChart - build the data object from API response
   * @param results - API response
   * @returns - data point object array
   */
  private buildDataForPolarChart(results: SmarTrackCompileGINDIndicator[]): unknown[] {
    //get the processed data same as common chart
    let rawData = [...this.buildDataForCommonChart(results)];
    //monthlyDataMap will contains the unique month name for which data points are available
    let monthlyDataMap: Map<string, { [key: string]: string | number }> = new Map();
    rawData.forEach((item: { label: string }) => {
      let month = item?.label.split(' ')[0];
      // check if key exist then add the property which are of number type to property of map entry
      //set the modified object again in the Map
      if (monthlyDataMap.get(month)) {
        let monthlyData = monthlyDataMap.get(month);
        Object.keys(item).forEach((key) => {
          if (typeof item[key] === 'number') {
            monthlyData[key] = (monthlyData[key].toString() || '0') + item[key];
          }
        });
        monthlyDataMap.set(month, monthlyData);
      } else {
        let monthlyData = { arg: month, ...item };
        delete monthlyData?.label;
        monthlyDataMap.set(month, monthlyData);
      }
    });
    return [...monthlyDataMap.values()];
  }

  /**
   * Open providers graph view - shows indicator selection in sidebar
   */
  openProvidersGraph(): void {
    // Check if sidebar is already open
    const isOpen = this.sidebarService.showCrossTabSidebar.value;
    const currentDetails = this.sidebarService.crossTabDetails.value;
    const isProviderMode = currentDetails?.crossTabs?.[0]?.CrossTabType === 'PROVIDER';

    // If sidebar is open and already in provider mode, close it
    if (isOpen && isProviderMode) {
      this.sidebarService.requestCloseCrossTabSidebar();
      this.sidebarService.setCrossTabSidebarStatus(false);
      this.sidebarService.setCrossTabDetails(null);
      this.sidebarService.crossTabCheckedCount.set(0);
      this.cdr.detectChanges();
      return;
    }

    // If sidebar is open but in crosstab mode, close it first
    if (isOpen) {
      this.sidebarService.requestCloseCrossTabSidebar();
      this.sidebarService.setCrossTabSidebarStatus(false);
      this.sidebarService.setCrossTabDetails(null);
      this.sidebarService.crossTabCheckedCount.set(0);
      this.cdr.detectChanges();
    }

    // Open sidebar with indicators for provider graph view
    if (!this.rawIndicatorData || this.rawIndicatorData.length === 0) {
      this.toastr.info('No indicators available');
      return;
    }

    // Convert indicators to crosstab format for display in sidebar (using PROVIDER type)
    const indicatorForProviders = this.rawIndicatorData.map((indData, index) => {
      // Include facility name if available to distinguish duplicate indicators
      const indicatorName = indData.Indicator?.Name || `Indicator ${index + 1}`;
      let displayName = indicatorName;

      if (indData.Facility?.Name) {
        // Specific facility selected
        displayName = `${indicatorName} (${indData.Facility.Name})`;
      } else if (this.options?.allFacilitiesSelected || this.options?.Facilities?.AllFacilities) {
        // All facilities selected
        displayName = `${indicatorName} (All Facilities)`;
      }

      return {
        CrossTabVar: {
          OID: indData.Indicator?.OID || index,
          Name: displayName,
          Code: indData.Indicator?.Code || '',
        },
        CrossTabDict: null,
        CrossTabDictNumber: null,
        CrossTabType: 'PROVIDER',
        CrossTabEntries: [],
        CrossTabCount: (indData.Providers?.length || 0).toString(),
        CrossTabSetItems: null,
        isSelected: false,
      };
    });

    // Use setTimeout to ensure proper state transition
    setTimeout(() => {
      this.sidebarService.crossTabCheckedCount.set(0);
      this.sidebarService.setCrossTabDetails({
        crossTabs: indicatorForProviders,
        profileOID: 0,
        profileName: 'Provider Graph - Select Indicator',
        checkedCount: 0,
        startDate: this.options?.StartDate || '',
        endDate: this.options?.EndDate || '',
        trend: this.options?.Trend || 'Quarterly',
        facilities: this.facilities?.map((fac) => fac.Name).join(', ') || 'All facilities',
      } as any);
      this.sidebarService.setCrossTabSidebarStatus(true);
      this.cdr.detectChanges();
    }, 100);
  }

  /**
   * Open crosstabs graph view - shows indicator selection in sidebar
   */
  openCrosstabsGraph(): void {
    // Check if sidebar is already open
    const isOpen = this.sidebarService.showCrossTabSidebar.value;
    const currentDetails = this.sidebarService.crossTabDetails.value;
    const isCrosstabMode = currentDetails?.crossTabs?.[0]?.CrossTabType === 'INDICATOR';

    // If sidebar is open and already in crosstab mode, close it
    if (isOpen && isCrosstabMode) {
      this.sidebarService.requestCloseCrossTabSidebar();
      this.sidebarService.setCrossTabSidebarStatus(false);
      this.sidebarService.setCrossTabDetails(null);
      this.sidebarService.crossTabCheckedCount.set(0);
      this.cdr.detectChanges();
      return;
    }

    // If sidebar is open but in provider mode, close it first
    if (isOpen) {
      this.sidebarService.requestCloseCrossTabSidebar();
      this.sidebarService.setCrossTabSidebarStatus(false);
      this.sidebarService.setCrossTabDetails(null);
      this.sidebarService.crossTabCheckedCount.set(0);
      this.cdr.detectChanges();
    }

    // Open sidebar with indicators for graph view
    if (!this.rawIndicatorData || this.rawIndicatorData.length === 0) {
      this.toastr.info('No indicators available');
      return;
    }

    // Convert indicators to crosstab format for display in sidebar
    const indicatorCrossTabs = this.rawIndicatorData.map((indData, index) => {
      // Include facility name if available to distinguish duplicate indicators
      const indicatorName = indData.Indicator?.Name || `Indicator ${index + 1}`;
      let displayName = indicatorName;

      if (indData.Facility?.Name) {
        // Specific facility selected
        displayName = `${indicatorName} (${indData.Facility.Name})`;
      } else if (this.options?.allFacilitiesSelected || this.options?.Facilities?.AllFacilities) {
        // All facilities selected
        displayName = `${indicatorName} (All Facilities)`;
      }

      return {
        CrossTabVar: {
          OID: indData.Indicator?.OID || index,
          Name: displayName,
          Code: indData.Indicator?.Code || '',
        },
        CrossTabDict: null,
        CrossTabDictNumber: null,
        CrossTabType: 'INDICATOR',
        CrossTabEntries: [],
        CrossTabCount: (indData.CrossTabValues?.length || 0).toString(),
        CrossTabSetItems: null,
        isSelected: false,
      };
    });

    // Use setTimeout to ensure proper state transition
    setTimeout(() => {
      this.sidebarService.crossTabCheckedCount.set(0);
      this.sidebarService.setCrossTabDetails({
        crossTabs: indicatorCrossTabs,
        profileOID: 0,
        profileName: 'Graph View - Select Indicator',
        checkedCount: 0,
        startDate: this.options?.StartDate || '',
        endDate: this.options?.EndDate || '',
        trend: this.options?.Trend || 'Quarterly',
        facilities: this.facilities?.map((fac) => fac.Name).join(', ') || 'All facilities',
      } as any);
      this.sidebarService.setCrossTabSidebarStatus(true);
      this.cdr.detectChanges();
    }, 100);
  }

  /**
   * Called from sidebar when indicator is selected
   */
  public onIndicatorSelectedFromSidebar(indicatorOID: number): void {
    // Check if we're in provider mode or crosstab mode by checking the sidebar's crossTabs
    const crossTabDetails = this.sidebarService.crossTabDetails.value;
    const isProviderMode =
      crossTabDetails?.crossTabs?.length > 0 && crossTabDetails.crossTabs[0]?.CrossTabType === 'PROVIDER';

    if (isProviderMode) {
      this.loadProviderItemsIntoSidebar(indicatorOID);
    } else {
      this.loadCrosstabItemsIntoSidebar(indicatorOID);
    }
  }

  /**
   * Load provider items into sidebar for the selected indicator
   */
  private loadProviderItemsIntoSidebar(selectedIndicatorOID: number): void {
    // Find the indicator data
    const indicatorData = this.rawIndicatorData?.find((ind) => ind.Indicator?.OID === selectedIndicatorOID);

    if (!indicatorData || !indicatorData.Providers || indicatorData.Providers.length === 0) {
      this.toastr.info('No provider data available for the selected indicator');
      return;
    }

    // Get the formatted indicator name from the sidebar's crossTabs
    const crossTabDetails = this.sidebarService.crossTabDetails.value;
    const selectedCrossTab = crossTabDetails?.crossTabs?.find((ct) => ct.CrossTabVar?.OID === selectedIndicatorOID);
    const formattedIndicatorName = selectedCrossTab?.CrossTabVar?.Name || indicatorData.Indicator?.Name || '';

    // Extract provider items from the API response
    const providerItems: Array<{ Value: string; Count: number; OID?: number }> = [];
    indicatorData.Providers.forEach((provider) => {
      if (provider.Provider && provider.Provider.Name) {
        providerItems.push({
          Value: provider.Provider.Name,
          Count: parseInt(provider.ProviderCount || '0', 10),
          OID: provider.Provider.OID,
        });
      }
    });

    const providerVar = indicatorData.Providers[0]?.ProviderVar;

    // Prepare graph details for the sidebar
    const graphDetails = {
      startDate: this.options?.StartDate || 'N/A',
      endDate: this.options?.EndDate || 'N/A',
      trend: this.options?.Trend || 'N/A',
      facilities: this.facilities?.map((fac) => fac.Name).join(', ') || 'All Facilities',
    };

    // Wait for ViewChild to be available, then load data
    setTimeout(() => {
      if (this.crosstabSidebar) {
        // Store indicator data and provider var details with formatted name
        this.crosstabSidebar.selectedIndicatorData = {
          ProviderVar: providerVar,
          indicatorOID: indicatorData.Indicator?.OID || 0,
          indicatorName: formattedIndicatorName,
        };

        // Update crossTabData in sidebar for graph details
        this.crosstabSidebar.crossTabData = {
          ...this.crosstabSidebar.crossTabData,
          startDate: graphDetails.startDate,
          endDate: graphDetails.endDate,
          trend: graphDetails.trend,
          facilities: graphDetails.facilities,
        } as any;

        // Load provider items
        this.crosstabSidebar.loadProviderItemsForIndicator(providerItems);

        // Show the provider items view
        this.crosstabSidebar.showProviderItemsSelectionView();
      }
    }, 100);
  }

  /**
   * Load crosstab items into sidebar for the selected indicator
   */
  private loadCrosstabItemsIntoSidebar(selectedIndicatorOID: number): void {
    // Find the indicator data
    const indicatorData = this.rawIndicatorData?.find((ind) => ind.Indicator?.OID === selectedIndicatorOID);

    if (!indicatorData || !indicatorData.CrossTabValues || indicatorData.CrossTabValues.length === 0) {
      this.toastr.info('No crosstab data available for the selected indicator');
      return;
    }

    // Get the formatted indicator name from the sidebar's crossTabs
    const crossTabDetails = this.sidebarService.crossTabDetails.value;
    const selectedCrossTab = crossTabDetails?.crossTabs?.find((ct) => ct.CrossTabVar?.OID === selectedIndicatorOID);
    const formattedIndicatorName = selectedCrossTab?.CrossTabVar?.Name || indicatorData.Indicator?.Name || '';

    // Extract crosstab items for the selected indicator
    const crosstabItems: Array<{ Value: string; Count: number; OID?: number }> = [];
    indicatorData.CrossTabValues.forEach((crossTabValue) => {
      if (crossTabValue.CrossTabEntries && crossTabValue.CrossTabEntries.length > 0) {
        const entry = crossTabValue.CrossTabEntries[0];
        if (entry.CrossTabDictEntry && entry.CrossTabDictEntry.Name) {
          crosstabItems.push({
            Value: entry.CrossTabDictEntry.Name,
            Count: parseInt(crossTabValue.CrossTabCount || '0', 10),
            OID: entry.CrossTabDictEntry.OID,
          });
        }
      }
    });

    const crossTabVar = indicatorData.CrossTabValues[0]?.CrossTabVar;

    // Prepare graph details for the sidebar
    const graphDetails = {
      startDate: this.options?.StartDate || 'N/A',
      endDate: this.options?.EndDate || 'N/A',
      trend: this.options?.Trend || 'N/A',
      facilities: this.facilities?.map((fac) => fac.Name).join(', ') || 'All Facilities',
    };

    // Wait for ViewChild to be available, then load data
    setTimeout(() => {
      if (this.crosstabSidebar) {
        // Store indicator data and graph details with formatted name
        this.crosstabSidebar.selectedIndicatorData = {
          CrossTabVar: crossTabVar,
          indicatorOID: indicatorData.Indicator?.OID || 0,
          indicatorName: formattedIndicatorName,
        };

        // Update crossTabData in sidebar for graph details
        this.crosstabSidebar.crossTabData = {
          ...this.crosstabSidebar.crossTabData,
          startDate: graphDetails.startDate,
          endDate: graphDetails.endDate,
          trend: graphDetails.trend,
          facilities: graphDetails.facilities,
        } as any;

        // Load crosstab items
        this.crosstabSidebar.loadCrosstabItemsForIndicator(crosstabItems);

        // Show the crosstab items view
        this.crosstabSidebar.showCrosstabItemsSelectionView();
      }
    }, 100);
  }

  /**
   * Open crosstab items selection modal for specific indicator
   */
  /**
   * Apply crosstab selection from sidebar - opens new pill with unique route
   */
  private applyCrosstabSelectionFromSidebar(data: SidebarSelectionData): void {
    const selectedItems = data.selectedItems;
    const indicatorData = data.indicator;
    const indicatorOID = indicatorData.indicatorOID;
    const indicatorName = indicatorData.indicatorName;
    const crosstabVarName = indicatorData.CrossTabVar?.Name || '';
    const crosstabVarOID = indicatorData.CrossTabVar?.OID || 0;
    const crosstabVarCode = indicatorData.CrossTabVar?.Code || '';

    console.log('Applying crosstab selection from sidebar:', {
      indicatorOID,
      indicatorName,
      crosstabVarName,
      selectedItems,
    });

    // Map selected crosstab items to DictTerm format for Facilities array
    // Include count in the name for legend display
    const facilitiesFromCrosstab: DictTerm[] = selectedItems.map((item: SelectedSidebarItem) => ({
      OID: item.OID || 0,
      Name: `${item.Value} (${item.Count})`,
      Code: item.Value,
    }));

    // Build the options for the graph with crosstab filters
    // Explicitly preserve chartType from current graph
    const crosstabOptions: SmarTrackCompile = {
      ...this.options,
      chartType: this.options?.chartType || 'bar', // Explicitly preserve current chart type
      Indicators: [{ OID: indicatorOID, Name: indicatorName, Code: this.options.Indicators[0]?.Code || '' }],
      Facilities: {
        ...this.options.Facilities,
        Facilities: facilitiesFromCrosstab,
      },
      allFacilitiesSelected: false, // Explicitly set to false for crosstab filtering
      CrossTab: {
        CrossTabVar: {
          OID: crosstabVarOID,
          Name: crosstabVarName,
          Code: crosstabVarCode,
        },
        CrossTabType: 'DICT',
        CrossTabEntries: selectedItems.map((item: SelectedSidebarItem) => ({
          CrossTabDictEntry: {
            OID: item.OID || 0,
            Name: item.Value,
            Code: item.Value,
          },
        })),
        CrossTabCount: selectedItems.length.toString(),
      },
    };

    // Use a single component key for all crosstab graphs
    // This ensures only one crosstab graph pill exists at a time
    const componentKey = 'INDICATOR_GRAPH_CROSSTAB';

    // Build pill description
    const pillDescription = `${indicatorName} - ${crosstabVarName}`;

    // Close the sidebar before navigating to pill
    this.sidebarService.setCrossTabSidebarStatus(false);
    this.showCrossTabSidebar = false;

    // Build unique route for crosstab component
    const newRoute = `/reporting/display-graph-crosstab/${this.functionCode}`;

    // Check if a pill with this componentKey already exists
    const existingItem = this.openItemsService.getItemByProp('componentKey', componentKey);

    let pillIndex: number;

    if (existingItem && !existingItem.isHidden) {
      // Pill already exists - update its data and navigate to it
      pillIndex = existingItem.id;

      // Update the pill description in case it changed
      this.openItemsService.setItemDescription(pillIndex, pillDescription);

      // Update session storage data for the existing pill
      const storageKey = `OpenItems|${pillIndex}`;
      const storageData: DisplayGraphStorageEntity = {
        ...this.getDataToStore(),
        options: crosstabOptions,
        rawIndicatorData: undefined,
        indData: undefined,
        chartData: undefined,
        shouldAutoOpenSidebar: false, // Don't auto-open sidebar for updated pill
      };
      sessionStorage.setItem(storageKey, JSON.stringify(storageData));
    } else {
      // Create new pill
      pillIndex = this.openItemsService.registerItem('Crosstab Graph', pillDescription, newRoute, componentKey);

      // Store crosstab data in session storage with correct key
      const storageKey = `OpenItem_${componentKey}`;
      const storageData: DisplayGraphStorageEntity = {
        ...this.getDataToStore(),
        options: crosstabOptions,
        rawIndicatorData: undefined,
        indData: undefined,
        chartData: undefined,
        shouldAutoOpenSidebar: true, // Auto-open sidebar for new crosstab pill
      };
      sessionStorage.setItem(storageKey, JSON.stringify(storageData));
    }

    // Set graphPayload for the component (BehaviorSubject will hold the value)
    this.dashboardService.graphPayload$.next(crosstabOptions);

    // Select the pill (existing or new)
    this.openItemsService.selectItem(pillIndex);

    // Navigate to the crosstab component route
    this.router.navigate([newRoute]);
  }

  /**
   * Apply provider selection from sidebar - opens new pill with unique route
   */
  private applyProviderSelectionFromSidebar(data: SidebarSelectionData): void {
    const selectedItems = data.selectedItems;
    const indicatorData = data.indicator;
    const indicatorOID = indicatorData.indicatorOID;
    const indicatorName = indicatorData.indicatorName;
    const providerVarName = indicatorData.ProviderVar?.Name || '';
    const providerVarOID = indicatorData.ProviderVar?.OID || 0;
    const providerVarCode = indicatorData.ProviderVar?.Code || '';

    // Map selected provider items to DictTerm format (using as Facilities for graph display)
    const providersAsFacilities: DictTerm[] = selectedItems.map((item: SelectedSidebarItem) => ({
      OID: item.OID || 0,
      Name: item.Value,
      Code: item.Value,
    }));

    // Build the options for the graph with provider filters
    // We store provider info in CrossTab structure for consistency
    // Explicitly preserve chartType from current graph
    const providerOptions: SmarTrackCompile = {
      ...this.options,
      chartType: this.options?.chartType || 'bar', // Explicitly preserve current chart type
      Indicators: [{ OID: indicatorOID, Name: indicatorName, Code: this.options.Indicators[0]?.Code || '' }],
      Facilities: {
        ...this.options.Facilities,
        Facilities: providersAsFacilities,
      },
      allFacilitiesSelected: false,
      CrossTab: {
        CrossTabVar: {
          OID: providerVarOID,
          Name: providerVarName,
          Code: providerVarCode,
        },
        CrossTabType: 'PROVIDER',
        CrossTabEntries: selectedItems.map((item: SelectedSidebarItem) => ({
          CrossTabDictEntry: {
            OID: item.OID || 0,
            Name: item.Value,
            Code: item.Value,
          },
        })),
        CrossTabCount: selectedItems.length.toString(),
      },
    };

    // Use a single component key for all provider graphs
    // This ensures only one provider graph pill exists at a time
    const componentKey = 'INDICATOR_GRAPH_PROVIDER';

    // Build pill description
    const pillDescription = `${indicatorName} - ${providerVarName}`;

    // Close the sidebar
    this.sidebarService.setCrossTabSidebarStatus(false);
    this.sidebarService.setCrossTabDetails(null);
    this.sidebarService.crossTabCheckedCount.set(0);

    // Build unique route for provider component
    const newRoute = `/reporting/display-graph-provider/${this.functionCode}`;

    // Check if a pill with this componentKey already exists
    const existingItem = this.openItemsService.getItemByProp('componentKey', componentKey);

    let pillIndex: number;

    if (existingItem && !existingItem.isHidden) {
      // Pill already exists - update its data and navigate to it
      pillIndex = existingItem.id;

      // Update the pill description in case it changed
      this.openItemsService.setItemDescription(pillIndex, pillDescription);

      // Update session storage data for the existing pill
      const storageKey = `OpenItems|${pillIndex}`;
      const storageData: DisplayGraphStorageEntity = {
        ...this.getDataToStore(),
        options: providerOptions,
        rawIndicatorData: undefined,
        indData: undefined,
        chartData: undefined,
        shouldAutoOpenSidebar: false, // Don't auto-open sidebar for updated pill
      };
      sessionStorage.setItem(storageKey, JSON.stringify(storageData));
    } else {
      // Create new pill
      pillIndex = this.openItemsService.registerItem('Provider Graph', pillDescription, newRoute, componentKey);

      // Store provider data in session storage with correct key
      const storageKey = `OpenItem_${componentKey}`;
      const storageData: DisplayGraphStorageEntity = {
        ...this.getDataToStore(),
        options: providerOptions,
        rawIndicatorData: undefined,
        indData: undefined,
        chartData: undefined,
        shouldAutoOpenSidebar: true, // Auto-open sidebar for new provider pill
      };
      sessionStorage.setItem(storageKey, JSON.stringify(storageData));
    }

    // Set graphPayload for the component (BehaviorSubject will hold the value)
    this.dashboardService.graphPayload$.next(providerOptions);

    // Select the pill (existing or new)
    this.openItemsService.selectItem(pillIndex);

    // Navigate to the provider component route
    this.router.navigate([newRoute]);
  }
}
