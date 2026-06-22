import {
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  AsyncValidatorFn,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { catchError, forkJoin, map, Observable, of, switchMap, timer } from 'rxjs';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReporTrackDocument } from 'projects/cm-midas-api/model/reporTrackDocument';
import { SchedReportParams } from 'projects/cm-midas-api/model/schedReportParams';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { SmarTrackCompileGINDInput } from 'projects/cm-midas-api/model/smarTrackCompileGINDInput';
import { SmarTrackCompileInput } from 'projects/cm-midas-api/model/smarTrackCompileInput';
import {
  RecipientMultiselectComponent,
  Recipient,
} from 'src/cm-core/controls/recipient-multiselect/recipient-multiselect.component';
import { ScheduledReportService, ScheduleReportRequest } from 'src/cm-services/reporting/scheduled-report.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import {
  GroupItemDefinition,
  ReportSelectionCriteriaComponent,
  SelectionCriteriaEpisode,
  SelectionCriteriaSnapshot,
  SelectionCriteriaPayload,
} from 'src/cm-reporting/report-selection-criteria/report-selection-criteria.component';
import { DictTerm } from 'projects/cm-midas-api/model/dictTerm';
import { ReportChosenPatient } from 'projects/cm-midas-api/model/reportChosenPatient';
import { ScheduleReportState } from 'src/cm-model/indicatorStorageEntity';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// Extracts { month, year } from the date strings this screen receives. Graph/profile pass
// MM/YYYY (separators may be '/', '.', '-', or space); user-report date parameters store full
// dates — M/D/YYYY, ISO YYYY-MM-DD, with or without a time suffix. The formats are mutually
// distinguishable, so one parser covers both. Returns null if no format matches.
const parseMonthYear = (value: string): { month: number; year: number } | null => {
  if (!value) return null;
  const trimmed = value.toString().trim();
  // MM/YYYY (graph/profile) — normalize '.', '-', space separators to '/'.
  const my = /^(\d{1,2})\/(\d{4})$/.exec(trimmed.replace(/[ .-]/g, '/'));
  if (my) {
    const month = +my[1];
    if (month >= 1 && month <= 12) return { month, year: +my[2] };
  }
  // Full dates (user-report) — strip any time suffix, accept both date orderings.
  const datePart = trimmed.split(/[ T]/)[0];
  // M/D/YYYY or M-D-YYYY
  const mdy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(datePart);
  if (mdy) {
    const month = +mdy[1];
    if (month >= 1 && month <= 12) return { month, year: +mdy[3] };
  }
  // ISO YYYY-MM-DD or YYYY/MM/DD
  const iso = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(datePart);
  if (iso) {
    const month = +iso[2];
    if (month >= 1 && month <= 12) return { month, year: +iso[1] };
  }
  return null;
};

@Component({
  selector: 'schedule-report',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [ReactiveFormsModule, CmCoreModule, RecipientMultiselectComponent, ReportSelectionCriteriaComponent],
  templateUrl: './schedule-report.component.html',
  styleUrls: ['./schedule-report.component.scss'],
})
export class ScheduleReportComponent {
  private scheduleReportingService = inject(ScheduleReportingService);
  private scheduledReportService = inject(ScheduledReportService);
  private toastService = inject(ToastNotificationService);
  private authService = inject(AuthenticationService);
  private destroyRef = inject(DestroyRef);
  private customValidators = new CMValidators();

  public scheduleType = input<'graph' | 'profile' | 'user-report'>('graph');
  public restoredState = input<ScheduleReportState | null>(null);
  public startMonth = input<string>('');
  public endMonth = input<string>('');
  public graphPayload = input<SmarTrackCompileGINDInput | null>(null);
  public profilePayload = input<SmarTrackCompileInput | null>(null);
  public reportDefinition = input<ReporTrackReport | null>(null);
  public documentResponses = input<ReporTrackDocument[]>([]);
  public initialReportName = input<string>('');
  public reportType = input<string>('');
  public groupName = input<string>('');
  public functionList = input<ISymplDropdownOption[]>([]);
  public hasDocumentSelectionCriteria = input<boolean>(false);
  public groupItemDefinitions = input<GroupItemDefinition[]>([]);
  public selectionSnapshot = input<SelectionCriteriaSnapshot | null>(null);
  public closeSidebarEvent = output<void>();
  public scheduled = output<number>();

  public selectionCriteriaRef = viewChild(ReportSelectionCriteriaComponent);

  public reportParameters = computed(() => this.reportDefinition()?.Parameters ?? []);
  public isUserReport = computed(() => this.scheduleType() === 'user-report');
  public hasSelectionCriteria = computed(() => {
    const promptParams = this.reportParameters().some((p) => p.PromptForValues);
    if (promptParams) return true;
    const type = this.reportType();
    if (type === 'ReporTrack Document' && this.functionList().length > 0) return true;
    // A group only has a criteria step if at least one item has a function (episode
    // picker) or a prompt-for-values parameter. Otherwise the criteria view renders
    // blank, so skip it (matches the criteria component's own render gate).
    if (type === 'ReporTrack Group') {
      return this.groupItemDefinitions().some(
        (d) => !!d.functionCode || (d.parameters ?? []).some((p) => p.PromptForValues)
      );
    }
    return false;
  });
  // All "Between"/"NotBetween" date-range parameters for this report. Single reports expose
  // them on the top-level definition; groups have a null definition, so the params live on
  // each group item. Gather from both so date logic works for every report type.
  private dateRangeParameters = computed<ReporTrackReportParameter[]>(() => {
    const isDateRange = (p: ReporTrackReportParameter) =>
      p.DataType === 'Date' && (p.Operator === 'Between' || p.Operator === 'NotBetween');
    const topLevel = this.reportParameters().filter(isDateRange);
    if (topLevel.length) return topLevel;
    return this.groupItemDefinitions().flatMap((d) => (d.parameters ?? []).filter(isDateRange));
  });
  // Legacy CheckFieldsForDates: the Date settings/relative screen only appears when the
  // report actually has date range parameters (datefieldcount > 0).
  public hasDateParameters = computed(() => this.dateRangeParameters().length > 0);
  // Back from settings is available whenever an earlier user-report step was shown.
  public canGoBackFromSettings = computed(
    () => !this.isUserReport() || this.hasSelectionCriteria() || this.hasDateParameters()
  );
  private readonly scheduleMessages = {
    graph: {
      button: 'Schedule graph',
      success: 'Indicator graph has been successfully scheduled.',
    },
    profile: {
      button: 'Schedule profile',
      success: 'Indicator profile has been successfully scheduled.',
    },
    'user-report': {
      button: 'Schedule report',
      success: 'User report has been successfully scheduled.',
    },
  } as const;

  public scheduleButtonText = computed(() => this.scheduleMessages[this.scheduleType()].button);

  public currentView = signal<'general' | 'criteria' | 'settings'>('general');
  // Guards the one-shot entry redirect so returning to 'general' via Back doesn't bounce.
  private entryRedirectDone = false;

