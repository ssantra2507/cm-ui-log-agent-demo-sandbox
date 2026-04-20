import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  OnInit,
  ViewEncapsulation,
} from '@angular/core';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import {
  IndicatorProfileService,
  MidasFunctions,
  SmarTrackCompileCompileResults,
  SmarTrackCompileIndicator,
  SmarTrackCompileInput,
  SmarTrackCompileLabels,
  SmarTrackCompileProfileType,
} from 'projects/cm-midas-api';
import { TableModule } from 'primeng/table';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { IndicatorEntity } from 'src/cm-model/indicator';
import { ProfileDetailsStorageEntity } from 'src/cm-model/indicatorStorageEntity';
import { HelpService } from 'src/cm-help/service/help.service';
import { ProfileViewContext } from 'src/cm-model/indicatorStorageEntity';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { IndicatordetailsComponent } from 'src/cm-core/modal/dictlookup/indicatordetails/indicatordetails.component';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { PillParameter } from 'src/cm-core/classes/opencomponent';

export interface ProfileTableRow {
  indicatorOID?: number;
  indicatorCode?: string;
  indicator: string;
  facility?: string;
  isSubHeading: boolean;
  isSpacer: boolean;
  hasMenu: boolean;
  isCrossTabChild: boolean;
  isFirstInGroup: boolean;
  groupRowSpan: number;
  values: Record<string, string>;
  color?: string;
  fontStyle?: string;
  fontSize?: string;
}

