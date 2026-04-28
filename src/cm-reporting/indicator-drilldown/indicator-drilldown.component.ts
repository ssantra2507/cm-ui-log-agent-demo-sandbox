import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { SortEvent } from 'primeng/api';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import {
  DrilldownEncounter,
  DrilldownNonPatient,
  DrilldownSummary,
  IndicatorDrilldownStorageEntity,
} from 'src/cm-model/indicator-drilldown';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { PatientService } from 'src/cm-services/public-api';
import { SmarTrackCompileDrillDownResults } from 'projects/cm-midas-api';

@Component({
  selector: 'cm-app-indicator-drilldown',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, NgxSpinnerModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-drilldown.component.html',
  styleUrl: './indicator-drilldown.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IndicatorDrilldownComponent
  extends OpenComponent<IndicatorDrilldownStorageEntity>
  implements OnInit, OnDestroy
{
  activeTab: 'encounters' | 'nonPatient' = 'encounters';

  // Pagination
  pageSize = 7;
  currentPage = 1;
  sortField: string = '';
  sortOrder: number = 1;

  encounterColumns = [
    { field: 'acctNumber', header: 'Acct number' },
    { field: 'mrn', header: 'MRN' },
    { field: 'name', header: 'Name' },
    { field: 'encounterStart', header: 'Encounter start' },
    { field: 'encounterEnd', header: 'Encounter end' },
    { field: 'type', header: 'Type' },
    { field: 'facility', header: 'Facility' },
  ];

  nonPatientColumns = [
    { field: 'nonPatientId', header: 'Non-Patient ID' },
    { field: 'name', header: 'Name' },
    { field: 'eventDate', header: 'Event date' },
    { field: 'dateOfBirth', header: 'Date of birth' },
    { field: 'age', header: 'Age' },
    { field: 'sex', header: 'Sex' },
    { field: 'homePhone', header: 'Home phone' },
  ];

  summary: DrilldownSummary = {
    indicatorName: 'Midas General Hospital - C- CDI - IP Reviews completed',
    startMonth: '01/18/2024',
    endMonth: '01/18/2025',
    trend: 'Quarterly',
    facilities: [
      'Facility 1',
      'Facility 2',
      'Facility 3',
      'Facility 4',
      'Facility 5',
      'Facility 6',
      'Facility 7',
      'Facility 8',
      'Facility 10',
      'Facility 11',
      'Facility 12',
      'Facility 13',
      'Facility 14',
      'Facility 15',
    ],
  };

  encounters: DrilldownEncounter[] = [
    {
      acctNumber: '110012031',
      mrn: '11172023',
      name: 'Aaron, Macy',
      encounterStart: '10/1/2025',
      encounterEnd: '11/28/2023',
      type: 'Impatient',
      facility: 'Midas Health System',
    },
    {
      acctNumber: '200489321',
      mrn: '98765432',
      name: 'John, Smith',
      encounterStart: '03/04/2024',
      encounterEnd: '03/05/2024',
      type: 'Outpatient',
      facility: 'Acme Medical Center',
    },
    {
      acctNumber: '300596432',
      mrn: '87654321',
      name: 'Jane, Doe',
      encounterStart: '04/02/2024',
      encounterEnd: '04/02/2024',
      type: 'Inpatient',
      facility: 'Zenith Hospital',
    },
    {
      acctNumber: '400675843',
      mrn: '76543210',
      name: 'Robert, Jones',
      encounterStart: '05/03/2024',
      encounterEnd: '05/04/2024',
      type: 'Emergency',
      facility: 'Global Health Clinic',
    },
    {
      acctNumber: '500786954',
      mrn: '65432109',
      name: 'Emily, White',
      encounterStart: '06/04/2024',
      encounterEnd: '06/05/2024',
      type: 'Observation',
      facility: 'Apex Medical Group',
    },
    {
      acctNumber: '600897165',
      mrn: '54321098',
      name: 'Michael, Brown',
      encounterStart: '07/05/2024',
      encounterEnd: '07/06/2024',
      type: 'Rehab',
      facility: 'United Family Hospital',
    },
    {
      acctNumber: '700918276',
      mrn: '43210987',
      name: 'Ashley, Green',
      encounterStart: '08/06/2024',
      encounterEnd: '08/07/2024',
      type: 'Surgery',
      facility: 'Prime Care Network',
    },
    {
      acctNumber: '800129387',
      mrn: '32109876',
      name: 'Christopher, Lee',
      encounterStart: '09/07/2024',
      encounterEnd: '09/08/2024',
      type: 'Consult',
      facility: 'Community Health Center',
    },
    {
      acctNumber: '900230498',
      mrn: '21098765',
      name: 'Brittany, Hall',
      encounterStart: '10/08/2024',
      encounterEnd: '10/09/2024',
      type: 'Follow-up',
      facility: 'Elite Medical Institute',
    },
    {
      acctNumber: '123456789',
      mrn: '98765432',
      name: 'David, King',
      encounterStart: '11/09/2024',
      encounterEnd: '11/10/2024',
      type: 'Wellness',
      facility: 'Pinnacle Healthcare',
    },
  ];

  nonPatients: DrilldownNonPatient[] = [
    {
      nonPatientId: 'NP-001',
      name: 'Anonymous Report 1',
      eventDate: '01/15/2024',
      dateOfBirth: '',
      age: '',
      sex: '',
      homePhone: '',
    },
    {
      nonPatientId: 'NP-002',
      name: 'Anonymous Report 2',
      eventDate: '02/20/2024',
      dateOfBirth: '',
      age: '',
      sex: '',
      homePhone: '',
    },
    {
      nonPatientId: 'NP-003',
      name: 'Anonymous Report 3',
      eventDate: '03/10/2024',
      dateOfBirth: '',
      age: '',
      sex: 'F',
      homePhone: '555-0123',
    },
  ];

  // Paged data for display - simulates server-side pagination
  // TODO: Replace with actual API calls per page
  pagedEncounters: DrilldownEncounter[] = [];
  pagedNonPatients: DrilldownNonPatient[] = [];

  facilitiesDisplay: string = '';
  totalEncounterPages: number = 0;
  totalNonPatientPages: number = 0;
  activeTotal: number = 0;
  payload: SmarTrackCompileDrillDownResults | null = null;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef,
    public patientService: PatientService
  ) {
    super(openItemsService, modalService, router);

    /**
     * This is base object from profile page drilldown, this object contains the necessary information to fetch the encounter/episode list for the drilldown page.
     * We need to update the model with "SmarTrackCompileEncountersGet" and also add new method to fetch the data accordingly.
     * "SmarTrackCompileEncountersGet" - this is the actual model required to fetch the encounter/episode list
     */
    this.payload = history.state?.payload ?? null;
  }

  ngOnInit(): void {
    this.patientService.clearPatient();
    this.facilitiesDisplay = this.summary.facilities.join(', ');
    this.initializePageTracking();
    this.updateMyFooter({ description: this.summary.indicatorName });
    this.loadPageData();
  }

  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected initializePageTracking(): void {
    const functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') || 'CMID';
    const componentKey = functionCode;
    const route = `/reporting/indicator-drilldown/${functionCode}`;

    const pillParams = {
      Name: 'Indicator Drilldown',
      Description: '',
      Route: route,
      componentKey,
    };
    const fromStorage = this.getOrInitializePill(pillParams);

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.activeTab = storedData.activeTab || 'encounters';
        this.currentPage = storedData.currentPage || 1;
        this.pageSize = storedData.pageSize || 7;
      }
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.purgeSelf();
        this.router.navigate([this.getReturnRoute()]);
      }
    });
  }

  protected getDataToStore(): IndicatorDrilldownStorageEntity {
    return {
      activeTab: this.activeTab,
      currentPage: this.currentPage,
      pageSize: this.pageSize,
    };
  }

  selectTab(tab: 'encounters' | 'nonPatient'): void {
    this.activeTab = tab;
    this.currentPage = 1;
    this.sortField = '';
    this.sortOrder = 1;
    this.loadPageData();
  }

  onOpenEncounter(encounter: DrilldownEncounter): void {
    // TODO: Navigate to encounter detail
    console.log('Open encounter:', encounter);
  }

  exportToExcel(): void {
    // TODO: Implement export to excel
    console.log('Export to excel');
  }

  copyAsText(): void {
    // TODO: Implement copy as text
    console.log('Copy as text');
  }

  chooseIdTypes(): void {
    // TODO: Implement choose ID types modal
    console.log('Choose ID types');
  }

  loadHelpDocument(): void {
    // TODO: Implement help document loading
    console.log('Load help document');
  }

  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    this.currentPage = event.detail.page;
    this.pageSize = event.detail.pageSize;
    this.loadPageData();
  }

  onSortChange(event: SortEvent): void {
    this.sortField = event.field;
    this.sortOrder = event.order;
  }

  // Simulates server-side pagination by slicing mock data
  // TODO: Replace with actual API call that fetches data per page
  private loadPageData(): void {
    const start = (this.currentPage - 1) * this.pageSize;
    const end = start + this.pageSize;
    this.pagedEncounters = this.encounters.slice(start, end);
    this.pagedNonPatients = this.nonPatients.slice(start, end);
    this.totalEncounterPages = Math.ceil(this.encounters.length / this.pageSize);
    this.totalNonPatientPages = Math.ceil(this.nonPatients.length / this.pageSize);
    this.activeTotal = this.activeTab === 'encounters' ? this.encounters.length : this.nonPatients.length;
  }
}