  constructor() {
    effect(() => {
      const state = this.restoredState();
      if (state) {
        untracked(() => {
          this.restoreState(state);
        });
      }
    });
    effect(() => {
      if (this.isUserReport()) {
        const name = this.initialReportName();
        if (name && this.reportNameCtrl.value !== name) {
          this.reportNameCtrl.setValue(name);
        }
        // User-report flow: criteria (if any) -> general date settings (only when the report
        // has date params, per legacy) -> settings. Land on the first applicable step once
        // the report data is available. Single reports expose a report definition; groups
        // have a null definition (params live on the group items), so key off the group
        // report type instead, otherwise the redirect never fires and the view stays stuck
        // on the initial 'general' (Date settings) screen.
        const dataReady = !!this.reportDefinition() || this.reportType() === 'ReporTrack Group';
        if (!this.entryRedirectDone && dataReady) {
          this.entryRedirectDone = true;
          if (this.hasSelectionCriteria()) this.currentView.set('criteria');
          else if (this.hasDateParameters()) this.currentView.set('general');
          else this.currentView.set('settings');
        }
      }
    });
  }

  private isRestoringState = false;

  public reportNameCtrl = new FormControl<string>('', {
    nonNullable: true,
    validators: [Validators.required, this.customValidators.noInvalidCacheCharacters()],
    asyncValidators: [this.reportNameUniqueValidator()],
  });
  public reportName = toSignal(this.reportNameCtrl.valueChanges, { initialValue: '' });
  private reportNameStatus = toSignal(this.reportNameCtrl.statusChanges, { initialValue: this.reportNameCtrl.status });
  public dateSettings = signal<'keep' | 'auto'>('keep');
  public startDateCtrl = new FormControl<string>('', {
    nonNullable: true,
    validators: [Validators.required, this.customValidators.dateSyntaxValidator()],
  });
  public startTimeCtrl = new FormControl<string>('', {
    nonNullable: true,
    validators: [Validators.required, this.customValidators.validateTime()],
  });
  public startDate = toSignal(this.startDateCtrl.valueChanges, { initialValue: '' });
  public startTime = toSignal(this.startTimeCtrl.valueChanges, { initialValue: '' });

  public settingsSubmitted = signal(false);
  public setupRecurrence = signal(false);
  public recipients = signal<Recipient[]>([]);
  // false = sidebar never opened (child loads default user); true = use stored recipients as-is
  protected recipientsHaveBeenSet = signal(false);

  // Cache the built selection criteria payload so it's available during async scheduling
  private cachedSelectionCriteriaPayload = signal<SelectionCriteriaPayload | null>(null);

  // User reports carry their date range inside the first "Between" date parameter's
  // PredicateValues (Value 1 / Value 2) as full M/D/YYYY dates, mirroring the legacy
  // Report_RelativeDates grid; graph/profile pass MM/YYYY via startMonth/endMonth inputs.
  private reportDateParam = computed(() => this.dateRangeParameters()[0]);
  // Prompt-for-values date ranges have empty PredicateValues on the definition — the user
  // enters them in the criteria step. Captured on leaving criteria (see onCriteriaContinue).
  private enteredDateRange = signal<{ start: string; end: string } | null>(null);

  private reportDateRange = computed(() => {
    const dateParam = this.reportDateParam();
    if (!dateParam) return null;
    const entered = this.enteredDateRange();
    const start = parseMonthYear(entered?.start || dateParam.PredicateValues?.[0]?.Name || '');
    const end = parseMonthYear(entered?.end || dateParam.PredicateValues?.[1]?.Name || '');
    if (!start || !end) return null;
    return { start, end };
  });

  private parsedStartMonth = computed(() =>
    this.isUserReport() ? this.reportDateRange()?.start ?? null : parseMonthYear(this.startMonth())
  );
  private parsedEndMonth = computed(() =>
    this.isUserReport() ? this.reportDateRange()?.end ?? null : parseMonthYear(this.endMonth())
  );

  public monthRangeLabel = computed(() => {
    const start = this.parsedStartMonth();
    const end = this.parsedEndMonth();
    if (!start || !end) return '';
    return `${MONTH_NAMES[start.month - 1]} ${start.year} - ${MONTH_NAMES[end.month - 1]} ${end.year}`;
  });

  public monthRangeCount = computed(() => {
    const start = this.parsedStartMonth();
    const end = this.parsedEndMonth();
    if (!start || !end) return 0;
    return Math.max(0, (end.year - start.year) * 12 + (end.month - start.month));
  });

  public isScheduleFormValid = computed(() => {
    this.reportNameStatus();
    return this.reportNameCtrl.valid;
  });

  public isSettingsFormValid = computed(() => {
    this.startDate();
    this.startTime();
    return this.startDateCtrl.valid && this.startTimeCtrl.valid;
  });

  private serverUtcOffset = toSignal(this.scheduleReportingService.serverTimeGet().pipe(catchError(() => of(null))), {
    initialValue: null,
  });
  private clientUtcOffset = -new Date().getTimezoneOffset() / 60;

  private serverDateTime = computed(() => {
    const offsetStr = this.serverUtcOffset();
    const date = this.startDate();
    const time = this.startTime();
    if (!offsetStr || !date || !time) return null;
    const serverOffset = parseFloat(offsetStr);
    if (Number.isNaN(serverOffset) || serverOffset === this.clientUtcOffset) return null;
    const dateMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(date);
    const timeMatch = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(time.trim());
    if (!dateMatch || !timeMatch) return null;
    const [, m, d, y] = dateMatch;
    const [, hh, mm, ap] = timeMatch;
    const hour = (Number(hh) % 12) + (/PM/i.test(ap) ? 12 : 0);
    const utcMs = Date.UTC(+y, +m - 1, +d, hour, +mm);
    return new Date(utcMs + (serverOffset - this.clientUtcOffset) * 3600000);
  });

  public serverDate = computed(() => {
    const dt = this.serverDateTime();
    if (!dt) return '';
    const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const day = String(dt.getUTCDate()).padStart(2, '0');
    return `${month}/${day}/${dt.getUTCFullYear()}`;
  });

