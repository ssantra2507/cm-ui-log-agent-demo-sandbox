import { Component, computed, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, AsyncValidatorFn, FormControl, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { catchError, map, Observable, of, switchMap, timer } from 'rxjs';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { SchedReportParams } from 'projects/cm-midas-api/model/schedReportParams';
import { RecipientMultiselectComponent, Recipient } from 'src/cm-core/controls/recipient-multiselect/recipient-multiselect.component';
import { ScheduledReportService, ScheduleReportRequest } from 'src/cm-services/reporting/scheduled-report.service';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import {
  GroupItemDefinition,
  ReportSelectionCriteriaComponent,
  SelectionCriteriaSnapshot,
} from 'src/cm-reporting/report-selection-criteria/report-selection-criteria.component';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const parseMonthYear = (value: string): { month: number; year: number } | null => {
  if (!value) return null;
  const normalized = value.toString().trim().replace(/[ .-]/g, '/');
  const match = /^(\d{1,2})\/(\d{4})$/.exec(normalized);
  if (!match) return null;
  const month = +match[1];
  const year = +match[2];
  if (month < 1 || month > 12) return null;
  return { month, year };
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
  public startMonth = input<string>('');
  public endMonth = input<string>('');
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
    if (type === 'ReporTrack Group' && this.groupItemDefinitions().length > 0) return true;
    return false;
  });
  public canGoBackFromSettings = computed(() => !this.isUserReport() || this.hasSelectionCriteria());
  public scheduleButtonText = computed(() => {
    switch (this.scheduleType()) {
      case 'profile': return 'Schedule profile';
      case 'user-report': return 'Schedule report';
      default: return 'Schedule graph';
    }
  });

  public currentView = signal<'general' | 'criteria' | 'settings'>('general');

  constructor() {
    effect(() => {
      if (this.isUserReport()) {
        const name = this.initialReportName();
        if (name && this.reportNameCtrl.value !== name) {
          this.reportNameCtrl.setValue(name);
        }
        if (this.currentView() === 'general') {
          this.currentView.set(this.hasSelectionCriteria() ? 'criteria' : 'settings');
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

  private parsedStartMonth = computed(() => parseMonthYear(this.startMonth()));
  private parsedEndMonth = computed(() => parseMonthYear(this.endMonth()));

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

  private serverUtcOffset = toSignal(
    this.scheduleReportingService.serverTimeGet().pipe(catchError(() => of(null))),
    { initialValue: null }
  );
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
    this.closeSidebarEvent.emit();
  }

  public onScheduleSettings(): void {
    if (!this.isScheduleFormValid()) return;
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
        switchMap(() =>
          this.scheduleReportingService.reporTrackReportIsNameUnique(name, 0, 'New Report', reportType)
        ),
        map((isUnique) => (isUnique ? null : { duplicate: true })),
        catchError(() => of(null))
      );
    };
  }

  public onCriteriaContinue(): void {
    this.currentView.set('settings');
  }

  public onBack(): void {
    if (this.isUserReport()) {
      this.currentView.set('criteria');
      return;
    }
    this.currentView.set('general');
  }

  public isSaving = signal(false);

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
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (recurrenceOID) => {
          this.isSaving.set(false);
          this.toastService.genericToast('Report scheduled', 'Report has been successfully scheduled.', 'success');
          this.scheduled.emit(recurrenceOID);
          this.closeSidebar();
        },
        error: () => {
          this.isSaving.set(false);
          this.toastService.genericToast('Schedule failed', 'Unable to schedule the report. Please try again.', 'error');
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
      startDate: this.startDateCtrl.value,
      startTime: this.startTimeCtrl.value,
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
