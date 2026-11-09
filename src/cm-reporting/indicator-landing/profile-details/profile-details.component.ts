import {
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
  ViewEncapsulation,
  ChangeDetectionStrategy
} from '@angular/core';
import { formatDate, NgStyle } from '@angular/common';
import { UntypedFormBuilder } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BsModalService } from 'ngx-bootstrap/modal';
import { NgxSpinnerModule, NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { EMPTY, forkJoin, map, Observable, of, switchMap, take } from 'rxjs';
import {
  ConfidentialityStatement,
  DashboardService as DashboardServiceAPI,
  DVNavNode,
  IndicatorProfiles,
  IndicatorProfileService,
  MidasFunctions,
  SmarTrackCompileCompileResults,
  SmarTrackCompileDrillDownInput,
  SmarTrackCompileDrillDownResults,
  SmarTrackCompileIndicator,
  SmarTrackCompileIndicators,
  SmarTrackCompileInput,
  SmarTrackCompileLabels,
  SmarTrackCompileProfileType,
} from 'projects/cm-midas-api';
import { Table, TableModule } from 'primeng/table';
import { ModuleComponent } from 'src/cm-core/classes/modulecomponent';
import { Utilities } from 'src/cm-core/classes/utilities';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { IndicatorEntity, ProfileTableRow } from 'src/cm-model/indicator';
import { ProfileDetailsStorageEntity, ProfileViewContext } from 'src/cm-model/indicatorStorageEntity';
import { HelpService } from 'src/cm-help/service/help.service';
import {
  AccessLogService,
  AuthenticationService,
  CoreService,
  HomeService,
  LockingService,
  OpenitemsService,
  PatientService,
} from 'src/cm-services/public-api';
import {
  MessageAction,
  MessageButtonType,
  MessageComponent,
  MessageIcon,
} from 'src/cm-core/modal/message/message.component';
import { CMValidators } from 'src/cm-core/classes/validators';
import { FieldRulesService } from 'src/cm-services/core/field-rules.service';
import { LoaderService } from 'src/cm-services/core/loader.service';
import { RulesService } from 'src/cm-services/core/rules.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { IndicatordetailsComponent } from 'src/cm-core/modal/dictlookup/indicatordetails/indicatordetails.component';
import { DashboardService } from 'src/cm-services/app/dashboard.service';
import { SmarTrackCompile } from 'src/cm-model/smarTrackCompile';
import { DrilldownContext } from 'src/cm-model/indicator-drilldown';
import { PillParameter } from 'src/cm-core/classes/opencomponent';
import type { Worksheet } from 'exceljs';
import {
  DEFAULT_FONT_NAME,
  decodeLegacyColor,
  parseFontSize,
  parseFontStyle,
} from '../../indicator-profile-definition/editor/indicator-profile-format';

@Component({
  selector: 'cm-app-profile-details',
  standalone: true,
  imports: [CmCoreModule, NgxSpinnerModule, TableModule, NgStyle],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  encapsulation: ViewEncapsulation.None,
  templateUrl: './profile-details.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './profile-details.component.scss',
})
export class ProfileDetailsComponent
  extends ModuleComponent<IndicatorEntity, ProfileDetailsStorageEntity>
  implements OnInit, OnDestroy
{
  protected title: string = 'Profile';
  functionCode: MidasFunctions;

  // Signal-based UI state
  profileTitle = signal('');
  columns = signal<SmarTrackCompileLabels[]>([]);
  rows = signal<ProfileTableRow[]>([]);
  viewContext = signal<ProfileViewContext | null>(null);
  selectedDropdownOID = signal<number | null>(null);
  selectedDropdownKey = signal('');
  dropdownOptions = signal<{ key: string; text: string }[]>([]);
  sortField = signal('');
  sortOrder = signal<number | null>(null);
  selectedCell = signal<{ rowIndex: number; colLabel: string } | null>(null);
  dataLoaded = signal(false);
  showBenchMark = signal(false);
  showNotes = signal(false);

  // Computed values
  profileName = computed(() => this.profileTitle() || this.payload?.Profile?.Name || '');

  confidentialityStatement = computed((): string => String(this.viewContext()?.confidentialityStatement || ''));
  profileComment = signal('');

  showFacilityColumn = computed(() => {
    // Read rows signal so computed re-evaluates when data changes
    this.rows();
    const facilities = this.payload?.Facilities;
    // Legacy logic: show facility column only when multiple specific facilities are selected
    // bAllFacilities = true (hide) when: AllFacilities with no list, or exactly 1 facility
    const allFacilities =
      (facilities?.AllFacilities && !facilities?.Facilities?.length) ||
      (facilities?.Facilities?.length === 1 && !facilities?.AllFacilities);

    return !allFacilities;
  });

  showConfidentialityStatement = computed(() => {
    return !!this.viewContext()?.IndicatorProfiles?.ShowConfidentialityStatement && !!this.confidentialityStatement();
  });

  showDropdown = computed(() => {
    return (
      this.viewContext()?.profileType !== SmarTrackCompileProfileType.Total &&
      this.viewContext()?.dropdownItems?.length > 0
    );
  });

  isProviderType = computed(() => {
    return this.viewContext()?.profileType === SmarTrackCompileProfileType.Provider;
  });

  totalColSpan = computed(() => {
    return this.columns().length + 1 + (this.showFacilityColumn() ? 1 : 0) + (this.showBenchMark() ? 1 : 0);
  });

  // Non-template state (regular properties)
  compileResults: SmarTrackCompileCompileResults;
  private payload: SmarTrackCompileInput;
  private currentProfileOID: string;
  private currentTs: string;
  private indicatorService = inject(IndicatorProfileService);
  private dashboardService = inject(DashboardService);
  private dashboardServiceApi = inject(DashboardServiceAPI);
  private homeService = inject(HomeService);

  private menuOpen = false;
  private readonly spinnerOpts = { color: 'var(--alloy-alias-color-graphic-brand)' };
  private readonly excludedDrillDownColumns = new Set(['PERIOD TOTAL', 'BENCH MARK', 'SERVICE', 'SPECIALTY']);

  private profileTable = viewChild<Table>('profileTable');

  indicatorMenuItems: Array<{ text: string; icon: string; key: string }> = [];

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
    toastService: ToastNotificationService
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
      this.viewContext.set(navState.viewContext);
    }
  }

  ngOnInit(): void {
    window.addEventListener('scroll', this.onTableScroll, true);
    this.initializeProfile();

    // Close pill handler — subscribed once
    this.subSink.sink = this.openItemsService.pillCloseEvent.subscribe((event) => {
      if (event?.id === this.footerItemIndex) {
        this.closeForm();
      }
    });

    // Re-initialize when route params change (Angular reuses the component for same route pattern)
    // Compare both ProfileOID and ts so switching between pills for the same profile also re-inits
    this.subSink.sink = this.route.params.subscribe(() => {
      const newOID = this.route.snapshot.paramMap.get('ProfileOID');
      const newTs = this.route.snapshot.paramMap.get('ts');
      if (this.currentTs && (newOID !== this.currentProfileOID || newTs !== this.currentTs)) {
        // Save current pill state before switching
        if (this.compileResults) {
          this.saveDataToSessionStorage();
        }
        this.resetProfileState();

        // Update tracking params first to prevent re-entrance
        this.currentProfileOID = newOID;
        this.currentTs = newTs;

        // Re-capture nav state — constructor only runs once but pills switch via route params
        const navState = history.state?.navParams;
        if (navState?.payload) {
          this.payload = navState.payload;
        }
        if (navState?.viewContext) {
          this.viewContext.set(navState.viewContext);
        }

        this.initializeProfile();
      }
    });
  }

  ngOnDestroy(): void {
    window.removeEventListener('scroll', this.onTableScroll, true);
    if (this.activePortal) {
      this.activePortal.menu.remove();
      this.activePortal = null;
    }
    super.ngOnDestroy();
  }

  private onTableScroll = (event: Event): void => {
    if ((event.target as HTMLElement)?.classList?.contains('p-datatable-wrapper')) {
      this.closePortaledMenus();
    }
  };

  private closePortaledMenus(): void {
    if (!this.menuOpen) return;
    document.body.click();
  }

  private initializeProfile(): void {
    this.patientService.clearPatient();
    this.spinner.show(undefined, this.spinnerOpts);
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    this.currentProfileOID = this.route?.snapshot?.paramMap?.get('ProfileOID');
    this.currentTs = this.route?.snapshot?.paramMap?.get('ts');
    this.initializePageTracking();
    this.restoreFromStorageIfExists();

    // Build dropdown options and set initial selection
    this.buildDropdownOptions();
    if (this.viewContext()?.dropdownItems?.length > 0 && !this.selectedDropdownOID()) {
      this.selectedDropdownOID.set(this.viewContext().dropdownItems[0].OID);
      this.selectedDropdownKey.set(String(this.selectedDropdownOID()));
    }

    if (!this.compileResults) {
      this.loadData();
    } else {
      this.spinner.hide();
    }

    this.indicatorMenuItems = [
      { text: 'Indicator details', icon: 'si-info-square', key: 'IndicatorDetails' },
      ...(this.payload?.ProfileType === 'Total'
        ? [{ text: 'View graph', icon: 'si-bar-chart-3', key: 'ViewGraph' }]
        : []),
    ];
    // Update footer after restore so description is available
    this.updateMyFooter({ description: this.payload?.Profile?.Name || '' });
  }

  private resetProfileState(): void {
    this.compileResults = null;
    this.profileTitle.set('');
    this.rows.set([]);
    this.columns.set([]);
    this.viewContext.set(null);
    this.payload = null;
    this.selectedDropdownOID.set(null);
    this.selectedDropdownKey.set('');
    this.dropdownOptions.set([]);
    this.selectedCell.set(null);
    this.sortField.set('');
    this.sortOrder.set(null);
    this.lastAppliedSort = null;
    this.dataLoaded.set(false);
    this.showBenchMark.set(false);
    this.showNotes.set(false);
    this.profileComment.set('');
  }

  protected initializePageTracking(): void {
    const route = this.router.url;
    const profileOID = this.route?.snapshot?.paramMap?.get('ProfileOID') || this.payload?.Profile?.OID || 0;
    const ts = this.route?.snapshot?.paramMap?.get('ts') || Date.now();
    const pillParams = {
      Name: 'Profile',
      Description: this.payload?.Profile?.Name || '',
      Route: route,
      componentKey: `INDICATOR_PROFILE|${profileOID}|${ts}`,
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

        // Check if there are multiple batches to load
        const totalBatches = results?.Batches || 1;

        if (totalBatches > 1) {
          // Load remaining batches
          this.loadRemainingBatches(results, totalBatches);
        } else {
          // Single batch - build table directly
          this.buildTableData(results);
          this.saveDataToSessionStorage();
          this.dataLoaded.set(true);
          this.spinner.hide();
          this.checkIndicatorSecurityRestrictions();
        }
      },
      error: () => {
        this.toastService.genericToast('Error', 'Failed to load profile data.', 'error');
        this.dataLoaded.set(true);
        this.spinner.hide();
      },
    });

    // Skip when there's no confirmed IndicatorProfiles record (DVN hand-off hint-only case) -
    // IndicatorProfileDefnGet would look up a definition that doesn't exist for OID 0.
    if (this.payload.Profile?.OID) {
      this.subSink.sink = this.indicatorService.indicatorProfileDefnGet(this.payload.Profile.OID, false).subscribe({
        next: (IndProfiles: IndicatorProfiles) => {
          if (!IndProfiles) return;
          const existingComment = this.profileComment();
          const comment = existingComment || IndProfiles.Comments || '';
          this.profileComment.set(comment);
          if (comment) {
            this.showNotes.set(true);
          }
          this.viewContext.update((ctx) => ({
            ...ctx,
            IndicatorProfiles: IndProfiles,
            profileComment: comment,
          }));
          if (IndProfiles.ShowConfidentialityStatement) {
            this.getConfidentialityStatement();
          }
        },
      });
    }
  }

  /**
   * Loads remaining data batches when API returns Batches > 1
   * Loads all batches in parallel for better performance
   */
  private loadRemainingBatches(initialResults: SmarTrackCompileCompileResults, totalBatches: number): void {
    const hasTargetValue = !!initialResults?.IndicatorResults?.TargetValue;
    const batchRequests = [];

    // Create parallel requests for all remaining batches (2 through totalBatches)
    for (let batch = 2; batch <= totalBatches; batch++) {
      batchRequests.push(this.indicatorService.smarTrackCompileRINDDataMore(batch, hasTargetValue));
    }

    // Load all batches in parallel using forkJoin
    this.subSink.sink = forkJoin(batchRequests).subscribe({
      next: (batchResults: SmarTrackCompileIndicators[]) => {
        // Initialize indicators array if not present
        if (!initialResults.IndicatorResults) {
          initialResults.IndicatorResults = { Indicators: [] };
        }
        if (!initialResults.IndicatorResults.Indicators) {
          initialResults.IndicatorResults.Indicators = [];
        }

        // Merge all batch results
        batchResults.forEach((batchData) => {
          if (batchData?.Indicators?.length) {
            initialResults.IndicatorResults.Indicators.push(...batchData.Indicators);
          }
        });

        // Build table with complete data
        this.compileResults = initialResults;
        this.buildTableData(initialResults);
        this.saveDataToSessionStorage();
        this.dataLoaded.set(true);
        this.spinner.hide();
        this.checkIndicatorSecurityRestrictions();
      },
      error: (error) => {
        console.error('Error loading additional batches:', error);
        this.toastService.genericToast(
          'Partial Data Loaded',
          'Some profile data could not be loaded. Displaying available data.',
          'warning'
        );
        // Show what we have from the first batch
        this.compileResults = initialResults;
        this.buildTableData(initialResults);
        this.saveDataToSessionStorage();
        this.dataLoaded.set(true);
        this.spinner.hide();
        this.checkIndicatorSecurityRestrictions();
      },
    });
  }

  /**
   * Legacy RINDView.vb:4236-4273 (FormDataLoad) — after the profile grid finishes loading, check whether
   * the signed-in user's security hid any indicators from this profile and, if so, offer to show which ones.
   */
  private checkIndicatorSecurityRestrictions(): void {
    const userCode = this.authenticationService.getUser()?.Code;
    const profileOID = this.payload?.Profile?.OID;
    if (!userCode || !profileOID) return;

    this.subSink.sink = this.indicatorService.userIndRestrictions(JSON.stringify(userCode)).subscribe({
      next: (restriction) => {
        if (restriction !== 'Y') return;

        this.subSink.sink = this.indicatorService
          .indProfSeclistGet({ UserOID: userCode, ProfileOID: Number(profileOID) })
          .subscribe({
            next: (indicatorList) => {
              const restrictedIndicators = (indicatorList || '').replace(/^,/, '');
              if (!restrictedIndicators) return;
              this.showRestrictedIndicatorsWarning(restrictedIndicators, userCode);
            },
          });
      },
    });
  }

  private showRestrictedIndicatorsWarning(restrictedIndicators: string, userCode: string): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message:
          'Your security is preventing one or more Indicators from displaying.\n\n' +
          'View list of restricted Indicators now?',
        iconDisplay: false,
        responseButtons: [
          { text: 'Yes', value: 'yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
          { text: 'No', value: 'no', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    const modalRef = this.modalService.show(MessageComponent, modalOptions);

    this.subSink.sink = this.modalService.onHidden.pipe(take(1)).subscribe(() => {
      if (modalRef.content.formsaved && modalRef.content.value === 'yes') {
        this.showRestrictedIndicatorsList(restrictedIndicators, userCode);
      }
    });
  }

  private showRestrictedIndicatorsList(restrictedIndicators: string, userCode: string): void {
    const indicatorNames = restrictedIndicators.split(',');
    const introLines = [
      `Profile: ${this.payload?.Profile?.Name || ''}`,
      `User: ${userCode}`,
      '',
      'The following Indicators have been hidden from the selected Profile due to user and role securities:',
      '',
    ];
    const plainText = [...introLines, ...indicatorNames].join('\n');
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message: [...introLines, ...indicatorNames].join('<br>'),
        iconDisplay: false,
        responseButtons: [
          {
            text: 'Copy as text',
            value: 'copy',
            buttonType: MessageButtonType.tertiary,
            action: MessageAction.action,
            icon: 'si-text',
          },
          { text: 'Close', value: 'close', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    const modalRef = this.modalService.show(MessageComponent, modalOptions);

    this.subSink.sink = modalRef.content.actionClicked.subscribe((value) => {
      if (value === 'copy') {
        this.copyRestrictedIndicatorsAsText(plainText);
      }
    });
  }

  private copyRestrictedIndicatorsAsText(text: string): void {
    navigator.clipboard.writeText(text).then(
      () => {
        this.toastService.genericToast('Data copied as text', 'You can now paste it anywhere you need.', 'success');
      },
      (err) => {
        console.error('Failed to copy data:', err);
        this.toastService.genericToast('Failed to copy data as text', 'Please try again.', 'error');
      }
    );
  }

  onCommentChange(event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.profileComment.set(value);
  }

  onCommentBlur(): void {
    this.viewContext.update((ctx) => ({ ...ctx, profileComment: this.profileComment() }));
  }

  private getConfidentialityStatement(): void {
    this.subSink.sink = this.indicatorService.confidentialityStatementGet().subscribe({
      next: (result: ConfidentialityStatement) => {
        const statement = result?.Facilities?.[0]?.ConfidentialityStatement || '';
        this.viewContext.update((ctx) => ({ ...ctx, confidentialityStatement: statement }));
      },
    });
  }

  onDropdownSelect(selectedKey: string): void {
    const oid = Number(selectedKey);
    if (!oid || !this.payload || oid === this.selectedDropdownOID()) return;

    this.selectedDropdownOID.set(oid);
    this.selectedDropdownKey.set(selectedKey);
    this.payload = { ...this.payload, CurrentTypeOID: oid };

    // Update provider defaults when switching providers
    const defaults = this.viewContext()?.providerDefaults?.[oid];
    if (defaults) {
      this.viewContext.update((ctx) => ({
        ...ctx,
        defaultService: defaults.defaultService,
        defaultSpecialty: defaults.defaultSpecialty,
      }));
    }

    this.sortField.set('');
    this.sortOrder.set(null);
    this.lastAppliedSort = null;
    this.compileResults = null;
    const table = this.profileTable();
    if (table) {
      table.sortField = null;
      table.sortOrder = 1;
      table.multiSortMeta = null;
    }

    this.spinner.show(undefined, this.spinnerOpts);
    this.loadData();
  }

  private buildDropdownOptions(): void {
    this.dropdownOptions.set(
      (this.viewContext()?.dropdownItems || [])
        .sort((a, b) => (a.Name || '').localeCompare(b.Name || ''))
        .map((item) => ({
          key: String(item.OID),
          text: item.Name,
        }))
    );
  }

  private buildTableData(results: SmarTrackCompileCompileResults): void {
    this.profileTitle.set(results?.ProfileTitle || '');

    // BenchMark column visibility driven by TargetValue flag
    const hasBenchMark = !!results?.IndicatorResults?.TargetValue;
    this.showBenchMark.set(hasBenchMark);

    const newColumns = (results?.Labels || [])
      .filter((col) => {
        if (col.Label === 'Total' && (this.payload?.NoofComparisonPeriods > 0 || this.payload?.Trend === 'Period')) {
          return false; // remove Period Total column when no of comparison periods is value enabled
        }
        return true; // keep everything else
      })
      .map((col) => (col.Label === 'Total' ? { ...col, Label: 'Period Total' } : col));

    this.columns.set(newColumns);

    const newRows: ProfileTableRow[] = [];
    const indicators = results?.IndicatorResults?.Indicators || [];
    const seenIndicatorOIDs = new Set<number>();

    indicators.forEach((ind: SmarTrackCompileIndicator) => {
      const indicatorName = ind.Indicator?.Name || '';

      // Empty line from API → render as a blank spacer row
      if (!indicatorName.trim() && !ind.SubHeading) {
        newRows.push(this.makeSpacerRow());
        return;
      }

      // ── Sub-heading row (e.g. "Risk summary") ─────────────────────────────
      if (ind.SubHeading) {
        newRows.push({
          indicator: ind.SubHeading,
          isSubHeading: true,
          isSpacer: false,
          hasMenu: false,
          isCrossTabChild: false,
          isFirstInGroup: false,
          isSpannedByParent: false,
          isLabelTextRow: false,
          groupRowSpan: 0,
          isFirstFacilityInBlock: false,
          isFirstCrossTabChild: false,
          facilityRowSpan: 0,
          values: {},
        });
      }

      // ── Data row ──────────────────────────────────────────────────────────
      const values: Record<string, string> = {};
      (ind.Values || []).forEach((v, i) => {
        const label = newColumns[i]?.Label;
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
      const isLabelTextRow = !!ind.LabelText;

      newRows.push({
        indicatorOID: indicatorOID || undefined,
        indicatorCode: ind.Indicator?.Code || undefined,
        indicator: isCrossTab ? indicatorName.trim() : indicatorName,
        facility: ind.Facility?.OID === 0 && !ind.LabelText ? 'All Facilities' : ind.Facility?.Name || '',
        facilityOID: ind.Facility?.OID || undefined,
        crossTabValues: isCrossTab ? ind.CrossTabValues?.CrossTabs?.[0] : undefined,
        isSubHeading: false,
        isSpacer: false,
        hasMenu: !isCrossTab && !!indicatorOID,
        isCrossTabChild: isCrossTab,
        isFirstInGroup,
        isSpannedByParent: false,
        isLabelTextRow,
        groupRowSpan: 0,
        isFirstFacilityInBlock: false,
        isFirstCrossTabChild: false,
        facilityRowSpan: 0,
        benchMark: hasBenchMark ? ind.BenchMark || '' : undefined,
        values,
        color: ind.Color || undefined,
        fontName: ind.FontName || undefined,
        fontStyle: ind.FontStyle || undefined,
        fontSize: ind.FontSize || undefined,
      });
    });

    // Detail Profile: separate each rate's numerator/denominator group with a blank row.
    const groupedRows = this.insertNDGroupSeparators(newRows);

    // Calculate groupRowSpan for indicator grouping when facility column is shown
    this.calculateGroupRowSpans(groupedRows);
    this.calculateFacilityRowSpans(groupedRows);
    this.rows.set(groupedRows);
  }

  /** A blank spacer row rendered as an empty line in the table. */
  private makeSpacerRow(): ProfileTableRow {
    return {
      indicator: '',
      isSubHeading: false,
      isSpacer: true,
      hasMenu: false,
      isCrossTabChild: false,
      isFirstInGroup: false,
      isSpannedByParent: false,
      isLabelTextRow: false,
      groupRowSpan: 0,
      isFirstFacilityInBlock: false,
      isFirstCrossTabChild: false,
      facilityRowSpan: 0,
      values: {},
    };
  }

  /** True when an indicator name is a numerator/denominator detail row (e.g. "... (numerator)"). */
  private isNumeratorDenominator(name: string): boolean {
    const n = (name || '').trim().toLowerCase();
    return n.endsWith('(numerator)') || n.endsWith('(denominator)');
  }

  /**
   * Detail Profile grouping: the compiled indicator list is a flat sequence of
   * [rate, rate (numerator), rate (denominator), nextRate, ...]. Insert one blank spacer row before
   * each rate leader (except the first) so every rate's numerator/denominator block is visually
   * separated, matching the legacy Detail Profile grid. Only runs when numerator/denominator rows are
   * present, so plain Indicator Profiles (flat rate lists) and crosstab views are left untouched. A
   * spacer already emitted by the server (or a sub-heading boundary) is not duplicated.
   */
  private insertNDGroupSeparators(rows: ProfileTableRow[]): ProfileTableRow[] {
    const hasND = rows.some((r) => !r.isSpacer && !r.isSubHeading && this.isNumeratorDenominator(r.indicator));
    if (!hasND) {
      return rows;
    }

    const result: ProfileTableRow[] = [];
    let seenLeader = false;

    for (const row of rows) {
      if (row.isSpacer) {
        result.push(row);
        continue;
      }
      if (row.isSubHeading) {
        result.push(row);
        seenLeader = false; // a sub-heading is itself a section boundary
        continue;
      }

      const isND = !row.isCrossTabChild && this.isNumeratorDenominator(row.indicator);
      // A rate leader is the real indicator row that heads a group (not its N/D detail rows, not a
      // crosstab child, not an informational label-text row).
      const isRateLeader = !isND && !row.isCrossTabChild && !row.isLabelTextRow && !!row.indicatorOID;
      if (isRateLeader) {
        if (seenLeader && result.length && !result[result.length - 1].isSpacer) {
          result.push(this.makeSpacerRow());
        }
        seenLeader = true;
      }
      if (isND) {
        const ndRow: ProfileTableRow = { ...row, isNDChild: true };
        result.push(ndRow);
      } else {
        result.push(row);
      }
    }

    return result;
  }

  private calculateGroupRowSpans(rows: ProfileTableRow[]): void {
    // Only apply indicator spanning when we have facility column showing
    // This groups same indicator across different facilities
    const showFacility = this.showFacilityColumn();

    let i = 0;
    while (i < rows.length) {
      const row = rows[i];
      if (row.isSpacer || row.isSubHeading || row.isCrossTabChild || !row.indicator) {
        i++;
        continue;
      }

      let span = 1;

      // Only span if we're showing facility column AND rows have same indicator but different facilities
      if (showFacility) {
        for (let j = i + 1; j < rows.length; j++) {
          const next = rows[j];
          if (next.isSpacer || next.isSubHeading || next.isCrossTabChild) break;
          if (
            next.indicator === row.indicator &&
            next.indicatorOID === row.indicatorOID &&
            next.facility !== row.facility
          ) {
            span++;
            next.isSpannedByParent = true;
          } else {
            break;
          }
        }
      }

      row.groupRowSpan = span;
      i += span;
    }
  }

  private calculateFacilityRowSpans(rows: ProfileTableRow[]): void {
    let i = 0;
    while (i < rows.length) {
      const row = rows[i];
      if (row.isSpacer || row.isSubHeading || !row.facility) {
        i++;
        continue;
      }

      let span = 1;
      let firstCrossTabMarked = false;
      for (let j = i + 1; j < rows.length; j++) {
        const next = rows[j];
        if (next.isSpacer || next.isSubHeading || next.isFirstInGroup) break;
        if (next.isCrossTabChild && next.facility === row.facility) {
          span++;
          if (!firstCrossTabMarked) {
            next.isFirstCrossTabChild = true;
            firstCrossTabMarked = true;
          }
        } else {
          break;
        }
      }
      row.isFirstFacilityInBlock = true;
      row.facilityRowSpan = span;
      const centerOffset = Math.floor((span - 1) / 2);
      rows[i + centerOffset].showFacilityName = true;
      i += span;
    }
  }

  private lastAppliedSort: { field: string; order: number } | null = null;

  onSort(event: { field: string; order: number }): void {
    if (this.lastAppliedSort?.field === event.field && this.lastAppliedSort?.order === event.order) {
      return;
    }
    this.lastAppliedSort = { field: event.field, order: event.order };

    this.sortField.set(event.field);
    this.sortOrder.set(event.order);

    const field = event.field;
    const order = event.order;
    const rows = this.rows();

    let sorted: ProfileTableRow[];

    if (field === 'facility') {
      sorted = this.sortFacilitiesWithinIndicators(rows, order);
    } else {
      const groups = this.buildSortGroups(rows);

      groups.sort((a, b) => {
        if (!a.parentRow || !b.parentRow) return 0;

        const valA = field === 'indicator' ? a.parentRow.indicator : a.parentRow.values[field] || '';
        const valB = field === 'indicator' ? b.parentRow.indicator : b.parentRow.values[field] || '';

        const numA = Number(valA);
        const numB = Number(valB);
        const cmp = !isNaN(numA) && !isNaN(numB) && valA !== '' && valB !== '' ? numA - numB : valA.localeCompare(valB);
        return cmp * order;
      });

      for (const group of groups) {
        this.sortCrossTabChildren(group.rows, field, order);
      }

      sorted = groups.flatMap((g) => g.rows);
    }

    const flatRows = sorted.map((r) => ({
      ...r,
      groupRowSpan: 0,
      isSpannedByParent: false,
      isFirstFacilityInBlock: false,
      isFirstCrossTabChild: false,
      facilityRowSpan: 0,
      showFacilityName: false,
    }));
    this.calculateGroupRowSpans(flatRows);
    this.calculateFacilityRowSpans(flatRows);

    setTimeout(() => {
      this.rows.set(flatRows);
      this.saveDataToSessionStorage();
    });
  }

  private sortFacilitiesWithinIndicators(rows: ProfileTableRow[], order: number): ProfileTableRow[] {
    const result: ProfileTableRow[] = [];
    let i = 0;

    while (i < rows.length) {
      const row = rows[i];

      if (row.isSpacer || row.isSubHeading) {
        result.push(row);
        i++;
        continue;
      }

      const parentOID = row.indicatorOID;
      const indicatorRows: ProfileTableRow[] = [row];
      for (let j = i + 1; j < rows.length; j++) {
        const next = rows[j];
        if (next.isSpacer || next.isSubHeading) break;
        if (parentOID && next.indicatorOID === parentOID) {
          indicatorRows.push(next);
        } else {
          break;
        }
      }

      const facilityGroups: { facility: string; rows: ProfileTableRow[] }[] = [];
      let currentFG: { facility: string; rows: ProfileTableRow[] } | null = null;

      for (const r of indicatorRows) {
        if (!r.isCrossTabChild) {
          currentFG = { facility: r.facility || '', rows: [r] };
          facilityGroups.push(currentFG);
        } else if (currentFG) {
          currentFG.rows.push(r);
        } else {
          result.push(r);
        }
      }

      if (facilityGroups.length > 1) {
        facilityGroups.sort((a, b) => a.facility.localeCompare(b.facility) * order);
      }

      for (const fg of facilityGroups) {
        this.sortCrossTabChildren(fg.rows, 'indicator', order);
        result.push(...fg.rows);
      }

      i += indicatorRows.length;
    }

    return result;
  }

  private buildSortGroups(rows: ProfileTableRow[]): { rows: ProfileTableRow[]; parentRow: ProfileTableRow | null }[] {
    const groups: { rows: ProfileTableRow[]; parentRow: ProfileTableRow | null }[] = [];
    let prefixBuffer: ProfileTableRow[] = [];
    let currentGroup: ProfileTableRow[] = [];
    let parentRow: ProfileTableRow | null = null;

    for (const row of rows) {
      if (row.isSubHeading) {
        if (parentRow) {
          groups.push({ rows: currentGroup, parentRow });
          currentGroup = [];
          parentRow = null;
        }
        prefixBuffer.push(row);
      } else if (!row.isSpacer && !row.isCrossTabChild && !row.isSpannedByParent) {
        if (parentRow) {
          groups.push({ rows: currentGroup, parentRow });
          currentGroup = [];
        }
        currentGroup.push(...prefixBuffer);
        prefixBuffer = [];
        parentRow = row;
        currentGroup.push(row);
      } else if (parentRow) {
        currentGroup.push(row);
      } else {
        prefixBuffer.push(row);
      }
    }

    if (parentRow) {
      groups.push({ rows: currentGroup, parentRow });
    } else if (prefixBuffer.length || currentGroup.length) {
      groups.push({ rows: [...prefixBuffer, ...currentGroup], parentRow: null });
    }

    return groups;
  }

  private sortCrossTabChildren(rows: ProfileTableRow[], field: string, order: number): void {
    let i = 0;
    while (i < rows.length) {
      if (rows[i].isCrossTabChild || rows[i].isSpacer || rows[i].isSubHeading) {
        i++;
        continue;
      }
      const childStart = i + 1;
      let childEnd = childStart;
      while (childEnd < rows.length && rows[childEnd].isCrossTabChild) {
        childEnd++;
      }
      const count = childEnd - childStart;
      if (count > 1) {
        const children = rows.slice(childStart, childEnd);
        children.sort((a, b) => {
          const valA = field === 'indicator' ? a.indicator : a.values[field] || '';
          const valB = field === 'indicator' ? b.indicator : b.values[field] || '';
          const numA = Number(valA);
          const numB = Number(valB);
          const cmp =
            !isNaN(numA) && !isNaN(numB) && valA !== '' && valB !== '' ? numA - numB : valA.localeCompare(valB);
          return cmp * order;
        });
        for (let j = 0; j < count; j++) {
          rows[childStart + j] = children[j];
        }
      }
      i = childEnd;
    }
  }

  onCellClick(rowIndex: number, colLabel: string): void {
    const current = this.selectedCell();
    if (current?.rowIndex === rowIndex && current?.colLabel === colLabel) {
      this.selectedCell.set(null);
      return;
    }
    this.selectedCell.set({ rowIndex, colLabel });

    if (this.excludedDrillDownColumns.has(colLabel.toUpperCase())) {
      return;
    }

    const row = this.rows()[rowIndex];
    if (!row?.indicatorOID || row.isLabelTextRow) return;

    const { startDate, endDate } = this.columnLabelToDates(colLabel);

    const ddi: SmarTrackCompileDrillDownInput = {
      EncIndicator: { OID: row.indicatorOID, Name: row.indicator, Code: row.indicatorCode || '' },
      EncFacility: { OID: row.facilityOID || 0, Name: row.facility || 'All Facilities', Code: '' },
      StartDate: startDate,
      EndDate: endDate,
      ProfileType: row.crossTabValues
        ? SmarTrackCompileProfileType.Crosstab
        : this.viewContext()?.profileType || SmarTrackCompileProfileType.Total,
      CurrentTypeOID: this.selectedDropdownOID() || 0,
      CurPage: 1,
      PageSize: 7,
      Product: 'Angular',
    };
    if (row.crossTabValues) {
      ddi.EncCrossTab = row.crossTabValues;
    }

    this.spinner.show(undefined, this.spinnerOpts);
    this.subSink.sink = this.indicatorService.smarTrackCompileDrillDown(ddi).subscribe({
      next: (result: SmarTrackCompileDrillDownResults) => {
        this.spinner.hide();
        if (!result) return;

        if (result.DrillDownType === 'M') {
          this.toastService.genericToast('Drill Down', 'Cannot "Drill Down" on a manual indicator.', 'warning');
        } else if (result.DrillDownType === 'P') {
          this.toastService.genericToast('Drill Down', 'Drill Down not available by registrant.', 'warning');
        } else if (result.DrillDownType === 'X') {
          this.toastService.genericToast('Drill Down', 'Drill Down not available.', 'warning');
        } else if (!result.Encounters?.length && !result.Module) {
          const label = row.isCrossTabChild ? 'Crosstab' : 'Indicator';
          const facility = row.facility || 'All Facilities';
          const msg = `No data found for "Drill Down".\n\n${label}: ${row.indicator}\n`;
          const details = `Facility: ${facility}\nDate: ${this.columnLabelToDates(colLabel).startDate}`;
          this.toastService.genericToast('No data', msg, 'warning', details);
        } else {
          this.onPointClick(result, ddi);
        }
      },
      error: () => {
        this.spinner.hide();
        this.toastService.genericToast('Error', 'Failed to retrieve drill down data.', 'error');
      },
    });
  }

  private activePortal: { host: HTMLElement; menu: HTMLElement } | null = null;

  portalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    const menu = host?.querySelector('sympl-contextual-menu') as HTMLElement;
    if (menu && host) {
      this.activePortal = { host, menu };
      this.menuOpen = true;
      document.body.appendChild(menu);
    }
  }

  unportalMenu(event: Event): void {
    const host = (event.target as HTMLElement)?.closest('sympl-quick-menu') as HTMLElement;
    if (!host || !this.activePortal) return;
    host.appendChild(this.activePortal.menu);
    this.activePortal = null;
    this.menuOpen = false;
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

    this.subSink.sink = this.dashboardServiceApi.getIndicatorGraph(row.indicatorOID, 'body', true).subscribe({
      next: (response: unknown) => {
        const indicatorDef = response as { SystemIndicator?: boolean; Code?: string; TypeOfRule?: string };

        if (indicatorDef?.SystemIndicator) {
          this.handleSystemIndicator(indicatorDef.Code || row.indicatorCode || '');
        } else {
          // Rate/Worklist non-system indicators cannot show details (legacy: silently returns)
          const typeOfRule = (indicatorDef?.TypeOfRule || '').toLowerCase();
          if (typeOfRule === 'rate' || typeOfRule === 'worklist') {
            return;
          }
          this.showIndicatorDetailsModal(row);
        }
      },
      error: () => {
        this.showIndicatorDetailsModal(row);
      },
    });
  }

  private showIndicatorDetailsModal(row: ProfileTableRow): void {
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

  private handleSystemIndicator(indicatorCode: string): void {
    const user = this.authenticationService.getUser();
    const dvrLevel = (user?.AuthFunctionsObj as Record<string, number>)?.DVR ?? -1;
    const hasDVR = dvrLevel >= 0 && dvrLevel <= 2;

    if (hasDVR) {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'System Indicator',
          message:
            'This is a system defined measure. The definition can only be viewed from the Clients Only Web Site.\n\n' +
            'Do you wish to go to the Clients Only Web Site?',
          iconDisplay: false,
          responseButtons: [
            { text: 'Yes', value: 'yes', buttonType: MessageButtonType.primary, action: MessageAction.save },
            { text: 'No', value: 'no', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          ],
        },
        'message-dialog'
      );
      const modalRef = this.modalService.show(MessageComponent, modalOptions);

      this.subSink.sink = this.modalService.onHidden.pipe(take(1)).subscribe(() => {
        if (modalRef.content.formsaved && modalRef.content.value === 'yes') {
          this.openClientsOnlyWebsite(indicatorCode);
        }
      });
    } else {
      const modalOptions = Utilities.getModalOptions<MessageComponent>(
        {
          title: 'System Indicator',
          message:
            'This is a system defined measure. The definition can only be viewed from the Clients Only Web Site.\n\n' +
            'You do not have security to view the Clients Only Web Site.',
          icon: MessageIcon.warning,
          responseButtons: [
            { text: 'OK', value: 'ok', buttonType: MessageButtonType.secondary, action: MessageAction.close },
          ],
        },
        'message-dialog'
      );
      this.modalService.show(MessageComponent, modalOptions);
    }
  }

  private openClientsOnlyWebsite(indicatorCode: string): void {
    const user = this.authenticationService.getUser();
    if (!user) return;

    // Legacy: find indicator in ^DVTREE to get DocumentName and parent rate code
    this.subSink.sink = this.dvNavNodeFind(indicatorCode)
      .pipe(
        switchMap((navResult) => {
          if (!navResult?.documentName) {
            this.showHelpNotFoundMessage();
            return EMPTY;
          }
          return this.buildWebUrl(navResult.documentName, navResult.indicatorCode, user);
        })
      )
      .subscribe({
        next: (url) => {
          if (url) {
            window.open(url, '_blank');
          }
        },
        error: () => {
          this.showHelpNotFoundMessage();
        },
      });
  }

  private buildWebUrl(
    documentName: string,
    dest: string,
    user: { Code?: string; Preferences?: { ClientsOnlyUsername?: string } }
  ): Observable<string> {
    const today = formatDate(new Date(), 'MM/dd/yyyy', 'en');
    const resolvedDest = this.resolveCMECode(dest);
    const cowUsername = user?.Preferences?.ClientsOnlyUsername || '';

    return this.coreService.getSiteParameter('DV-WEB SERVER NAME').pipe(
      switchMap((dvServer) => {
        if (!dvServer) {
          this.toastService.genericToast('Configuration', 'No DataVision web server name has been defined.', 'warning');
          return EMPTY;
        }
        return forkJoin({
          systemInfo: this.homeService.getSystemInfo(),
          token: this.authenticationService.encryptString(today),
        }).pipe(map((result) => ({ ...result, dvServer })));
      }),
      map(({ dvServer, systemInfo, token }) => {
        const cleanToken = token.replace(/[+&]/g, '');
        return (
          `${dvServer}?Site=Document` +
          `&file=${documentName}` +
          `&Option=Doc` +
          `&Dest=${resolvedDest}` +
          `&Mid=${user.Code || ''}` +
          `&Wid=${cowUsername || ''}` +
          `&Token=${cleanToken}` +
          `&SiteCode=${systemInfo?.SiteCode || ''}` +
          `&NS=${systemInfo?.Namespace || ''}` +
          `&Machine=${window.location.hostname || ''}`
        );
      })
    );
  }

  private dvNavNodeFind(indicatorCode: string): Observable<{ documentName: string; indicatorCode: string } | null> {
    // Step 1: Find the key for the indicator code in ^DVTREE
    return (this.indicatorService.dVNavNodeFind('N', indicatorCode) as Observable<string>).pipe(
      switchMap((sKey: string) => {
        // Legacy: If sKey = String.Empty → "Help information not found"
        if (!sKey) {
          return of<{ documentName: string; indicatorCode: string } | null>(null);
        }
        if (sKey.length <= 2) {
          return of<{ documentName: string; indicatorCode: string } | null>(null);
        }
        // Indicator-level keys are 10 digits (strip 4), Rate-level keys are 8 digits (strip 2)
        const stripChars = sKey.length > 8 ? 4 : 2;
        const sRateKey = sKey.substring(0, sKey.length - stripChars);
        const sRateNode = sKey.substring(sKey.length - stripChars, sKey.length - stripChars + 2);
        const nRateNode = parseInt(sRateNode, 10) - 1;

        if (isNaN(nRateNode) || nRateNode < 0) {
          return of<{ documentName: string; indicatorCode: string } | null>(null);
        }

        // Step 2: Get the node using "N" + sRateKey
        return (this.indicatorService.dVNavNodeGet('N' + sRateKey) as Observable<DVNavNode>).pipe(
          map((objNAV: DVNavNode) => {
            if (!objNAV?.Nodes?.length || nRateNode >= objNAV.Nodes.length) return null;
            const objNode = objNAV.Nodes[nRateNode];
            if (!objNode?.DocumentName) return null;
            return { documentName: objNode.DocumentName, indicatorCode: objNode.Indicator?.Code || '' };
          })
        );
      })
    );
  }

  private showHelpNotFoundMessage(): void {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: 'Midas',
        message: 'Help information for this definition was not found.',
        icon: MessageIcon.warning,
        responseButtons: [
          { text: 'OK', value: 'ok', buttonType: MessageButtonType.secondary, action: MessageAction.close },
        ],
      },
      'message-dialog'
    );
    this.modalService.show(MessageComponent, modalOptions);
  }

  private resolveCMECode(code: string): string {
    if (!code?.startsWith('CME')) return code;
    const suffix = code.slice(-1);
    const cmeMap: Record<string, string> = { F: 'CME:FREQ', A: 'CME:ALOS', H: 'CME:HOME', R: 'CME:READ', L: 'CME:LOS' };
    return cmeMap[suffix] || code;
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

  /**
   * Converts column label to API date format (M/YYYY).
   * "Feb 2026" → { startDate: "2/2026", endDate: "2/2026" }
   * "Oct 2024-Dec 2024" → { startDate: "10/2024", endDate: "12/2024" }
   * "2024" → { startDate: "1/2024", endDate: "12/2024" }
   */
  private columnLabelToDates(label: string): { startDate: string; endDate: string } {
    const MONTHS: Record<string, number> = {
      JAN: 1,
      FEB: 2,
      MAR: 3,
      APR: 4,
      MAY: 5,
      JUN: 6,
      JUL: 7,
      AUG: 8,
      SEP: 9,
      OCT: 10,
      NOV: 11,
      DEC: 12,
    };
    const toDate = (mon: string, yr: string): string => {
      const m = MONTHS[mon.toUpperCase()];
      return m ? m + '/' + yr : mon + ' ' + yr;
    };

    const cleaned = label.replace('(FY)', '').trim();

    // Year-only (e.g. "2024")
    if (/^\d{4}$/.test(cleaned)) {
      return { startDate: '1/' + cleaned, endDate: '12/' + cleaned };
    }

    // Range (e.g. "Oct 2024-Dec 2024" or "Oct-Dec 2024")
    const rangeMatch = cleaned.match(/^([A-Za-z]{3})\s*(\d{4})?\s*-\s*([A-Za-z]{3})\s+(\d{4})$/);
    if (rangeMatch) {
      const startYr = rangeMatch[2] || rangeMatch[4];
      return { startDate: toDate(rangeMatch[1], startYr), endDate: toDate(rangeMatch[3], rangeMatch[4]) };
    }

    // Single month-year (e.g. "Feb 2026")
    const singleMatch = cleaned.match(/^([A-Za-z]{3})\s+(\d{4})$/);
    if (singleMatch) {
      const d = toDate(singleMatch[1], singleMatch[2]);
      return { startDate: d, endDate: d };
    }

    // Fallback — return as-is
    return { startDate: cleaned, endDate: cleaned };
  }

  exportToExcel(): void {
    const rows = this.rows();
    const columns = this.columns();
    if (!rows.length || !columns.length) return;

    const headerRow: Record<string, string> = { Indicator: 'Indicator' };
    if (this.showFacilityColumn()) {
      headerRow.Facility = 'Facility';
    }
    if (this.showBenchMark()) {
      headerRow['Bench Mark'] = 'Bench Mark';
    }
    columns.forEach((col) => {
      headerRow[col.Label] = col.Label;
    });

    // Legacy's Report-Format export keeps every on-screen row, including Label rows (the red
    // "Display Properties" title line) and the blank spacer rows produced by a profile's "No. of
    // lines to Skip" setting (AB#1795143) — only sub-heading rows are a presentation-only artifact
    // with no legacy export equivalent, so only those stay excluded.
    const exportableRows = rows.filter((r) => !r.isSubHeading);
    const dataRows = exportableRows.map((row) => {
      // Crosstab variable rows are indented on screen via the `.indicator-child` CSS class
      // (profile-details.component.html:124) — Excel has no equivalent, and a literal tab
      // character renders inconsistently (often collapsed/invisible) depending on the viewer,
      // so 4 literal spaces reproduce the same visual indent in the exported cell instead
      // (AB#1795143 follow-up).
      const obj: Record<string, string> = {
        Indicator: row.isCrossTabChild ? `    ${row.indicator}` : row.indicator,
      };
      if (this.showFacilityColumn()) {
        obj.Facility = row.facility || '';
      }
      if (this.showBenchMark()) {
        obj['Bench Mark'] = row.benchMark || '';
      }
      columns.forEach((col) => {
        obj[col.Label] = row.values[col.Label] || '';
      });
      return obj;
    });

    const preRows = this.buildExcelHeaderLines();
    const postRows = this.buildExcelFooterLines();
    const rowOffset = preRows.length + 2; // preRows, then headerRow (row preRows.length + 1), then data rows

    // Worksheet tab name matches legacy's `ExcelApp.WorksheetName = "Profile Export Data"`
    // (RINDView.vb:1777) — the sheet title is otherwise the Profile Title, not the tab label (AB#1795143).
    Utilities.exportToExcelFile(
      [...preRows, headerRow, ...dataRows, ...postRows],
      this.profileTitle() || 'Profile',
      [],
      (worksheet) => this.applyExcelRowFormatting(worksheet as Worksheet, exportableRows, rowOffset),
      false,
      'Profile Export Data'
    );
  }

  /**
   * Profile Title + Facility summary lines written ahead of the grid, mirroring legacy's
   * `ExcelHeaderDataSet`/Report-Format header (`RINDView.vb:1783-1804`). The Facility line is
   * omitted when multiple specific facilities are selected — the grid's own Facility column
   * already carries that breakdown, same as legacy's `sCol = "C"` branch (AB#1795143).
   */
  private buildExcelHeaderLines(): Record<string, string>[] {
    const lines: Record<string, string>[] = [{ Indicator: `Profile Title: ${this.profileTitle()}` }];

    if (!this.showFacilityColumn()) {
      const facilities = this.payload?.Facilities;
      const facilityLine =
        facilities?.AllFacilities && !facilities?.Facilities?.length
          ? 'Facility: All Facilities'
          : `Facility: ${facilities?.Facilities?.[0]?.Name || ''}`;
      lines.push({ Indicator: facilityLine });
    }

    lines.push({}); // blank separator row before the grid, matching legacy's nRow += 1
    return lines;
  }

  /**
   * Comments (Notes) and Confidentiality Statement, appended after the grid when visible on
   * screen — mirrors legacy's visibility-gated append (`RINDView.vb:2283-2298`). Each multi-line
   * value becomes one row per line, same as legacy's `GetComments` line split.
   */
  private buildExcelFooterLines(): Record<string, string>[] {
    const lines: Record<string, string>[] = [];

    if (this.showNotes() && this.profileComment()) {
      lines.push({});
      this.splitTextLines(this.profileComment()).forEach((line) => lines.push({ Indicator: line }));
    }

    if (this.showConfidentialityStatement()) {
      lines.push({});
      this.splitTextLines(this.confidentialityStatement()).forEach((line) => lines.push({ Indicator: line }));
    }

    return lines;
  }

  /**
   * Splits a multi-line field into rows, dropping leading/trailing blank lines so a field whose
   * stored text starts/ends with a stray newline doesn't add an extra blank row on top of the
   * separator `buildExcelFooterLines` already inserts between sections (AB#1795143 follow-up).
   * An intentional blank line *inside* the text (e.g. a paragraph break the user typed) is kept.
   */
  private splitTextLines(text: string): string[] {
    const lines = text.split('\n');
    while (lines.length && lines[0] === '') {
      lines.shift();
    }
    while (lines.length && lines[lines.length - 1] === '') {
      lines.pop();
    }
    return lines;
  }

  /**
   * Mirrors each row's on-screen formatting (`getRowStyle`, same Color/FontName/FontStyle/FontSize legacy
   * columns) onto the exported workbook — legacy's Export to Excel carries the indicator's Display
   * Properties through, so a row customized there keeps its look in the spreadsheet (AB#1785968 follow-up).
   * ExcelJS font size is already in points, so unlike the on-screen CSS px conversion, `parseFontSize` is
   * used directly. `rowOffset` is the ExcelJS 1-based row of the first data row — the Profile Title/Facility
   * header lines `exportToExcel` now prepends (AB#1795143) push the grid down from the old fixed row 2.
   *
   * `eachCell` is called with `{ includeEmpty: true }` — without it, ExcelJS's default `eachCell` skips
   * any cell whose value is `null`/`undefined` (`row.js: eachCell()`), so a blank value cell (e.g. a column
   * with no value for this indicator) would be left with no font at all, visibly breaking the uniform
   * row-level look `getRowStyle` guarantees on screen.
   */
  private applyExcelRowFormatting(worksheet: Worksheet, exportableRows: ProfileTableRow[], rowOffset: number): void {
    exportableRows.forEach((row, index) => {
      const flags = parseFontStyle(row.fontStyle);
      const argb = `FF${decodeLegacyColor(row.color).replace('#', '').toUpperCase()}`;
      worksheet.getRow(index + rowOffset).eachCell({ includeEmpty: true }, (cell) => {
        cell.font = {
          name: row.fontName || DEFAULT_FONT_NAME,
          size: parseFontSize(row.fontSize),
          bold: flags.has('Bold'),
          italic: flags.has('Italic'),
          underline: flags.has('Underline'),
          strike: flags.has('Strikeout'),
          color: { argb },
        };
      });
    });
  }

  copyAsText(): void {
    const rows = this.rows();
    const columns = this.columns();
    if (!rows.length || !columns.length) return;

    const headerParts = ['Indicator'];
    if (this.showFacilityColumn()) {
      headerParts.push('Facility');
    }
    if (this.showBenchMark()) {
      headerParts.push('Bench Mark');
    }
    headerParts.push(...columns.map((c) => c.Label));
    const header = headerParts.join('\t');

    const dataRows = rows
      .filter((r) => !r.isSubHeading && !r.isSpacer && !r.isLabelTextRow)
      .map((row) => {
        const parts = [row.indicator];
        if (this.showFacilityColumn()) {
          parts.push(row.facility || '');
        }
        if (this.showBenchMark()) {
          parts.push(row.benchMark || '');
        }
        columns.forEach((col) => {
          parts.push(col.Label ? row.values[col.Label] ?? '' : '');
        });
        return parts.join('\t');
      });

    const text = [header, ...dataRows].join('\n');
    navigator.clipboard.writeText(text).then(
      () => {
        this.toastService.genericToast('Data copied as text', 'You can now paste it anywhere you need.', 'success');
      },
      (err) => {
        console.error('Failed to copy data:', err);
        this.toastService.genericToast('Failed to copy data as text', 'Please try again.', 'error');
      }
    );
  }

  closeForm(): void {
    this.purgeSelf();
    this.router.navigate([this.getReturnRoute()]);
  }

  protected getDataToStore(): ProfileDetailsStorageEntity {
    return {
      profileTitle: this.profileTitle(),
      compileResults: this.compileResults,
      payload: this.payload,
      viewContext: this.viewContext() ? { ...this.viewContext(), profileComment: this.profileComment() } : undefined,
      selectedDropdownOID: this.selectedDropdownOID(),
      sortField: this.sortField(),
      sortOrder: this.sortOrder(),
      showNotes: this.showNotes(),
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
      this.viewContext.set(storedData.viewContext);
      this.profileComment.set(storedData.viewContext.profileComment ?? '');
    }
    if (storedData.showNotes != null) {
      this.showNotes.set(storedData.showNotes);
    }
    if (storedData.selectedDropdownOID) {
      this.selectedDropdownOID.set(storedData.selectedDropdownOID);
      this.selectedDropdownKey.set(String(storedData.selectedDropdownOID));
    }
    this.buildDropdownOptions();
    if (storedData.payload) {
      this.payload = storedData.payload;
    }
    if (storedData.compileResults) {
      this.compileResults = storedData.compileResults;
      this.buildTableData(this.compileResults);
      this.dataLoaded.set(true);
    }
    if (storedData.sortField && storedData.sortOrder != null) {
      this.lastAppliedSort = null;
      this.onSort({ field: storedData.sortField, order: storedData.sortOrder });
    }
  }

  /**
   * Loads Help Documentation
   */
  loadHelpDocument(): void {
    this.helpService.loadHelpDocument('Working_with_Indicator_Profiles');
  }

  public saveForm(): void {}
  protected cleanUpForm(): void {}
  protected getTabReferences(): { ByField; ByTab? } {
    return { ByField: {} };
  }

  onPointClick(result: SmarTrackCompileDrillDownResults, ddi: SmarTrackCompileDrillDownInput): void {
    const selectedOption = this.dropdownOptions().find((o) => o.key === this.selectedDropdownKey());
    const drilldownContext: DrilldownContext = {
      selectedDropdownLabel: selectedOption?.text || '',
      defaultService: this.viewContext()?.defaultService || '',
      defaultSpecialty: this.viewContext()?.defaultSpecialty || '',
      trend: this.payload?.Trend || '',
      source: 'profile',
    };

    const indicatorOID = ddi.EncIndicator?.OID || 0;
    const profileType = ddi.ProfileType || 'Total';
    const dates = `${(ddi.StartDate || '').replace(/\//g, '')}-${(ddi.EndDate || '').replace(/\//g, '')}`;
    const crossTabOID = ddi.EncCrossTab?.CrossTabVar?.OID || ddi.EncCrossTab?.CrossTabDict?.OID || 0;

    this.router.navigate(
      [`/reporting/indicator-drilldown/${this.functionCode}/${indicatorOID}/${profileType}/${dates}/${crossTabOID}`],
      { state: { payload: result, ddi, drilldownContext } }
    );
  }

  /**
   * Shares `decodeLegacyColor`/`parseFontStyle`/`parseFontSize` with the Indicator Profile Definition
   * editor's own grid preview (`indicators-grid.component.ts: rowStyle()`) rather than re-deriving the
   * encoding here — legacy's `Color`/`FontStyle`/`FontSize` columns have exactly one correct decoding
   * (`indicator-profile-format.ts`), and an earlier version of this method got it wrong (it treated
   * `"&hRRGGBB"` as a VB6 `RGB()` Long — BGR byte order — when it is actually .NET's `Color.Name` with the
   * alpha byte stripped, already in RGB order; swapping bytes rendered the wrong colour, AB#1785968).
   */
  getRowStyle(row: ProfileTableRow): Record<string, string | null> {
    const flags = parseFontStyle(row.fontStyle);
    const decorations = [flags.has('Underline') ? 'underline' : '', flags.has('Strikeout') ? 'line-through' : '']
      .filter(Boolean)
      .join(' ');

    return {
      color: decodeLegacyColor(row.color),
      'font-family': row.fontName || null,
      'font-style': flags.has('Italic') ? 'italic' : null,
      'font-weight': flags.has('Bold') ? '700' : '400',
      'font-size': `${parseFontSize(row.fontSize) * (4 / 3)}px`,
      'text-decoration': decorations || null,
    };
  }
}
