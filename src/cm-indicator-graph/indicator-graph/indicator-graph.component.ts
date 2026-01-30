import {
  AfterViewInit,
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectorRef,
  Component,
  Input,
  NgZone,
  OnInit,
} from '@angular/core';
import DataSource from 'devextreme/data/data_source';
import CustomStore from 'devextreme/data/custom_store';
import {
  DashboardService as DashboardServiceAPI,
  DictTerm,
  PredefinedPeriods,
  SmarTrackCompileGINDIndicator,
  SmarTrackCompileProfileType,
} from 'projects/cm-midas-api';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { lastValueFrom, map, tap } from 'rxjs';
import { DxChartModule } from 'devextreme-angular';
import { FormsModule } from '@angular/forms';
import { InquiryDetailsModalComponent } from 'src/cm-case-management/inquiry-details-modal/inquiry-details-modal.component';
import { Utilities } from 'src/cm-core/classes/utilities';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ActivatedRoute, Router } from '@angular/router';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { PillEntity } from 'src/cm-model/core';
import { ModuleInfo } from 'src/cm-model/documen-generate';
import { CommonPropertiesService } from 'src/cm-services/core/common-properties.service';
export interface IndicatorStorageEntity extends PillEntity {
  Title: string;
}

@Component({
  selector: 'cm-app-indicator-selection',
  standalone: true,
  imports: [DxChartModule, FormsModule, InquiryDetailsModalComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],

  templateUrl: './indicator-graph.component.html',
  styleUrl: './indicator-graph.component.scss',
})
export class IndicatorGraphComponent extends OpenComponent<IndicatorStorageEntity> implements OnInit, AfterViewInit {
  showGraphDropdown = false;
  public dataSource: DataSource;
  protected indData: unknown[];
  chartData: any[] = [];
  series: any[] = [];
  options: any;
  includeLegendToggle: boolean;
  showAxesDropdown: boolean = false;
  functionCode: string;
  title: string = 'Graph';
  @Input() moduleInfo!: ModuleInfo;
  enableGenerateDocument: boolean;

  constructor(
    private changeDetector: ChangeDetectorRef,
    dashboardService: DashboardService,
    private dashboardServiceApi: DashboardServiceAPI,
    private toastService: ToastNotificationService,
    protected modalRef: BsModalRef,
    protected modalService: BsModalService,
    protected router: Router,
    protected openItemsService: OpenitemsService,
    private route: ActivatedRoute,
    private zone: NgZone,
    private commonProperties: CommonPropertiesService
  ) {
    super(openItemsService, modalService, router);
  }

  details() {
    const modalOptions = Utilities.getModalOptions<InquiryDetailsModalComponent>(
      {},
      'dictionary-lookup-modal document-details',
      false
    );

    this.modalRef = this.modalService.show(InquiryDetailsModalComponent, modalOptions);
    const finishedSubscriber = this.modalService.onHide.subscribe(() => {
      finishedSubscriber.unsubscribe();
    });
  }
  topMenuItems = [
    { icon: 'description', label: 'Export to Excel' },
    { icon: 'content_copy', label: 'Copy as text' },
    { icon: 'download', label: 'Download' },
    { icon: 'note', label: 'Notes' },
    { icon: 'group', label: 'Providers graph' },
    { icon: 'add_chart', label: 'Crosstabs graph' },
  ];
  facilitiesWithData: DictTerm[] = []; // Add this

  sideMenuItems = [
    { icon: 'bar_chart', label: 'Graph\nGallery', id: 'graph-gallery' },
    { icon: 'palette', label: 'Palette', id: 'palette' },
    { icon: 'settings', label: 'Axes', id: 'axes' },
    { icon: 'label', label: 'Point\nLabels', id: 'point-labels' },
    { icon: 'menu_book', label: 'Legends', id: 'legends' },
    { icon: 'title', label: 'Edit\nTitle', id: 'edit-title' },
    { icon: 'edit_note', label: 'Edit\nLegends', id: 'edit-legends' },
  ];

