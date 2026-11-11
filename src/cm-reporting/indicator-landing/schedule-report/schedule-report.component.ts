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
  ChangeDetectionStrategy
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  AsyncValidatorFn,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { catchError, finalize, forkJoin, map, Observable, of, switchMap, timer } from 'rxjs';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { StdReport } from 'projects/cm-midas-api/model/stdReport';
import { BaseField } from 'projects/cm-midas-api/model/baseField';
import { ReporTrackDocument } from 'projects/cm-midas-api/model/reporTrackDocument';
import { SchedReportParams } from 'projects/cm-midas-api/model/schedReportParams';
import { RecurrencePatternDefn } from 'projects/cm-midas-api/model/recurrencePatternDefn';
import { UserReportDefnUserQuestions } from 'projects/cm-midas-api/model/userReportDefnUserQuestions';
import { RecipientDetail } from 'projects/cm-midas-api/model/recipientDetail';
import { SchedReport } from 'projects/cm-midas-api/model/schedReport';
import { SchedReportMaintRequest } from 'projects/cm-midas-api/model/schedReportMaintRequest';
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
import { SidebarReportDetail } from 'src/cm-model/scheduled-reports';
import { RecurrenceScopeMode } from 'src/cm-core/modal/recurrence-scope/recurrence-scope-modal.component';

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
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./schedule-report.component.scss'],
})
export class ScheduleReportComponent {
  private scheduleReportingService = inject(ScheduleReportingService);
  private scheduledReportService = inject(ScheduledReportService);
  private toastService = inject(ToastNotificationService);
  private authService = inject(AuthenticationService);
  private destroyRef = inject(DestroyRef);
  private customValidators = new CMValidators();

  public scheduleType = input<'graph' | 'profile' | 'user-report' | 'standard-report' | 'maintenance'>('graph');
  public payloadLoading = input<boolean>(false);
  public restoredState = input<ScheduleReportState | null>(null);
  public startMonth = input<string>('');
  public endMonth = input<string>('');
  public graphPayload = input<SmarTrackCompileGINDInput | null>(null);
  public profilePayload = input<SmarTrackCompileInput | null>(null);
  public reportDefinition = input<ReporTrackReport | null>(null);
  public stdReportDefinition = input<StdReport | null>(null);
  public documentResponses = input<ReporTrackDocument[]>([]);
  /**
   * Host-owned "does the layout still have at least one field" recheck, run right when "Schedule report" is
   * actually clicked — `reportDefinition`/`documentResponses` are a snapshot taken when the drawer opened, so
   * they never see a field removed afterward while the drawer stays open. Resolves to an error message to
   * show (and block the submit) or `null` when the layout still has a field; `null` input means no host check
   * applies (indicator graphs/profiles/standard reports have no such guard).
   */
  public validateFieldsBeforeSubmit = input<(() => Promise<string | null>) | null>(null);
  public initialReportName = input<string>('');
  public reportType = input<string>('');
  public groupName = input<string>('');
  public functionList = input<ISymplDropdownOption[]>([]);
  public hasDocumentSelectionCriteria = input<boolean>(false);
  public groupItemDefinitions = input<GroupItemDefinition[]>([]);
  public selectionSnapshot = input<SelectionCriteriaSnapshot | null>(null);
  public crystalParams = input<SchedReportParams | null>(null);
  public crystalQuestions = input<UserReportDefnUserQuestions[]>([]);
  public editData = input<SidebarReportDetail | null>(null);
  public editMode = input<RecurrenceScopeMode>('this-occurrence');
  public recurrenceData = input<RecurrencePatternDefn | null>(null);
  public editRecipientList = input<RecipientDetail[]>([]);
  public editSelectedOids = input<string[]>([]);
  public closeSidebarEvent = output<void>();
  public scheduled = output<number>();
  public criteriaCaptured = output<SelectionCriteriaSnapshot>();

  public selectionCriteriaRef = viewChild(ReportSelectionCriteriaComponent);

  public reportParameters = computed(() => this.reportDefinition()?.Parameters ?? []);
  public isUserReport = computed(
    () => this.scheduleType() === 'user-report' || this.scheduleType() === 'standard-report'
  );
  public isMaintenanceEdit = computed(() => this.scheduleType() === 'maintenance');
  /** Crystal from either host — a standard report's ReportType arrives space-padded from M. */
  public isCrystalReport = computed(() => this.reportType().trim() === 'Crystal');
  public editModeLabel = computed(() =>
    this.editMode() === 'this-occurrence' ? 'Editing this occurrence only' : 'Editing all future occurrences'
  );
  public hasSelectionCriteria = computed(() => {
    if (this.crystalQuestions().length) return true;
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
  // StdReport has no Parameters/Operator model — date range is the first adjacent
  // DateField/DateField pair in Fields, labeled from the preceding Literal if present.
  private stdDateFieldPair = computed<{ fromField: BaseField; toField: BaseField; label: string } | null>(() => {
    if (this.scheduleType() !== 'standard-report') return null;
    const fields = this.stdReportDefinition()?.Fields ?? [];
    for (let i = 0; i < fields.length - 1; i++) {
      const a = fields[i];
      const b = fields[i + 1];
      if (a.FieldType === 'DateField' && b.FieldType === 'DateField') {
        const literalBefore = i > 0 && fields[i - 1].FieldType === 'Literal' ? fields[i - 1].Label?.trim() : '';
        return { fromField: a, toField: b, label: literalBefore || 'Date Range' };
      }
    }
    return null;
  });
  // All "Between"/"NotBetween" date-range parameters for this report. Single reports expose
  // them on the top-level definition; groups have a null definition, so the params live on
  // each group item. Standard reports synthesize one entry from stdDateFieldPair so the
  // rest of the date-settings UI/logic (keyed by paramKey) works unchanged.
  public dateRangeParameters = computed<ReporTrackReportParameter[]>(() => {
    const stdPair = this.stdDateFieldPair();
    if (stdPair) {
      return [
        {
          OID: stdPair.fromField.FieldID ?? 0,
          DisplayName: stdPair.label,
          DataType: 'Date',
          Operator: 'Between',
          DatesRelative: false,
          Monthly: false,
          PredicateValues: [
            { OID: 0, Name: stdPair.fromField.Values?.[0]?.Name ?? '', Code: '' },
            { OID: 0, Name: stdPair.toField.Values?.[0]?.Name ?? '', Code: '' },
          ],
        },
      ];
    }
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
  public canGoBackFromSettings = computed(() => !this.isUserReport() || this.hasSelectionCriteria());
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
    'standard-report': {
      button: 'Schedule report',
      success: 'Standard report has been successfully scheduled.',
    },
    maintenance: {
      button: 'Save changes',
      success: 'Scheduled report has been successfully updated.',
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
    // A manual edit to an auto-filled Start date/time turns it into a real user value, so
    // toggling recurrence off afterward must no longer clear it.
    this.startDateCtrl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.autoFilledStartDate = false;
    });
    this.startTimeCtrl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.autoFilledStartTime = false;
    });
    // Typing or picking a date in the "End by" picker implicitly means the user intends
    // "End by" mode, so switch the radio automatically if it hasn't been clicked yet.
    this.endByDateCtrl.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((value) => {
      if (!this.isRestoringState && value) {
        this.recurrenceEnd.update((s) => (s.type === 'by' ? s : { ...s, type: 'by' }));
      }
    });
    // The "End by" 366-day cap is relative to the start date, so re-run its validator whenever
    // the start date changes (the datepicker maxDate updates via endByDpConfig, but a typed
    // end date already entered must be re-checked against the new start).
    effect(() => {
      this.startDate();
      untracked(() => this.endByDateCtrl.updateValueAndValidity({ emitEvent: false }));
    });
    effect(() => {
      if (this.isUserReport()) {
        const name = this.initialReportName();
        if (name && this.reportNameCtrl.value !== name) {
          this.reportNameCtrl.setValue(name);
        }
        // User-report flow: criteria (if any) -> settings (date settings now render inline on
        // the settings screen instead of their own step). Land on the first applicable step
        // once the report data is available. Single reports expose a report definition; groups
        // have a null definition (params live on the group items), so key off the group
        // report type instead, otherwise the redirect never fires and the view stays stuck
        // on the initial 'general' (Date settings) screen.
        const dataReady =
          !!this.reportDefinition() ||
          !!this.stdReportDefinition() ||
          this.crystalQuestions().length > 0 ||
          this.reportType() === 'ReporTrack Group';
        if (!this.entryRedirectDone && dataReady) {
          this.entryRedirectDone = true;
          if (this.hasSelectionCriteria()) this.currentView.set('criteria');
          else this.currentView.set('settings');
        }
      }
    });
    effect(() => {
      const data = this.editData();
      const serverOffset = this.serverUtcOffsetNum(); // tracked — re-patch once offset resolves
      if (data && this.isMaintenanceEdit()) {
        untracked(() => {
          if (this.restoredState()) return;
          const isNewEdit = data !== this._lastPatchedData;
          const offsetJustResolved = !this._patchedWithOffset && serverOffset !== null;
          if (!isNewEdit && !offsetJustResolved) return;
          this._lastPatchedData = data;
          this._patchedWithOffset = serverOffset !== null;
          this.patchFromEditData(data, serverOffset);
        });
      } else {
        this._lastPatchedData = null;
        this._patchedWithOffset = false;
      }
    });
  }