@Component({
  selector: 'cm-app-profile-details',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, CmCoreModule, NgxSpinnerModule, TableModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './profile-details.component.html',
  styleUrl: './profile-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileDetailsComponent
  extends ModuleComponent<IndicatorEntity, ProfileDetailsStorageEntity>
  implements OnInit
{
  protected title: string = 'Profile';
  functionCode: MidasFunctions;
  profileTitle = '';
  columns: SmarTrackCompileLabels[] = [];
  rows: ProfileTableRow[] = [];
  compileResults: SmarTrackCompileCompileResults;
  private payload: SmarTrackCompileInput;
  viewContext: ProfileViewContext;
  selectedDropdownOID: number;
  selectedDropdownKey: string = '';
  dropdownOptions: { key: string; text: string }[] = [];
  sortField: string = '';
  sortOrder: number = null;
  indicatorMenuItems = [
    { text: 'Indicator inquiry', icon: 'si-info-square', key: 'IndicatorDetails' },
    { text: 'View graph', icon: 'si-bar-chart-3', key: 'ViewGraph' },
  ];
  selectedCell: { rowIndex: number; colLabel: string } | null = null;
  private currentProfileOID: string;

  /** Whether the current profile type shows a Facility column — only if data has facility values */
  get showFacilityColumn(): boolean {
    const type = this.viewContext?.profileType;
    const isTypeWithFacility =
      type === SmarTrackCompileProfileType.Service ||
      type === SmarTrackCompileProfileType.Specialty ||
      type === SmarTrackCompileProfileType.Provider ||
      type === SmarTrackCompileProfileType.ProviderGroup;

    if (!isTypeWithFacility) return false;

    return this.rows.some((r) => !r.isSpacer && !r.isSubHeading && !!r.facility?.trim());
  }

  /** Whether the current profile type has a dropdown filter */
  get showDropdown(): boolean {
    return (
      this.viewContext?.profileType !== SmarTrackCompileProfileType.Total && this.viewContext?.dropdownItems?.length > 0
    );
  }

  /** Whether to show Provider-specific default service/specialty labels */
  get isProviderType(): boolean {
    return this.viewContext?.profileType === SmarTrackCompileProfileType.Provider;
  }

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
    private indicatorService: IndicatorProfileService,
    private dashboardService: DashboardService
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
    const navState = this.router.getCurrentNavigation()?.extras?.state?.navParams;
    if (navState?.payload) {
      this.payload = navState.payload;
    }
    if (navState?.viewContext) {
      this.viewContext = navState.viewContext;
    }
  }

  ngOnInit(): void {
    this.initializeProfile();

    // Close pill handler — subscribed once
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });

    // Re-initialize when route params change (Angular reuses the component for same route pattern)
    this.subSink.sink = this.route.params.subscribe(() => {
      const newOID = this.route.snapshot.paramMap.get('ProfileOID');
      if (this.currentProfileOID && newOID !== this.currentProfileOID) {
        this.saveDataToSessionStorage();
        this.resetProfileState();
        this.initializeProfile();
        this.cd.markForCheck();
      }
    });
  }

  private initializeProfile(): void {
    this.patientService.clearPatient();
    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    this.currentProfileOID = this.route?.snapshot?.paramMap?.get('ProfileOID');
    this.initializePageTracking();
    this.restoreFromStorageIfExists();

    // Build dropdown options and set initial selection
    this.buildDropdownOptions();
    if (this.viewContext?.dropdownItems?.length > 0 && !this.selectedDropdownOID) {
      this.selectedDropdownOID = this.viewContext.dropdownItems[0].OID;
      this.selectedDropdownKey = String(this.selectedDropdownOID);
    }

    if (!this.compileResults) {
      this.loadData();
    } else {
      this.spinner.hide();
    }

    // Update footer after restore so description is available
    this.updateMyFooter({ description: this.payload?.Profile?.Name || '' });
  }

  private resetProfileState(): void {
    this.compileResults = null;
    this.profileTitle = '';
    this.rows = [];
    this.columns = [];
    this.viewContext = null;
    this.payload = null;
    this.selectedDropdownOID = null;
    this.selectedDropdownKey = '';
    this.dropdownOptions = [];
    this.selectedCell = null;
    this.sortField = '';
    this.sortOrder = null;
  }

  protected initializePageTracking(): void {
    const route = this.router.url;
    const profileOID = this.route?.snapshot?.paramMap?.get('ProfileOID') || this.payload?.Profile?.OID || 0;
    const pillParams = {
      Name: 'Profile',
      Description: this.payload?.Profile?.Name || '',
      Route: route,
      componentKey: `INDICATOR_PROFILE|${profileOID}`,
    };
    const fromStorage = this.getOrInitializePill(pillParams);
    if (fromStorage) {
      this.openItemsService.setItemRoute(this.footerItemIndex, route);
    }
  }

  private loadData(): void {
    if (!this.payload) {
      this.spinner.hide();
      return;
    }

    this.subSink.sink = this.indicatorService.smarTrackCompileRINDDataGet(this.payload).subscribe({
      next: (results) => {
        this.compileResults = results;
        this.buildTableData(results);
        this.saveDataToSessionStorage();
        this.spinner.hide();
        this.cd.markForCheck();
      },
      error: () => {
        this.toastService.genericToast('Error', 'Failed to load profile data.', 'error');
        this.spinner.hide();
        this.cd.markForCheck();
      },
    });
  }

  onDropdownSelect(selectedKey: string): void {
    const oid = Number(selectedKey);
    if (!oid || !this.payload) return;

    this.selectedDropdownOID = oid;
    this.selectedDropdownKey = selectedKey;
    this.payload = { ...this.payload, CurrentTypeOID: oid };

    // Update provider defaults when switching providers
    const defaults = this.viewContext?.providerDefaults?.[oid];
    if (defaults) {
      this.viewContext = {
        ...this.viewContext,
        defaultService: defaults.defaultService,
        defaultSpecialty: defaults.defaultSpecialty,
      };
    }

    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });
    this.loadData();
  }

  private buildDropdownOptions(): void {
    this.dropdownOptions = (this.viewContext?.dropdownItems || []).map((item) => ({
      key: String(item.OID),
      text: item.Name,
    }));
  }

  private buildTableData(results: SmarTrackCompileCompileResults): void {
    this.profileTitle = results?.ProfileTitle || '';
    this.columns = (results?.Labels || []).map((col) =>
      col.Label === 'Total' ? { ...col, Label: 'Period Total' } : col
    );
    this.rows = [];

    const indicators = results?.IndicatorResults?.Indicators || [];
    const seenIndicatorOIDs = new Set<number>();

    indicators.forEach((ind: SmarTrackCompileIndicator) => {
      const indicatorName = ind.LabelText || ind.Indicator?.Name || '';

      // Empty line from API → render as a blank spacer row
      if (!indicatorName.trim() && !ind.SubHeading) {
        this.rows.push({
          indicator: '',
          isSubHeading: false,
          isSpacer: true,
          hasMenu: false,
          isCrossTabChild: false,
          isFirstInGroup: false,
          groupRowSpan: 0,
          values: {},
        });
        return;
      }

      // ── Sub-heading row (e.g. "Risk summary") ─────────────────────────────
      if (ind.SubHeading) {
        this.rows.push({
          indicator: ind.SubHeading,
          isSubHeading: true,
          isSpacer: false,
          hasMenu: false,
          isCrossTabChild: false,
          isFirstInGroup: false,
          groupRowSpan: 0,
          values: {},
        });
      }

      // ── Data row ──────────────────────────────────────────────────────────
      const values: Record<string, string> = {};
      (ind.Values || []).forEach((v, i) => {
        const label = this.columns[i]?.Label;
        if (label) {
          values[label] = v?.Value || '';
        }
      });

      const isCrossTab = !!ind.CrossTabValues?.CrossTabs?.length;
      const indicatorOID = ind.Indicator?.OID;
      const isFirstInGroup = !!indicatorOID && !seenIndicatorOIDs.has(indicatorOID);
      if (indicatorOID) {
        seenIndicatorOIDs.add(indicatorOID);
      }

      this.rows.push({
        indicatorOID: indicatorOID || undefined,
        indicatorCode: ind.Indicator?.Code || undefined,
        indicator: isCrossTab ? indicatorName.trim() : indicatorName,
        facility: ind.Facility?.Name || '',
        isSubHeading: false,
        isSpacer: false,
        hasMenu: !isCrossTab && !!indicatorOID,
        isCrossTabChild: isCrossTab,
        isFirstInGroup,
        groupRowSpan: 0,
        values,
        color: ind.Color || undefined,
        fontStyle: ind.FontStyle || undefined,
        fontSize: ind.FontSize || undefined,
      });
    });

    // Calculate groupRowSpan for indicator grouping when facility column is shown
    this.calculateGroupRowSpans();
  }

  private calculateGroupRowSpans(): void {
    for (let i = 0; i < this.rows.length; i++) {
      const row = this.rows[i];
      if (!row.isFirstInGroup) continue;

      let span = 1;
      for (let j = i + 1; j < this.rows.length; j++) {
        const next = this.rows[j];
        if (next.isSubHeading || next.isFirstInGroup) break;
        if (next.isCrossTabChild || (!next.isFirstInGroup && next.indicator === row.indicator)) {
          span++;
        } else {
          break;
        }
      }
      row.groupRowSpan = span;
    }
  }

  onSort(event: { field: string; order: number }): void {
    this.sortField = event.field;
    this.sortOrder = event.order;

    this.rows.sort((a, b) => {
      // Keep spacers/subheadings in place — don't sort them
      if (a.isSubHeading || a.isSpacer || b.isSubHeading || b.isSpacer) return 0;

      const valA =
        event.field === 'indicator'
          ? a.indicator
          : (event.field === 'facility' ? a.facility : a.values[event.field]) || '';
      const valB =
        event.field === 'indicator'
          ? b.indicator
          : (event.field === 'facility' ? b.facility : b.values[event.field]) || '';

      const numA = Number(valA);
      const numB = Number(valB);
      const isNumeric = !isNaN(numA) && !isNaN(numB) && valA !== '' && valB !== '';

      const result = isNumeric ? numA - numB : valA.localeCompare(valB);
      return result * event.order;
    });
  }

  onCellClick(rowIndex: number, colLabel: string): void {
    if (this.selectedCell?.rowIndex === rowIndex && this.selectedCell?.colLabel === colLabel) {
      this.selectedCell = null;
    } else {
      this.selectedCell = { rowIndex, colLabel };
    }
  }

  onIndicatorMenu(event: { detail: string }, row: ProfileTableRow): void {
    const key = event?.detail;
    if (key === 'ViewGraph') {
      this.viewGraphForIndicator(row);
    } else if (key === 'IndicatorDetails') {
      this.openIndicatorDetails(row);
    }
  }

  private openIndicatorDetails(row: ProfileTableRow): void {
    if (!row.indicatorOID) return;

    const modalOptions = Utilities.getModalOptions<IndicatordetailsComponent>(
      {
        indicatorName: row.indicator,
        code: row.indicatorCode || '',
        oid: row.indicatorOID,
      },
      'dictionary-lookup-modal',
      false
    );
    this.modalService.show(IndicatordetailsComponent, modalOptions);
  }

  private viewGraphForIndicator(row: ProfileTableRow): void {
    if (!row.indicatorOID || !this.payload) return;

    const graphPayload: SmarTrackCompile = {
      Indicators: [{ OID: row.indicatorOID, Name: row.indicator, Code: row.indicatorCode || '' }],
      Facilities: this.payload.Facilities,
      Trend: this.payload.Trend,
      ByFiscalYear: this.payload.ByFiscalYear,
      CurrentTypeOID: 0,
      StartDate: this.payload.StartDate,
      EndDate: this.payload.EndDate,
      NoofComparisonPeriods: this.payload.NoofComparisonPeriods,
      ProfileType: this.payload.ProfileType,
      allFacilitiesSelected: this.payload.Facilities?.AllFacilities,
    };

    const pillParams: PillParameter = {
      Name: 'Graph',
      Description: row.indicator,
      Route: `/reporting/display-graph/${this.functionCode}`,
      componentKey: 'INDICATOR_GRAPH',
    };

    this.getOrInitializePill(pillParams);
    this.dashboardService.graphPayload$.next(graphPayload);
    this.router.navigate([pillParams.Route]);
  }

  exportToExcel(): void {
    if (!this.rows.length || !this.columns.length) return;

    const exportData = this.rows
      .filter((r) => !r.isSubHeading && !r.isSpacer)
      .map((row) => {
        const obj: Record<string, string> = { Indicator: row.indicator };
        if (this.showFacilityColumn) {
          obj.Facility = row.facility || '';
        }
        this.columns.forEach((col) => {
          obj[col.Label] = row.values[col.Label] || '';
        });
        return obj;
      });

    Utilities.exportCSVFile(exportData, this.profileTitle || 'Profile');
  }

  copyAsText(): void {
    if (!this.rows.length || !this.columns.length) return;

    const headerParts = ['Indicator'];
    if (this.showFacilityColumn) {
      headerParts.push('Facility');
    }
    headerParts.push(...this.columns.map((c) => c.Label));
    const header = headerParts.join('\t');

    const dataRows = this.rows
      .filter((r) => !r.isSubHeading && !r.isSpacer)
      .map((row) => {
        const parts = [row.indicator];
        if (this.showFacilityColumn) {
          parts.push(row.facility || '');
        }
        parts.push(...this.columns.map((col) => row.values[col.Label] || ''));
        return parts.join('\t');
      });

    const text = [header, ...dataRows].join('\n');
    navigator.clipboard.writeText(text);
  }

  closeForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): ProfileDetailsStorageEntity {
    return {
      profileTitle: this.profileTitle,
      compileResults: this.compileResults,
      payload: this.payload,
      viewContext: this.viewContext,
      selectedDropdownOID: this.selectedDropdownOID,
    };
  }

  private restoreFromStorageIfExists(): void {
    const stored = this.getStoredData();
    if (stored) {
      this.assignDataFromStorage(stored);
    }
  }

  protected assignDataFromStorage(storedData: ProfileDetailsStorageEntity): void {
    if (!storedData) return;
    if (storedData.viewContext) {
      this.viewContext = storedData.viewContext;
    }
    if (storedData.selectedDropdownOID) {
      this.selectedDropdownOID = storedData.selectedDropdownOID;
      this.selectedDropdownKey = String(storedData.selectedDropdownOID);
    }
    this.buildDropdownOptions();
    if (storedData.compileResults) {
      this.compileResults = storedData.compileResults;
      this.buildTableData(this.compileResults);
    }
    if (storedData.payload) {
      this.payload = storedData.payload;
    }
    this.cd.markForCheck();
  }

  public saveForm(): void {}
  protected cleanUpForm(): void {}
  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: {} };
  }
}