  chartTypes = [
    { icon: 'bar_chart', name: 'Vertical Bar', type: 'bar' },
    { icon: 'bar_chart', name: 'Horizontal Bar', type: 'horizontalBar' },
    { icon: 'show_chart', name: 'Line', type: 'line' },
    { icon: 'pie_chart', name: 'Pie', type: 'pie' },
    { icon: 'donut_large', name: 'Doughnut', type: 'doughnut' },
    { icon: 'change_history', name: 'Pyramid', type: 'pyramid' },
    { icon: 'area_chart', name: 'Area', type: 'area' },
    { icon: 'view_in_ar', name: 'Cube', type: 'cube' },
    { icon: 'timeline', name: 'Curve', type: 'curve' },
    { icon: 'stacked_line_chart', name: 'Area-Curve', type: 'areaCurve' },
    { icon: 'scatter_plot', name: 'Scatter', type: 'scatter' },
    { icon: 'stairs', name: 'Step', type: 'step' },
  ];

  ngOnInit(): void {
    console.log('indicator');
    this.functionCode = this.route.snapshot.paramMap.get('FunctionCode');

    this.initializePageTracking({ FunctionCode: this.functionCode });

    this.loadIndicatorGraph();
  }
  protected getDataToStore(): string | IndicatorStorageEntity {
    return this.title;
  }

