import { Component, computed, CUSTOM_ELEMENTS_SCHEMA, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { CMValidators } from 'src/cm-core/classes/validators';
import { catchError, of } from 'rxjs';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { RecipientMultiselectComponent, Recipient } from 'src/cm-core/controls/recipient-multiselect/recipient-multiselect.component';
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
  private customValidators = new CMValidators();

  public scheduleType = input<'graph' | 'profile' | 'user-report'>('graph');
  public startMonth = input<string>('');
  public endMonth = input<string>('');
  public reportDefinition = input<ReporTrackReport | null>(null);
  public initialReportName = input<string>('');
  public reportType = input<string>('');
  public functionList = input<ISymplDropdownOption[]>([]);
  public hasDocumentSelectionCriteria = input<boolean>(false);
  public groupItemDefinitions = input<GroupItemDefinition[]>([]);
  public selectionSnapshot = input<SelectionCriteriaSnapshot | null>(null);
  public closeSidebarEvent = output<void>();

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
  });
  public reportName = toSignal(this.reportNameCtrl.valueChanges, { initialValue: '' });
  private reportNameStatus = toSignal(this.reportNameCtrl.statusChanges, { initialValue: this.reportNameCtrl.status });

  public reportNameError = computed(() => {
    this.reportName();
    this.reportNameStatus();
    const errors = this.reportNameCtrl.errors;
    if (!errors) return '';
    if (errors.invalidCacheCharacters) {
      return CMValidators.noInvalidCacheCharactersErrMsg(errors.invalidCacheCharacters);
    }
    return '';
  });
  public dateSettings = signal<'keep' | 'auto'>('keep');
  public startDateCtrl = new FormControl<string>('', {
    nonNullable: true,
    validators: [Validators.required, this.customValidators.dateSyntaxValidator('Start date')],
  });
  public startTimeCtrl = new FormControl<string>('', {
    nonNullable: true,
    validators: [Validators.required, this.customValidators.validateTime()],
  });
  public startDate = toSignal(this.startDateCtrl.valueChanges, { initialValue: '' });
  public startTime = toSignal(this.startTimeCtrl.valueChanges, { initialValue: '' });
  private startDateStatus = toSignal(this.startDateCtrl.statusChanges, { initialValue: this.startDateCtrl.status });
  private startTimeStatus = toSignal(this.startTimeCtrl.statusChanges, { initialValue: this.startTimeCtrl.status });

  public settingsSubmitted = signal(false);

  public startDateError = computed(() => {
    this.startDate();
    this.startDateStatus();
    const errors = this.startDateCtrl.errors;
    if (!errors) return '';
    if (errors.required) return this.settingsSubmitted() ? 'Required' : '';
    if (errors.dateSyntax) return 'Invalid date';
    if (errors.yearTooHigh) return 'Must be before 2700';
    return '';
  });

  public startTimeError = computed(() => {
    this.startTime();
    this.startTimeStatus();
    const errors = this.startTimeCtrl.errors;
    if (!errors) return '';
    if (errors.required) return this.settingsSubmitted() ? 'Required' : '';
    if (errors.invalidTime) return 'Invalid time';
    return '';
  });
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
    const len = this.reportName().length;
    return len > 0 && len <= 25 && this.reportNameCtrl.valid;
  });

  public isSettingsFormValid = computed(() => {
    this.startDateStatus();
    this.startTimeStatus();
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

  public onScheduleGraph(): void {
    this.settingsSubmitted.set(true);
    this.startDateCtrl.markAsTouched();
    this.startTimeCtrl.markAsTouched();
    if (!this.isSettingsFormValid()) return;
    // TODO: Save and close
  }
}