  private patchFromEditData(data: SidebarReportDetail, serverOffset: number | null = null): void {
    this.isRestoringState = true;
    const recurrence = this.recurrenceData();

    if (data.scheduledStart) {
      const d =
        this.scheduledReportService.convertServerTimeToLocal(data.scheduledStart, serverOffset) ??
        new Date(data.scheduledStart);
      this.startDateCtrl.setValue(this.formatShortDate(d));
      this.startTimeCtrl.setValue(this.formatShortTime(d));
    }

    const occurrences = recurrence?.EndAfterOccurences ?? 0;
    const hasEndDate = !!recurrence?.EndDate;
    const isOneTime = occurrences === 1 || (occurrences === 0 && !hasEndDate);
    const isAllFuture = this.editMode() === 'all-future';
    this.recurrenceToggleDisabled.set(isOneTime);
    this.setupRecurrence.set(!isOneTime && isAllFuture);
    this.reportNameCtrl.setValue(data.userReportName || data.reportName || '');

    if (recurrence && !isOneTime && isAllFuture) {
      this.patchRecurrenceFromData(recurrence);
    }

    // Recipients: map RecipientDetail[] from schedReportGet → Recipient[]
    const recipientList = this.editRecipientList();
    if (recipientList.length > 0) {
      this.recipients.set(
        recipientList.map((r) => ({
          id: r.Recipient?.OID ?? 0,
          name: r.Recipient?.Name ?? '',
          sendEmail: r.MailAlert ?? false,
          hasEmail: false,
        }))
      );
      this.recipientsHaveBeenSet.set(true);

      // Resolve hasEmail for each recipient from the API (same as onRecipientSelected)
      recipientList.forEach((r) => {
        const oid = r.Recipient?.OID;
        if (!oid) return;
        this.scheduleReportingService
          .userDefnCheckMailID(oid)
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe((hasEmail: boolean) => {
            this.recipients.update((current) => current.map((rec) => (rec.id === oid ? { ...rec, hasEmail } : rec)));
          });
      });
    }

    this.isRestoringState = false;
    this.entryRedirectDone = true;
    this.currentView.set('settings');
  }

  private patchRecurrenceFromData(r: RecurrencePatternDefn): void {
    const pattern = r.RecurrencePattern;

    if (pattern === 'Daily') {
      this.recurrenceTab.set('daily');
      const dailyType = r.DailyWeekDay ? 'weekday' : r.DailyWeekend ? 'weekend' : 'every';
      this.daily.set({ type: dailyType, every: r.IntervalTime ?? 1 });
    } else if (pattern === 'Weekly') {
      this.recurrenceTab.set('weekly');
      const mask = r.SelectedWeekDays ?? 0;
      const selectedDays = this.weekDays.filter((_, i) => Math.floor(mask / Math.pow(2, i)) % 2 === 1);
      this.weekly.set({ every: r.IntervalTime ?? 1, days: selectedDays.length > 0 ? selectedDays : ['Monday'] });
    } else if (pattern === 'Monthly' || pattern === 'MontNth') {
      this.recurrenceTab.set('monthly');
      if (pattern === 'MontNth') {
        // DayOfWeek is stored as a bitmask (2^index), convert back to index via log2
        const weekDayIndex = r.DayOfWeek ? Math.round(Math.log2(r.DayOfWeek)) : 1;
        this.monthly.set({
          type: 'weekday',
          day: r.DayOfMonth ?? 1,
          every: r.IntervalTime ?? 1,
          week: this.monthlyWeekOptions[(r.Occurence ?? 1) - 1] ?? 'First',
          weekDay: this.weekDays[weekDayIndex] ?? 'Monday',
          weekEvery: r.IntervalTime ?? 1,
        });
      } else {
        this.monthly.set({
          type: 'day',
          day: r.DayOfMonth ?? 1,
          every: r.IntervalTime ?? 1,
          week: 'First',
          weekDay: 'Monday',
          weekEvery: 1,
        });
      }
    } else if (pattern === 'Yearly' || pattern === 'YearNth') {
      this.recurrenceTab.set('yearly');
      if (pattern === 'YearNth') {
        const weekDayIndex = r.DayOfWeek ? Math.round(Math.log2(r.DayOfWeek)) : 1;
        const monthIndex = (r.MonthOfYear ?? 1) - 1;
        this.yearly.set({
          type: 'weekday',
          month: this.monthNames[monthIndex] ?? 'January',
          day: r.DayOfMonth ?? 1,
          week: this.monthlyWeekOptions[(r.Occurence ?? 1) - 1] ?? 'First',
          weekDay: this.weekDays[weekDayIndex] ?? 'Monday',
          weekMonth: this.monthNames[monthIndex] ?? 'January',
        });
      } else {
        const monthIndex = (r.MonthOfYear ?? 1) - 1;
        this.yearly.set({
          type: 'month',
          month: this.monthNames[monthIndex] ?? 'January',
          day: r.DayOfMonth ?? 1,
          week: 'First',
          weekDay: 'Monday',
          weekMonth: this.monthNames[monthIndex] ?? 'January',
        });
      }
    }

    if (r.EndDate && r.RecurrenceEndMode === 'E') {
      this.recurrenceEnd.set({ type: 'by', afterCount: r.EndAfterOccurences ?? 1 });
      this.endByDateCtrl.setValue(r.EndDate, { emitEvent: false });
    } else {
      this.recurrenceEnd.set({ type: 'after', afterCount: r.EndAfterOccurences || 1 });
    }

    this.recurrenceDefaultsSeeded = true;
  }

  // Mirrors patchRecurrenceFromData in reverse — returns true if any recurrence
  // pattern or range field differs from the originally loaded recurrenceData() input.
  private hasRecurrenceChanged(): boolean {
    const r = this.recurrenceData();
    if (!r) return false;

    const pattern = r.RecurrencePattern;
    const expectedTab =
      pattern === 'Daily' ? 'daily' :
      pattern === 'Weekly' ? 'weekly' :
      (pattern === 'Monthly' || pattern === 'MontNth') ? 'monthly' :
      (pattern === 'Yearly' || pattern === 'YearNth') ? 'yearly' : null;

    if (!expectedTab || expectedTab !== this.recurrenceTab()) return true;

    if (pattern === 'Daily') {
      const dailyType = r.DailyWeekDay ? 'weekday' : r.DailyWeekend ? 'weekend' : 'every';
      const c = this.daily();
      if (c.type !== dailyType || c.every !== (r.IntervalTime ?? 1)) return true;

    } else if (pattern === 'Weekly') {
      const mask = r.SelectedWeekDays ?? 0;
      const expected = this.weekDays.filter((_, i) => Math.floor(mask / Math.pow(2, i)) % 2 === 1);
      const expectedSorted = JSON.stringify([...(expected.length > 0 ? expected : ['Monday'])].sort());
      const c = this.weekly();
      if (c.every !== (r.IntervalTime ?? 1)) return true;
      if (JSON.stringify([...c.days].sort()) !== expectedSorted) return true;

    } else if (pattern === 'Monthly' || pattern === 'MontNth') {
      const c = this.monthly();
      if (pattern === 'MontNth') {
        const wdIdx = r.DayOfWeek ? Math.round(Math.log2(r.DayOfWeek)) : 1;
        if (c.type !== 'weekday' ||
            c.every !== (r.IntervalTime ?? 1) ||
            c.week !== (this.monthlyWeekOptions[(r.Occurence ?? 1) - 1] ?? 'First') ||
            c.weekDay !== (this.weekDays[wdIdx] ?? 'Monday')) return true;
      } else {
        if (c.type !== 'day' ||
            c.day !== (r.DayOfMonth ?? 1) ||
            c.every !== (r.IntervalTime ?? 1)) return true;
      }

    } else if (pattern === 'Yearly' || pattern === 'YearNth') {
      const c = this.yearly();
      if (pattern === 'YearNth') {
        const wdIdx = r.DayOfWeek ? Math.round(Math.log2(r.DayOfWeek)) : 1;
        const mIdx = (r.MonthOfYear ?? 1) - 1;
        if (c.type !== 'weekday' ||
            c.week !== (this.monthlyWeekOptions[(r.Occurence ?? 1) - 1] ?? 'First') ||
            c.weekDay !== (this.weekDays[wdIdx] ?? 'Monday') ||
            c.weekMonth !== (this.monthNames[mIdx] ?? 'January')) return true;
      } else {
        const mIdx = (r.MonthOfYear ?? 1) - 1;
        if (c.type !== 'month' ||
            c.month !== (this.monthNames[mIdx] ?? 'January') ||
            c.day !== (r.DayOfMonth ?? 1)) return true;
      }
    }

    const end = this.recurrenceEnd();
    if (r.EndDate && r.RecurrenceEndMode === 'E') {
      if (end.type !== 'by' || this.endByDateCtrl.value !== r.EndDate) return true;
    } else {
      if (end.type !== 'after' || end.afterCount !== (r.EndAfterOccurences || 1)) return true;
    }

    return false;
  }

  public onMaintenanceSave(): void {
    this.settingsSubmitted.set(true);
    this.startDateCtrl.markAsTouched();
    this.startTimeCtrl.markAsTouched();
    if (
      !this.isSettingsFormValid() ||
      this.isSaving() ||
      this.hasMissingRecurrenceFields() ||
      this.hasInvalidEndByDate()
    )
      return;

    if (this.validRecipients().length === 0) {
      this.toastService.genericToast('Validation Error', 'You must make an entry in recipient field', 'error');
      return;
    }

    const data = this.editData();
    if (!data) return;

    if (this.setupRecurrence()) {
      this.onMaintenanceSaveWithRecurrence(data);
    } else {
      this.onMaintenanceSaveWithoutRecurrence(data);
    }
  }