  initializePageTracking(parameters) {
    const route = this.router.url;
    const pillParams = {
      Name: 'Graph',
      Description: '',
      Route: route,
      componentKey: parameters.FunctionCode + '|',
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });
    this.updateMyFooter({ description: 'IndicatorGraph' });
  }
  closeForm(): void {
    // this.location.back();
  }

  loadIndicatorGraph(): void {
    this.includeLegendToggle = this.options?.includeLegend;
    this.options = {
      Indicators: [
        {
          OID: 59575,
          Name: 'TAT - B-SMART-18189 - Count - Risk - Falls - Slip/Trip',
          Code: 'string',
        },
        {
          OID: 59571,
          Name: 'TAT - B-SMART-18189 - Count - Risk - Falls - Environmental',
          Code: 'string',
        },
        {
          OID: 10456,
          Name: 'C-RM-Falls Total x Location',
          Code: 'string',
        },
      ],
      Facilities: {
        Facilities: [
          {
            OID: 1,
            Name: 'Midas General Hospital',
            Code: 'string',
          },
        ],
        AllFacilities: false,
      },
      chartTitle: 'DJB 1',
      chartType: 'Bar',
      chartTheme: 'Bright',
      Trend: 'Monthly',
      predefinedPeriod: 'Last12Months',
      includeLegend: true,
    } as SmarTrackCompile;

    // this.options = {
    //   Indicators: [
    //     {
    //       OID: 97015,
    //       Name: '23456',
    //       Code: 'string',
    //     },
    //   ],
    //   Facilities: {
    //     AllFacilities: true,
    //   },
    //   Trend: 'Monthly',
    //   ByFiscalYear: false,
    //   CurrentTypeOID: 0,
    //   StartDate: '1/2015',
    //   EndDate: '1/2026',
    //   NoofComparisonPeriods: 0,
    //   ProfileType: 'Provider',
    // } as SmarTrackCompile;
    // this.dashboardServiceApi.getIndicatorData(this.options, this.options?.predefinedPeriod).subscribe((results) => {
    //   this.chartData = this.buildBarChartData(results);
    //   console.log(this.chartData);
    // });

    // this.options = {
    //   Indicators: [
    //     {
    //       OID: 98177,
    //       Name: 'TEST_DRILL',
    //       Code: 'string',
    //     },
    //   ],
    //   Facilities: {
    //     Facilities: [
    //       {
    //         OID: 80,
    //         Name: 'FOCUS-13794 Test Facility',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 133,
    //         Name: 'Gladden Hospital',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 116,
    //         Name: 'INTERQUAL CONNECT TEST FAC',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 75,
    //         Name: 'JAK Facility Two',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 117,
    //         Name: 'JKM Feature188174',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 71,
    //         Name: 'JPN TEST FAC t14',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 81,
    //         Name: "Lisa's General Hospital 11",
    //         Code: 'string',
    //       },
    //       {
    //         OID: 84,
    //         Name: "Lisa's Memorial Hospital",
    //         Code: 'string',
    //       },
    //       {
    //         OID: 67,
    //         Name: 'MeoFacility1 10',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 68,
    //         Name: 'MeoFacility2',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 69,
    //         Name: 'MeoFacility389',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 86,
    //         Name: 'MHH - Alaska Daylight (-9 DST) yyy',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 87,
    //         Name: 'MHH - Alaska Standard (-9 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 88,
    //         Name: 'MHH - American Samoa Daylight (-11 DST)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 89,
    //         Name: 'MHH - American Samoa Standard (-11 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 106,
    //         Name: 'MHH - Arizona Server (-7 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 90,
    //         Name: 'MHH - Atlantic Daylight (-4 DST)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 91,
    //         Name: 'MHH - Atlantic Standard (-4 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 92,
    //         Name: 'MHH - Buenos Aires Daylight (-3 DST)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 93,
    //         Name: 'MHH - Buenos Aires Standard (-3 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 94,
    //         Name: 'MHH - Central Daylight (-6 DST)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 95,
    //         Name: 'MHH - Central Standard (-6 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 96,
    //         Name: 'MHH - Eastern Daylight (-5 DST)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 97,
    //         Name: 'MHH - Eastern Standard (-5 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 98,
    //         Name: 'MHH - Hawaii Daylight (-10 DST)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 99,
    //         Name: 'MHH - Hawaii Standard (-10 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 100,
    //         Name: 'MHH - Mountain Daylight (-7 DST)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 101,
    //         Name: 'MHH - Mountain/Arizona (-7 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 102,
    //         Name: 'MHH - Pacific Daylight (-8 DST)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 103,
    //         Name: 'MHH - Pacific Standard (-8 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 104,
    //         Name: 'MHH - US Outlying Daylight(-12 DST)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 105,
    //         Name: 'MHH - US Outlying Standard (-12 STD)',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 82,
    //         Name: 'MHH-Central Hospital',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 83,
    //         Name: 'MHH-Eastern Hospital',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 1,
    //         Name: 'Midas General Hospital',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 8,
    //         Name: 'Midas Health System',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 9,
    //         Name: 'Midas HealthSpan',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 5,
    //         Name: 'Midas Medical Center',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 134,
    //         Name: 'Midas Medical Center nh',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 2,
    //         Name: 'Midas Outpatient Clinic',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 3,
    //         Name: 'Midas Physician Network',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 4,
    //         Name: 'Midas Rehabilitation Hospital',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 115,
    //         Name: 'Midas Review Central Hospital QC11',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 118,
    //         Name: 'MIDASPLUS-PROVIDER-01',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 114,
    //         Name: 'MRC11 old',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 73,
    //         Name: 'MXL Facility',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 130,
    //         Name: 'NEW FACILITY ENTRY',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 128,
    //         Name: 'NEW GMB FACILITY',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 129,
    //         Name: 'NEW TEST FACILITY',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 135,
    //         Name: 'pushpaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 10,
    //         Name: 'QC Server Patch Test Facility',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 18,
    //         Name: 'Qcl 1-1 Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 19,
    //         Name: 'Qcl 1-2 Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 20,
    //         Name: 'QCL 1-3 FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 21,
    //         Name: 'QCL 1-4 FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 22,
    //         Name: 'qcl 1-5 facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 23,
    //         Name: 'qcl 1-6 facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 11,
    //         Name: 'Qcs -- DO NOT USE-- Facility',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 12,
    //         Name: 'Qee 1-1 Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 13,
    //         Name: 'Qee 1-2 Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 14,
    //         Name: 'QEE 1-3 FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 15,
    //         Name: 'QEE 1-4 FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 16,
    //         Name: 'qee 1-5 facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 17,
    //         Name: 'qee 1-6 facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 24,
    //         Name: 'Qpr 1-1 Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 25,
    //         Name: 'Qpr 1-2 Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 26,
    //         Name: 'QPR 1-3 FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 27,
    //         Name: 'QPR 1-4 FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 28,
    //         Name: 'qpr 1-5 facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 29,
    //         Name: 'qpr 1-6 facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 36,
    //         Name: 'Qrg 1-1 Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 37,
    //         Name: 'Qrg 1-2 Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 38,
    //         Name: 'QRG 1-3 FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 39,
    //         Name: 'QRG 1-4 FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 40,
    //         Name: 'qrg 1-5 facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 41,
    //         Name: 'qrg 1-6 facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 30,
    //         Name: 'Qrm 1-1 Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 31,
    //         Name: 'Qrm 1-2 Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 32,
    //         Name: 'QRM 1-3 FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 33,
    //         Name: 'QRM 1-4 FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 34,
    //         Name: 'qrm 1-5 facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 35,
    //         Name: 'qrm 1-6 facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 42,
    //         Name: 'Qud 1-1 Primary Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 43,
    //         Name: 'Qud 1-2 Primary Facility 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 44,
    //         Name: 'QUD 1-3 PRIMARY FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 45,
    //         Name: 'QUD 1-4 PRIMARY FACILITY 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 46,
    //         Name: 'qud 1-5 primary facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 47,
    //         Name: 'qud 1-6 primary facility 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 48,
    //         Name: 'Qud 2-1 Entry Facilities 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 49,
    //         Name: 'Qud 2-2 Entry Facilities 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 50,
    //         Name: 'QUD 2-3 ENTRY FACILITIES 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 51,
    //         Name: 'QUD 2-4 ENTRY FACILITIES 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 53,
    //         Name: 'qud 2-6 entry facilities 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 54,
    //         Name: 'Qud 3-1 Inquiry Facilities 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 55,
    //         Name: 'Qud 3-2 Inquiry Facilities 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 56,
    //         Name: 'QUD 3-3 INQUIRY FACILITIES 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 57,
    //         Name: 'QUD 3-4 INQUIRY FACILITIES 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 58,
    //         Name: 'qud 3-5 inquiry facilities 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 59,
    //         Name: 'qud 3-6 inquiry facilities 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 60,
    //         Name: 'Qud 4-1 Reporting Facilities 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 61,
    //         Name: 'Qud 4-2 Reporting Facilities 501_Facility Qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 62,
    //         Name: 'QUD 4-3 REPORTING FACILITIES 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 63,
    //         Name: 'QUD 4-4 REPORTING FACILITIES 501_FACILITY QCS',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 64,
    //         Name: 'qud 4-5 reporting facilities 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 65,
    //         Name: 'qud 4-6 reporting facilities 501_facility qcs',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 7,
    //         Name: 'RACTrac Medical Center',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 112,
    //         Name: 'TAT Facility 01',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 113,
    //         Name: 'TAT Facility 02',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 111,
    //         Name: 'TEST FACILITY FOR T16',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 107,
    //         Name: 'TEST FACILITY FOR TST',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 108,
    //         Name: 'TEST FACILITY FOR TST1',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 110,
    //         Name: 'TEST FACILITY FOR TST2',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 109,
    //         Name: 'TEST FACILITY FOR TSTU',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 123,
    //         Name: 'TEST09',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 119,
    //         Name: 'test678',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 121,
    //         Name: 'test99999999999999999999999999999999999999999999999999999999',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 78,
    //         Name: 'XDXD 1 Facility',
    //         Code: 'string',
    //       },
    //       {
    //         OID: 66,
    //         Name: 'YCB Facility',
    //         Code: 'string',
    //       },
    //     ],
    //     AllFacilities: false,
    //   },

    //   Trend: 'Annually',
    //   predefinedPeriod: 'Last36Months',
    //   includeLegend: true,
    // };
    this.includeLegendToggle = this.options.includeLegend;

    this.dashboardServiceApi.getIndicatorData(this.options, this.options?.predefinedPeriod).subscribe((results) => {
      this.chartData = this.buildBarChartData(results);
      // Filter facilities after data loads
      this.facilitiesWithData = this.facilities.filter((facility) => this.hasFacilityData(facility));

      console.log('Facilities with data:', this.facilitiesWithData.length);
      console.log('Chart data:', this.chartData);
      console.log(this.chartData);
    });
  }
  get chartHeight(): number {
    const seriesCount = (this.indicators?.length || 0) * (this.facilities?.length || 0);
    if (seriesCount === 0) return 600;

    // Calculate height needed: base chart (400px) + legend items (18px each)
    const baseHeight = 400;
    const legendItemHeight = 18;
    const totalHeight = baseHeight + seriesCount * legendItemHeight;

    // Return calculated height, capped at 2500px for performance
    return Math.min(totalHeight, 2500);
  }
  ngAfterViewInit() {
    // After data loads, verify series match
    setTimeout(() => {
      console.log('=== SERIES VERIFICATION ===');
      const expectedSeries: string[] = [];

      this.indicators?.forEach((indicator) => {
        this.facilities?.forEach((facility) => {
          const seriesOid = this.getSeriesOid(indicator, facility);
          expectedSeries.push(seriesOid);
        });
      });

      console.log('Expected series OIDs:', expectedSeries);

      // Check if chartData has these fields
      if (this.chartData.length > 0) {
        const actualFields = Object.keys(this.chartData[0]).filter((k) => k !== 'label');
        console.log('Actual data fields:', actualFields);

        const missing = expectedSeries.filter((s) => !actualFields.includes(s));
        if (missing.length > 0) {
          console.warn('Missing series in data:', missing);
        }
      }
    }, 1000);
  }
  toggleLegend(): void {
    this.includeLegendToggle = !this.includeLegendToggle;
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
    if (this.options?.Facilities?.AllFacilities) {
      console.log('AllFacilities mode - facilities might be empty');
    }
    return this.options?.Facilities.Facilities;
  }
  public get chartType(): string {
    return this.options?.chartType ?? 'bar';
  }

  public get chartTheme(): string {
    return this.options?.chartTheme ?? 'Bright';
  }
  public getSeriesName(indicator: DictTerm, facility: DictTerm): string {
    let series = [];
    if (!indicator || !facility) {
      console.warn('Missing indicator or facility for name:', { indicator, facility });
      return 'Unknown Series';
    } // console.log(series);

    return indicator.Name + ' (' + facility.Name + ')';
  }
  private buildBarChartData(results: any[]) {
    let data = new Map<string, unknown>();
    const seriesWithData = new Set<string>(); // Track which series have data

    for (let indicatorData of results) {
      indicatorData.Values.map((v, ind) => {
        if (indicatorData.Labels[ind].Label !== 'Total') {
          let record = data.get(indicatorData.Labels[ind].Label);

          if (!record) {
            record = { label: indicatorData.Labels[ind].Label };
            data.set(indicatorData.Labels[ind].Label, record);
          }

          const seriesOid = this.getSeriesOid(indicatorData.Indicator, indicatorData.Facility);
          const value = v.Value === '' ? 0 : +v.Value;

          if (value !== 0) {
            seriesWithData.add(seriesOid); // Mark this series as having data
          }

          if (record[seriesOid]) {
            record[seriesOid] = record[seriesOid] + value;
          } else {
            record[seriesOid] = value;
          }
        }
      });
    }

    console.log('Series with data:', Array.from(seriesWithData));
    return Array.from(data.values());
  }

  public getSeriesOid(indicator: DictTerm, facility: DictTerm): string {
    // console.log('oid', 'val' + indicator.OID + '-' + facility.OID);
    let series = [];
    if (!indicator || !facility) {
      console.warn('Missing indicator or facility:', { indicator, facility });
      return 'unknown';
    } // console.log(series);
    return 'val' + indicator.OID + '-' + facility.OID;
  }

  toggleGraphDropdown() {
    this.showGraphDropdown = !this.showGraphDropdown;
  }

  public customizeTooltip(arg) {
    return {
      text: `${arg.seriesName}
      <br/>${arg.argument?.toDateString ? arg.argument?.toDateString() : arg.argument}
      <br/>${parseFloat(arg.valueText).toLocaleString()}
      `,
    };
  }

  selectChartType(type: string) {
    console.log('Selected chart type:', type);
    this.showGraphDropdown = false;
    // Add your chart logic here
  }

  onMenuClick(itemId: string) {
    if (itemId === 'graph-gallery') {
      this.toggleGraphDropdown();
    } else {
      console.log('Menu clicked:', itemId);
      // Add your menu action logic here
    }
  }

  onTopMenuClick(label: string) {
    console.log('Top menu clicked:', label);
    // Add your top menu action logic here
  }

  closeDropdown() {
    this.showGraphDropdown = false;
  }
  toggleAxesDropdown() {
    this.zone.run(() => {
      this.showAxesDropdown = !this.showAxesDropdown;
    });
  }
}