  public serverTime = computed(() => {
    const dt = this.serverDateTime();
    if (!dt) return '';
    let hours = dt.getUTCHours();
    const minutes = String(dt.getUTCMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'P.M.' : 'A.M.';
    hours = hours % 12 || 12;
    return `${hours}:${minutes} ${ampm}`;
  });

  readonly baseDpConfig: Partial<BsDatepickerConfig> = {
    containerClass: 'theme-default',
    showWeekNumbers: false,
    returnFocusToInput: true,
    customTodayClass: 'bspicker-today-date',
    dateInputFormat: 'MM/DD/YYYY',
  };

  public closeSidebar(): void {
    this.resetState();
    this.closeSidebarEvent.emit();
  }

  /** Clear all entered data so reopening the sidebar starts fresh. The host toggles
   * visibility rather than destroying this component, so state must be reset on close. */
  public resetState(): void {
    this.reportNameCtrl.reset('');
    this.startDateCtrl.reset('');
    this.startTimeCtrl.reset('');
    this.dateSettings.set('keep');
    this.settingsSubmitted.set(false);
    this.setupRecurrence.set(false);
    this.recipients.set([]);
    this.recipientsHaveBeenSet.set(false);
    this.enteredDateRange.set(null);
    this.currentView.set('general');
    this.entryRedirectDone = false;
    this.cachedSelectionCriteriaPayload.set(null); // Clear cached payload
  }

  public getStateForStorage(): ScheduleReportState {
    return {
      reportName: this.reportNameCtrl.value,
      startDate: this.startDateCtrl.value,
      startTime: this.startTimeCtrl.value,
      dateSettings: this.dateSettings(),
      recipients: this.recipients(),
      recipientsInitialized: this.recipientsHaveBeenSet(),
      setupRecurrence: this.setupRecurrence(),
      currentView: this.currentView(),
    };
  }

  public restoreState(state: ScheduleReportState): void {
    if (!state) return;
    if (state.reportName) {
      this.isRestoringState = true;
      this.reportNameCtrl.setValue(state.reportName);
      this.isRestoringState = false;
    }
    if (state.startDate) this.startDateCtrl.setValue(state.startDate);
    if (state.startTime) this.startTimeCtrl.setValue(state.startTime);
    this.dateSettings.set(state.dateSettings ?? 'keep');
    this.recipients.set(state.recipients ?? []);
    this.recipientsHaveBeenSet.set(state.recipientsInitialized ?? false);
    this.setupRecurrence.set(state.setupRecurrence ?? false);
    this.currentView.set(state.currentView ?? 'general');
  }

  public onScheduleSettings(): void {
    console.log(this.documentResponses());
    if (!this.isScheduleFormValid()) return;

    // Cache selection criteria payload before moving to settings (if not already cached)
    if (!this.cachedSelectionCriteriaPayload()) {
      const criteriaRef = this.selectionCriteriaRef();
      if (criteriaRef) {
        const payload = criteriaRef.buildPayload();
        this.cachedSelectionCriteriaPayload.set(payload);
        console.log('[DEBUG] Cached selection criteria payload (from settings):', {
          hasPayload: !!payload,
          parametersCount: payload?.parameters?.length || 0,
        });
      }
    }

    // Legacy CheckParamsForDates workflow - validate and prepare date parameters
    if (this.isUserReport() && this.hasDateParameters()) {
      const dateParams = this.checkParamsForDates();
      if (dateParams.length > 0) {
        // Date parameters exist - apply the user's relative date choice
        this.applyDateSettingsToParameters();
      }
    }

    this.currentView.set('settings');
  }

  /** Legacy ReporTrackReportIsNameUnique check, debounced (300ms). graph/profile only;
   * user-report name is seeded from an existing report and not editable here. */
  private reportNameUniqueValidator(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      const name: string = control.value;
      if (!name || this.isUserReport() || this.isRestoringState) {
        return of(null);
      }
      const reportType = this.scheduleType() === 'profile' ? 'IndProfile' : 'IndGraph';
      return timer(300).pipe(
        switchMap(() => this.scheduleReportingService.reporTrackReportIsNameUnique(name, 0, 'New Report', reportType)),
        map((isUnique) => (isUnique ? null : { duplicate: true })),
        catchError(() => of(null))
      );
    };
  }

  public onCriteriaContinue(): void {
    console.log(this.documentResponses());

    // CRITICAL: Cache the selection criteria payload NOW while the component is still mounted
    // This prevents null reference errors during async scheduling when the component might be hidden
    const criteriaRef = this.selectionCriteriaRef();
    if (criteriaRef) {
      const payload = criteriaRef.buildPayload();
      this.cachedSelectionCriteriaPayload.set(payload);
      console.log('[DEBUG] Cached selection criteria payload:', {
        hasPayload: !!payload,
        parametersCount: payload?.parameters?.length || 0,
        predefinedCount: payload?.predefined?.length || 0,
        groupItemsCount: payload?.groupItems?.length || 0,
      });
    }

    // Capture any date range the user entered in the criteria step (prompt-for-values),
    // so the date settings screen reflects it even though it isn't on the definition.
    this.captureEnteredDateRange();
    // Legacy: only show the date settings/relative screen when the report has date params.
    this.currentView.set(this.hasDateParameters() ? 'general' : 'settings');
  }

  /** Pull the entered Between date range from the criteria component's built payload. */
  private captureEnteredDateRange(): void {
    const param = this.reportDateParam();
    if (!param) return;
    const payload = this.selectionCriteriaRef()?.buildPayload();
    const built =
      payload?.groupItems?.[0]?.parameters?.find(
        (p) => (p.OID ?? p.DisplayName) === (param.OID ?? param.DisplayName)
      ) ?? payload?.parameters?.find((p) => (p.OID ?? p.DisplayName) === (param.OID ?? param.DisplayName));
    const start = built?.PredicateValues?.[0]?.Name ?? '';
    const end = built?.PredicateValues?.[1]?.Name ?? '';
    if (start || end) this.enteredDateRange.set({ start, end });
  }

  public onBack(): void {
    if (this.isUserReport()) {
      // Settings -> date settings (if shown) else back to criteria.
      if (this.hasDateParameters()) this.currentView.set('general');
      else if (this.hasSelectionCriteria()) this.currentView.set('criteria');
      return;
    }
    this.currentView.set('general');
  }

  public isSaving = signal(false);

  /** General Date settings -> selection criteria (user-report only). */
  public onGeneralBack(): void {
    this.currentView.set('criteria');
  }

  public onDateSettingsChange(value: 'keep' | 'auto'): void {
    this.dateSettings.set(value);
  }

  public onRecipientsChanged(recipients: Recipient[]): void {
    this.recipients.set(recipients);
    this.recipientsHaveBeenSet.set(true);
  }

  /** Write the relative choice back onto the report's date parameters so the flag
   * flows through to scheduling (legacy DatesRelative).
   *
   * LEGACY BEHAVIOR (Report_ReporTrack.vb:3813-3822):
   * After user selects relative date option in Report_RelativeDates dialog:
   * 1. Loop through all report parameters (i = 0 to Parameters.Count - 1)
   * 2. For each Date parameter (excluding IsEntered/IsNotEntered/IsLike/IsNotLike)
   * 3. Match against the user's selection by DisplayName, Operator, and PredicateValue
   * 4. Update the parameter with the user's DatesRelative and Monthly flags
   *
   * ANGULAR IMPLEMENTATION:
   * Since date settings are chosen in the UI before this step, we apply the
   * setting uniformly to all date range parameters. For groups, we also update
   * each group item's date parameters to ensure consistency.
   */
  private applyDateSettingsToParameters(): void {
    if (!this.isUserReport()) return;
    const relative = this.dateSettings() === 'auto';

    // Update top-level report parameters
    this.dateRangeParameters().forEach((p) => {
      p.DatesRelative = relative;
      p.Monthly = false;
    });

    // For group reports, also update each group item's date parameters
    // Legacy: loops through Me.ReporTrackReport.Parameters.Item(i) and updates each
    if (this.reportType() === 'ReporTrack Group') {
      this.groupItemDefinitions().forEach((item) => {
        if (item.parameters) {
          item.parameters.forEach((p) => {
            const isDateRange = p.DataType === 'Date' && (p.Operator === 'Between' || p.Operator === 'NotBetween');
            if (isDateRange) {
              p.DatesRelative = relative;
              p.Monthly = false;
            }
          });
        }
      });
    }
  }