  // Flow 1: no recurrence toggle — one SchedReportMaint call per recipient with its own OID and MailAlert
  private onMaintenanceSaveWithoutRecurrence(data: SidebarReportDetail): void {
    const selectedOids = this.editSelectedOids();
    const validRecipients = this.validRecipients();
    const originalRecipients = this.editRecipientList();

    const existingRecipients = validRecipients.filter((r) =>
      originalRecipients.some((er) => er.Recipient?.OID === r.id)
    );
    const newRecipients = validRecipients.filter((r) =>
      !originalRecipients.some((er) => er.Recipient?.OID === r.id)
    );
    const isAllNewScenario = existingRecipients.length === 0;

    const occurrences = this.buildMaintSchedReports(data, selectedOids);
    const mOption = this.editMode() === 'all-future' ? 6 : 1;

    const calls = occurrences.map((o, i) => {
      // Scenario 2 (all-new): tilde-join all new recipients
      // Scenario 1: tilde-join own sendEmail + new recipients' sendEmail
      const mailAlert = isAllNewScenario
        ? validRecipients.map((r) => (r.sendEmail ? 'True' : 'False')).join('~')
        : [existingRecipients[i], ...newRecipients].map((r) => (r?.sendEmail ? 'True' : 'False')).join('~');
      const payload: Record<string, unknown> = {
        MOption: mOption,
        SchobjList: [{ SchedReport: [o] }],
        MailAlert: mailAlert,
        ...(mOption === 6 ? { ListOfDates: { Strings: [] } } : {}),
      };
      return this.scheduleReportingService.schedReportMaint(payload as unknown as SchedReportMaintRequest);
    });

    this.isSaving.set(true);
    forkJoin(calls)
      .pipe(
        // Bug fix: reset isSaving even when takeUntilDestroyed silently completes on destroy
        finalize(() => this.isSaving.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (responses) => {
          const hasError = responses.some((r) => r?.Items?.some((item) => !!item.Result?.MessageError));
          if (hasError) {
            this.toastService.genericToast('Save failed', 'Unable to save changes. Please try again.', 'error');
            return;
          }
          const warnings = responses.flatMap(
            (r) => r?.Items?.map((item) => item.Result?.MessageWarning).filter(Boolean) ?? []
          );
          if (warnings.length) {
            this.toastService.genericToast('Save completed with warnings', warnings.join(' '), 'warning');
          }
          this.toastService.genericToast(this.scheduleMessages.maintenance.success, '', 'success');
          this.scheduled.emit(0);
          this.closeSidebar();
        },
        error: () => {
          this.toastService.genericToast('Save failed', 'Unable to save changes. Please try again.', 'error');
        },
      });
  }

