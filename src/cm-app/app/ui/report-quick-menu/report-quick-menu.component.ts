import {
  Component,
  Input,
  Output,
  EventEmitter,
  CUSTOM_ELEMENTS_SCHEMA,
  OnChanges,
  SimpleChanges,
  signal,
  computed,
  ChangeDetectionStrategy,
  inject,
  DestroyRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ISymplRadioGroupOption } from '@symplr-ux/alloy-components';
import { IndicatorProfileService, MidasFunctions, SmarTrackCompileInput, SmarTrackCompileProfileType, SmarTrackCompileGetIndProfileResults, SmarTrackCompileGetIndGrpProfResult } from 'projects/cm-midas-api';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { PillParameter } from 'src/cm-core/classes/opencomponent';
import { ProfileViewContext } from 'src/cm-model/indicatorStorageEntity';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { of, switchMap } from 'rxjs';
import { ReportItem } from 'src/cm-model/scheduled-reports';

type DelimiterKey = 'comma' | 'tab' | 'space' | 'other';

/**
 * Delimiter options for text file exports
 */
export const DELIMITER_OPTIONS: ISymplRadioGroupOption[] = [
  { key: 'comma', text: 'Comma' },
  { key: 'tab', text: 'Tab' },
  { key: 'space', text: 'Space' },
  { key: 'other', text: 'Other' },
];

@Component({
  selector: 'cm-report-quick-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-quick-menu.component.html',
  styleUrl: './report-quick-menu.component.scss',
})
export class ReportQuickMenuComponent implements OnChanges {
  @Input() menuItems: Array<{ text: string; icon: string; key: string }> | undefined;
  @Input() showDelimiter = false;
  @Input() report: ReportItem | unknown;

  @Output() menuSelected = new EventEmitter<{ detail: string }>();
  @Output() menuOpened = new EventEmitter<Event>();
  @Output() menuClosed = new EventEmitter<Event>();
  @Output() delimiterCancelled = new EventEmitter<void>();
  @Output() textDownload = new EventEmitter<string>();

  private scheduledReportService = inject(ScheduledReportService);
  private indicatorProfileService = inject(IndicatorProfileService);
  private toastService = inject(ToastNotificationService);
  private destroyRef = inject(DestroyRef);
  private router = inject(Router);
  private openItemsService = inject(OpenitemsService);
  private dashboardService = inject(DashboardService);

  readonly delimiterOptions = DELIMITER_OPTIONS;

  selectedDelimiter = signal<DelimiterKey>('tab');
  customDelimiter = signal('');

  isOtherDelimiter = computed(() => this.selectedDelimiter() === 'other');