  /** Cleans parameter PredicateValues by removing entries with empty Name strings.
   * Server rejects parameters with empty PredicateValues like [{OID: 0, Name: ""}].
   * Either the values must be populated OR the PredicateValues array should be empty/undefined.
   */
  private cleanParameterPredicateValues(param: ReporTrackReportParameter): ReporTrackReportParameter {
    if (!param.PredicateValues || param.PredicateValues.length === 0) {
      return param;
    }

    const originalCount = param.PredicateValues.length;

    // Filter out entries with empty or whitespace-only Name values
    const filteredValues = param.PredicateValues.filter((pv) => {
      const name = pv.Name?.trim();
      return name && name.length > 0;
    });

    // If all values were empty, remove PredicateValues array entirely
    if (filteredValues.length === 0) {
      console.log(`[DEBUG] Removed empty PredicateValues from parameter "${param.DisplayName}"`);
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { PredicateValues: _removed, ...paramWithoutPredicateValues } = param;
      return paramWithoutPredicateValues as ReporTrackReportParameter;
    }

    // If some values were filtered out, log it
    if (filteredValues.length < originalCount) {
      console.log(
        `[DEBUG] Cleaned PredicateValues for "${param.DisplayName}": ${originalCount} → ${filteredValues.length}`
      );
    }

    // Return param with only non-empty values
    return {
      ...param,
      PredicateValues: filteredValues,
    };
  }

  /** Converts date string from API format to server-expected format.
   * API returns: "6/18/2026,7:08 AM" or "6/19/2026,5:26 AM"
   * Server expects: "6/18/2026 0708" or "6/19/2026 0526" (24-hour, no comma, no spaces)
   */
  private formatDateForServer(dateStr: string | undefined): string | undefined {
    if (!dateStr) return undefined;

    try {
      // Remove comma if present
      const cleaned = dateStr.replace(',', ' ');
      const parts = cleaned.split(' ');

      if (parts.length < 2) return dateStr; // No time part, return as-is

      const datePart = parts[0]; // "6/18/2026"
      const timePart = parts[1]; // "7:08"
      const ampm = parts[2]?.toUpperCase(); // "AM" or "PM"

      if (!timePart) return dateStr;

      // Parse time
      const [hourStr, minuteStr] = timePart.split(':');
      let hour = parseInt(hourStr, 10);
      const minute = minuteStr || '00';

      // Convert to 24-hour format
      if (ampm === 'PM' && hour !== 12) {
        hour += 12;
      } else if (ampm === 'AM' && hour === 12) {
        hour = 0;
      }

      // Format as HHMM (4 digits, no colon)
      const hourPadded = hour.toString().padStart(2, '0');
      const minutePadded = minute.padStart(2, '0');

      return `${datePart} ${hourPadded}${minutePadded}`;
    } catch (e) {
      console.warn('[WARN] Failed to format date:', dateStr, e);
      return dateStr; // Return original on error
    }
  }

  /** Legacy CheckParamsForDates() - Filters and validates date parameters that need
   * relative date checking. Returns date parameters that require user verification
   * for relative date settings.
   *
   * LEGACY BEHAVIOR (Report_ReporTrack.vb:3786-3839):
   * 1. Iterate through all report parameters
   * 2. Filter for Date type parameters
   * 3. Exclude operators: IsEntered, IsNotEntered, IsLike, IsNotLike
   * 4. If date parameters exist, show Report_RelativeDates dialog
   * 5. User selects whether to use relative dates or fixed dates
   * 6. Update report parameters with user's choice (DatesRelative flag)
   *
   * ANGULAR IMPLEMENTATION:
   * Since we have a dedicated date settings step in the UI, this function
   * primarily serves as a validation/filter. The actual UI for choosing
   * relative vs. fixed dates is handled by the date settings screen.
   */
  public checkParamsForDates(): ReporTrackReportParameter[] {
    const dateParams: ReporTrackReportParameter[] = [];

    if (!this.reportDefinition()) {
      return dateParams;
    }

    // Filter date parameters that need relative date checking
    this.reportParameters().forEach((param) => {
      // Only process Date type parameters
      if (param.DataType !== 'Date') {
        return;
      }

      // Exclude certain operators that don't use date ranges
      // Legacy: Not param.Operator = IsEntered/IsNotEntered/IsLike/IsNotLike
      const excludedOperators = ['IsEntered', 'IsNotEntered', 'IsLike', 'IsNotLike'];
      if (!param.Operator || excludedOperators.includes(param.Operator)) {
        return;
      }

      // Add to collection of date parameters
      dateParams.push(param);
    });

    return dateParams;
  }

  /** Legacy btnSchedule_Click / DataSaveNew() workflow validation.
   * Ensures all mandatory fields are filled before scheduling.
   *
   * LEGACY BEHAVIOR (Report_Schedule.vb:752-755, 1223-1277):
   * 1. Validate mandatory fields: datSchedule, timSchedule, Recipient
   * 2. Create recurrence pattern if not already created
   * 3. Build report name and user report name
   * 4. Collect recipient mail alert settings
   * 5. Call ReportRecurrenceSet with all parameters
   * 6. Return success/failure
   *
   * ANGULAR IMPLEMENTATION:
   * This validation is integrated into the existing onScheduleGraph() workflow.
   * The legacy checks are already present:
   * - settingsSubmitted marks touched fields
   * - isSettingsFormValid checks form validity
   * - recipients filter ensures at least one recipient
   * - buildScheduleRequest assembles the payload
   */
  private validateScheduleFields(): { valid: boolean; message?: string } {
    // Check date and time fields
    if (!this.startDateCtrl.value || !this.startTimeCtrl.value) {
      return {
        valid: false,
        message: 'You must make an entry in all the Mandatory fields',
      };
    }

    // Check recipients
    const validRecipients = this.recipients().filter((r) => r.id > 0);
    if (validRecipients.length === 0) {
      return {
        valid: false,
        message: 'You must make an entry in recipient field',
      };
    }

    // For user reports, validate date parameters if present
    if (this.isUserReport() && this.hasDateParameters()) {
      const dateParams = this.checkParamsForDates();
      if (dateParams.length === 0) {
        return {
          valid: false,
          message: 'No valid date parameters found for scheduling',
        };
      }
    }

    return { valid: true };
  }

