import { Component, computed, CUSTOM_ELEMENTS_SCHEMA, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { catchError, of } from 'rxjs';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { RecipientMultiselectComponent, Recipient } from 'src/cm-core/controls/recipient-multiselect/recipient-multiselect.component';

@Component({
  selector: 'schedule-report',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [ReactiveFormsModule, CmCoreModule, RecipientMultiselectComponent],
  templateUrl: './schedule-report.component.html',
  styleUrls: ['./schedule-report.component.scss'],
})
export class ScheduleReportComponent {
  private scheduleReportingService = inject(ScheduleReportingService);

  public scheduleType = input<'graph' | 'profile'>('graph');
  public startMonth = input<string>('');
  public endMonth = input<string>('');
  public closeSidebarEvent = output<void>();

  public currentView = signal<'general' | 'settings'>('general');

  public reportNameCtrl = new FormControl<string>('', { nonNullable: true });
  public reportName = toSignal(this.reportNameCtrl.valueChanges, { initialValue: '' });
  public dateSettings = signal<'keep' | 'auto'>('keep');

  private static readonly MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  private parseMonthYear(value: string): { month: number; year: number } | null {
    if (!value) return null;
    const normalized = value.toString().trim().replace(/[ .-]/g, '/');
    const match = /^(\d{1,2})\/(\d{4})$/.exec(normalized);
    if (!match) return null;
    const month = +match[1];
    const year = +match[2];
    if (month < 1 || month > 12) return null;
    return { month, year };
  }

  private formatMonthYear(value: string): string {
    const parsed = this.parseMonthYear(value);
    return parsed ? `${ScheduleReportComponent.MONTH_NAMES[parsed.month - 1]} ${parsed.year}` : '';
  }

  public monthRangeLabel = computed(() => {
    const start = this.formatMonthYear(this.startMonth());
    const end = this.formatMonthYear(this.endMonth());
    return start && end ? `${start} - ${end}` : '';
  });

  public monthRangeCount = computed(() => {
    const start = this.parseMonthYear(this.startMonth());
    const end = this.parseMonthYear(this.endMonth());
    if (!start || !end) return 0;
    return (end.year - start.year) * 12 + (end.month - start.month);
  });
  public startDateCtrl = new FormControl<string>('', { nonNullable: true });
  public startTimeCtrl = new FormControl<string>('', { nonNullable: true });
  public startDate = toSignal(this.startDateCtrl.valueChanges, { initialValue: '' });
  public startTime = toSignal(this.startTimeCtrl.valueChanges, { initialValue: '' });
  public setupRecurrence = signal(false);
  public recipients = signal<Recipient[]>([]);

  public isScheduleFormValid = computed(() => {
    const len = this.reportName().length;
    return len > 0 && len <= 25;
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

  public onBack(): void {
    this.currentView.set('general');
  }

  public onScheduleGraph(): void {
    // TODO: Save and close
  }
}
