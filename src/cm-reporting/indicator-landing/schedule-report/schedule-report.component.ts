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
import { catchError, map, Observable, of, switchMap, timer } from 'rxjs';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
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
  SelectionCriteriaSnapshot,
} from 'src/cm-reporting/report-selection-criteria/report-selection-criteria.component';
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

const parseFullDate = (value: string): Date | null => {
  if (!value) return null;
  const datePart = value.toString().trim().split(/[ T]/)[0];
  const mdy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(datePart);
  if (mdy) return new Date(+mdy[3], +mdy[1] - 1, +mdy[2]);
  const iso = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(datePart);
  if (iso) return new Date(+iso[1], +iso[2] - 1, +iso[3]);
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
  public groupDateParams = computed<Array<{ reportName: string; reportOID: number; params: ReporTrackReportParameter[] }>>(() => {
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

  public setGroupDateSetting(reportOID: number, p: ReporTrackReportParameter, value: 'keep' | 'auto' | 'monthly'): void {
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

  public getCalculatedLastDaysForParam(p: ReporTrackReportParameter): number {
    const captured = this.capturedDateRangesMap().get(this.paramKey(p));
    const v1 = captured?.start ?? p.PredicateValues?.[0]?.Name ?? '';
    const v2 = captured?.end ?? p.PredicateValues?.[1]?.Name ?? '';
    const start = parseFullDate(v1);
    const end = parseFullDate(v2);
    if (!start || !end) return 0;
    return Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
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

  public settingsSubmitted = signal(false);
  public criteriaSubmitted = signal(false);
  public setupRecurrence = signal(false);
  public recipients = signal<Recipient[]>([]);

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
    const ampm = hours >= 12 ? 'p.m.' : 'a.m.';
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
    this.settingsSubmitted.set(false);
    this.criteriaSubmitted.set(false);
    this.setupRecurrence.set(false);
    this.recipients.set([]);
    this.enteredDateRange.set(null);
    this.capturedDateRangesMap.set(new Map());
    this.currentView.set('general');
    this.entryRedirectDone = false;
  }

  public getStateForStorage(): ScheduleReportState {
    return {
      reportName: this.reportNameCtrl.value,
      startDate: this.startDateCtrl.value,
      startTime: this.startTimeCtrl.value,
      dateSettings: this.dateSettings(),
      dateSettingsMap: this.dateSettingsMap(),
      recipients: this.recipients(),
      setupRecurrence: this.setupRecurrence(),
      currentView: this.currentView(),
    };
  }

  public restoreState(state: ScheduleReportState): void {
    if (!state) return;
    if (state.reportName) this.reportNameCtrl.setValue(state.reportName);
    if (state.startDate) this.startDateCtrl.setValue(state.startDate, { emitEvent: false });
    if (state.startTime) this.startTimeCtrl.setValue(state.startTime, { emitEvent: false });
    this.dateSettings.set(state.dateSettings ?? 'keep');
    if (state.dateSettingsMap) this.dateSettingsMap.set(state.dateSettingsMap);
    this.recipients.set(state.recipients ?? []);
    this.setupRecurrence.set(state.setupRecurrence ?? false);
    this.currentView.set(state.currentView ?? 'general');
  }

  public onScheduleSettings(): void {
    if (!this.isScheduleFormValid()) return;
    this.applyDateSettingsToParameters();
    this.currentView.set('settings');
  }

  /** Legacy ReporTrackReportIsNameUnique check, debounced (300ms). graph/profile only;
   * user-report name is seeded from an existing report and not editable here. */
  private reportNameUniqueValidator(): AsyncValidatorFn {
    return (control: AbstractControl): Observable<ValidationErrors | null> => {
      const name: string = control.value;
      if (!name || this.isUserReport()) {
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
    this.criteriaSubmitted.set(true);
    if (!this.selectionCriteriaRef()?.isValid()) return;
    this.captureEnteredDateRange();
    this.currentView.set(this.hasDateParameters() ? 'general' : 'settings');
  }

  /** Pull entered date ranges from the criteria payload for ALL date params. */
  private captureEnteredDateRange(): void {
    const payload = this.selectionCriteriaRef()?.buildPayload();
    const allBuilt = payload?.parameters ?? payload?.groupItems?.[0]?.parameters ?? [];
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

  /** Write the relative choice back onto the report's date parameters so the flag
   * flows through to scheduling (legacy DatesRelative). For groups, applies per-report
   * settings using the composite key so each report's params get their own setting. */
  private applyDateSettingsToParameters(): void {
    if (!this.isUserReport()) return;
    if (this.reportType() === 'ReporTrack Group') {
      this.groupDateParams().forEach(({ reportOID, params }) => {
        params.forEach((p) => {
          const setting = this.getGroupDateSetting(reportOID, p);
          p.DatesRelative = setting === 'auto';
          p.Monthly = setting === 'monthly';
        });
      });
    } else {
      this.dateRangeParameters().forEach((p) => {
        const setting = this.getDateSetting(p);
        p.DatesRelative = setting === 'auto';
        p.Monthly = setting === 'monthly';
      });
    }
  }

  public onScheduleGraph(): void {
    this.settingsSubmitted.set(true);
    this.startDateCtrl.markAsTouched();
    this.startTimeCtrl.markAsTouched();
    if (!this.isSettingsFormValid() || this.isSaving()) return;

    const recipients = this.recipients().filter((r) => r.id > 0);
    if (!recipients.length) {
      this.toastService.genericToast('Recipient required', 'You must select at least one recipient.', 'warning');
      return;
    }

    this.isSaving.set(true);
    this.scheduledReportService
      .scheduleReport(this.buildScheduleRequest(recipients))
      .pipe(
        switchMap((recurrenceOID) => {
          // Step 1 complete (recurrence saved). For graph/profile, chain step 2 (insert indicator data).
          // User-report is one-step only — criteria are applied at compile time.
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
          // User-report: no step 2, return OID directly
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
}
