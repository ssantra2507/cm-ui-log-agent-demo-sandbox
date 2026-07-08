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
import { ReportType } from 'src/cm-core/modal/dictlookup/generate-document-dictlookup/generate-document-dictlookup.component';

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
  public payloadLoading = input<boolean>(false);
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
    const excludedOperators = new Set(['IsEntered', 'IsNotEntered', 'IsLike', 'IsNotLike']);
    const isDateParam = (p: ReporTrackReportParameter) =>
      p.DataType === 'Date' && !!p.Operator && !excludedOperators.has(p.Operator);
    const topLevel = this.reportParameters().filter(isDateParam);
    if (topLevel.length) return topLevel;
    return this.groupItemDefinitions().flatMap((d) => (d.parameters ?? []).filter(isDateParam));
  });
  // For document groups: date params per report item so the UI can render per-report sections
  // with independent settings, keyed by composite "reportOID:paramKey".
  public groupDateParams = computed<
    Array<{ reportName: string; reportOID: number; params: ReporTrackReportParameter[] }>
  >(() => {
    if (this.reportType() !== 'ReporTrack Group') return [];
    const excludedOperators = new Set(['IsEntered', 'IsNotEntered', 'IsLike', 'IsNotLike']);
    return this.groupItemDefinitions()
      .map((d) => ({
        reportName: d.reportName,
        reportOID: d.reportOID,
        params: (d.parameters ?? []).filter(
          (p) => p.DataType === 'Date' && !!p.Operator && !excludedOperators.has(p.Operator)
        ),
      }))
      .filter((g) => g.params.length > 0);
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
  private cachedCriteriaSnapshot = signal<SelectionCriteriaSnapshot | null>(null);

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
  public dateSettings = signal<'keep' | 'auto' | 'monthly'>('keep');
  public dateSettingsMap = signal<Record<string, 'keep' | 'auto' | 'monthly'>>({});
  public expandedParamKeys = signal<Set<string>>(new Set());
  // User-entered "Last N days" value per param, keyed by paramKey/groupParamKey. Blank until
  // typed — no longer auto-calculated from the selection-criteria date range.
  public lastDaysMap = signal<Record<string, number | null>>({});

  public paramKey(p: ReporTrackReportParameter): string {
    return String(p.OID ?? p.DisplayName ?? '');
  }

  public getDateSetting(p: ReporTrackReportParameter): 'keep' | 'auto' | 'monthly' {
    return this.dateSettingsMap()[this.paramKey(p)] ?? 'keep';
  }

  public setDateSetting(p: ReporTrackReportParameter, value: 'keep' | 'auto' | 'monthly'): void {
    this.dateSettingsMap.update((m) => ({ ...m, [this.paramKey(p)]: value }));
  }

  public groupParamKey(reportOID: number, p: ReporTrackReportParameter): string {
    return `${reportOID}:${this.paramKey(p)}`;
  }

  public getGroupDateSetting(reportOID: number, p: ReporTrackReportParameter): 'keep' | 'auto' | 'monthly' {
    return this.dateSettingsMap()[this.groupParamKey(reportOID, p)] ?? 'keep';
  }

  public setGroupDateSetting(
    reportOID: number,
    p: ReporTrackReportParameter,
    value: 'keep' | 'auto' | 'monthly'
  ): void {
    this.dateSettingsMap.update((m) => ({ ...m, [this.groupParamKey(reportOID, p)]: value }));
  }

  public toggleParamAccordion(key: string): void {
    this.expandedParamKeys.update((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  public isParamExpanded(key: string): boolean {
    return this.expandedParamKeys().has(key);
  }

  // Mirrors DateComponent.minDate (1/2/1800) — caps "Last N days" so the calculated start date can't go earlier.
  public getMaxLastDays(): number {
    const minDate = new Date(1800, 0, 2);
    return Math.floor((Date.now() - minDate.getTime()) / 86400000);
  }

  public getLastDaysValue(key: string): number | null {
    return this.lastDaysMap()[key] ?? null;
  }

  public setLastDaysValue(key: string, value: number | null): void {
    this.lastDaysMap.update((m) => ({ ...m, [key]: value }));
  }

  public isLastDaysMissing(key: string, active: boolean): boolean {
    return active && this.getLastDaysValue(key) == null;
  }
  // Calculated from the report's date range (first day of startMonth to last day of endMonth).
  // Mirrors the legacy "Relative" checkbox behavior — the run engine offsets by this many days.
  public calculatedLastDays = computed(() => {
    const start = this.parsedStartMonth();
    const end = this.parsedEndMonth();
    if (!start || !end) return 0;
    const startDate = new Date(start.year, start.month - 1, 1);
    const endDate = new Date(end.year, end.month, 0); // day 0 of next month = last day of end month
    return Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
  });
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

  public generalSubmitted = signal(false);
  public settingsSubmitted = signal(false);
  public criteriaSubmitted = signal(false);
  public setupRecurrence = signal(false);
  public recipients = signal<Recipient[]>([]);
  public validRecipients = computed(() => this.recipients().filter((r) => r.id > 0));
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
  // All date params' entered ranges, keyed by paramKey — populated alongside enteredDateRange.
  private capturedDateRangesMap = signal<Map<string, { start: string; end: string }>>(new Map());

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
    this.dateSettingsMap.set({});
    this.expandedParamKeys.set(new Set());
    this.generalSubmitted.set(false);
    this.settingsSubmitted.set(false);
    this.criteriaSubmitted.set(false);
    this.setupRecurrence.set(false);
    this.recipients.set([]);
    this.recipientsHaveBeenSet.set(false);
    this.enteredDateRange.set(null);
    this.capturedDateRangesMap.set(new Map());
    this.currentView.set('general');
    this.entryRedirectDone = false;
    this.cachedSelectionCriteriaPayload.set(null);
    this.cachedCriteriaSnapshot.set(null);
  }

  public getStateForStorage(): ScheduleReportState {
    return {
      reportName: this.reportNameCtrl.value,
      startDate: this.startDateCtrl.value,
      startTime: this.startTimeCtrl.value,
      dateSettings: this.dateSettings(),
      dateSettingsMap: this.dateSettingsMap(),
      capturedDateRangesMap: Object.fromEntries(this.capturedDateRangesMap()),
      recipients: this.recipients(),
      recipientsInitialized: this.recipientsHaveBeenSet(),
      setupRecurrence: this.setupRecurrence(),
      currentView: this.currentView(),
      generalSubmitted: this.generalSubmitted(),
      settingsSubmitted: this.settingsSubmitted(),
      criteriaSubmitted: this.criteriaSubmitted(),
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
    if (state.dateSettingsMap) this.dateSettingsMap.set(state.dateSettingsMap);
    if (state.capturedDateRangesMap) this.capturedDateRangesMap.set(new Map(Object.entries(state.capturedDateRangesMap)));
    this.recipients.set(state.recipients ?? []);
    this.recipientsHaveBeenSet.set(state.recipientsInitialized ?? false);
    this.setupRecurrence.set(state.setupRecurrence ?? false);
    this.currentView.set(state.currentView ?? 'general');
    this.entryRedirectDone = true;
    this.generalSubmitted.set(state.generalSubmitted ?? false);
    this.settingsSubmitted.set(state.settingsSubmitted ?? false);
    this.criteriaSubmitted.set(state.criteriaSubmitted ?? false);
  }

  private hasMissingLastDays(): boolean {
    if (this.reportType() === 'ReporTrack Group' && this.groupDateParams().length > 0) {
      return this.groupDateParams().some((group) =>
        group.params.some((param) =>
          this.isLastDaysMissing(this.groupParamKey(group.reportOID, param), this.getGroupDateSetting(group.reportOID, param) === 'auto')
        )
      );
    }
    return this.dateRangeParameters().some((param) =>
      this.isLastDaysMissing(this.paramKey(param), this.getDateSetting(param) === 'auto')
    );
  }

  public onScheduleSettings(): void {
    if (this.payloadLoading()) return;
    this.generalSubmitted.set(true);
    this.reportNameCtrl.markAsTouched();
    if (!this.isScheduleFormValid() || this.hasMissingLastDays()) return;

    if (!this.cachedSelectionCriteriaPayload()) {
      const criteriaRef = this.selectionCriteriaRef();
      if (criteriaRef) {
        const payload = criteriaRef.buildPayload();
        this.cachedSelectionCriteriaPayload.set(payload);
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
    const criteriaRef = this.selectionCriteriaRef();
    if (criteriaRef) {
      const payload = criteriaRef.buildPayload();
      this.cachedSelectionCriteriaPayload.set(payload);
      this.cachedCriteriaSnapshot.set(criteriaRef.buildSnapshot());
    }

    this.criteriaSubmitted.set(true);
    if (!this.selectionCriteriaRef()?.isValid()) return;
    this.captureEnteredDateRange();
    this.currentView.set(this.hasDateParameters() ? 'general' : 'settings');
  }

  public buildCriteriaSnapshot(): SelectionCriteriaSnapshot | null {
    return this.selectionCriteriaRef()?.buildSnapshot() ?? this.cachedCriteriaSnapshot();
  }

  /** Pull entered date ranges from the criteria payload for ALL date params. */
  private captureEnteredDateRange(): void {
    const payload = this.selectionCriteriaRef()?.buildPayload();
    const topParams = payload?.parameters?.length ? payload.parameters : null;
    const allBuilt = topParams ?? payload?.groupItems?.flatMap((g) => g.parameters ?? []) ?? [];
    const rangesMap = new Map<string, { start: string; end: string }>();
    this.dateRangeParameters().forEach((param) => {
      const built = allBuilt.find((p) => (p.OID ?? p.DisplayName) === (param.OID ?? param.DisplayName));
      const start = built?.PredicateValues?.[0]?.Name ?? '';
      const end = built?.PredicateValues?.[1]?.Name ?? '';
      if (start || end) rangesMap.set(this.paramKey(param), { start, end });
    });
    this.capturedDateRangesMap.set(rangesMap);
    // Keep enteredDateRange in sync for the first param (feeds monthRangeLabel/Count).
    const first = this.reportDateParam();
    if (first) {
      const firstCaptured = rangesMap.get(this.paramKey(first));
      if (firstCaptured) this.enteredDateRange.set(firstCaptured);
    }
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

  public onDateSettingsChange(value: 'keep' | 'auto' | 'monthly'): void {
    this.dateSettings.set(value);
  }

  public onRecipientsChanged(recipients: Recipient[]): void {
    this.recipients.set(recipients);
    this.recipientsHaveBeenSet.set(true);
  }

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

  private cloneReportDefinition(reportDef: ReporTrackReport): ReporTrackReport {
    // Build OID remap for ReportItems (old DB OID → new sequential OID)
    const itemOidMap = new Map<number, number>();
    (reportDef.ReportItems || []).forEach((item, i) => {
      if (item.OID) itemOidMap.set(item.OID, i + 1);
    });

    return {
      AssociatedViewName: reportDef.AssociatedViewName || '',
      Comments: reportDef.Comments || '',
      CreatedBy: reportDef.CreatedBy ? { OID: reportDef.CreatedBy.OID, Name: reportDef.CreatedBy.Name } : undefined,
      DataFont: reportDef.DataFont,
      DataFontSize: reportDef.DataFontSize,
      DataFontStyle: reportDef.DataFontStyle,
      DataFontColor: reportDef.DataFontColor,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      DataSources: (reportDef.DataSources || []).map(
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        ({ Fields, ChildDataSources, SQLMultiTable, ReferencesFacility, ...ds }) => ({
          ...ds,
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          ChildDataSources: ChildDataSources?.map(
            // eslint-disable-next-line @typescript-eslint/no-unused-vars
            ({ Fields: _f, SQLMultiTable: _s, ReferencesFacility: _r, ...child }) => child
          ),
        })
      ),
      DateCreated: this.formatDateForCache(reportDef.DateCreated),
      FriendlyName: reportDef.FriendlyName || '',
      HorizontalFieldPadding: reportDef.HorizontalFieldPadding,
      HTMLTabularCellBorders: reportDef.HTMLTabularCellBorders,
      HTMLTabularHeaderColor: reportDef.HTMLTabularHeaderColor,
      HTMLTabularFooterColor: reportDef.HTMLTabularFooterColor,
      HTMLWSRecordDivider: reportDef.HTMLWSRecordDivider,
      LabelFont: reportDef.LabelFont,
      LabelFontSize: reportDef.LabelFontSize,
      LabelFontStyle: reportDef.LabelFontStyle,
      LabelFontColor: reportDef.LabelFontColor,
      Landscape: reportDef.Landscape,
      LastUpdate: this.formatDateForCache(reportDef.LastUpdate),
      LineSpacing: reportDef.LineSpacing,
      LinkInfo: reportDef.LinkInfo || [],
      MarginTop: reportDef.MarginTop,
      MarginBottom: reportDef.MarginBottom,
      MarginLeft: reportDef.MarginLeft,
      MarginRight: reportDef.MarginRight,
      Name: reportDef.Name,
      OID: reportDef.OID,
      LockID: 0,
      PageLength: reportDef.PageLength,
      PageWidth: reportDef.PageWidth,
      // Renumber Parameters with sequential 1-based OIDs (VB reverse ConvertReport behavior)
      Parameters: (reportDef.Parameters || []).map((param, i) => ({
        OID: i + 1,
        ParameterType: param.ParameterType,
        DisplayName: param.DisplayName,
        DataSourceFields: param.DataSourceFields,
        DatesRelative: param.DatesRelative,
        Monthly: param.Monthly,
        IndAllFacilities: param.IndAllFacilities,
        Operator: param.Operator,
        PredicateValues: param.PredicateValues,
        ChosenPatients: param.ChosenPatients,
        LogicalJoin: param.LogicalJoin,
        ContainerParameterOID: param.ContainerParameterOID,
        PromptForValues: param.PromptForValues,
        PredicateValuesIsCode: param.PredicateValuesIsCode,
        Mandatory: param.Mandatory,
        DisplayInSelCritSpFld: param.DisplayInSelCritSpFld,
        RightClickCode: param.RightClickCode || '',
        RightClickSourceSchemaTable: param.RightClickSourceSchemaTable || '',
        FormulaOID: param.FormulaOID,
        TimeAsText: param.TimeAsText,
        IndexedString: param.IndexedString,
        HasMethod: param.HasMethod,
        HasCollection: param.HasCollection,
      })),
      PreserveManualLinking: reportDef.PreserveManualLinking,
      PreviewSampleSize: reportDef.PreviewSampleSize,
      // Renumber ReportItems with sequential 1-based OIDs and remap cross-references
      ReportItems: (reportDef.ReportItems || []).map((item, i) => ({
        OID: i + 1,
        CustomFormats: item.CustomFormats,
        DisplayName: item.DisplayName,
        Visible: item.Visible,
        X: item.X,
        Y: item.Y,
        Width: item.Width,
        HasCollection: item.HasCollection,
        HasMethod: item.HasMethod,
        Height: item.Height,
        WordWrap: item.WordWrap,
        SuppressDuplicates: item.SuppressDuplicates,
        OrderBy: item.OrderBy,
        DisplayOnFirstPageOnly: item.DisplayOnFirstPageOnly,
        DisplayOnLastPageOnly: item.DisplayOnLastPageOnly,
        AssociatedReportItemOID: item.AssociatedReportItemOID ? itemOidMap.get(item.AssociatedReportItemOID) || 0 : 0,
        Justification: item.Justification,
        ExcelDataType: item.ExcelDataType,
        SpecialFormatCode: item.SpecialFormatCode || '',
        Font: item.Font,
        FontSize: item.FontSize,
        FontStyle: item.FontStyle,
        FontColor: item.FontColor,
        Type: item.Type,
        SourceData: item.SourceData,
        RightClickCode: item.RightClickCode || '',
        RightClickSourceSchemaTable: item.RightClickSourceSchemaTable || '',
        ContainerReportItemOID: item.ContainerReportItemOID ? itemOidMap.get(item.ContainerReportItemOID) || 0 : 0,
        SectionName: item.SectionName,
        OrderPrecedence: item.OrderPrecedence,
        GroupTotalType: item.GroupTotalType,
        ItemID: item.ItemID,
        DataType: item.DataType,
        FormulaOID: item.FormulaOID,
        TimeAsText: item.TimeAsText,
        SortAsYYNbr: item.SortAsYYNbr,
        YYNbrFormat: item.YYNbrFormat,
      })),
      ReportStyle: reportDef.ReportStyle,
      SuppressDetails: reportDef.SuppressDetails,
      Tracer: reportDef.Tracer || '',
      UpdateBy: reportDef.UpdateBy ? { OID: reportDef.UpdateBy.OID, Name: reportDef.UpdateBy.Name } : undefined,
      IsProtected: reportDef.IsProtected,
      ProtectPassword: reportDef.ProtectPassword || '',
      SeekerSaveDocWithChecklist: reportDef.SeekerSaveDocWithChecklist,
    };
  }

  /** Converts date string from API GET format to the format VB's ConvertReport sends.
   * API returns: "6/18/2026,7:08 AM" — VB sends: "6/18/2026 0708" (M/d/yyyy HHmm).
   */
  private formatDateForCache(dateStr: string | undefined): string | undefined {
    if (!dateStr) return undefined;
    if (/^\d{1,2}\/\d{1,2}\/\d{4} \d{4}$/.test(dateStr)) return dateStr;
    try {
      const cleaned = dateStr.replace(',', ' ').trim();
      const parts = cleaned.split(/\s+/);
      if (parts.length < 2) return dateStr;
      const datePart = parts[0];
      const timePart = parts[1];
      const ampm = parts[2]?.toUpperCase();
      if (!timePart || !timePart.includes(':')) return dateStr;
      const [hourStr, minuteStr] = timePart.split(':');
      let hour = parseInt(hourStr, 10);
      const minute = minuteStr || '00';
      if (ampm === 'PM' && hour !== 12) hour += 12;
      else if (ampm === 'AM' && hour === 12) hour = 0;
      return `${datePart} ${hour.toString().padStart(2, '0')}${minute.padStart(2, '0')}`;
    } catch {
      return dateStr;
    }
  }

  private convertParameters(params: ReporTrackReportParameter[]): ReporTrackReportParameter[] {
    const applyRelative = this.isUserReport() && this.dateSettings() === 'auto';
    return params.map((param, i) => {
      const cleaned = this.cleanParameterPredicateValues(param);
      const isDateRange =
        cleaned.DataType === 'Date' && (cleaned.Operator === 'Between' || cleaned.Operator === 'NotBetween');
      return {
        OID: i + 1,
        ParameterType: cleaned.ParameterType,
        DisplayName: cleaned.DisplayName,
        DataSourceFields: cleaned.DataSourceFields,
        DatesRelative: isDateRange && applyRelative ? true : cleaned.DatesRelative,
        Monthly: isDateRange && applyRelative ? false : cleaned.Monthly,
        IndAllFacilities: cleaned.IndAllFacilities,
        Operator: cleaned.Operator,
        PredicateValues: cleaned.PredicateValues,
        ChosenPatients: cleaned.ChosenPatients,
        LogicalJoin: cleaned.LogicalJoin,
        ContainerParameterOID: cleaned.ContainerParameterOID,
        PromptForValues: false,
        PredicateValuesIsCode: cleaned.PredicateValuesIsCode,
        Mandatory: cleaned.Mandatory,
        DisplayInSelCritSpFld: cleaned.DisplayInSelCritSpFld,
        RightClickCode: cleaned.RightClickCode || '',
        RightClickSourceSchemaTable: cleaned.RightClickSourceSchemaTable || '',
        FormulaOID: cleaned.FormulaOID,
        TimeAsText: cleaned.TimeAsText,
        IndexedString: cleaned.IndexedString,
        HasMethod: cleaned.HasMethod,
        HasCollection: cleaned.HasCollection,
      };
    });
  }

  private cleanParameterPredicateValues(param: ReporTrackReportParameter): ReporTrackReportParameter {
    if (!param.PredicateValues || param.PredicateValues.length === 0) {
      return param;
    }

    const filteredValues = param.PredicateValues.filter((pv) => {
      const name = pv.Name?.trim();
      return name && name.length > 0;
    });

    if (filteredValues.length === 0) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { PredicateValues: _removed, ...paramWithoutPredicateValues } = param;
      return paramWithoutPredicateValues as ReporTrackReportParameter;
    }

    return {
      ...param,
      PredicateValues: filteredValues,
    };
  }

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

  private validateScheduleFields(): { valid: boolean; message?: string } {
    // Check date and time fields
    if (!this.startDateCtrl.value || !this.startTimeCtrl.value) {
      return {
        valid: false,
        message: 'You must make an entry in all the Mandatory fields',
      };
    }

    // Check recipients
    if (this.validRecipients().length === 0) {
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

    const recipients = this.validRecipients();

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

          const type = this.reportType();
          const documents = this.documentResponses();
          let message = 'Report has has been successfully scheduled.';
          if (type === 'ReporTrack Report') {
            switch (documents?.[0]?.Report.ReportStyle) {
              case ReportType.WordDocument:
                message = 'Document has  been successfully scheduled.';
                break;
              case ReportType.WordEnvelope:
                message = 'Envelopes  has been successfully scheduled.';
                break;
              case ReportType.WordLabels:
                message = 'Labels has been successfully scheduled.';
                break;
              case ReportType.WordListing:
                message = 'Listing has been successfully scheduled.';
                break;
            }
          } else {
            message = this.scheduleMessages[this.scheduleType()].success;
          }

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
      map((response) => {
        if (response?.MessageError && response.MessageError.trim() !== '') {
          if (!this.setupRecurrence()) {
            // Error occurred in SQL
            this.toastService.ErrorToast(`Error in SQL code: ${response.MessageError}\n\nReport processing canceled.`);
          } else {
            this.toastService.ErrorToast(`${response.MessageError}\n\nScheduling of this report has been canceled.`);
          }
        }
        return of(void 0); // Continue even if fails
      }),
      catchError((err: unknown) => {
        console.error('[Standard Report] ReporTrackReportStart failed:', err);
        return of(void 0); // Continue even if fails
      })
    ) as Observable<void>;
  }

  private buildReporTrackPayloadForDocument(doc: ReporTrackDocument): ReporTrackReport | null {
    if (!doc?.Report) return null;

    const payload: ReporTrackReport = this.cloneReportDefinition(doc.Report);
    payload.Parameters = this.convertParameters(this.buildParametersForDocument(doc));

    return payload;
  }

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
   * Legacy VB sends the full report object per group item with only Parameters updated.
   */
  private buildReporTrackPayloadForGroupMember(item: GroupItemDefinition, index: number): ReporTrackReport | null {
    if (!item) return null;

    const reportDef = item.reportDefinition;
    const payload: ReporTrackReport = reportDef
      ? this.cloneReportDefinition(reportDef)
      : { Name: item.reportName, OID: item.reportOID, DataSources: [], LinkInfo: [], ReportItems: [], Parameters: [] };

    const builtPayload = this.cachedSelectionCriteriaPayload();
    let parameters: ReporTrackReportParameter[] = item.parameters || [];

    if (builtPayload?.groupItems?.[index]) {
      const groupItem = builtPayload.groupItems[index];
      parameters = [...(groupItem.parameters || []), ...(groupItem.predefined || [])];
    }

    payload.Parameters = this.convertParameters(parameters);

    return payload;
  }

  private buildReporTrackPayload(): ReporTrackReport | null {
    const reportDef = this.reportDefinition();
    if (!reportDef) return null;

    const payload: ReporTrackReport = this.cloneReportDefinition(reportDef);
    payload.Parameters = this.convertParameters(this.buildParametersWithCriteria());

    return payload;
  }

  /** Builds parameters array with user-entered selection criteria applied. */
  private buildParametersWithCriteria(): ReporTrackReportParameter[] {
    // Use cached payload instead of querying component
    const builtPayload = this.cachedSelectionCriteriaPayload();

    if (!builtPayload || (builtPayload.parameters?.length === 0 && builtPayload.predefined?.length === 0)) {
      const params = this.reportParameters() || [];
      return params.map((param) => {
        const cleaned = this.cleanParameterPredicateValues(param);
        return { ...cleaned, PromptForValues: false };
      });
    }

    if (builtPayload.groupItems && builtPayload.groupItems.length > 0) {
      const allParams: ReporTrackReportParameter[] = [];
      builtPayload.groupItems.forEach((item) => {
        if (item.parameters) allParams.push(...item.parameters);
        if (item.predefined) allParams.push(...item.predefined);
      });
      return allParams;
    } else {
      return [...(builtPayload.parameters || []), ...(builtPayload.predefined || [])];
    }
  }
}
