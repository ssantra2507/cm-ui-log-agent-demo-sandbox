import {
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { catchError, of } from 'rxjs';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import {
  RecipientMultiselectComponent,
  Recipient,
} from 'src/cm-core/controls/recipient-multiselect/recipient-multiselect.component';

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
  imports: [ReactiveFormsModule, CmCoreModule, RecipientMultiselectComponent],
  providers: [ScheduleReportingService],
  templateUrl: './schedule-report.component.html',
  styleUrls: ['./schedule-report.component.scss'],
  host: {
    '[class.user-report-mode]': 'scheduleType() === "user-report"',
  },
})
export class ScheduleReportComponent implements OnInit {
  private scheduleReportingService = inject(ScheduleReportingService);
  private fb = inject(UntypedFormBuilder);

  public scheduleType = input<'graph' | 'profile' | 'user-report'>('graph');
  public startMonth = input<string>('');
  public endMonth = input<string>('');
  public reportTitle = input<string>('');
  public showSidebar = input<boolean>(false);
  public closeSidebarEvent = output<void>();

  public currentView = signal<'general' | 'settings' | 'criteria'>('general');

  public reportNameCtrl = new FormControl<string>('', { nonNullable: true });
  public reportName = toSignal(this.reportNameCtrl.valueChanges, { initialValue: '' });
  public dateSettings = signal<'keep' | 'auto'>('keep');
  public startDateCtrl = new FormControl<string>('', { nonNullable: true });
  public startTimeCtrl = new FormControl<string>('', { nonNullable: true });
  public criteriaForm!: UntypedFormGroup;
  public startDate = toSignal(this.startDateCtrl.valueChanges, { initialValue: '' });
  public startTime = toSignal(this.startTimeCtrl.valueChanges, { initialValue: '' });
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
  public selectedCriteria = signal<'fixed' | 'last' | 'monthly' | ''>('');
  public facilitySearchText = signal<string>('');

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

  constructor() {
    this.initializeForm();
  }

  ngOnInit(): void {
    // Set initial view based on schedule type
    if (this.scheduleType() === 'user-report') {
      this.currentView.set('criteria');
    } else {
      this.currentView.set('general');
    }
  }

  private initializeForm(): void {
    this.criteriaForm = this.fb.group({
      dateSelection: ['', Validators.required],
      fromDate: [''],
      toDate: [''],
      lastDays: [''],
      facility: ['', Validators.required],
      selectAllFacilities: [false],
    });
  }

  public closeSidebar(): void {
    this.closeSidebarEvent.emit();
  }

  public onScheduleSettings(): void {
    if (!this.isScheduleFormValid()) return;
    this.currentView.set('settings');
  }

  public onBack(): void {
    if (this.scheduleType() === 'user-report') {
      this.currentView.set('criteria');
    } else {
      this.currentView.set('general');
    }
  }

  public onRecurrenceToggle(event: CustomEvent): void {
    this.setupRecurrence.set(event.detail as boolean);
  }

  public onRecipientsChanged(recipients: Recipient[]): void {
    this.recipients.set(recipients);
  }

  public onScheduleGraph(): void {
    // TODO: Save and close
  }

  // ────────────────────────────────────────────────────────────────────
  // User Report Schedule Methods
  // ────────────────────────────────────────────────────────────────────

  public isCriteriaFormValid(): boolean {
    const form = this.criteriaForm;
    const dateSelection = form.get('dateSelection')?.value as string | undefined;
    const selectAll = form.get('selectAllFacilities')?.value as boolean | undefined;
    const facility = form.get('facility')?.value as string | undefined;

    // Check if a date selection is made
    if (!dateSelection) {
      return false;
    }

    // Check facility requirement
    const hasFacility = Boolean(selectAll) || Boolean(facility);

    // Check date criteria requirement
    if (dateSelection === 'fixed') {
      const fromDate = form.get('fromDate')?.value as string | undefined;
      const toDate = form.get('toDate')?.value as string | undefined;
      return Boolean(fromDate) && Boolean(toDate) && hasFacility;
    }

    if (dateSelection === 'last') {
      const lastDays = form.get('lastDays')?.value as string | number | undefined;
      return Boolean(lastDays) && hasFacility;
    }

    // For monthly
    return hasFacility;
  }

  public onCriteriaChange(value: 'fixed' | 'last' | 'monthly'): void {
    this.selectedCriteria.set(value);
    this.criteriaForm.patchValue({ dateSelection: value });
  }

  public onSelectAllFacilitiesChange(event: Event | CustomEvent): void {
    const checked = (event as CustomEvent)?.detail ?? (event.target as HTMLInputElement)?.checked ?? false;
    this.criteriaForm.patchValue({ selectAllFacilities: checked });

    if (checked) {
      this.criteriaForm.get('facility')?.disable();
    } else {
      this.criteriaForm.get('facility')?.enable();
    }
  }

  public onBrowseFacility(): void {
    // TODO: Open dictionary modal to select facility
  }

  public onScheduleCriteria(): void {
    if (!this.isCriteriaFormValid()) return;
    this.currentView.set('settings');
  }
}
