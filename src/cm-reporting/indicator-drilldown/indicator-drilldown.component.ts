import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { TableModule } from 'primeng/table';
import { SortEvent } from 'primeng/api';
import { SymplPaginationEvent } from '@symplr-ux/alloy-components';
import {
  SmarTrackCompileDrillDownInput,
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileEncounterItem,
  SmarTrackCompileDrillDownEncounterItems,
  SmarTrackCompileLabels,
  SmarTrackCompileNonPatient,
  SmarTrackCompileProfileType,
} from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { OpenComponent } from 'src/cm-core/classes/opencomponent';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { PatientService } from 'src/cm-services/public-api';
import { DrilldownContext, DrilldownSummary, DrilldownSummaryItem, IndicatorDrilldownStorageEntity } from 'src/cm-model/indicator-drilldown';
import { IndicatorDrilldownService } from 'src/cm-services/reporting/indicator-drilldown.service';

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
  activeTab = signal<'encounters' | 'nonPatient'>('encounters');

  // Pagination & sort
  pageSize = signal(7);
  currentPage = signal(1);
  sortField = signal('');
  sortOrder = signal(1);

  encounterLabels = signal<SmarTrackCompileLabels[]>([]);
  encounterColumns = computed(() =>
    this.encounterLabels().map((label, index) => ({
      field: String(index),
      header: label.Label || '',
      width: label.Width,
    }))
  );

  nonPatientLabelsSignal = signal<SmarTrackCompileLabels[]>([
    { Label: 'Non-Patient ID' }, { Label: 'Name' }, { Label: 'Event date' },
    { Label: 'Date of birth' }, { Label: 'Age' }, { Label: 'Sex' }, { Label: 'Home phone' },
  ]);
  nonPatientColumns = computed(() =>
    this.nonPatientLabelsSignal().map((label, index) => ({
      field: String(index),
      header: label.Label || '',
      width: label.Width,
    }))
  );

  summary = signal<DrilldownSummary>({
    indicatorName: '',
    startMonth: '',
    endMonth: '',
    trend: '',
    facilities: [],
    profileDetails: [],
  });

  drillDownResults = signal<SmarTrackCompileDrillDownResults>({});
  encounterItems = signal<SmarTrackCompileEncounterItem[]>([]);

  nonPatients = signal<SmarTrackCompileNonPatient[]>([]);

  pagedNonPatientRows = computed(() =>
    this.nonPatients().map((np) => ({
      DisplayData: this.nonPatientFieldKeys.map((key) => ({ DisplayText: String(np[key] || '') })),
    }))
  );

  private readonly nonPatientFieldKeys: (keyof SmarTrackCompileNonPatient)[] = [
    'NonPatientID', 'Name', 'EventDate', 'DateOfBirth', 'Age', 'Sex', 'HomePhone',
  ];

  private drilldownService = inject(IndicatorDrilldownService);
  private spinner = inject(NgxSpinnerService);

  facilitiesDisplay = computed(() => this.summary().facilities.join(', '));
  showEncountersTab = signal(false);
  showNonPatientTab = signal(false);
  hasEncounters = computed(() => this.showEncountersTab());
  hasNonPatients = computed(() => this.showNonPatientTab());
  totalEncounterPages = computed(() => this.drillDownResults()?.PageCountEncounters || 0);
  totalNonPatientPages = computed(() => this.drillDownResults()?.PageCountNonPatients || 0);
  activeTotal = computed(() => {
    const pageCount = this.activeTab() === 'encounters'
      ? this.totalEncounterPages()
      : this.totalNonPatientPages();
    return pageCount * this.pageSize();
  });
  payload: SmarTrackCompileDrillDownResults | null = null;
  ddi: SmarTrackCompileDrillDownInput | null = null;
  private drilldownContext: DrilldownContext | null = null;

  constructor(
    openItemsService: OpenitemsService,
    modalService: BsModalService,
    router: Router,
    private route: ActivatedRoute,
    public patientService: PatientService,
    protected helpService: HelpService = null,
  ) {
    super(openItemsService, modalService, router);

    this.payload = history.state?.payload ?? null;
    this.ddi = history.state?.ddi ?? null;
    this.drilldownContext = history.state?.drilldownContext ?? null;
  }

  ngOnInit(): void {
    this.patientService.clearPatient();
    const restoredFromStorage = this.initializePageTracking();
    if (!restoredFromStorage) {
      this.loadDrillDownData();
    }
  }

  override ngOnDestroy(): void {
    this.saveDataToSessionStorage();
    super.ngOnDestroy();
  }

  protected initializePageTracking(): boolean {
    const functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') || 'CMID';
    const indicatorOID = this.route?.snapshot?.paramMap?.get('IndicatorOID') || '0';
    const profileType = this.route?.snapshot?.paramMap?.get('ProfileType') || 'Total';
    const dates = this.route?.snapshot?.paramMap?.get('Dates') || '';
    const crossTabOID = this.route?.snapshot?.paramMap?.get('CrossTabOID') || '0';

    const componentKey = `${functionCode}|${indicatorOID}|${profileType}|${dates}|${crossTabOID}`;
    const route = `/reporting/indicator-drilldown/${functionCode}/${indicatorOID}/${profileType}/${dates}/${crossTabOID}`;

    const pillParams = {
      Name: 'Indicator Drilldown',
      Description: '',
      Route: route,
      componentKey,
    };
    const fromStorage = this.getOrInitializePill(pillParams);
    let restored = false;

    if (fromStorage) {
      const storedData = this.getStoredData();
      if (storedData) {
        this.activeTab.set(storedData.activeTab || 'encounters');
        this.currentPage.set(storedData.currentPage || 1);
        this.pageSize.set(storedData.pageSize || 7);

        if (storedData.payload) {
          this.payload = storedData.payload;
          this.ddi = storedData.ddi || null;
          this.drilldownContext = storedData.drilldownContext || null;
          this.drillDownResults.set(storedData.payload);
          this.nonPatients.set(storedData.nonPatients || []);
          this.encounterItems.set(storedData.encounterItems || []);
          this.encounterLabels.set(storedData.encounterLabels || []);
          this.showEncountersTab.set(storedData.showEncountersTab ?? !!(storedData.payload?.Encounters?.length));
          this.showNonPatientTab.set(storedData.showNonPatientTab ?? !!(storedData.payload?.NonPatients?.length));
          if (storedData.summary) {
            this.summary.set(storedData.summary);
          }
          this.updateMyFooter({ description: this.summary().indicatorName });
          restored = true;
        }
      }
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }

    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.purgeSelf();
        this.router.navigate([this.getReturnRoute()]);
      }
    });

    return restored;
  }

  protected getDataToStore(): IndicatorDrilldownStorageEntity {
    return {
      activeTab: this.activeTab(),
      currentPage: this.currentPage(),
      pageSize: this.pageSize(),
      payload: this.payload,
      ddi: this.ddi,
      drilldownContext: this.drilldownContext,
      summary: this.summary(),
      encounterItems: this.encounterItems(),
      encounterLabels: this.encounterLabels(),
      nonPatients: this.nonPatients(),
      showEncountersTab: this.showEncountersTab(),
      showNonPatientTab: this.showNonPatientTab(),
    };
  }

  selectTab(tab: 'encounters' | 'nonPatient'): void {
    this.activeTab.set(tab);
    this.currentPage.set(1);
    this.sortField.set('');
    this.sortOrder.set(1);
    this.loadPageData();
  }

  private autoSelectTab(): void {
    if (this.hasEncounters()) {
      this.activeTab.set('encounters');
    } else if (this.hasNonPatients()) {
      this.activeTab.set('nonPatient');
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onOpenEncounter(_encounter: SmarTrackCompileEncounterItem): void {
    // TODO: Navigate to encounter detail
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onOpenNonPatient(_nonPatient: { DisplayData: { DisplayText: string }[] }): void {
    // TODO: Navigate to non-patient detail
  }

  exportToExcel(): void {
    // TODO: Implement export to excel
  }

  copyAsText(): void {
    // TODO: Implement copy as text
  }

  chooseIdTypes(): void {
    // TODO: Implement choose ID types modal
  }

  loadHelpDocument(): void {
    const helpTopic = this.drilldownContext?.source === 'graph'
      ? 'Drilling_Down_to_Encounter_or_Non-patient_Data_graphs'
      : 'Drilling_Down_to_Encounter_or_Non-patient_Data_profiles';
    this.helpService.loadHelpDocument(helpTopic);
  }

  onPageChange(event: CustomEvent<SymplPaginationEvent>): void {
    this.currentPage.set(event.detail.page);
    this.pageSize.set(event.detail.pageSize);
    this.loadPageData();
  }

  onCustomSort(event: SortEvent): void {
    this.sortField.set(event.field);
    this.sortOrder.set(event.order);
    const colIndex = Number(event.field);
    event.data.sort((a, b) => {
      const valA = (a.DisplayData?.[colIndex]?.DisplayText || '').toLowerCase();
      const valB = (b.DisplayData?.[colIndex]?.DisplayText || '').toLowerCase();
      return event.order * valA.localeCompare(valB);
    });
  }

  private readonly profileTypeDisplayNames: Record<string, string> = {
    [SmarTrackCompileProfileType.Provider]: 'Provider',
    [SmarTrackCompileProfileType.ProviderGroup]: 'Provider group',
    [SmarTrackCompileProfileType.Specialty]: 'Specialty',
    [SmarTrackCompileProfileType.Service]: 'Service',
    [SmarTrackCompileProfileType.Crosstab]: 'Crosstab',
  };

  private buildSummaryFromDdi(): void {
    if (!this.ddi) return;

    const indicatorName = this.ddi.EncIndicator?.Name || '';
    const facilityName = this.ddi.EncFacility?.Name || this.drilldownContext?.facilityName || '';
    const profileType = this.ddi.ProfileType;
    const profileDetails: DrilldownSummaryItem[] = [];

    if (profileType && profileType !== SmarTrackCompileProfileType.Total) {
      const label = this.profileTypeDisplayNames[profileType] || profileType;

      if (profileType === SmarTrackCompileProfileType.Crosstab) {
        const crosstabName = this.ddi.EncCrossTab?.CrossTabVar?.Name || this.ddi.EncCrossTab?.CrossTabDict?.Name || '';
        profileDetails.push({ label, value: crosstabName });
      } else {
        profileDetails.push({ label, value: this.drilldownContext?.selectedDropdownLabel || '' });
      }

      if (this.drilldownContext?.defaultService) {
        profileDetails.push({ label: 'Default service', value: this.drilldownContext.defaultService });
      }
      if (this.drilldownContext?.defaultSpecialty) {
        profileDetails.push({ label: 'Default specialty', value: this.drilldownContext.defaultSpecialty });
      }
    }

    this.summary.set({
      indicatorName,
      startMonth: this.ddi.StartDate || '',
      endMonth: this.ddi.EndDate || '',
      trend: this.drilldownContext?.selectedDropdownLabel != null ? (this.ddi.ProfileType || '') : '',
      facilities: facilityName ? [facilityName] : [],
      profileDetails,
    });
  }

  private loadDrillDownData(): void {
    if (!this.payload) {
      return;
    }

    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.buildSummaryFromDdi();
    this.drillDownResults.set(this.payload);
    this.nonPatients.set(this.payload?.NonPatients || []);
    this.showEncountersTab.set(!!(this.payload?.Encounters?.length));
    this.showNonPatientTab.set(!!(this.payload?.NonPatients?.length));
    this.updateMyFooter({ description: this.summary().indicatorName });
    this.autoSelectTab();

    if (this.payload?.Encounters?.length) {
      this.loadEncounters(this.payload);
    } else {
      this.spinner.hide();
    }
  }

  private loadPageData(): void {
    if (!this.ddi) {
      return;
    }

   this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    const ddiWithPage: SmarTrackCompileDrillDownInput = {
      ...this.ddi,
      CurPage: this.currentPage(),
      PageSize: this.pageSize(),
    };

    this.subSink.sink = this.drilldownService.getDrillDownResults(ddiWithPage).subscribe({
      next: (result: SmarTrackCompileDrillDownResults) => {
        this.payload = result;
        this.drillDownResults.set(result);
        this.nonPatients.set(result?.NonPatients || []);
        if (result?.Encounters?.length) {
          this.loadEncounters(result);
        } else {
          this.spinner.hide();
        }
      },
      error: () => {
        this.spinner.hide();
      },
    });
  }

  private loadEncounters(payload: SmarTrackCompileDrillDownResults): void {
    this.subSink.sink = this.drilldownService.getEncounters({
      objDD: payload,
    }).subscribe({
      next: (encounterResults: SmarTrackCompileDrillDownEncounterItems) => {
        this.encounterItems.set(encounterResults?.EncounterItems || []);
        this.encounterLabels.set(encounterResults?.Labels || []);
        this.spinner.hide();
      },
      error: () => {
        this.spinner.hide();
      },
    });
  }
}