  // Flow 2: recurrence is toggled on — if values unchanged redirect to Flow 1, else call ReportRecurrenceSet
  private onMaintenanceSaveWithRecurrence(data: SidebarReportDetail): void {
    if (!this.hasRecurrenceChanged()) {
      this.onMaintenanceSaveWithoutRecurrence(data);
      return;
    }

    const effectiveDate = this.serverDate() || this.startDateCtrl.value;
    const effectiveTime = this.serverTime() || this.startTimeCtrl.value;
    const recurrencePayload = this.buildRecurrencePayload(effectiveDate, effectiveTime);
    if (!recurrencePayload) return;

    // Carry the existing OID so the server updates that pattern in-place
    recurrencePayload.recurrence.OID = this.recurrenceData()?.OID ?? (Number(data.recurrencePatternOID) || 0);

    const validRecipients = this.validRecipients();

    const selectedOids = this.editSelectedOids();
    const schedReportOID = selectedOids[0] ?? data.oid;

    this.isSaving.set(true);
    this.scheduledReportService
      .getSchedReportParams(schedReportOID)
      .pipe(
        switchMap((params) =>
          // Bug fix: pass ReturnType:1 so reportRecurrenceSet treats this as an update
          // of the existing pattern (identified by Recrobj.OID) rather than creating a new one
          this.scheduledReportService.scheduleReport({
            reportName: data.reportName,
            userReportName: data.userReportName || data.reportName,
            reportType: data.reportType,
            startDate: effectiveDate,
            startTime: effectiveTime,
            recipients: validRecipients,
            recurrence: recurrencePayload.recurrence,
            scheduleDates: recurrencePayload.dates,
            params: params ?? [],
            returnType: 1,
          })
        ),
        // Bug fix: reset isSaving even when takeUntilDestroyed silently completes on destroy
        finalize(() => this.isSaving.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.toastService.genericToast(this.scheduleMessages.maintenance.success, '', 'success');
          this.scheduled.emit(0);
          this.closeSidebar();
        },
        error: () => {
          this.toastService.genericToast('Save failed', 'Unable to save changes. Please try again.', 'error');
        },
      });
  }

  private buildMaintSchedReports(data: SidebarReportDetail, selectedOids: string[]): SchedReport[] {
    const effectiveDate = this.serverDate() || this.startDateCtrl.value;
    const effectiveTime = this.serverTime() || this.startTimeCtrl.value;
    const scheduledStart = this.formatMaintStart(effectiveDate, effectiveTime);
    const recurrenceOID = Number(data.recurrencePatternOID) || 0;
    const primaryOid = selectedOids[0] ?? data.oid;
    const validRecipients = this.validRecipients();
    const recipientOIDs = validRecipients.map((r) => r.id).join('~');
    const originalRecipients = this.editRecipientList();

    const existingRecipients = validRecipients.filter((r) =>
      originalRecipients.some((er) => er.Recipient?.OID === r.id)
    );

    const newRecipients = validRecipients.filter((r) =>
      !originalRecipients.some((er) => er.Recipient?.OID === r.id)
    );
    const newRecipientOIDs = newRecipients.map((r) => r.id);

    const baseFields = {
      Compress: data.compress,
      LockID: data.lockID,
      ProcessingStarted: ',',
      RecurrencePatternOID: recurrenceOID,
      ReportName: data.reportName,
      ReportObjectPath: '',
      ReportType: data.reportType,
      ReportStyle: data.reportStyle,
      ResultDataFile: data.resultDataFile || '',
      ScheduledStart: scheduledStart,
      UserReportName: data.userReportName || data.reportName,
      ReportGroupComplete: data.reportGroupComplete,
      ReportGroupIdentifier: data.reportGroupIdentifier,
      IsSchedReportInFuture: data.isSchedReportInFuture,
    };

    // Scenario 2: all existing recipients removed, only new ones remain — single call
    if (existingRecipients.length === 0) {
      const originalMailAlert = originalRecipients[0]?.MailAlert ?? false;
      // MailAlert is sent/returned by the real SchedReportMaint endpoint but isn't declared on the
      // generated SchedReport model (projects/cm-midas-api is regenerated, not hand-edited) — cast like
      // scheduled-report.service.ts's initiateEditFlow does for the same field.
      return [{
        ...baseFields,
        OID: primaryOid,
        Recipient: {
          OID: validRecipients[0]?.id ?? 0,
          Name: recipientOIDs,
        },
        MailAlert: originalMailAlert ? 'True' : 'False',
      } as unknown as SchedReport];
    }

    // Scenario 1: at least one original recipient remains — one call per existing recipient
    // Recipient.Name = own OID + newly added OIDs only (not other existing recipients)
    return existingRecipients.map((recipient) => {
      const existingIndex = originalRecipients.findIndex((r) => r.Recipient?.OID === recipient.id);
      const schedReportOid = existingIndex >= 0 ? (selectedOids[existingIndex] ?? primaryOid) : primaryOid;
      const nameOIDs = [recipient.id, ...newRecipientOIDs].join('~');
      return {
        ...baseFields,
        OID: schedReportOid,
        Recipient: {
          OID: recipient.id,
          Name: nameOIDs,
        },
        MailAlert: recipient.sendEmail ? 'True' : 'False',
      } as unknown as SchedReport;
    });
  }

  private formatMaintStart(date: string, time: string): string {
    const d = this.parseLooseDate(date);
    const t = this.parseLooseTime(time);
    if (!d) return '';
    const h = t?.h ?? 0;
    const m = t?.m ?? 0;
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const year = d.getFullYear();
    return `${month}/${day}/${year} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
  }

  private isRestoringState = false;
  private _lastPatchedData: SidebarReportDetail | null = null;
  private _patchedWithOffset = false;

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
  public recurrenceToggleDisabled = signal(false);
  public relativeToSelectedDate = signal(false);
  public monthlyRelative = signal(false);
  // Keyed by paramKey/groupParamKey — one independent "Relative to selected date"/"Monthly"
  // pair per date-settings card, mirroring dateSettingsMap/lastDaysMap.
  public relativeToSelectedDateMap = signal<Record<string, boolean>>({});
  public monthlyRelativeMap = signal<Record<string, boolean>>({});
  public recipients = signal<Recipient[]>([]);

  public recurrenceTab = signal<'daily' | 'weekly' | 'monthly' | 'yearly'>('weekly');
  public daily = signal<{ type: 'every' | 'weekday' | 'weekend'; every: number }>({ type: 'every', every: 1 });
  public weekly = signal<{ every: number; days: string[] }>({ every: 1, days: [] });
  public monthly = signal<{
    type: 'day' | 'weekday';
    day: number;
    every: number;
    week: string;
    weekDay: string;
    weekEvery: number;
  }>({ type: 'day', day: 1, every: 1, week: 'First', weekDay: 'Monday', weekEvery: 1 });
  public yearly = signal<{
    type: 'month' | 'weekday';
    month: string;
    day: number;
    week: string;
    weekDay: string;
    weekMonth: string;
  }>({ type: 'month', month: 'January', day: 1, week: 'First', weekDay: 'Monday', weekMonth: 'January' });
  public recurrenceEnd = signal<{ type: 'after' | 'by'; afterCount: number }>({ type: 'after', afterCount: 10 });
  public endByDateCtrl = new FormControl<string>('', {
    nonNullable: true,
    validators: [Validators.required, this.customValidators.dateSyntaxValidator(), this.endByWithinRangeValidator()],
  });
  // sympl-number-field emits null when cleared. Track per-field emptiness, keyed by field name,
  // mirroring lastDaysMap/isLastDaysMissing so [errorMessage] can show "Required" + red border.
  public recurrenceFieldMissingMap = signal<Record<string, boolean>>({});

  readonly weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  readonly monthlyWeekOptions = ['First', 'Second', 'Third', 'Fourth', 'Last'];
  readonly monthNames = MONTH_NAMES;
  readonly monthlyWeekDropdownOptions: ISymplDropdownOption[] = this.monthlyWeekOptions.map((opt) => ({
    key: opt,
    text: opt,
  }));
  readonly weekDayDropdownOptions: ISymplDropdownOption[] = this.weekDays.map((day) => ({ key: day, text: day }));
  readonly monthNameDropdownOptions: ISymplDropdownOption[] = this.monthNames.map((month) => ({
    key: month,
    text: month,
  }));
  public validRecipients = computed(() => this.recipients().filter((r) => r.id > 0));
  // false = sidebar never opened (child loads default user); true = use stored recipients as-is
  protected recipientsHaveBeenSet = signal(false);

  // Cache the built selection criteria payload so it's available during async scheduling
  private cachedSelectionCriteriaPayload = signal<SelectionCriteriaPayload | null>(null);
  // Transient working copies of date-range parameters for the current sidebar session.
  // These are used to apply Last-N-days/Fixed-dates choices for scheduling without mutating
  // the original report-definition objects passed from the parent component.
  private dateSettingOverrides = signal<Map<string, ReporTrackReportParameter>>(new Map());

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
  private serverUtcOffsetNum = toSignal(this.scheduledReportService.getServerUtcOffset(), { initialValue: null });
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

  public onRecurrenceTabSelect(event: { detail?: { name?: string } }): void {
    const tabMap: Record<string, 'daily' | 'weekly' | 'monthly' | 'yearly'> = {
      Daily: 'daily',
      Weekly: 'weekly',
      Monthly: 'monthly',
      Yearly: 'yearly',
    };
    const tab = tabMap[event?.detail?.name ?? ''];
    if (tab) this.recurrenceTab.set(tab);
  }

  public onDailyEveryChange(val: number): void {
    this.setRecurrenceFieldMissing('daily-every', val == null || isNaN(val));
    if (!isNaN(val) && val >= 1) this.daily.update((s) => ({ ...s, every: val }));
  }

  public onWeeklyEveryChange(val: number): void {
    this.setRecurrenceFieldMissing('weekly-every', val == null || isNaN(val));
    if (!isNaN(val) && val >= 1) this.weekly.update((s) => ({ ...s, every: val }));
  }

  public toggleWeekDay(day: string): void {
    this.weekly.update((s) => ({
      ...s,
      days: s.days.includes(day) ? s.days.filter((d) => d !== day) : [...s.days, day],
    }));
  }

  public onMonthlyDayChange(val: number): void {
    this.setRecurrenceFieldMissing('monthly-day', val == null || isNaN(val));
    if (!isNaN(val) && val >= 1) this.monthly.update((s) => ({ ...s, day: val }));
  }

  public onMonthlyEveryChange(val: number): void {
    this.setRecurrenceFieldMissing('monthly-every', val == null || isNaN(val));
    if (!isNaN(val) && val >= 1) this.monthly.update((s) => ({ ...s, every: val }));
  }

  public onMonthlyWeekEveryChange(val: number): void {
    this.setRecurrenceFieldMissing('monthly-weekEvery', val == null || isNaN(val));
    if (!isNaN(val) && val >= 1) this.monthly.update((s) => ({ ...s, weekEvery: val }));
  }

  public onYearlyDayChange(val: number): void {
    this.setRecurrenceFieldMissing('yearly-day', val == null || isNaN(val));
    if (!isNaN(val) && val >= 1) this.yearly.update((s) => ({ ...s, day: val }));
  }

  // One-shot guard so seeding the recurrence defaults from the start date doesn't clobber a
  // returning user's choices when the panel is toggled off and back on.
  private recurrenceDefaultsSeeded = false;
  // Tracks which of Start date/time were auto-filled by the recurrence toggle (vs. entered by
  // the user) so toggling off only clears the ones we set.
  private autoFilledStartDate = false;
  private autoFilledStartTime = false;

  /** Seeds legacy SetDefaultValues behavior the first time the recurrence panel is opened:
   * pre-check the start date's weekday (SelectDaysOfWeek), default the Monthly/Yearly patterns
   * to the start date's day/month/Nth-weekday, and default the End-by date to start + 63 days.
   * The weekly/end-by defaults only fill empty values; the Monthly/Yearly seed runs once
   * (guarded by recurrenceDefaultsSeeded) so a returning user's choices are preserved. */
  public onSetupRecurrenceChange(value: boolean): void {
    // sympl-toggle's [value] binding re-fires (symplvalue) on programmatic writes too (its
    // Stencil @Watch doesn't distinguish a user click from Angular pushing the bound value), so
    // restoreState()'s setupRecurrence.set() echoes back here with the same value already set.
    // A real user click always carries a value that differs from the current signal (the signal
    // hasn't been updated yet), so that's a reliable, timing-independent way to detect the echo.
    const isEcho = value === this.setupRecurrence();
    this.setupRecurrence.set(value);
    if (isEcho) return;
    if (!value) {
      if (this.autoFilledStartDate) {
        this.startDateCtrl.setValue('');
        this.autoFilledStartDate = false;
      }
      if (this.autoFilledStartTime) {
        this.startTimeCtrl.setValue('');
        this.autoFilledStartTime = false;
      }
      return;
    }
    const now = new Date();
    if (!this.startDateCtrl.value) {
      this.startDateCtrl.setValue(this.formatShortDate(now));
      this.autoFilledStartDate = true;
    }
    if (!this.startTimeCtrl.value) {
      this.startTimeCtrl.setValue(this.formatShortTime(now));
      this.autoFilledStartTime = true;
    }
    const start = this.parseLooseDate(this.startDateCtrl.value) ?? now;
    if (!this.recurrenceDefaultsSeeded) {
      this.recurrenceDefaultsSeeded = true;
      if (this.weekly().days.length === 0) {
        this.weekly.update((s) => ({ ...s, days: [this.weekDays[start.getDay()]] }));
      }
      const weekDay = this.weekDays[start.getDay()];
      const week = this.nthWeekdayLabel(start);
      const monthName = this.monthNames[start.getMonth()];
      this.monthly.update((s) => ({ ...s, day: start.getDate(), week, weekDay }));
      this.yearly.update((s) => ({
        ...s,
        month: monthName,
        day: start.getDate(),
        week,
        weekDay,
        weekMonth: monthName,
      }));
    }
    if (!this.endByDateCtrl.value) {
      const endBy = new Date(start);
      endBy.setDate(endBy.getDate() + 63);
      this.endByDateCtrl.setValue(this.formatShortDate(endBy), { emitEvent: false });
    }
  }

  /** Maps a date to its "Nth weekday of the month" label (First..Fourth, Last) — matches the
   * Janus recurrence default where the 5th occurrence collapses to "Last". */
  private nthWeekdayLabel(date: Date): string {
    const occurrence = Math.ceil(date.getDate() / 7);
    return this.monthlyWeekOptions[Math.min(occurrence, 5) - 1];
  }

  public getRelativeToSelectedDate(key: string): boolean {
    return this.relativeToSelectedDateMap()[key] ?? false;
  }

  public getMonthlyRelative(key: string): boolean {
    return this.monthlyRelativeMap()[key] ?? false;
  }

  public onRelativeToSelectedDateChange(key: string, value: boolean): void {
    this.relativeToSelectedDateMap.update((m) => ({ ...m, [key]: value }));
    if (!value) this.monthlyRelativeMap.update((m) => ({ ...m, [key]: false }));
  }

  public setMonthlyRelative(key: string, value: boolean): void {
    this.monthlyRelativeMap.update((m) => ({ ...m, [key]: value }));
  }

  public onEndAfterChange(val: number): void {
    this.setRecurrenceFieldMissing('end-after', val == null || isNaN(val));
    if (!isNaN(val) && val >= 1 && val <= 99) this.recurrenceEnd.update((s) => ({ ...s, afterCount: val }));
  }

  private setRecurrenceFieldMissing(key: string, missing: boolean): void {
    this.recurrenceFieldMissingMap.update((m) => ({ ...m, [key]: missing }));
  }

  /** Mirrors isLastDaysMissing: true when the field is currently empty and its containing
   * radio option is the active selection (so disabled/inactive fields never show "Required"). */
  public isRecurrenceFieldMissing(key: string, active: boolean): boolean {
    return active && !!this.recurrenceFieldMissingMap()[key];
  }

  /** Display value for a recurrence number field: null (empty) when the field is flagged
   * missing, otherwise the signal value. The numeric signals keep their last valid value when
   * cleared, so binding them directly would repopulate a cleared field on state restore. */
  public recurrenceFieldValue(key: string, value: number): number | null {
    return this.recurrenceFieldMissingMap()[key] ? null : value;
  }

  // "End by" cannot exceed 366 days from the schedule's start date.
  public endByDpConfig = computed<Partial<BsDatepickerConfig>>(() => {
    const start = this.parseLooseDate(this.startDate());
    if (!start) return this.baseDpConfig;
    const maxDate = new Date(start);
    maxDate.setDate(maxDate.getDate() + 366);
    return { ...this.baseDpConfig, maxDate };
  });

  /** Rejects an "End by" date earlier than the start date, or more than 366 days after it.
   * The datepicker's maxDate only blocks the calendar popup — a typed value bypasses it, so
   * validate the control too. */
  private endByWithinRangeValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const end = this.parseLooseDate(control.value);
      const start = this.parseLooseDate(this.startDateCtrl.value);
      if (!end || !start) return null;
      if (end < start) return { endByBeforeStart: true };
      const maxDate = new Date(start);
      maxDate.setDate(maxDate.getDate() + 366);
      return end > maxDate ? { endByTooFar: true } : null;
    };
  }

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
    this.recurrenceToggleDisabled.set(false);
    this.recurrenceDefaultsSeeded = false;
    this.autoFilledStartDate = false;
    this.autoFilledStartTime = false;
    this.relativeToSelectedDateMap.set({});
    this.monthlyRelativeMap.set({});
    this.recipients.set([]);
    this.recipientsHaveBeenSet.set(false);
    this.enteredDateRange.set(null);
    this.capturedDateRangesMap.set(new Map());
    this.lastDaysMap.set({});
    this.recurrenceTab.set('weekly');
    this.daily.set({ type: 'every', every: 1 });
    this.weekly.set({ every: 1, days: [] });
    this.monthly.set({ type: 'day', day: 1, every: 1, week: 'First', weekDay: 'Monday', weekEvery: 1 });
    this.yearly.set({
      type: 'month',
      month: 'January',
      day: 1,
      week: 'First',
      weekDay: 'Monday',
      weekMonth: 'January',
    });
    this.recurrenceEnd.set({ type: 'after', afterCount: 10 });
    this.recurrenceFieldMissingMap.set({});
    this.endByDateCtrl.reset('');
    this.currentView.set('general');
    this.entryRedirectDone = false;
    this.cachedSelectionCriteriaPayload.set(null);
    this.cachedCriteriaSnapshot.set(null);
    this.dateSettingOverrides.set(new Map());
  }

  public getStateForStorage(): ScheduleReportState {
    return {
      reportName: this.reportNameCtrl.value,
      startDate: this.startDateCtrl.value,
      startTime: this.startTimeCtrl.value,
      dateSettings: this.dateSettings(),
      dateSettingsMap: this.dateSettingsMap(),
      capturedDateRangesMap: Object.fromEntries(this.capturedDateRangesMap()),
      lastDaysMap: this.lastDaysMap(),
      expandedParamKeys: Array.from(this.expandedParamKeys()),
      recipients: this.recipients(),
      recipientsInitialized: this.recipientsHaveBeenSet(),
      setupRecurrence: this.setupRecurrence(),
      relativeToSelectedDateMap: this.relativeToSelectedDateMap(),
      monthlyRelativeMap: this.monthlyRelativeMap(),
      recurrenceTab: this.recurrenceTab(),
      daily: this.daily(),
      weekly: this.weekly(),
      monthly: this.monthly(),
      yearly: this.yearly(),
      recurrenceEnd: this.recurrenceEnd(),
      recurrenceFieldMissingMap: this.recurrenceFieldMissingMap(),
      endByDate: this.endByDateCtrl.value,
      currentView: this.currentView(),
      generalSubmitted: this.generalSubmitted(),
      settingsSubmitted: this.settingsSubmitted(),
      criteriaSubmitted: this.criteriaSubmitted(),
    };
  }

  public restoreState(state: ScheduleReportState): void {
    if (!state) return;
    this.isRestoringState = true;
    if (state.reportName) this.reportNameCtrl.setValue(state.reportName);
    if (state.startDate) this.startDateCtrl.setValue(state.startDate);
    if (state.startTime) this.startTimeCtrl.setValue(state.startTime);
    this.dateSettings.set(state.dateSettings ?? 'keep');
    if (state.dateSettingsMap) this.dateSettingsMap.set(state.dateSettingsMap);
    if (state.capturedDateRangesMap)
      this.capturedDateRangesMap.set(new Map(Object.entries(state.capturedDateRangesMap)));
    if (state.lastDaysMap) this.lastDaysMap.set(state.lastDaysMap);
    if (state.expandedParamKeys) this.expandedParamKeys.set(new Set(state.expandedParamKeys));
    this.recipients.set(state.recipients ?? []);
    this.recipientsHaveBeenSet.set(state.recipientsInitialized ?? false);
    this.setupRecurrence.set(state.setupRecurrence ?? false);
    // Restored state already carries the user's patterns, so don't reseed defaults over them.
    this.recurrenceDefaultsSeeded = true;
    this.relativeToSelectedDateMap.set(state.relativeToSelectedDateMap ?? {});
    this.monthlyRelativeMap.set(state.monthlyRelativeMap ?? {});
    this.recurrenceTab.set(state.recurrenceTab ?? 'daily');
    if (state.daily) this.daily.set(state.daily);
    if (state.weekly) this.weekly.set(state.weekly);
    if (state.monthly) this.monthly.set(state.monthly);
    if (state.yearly) this.yearly.set(state.yearly);
    if (state.recurrenceEnd) this.recurrenceEnd.set(state.recurrenceEnd);
    if (state.recurrenceFieldMissingMap) this.recurrenceFieldMissingMap.set(state.recurrenceFieldMissingMap);
    if (state.endByDate) this.endByDateCtrl.setValue(state.endByDate);
    // 'general' is the graph/profile-only view — a user-report can never land there, so a
    // restored 'general' (e.g. saved before the entry-redirect effect fired) must be corrected
    // rather than trusted, or reopening the pill would show the wrong title/report-name field.
    const restoredView = state.currentView ?? 'general';
    this.currentView.set(
      this.isUserReport() && restoredView === 'general'
        ? this.hasSelectionCriteria()
          ? 'criteria'
          : 'settings'
        : restoredView
    );
    this.entryRedirectDone = true;
    this.generalSubmitted.set(state.generalSubmitted ?? false);
    this.settingsSubmitted.set(state.settingsSubmitted ?? false);
    this.criteriaSubmitted.set(state.criteriaSubmitted ?? false);
    this.isRestoringState = false;
  }

  private hasMissingLastDays(): boolean {
    if (this.reportType() === 'ReporTrack Group' && this.groupDateParams().length > 0) {
      return this.groupDateParams().some((group) =>
        group.params.some((param) =>
          this.isLastDaysMissing(
            this.groupParamKey(group.reportOID, param),
            this.getGroupDateSetting(group.reportOID, param) === 'auto'
          )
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
    this.currentView.set('settings');
  }

  /** Copies DatesRelative/Monthly (always) and PredicateValues (only for the "Last N days"
   * choice) from the mutated report-definition date params onto the matching entries already
   * sitting in cachedSelectionCriteriaPayload, so the final scheduling payload (built from that
   * cache) reflects the Last-N-days/Fixed-dates choice. "Fixed dates" leaves PredicateValues
   * untouched — the definition's copy is never populated for prompt-for-values params, so
   * copying it there would blow away the user-entered dates already cached from the criteria
   * step. */
  private syncDateSettingsIntoCachedPayload(): void {
    const cached = this.cachedSelectionCriteriaPayload();
    if (!cached) return;

    const patch = (target: ReporTrackReportParameter, source: ReporTrackReportParameter): void => {
      target.DatesRelative = source.DatesRelative;
      target.Monthly = source.Monthly;
      target.Operator = source.Operator;
      if (source.DatesRelative) target.PredicateValues = source.PredicateValues;
    };

    const resolveSource = (source: ReporTrackReportParameter, key: string): ReporTrackReportParameter => {
      return this.dateSettingOverrides().get(key) ?? source;
    };

    const cachedGroupItems = cached.groupItems;
    if (cachedGroupItems?.length) {
      this.groupItemDefinitions().forEach((item) => {
        const groupItem = cachedGroupItems.find((g) => g.reportOID === item.reportOID);
        if (!groupItem) return;
        (item.parameters || []).forEach((source) => {
          const key = this.groupParamKey(item.reportOID, source);
          const resolvedSource = resolveSource(source, key);
          const target =
            groupItem.parameters?.find((p) => this.sameParam(p, source)) ??
            groupItem.predefined?.find((p) => this.sameParam(p, source));
          if (target) patch(target, resolvedSource);
        });
      });
      return;
    }

    this.dateRangeParameters().forEach((source) => {
      const key = this.paramKey(source);
      const resolvedSource = resolveSource(source, key);
      const target =
        cached.parameters?.find((p) => this.sameParam(p, source)) ??
        cached.predefined?.find((p) => this.sameParam(p, source));
      if (target) patch(target, resolvedSource);
    });
  }

  /** Applies the Last-N-days/Fixed-dates choice (captured as clones in dateSettingOverrides)
   * directly onto a parameter list, keyed by the supplied key builder. Used by the final payload
   * builders so date settings survive even for reports with no selection-criteria step — where
   * cachedSelectionCriteriaPayload is null and syncDateSettingsIntoCachedPayload has nothing to
   * patch. Returns a new array; matched date params are replaced by copies carrying the override's
   * DatesRelative/Monthly/Operator and (for "Last N days") its recomputed PredicateValues. */
  private applyDateOverrides(
    params: ReporTrackReportParameter[],
    keyFor: (p: ReporTrackReportParameter) => string
  ): ReporTrackReportParameter[] {
    const overrides = this.dateSettingOverrides();
    if (overrides.size === 0) return params;
    return params.map((param) => {
      const override = overrides.get(keyFor(param));
      if (!override) return param;
      return {
        ...param,
        DatesRelative: override.DatesRelative,
        Monthly: override.Monthly,
        Operator: override.Operator,
        PredicateValues: override.DatesRelative ? override.PredicateValues : param.PredicateValues,
      };
    });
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
    if (!this.selectionCriteriaRef()?.isValid()) {
      // Previously a silent return, which read as a dead button once criteriaSubmitted had already
      // painted the offending field — the app-wide wording for a blocked submit (Bug 1765555).
      this.toastService.genericToast('Cannot Save Form', 'One or more problems found', 'error');
      return;
    }
    this.captureEnteredDateRange();
    // Crystal: the host rebuilds crystalParams from these answers before we save.
    const snapshot = this.cachedCriteriaSnapshot();
    if (this.isCrystalReport() && snapshot) this.criteriaCaptured.emit(snapshot);
    this.currentView.set('settings');
  }

  public buildCriteriaSnapshot(): SelectionCriteriaSnapshot | null {
    return this.selectionCriteriaRef()?.buildSnapshot() ?? this.cachedCriteriaSnapshot();
  }

  /** Identity match for a ReporTrackReportParameter across differently-built copies of the same
   * logical parameter (definition vs criteria-built vs cached payload) — OID when present,
   * DisplayName otherwise. */
  private sameParam(a: ReporTrackReportParameter, b: ReporTrackReportParameter): boolean {
    return (a.OID ?? a.DisplayName) === (b.OID ?? b.DisplayName);
  }

  /** Pull entered date ranges from the criteria payload for ALL date params. */
  private captureEnteredDateRange(): void {
    const payload = this.selectionCriteriaRef()?.buildPayload();
    const topParams = payload?.parameters?.length ? payload.parameters : null;
    const allBuilt = topParams ?? payload?.groupItems?.flatMap((g) => g.parameters ?? []) ?? [];
    const rangesMap = new Map<string, { start: string; end: string }>();
    this.dateRangeParameters().forEach((param) => {
      const built = allBuilt.find((p) => this.sameParam(p, param));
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
      // Settings -> back to criteria (date settings now render inline on the settings screen).
      if (this.hasSelectionCriteria()) this.currentView.set('criteria');
      return;
    }
    this.currentView.set('general');
  }

  public isSaving = signal(false);

  public onDateSettingsChange(value: 'keep' | 'auto' | 'monthly'): void {
    this.dateSettings.set(value);
  }

  public onRecipientsChanged(recipients: Recipient[]): void {
    this.recipients.set(recipients);
    this.recipientsHaveBeenSet.set(true);
  }

  /** Applies the per-parameter Last-N-days/Fixed-dates choice directly onto the report
   * definition's date parameters, ahead of the settings screen. "Last N days": DatesRelative =
   * true, Monthly = false, PredicateValues recalculated as [today - N days, today]. "Fixed
   * dates": DatesRelative = false, Monthly = false, PredicateValues left as entered. */
  private applyDateSettingsToParameters(): void {
    if (!this.isUserReport()) return;
    const today = new Date();

    const getWorkingParam = (p: ReporTrackReportParameter, key: string): ReporTrackReportParameter => {
      const existing = this.dateSettingOverrides().get(key);
      if (existing) return existing;
      const clone = this.cloneParameter(p);
      this.dateSettingOverrides.update((state) => {
        const next = new Map(state);
        next.set(key, clone);
        return next;
      });
      return clone;
    };

    const applyToParam = (p: ReporTrackReportParameter, key: string): void => {
      const workingParam = getWorkingParam(p, key);
      if ((this.dateSettingsMap()[key] ?? 'keep') === 'auto') {
        workingParam.DatesRelative = true;
        workingParam.Monthly = false;
        const days = this.getLastDaysValue(key);
        if (days != null) {
          const start = new Date(today);
          start.setDate(start.getDate() - days);
          workingParam.Operator = 'Between';
          workingParam.PredicateValues = [
            { ...(workingParam.PredicateValues?.[0] ?? {}), OID: 0, Name: this.formatShortDate(start) },
            { ...(workingParam.PredicateValues?.[1] ?? {}), OID: 0, Name: this.formatShortDate(today) },
          ];
        }
      } else {
        workingParam.DatesRelative = false;
        workingParam.Monthly = false;
      }
    };

    // For group reports (e.g. document groups) each item's date params carry their own
    // settings, keyed by "reportOID:paramKey" via groupParamKey — the same key the UI writes
    // through setGroupDateSetting. The top-level dateRangeParameters() falls back to these same
    // group params but keys them by the bare paramKey, so running that loop for a group would
    // always miss the stored 'auto'/'keep' choice and fall through to the else branch. Handle
    // each report type with the key its UI actually uses.
    // Drive the group loop from groupDateParams() — the exact set of params the UI renders
    // toggles for — so every param the user can set 'auto'/'keep' on gets applied. Iterating
    // item.parameters with a narrower Between/NotBetween-only filter missed params the UI still
    // exposed (e.g. other date operators), leaving their choice silently dropped.
    // Legacy: loops through Me.ReporTrackReport.Parameters.Item(i) and updates each.
    if (this.reportType() === 'ReporTrack Group') {
      this.groupDateParams().forEach((group) => {
        group.params.forEach((p) => applyToParam(p, this.groupParamKey(group.reportOID, p)));
      });
    } else {
      // Single report / single document: params live on the report definition and the UI keys
      // them by the bare paramKey via setDateSetting.
      this.dateRangeParameters().forEach((p) => applyToParam(p, this.paramKey(p)));
    }
  }

  /** Std-report counterpart of applyDateSettingsToParameters: writes Last-N-days/Fixed-dates
   * onto stdDateFieldPair's From/To Values before StdReportStart. Fixed dates (default) leaves
   * the fields as entered on the criteria form. */
  private applyDateSettingsToStdFields(stdDef: StdReport | null): StdReport | null {
    if (!stdDef) return null;
    const pair = this.stdDateFieldPair();
    if (!pair) return stdDef;

    const key = this.paramKey({ OID: pair.fromField.FieldID });
    if ((this.dateSettingsMap()[key] ?? 'keep') !== 'auto') return stdDef;

    const days = this.getLastDaysValue(key);
    if (days == null) return stdDef;

    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - days);

    const fields = (stdDef.Fields ?? []).map((field) => {
      if (field.FieldID === pair.fromField.FieldID) {
        return { ...field, Values: [{ OID: 0, Name: this.formatShortDate(start), Code: '' }] };
      }
      if (field.FieldID === pair.toField.FieldID) {
        return { ...field, Values: [{ OID: 0, Name: this.formatShortDate(today), Code: '' }] };
      }
      return field;
    });
    return { ...stdDef, Fields: fields };
  }

  private cloneParameter(param: ReporTrackReportParameter): ReporTrackReportParameter {
    return {
      ...param,
      PredicateValues: param.PredicateValues?.map((value) => ({ ...value })),
    };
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

    if (!this.reportDefinition() && this.groupDateParams().length === 0 && !this.hasDateParameters()) {
      return dateParams;
    }

    // Gather parameters from every document's report definition. Each ReporTrackDocument
    // exposes its parameters on Report.Parameters, so flatten across all documents.
    const documentParameters = this.documentResponses().flatMap((document) => document.Report?.Parameters ?? []);

    // Filter date parameters that need relative date checking
    documentParameters.forEach((param) => {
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
      if (this.dateRangeParameters().length === 0 && this.groupDateParams().length === 0) {
        return {
          valid: false,
          message: 'No valid date parameters found for scheduling',
        };
      }
    }

    return { valid: true };
  }

  /** Single source of truth pairing each required recurrence number field with the condition
   * under which it is active (visible/enabled). Both hasMissingRecurrenceFields and the template
   * [errorMessage] bindings check emptiness against these keys — adding a field here keeps
   * validation and the red-border display from drifting apart. */
  private readonly recurrenceFieldChecks: { key: string; active: () => boolean }[] = [
    { key: 'daily-every', active: () => this.recurrenceTab() === 'daily' && this.daily().type === 'every' },
    { key: 'weekly-every', active: () => this.recurrenceTab() === 'weekly' },
    { key: 'monthly-day', active: () => this.recurrenceTab() === 'monthly' && this.monthly().type === 'day' },
    { key: 'monthly-every', active: () => this.recurrenceTab() === 'monthly' && this.monthly().type === 'day' },
    { key: 'monthly-weekEvery', active: () => this.recurrenceTab() === 'monthly' && this.monthly().type === 'weekday' },
    { key: 'yearly-day', active: () => this.recurrenceTab() === 'yearly' && this.yearly().type === 'month' },
    { key: 'end-after', active: () => this.recurrenceEnd().type === 'after' },
  ];

  /** Blocks scheduling when the "End by" recurrence option is active and its date is out of range. */
  private hasInvalidEndByDate(): boolean {
    return this.setupRecurrence() && this.recurrenceEnd().type === 'by' && this.endByDateCtrl.invalid;
  }

  /** Mirrors hasMissingLastDays: blocks scheduling when any active recurrence number field is empty,
   * or the Weekly tab has no day selected (mirrors the template's "At least one day is required"). */
  private hasMissingRecurrenceFields(): boolean {
    if (!this.setupRecurrence()) return false;
    if (this.recurrenceTab() === 'weekly' && this.weekly().days.length === 0) return true;
    return this.recurrenceFieldChecks.some((f) => this.isRecurrenceFieldMissing(f.key, f.active()));
  }

  /** Returns true when all schedule fields pass validation — used by the host's post-save dialog (AB#1789014). */
  public isSchedulePanelValid(): boolean {
    return this.isSettingsFormValid() && !this.hasMissingRecurrenceFields() && !this.hasInvalidEndByDate() && !this.hasMissingLastDays();
  }

  /** Marks schedule fields as touched so validation errors surface when triggered from the host (AB#1789014). */
  public markScheduleTouched(): void {
    this.settingsSubmitted.set(true);
    this.startDateCtrl.markAsTouched();
    this.startTimeCtrl.markAsTouched();
  }

  public onScheduleGraph(): void {
    if (this.isMaintenanceEdit()) {
      this.onMaintenanceSave();
      return;
    }
    this.settingsSubmitted.set(true);
    this.startDateCtrl.markAsTouched();
    this.startTimeCtrl.markAsTouched();
    if (
      !this.isSettingsFormValid() ||
      this.isSaving() ||
      this.hasMissingRecurrenceFields() ||
      this.hasInvalidEndByDate() ||
      this.hasMissingLastDays()
    )
      return;

    // Legacy validation from DataSaveNew / btnSchedule_Click
    const validation = this.validateScheduleFields();
    if (!validation.valid) {
      if (validation.message) {
        this.toastService.genericToast('Validation Error', validation.message, 'error');
      }
      return;
    }
    if (this.isCrystalReport() && !this.crystalParams()) {
      this.toastService.genericToast(
        'Schedule failed',
        'Report parameters are unavailable. Reopen the report and try again.',
        'error'
      );
      return;
    }

    // Re-check the host's own layout right now — the drawer's own inputs are a stale snapshot from
    // when it opened, so this is what actually catches a field removed while it stayed open. Chained
    // with `.then()` rather than `await` so the (far more common) no-validator path stays fully
    // synchronous — every other caller/test relies on that.
    const validateFields = this.validateFieldsBeforeSubmit();
    if (validateFields) {
      validateFields().then((fieldError) => {
        if (fieldError) {
          this.toastService.ErrorToast('Unable to schedule', fieldError);
          return;
        }
        this.submitSchedule();
      });
      return;
    }
    this.submitSchedule();
  }

  /** The actual submit, past every pre-flight guard (settings, recurrence, date params, host field check). */
  private submitSchedule(): void {
    const recipients = this.validRecipients();

    // Legacy CheckParamsForDates workflow - validate and prepare date parameters
    if (this.isUserReport() && this.hasDateParameters()) {
      const dateParams = this.checkParamsForDates();
      if (dateParams.length > 0) {
        // Date parameters exist - apply the user's relative date choice
        this.applyDateSettingsToParameters();
        this.syncDateSettingsIntoCachedPayload();
      }
    }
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
          if (this.isUserReport() && !this.isCrystalReport()) {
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
    // Prefer server-adjusted date/time (legacy TimezonesGet), matching the recurrence math below.
    const effectiveDate = this.serverDate() || this.startDateCtrl.value;
    const effectiveTime = this.serverTime() || this.startTimeCtrl.value;
    const base: ScheduleReportRequest = {
      reportName,
      userReportName: reportName,
      reportType: this.reportType(),
      startDate: effectiveDate,
      startTime: effectiveTime,
      recipients: recipients.map((r) => ({ id: r.id, name: r.name, sendEmail: r.sendEmail })),
    };

    // When the user set up a recurrence, build the full Recrobj + computed run-date list
    // (legacy Utilities.Recurrence output). Otherwise scheduleReport falls back to a single run.
    const recurrencePayload = this.buildRecurrencePayload(effectiveDate, effectiveTime);
    if (recurrencePayload) {
      base.recurrence = recurrencePayload.recurrence;
      base.scheduleDates = recurrencePayload.dates;
    }

    if (this.isUserReport()) {
      if (this.scheduleType() === 'standard-report') {
        base.reportName = this.stdReportDefinition()?.Name || this.initialReportName() || reportName;
        base.userReportName = this.initialReportName() || base.reportName;
        const stdCrystalParams = this.crystalParams();
        if (this.isCrystalReport() && stdCrystalParams) {
          base.reportType = 'Crystal';
          base.params = [stdCrystalParams];
          return base;
        }
        base.reportType = 'M';
        return base;
      }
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
      base.reportType = this.isCrystalReport() ? 'Crystal' : 'ReporTrack';
      const crystalParams = this.crystalParams();
      if (this.isCrystalReport() && crystalParams) {
        base.params = [crystalParams];
      }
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

  /**
   * Builds the legacy Recrobj (RecurrencePatternDefn) plus its computed run-date list from the
   * recurrence UI, mirroring Utilities.Recurrence.JanusToMidasObject + DatesGet. Returns null when
   * the user did not enable recurrence, so scheduleReport falls back to a single occurrence.
   *
   * Enum mappings (from Janus.Windows.Schedule via legacy VB):
   *  - SelectedWeekDays / DayOfWeek bitmask: Sunday=1, Monday=2, Tuesday=4 ... Saturday=64.
   *  - Occurence (OccurrenceInMonth): First=1, Second=2, Third=3, Fourth=4, Last=5.
   *  - MonthOfYear: 1-12. RecurrenceEndMode: "O" (occurrences) / "E" (end date).
   */
  private buildRecurrencePayload(
    effectiveDate: string,
    effectiveTime: string
  ): { recurrence: RecurrencePatternDefn; dates: string[] } | null {
    if (!this.setupRecurrence()) return null;

    const start = this.parseLooseDate(effectiveDate);
    if (!start) return null;

    const time = this.parseLooseTime(effectiveTime) ?? { h: 0, m: 0 };
    const pad = (n: number) => String(n).padStart(2, '0');
    const startTime = `${pad(time.h)}:${pad(time.m)}:00`;
    // EndTime mirrors the Janus default of start + 30 minutes (DisplayEndTime is off in the sidebar).
    const endMinutes = (time.h * 60 + time.m + 30) % 1440;
    const endTime = `${pad(Math.floor(endMinutes / 60))}:${pad(endMinutes % 60)}:00`;

    const end = this.recurrenceEnd();
    const recurrence: RecurrencePatternDefn = {
      DailyWeekDay: false,
      DailyWeekend: false,
      DayOfMonth: 0,
      DayOfWeek: 0,
      Duration: 0,
      EndAfterOccurences: end.type === 'after' ? Math.max(1, end.afterCount) : 0,
      EndDate: this.formatShortDate(start),
      EndTime: endTime,
      IntervalTime: 0,
      MonthOfYear: 0,
      OID: 0,
      Occurence: 0,
      RecurrenceEndMode: end.type === 'after' ? 'O' : 'E',
      RecurrencePattern: 'Daily',
      SelectedWeekDays: 0,
      StartDate: `${this.formatShortDate(start)} 00:00:00`,
      StartTime: startTime,
    };

    const tab = this.recurrenceTab();
    if (tab === 'daily') {
      const daily = this.daily();
      recurrence.RecurrencePattern = 'Daily';
      if (daily.type === 'weekday') recurrence.DailyWeekDay = true;
      else if (daily.type === 'weekend') recurrence.DailyWeekend = true;
      else recurrence.IntervalTime = Math.max(1, daily.every);
    } else if (tab === 'weekly') {
      const weekly = this.weekly();
      recurrence.RecurrencePattern = 'Weekly';
      recurrence.IntervalTime = Math.max(1, weekly.every);
      // SelectedWeekDays is a Janus bitmask (Sun=1..Sat=64). Each weekday is a distinct bit,
      // so summing 2^index yields the same value as OR-ing the flags (bitwise ops are lint-banned).
      recurrence.SelectedWeekDays = weekly.days.reduce((mask, day) => {
        const idx = this.weekDays.indexOf(day);
        return idx >= 0 ? mask + Math.pow(2, idx) : mask;
      }, 0);
    } else if (tab === 'monthly') {
      const monthly = this.monthly();
      if (monthly.type === 'weekday') {
        recurrence.RecurrencePattern = 'MontNth';
        recurrence.Occurence = this.monthlyWeekOptions.indexOf(monthly.week) + 1;
        recurrence.DayOfWeek = Math.pow(2, this.weekDays.indexOf(monthly.weekDay));
        recurrence.IntervalTime = Math.max(1, monthly.weekEvery);
      } else {
        recurrence.RecurrencePattern = 'Monthly';
        recurrence.DayOfMonth = Math.max(1, monthly.day);
        recurrence.IntervalTime = Math.max(1, monthly.every);
      }
    } else {
      const yearly = this.yearly();
      if (yearly.type === 'weekday') {
        recurrence.RecurrencePattern = 'YearNth';
        recurrence.MonthOfYear = this.monthNames.indexOf(yearly.weekMonth) + 1;
        recurrence.Occurence = this.monthlyWeekOptions.indexOf(yearly.week) + 1;
        recurrence.DayOfWeek = Math.pow(2, this.weekDays.indexOf(yearly.weekDay));
      } else {
        recurrence.RecurrencePattern = 'Yearly';
        recurrence.MonthOfYear = this.monthNames.indexOf(yearly.month) + 1;
        recurrence.DayOfMonth = Math.max(1, yearly.day);
      }
    }

    const dates = this.computeScheduleDates(start);
    // Legacy Report_Schedule sets EndDate to the last computed run date.
    if (dates.length) recurrence.EndDate = dates[dates.length - 1];
    return { recurrence, dates };
  }

  /** Generates the run-date list for the active recurrence pattern (legacy Recurrence.DatesGet /
   * Janus GetOccurrences). Bounded by the "End after N occurrences" count or the "End by" date. */
  private computeScheduleDates(start: Date): string[] {
    const end = this.recurrenceEnd();
    const byDate = end.type === 'by' ? this.parseLooseDate(this.endByDateCtrl.value) : null;
    const limit = end.type === 'after' ? Math.max(1, end.afterCount) : 3660;
    const MAX_ITER = 200000;
    const results: Date[] = [];
    // Whole-day anchors avoid DST/time drift.
    const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const beyondEnd = (d: Date) => !!byDate && d > byDate;

    const tab = this.recurrenceTab();
    if (tab === 'daily') {
      const daily = this.daily();
      const step = daily.type === 'every' ? Math.max(1, daily.every) : 1;
      const d = new Date(startDay);
      let iter = 0;
      while (results.length < limit && iter++ < MAX_ITER) {
        if (beyondEnd(d)) break;
        const dow = d.getDay();
        const isWeekday = dow >= 1 && dow <= 5;
        const isWeekend = dow === 0 || dow === 6;
        if (
          daily.type === 'every' ||
          (daily.type === 'weekday' && isWeekday) ||
          (daily.type === 'weekend' && isWeekend)
        ) {
          results.push(new Date(d));
        }
        d.setDate(d.getDate() + step);
      }
    } else if (tab === 'weekly') {
      const weekly = this.weekly();
      const selected = new Set(weekly.days.map((day) => this.weekDays.indexOf(day)).filter((i) => i >= 0));
      if (selected.size === 0) return [];
      const N = Math.max(1, weekly.every);
      const anchor = new Date(startDay);
      anchor.setDate(startDay.getDate() - startDay.getDay()); // Sunday of the start week
      const d = new Date(startDay);
      let iter = 0;
      while (results.length < limit && iter++ < MAX_ITER) {
        if (beyondEnd(d)) break;
        const weekStart = new Date(d);
        weekStart.setDate(d.getDate() - d.getDay());
        const weekOffset = Math.round((weekStart.getTime() - anchor.getTime()) / (7 * 86400000));
        if (weekOffset % N === 0 && selected.has(d.getDay())) results.push(new Date(d));
        d.setDate(d.getDate() + 1);
      }
    } else if (tab === 'monthly' && this.monthly().type === 'day') {
      const monthly = this.monthly();
      const day = Math.max(1, monthly.day);
      const N = Math.max(1, monthly.every);
      for (let k = 0, iter = 0; results.length < limit && iter++ < MAX_ITER; k++) {
        const d = this.monthlyDate(startDay, k * N, day);
        if (!d) continue;
        if (d < startDay) continue;
        if (beyondEnd(d)) break;
        results.push(d);
      }
    } else if (tab === 'monthly') {
      const monthly = this.monthly();
      const occurrence = this.monthlyWeekOptions.indexOf(monthly.week);
      const weekday = this.weekDays.indexOf(monthly.weekDay);
      const N = Math.max(1, monthly.weekEvery);
      for (let k = 0, iter = 0; results.length < limit && iter++ < MAX_ITER; k++) {
        const d = this.nthWeekdayDate(startDay.getFullYear(), startDay.getMonth() + k * N, occurrence, weekday);
        if (!d || d < startDay) continue;
        if (beyondEnd(d)) break;
        results.push(d);
      }
    } else if (this.yearly().type === 'month') {
      const yearly = this.yearly();
      const month = this.monthNames.indexOf(yearly.month);
      const day = Math.max(1, yearly.day);
      for (let y = startDay.getFullYear(), iter = 0; results.length < limit && iter++ < MAX_ITER; y++) {
        const d = this.monthlyDate(new Date(y, month, 1), 0, day);
        if (!d || d < startDay) continue;
        if (beyondEnd(d)) break;
        results.push(d);
      }
    } else {
      const yearly = this.yearly();
      const month = this.monthNames.indexOf(yearly.weekMonth);
      const occurrence = this.monthlyWeekOptions.indexOf(yearly.week);
      const weekday = this.weekDays.indexOf(yearly.weekDay);
      for (let y = startDay.getFullYear(), iter = 0; results.length < limit && iter++ < MAX_ITER; y++) {
        const d = this.nthWeekdayDate(y, month, occurrence, weekday);
        if (!d || d < startDay) continue;
        if (beyondEnd(d)) break;
        results.push(d);
      }
    }

    return results.map((d) => this.formatShortDate(d));
  }

  /** Returns date `day` of the month `monthOffset` months after `base`, or null if that day
   * does not exist in the target month (legacy Janus skips such occurrences). */
  private monthlyDate(base: Date, monthOffset: number, day: number): Date | null {
    const total = base.getFullYear() * 12 + base.getMonth() + monthOffset;
    const year = Math.floor(total / 12);
    const month = total % 12;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    if (day > daysInMonth) return null;
    return new Date(year, month, day);
  }

  /** Returns the date of the Nth (occurrence 0=First..3=Fourth, 4=Last) weekday of a month. */
  private nthWeekdayDate(year: number, monthIndex: number, occurrence: number, weekday: number): Date | null {
    if (weekday < 0 || occurrence < 0) return null;
    const y = year + Math.floor(monthIndex / 12);
    const m = ((monthIndex % 12) + 12) % 12;
    if (occurrence >= 4) {
      // Last: walk back from the last day of the month to the target weekday.
      const last = new Date(y, m + 1, 0);
      const diff = (last.getDay() - weekday + 7) % 7;
      return new Date(y, m, last.getDate() - diff);
    }
    const first = new Date(y, m, 1);
    const offset = (weekday - first.getDay() + 7) % 7;
    const dayNum = 1 + offset + occurrence * 7;
    if (dayNum > new Date(y, m + 1, 0).getDate()) return null;
    return new Date(y, m, dayNum);
  }

  private formatShortDate(d: Date): string {
    return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
  }

  private formatShortTime(d: Date): string {
    const hours = d.getHours() % 12 || 12;
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes} ${d.getHours() >= 12 ? 'PM' : 'AM'}`;
  }

  private parseLooseDate(value: string): Date | null {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec((value ?? '').trim());
    if (!m) return null;
    return new Date(+m[3], +m[1] - 1, +m[2]);
  }

  private parseLooseTime(value: string): { h: number; m: number } | null {
    const t = (value ?? '').trim().replace(/\./g, '').toUpperCase(); // "P.M." -> "PM"
    const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/.exec(t);
    if (!m) return null;
    let h = +m[1];
    if (m[3] === 'PM' && h !== 12) h += 12;
    else if (m[3] === 'AM' && h === 12) h = 0;
    return { h, m: +m[2] };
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

    // STANDARD REPORT (Mumps/Text): Use StdReportStart API with StdReport payload
    const stdDef = this.applyDateSettingsToStdFields(this.stdReportDefinition());
    if (stdDef) {
      return this.scheduleReportingService
        .stdReportStart({ ...stdDef, Scheduled: '1', OutputDevice: undefined }, recurrenceOID)
        .pipe(
          map((response) => {
            if (response?.MessageError && response.MessageError.trim() !== '') {
              if (!this.setupRecurrence()) {
                this.toastService.ErrorToast(
                  `Error in SQL code: ${response.MessageError}\n\nReport processing canceled.`
                );
              } else {
                this.toastService.ErrorToast(
                  `${response.MessageError}\n\nScheduling of this report has been canceled.`
                );
              }
            }
          }),
          catchError((err: unknown) => {
            console.error('[Standard Report] StdReportStart failed:', err);
            return of(void 0);
          })
        ) as Observable<void>;
    }

    // REPORTRACK: Single API call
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

      // Apply the date-setting choice directly (no cached criteria payload to sync through).
      const withDateSettings = this.applyDateOverrides(originalParams, (p) => this.paramKey(p));
      return withDateSettings.map((param) => {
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
    } else {
      // No cached criteria payload to sync through — apply the date-setting choice directly,
      // keyed per group item by "reportOID:paramKey".
      parameters = this.applyDateOverrides(parameters, (p) => this.groupParamKey(item.reportOID, p));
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
      // Apply the date-setting choice directly (no cached criteria payload to sync through).
      const params = this.applyDateOverrides(this.reportParameters() || [], (p) => this.paramKey(p));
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