  isDelimiterValid = computed(() =>
    this.selectedDelimiter() !== 'other' || this.customDelimiter().trim().length > 0
  );

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.showDelimiter && changes.showDelimiter.currentValue) {
      this.selectedDelimiter.set('tab');
      this.customDelimiter.set('');
    }
  }

  onMenuSelected(event: CustomEvent<string>): void {
    const key = event?.detail;

    // Handle "Open" action for indicator reports directly
    if (key === 'Open' && this.isReportWithType()) {
      const reportData = this.report as { reportType?: string; oid?: string; reportName?: string; userReportName?: string };

      if (reportData.reportType === 'IndGraph') {
        this.openIndicatorGraphReport(reportData);
        return;
      }
      if (reportData.reportType === 'IndProfile') {
        this.openIndicatorProfileReport(reportData);
        return;
      }
    }

    // For all other actions, emit to parent
    this.menuSelected.emit({ detail: key });
  }

  private isReportWithType(): boolean {
    return typeof this.report === 'object' && this.report !== null && 'reportType' in this.report;
  }

  /**
   * Legacy IndicatorGraphForms flow: fetch the compiled GIND input from the scheduled
   * report, then hand off to the existing display-graph pill. Mirrors
   * IndicatorLandingComponent.onViewGraph() but skips form validation since the payload
   * was frozen at schedule time.
   */
  private openIndicatorGraphReport(report: { oid?: string; reportName?: string; userReportName?: string; reportType?: string }): void {
    if (!report.oid || !report.reportType) return;
    const reportName = report.userReportName || report.reportName || 'Graph';
    this.scheduledReportService
      .getSchedIndicatorGraph(report.oid, report.reportName || '', report.reportType)
      .pipe(
        switchMap(async (blob: Blob | SmarTrackCompileGetIndGrpProfResult): Promise<SmarTrackCompileGetIndGrpProfResult> => {
          // API returns Blob but is typed as SmarTrackCompileGetIndGrpProfResult
          // Need to convert Blob to JSON
          if (blob instanceof Blob) {
            const text = await blob.text();
            return JSON.parse(text) as SmarTrackCompileGetIndGrpProfResult;
          }
          return blob as SmarTrackCompileGetIndGrpProfResult;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (result: SmarTrackCompileGetIndGrpProfResult) => {
          if (result?.ErrMessage) {
            this.toastService.genericToast('Open Failed', result.ErrMessage, 'error');
            return;
          }
          const gindInput = result?.IndicatorGraphResult?.[0];
          if (!gindInput) {
            this.toastService.genericToast('No Data', 'There is no data to graph.', 'warning');
            return;
          }

          // Close any open graph pills so the new scheduled graph re-initializes with fresh data.
          // Without this, an existing INDICATOR_GRAPH pill's session-stored payload would clobber
          // the newly-pushed graphPayload$ during display-graph's assignDataFromStorage restore.
          for (const key of ['INDICATOR_GRAPH', 'INDICATOR_GRAPH_CROSSTAB', 'INDICATOR_GRAPH_PROVIDER']) {
            const pill = this.openItemsService.getItemByProp('componentKey', key);
            if (pill && !pill.isHidden) this.openItemsService.removeItem(pill.id);
          }

          const buildPayload: SmarTrackCompile = {
            ...gindInput,
            CurrentTypeOID: 0,
            ProfileType: gindInput.ProfileType || ('Provider' as SmarTrackCompileProfileType),
            allFacilitiesSelected: gindInput.Facilities?.AllFacilities || false,
          } as SmarTrackCompile;

          const indicators = gindInput.Indicators ?? [];
          const pillParams: PillParameter = {
            Name: 'Graph',
            Description: indicators.length === 1 ? indicators[0].Name : reportName,
            Route: `/reporting/display-graph/${MidasFunctions.RSPRE}`,
            componentKey: 'INDICATOR_GRAPH',
          };
          this.openItemsService.registerItem(
            pillParams.Name,
            pillParams.Description,
            pillParams.Route,
            pillParams.componentKey
          );
          this.dashboardService.graphPayload$.next(buildPayload);
          this.router.navigate([pillParams.Route]);
        },
        error: () => {
          this.toastService.genericToast('Open Failed', 'Failed to load scheduled indicator graph.', 'error');
        },
      });
  }

  /**
   * Legacy RINDProfileView flow: fetch the compiled profile input, build the
   * dropdown items from the returned type-specific param (services / specialties /
   * providers / provider groups), and open the profile-details pill. Mirrors
   * IndicatorLandingComponent.viewProfile() but skips form validation.
   */
  private openIndicatorProfileReport(report: { oid?: string; reportName?: string; userReportName?: string; reportType?: string }): void {
    if (!report.oid || !report.reportType) {
      return;
    }

    this.scheduledReportService
      .getSchedIndicatorProfile(report.oid, report.reportName || '', report.reportType)
      .pipe(
        switchMap(async (blob: Blob | SmarTrackCompileGetIndProfileResults): Promise<SmarTrackCompileGetIndProfileResults> => {
          if (blob instanceof Blob) {
            const text = await blob.text();
            return JSON.parse(text) as SmarTrackCompileGetIndProfileResults;
          }
          return blob as SmarTrackCompileGetIndProfileResults;
        }),
        switchMap((result: SmarTrackCompileGetIndProfileResults) => {
          if (result?.ErrMessage) {
            this.toastService.genericToast('Open Failed', result.ErrMessage, 'error');
            return of(null);
          }
          const payload = result?.IndicatorProfileResult?.[0];
          if (!payload) {
            this.toastService.genericToast('No Data', 'There is no profile data to display.', 'warning');
            return of(null);
          }
          const profileOID = payload.Profile?.OID || 0;
          // The scheduled report API may not return CrossTabs data.
          // Re-fetch them from the profile definition to ensure crosstab children display.
          if (!payload.CrossTabs?.CrossTabs?.length && profileOID) {
            return this.indicatorProfileService.smarTrackCompileProfileXTabsGet(profileOID).pipe(
              switchMap((crossTabs) => of({ ...payload, CrossTabs: crossTabs }))
            );
          }
          return of(payload);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (payload) => {
          if (!payload) {
            return;
          }

          const { viewContext, currentTypeOID } = this.buildProfileViewContext(payload);
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { IndicatorDatesRelative, SchedRecurrenceOID, IndicatorReportName, IndicatorReportType, ...compilePayload } = payload;
          const navPayload: SmarTrackCompileInput = { ...compilePayload, CurrentTypeOID: currentTypeOID };
          const profileOID = payload.Profile?.OID || 0;
          const ts = (report.oid || '').replace(/\|\|/g, '_');

          const pillParams: PillParameter = {
            Name: 'Profile',
            Description: payload.Profile?.Name || '',
            Route: `/reporting/display-profile/${MidasFunctions.RSPRE}/${profileOID}/${ts}`,
            componentKey: `INDICATOR_PROFILE|${profileOID}|${ts}`,
          };
          if (!this.openItemsService.getItemByProp('componentKey', pillParams.componentKey)) {
            this.openItemsService.registerItem(
              pillParams.Name,
              pillParams.Description,
              pillParams.Route,
              pillParams.componentKey
            );
          }
          this.router.navigate([pillParams.Route], { state: { navParams: { payload: navPayload, viewContext } } });
        },
        error: () => {
          this.toastService.genericToast('Open Failed', 'Failed to load scheduled indicator profile.', 'error');
        },
      });
  }

  /**
   * Build the ProfileViewContext consumed by ProfileDetailsComponent. Mirrors the
   * viewContext assembly in IndicatorLandingComponent.viewProfile — chooses dropdown
   * items and label based on the profile type, and captures provider default
   * service/specialty when applicable. Returns the CurrentTypeOID separately so the
   * caller can apply it to a fresh payload without mutating the API response.
   */
  private buildProfileViewContext(payload: SmarTrackCompileInput): {
    viewContext: ProfileViewContext;
    currentTypeOID: number;
  } {
    const dropdownLabelMap: Record<string, string> = {
      [SmarTrackCompileProfileType.Service]: 'Service',
      [SmarTrackCompileProfileType.Specialty]: 'Specialty',
      [SmarTrackCompileProfileType.Provider]: 'Provider',
      [SmarTrackCompileProfileType.ProviderGroup]: 'Provider group',
    };

    let dropdownItems: { OID: number; Name: string; Code: string }[] = [];
    let providerDefaults: Record<number, { defaultService: string; defaultSpecialty: string }> | undefined;
    let defaultService = '';
    let defaultSpecialty = '';

    switch (payload.ProfileType) {
      case SmarTrackCompileProfileType.Service:
        dropdownItems = (payload.ServiceParam?.Services ?? []).map((s) => ({
          OID: Number(s.Service?.OID),
          Name: String(s.Service?.Name),
          Code: String(s.ServiceCode || ''),
        }));
        break;
      case SmarTrackCompileProfileType.Specialty:
        dropdownItems = (payload.SpecialityParam?.Specialties ?? []).map((s) => ({
          OID: Number(s.Specialty?.OID),
          Name: String(s.Specialty?.Name),
          Code: String(s.SpecialtyCode || ''),
        }));
        break;
      case SmarTrackCompileProfileType.Provider: {
        const providers = payload.ProviderParam?.Providers ?? [];
        const defaults: Record<number, { defaultService: string; defaultSpecialty: string }> = {};
        providers.forEach((p) => {
          defaults[Number(p.Provider?.OID)] = {
            defaultService: p.ProviderService?.Name || '',
            defaultSpecialty: p.ProviderSpecialty?.Name || '',
          };
        });
        providerDefaults = defaults;
        defaultService = providers[0]?.ProviderService?.Name || '';
        defaultSpecialty = providers[0]?.ProviderSpecialty?.Name || '';
        dropdownItems = providers.map((p) => ({
          OID: Number(p.Provider?.OID),
          Name: String(p.Provider?.Name),
          Code: String(p.ProviderCode || ''),
        }));
        break;
      }
      case SmarTrackCompileProfileType.ProviderGroup:
        dropdownItems = (payload.ProviderGrpParam?.ProviderGroups ?? []).map((g) => ({
          OID: Number(g.ProviderGroup?.OID),
          Name: String(g.ProviderGroup?.Name),
          Code: String(g.ProviderGroupCode || ''),
        }));
        break;
      default:
        dropdownItems = [];
    }

    const currentTypeOID = dropdownItems.length > 0 ? dropdownItems[0].OID : payload.CurrentTypeOID ?? 0;

    return {
      viewContext: {
        profileType: payload.ProfileType || SmarTrackCompileProfileType.Total,
        dropdownItems,
        dropdownLabel: dropdownLabelMap[payload.ProfileType as string] || '',
        providerDefaults,
        defaultService,
        defaultSpecialty,
      },
      currentTypeOID,
    };
  }

  onMenuOpen(event: Event): void {
    this.menuOpened.emit(event);
  }

  onMenuClose(event: Event): void {
    this.menuClosed.emit(event);
  }

  onDelimiterChange(event: CustomEvent<string>): void {
    if (!event?.detail) return;
    this.selectedDelimiter.set(event.detail as DelimiterKey);
    if (this.selectedDelimiter() !== 'other') this.customDelimiter.set('');
  }

  onCustomDelimiterInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.customDelimiter.set(value);
  }

  cancelDelimiter(): void {
    this.customDelimiter.set('');
    this.delimiterCancelled.emit();
  }

  downloadText(): void {
    if (!this.isDelimiterValid()) return;
    const delimiter = this.resolvedDelimiter();
    this.textDownload.emit(delimiter);
  }

  private resolvedDelimiter(): string {
    switch (this.selectedDelimiter()) {
      case 'comma':
        return ',';
      case 'tab':
        return '\t';
      case 'space':
        return ' ';
      case 'other':
        return this.customDelimiter();
      default:
        return '\t';
    }
  }
}
