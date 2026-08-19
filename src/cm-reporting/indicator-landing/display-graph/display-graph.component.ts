import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnInit,
  ViewChild,
  signal,
} from '@angular/core';
import DataSource from 'devextreme/data/data_source';
import CustomStore from 'devextreme/data/custom_store';
import {
  CoreService as ApiCoreService,
  DashboardService as DashboardServiceAPI,
  DictTerm,
  IndicatorProfileService,
  MidasFunctions,
  SmarTrackCompileDrillDownInput,
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileGINDIndicator,
  SmarTrackCompileProfileType,
} from 'projects/cm-midas-api';

export enum DrillDownType {
  Manual = 'M',
  Registrant = 'P',
  NotAvailable = 'X',
}
import { CoreService } from 'src/cm-services/public-api';
import { AccessLogService, AuthenticationService, LockingService, PatientService } from 'src/cm-services/public-api';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DxChartComponent, DxChartModule, DxPieChartModule, DxPolarChartModule } from 'devextreme-angular';
import { PointClickEvent, SeriesClickEvent, LegendClickEvent } from 'devextreme/viz/chart';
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
import { SidebarCommentsService, SelectedSidebarItem } from 'src/cm-services/app/sidebar-comments.service';
import { GraphDataTransformationService } from 'src/cm-services/app/graph-data-transformation.service';
import { GraphAxisConfigurationService } from 'src/cm-services/app/graph-axis-configuration.service';
import { GraphNavigationService } from 'src/cm-services/app/graph-navigation.service';
import { GraphRenderingService } from 'src/cm-services/app/graph-rendering.service';
import { CrosstabSidebarComponent } from '../crosstab-sidebar/crosstab-sidebar.component';
import { EditTitleModalComponent, EditTitleModalData } from './edit-title-modal/edit-title-modal.component';
import { EditAxisModalComponent, EditAxisTabData, AxisTitleData } from './edit-axis-modal/edit-axis-modal.component';
import { EditLegendsModalComponent } from './edit-legends-modal/edit-legends-modal.component';
import { ActionsGraphComponent } from './actions-graph/actions-graph';
import { GRAPH_COLORS, GRAPH_FONTS, GRAPH_ALIGNMENT } from './graph.constants';
import { DisplayGraphTestIds } from './display-graph.testids';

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
  readonly testIds: Readonly<Record<string, string>> = DisplayGraphTestIds;


  showGraphDropdown = signal(false);
  showDetailsPopup = signal(false);
  exportNote = '';
  rawIndicatorData: SmarTrackCompileGINDIndicator[] = [];
  protected pieChartData: { label: string; value: number }[] = [];

  protected graphPrimaryTitleColor: string;
  protected graphPrimaryTitleFont: string;
  @ViewChild('editTitleModal') editTitleModal!: EditTitleModalComponent;
  @ViewChild('editAxisModal') editAxisModal!: EditAxisModalComponent;
  @ViewChild('editLegendsModal') editLegendsModal!: EditLegendsModalComponent;
  @ViewChild('crosstabSidebar') crosstabSidebar!: CrosstabSidebarComponent;

  protected graphPrimaryTitle: string = '';
  public dataSource: DataSource;
  protected indData: unknown[];
  protected graphYears: string[] = [];
  protected chartData = [];
  protected series = [];
  protected options: SmarTrackCompile;
  protected includeLegendToggle: boolean = false;
  protected showAxesDropdown = signal(false);
  protected showCrossTabSidebar = signal(false);
  private readonly LEGEND_COLUMNS = 2;
  private readonly LEGEND_ROWS = 4;
  protected isCrosstabGraph: boolean = false;
  protected isProviderGraph: boolean = false;
  protected showMoreLegendsButton = signal(false);

  /** Graph metadata displayed in the details popup modal */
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

  /** Axis configuration flags for grid lines, label display, and interlacing */
  protected xGrid = false;
  protected verticalLabels = false;
  protected staggeredLabels = true;
  protected showXLabels = true;
  protected yGrid = false;
  protected yInterlaced = false;

  /** Value axis (Y-axis) properties bound to template via <dxi-value-axis> */
  protected valueAxisTickInterval: number = 1;
  protected valueAxisStrips: { startValue?: number; endValue?: number; color?: string }[] = [];
  protected valueAxisTitleText = '';
  protected valueAxisTitleAlignment = 'center';
  protected valueAxisLabelFont: Record<string, string | number> = {
    family: GRAPH_FONTS.FAMILY,
    size: 12,
    weight: 400,
    color: GRAPH_COLORS.TEXT_PRIMARY,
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
  private legendClickHandled = false;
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

  protected graphSecondaryTitle: string = '';
  protected graphSecondaryTitleColor: string = '';
  protected graphSecondaryTitleFont: string = '';

  protected graphTertiaryTitle: string = '';
  protected graphTertiaryTitleColor: string = '';
  protected graphTertiaryTitleFont: string = '';
  seriesType: string;

  showGraphGalleryDropdown = false;

  private restoredChartType?: string;
  private pendingSpinnerHide = false;
  private fiscalYearStartMonth: number = 7;

  private static readonly EMPTY_TITLE: AxisTitleData = {
    text: '',
    alignment: GRAPH_ALIGNMENT.CENTER,
    textColor: GRAPH_COLORS.TEXT_PRIMARY,
    fontFamily: GRAPH_FONTS.FAMILY,
    fontStyle: GRAPH_FONTS.STYLE,
    fontSize: GRAPH_FONTS.SIZE,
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
    labelFontFamily: GRAPH_FONTS.FAMILY,
    labelFontStyle: GRAPH_FONTS.STYLE,
    labelFontSize: GRAPH_FONTS.SIZE,
    labelBold: false,
    labelItalic: false,
    labelUnderline: false,
    labelStrikeout: false,
    labelTextColor: GRAPH_COLORS.TEXT_SECONDARY,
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
    labelFontFamily: GRAPH_FONTS.FAMILY,
    labelFontStyle: GRAPH_FONTS.STYLE,
    labelFontSize: GRAPH_FONTS.SIZE,
    labelBold: false,
    labelItalic: false,
    labelUnderline: false,
    labelStrikeout: false,
    labelTextColor: GRAPH_COLORS.TEXT_SECONDARY,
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
    private sidebarService: SidebarCommentsService,
    private dataTransformService: GraphDataTransformationService,
    private axisConfigService: GraphAxisConfigurationService,
    private navigationService: GraphNavigationService,
    private graphRenderingService: GraphRenderingService,
    private indicatorService: IndicatorProfileService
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

      // Set default chart type to 'bar' for new crosstab/provider graphs
      if (payload && !payload.chartType) {
        const currentRoute = this.router.url;
        const isCrosstabRoute = currentRoute.includes('display-graph-crosstab');
        const isProviderRoute = currentRoute.includes('display-graph-provider');

        if (isCrosstabRoute || isProviderRoute) {
          this.graphPayload = {
            ...payload,
            chartType: 'bar',
          };
        }
      }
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
      this.showDetailsPopup() &&
      detailsBtn &&
      !detailsBtn.contains(event.target) &&
      detailsPopup &&
      !detailsPopup.contains(event.target)
    ) {
      this.showDetailsPopup.set(false);
    }
  }

  facilitiesWithData: DictTerm[] = [];
  showPaletteDropdown = signal(false);
  chartThemes: ISymplDropdownOption[] = chartThemes.sort((a, b) => a.text.localeCompare(b.text));
  chartPalette = this.chartThemes[0].key;

  ngOnInit(): void {
    this.patientService.clearPatient();
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;

    this.initializePageTracking();
    this.initializeAxisConfiguration();

    // Don't force close sidebar on init - let restoration handle it
    this.subSink.sink = this.sidebarService.getCrossTabSidebarStatus().subscribe((status) => {
      this.showCrossTabSidebar.set(status);
    });

    this.subSink.sink = this.sidebarService.indicatorSelected$.subscribe((indicatorOID) => {
      if (this.isCrosstabGraph || this.isProviderGraph) {
        return;
      }

      const selectedPill = this.openItemsService.getItemList().find((item) => item.selected);
      const sidebarOpen = this.sidebarService.showCrossTabSidebar.value;

      if (!sidebarOpen || selectedPill?.id !== this.footerItemIndex) {
        return;
      }

      this.onIndicatorSelectedFromSidebar(indicatorOID);
    });

    this.subSink.sink = this.sidebarService.crosstabApplied$.subscribe((data) => {
      if (!data || !data.indicator || !data.selectedItems) {
        return;
      }

      if (this.isCrosstabGraph || this.isProviderGraph) {
        // Update current page with new data
        const hasApiResponses = data.apiResponses && Array.isArray(data.apiResponses) && data.apiResponses.length > 0;
        if (hasApiResponses) {
          this.rawIndicatorData = data.apiResponses as SmarTrackCompileGINDIndicator[];
          this.indData = undefined;
          this.chartData = undefined;
          this.cachedDataSource = undefined;

          // Update options with new selection
          const selectedItems = data.selectedItems;
          const varData = data.indicator.CrossTabVar;

          // Update BOTH graphPayload and options to ensure getData() doesn't overwrite our changes
          const sidebarIndicator = data.indicator;
          const newOptions = {
            ...this.options,
            CrossTab: {
              CrossTabVar: {
                OID: varData?.OID || 0,
                Name: varData?.Name || '',
                Code: varData?.Code || '',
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
            Facilities: sidebarIndicator?.allFacilitiesSelected
              ? { AllFacilities: true }
              : {
                  Facilities: sidebarIndicator?.facilityOID
                    ? [
                        {
                          OID: sidebarIndicator.facilityOID,
                          Name: sidebarIndicator.facilityName || '',
                          Code: sidebarIndicator.facilityCode || '',
                        },
                      ]
                    : [],
                  AllFacilities: false,
                },
            allFacilitiesSelected: sidebarIndicator?.allFacilitiesSelected || false,
          };

          this.options = newOptions;
          this.graphPayload = newOptions;

          // Set facility title from sidebar's selected indicator
          this.graphPrimaryTitle = '';
          this.graphSecondaryTitle = sidebarIndicator?.facilityName || 'All Facilities';

          this.saveDataToSessionStorage();
          this.getData();
        }
        return;
      }

      this.navigationService.applySelectionFromSidebar('crosstab', data, this.options, this.functionCode);
    });

    this.subSink.sink = this.sidebarService.providerApplied$.subscribe((data) => {
      if (this.isCrosstabGraph || this.isProviderGraph) {
        return;
      }

      if (data && data.indicator && data.selectedItems) {
        this.navigationService.applySelectionFromSidebar('provider', data, this.options, this.functionCode);
      }
    });
    this.fetchFiscalYearStartMonth();
  }

  private fetchFiscalYearStartMonth(): void {
    this.subSink.sink = this.apiCoreService
      ?.getSiteParameter('IND-FISCAL YEAR START MONTH')
      .pipe(
        catchError(() => of('')) // Use default (7 = July) if API fails
      )
      .subscribe((response) => {
        const sp = (response ?? '').toString().trim();
        if (sp.length > 0) {
          const month = parseInt(sp, 10);
          if (!isNaN(month) && month >= 1 && month <= 12) {
            this.fiscalYearStartMonth = month;
          }
        }
        this.getData();
      });
  }

  private initializeAxisConfiguration(): void {
    const tAxisLabelAngle = parseFloat(this.timeLineAxisData.labelAngle) || 0;
    this.argumentAxisLabelRotationAngle = tAxisLabelAngle;
    this.argumentAxisLabelDisplayMode = this.timeLineAxisData.labelStaggered
      ? 'stagger'
      : tAxisLabelAngle !== 0
      ? 'rotate'
      : 'standard';

    this.verticalLabels = tAxisLabelAngle === 90;
    this.staggeredLabels = this.timeLineAxisData.labelStaggered;
  }

  // Separate method to apply config to instance without triggering re-render loop
  private applyAxisConfigToInstance(): void {
    const chartInstance = this.chart?.instance;
    if (!chartInstance) return;

    chartInstance.option(
      'argumentAxis',
      this.axisConfigService.buildArgumentAxisConfig(
        this.timeLineAxisData,
        this.showXLabels,
        this.xAxisMargin,
        this.xGrid,
        DisplayGraphComponent.EMPTY_TITLE
      )
    );
    chartInstance.render();
  }

  /**
   * Restore sidebar state when switching back to this pill
   */
  private restoreSidebarState(): void {
    const stored = this.getStoredData();
    const sidebarState = stored?.sidebarState;

    // Early exit if no valid state to restore
    if (
      !sidebarState?.wasSidebarOpen ||
      !sidebarState.crossTabDetails ||
      this.isCrosstabGraph ||
      this.isProviderGraph
    ) {
      return;
    }

    // Restore crosstab details and checked count
    const details = sidebarState.crossTabDetails as Record<string, unknown>;
    this.sidebarService.setCrossTabDetails({
      crossTabs: Array.isArray(details.crossTabs) ? [...details.crossTabs] : [],
      profileOID: details.profileOID as number,
      profileName: details.profileName as string,
      checkedCount: details.checkedCount as number,
      formValues: details.formValues ? { ...(details.formValues as Record<string, unknown>) } : undefined,
      componentState: details.componentState ? { ...(details.componentState as Record<string, unknown>) } : undefined,
      startDate: details.startDate as string,
      endDate: details.endDate as string,
      trend: details.trend as string,
      facilities: details.facilities as string,
      byFiscalYear: details.byFiscalYear as boolean,
      indicators: Array.isArray(details.indicators) ? [...details.indicators] : [],
    });

    if (typeof sidebarState.checkedCount === 'number') {
      this.sidebarService.crossTabCheckedCount.set(sidebarState.checkedCount);
    }

    // Open the sidebar
    setTimeout(() => {
      this.sidebarService.setCrossTabSidebarStatus(true);
      this.showCrossTabSidebar.set(true);
      this.cd.detectChanges();
    }, 200);
  }

  protected getDataToStore(): DisplayGraphStorageEntity {
    // Get fresh component state from the crosstab-sidebar if it exists
    let componentState: Record<string, unknown> | undefined;
    if (this.crosstabSidebar) {
      componentState = this.crosstabSidebar.getStateForStorage();
    }

    // Get current crossTab details from service
    const currentCrossTabDetails = this.sidebarService.crossTabDetails.getValue();

    // Merge component state into crossTabDetails for storage
    const crossTabDetailsWithState = currentCrossTabDetails
      ? {
          ...currentCrossTabDetails,
          componentState: componentState || currentCrossTabDetails.componentState,
        }
      : null;

    // Capture current sidebar state
    const sidebarState = {
      wasSidebarOpen: this.showCrossTabSidebar(),
      crossTabDetails: crossTabDetailsWithState,
      checkedCount: this.sidebarService.crossTabCheckedCount(),
    };

    return {
      Title: this.title,
      graphPrimaryTitle: this.graphPrimaryTitle,
      graphPrimaryTitleColor: this.graphPrimaryTitleColor,
      graphPrimaryTitleFont: this.graphPrimaryTitleFont,
      sidebarState, // Add sidebar state to storage
      graphSecondaryTitle: this.graphSecondaryTitle,
      graphSecondaryTitleColor: this.graphSecondaryTitleColor,
      graphSecondaryTitleFont: this.graphSecondaryTitleFont,
      graphTertiaryTitle: this.graphTertiaryTitle,
      graphTertiaryTitleColor: this.graphTertiaryTitleColor,
      graphTertiaryTitleFont: this.graphTertiaryTitleFont,
      valueAxisData: { ...this.valueAxisData, titles: this.valueAxisData.titles.map((t) => ({ ...t })) },
      timeLineAxisData: { ...this.timeLineAxisData, titles: this.timeLineAxisData.titles.map((t) => ({ ...t })) },
      chartPalette: this.chartPalette,
      chartType: this.options?.chartType,
      xGrid: this.xGrid,
      verticalLabels: this.verticalLabels,
      staggeredLabels: this.staggeredLabels,
      showXLabels: this.showXLabels,
      yGrid: this.yGrid,
      yInterlaced: this.yInterlaced,
      includeLegendToggle: this.includeLegendToggle,
      indData: this.indData,
      chartData: this.chartData,
      rawIndicatorData: this.rawIndicatorData,
      options: this.options,
      graphYears: this.graphYears,
      exportNote: this.exportNote,
    };
  }

  protected assignDataFromStorage(storedData: DisplayGraphStorageEntity): void {
    if (!storedData) return;

    if (storedData.graphPrimaryTitle !== undefined) this.graphPrimaryTitle = storedData.graphPrimaryTitle;
    if (storedData.graphPrimaryTitleColor !== undefined)
      this.graphPrimaryTitleColor = storedData.graphPrimaryTitleColor;
    if (storedData.graphPrimaryTitleFont !== undefined) this.graphPrimaryTitleFont = storedData.graphPrimaryTitleFont;
    if (storedData.graphSecondaryTitle !== undefined) this.graphSecondaryTitle = storedData.graphSecondaryTitle;
    if (storedData.graphSecondaryTitleColor !== undefined)
      this.graphSecondaryTitleColor = storedData.graphSecondaryTitleColor;
    if (storedData.graphSecondaryTitleFont !== undefined)
      this.graphSecondaryTitleFont = storedData.graphSecondaryTitleFont;
    if (storedData.graphTertiaryTitle !== undefined) this.graphTertiaryTitle = storedData.graphTertiaryTitle;
    if (storedData.graphTertiaryTitleColor !== undefined)
      this.graphTertiaryTitleColor = storedData.graphTertiaryTitleColor;
    if (storedData.graphTertiaryTitleFont !== undefined)
      this.graphTertiaryTitleFont = storedData.graphTertiaryTitleFont;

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

    if (storedData.chartPalette !== undefined) {
      this.chartPalette = storedData.chartPalette;
    }

    if (storedData.chartType !== undefined) {
      this.restoredChartType = storedData.chartType;
      if (this.options) {
        this.options = {
          ...this.options,
          chartType: storedData.chartType,
        };
      }
    }

    if (storedData.xGrid !== undefined) this.xGrid = storedData.xGrid;
    if (storedData.verticalLabels !== undefined) this.verticalLabels = storedData.verticalLabels;
    if (storedData.staggeredLabels !== undefined) this.staggeredLabels = storedData.staggeredLabels;
    if (storedData.showXLabels !== undefined) this.showXLabels = storedData.showXLabels;
    if (storedData.yGrid !== undefined) this.yGrid = storedData.yGrid;
    if (storedData.yInterlaced !== undefined) this.yInterlaced = storedData.yInterlaced;

    if (storedData.includeLegendToggle !== undefined) {
      this.includeLegendToggle = storedData.includeLegendToggle;
    } else if (this.graphPayload?.includeLegend !== undefined) {
      this.includeLegendToggle = this.graphPayload.includeLegend;
    }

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
      this.graphPayload = storedData.options;
    }
    if (storedData.graphYears) {
      this.graphYears = storedData.graphYears;
    }
    if (storedData.exportNote !== undefined) {
      this.exportNote = storedData.exportNote;
    }

    this.cd.markForCheck();
  }

  initializePageTracking() {
    const route = this.router.url;

    const isCrosstabRoute = route.includes('display-graph-crosstab');
    const isProviderRoute = route.includes('display-graph-provider');
    this.isCrosstabGraph = isCrosstabRoute;
    this.isProviderGraph = isProviderRoute;
    const componentKey = isCrosstabRoute
      ? 'INDICATOR_GRAPH_CROSSTAB'
      : isProviderRoute
      ? 'INDICATOR_GRAPH_PROVIDER'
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
      const stored = this.getStoredData();
      if (stored) {
        this.assignDataFromStorage(stored);
        this.updateDetailProperties(this.graphPayload);
        // Restore sidebar state after data is loaded
        setTimeout(() => {
          this.restoreSidebarState();
        }, 100);
      }
    } else {
      // First time opening this pill - set default chart type to 'bar' for crosstab/provider graphs
      if ((isCrosstabRoute || isProviderRoute) && this.graphPayload) {
        this.graphPayload = {
          ...this.graphPayload,
          chartType: 'bar',
        };
      }
      if (this.graphPayload?.includeLegend !== undefined) {
        this.includeLegendToggle = this.graphPayload.includeLegend;
      }
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });

    // Handle pill switching - save/restore sidebar state
    this.subSink.sink = this.openItemsService.notifyPillEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        setTimeout(() => {
          this.restoreSidebarState();
        }, 150);
      } else if (event?.id && event.id !== this.footerItemIndex) {
        this.saveDataToSessionStorage();
        this.sidebarService.setCrossTabSidebarStatus(false);
        this.sidebarService.setCrossTabDetails(null);
        this.sidebarService.crossTabCheckedCount.set(0);
      }
    });

    this.sidebarService.setCrossTabSidebarStatus(false);
    this.showCrossTabSidebar.set(false);

    if (!this.graphPrimaryTitle) {
      // Build titles for crosstab/provider graphs with separate lines
      if (this.isCrosstabGraph || this.isProviderGraph) {
        // Payload already has indicator name from API (without facility part)
        const indicatorName = this.graphPayload.Indicators.length === 1 ? this.graphPayload.Indicators[0].Name : '';
        this.graphPrimaryTitle = indicatorName;

        // graphSecondaryTitle is set from:
        // 1. Session storage (assignDataFromStorage) on page load
        // 2. Sidebar subscription (crosstabApplied$) on subsequent selections

        // Set graphTertiaryTitle based on graph type and number of selected items
        if (this.isCrosstabGraph) {
          const crossTabDictName = this.graphPayload.CrossTab?.CrossTabDict?.Name || '';
          const entriesCount = this.graphPayload.CrossTab?.CrossTabEntries?.length || 0;

          if (entriesCount === 1) {
            // Single crosstab value: show "CrossTabDict.Name - EntryName (Count)"
            const firstEntry = this.graphPayload.CrossTab.CrossTabEntries[0];
            const entryName = firstEntry?.CrossTabDictEntry?.Name || firstEntry?.CrossTabEntry || '';
            const count = this.graphPayload.CrossTab?.CrossTabCount || '0';
            this.graphTertiaryTitle = entryName ? `${crossTabDictName} - ${entryName} (${count})` : crossTabDictName;
          } else {
            // Multiple crosstab values: show only CrossTabDict name
            this.graphTertiaryTitle = crossTabDictName;
          }
        } else if (this.isProviderGraph) {
          // Provider graph: similar logic to crosstab
          const varName = this.graphPayload.CrossTab?.CrossTabVar?.Name || '';
          const entriesCount = this.graphPayload.CrossTab?.CrossTabEntries?.length || 0;

          if (entriesCount === 1) {
            // Single provider: show "CrossTabVar.Name - ProviderName (Count)"
            const firstEntry = this.graphPayload.CrossTab.CrossTabEntries[0];
            const providerName = firstEntry?.CrossTabDictEntry?.Name || '';
            const count = this.graphPayload.CrossTab?.CrossTabCount || '0';
            this.graphTertiaryTitle = providerName ? `${varName} - ${providerName} (${count})` : varName;
          } else {
            // Multiple providers: show only CrossTabVar name
            this.graphTertiaryTitle = varName;
          }
        } else {
          // Fallback for other graph types
          const varName = this.graphPayload.CrossTab?.CrossTabVar?.Name || '';
          this.graphTertiaryTitle = varName;
        }

        this.graphTitle = indicatorName;
      } else {
        this.graphTitle = this.graphPayload.Indicators.length === 1 ? this.graphPayload.Indicators[0].Name : '';
        this.graphPrimaryTitle = this.graphTitle;
      }
    }

    // Update footer with pill name format: "indicator name - crosstab/provider value"
    let footerDescription = this.graphPrimaryTitle || this.graphTitle || 'Graph';
    if (this.isCrosstabGraph || this.isProviderGraph) {
      // For crosstab: use CrossTabDict.Name, for provider: use CrossTabVar.Name
      const varName = this.isCrosstabGraph
        ? this.graphPayload.CrossTab?.CrossTabDict?.Name || ''
        : this.graphPayload.CrossTab?.CrossTabVar?.Name || '';
      if (varName) {
        footerDescription = `${this.graphPrimaryTitle} - ${varName}`;
      }
    }

    this.updateMyFooter({
      description: footerDescription,
    });
  }

  closeForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  updateXAxisLabel() {
    this.timeLineAxisData.labelAngle = this.verticalLabels ? '90' : '0';
    this.timeLineAxisData.labelStaggered = this.staggeredLabels;

    const rotationAngle = this.verticalLabels ? 90 : 0;
    this.xAxisLabelConfig = {
      visible: this.showXLabels,
      rotationAngle,
      overlappingBehavior: this.verticalLabels ? 'rotate' : this.staggeredLabels ? 'stagger' : 'hide',
    };

    this.argumentAxisLabelRotationAngle = rotationAngle;
    this.argumentAxisLabelDisplayMode = this.verticalLabels ? 'rotate' : this.staggeredLabels ? 'stagger' : 'standard';

    this.xAxisMargin = this.axisConfigService.updateXAxisBottomMargin(this.chartData, this.timeLineAxisData);
    this.applyAxisConfigToInstance();
    this.saveDataToSessionStorage();
  }

  openEditTitleModel(): void {
    this.closeAllDropdowns();
    this.editTitleModal.initialData = [
      {
        titleText: this.graphPrimaryTitle || '',
        textColor: this.graphPrimaryTitleColor || GRAPH_COLORS.TEXT_PRIMARY,
        fontFamily: this.graphPrimaryTitleFont || GRAPH_FONTS.FAMILY_TITLE,
      },
      {
        titleText: this.graphSecondaryTitle || '',
        textColor: this.graphSecondaryTitleColor || GRAPH_COLORS.TEXT_PRIMARY,
        fontFamily: this.graphSecondaryTitleFont || GRAPH_FONTS.FAMILY_TITLE,
      },
      {
        titleText: this.graphTertiaryTitle || '',
        textColor: this.graphTertiaryTitleColor || GRAPH_COLORS.TEXT_PRIMARY,
        fontFamily: this.graphTertiaryTitleFont || GRAPH_FONTS.FAMILY_TITLE,
      },
    ];

    this.editTitleModal.ngOnInit();
    this.editTitleModal.open();
  }

  onTitleSaved(dataArray: EditTitleModalData[]): void {
    const tab1Data = dataArray[0];
    const tab2Data = dataArray[1];
    const tab3Data = dataArray[2];

    this.graphPrimaryTitle = tab1Data.titleText;
    this.graphPrimaryTitleColor = tab1Data.textColor;
    this.graphPrimaryTitleFont = tab1Data.fontFamily;

    this.graphSecondaryTitle = tab2Data.titleText;
    this.graphSecondaryTitleColor = tab2Data.textColor;
    this.graphSecondaryTitleFont = tab2Data.fontFamily;

    this.graphTertiaryTitle = tab3Data.titleText;
    this.graphTertiaryTitleColor = tab3Data.textColor;
    this.graphTertiaryTitleFont = tab3Data.fontFamily;

    this.saveDataToSessionStorage();
  }

  /**
   * Extract legend items directly from the rendered chart.
   */

  onPointClick(e: PointClickEvent): void {
    this.pointClickHandled = true;
    const point = e.target;
    const value = point.originalValue;

    if (!value) {
      this.toastService.genericToast('No data available', 'No data available for the selected point.', 'warning');
      return;
    }

    this.drillDownFromPoint(point);
  }

  onSeriesClick(e: SeriesClickEvent): void {
    if (this.pointClickHandled) {
      this.pointClickHandled = false;
      return;
    }

    // Check if click originated from legend - if so, don't navigate to drill down
    if (this.legendClickHandled) {
      this.legendClickHandled = false;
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

    this.drillDownFromPoint(point);
  }

  /**
   * Handle legend click events to prevent navigation to drill-down page.
   * Legends are display-only and do not toggle series visibility.
   */
  onLegendClick(e: LegendClickEvent): void {
    // Cancel the default behavior (no visibility toggle)
    e.cancel = true;

    // Set flag to prevent subsequent onSeriesClick from navigating
    this.legendClickHandled = true;

    // Reset flag after a short delay (onSeriesClick should fire before this)
    setTimeout(() => {
      this.legendClickHandled = false;
    }, 100);
  }

  /**
   * Build a SmarTrackCompileDrillDownInput from a clicked chart point,
   * call the drilldown API, then navigate to indicator-drilldown with state.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private drillDownFromPoint(point: any): void {
    const { ddi, facilityName } = this.buildDrillDownInput(point);

    this.spinner.show();
    this.subSink.sink = this.indicatorService.smarTrackCompileDrillDown(ddi).subscribe({
      next: (result: SmarTrackCompileDrillDownResults) => {
        this.spinner.hide();
        if (!result) return;

        const route = this.handleDrillDownResult(result, ddi, facilityName);
        if (route) {
          const drilldownContext = { facilityName, trend: this.options?.Trend || '', source: 'graph' };
          this.router.navigate([route], { state: { payload: result, ddi, drilldownContext } });
        }
      },
      error: () => {
        this.spinner.hide();
        this.toastService.genericToast('Error', 'Failed to retrieve drill down data.', 'error');
      },
    });
  }

  /**
   * Validates the drill down result and returns the navigation route if drillable,
   * or shows a warning toast and returns null if not.
   */
  private handleDrillDownResult(
    result: SmarTrackCompileDrillDownResults,
    ddi: SmarTrackCompileDrillDownInput,
    facilityName: string
  ): string | null {
    const warningMessage = this.getDrillDownWarning(result, ddi, facilityName);
    if (warningMessage) {
      this.toastService.genericToast(warningMessage.title, warningMessage.message, 'warning', warningMessage.details);
      return null;
    }

    const indicatorOID = ddi.EncIndicator?.OID || 0;
    const profileType = ddi.ProfileType || 'Total';
    const dates = `${(ddi.StartDate || '').replace(/\//g, '')}-${(ddi.EndDate || '').replace(/\//g, '')}`;
    const crossTabOID = ddi.EncCrossTab?.CrossTabVar?.OID || ddi.EncCrossTab?.CrossTabDict?.OID || 0;

    return `/reporting/indicator-drilldown/${this.functionCode}/${indicatorOID}/${profileType}/${dates}/${crossTabOID}`;
  }

  /**
   * Returns a warning message object if the DrillDownType is not drillable, or null if navigation should proceed.
   */
  private getDrillDownWarning(
    result: SmarTrackCompileDrillDownResults,
    ddi: SmarTrackCompileDrillDownInput,
    facilityName: string
  ): { title: string; message: string; details?: string } | null {
    switch (result.DrillDownType) {
      case DrillDownType.Manual:
        return { title: 'Drill Down', message: 'Cannot "Drill Down" on a manual indicator.' };
      case DrillDownType.Registrant:
        return { title: 'Drill Down', message: 'Drill Down not available by registrant.' };
      case DrillDownType.NotAvailable:
        return { title: 'Drill Down', message: 'Drill Down not available.' };
      default:
        if (!result.Encounters?.length && !result.Module) {
          const indicatorName = ddi.EncIndicator?.Name || '';
          const msg = `No data found for "Drill Down".\n\nIndicator: ${indicatorName}\n`;
          const details = `Facility: ${facilityName || 'All Facilities'}\nDate: ${ddi.StartDate}`;
          return { title: 'No data', message: msg, details };
        }
        return null;
    }
  }

  /**
   * Extract indicator/facility OIDs and date info from a clicked chart point
   * and build a SmarTrackCompileDrillDownInput for the drilldown API.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private buildDrillDownInput(point: any): { ddi: SmarTrackCompileDrillDownInput; facilityName: string } {
    const valueField: string = point.series?.getValueFields?.()?.[0] || '';
    const { indicatorOID, facilityOID } = this.parseValueField(valueField);

    // Look up clean indicator name from options (graphPayload.Indicators has un-appended names)
    const optionsMatch = this.options?.Indicators?.find((ind) => ind.OID === indicatorOID);
    const indicatorName = optionsMatch?.Name || this.options?.Indicators?.[0]?.Name || '';
    const indicatorCode = optionsMatch?.Code || this.options?.Indicators?.[0]?.Code || '';

    // Parse series name to extract facility and year
    const seriesName: string = point.series?.name || '';
    const facilityMatch = seriesName.match(/\(([^)]+)\)/);
    const facilityName = facilityMatch ? facilityMatch[1] : '';
    const yearMatch = seriesName.match(/(\d{4})\s*$/);
    const seriesYear = yearMatch ? parseInt(yearMatch[1], 10) : 0;

    // Derive start/end dates from the point argument (x-axis label) and graph payload dates
    const argument = point.argument ?? '';
    const { startDate, endDate } = this.deriveDatesFromArgument(String(argument), indicatorName, seriesYear);

    // Use the facility from the clicked data point
    const encFacility = facilityOID > 0
      ? { OID: facilityOID, Name: facilityName, Code: '' }
      : null;

    return {
      ddi: {
        EncIndicator: { OID: indicatorOID, Name: indicatorName, Code: indicatorCode },
        EncFacility: encFacility,
        StartDate: startDate,
        EndDate: endDate,
        ProfileType: SmarTrackCompileProfileType.Total,
        CurrentTypeOID: this.options?.CurrentTypeOID || 0,
        CurPage: 1,
        PageSize: 7,
        Product: 'Angular',
      },
      facilityName: encFacility?.Name || facilityName,
    };
  }

  /**
   * Parse the valueField string to extract indicator OID and facility OID.
   * Formats: 'val{indOID}-{facOID}', 'val{indOID}-{facOID}-{year}', 'val{indOID}', 'val{indOID}-{year}'
   */
  private parseValueField(valueField: string): { indicatorOID: number; facilityOID: number } {
    const stripped = valueField.replace(/^val/, '');
    const parts = stripped.split('-');

    const indicatorOID = parseInt(parts[0], 10) || 0;
    const secondPart = parts.length > 1 ? parseInt(parts[1], 10) : 0;
    const facilityOID = secondPart >= 1900 ? 0 : secondPart || 0;

    return { indicatorOID, facilityOID };
  }

  /**
   * Derive start/end dates from the chart point's x-axis argument label.
   */
  private deriveDatesFromArgument(
    argument: string,
    indicatorName: string = '',
    seriesYear: number = 0
  ): { startDate: string; endDate: string } {
    const payloadStart = this.options?.StartDate || '';
    const payloadEnd = this.options?.EndDate || '';

    if (!argument) {
      return { startDate: payloadStart, endDate: payloadEnd };
    }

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

    const fallbackYear =
      seriesYear || this.extractYearFromIndicatorName(indicatorName) || this.extractYearFromPayload(payloadStart);

    // Month range: 'Jan-Dec' or 'Jan-Jun'
    const rangeMatch = argument.match(/^(\w{3})-(\w{3})$/);
    if (rangeMatch && monthMap[rangeMatch[1]] && monthMap[rangeMatch[2]]) {
      const startMonth = monthMap[rangeMatch[1]];
      const endMonth = monthMap[rangeMatch[2]];
      return { startDate: `${startMonth}/${fallbackYear}`, endDate: `${endMonth}/${fallbackYear}` };
    }

    const parts = argument.split(' ');
    const monthAbbr = parts[0];

    // Monthly: 'Jun' or 'Jun 2024'
    if (monthMap[monthAbbr]) {
      const month = monthMap[monthAbbr];
      const year = parts.length > 1 ? parseInt(parts[parts.length - 1], 10) : fallbackYear;
      return { startDate: `${month}/${year}`, endDate: `${month}/${year}` };
    }

    // Annually: just a year like '2024'
    if (parts.length === 1 && /^\d{4}$/.test(parts[0])) {
      return { startDate: `1/${parts[0]}`, endDate: `12/${parts[0]}` };
    }

    // Default: use graph payload dates
    return { startDate: payloadStart, endDate: payloadEnd };
  }

  private extractYearFromIndicatorName(name: string): number {
    // Expected format: '... - 2024' (year at the end after last ' - ')
    const match = name.match(/(\d{4})\s*$/);
    return match ? parseInt(match[1], 10) : 0;
  }

  private extractYearFromPayload(dateStr: string): number {
    // Expected format: 'M/YYYY' or 'MM/YYYY'
    const parts = dateStr.split('/');
    return parseInt(parts[parts.length - 1], 10) || new Date().getFullYear();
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
    this.cdr.detectChanges();
    this.axisConfigService.applyAxisTextDecoration(this.elementRef, this.valueAxisData, this.timeLineAxisData);

    if (this.isCrosstabGraph || this.isProviderGraph) {
      return;
    }

    const stored = this.getStoredData();
    if (stored?.shouldAutoOpenSidebar) {
      const storageKey = `OpenItems|${this.footerItemIndex}`;

      const graphType = this.isCrosstabGraph ? 'crosstab' : this.isProviderGraph ? 'provider' : null;

      if (graphType) {
        // Open sidebar for crosstab/provider graphs
        this.navigationService.openGraphView(graphType, this.rawIndicatorData, this.options, this.facilities, this.cdr);

        // Save state with sidebar open after auto-opening
        setTimeout(() => {
          const currentState = this.getDataToStore();
          const updatedStorage: DisplayGraphStorageEntity = {
            ...currentState,
            shouldAutoOpenSidebar: false,
          };
          sessionStorage.setItem(storageKey, JSON.stringify(updatedStorage));
        }, 300);
      } else {
        // For regular graphs, just clear the flag without opening sidebar
        const updatedStorage: DisplayGraphStorageEntity = {
          ...stored,
          shouldAutoOpenSidebar: false,
        };
        sessionStorage.setItem(storageKey, JSON.stringify(updatedStorage));
      }
    }
  }

  openEditLegendsModal(): void {
    this.closeAllDropdowns();

    // Get ALL series including duplicates for legends modal
    const chartInstance = this.chart?.instance;
    const legendItems = this.graphRenderingService.extractAllSeriesForLegends(chartInstance);
    this.editLegendsModal.setLegendItems(legendItems);
    this.editLegendsModal.open();
  }

  openEditAxisModal(): void {
    this.closeAllDropdowns();
    this.editAxisModal.initialData = [
      { ...this.valueAxisData, titles: this.valueAxisData.titles.map((t) => ({ ...t })) },
      { ...this.timeLineAxisData, titles: this.timeLineAxisData.titles.map((t) => ({ ...t })) },
    ];

    this.editAxisModal.chartMinMax = this.getChartMinMax();
    this.editAxisModal.ngOnInit();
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

    this.applyAxisSettings();
    this.saveDataToSessionStorage();
  }

  private applyAxisSettings(): void {
    const chartInstance = this.chart?.instance;
    const result = this.axisConfigService.applyAxisSettings(
      chartInstance,
      this.valueAxisData,
      this.timeLineAxisData,
      this.showXLabels,
      this.yInterlaced,
      this.xAxisMargin,
      this.xGrid,
      DisplayGraphComponent.EMPTY_TITLE,
      this.valueAxisTickInterval
    );

    // Update component properties from service result
    this.verticalLabels = result.verticalLabels;
    this.staggeredLabels = result.staggeredLabels;
    this.valueAxisTitleText = result.valueAxisTitleText;
    this.valueAxisTitleAlignment = result.valueAxisTitleAlignment;
    this.valueAxisLabelFont = result.valueAxisLabelFont;
    this.valueAxisLabelRotationAngle = result.valueAxisLabelRotationAngle;
    this.valueAxisTickInterval = result.valueAxisTickInterval;
    this.valueAxisStrips = result.valueAxisStrips;
    this.argumentAxisLabelRotationAngle = result.argumentAxisLabelRotationAngle;
    this.argumentAxisLabelDisplayMode = result.argumentAxisLabelDisplayMode;

    // Update X-axis margin
    this.xAxisMargin = this.axisConfigService.updateXAxisBottomMargin(this.chartData, this.timeLineAxisData);
  }

  /** Apply custom styles to the main graph header title */
  getStyles() {
    return {
      color: this.graphPrimaryTitleColor ? this.graphPrimaryTitleColor : GRAPH_COLORS.TEXT_PRIMARY,
      'font-family': this.graphPrimaryTitleFont ? this.graphPrimaryTitleFont : GRAPH_FONTS.FAMILY_TITLE,
      'text-align': 'center',
    };
  }

  updateYAxis(): void {
    // Grid is handled by template binding [visible]='yGrid'
    this.valueAxisStrips = this.yInterlaced
      ? this.axisConfigService.buildYStrips(this.chart?.instance, this.valueAxisTickInterval)
      : [];
  }

  /** Apply custom styles to the secondary graph title */
  getStyles2() {
    return {
      color: this.graphSecondaryTitleColor ? this.graphSecondaryTitleColor : GRAPH_COLORS.TEXT_PRIMARY,
      'font-family': this.graphSecondaryTitleFont ? this.graphSecondaryTitleFont : GRAPH_FONTS.FAMILY_TITLE,
      'font-size': '0.875rem',
      'margin-top': '0.5rem',
      'text-align': 'center',
    };
  }

  /** Apply custom styles to the tertiary graph title */
  getStyles3() {
    return {
      color: this.graphTertiaryTitleColor ? this.graphTertiaryTitleColor : GRAPH_COLORS.TEXT_PRIMARY,
      'font-family': this.graphTertiaryTitleFont ? this.graphTertiaryTitleFont : GRAPH_FONTS.FAMILY_TITLE,
      'font-size': '0.875rem',
      'margin-top': '0.5rem',
      'text-align': 'center',
    };
  }

  public getData(): void {
    this.options = this.restoredChartType
      ? { ...this.graphPayload, chartType: this.restoredChartType }
      : this.graphPayload;

    if (!this.cachedDataSource) {
      if (this.indData?.length) {
        // Re-transform if polar chart but data is in common format (has 'label' instead of 'arg')
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if (this.isPolarChart && (this.indData[0] as any)?.label !== undefined && this.rawIndicatorData?.length) {
          const polarResult = this.dataTransformService.buildPolarChartData(
            this.rawIndicatorData,
            this.options,
            this.fiscalYearStartMonth,
            this.shouldAggregate,
            this.hasComparisonYear
          );
          this.indData = polarResult.data;
          this.graphYears = polarResult.graphYears;
        }
        this.cachedDataSource = new DataSource({
          store: this.indData,
          paginate: false,
        });
        // Defer spinner hide until chart is actually painted (onChartDrawn)
        this.pendingSpinnerHide = true;
      } else if (this.rawIndicatorData?.length) {
        let transformedData: unknown[];
        if (this.isPolarChart) {
          // Polar charts need month-grouped data with 'arg' field
          const polarResult = this.dataTransformService.buildPolarChartData(
            this.rawIndicatorData,
            this.options,
            this.fiscalYearStartMonth,
            this.shouldAggregate,
            this.hasComparisonYear
          );
          transformedData = polarResult.data;
          this.graphYears = polarResult.graphYears;
        } else {
          // All other charts use common chart data format (template expects label + val{OID} fields)
          const transformed = this.dataTransformService.buildCommonChartData(
            this.rawIndicatorData,
            this.options,
            this.fiscalYearStartMonth,
            this.shouldAggregate,
            this.hasComparisonYear
          );
          this.graphYears = transformed.graphYears;
          transformedData = transformed.data;
        }

        this.indData = transformedData;
        this.cachedDataSource = new DataSource({
          store: this.indData,
          paginate: false,
        });
        this.pendingSpinnerHide = true;
        this.saveDataToSessionStorage();
      } else {
        this.cachedDataSource = new DataSource({
          store: new CustomStore({
            load: () =>
              lastValueFrom(
                this.dashboardServiceApi.getIndicatorGraphData(this.options, this.options?.predefinedPeriod).pipe(
                  map((results) => {
                    this.rawIndicatorData = results;
                    if (this.isPolarChart) {
                      const polarResult = this.dataTransformService.buildPolarChartData(
                        results,
                        this.options,
                        this.fiscalYearStartMonth,
                        this.shouldAggregate,
                        this.hasComparisonYear
                      );
                      this.graphYears = polarResult.graphYears;
                      return polarResult.data;
                    }
                    const transformed = this.dataTransformService.buildCommonChartData(
                      results,
                      this.options,
                      this.fiscalYearStartMonth,
                      this.shouldAggregate,
                      this.hasComparisonYear
                    );
                    this.graphYears = transformed.graphYears;
                    return transformed.data;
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
      this.applyAxisSettings();
      this.applyAxisConfigToInstance();
      this.cd.markForCheck();
    });
  }

  toggleLegend(): void {
    this.closeAllDropdowns();
    this.includeLegendToggle = !this.includeLegendToggle;
    this.saveDataToSessionStorage();

    // Toggling legend visibility forces the chart to re-render, which drops the
    // axis configuration applied imperatively via chartInstance.option(...).
    // Re-apply the user's saved axis properties (e.g. vertical X-axis labels) so
    // they are retained instead of reverting to defaults.
    if (this.isCartesianChart) {
      setTimeout(() => {
        this.applyAxisSettings();
        this.applyAxisConfigToInstance();
      }, 10);
    }
  }

  hasFacilityData(facility: DictTerm): boolean {
    if (!this.chartData || this.chartData.length === 0) return false;
    return this.chartData.some((record) => {
      const seriesOid = this.dataTransformService.getSeriesOid(this.indicators[0], facility);
      const value = record[seriesOid];
      return value !== undefined && value !== null && value !== '' && value !== 0;
    });
  }

  public get indicators(): DictTerm[] {
    if (this.rawIndicatorData && this.rawIndicatorData.length > 0) {
      // Deduplicate indicators by OID (multiple rawIndicatorData items may have same indicator)
      const uniqueIndicators = new Map<number, DictTerm>();
      this.rawIndicatorData.forEach((data) => {
        if (data.Indicator && data.Indicator.OID) {
          uniqueIndicators.set(data.Indicator.OID, data.Indicator);
        }
      });
      return Array.from(uniqueIndicators.values());
    }
    return this.options?.Indicators || [];
  }

  public get includeLegend(): boolean {
    return this.options?.includeLegend;
  }

  public get facilities(): DictTerm[] {
    if (this.rawIndicatorData && this.rawIndicatorData.length > 0) {
      const facilitiesFromApi: DictTerm[] = [];
      const seenOIDs = new Set<number>();

      this.rawIndicatorData.forEach((data) => {
        if (data.Facility && data.Facility.OID && !seenOIDs.has(data.Facility.OID)) {
          seenOIDs.add(data.Facility.OID);
          facilitiesFromApi.push(data.Facility);
        }
      });

      if (facilitiesFromApi.length > 0) {
        return facilitiesFromApi;
      }
    }

    return this.options?.Facilities?.Facilities || [];
  }

  public get chartType(): string {
    return this.options?.chartType ?? 'bar';
  }

  public get chartTheme(): string {
    return this.options?.chartTheme ?? 'Bright';
  }

  public getSeriesName(indicator: DictTerm, facility: DictTerm): string {
    return this.dataTransformService.getSeriesName(indicator, facility, this.options);
  }

  public get hasComaprisonYearandNotPeriod() {
    const isTrendPeriod = this?.options?.Trend === 'Period';

    return this.hasComparisonYear && !isTrendPeriod;
  }

  public get shouldAggregate(): boolean {
    // If raw data exists, check if it actually has per-facility entries
    if (this.rawIndicatorData?.length > 0) {
      const hasPerFacilityData = this.rawIndicatorData.some((d) => d.Facility && d.Facility.OID);
      if (!hasPerFacilityData) {
        return true; // API returned aggregated data without facility breakdown
      }
    }
    const hasFacilities = this.facilities && this.facilities.length > 0;
    return this.options?.allFacilitiesSelected === true || !hasFacilities;
  }

  /**
   * Check if we have mixed data (both "All Facilities" aggregated AND specific facilities)
   */
  public get hasMixedFacilityData(): boolean {
    return this.options?.allFacilitiesSelected === true && this.facilities && this.facilities.length > 0;
  }

  public getSeriesOidWithYear(indicator: DictTerm, facility: DictTerm, year: string): string {
    return this.dataTransformService.getSeriesOidWithYear(indicator, facility, year);
  }

  public getSeriesNameWithYear(indicator: DictTerm, facility: DictTerm, year: string): string {
    return this.dataTransformService.getSeriesNameWithYear(
      indicator,
      facility,
      year,
      this.options,
      this.hasComparisonYear
    );
  }

  public getSeriesOid(indicator: DictTerm, facility: DictTerm): string {
    return this.dataTransformService.getSeriesOid(indicator, facility);
  }

  public getSeriesOidAggregated(indicator: DictTerm, year: string): string {
    return this.dataTransformService.getSeriesOidAggregated(indicator, year);
  }

  public getSeriesNameAggregated(indicator: DictTerm, year: string): string {
    return this.dataTransformService.getSeriesNameAggregated(indicator, year, this.options, this.hasComparisonYear);
  }

  closeAllDropdowns(): void {
    this.showGraphDropdown.set(false);
    this.showPaletteDropdown.set(false);
    this.showAxesDropdown.set(false);
  }

  toggleGraphDropdown() {
    const wasOpen = this.showGraphDropdown();
    this.closeAllDropdowns();
    this.showGraphDropdown.set(!wasOpen);
  }

  public customizeTooltip = (arg: TooltipCustomizationArg) => {
    const argument = arg.argument instanceof Date ? arg.argument.toDateString() : arg.argument;
    const value = parseFloat(arg.valueText).toLocaleString();

    let tooltipText = `<div style="padding: 8px;">`;
    tooltipText += `<div style="margin-bottom: 4px;">${arg.seriesName}</div>`;
    tooltipText += `<div style="color: #666; margin-bottom: 4px;">${argument}</div>`;
    tooltipText += `<div style=" font-size: 14px;">${value}</div>`;
    tooltipText += `</div>`;

    return {
      html: tooltipText,
    };
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public customizePoint = (point: any) => {
    const isBarType = this.chartType === 'bar' || this.chartType === 'stackedBar';
    if (isBarType && point.value === 0) {
      return { visible: false };
    }
    return {};
  };

  selectChartType() {
    this.showGraphDropdown.set(false);
  }

  closeDropdown() {
    this.showGraphDropdown.set(false);
  }

  toggleAxesDropdown() {
    const wasOpen = this.showAxesDropdown();
    this.closeAllDropdowns();
    this.showAxesDropdown.set(!wasOpen);
  }

  togglePaletteDropdown(): void {
    const wasOpen = this.showPaletteDropdown();
    this.closeAllDropdowns();
    this.showPaletteDropdown.set(!wasOpen);
  }

  closePaletteDropdown(): void {
    this.showPaletteDropdown.set(false);
  }

  toggleDetailsPopup(): void {
    // Update facilities for crosstab/provider before showing
    if (this.isCrosstabGraph || this.isProviderGraph) {
      this.detailFacilities = this.graphSecondaryTitle || 'All Facilities';
    }
    this.showDetailsPopup.set(!this.showDetailsPopup());
  }

  copyChartAsImage(): void {
    const chartWrapper = this.elementRef.nativeElement.querySelector('.chart-wrapper');
    const svgElement = chartWrapper?.querySelector('svg');
    if (!svgElement) return;

    const titleArea = this.elementRef.nativeElement.querySelector('.title-area');
    const titleElements: HTMLElement[] = titleArea ? Array.from(titleArea.querySelectorAll('h2, h4')) : [];

    const titleAreaStyles = titleArea ? window.getComputedStyle(titleArea) : null;
    const padding = titleAreaStyles
      ? parseFloat(titleAreaStyles.paddingTop) + parseFloat(titleAreaStyles.paddingBottom)
      : 0;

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

    if (this.isCrosstabGraph || this.isProviderGraph) {
      // For crosstab/provider graphs, facility comes from the selected indicator's facility
      this.detailFacilities = this.graphSecondaryTitle || 'All Facilities';
    } else {
      const fac = payload?.Facilities;
      const facilityNames = fac?.Facilities?.map((f: DictTerm) => f.Name).join(', ') ?? '';
      if (fac?.AllFacilities && facilityNames) {
        this.detailFacilities = `All facilities, ${facilityNames}`;
      } else if (fac?.AllFacilities) {
        this.detailFacilities = 'All facilities';
      } else {
        this.detailFacilities = facilityNames;
      }
    }
  }

  applyTheme(paletteName: string): void {
    this.chartPalette = paletteName;

    setTimeout(() => {
      if (this.editLegendsModal) {
        // Get ALL series including duplicates for legends modal
        const chartInstance = this.chart?.instance;
        const legendItems = this.graphRenderingService.extractAllSeriesForLegends(chartInstance);
        this.editLegendsModal.setLegendItems(legendItems);
      }
    }, 10);

    this.closePaletteDropdown();
    this.saveDataToSessionStorage();
  }

  protected hasOverflowLegends = false;
  protected totalLegendCount = 0;

  customizeLegendItems = (items: { text: string; visible: boolean }[]) => {
    if (!this.includeLegendToggle) {
      this.hasOverflowLegends = false;
      this.totalLegendCount = 0;
      return [];
    }
    this.totalLegendCount = items.length;
    if (this.isProviderGraph || this.isCrosstabGraph) {
      this.hasOverflowLegends = false;
      return items;
    }
    const maxVisible = this.LEGEND_COLUMNS * this.LEGEND_ROWS;
    if (items.length > maxVisible) {
      this.hasOverflowLegends = true;
      return items.slice(0, maxVisible);
    }
    this.hasOverflowLegends = false;
    return items;
  };

  @HostListener('window:resize')
  onResize() {
    this.chartMargin = { left: 10, right: 10, top: 10, bottom: 10 };
  }

  public loadHelpDocument(): void {
    this.helpService?.loadHelpDocument('Working_with_Indicator_Graphs');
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
    return this.graphRenderingService.mapChartType(key);
  }

  get isPieChart(): boolean {
    return this.chartType === 'pie' || this.chartType === 'doughnut';
  }

  get hasComparisonYear(): boolean {
    return this.options?.NoofComparisonPeriods && +this.options.NoofComparisonPeriods > 0;
  }

  isChartTypeDisabled(key: string): boolean {
    const facilityCount = this.facilities?.length || 0;
    return this.graphRenderingService.isChartTypeDisabled(
      key,
      this.hasComparisonYear,
      this.indicators?.length || 0,
      facilityCount
    );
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
    const newChartType = this.mapChartType(key);

    this.options = {
      ...this.options,
      chartType: newChartType,
    };
    this.restoredChartType = newChartType;

    this.showGraphDropdown.set(false);

    if (!this.rawIndicatorData?.length) {
      console.warn('No raw indicator data available to rebuild chart');
      return;
    }

    this.cachedDataSource = null;

    if (this.isPolarChart) {
      this.loadPolarDataSource();
    } else {
      this.loadChartDataSource();
    }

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
  }

  private loadChartDataSource(): void {
    let data: unknown[];
    if (this.isPieChart) {
      // Pie charts use common chart data format (template expects label + val{OID} fields)
      const transformed = this.dataTransformService.buildCommonChartData(
        this.rawIndicatorData,
        this.options,
        this.fiscalYearStartMonth,
        this.shouldAggregate,
        this.hasComparisonYear
      );
      this.graphYears = transformed.graphYears;
      data = transformed.data;
      this.chartData = data;
    } else {
      const transformed = this.dataTransformService.buildCommonChartData(
        this.rawIndicatorData,
        this.options,
        this.fiscalYearStartMonth,
        this.shouldAggregate,
        this.hasComparisonYear
      );
      this.graphYears = transformed.graphYears;
      data = transformed.data;
    }

    this.createAndLoadDataSource(data);
  }

  private loadPolarDataSource(): void {
    const polarResult = this.dataTransformService.buildPolarChartData(
      this.rawIndicatorData,
      this.options,
      this.fiscalYearStartMonth,
      this.shouldAggregate,
      this.hasComparisonYear
    );
    this.graphYears = polarResult.graphYears;
    this.chartData = polarResult.data;
    this.createAndLoadDataSource(polarResult.data);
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

    this.dataSource?.reload().then(() => this.cdr.markForCheck());
  }

  /**
   * Called from sidebar when indicator is selected
   */
  public onIndicatorSelectedFromSidebar(indicatorOID: number): void {
    const crossTabDetails = this.sidebarService.crossTabDetails.value;
    const isProviderMode =
      crossTabDetails?.crossTabs?.length > 0 && crossTabDetails.crossTabs[0]?.CrossTabType === 'PROVIDER';

    const mode = isProviderMode ? 'provider' : 'crosstab';
    this.navigationService.loadItemsIntoSidebar(
      mode,
      indicatorOID,
      this.rawIndicatorData,
      this.options,
      this.facilities,
      this.crosstabSidebar
    );
  }

  /**
   * Open crosstabs graph view - wrapper for navigation service
   */
  openCrosstabsGraph(): void {
    this.navigationService.openGraphView('crosstab', this.rawIndicatorData, this.options, this.facilities, this.cdr);
  }

  /**
   * Open providers graph view - wrapper for navigation service
   */
  openProvidersGraph(): void {
    this.navigationService.openGraphView('provider', this.rawIndicatorData, this.options, this.facilities, this.cdr);
  }
}