  public onScheduleGraph(): void {
    this.settingsSubmitted.set(true);
    this.startDateCtrl.markAsTouched();
    this.startTimeCtrl.markAsTouched();
    if (!this.isSettingsFormValid() || this.isSaving()) return;

    // Legacy validation from DataSaveNew / btnSchedule_Click
    const validation = this.validateScheduleFields();
    if (!validation.valid) {
      if (validation.message) {
        this.toastService.genericToast('Validation Error', validation.message, 'error');
      }
      return;
    }

    const recipients = this.recipients().filter((r) => r.id > 0);

    this.isSaving.set(true);
    this.scheduledReportService
      .scheduleReport(this.buildScheduleRequest(recipients))
      .pipe(
        switchMap((recurrenceOID) => {
          // Step 1 complete (recurrence saved). For graph/profile, chain step 2 (insert indicator data).
          const graphPayload = this.graphPayload();
          if (this.scheduleType() === 'graph' && graphPayload) {
            return this.scheduledReportService
              .insertIndicatorGraphData(
                graphPayload,
                recurrenceOID,
                this.reportNameCtrl.value,
                'IndGraph',
                this.dateSettings() === 'auto'
              )
              .pipe(map(() => recurrenceOID)) as Observable<number>;
          }
          const profilePayload = this.profilePayload();
          if (this.scheduleType() === 'profile' && profilePayload) {
            return this.scheduledReportService
              .insertIndicatorProfileData(
                profilePayload,
                recurrenceOID,
                this.reportNameCtrl.value,
                'IndProfile',
                this.dateSettings() === 'auto'
              )
              .pipe(map(() => recurrenceOID)) as Observable<number>;
          }
          // User-report: return OID directly, will chain reporTrackReportStart next
          return of(recurrenceOID);
        }),
        switchMap((recurrenceOID) => {
          // Step 2 for user-reports: Call reporTrackReportStart and WAIT for completion
          // before closing sidebar. This prevents cancellation due to component destruction.
          if (this.isUserReport()) {
            return this.reporTrackReportStartAndWait(recurrenceOID).pipe(
              map(() => recurrenceOID) // Return recurrenceOID after completion
            );
          }
          return of(recurrenceOID);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (recurrenceOID) => {
          this.isSaving.set(false);
          const message = this.scheduleMessages[this.scheduleType()].success;
          this.toastService.genericToast(message, '', 'success');
          this.scheduled.emit(recurrenceOID);
          this.closeSidebar();
        },
        error: () => {
          this.isSaving.set(false);
          this.toastService.genericToast(
            'Schedule failed',
            'Unable to schedule the report. Please try again.',
            'error'
          );
        },
      });
  }

  /** Assembles the legacy DataSaveNew payload for the current schedule type. */
  private buildScheduleRequest(recipients: Recipient[]): ScheduleReportRequest {
    const reportName = this.reportNameCtrl.value;
    const base: ScheduleReportRequest = {
      reportName,
      userReportName: reportName,
      reportType: this.reportType(),
      startDate: this.serverDate() ? this.serverDate() : this.startDateCtrl.value,
      startTime: this.serverTime() ? this.serverTime() : this.startTimeCtrl.value,
      recipients: recipients.map((r) => ({ id: r.id, name: r.name, sendEmail: r.sendEmail })),
    };

    if (this.isUserReport()) {
      // ReporTrack report/document/group. Legacy Report_Schedule sends the Report_Type
      // enum name ("ReporTrack") as ReportType, NOT the descriptor "ReporTrack Document".
      // ReportName is the underlying report (group name for groups); the schedule keeps
      // the user report name. Selection criteria are applied at compile time (step 2).
      const isGroup = this.reportType() === 'ReporTrack Group';
      const underlyingName = isGroup
        ? this.groupName() || this.initialReportName()
        : this.reportDefinition()?.Name || this.initialReportName() || reportName;
      base.reportName = underlyingName;
      base.userReportName = this.initialReportName() || underlyingName;
      base.reportType = 'ReporTrack';
      if (isGroup) {
        base.reportGroup = true;
        base.groupReportNames = this.groupItemDefinitions().map((g) => g.reportName);
      }
      return base;
    }

    // Indicator graph/profile: one descriptor param row, mirroring legacy IndicatorReportName.
    const indicatorReportType = this.scheduleType() === 'profile' ? 'IndProfile' : 'IndGraph';
    base.reportType = indicatorReportType;
    const params: SchedReportParams = {
      OID: 0,
      ProductAccess: 'Credentialling',
      ReportName: reportName,
      ReportType: indicatorReportType,
      SubOID: 1,
      SessionID: this.authService.getSessionId(),
      UserOID: this.authService.getUser()?.OID,
      PatientOID: 0,
    };
    base.params = [params];
    return base;
  }

  /** Initiates report execution on the server and WAITS for all API calls to complete.
   * Returns an Observable that completes when all reporTrackReportStart calls finish.
   * This prevents cancellation when the sidebar closes.
   *
   * REQUIREMENT: Call reporTrackReportStart after reportRecurrenceSet for:
   * 1. Standard ReporTrack → 1 API call with full report definition
   * 2. ReporTrack Document (N documents) → N API calls (one per document with its data)
   * 3. ReporTrack Group (N members) → N API calls (one per member with its data)
   *
   * Uses forkJoin to wait for all parallel API calls to complete before continuing.
   */
  private reporTrackReportStartAndWait(recurrenceOID: number): Observable<void> {
    const type = this.reportType();
    const documents = this.documentResponses();
    const groupItems = this.groupItemDefinitions();

    // DOCUMENT REPORTS: Call API for each document
    if (type === 'ReporTrack Document' && documents && documents.length > 0) {
      const calls = documents
        .map((doc, index) => {
          const docPayload = this.buildReporTrackPayloadForDocument(doc);
          if (!docPayload) return null;
          return this.scheduleReportingService.reporTrackReportStart(docPayload, recurrenceOID).pipe(
            catchError((err: unknown) => {
              console.error(`[Document ${index + 1}/${documents.length}] ReporTrackReportStart failed:`, err);
              return of(null); // Continue even if one fails
            })
          );
        })
        .filter((obs): obs is Observable<unknown> => obs !== null);

      if (calls.length === 0) return of(void 0);
      return forkJoin(calls).pipe(map(() => void 0)) as Observable<void>;
    }

    // GROUP REPORTS: Call API for each group member
    if (type === 'ReporTrack Group' && groupItems && groupItems.length > 0) {
      const calls = groupItems
        .map((item, index) => {
          const memberPayload = this.buildReporTrackPayloadForGroupMember(item, index);
          if (!memberPayload) return null;
          return this.scheduleReportingService.reporTrackReportStart(memberPayload, recurrenceOID).pipe(
            catchError((err: unknown) => {
              console.error(`[Group Member ${index + 1}/${groupItems.length}] ReporTrackReportStart failed:`, err);
              return of(null); // Continue even if one fails
            })
          );
        })
        .filter((obs): obs is Observable<unknown> => obs !== null);

      if (calls.length === 0) return of(void 0);
      return forkJoin(calls).pipe(map(() => void 0)) as Observable<void>;
    }

    // STANDARD REPORTRACK: Single API call
    const reportPayload = this.buildReporTrackPayload();
    if (!reportPayload) return of(void 0);

    return this.scheduleReportingService.reporTrackReportStart(reportPayload, recurrenceOID).pipe(
      map(() => void 0),
      catchError((err: unknown) => {
        console.error('[Standard Report] ReporTrackReportStart failed:', err);
        return of(void 0); // Continue even if fails
      })
    ) as Observable<void>;
  }

  /** Makes the actual API call to reporTrackReportStart with error handling. */
  private callReporTrackReportStart(
    payload: ReporTrackReport,
    recurrenceOID: number,
    documentIndex: number,
    totalDocuments: number
  ): void {
    this.scheduleReportingService
      .reporTrackReportStart(payload, recurrenceOID)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          if (result.MessageError) {
            const docPrefix = totalDocuments > 1 ? `Document ${documentIndex + 1}/${totalDocuments}: ` : '';
            console.error(`${docPrefix}ReporTrackReportStart error:`, result.MessageError);
          }
        },
        error: (err) => {
          const docPrefix = totalDocuments > 1 ? `Document ${documentIndex + 1}/${totalDocuments}: ` : '';
          console.error(`${docPrefix}ReporTrackReportStart failed:`, err);
          // Non-blocking error - recurrence already saved
        },
      });
  }

  /** Constructs ReporTrackReport payload for a specific document in multi-document reports.
   *
   * LEGACY BEHAVIOR (Report_UserDocGroup.vb):
   * - Line 2341: mReporTrackReport = mReports(i)
   *   mReports[] contains FULL ReporTrackReport objects (already processed)
   * - Line 2342: mDocument = mDocuments(i)
   *   mDocuments[] contains ReporTrack_Document wrappers
   * - Line 2346: StartTransferOnServer() sends mReporTrackReport to API
   *
   * KEY INSIGHT: mReports[i] is the COMPLETE report definition with all properties.
   * The document wrapper (mDocuments[i]) provides additional metadata (functions, envelope settings)
   * but the core report structure comes from mReports[i].
   *
   * In Angular: documentResponses[] = [{Report: ReporTrackReport, Functions: [], ...}]
   * So doc.Report IS the equivalent of mReports[i] - it's already the full report object!
   */
  private buildReporTrackPayloadForDocument(doc: ReporTrackDocument): ReporTrackReport | null {
    if (!doc?.Report) return null;

    // Legacy: mReporTrackReport = mReports(i)
    // Angular: doc.Report already IS the complete ReporTrackReport object
    // We don't need to rebuild it - just clone and enhance it
    const reportDef = doc.Report;

    // Create payload - use spread operator to copy all properties, then override only what's needed
    // This ensures we don't miss any properties and don't send undefined complex objects
    const payload: ReporTrackReport = {
      ...reportDef,
      // Override: Remove potentially problematic undefined complex objects
      // Server expects null or omitted for optional complex types
      CreatedBy: reportDef.CreatedBy || undefined,
      UpdateBy: reportDef.UpdateBy || undefined,
      // Ensure arrays are never undefined
      DataSources: reportDef.DataSources || [],
      LinkInfo: reportDef.LinkInfo || [],
      ReportItems: reportDef.ReportItems || [],
      Parameters: reportDef.Parameters || [],
    };

    // Apply user-entered selection criteria (this is where prompt-for-values get filled in)
    payload.Parameters = this.buildParametersForDocument(doc);

    // CRITICAL FIX: Set PromptForValues to false and clean empty PredicateValues
    // The XML shows PromptForValues=false, and PredicateValues must not have empty strings
    payload.Parameters = payload.Parameters.map((param) => {
      const cleaned = this.cleanParameterPredicateValues(param);
      return {
        ...cleaned,
        PromptForValues: false, // Already prompted and filled - don't prompt again
      };
    });

    // CRITICAL FIX: Reset LockID to 0 for scheduled reports
    // Non-zero LockID causes cache errors (report appears locked)
    payload.LockID = 0;
    payload.LockMessage = undefined; // Remove LockMessage entirely

    // CRITICAL FIX: Format dates to match server expectations
    // API returns: "6/18/2026,7:08 AM" but server expects: "6/18/2026 0708"
    payload.DateCreated = this.formatDateForServer(payload.DateCreated);
    payload.LastUpdate = this.formatDateForServer(payload.LastUpdate);

    // Add document-specific metadata to Comments field for tracking
    const comments: string[] = [payload.Comments || ''];

    // Document function metadata - use cached payload (criteriaRef may be null during async)
    const cachedPayload = this.cachedSelectionCriteriaPayload();
    const selectedFunctionCode = cachedPayload?.documentFunction || '';
    if (selectedFunctionCode && doc.Functions) {
      const selectedFunction = doc.Functions.find((f) => f.FunctionCode === selectedFunctionCode);
      if (selectedFunction) {
        comments.push(`Function: ${selectedFunction.FunctionName || selectedFunctionCode}`);
      }
    }

    // Envelope/label settings
    if (doc.EnvelopeSize) {
      comments.push(`Envelope: ${doc.EnvelopeSize}`);
      if (doc.EnvelopeHeight && doc.EnvelopeWidth) {
        comments.push(`Dimensions: ${doc.EnvelopeWidth}" x ${doc.EnvelopeHeight}"`);
      }
    }

    // Update comments with document metadata
    payload.Comments = comments.filter((c) => c).join('\n');

    // Debug logging to identify 500 errors
    console.log('[DEBUG] Document Payload Summary:', {
      Name: payload.Name,
      OID: payload.OID,
      DataSourcesCount: payload.DataSources?.length || 0,
      LinkInfoCount: payload.LinkInfo?.length || 0,
      ReportItemsCount: payload.ReportItems?.length || 0,
      ParametersCount: payload.Parameters?.length || 0,
      ParametersWithPredicateValues: payload.Parameters?.filter((p) => p.PredicateValues && p.PredicateValues.length > 0)
        .length,
      HasCreatedBy: !!payload.CreatedBy,
      HasUpdateBy: !!payload.UpdateBy,
    });

    // Log ALL parameters in the final payload
    console.log('[DEBUG] Final Payload Parameters:');
    payload.Parameters?.forEach((param, index) => {
      console.log(`  [${index}] ${param.DisplayName} (${param.Operator}):`, {
        OID: param.OID,
        DataType: param.DataType,
        PromptForValues: param.PromptForValues,
        hasPredicateValues: !!(param.PredicateValues && param.PredicateValues.length > 0),
        predicateValuesCount: param.PredicateValues?.length || 0,
        predicateValues: param.PredicateValues,
      });
    });

    return payload;
  }

  /** Builds parameters with selection criteria for a specific document.
   *
   * When the user chose episodes (Record Selection unchecked), this replicates legacy
   * VB SetDataSource: creates an InList parameter whose PredicateValues contain each
   * episode OID, and strips any PromptForValues parameters (they become irrelevant).
   */
  private buildParametersForDocument(doc: ReporTrackDocument): ReporTrackReportParameter[] {
    const builtPayload = this.cachedSelectionCriteriaPayload();

    // If no cached payload, fall back to document's original parameters
    if (!builtPayload || (builtPayload.parameters?.length === 0 && builtPayload.predefined?.length === 0)) {
      const originalParams = doc.Report?.Parameters || [];

      // Even without user criteria, if episodes were selected (not Record Selection),
      // build the InList param from episodes
      if (builtPayload && !builtPayload.recordSelection && builtPayload.selectedEpisodes?.length) {
        return this.buildEpisodeInListParams(doc, builtPayload.selectedEpisodes, builtPayload.documentFunction);
      }

      return originalParams.map((param) => {
        const cleaned = this.cleanParameterPredicateValues(param);
        return { ...cleaned, PromptForValues: false };
      });
    }

    // When NOT using Record Selection and episodes are selected, build InList from episodes
    // This is the equivalent of VB's SetDataSource + StripAskParams
    if (!builtPayload.recordSelection && builtPayload.selectedEpisodes?.length) {
      return this.buildEpisodeInListParams(doc, builtPayload.selectedEpisodes, builtPayload.documentFunction);
    }

    // Record Selection path: merge user-entered criteria with predefined parameters
    const mergedParams = [...(builtPayload.parameters || []), ...(builtPayload.predefined || [])];
    return mergedParams;
  }

  /**
   * Builds an InList parameter from selected episodes - equivalent of VB SetDataSource.
   *
   * Legacy VB logic (lines 1140-1167 of UserRptProcessing.vb):
   * 1. Find the PrimaryKey field from the document function's DataSource
   * 2. Create a parameter with Operator=InList, PromptForValues=false
   * 3. For each chosen patient/episode, add EpisodeOID to PredicateValues
   * 4. For PCE/PVR functions, use DictTerm.OID instead of DictTerm.Name
   */
  private buildEpisodeInListParams(
    doc: ReporTrackDocument,
    episodes: SelectionCriteriaEpisode[],
    functionCode?: string
  ): ReporTrackReportParameter[] {
    if (!episodes || episodes.length === 0) return doc.Report?.Parameters || [];

    const isPCEorPVR = functionCode === 'PCE' || functionCode === 'PVR';

    // Build PredicateValues from selected episodes
    const predicateValues: DictTerm[] = episodes.map((ep) => {
      const episodeOID = ep.episodeOID || ep.encounterOID || 0;
      if (isPCEorPVR) {
        return { OID: episodeOID, Name: '' };
      }
      return { OID: 0, Name: episodeOID.toString() };
    });

    // Build ChosenPatients array for the parameter
    const chosenPatients: ReportChosenPatient[] = episodes.map((ep) => ({
      PatientOID: ep.patientOID || 0,
      EncounterOID: ep.encounterOID || 0,
      EpisodeOID: ep.episodeOID || 0,
    }));

    // Find primary key field name from document function's data source
    const functions = doc.Functions || [];
    const docFunc = functions.find((f) => f.FunctionCode === functionCode) || functions[0];
    const primaryDataSource = docFunc?.PrimaryDataSource || '';

    // Create the InList parameter (equivalent of VB SetDataSource)
    const episodeParam: ReporTrackReportParameter = {
      DisplayName: primaryDataSource || 'Episode Selection',
      Operator: 'InList',
      ParameterType: 'Data',
      PromptForValues: false,
      PredicateValues: predicateValues,
      ChosenPatients: chosenPatients,
      DataSourceFields: primaryDataSource ? [primaryDataSource] : [],
    };

    return [episodeParam];
  }

  /** Constructs ReporTrackReport payload for a specific group member.
   *
   * GROUP MEMBER DATA LIMITATION:
   * GroupItemDefinition only contains: {reportOID, reportName, parameters, functionCode}
   * It does NOT contain the full report structure (DataSources, LinkInfo, ReportItems, etc.)
   *
   * SOLUTION:
   * Send minimal payload with OID and parameters. The server will:
   * 1. Load the full report definition using reportOID
   * 2. Apply the provided parameters (selection criteria)
   * 3. Execute the report compilation
   *
   * This matches how the legacy system handles group reports - the server has access
   * to the full report definitions in the database.
   */
  private buildReporTrackPayloadForGroupMember(item: GroupItemDefinition, index: number): ReporTrackReport | null {
    if (!item) return null;

    // Build selection criteria parameters for this group member
    // Use cached payload instead of querying component
    const builtPayload = this.cachedSelectionCriteriaPayload();
    let parameters: ReporTrackReportParameter[] = item.parameters || [];

    console.log(`[DEBUG] Group Member ${index} - Initial parameters:`, {
      count: parameters.length,
      withPredicateValues: parameters.filter((p) => p.PredicateValues && p.PredicateValues.length > 0).length,
    });

    if (builtPayload) {
      console.log(`[DEBUG] Group Member ${index} - cached payload:`, {
        hasGroupItems: !!builtPayload?.groupItems,
        groupItemsCount: builtPayload?.groupItems?.length || 0,
        targetIndex: index,
      });

      if (builtPayload.groupItems && builtPayload.groupItems[index]) {
        // Use the built parameters for this specific group item
        const groupItem = builtPayload.groupItems[index];
        parameters = [...(groupItem.parameters || []), ...(groupItem.predefined || [])];

        console.log(`[DEBUG] Group Member ${index} - After merge:`, {
          count: parameters.length,
          withPredicateValues: parameters.filter((p) => p.PredicateValues && p.PredicateValues.length > 0).length,
          sampleParameter: parameters[0],
        });
      }
    } else {
      console.log(`[DEBUG] Group Member ${index} - No cached payload available`);
    }

    // CRITICAL FIX: Set PromptForValues to false and clean empty PredicateValues
    parameters = parameters.map((param) => {
      const cleaned = this.cleanParameterPredicateValues(param);
      return {
        ...cleaned,
        PromptForValues: false, // Already prompted and filled
      };
    });

    // Create minimal payload - server will load full definition using OID
    const payload: ReporTrackReport = {
      Name: item.reportName,
      OID: item.reportOID,
      Parameters: parameters,
      LockID: 0, // CRITICAL: Reset to 0 for scheduled reports

      // Include group metadata in comments
      Comments: `Group Member ${index + 1} of ${this.groupItemDefinitions().length}\nGroup: ${this.groupName()}`,

      // Function code if specified
      FriendlyName: item.functionCode ? `Function: ${item.functionCode}` : undefined,

      // Minimal required fields - server will populate from database
      ReportStyle: 0,
      DataFont: 'Arial',
      DataFontSize: 10,
      DataFontStyle: 0,
      DataFontColor: 0,
      LabelFont: 'Arial',
      LabelFontSize: 10,
      LabelFontStyle: 0,
      LabelFontColor: 0,
      MarginTop: 0.5,
      MarginBottom: 0.5,
      MarginLeft: 0.5,
      MarginRight: 0.5,
      LineSpacing: 1,
      PageWidth: 8.5,
      PageLength: 11,
      Landscape: false,

      // Server will load these from database using OID
      DataSources: [],
      LinkInfo: [],
      ReportItems: [],
    };

    // Debug logging to identify 500 errors
    console.log('[DEBUG] Group Member Payload:', {
      Name: payload.Name,
      OID: payload.OID,
      ParametersCount: payload.Parameters?.length || 0,
      Comments: payload.Comments,
    });

    return payload;
  }

  /** Constructs the ReporTrackReport payload for the three user-report types:
   * 1. ReporTrack (single report)
   * 2. ReporTrack Document (document/mail merge)
   * 3. ReporTrack Group (multi-report batch)
   */
  private buildReporTrackPayload(): ReporTrackReport | null {
    const type = this.reportType();
    const reportDef = this.reportDefinition();

    // Base payload structure
    const payload: ReporTrackReport = {
      Name: reportDef?.Name || this.initialReportName(),
      OID: reportDef?.OID || 0,
      FriendlyName: reportDef?.FriendlyName || '',
      Tracer: reportDef?.Tracer || '',
      Comments: reportDef?.Comments || '',
      ReportStyle: reportDef?.ReportStyle || 0,
      // Styling
      DataFont: reportDef?.DataFont || 'Arial',
      DataFontSize: reportDef?.DataFontSize || 10,
      DataFontStyle: reportDef?.DataFontStyle || 0,
      DataFontColor: reportDef?.DataFontColor || 0,
      LabelFont: reportDef?.LabelFont || 'Arial',
      LabelFontSize: reportDef?.LabelFontSize || 10,
      LabelFontStyle: reportDef?.LabelFontStyle || 0,
      LabelFontColor: reportDef?.LabelFontColor || 0,
      // Margins and layout
      MarginTop: reportDef?.MarginTop || 0.5,
      MarginBottom: reportDef?.MarginBottom || 0.5,
      MarginLeft: reportDef?.MarginLeft || 0.5,
      MarginRight: reportDef?.MarginRight || 0.5,
      LineSpacing: reportDef?.LineSpacing || 1,
      PageWidth: reportDef?.PageWidth || 8.5,
      PageLength: reportDef?.PageLength || 11,
      Landscape: reportDef?.Landscape || false,
      // Data configuration
      DataSources: reportDef?.DataSources || [],
      LinkInfo: reportDef?.LinkInfo || [],
      ReportItems: reportDef?.ReportItems || [],
    };

    // Apply selection criteria from the criteria step
    payload.Parameters = this.buildParametersWithCriteria();

    // CRITICAL FIX: Set PromptForValues to false, clean empty PredicateValues, and reset LockID
    payload.Parameters = payload.Parameters.map((param) => {
      const cleaned = this.cleanParameterPredicateValues(param);
      return {
        ...cleaned,
        PromptForValues: false, // Already prompted and filled
      };
    });
    payload.LockID = 0; // Reset to 0 for scheduled reports
    payload.LockMessage = undefined; // Remove LockMessage

    // Type-specific handling
    if (type === 'ReporTrack Document') {
      return this.buildDocumentPayload(payload);
    } else if (type === 'ReporTrack Group') {
      return this.buildGroupPayload(payload);
    } else {
      // Standard ReporTrack report
      return payload;
    }
  }

  /** Builds parameters array with user-entered selection criteria applied. */
  private buildParametersWithCriteria(): ReporTrackReportParameter[] {
    // Use cached payload instead of querying component
    const builtPayload = this.cachedSelectionCriteriaPayload();

    // If no cached payload OR cached payload is empty, fall back to original report parameters
    if (!builtPayload || (builtPayload.parameters?.length === 0 && builtPayload.predefined?.length === 0)) {
      // No criteria step shown OR no prompt-for-values parameters - return parameters as-is
      console.log('[DEBUG] buildParametersWithCriteria - No cached payload or empty, using reportParameters');
      const params = this.reportParameters() || [];
      console.log('[DEBUG] Returning original parameters:', {
        count: params.length,
        withPredicateValues: params.filter((p) => p.PredicateValues && p.PredicateValues.length > 0).length,
        sampleParam: params[0],
      });

      // Mark PromptForValues as false and clean empty PredicateValues
      return params.map((param) => {
        const cleaned = this.cleanParameterPredicateValues(param);
        return {
          ...cleaned,
          PromptForValues: false,
        };
      });
    }

    console.log('[DEBUG] buildParametersWithCriteria - builtPayload:', {
      hasParameters: !!builtPayload.parameters,
      parametersCount: builtPayload.parameters?.length || 0,
      hasPredefined: !!builtPayload.predefined,
      predefinedCount: builtPayload.predefined?.length || 0,
      hasGroupItems: !!builtPayload.groupItems,
      groupItemsCount: builtPayload.groupItems?.length || 0,
    });

    // For single reports, use parameters directly
    // For groups, merge all group item parameters
    if (builtPayload.groupItems && builtPayload.groupItems.length > 0) {
      // Group: combine predefined params from all items
      const allParams: ReporTrackReportParameter[] = [];
      builtPayload.groupItems.forEach((item) => {
        if (item.parameters) allParams.push(...item.parameters);
        if (item.predefined) allParams.push(...item.predefined);
      });
      console.log('[DEBUG] Group parameters merged:', {
        count: allParams.length,
        withPredicateValues: allParams.filter((p) => p.PredicateValues && p.PredicateValues.length > 0).length,
      });
      return allParams;
    } else {
      // Single report: merge parameters and predefined
      const merged = [...(builtPayload.parameters || []), ...(builtPayload.predefined || [])];
      console.log('[DEBUG] Single report parameters merged:', {
        count: merged.length,
        withPredicateValues: merged.filter((p) => p.PredicateValues && p.PredicateValues.length > 0).length,
        sampleParam: merged[0],
      });
      return merged;
    }
  }

  /** Enhances payload with ReporTrack Document-specific properties. */
  private buildDocumentPayload(base: ReporTrackReport): ReporTrackReport {
    const documents = this.documentResponses();
    if (!documents || documents.length === 0) return base;

    const doc = documents[0];

    // Use cached payload for function code (criteriaRef may be null during async)
    const builtPayload = this.cachedSelectionCriteriaPayload();
    const selectedFunctionCode = builtPayload?.documentFunction || '';

    const functions = doc.Functions || [];
    const selectedFunction = functions.find((f) => f.FunctionCode === selectedFunctionCode);

    if (selectedFunction) {
      base.Comments = `${base.Comments || ''}\nFunction: ${selectedFunction.FunctionName || selectedFunctionCode}`;
    }

    if (doc.EnvelopeSize) {
      base.Comments = `${base.Comments || ''}\nEnvelope: ${doc.EnvelopeSize}`;
    }

    return base;
  }

  /** Enhances payload for ReporTrack Group (multi-member) reports. */
  private buildGroupPayload(base: ReporTrackReport): ReporTrackReport {
    const groupItems = this.groupItemDefinitions();
    if (!groupItems || groupItems.length === 0) return base;

    // Group reports process multiple report definitions as a batch
    // The base payload represents the "container" - actual reports are in groupItems
    base.Comments = `${base.Comments || ''}\nGroup Report: ${groupItems.length} members`;

    // Group name stored separately
    base.FriendlyName = this.groupName() || base.FriendlyName;

    // Each group item's parameters are already merged in buildParametersWithCriteria
    // The server will iterate over group members and apply their respective criteria

    return base;
  }
}
