import {
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import {
  RecipientMultiselectComponent,
  Recipient,
} from 'src/cm-core/controls/recipient-multiselect/recipient-multiselect.component';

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
  private fb = inject(UntypedFormBuilder);
  private scheduleReportingService = inject(ScheduleReportingService);
  private destroyRef = inject(DestroyRef);

  public scheduleType = input<'graph' | 'profile' | 'user-report'>('graph');
  public reportTitle = input<string>('');
  public showSidebar = input<boolean>(false);
  public closeSidebarEvent = output<void>();

  public currentView = signal<'general' | 'settings' | 'criteria'>('general');
  public scheduleForm!: UntypedFormGroup;
  public settingsForm!: UntypedFormGroup;
  public criteriaForm!: UntypedFormGroup;
  public serverDate = signal('');
  public serverTime = signal('');
  public selectedCriteria = signal<'fixed' | 'last' | 'monthly' | ''>('');
  public facilitySearchText = signal<string>('');

  public isScheduleFormValid = computed(() => this.scheduleFormValid());
  private scheduleFormValid = signal(false);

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
    this.fetchServerDateTime();
    this.scheduleForm.statusChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.scheduleFormValid.set(this.scheduleForm.valid);
    });

    // Set initial view based on schedule type
    if (this.scheduleType() === 'user-report') {
      this.currentView.set('criteria');
    } else {
      this.currentView.set('general');
    }
  }

  private initializeForm(): void {
    this.scheduleForm = this.fb.group({
      reportName: ['', [Validators.required, Validators.maxLength(25)]],
      dateSettings: ['keep', Validators.required],
    });

    this.settingsForm = this.fb.group({
      startDate: ['', Validators.required],
      startTime: ['', Validators.required],
      setupRecurrence: [false],
      recipients: [[]],
    });

    this.criteriaForm = this.fb.group({
      dateSelection: ['', Validators.required],
      fromDate: [''],
      toDate: [''],
      lastDays: [''],
      facility: ['', Validators.required],
      selectAllFacilities: [false],
    });
  }

  private fetchServerDateTime(): void {
    this.scheduleReportingService
      .serverTimeGet()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((response: string) => {
        const serverUtcOffset = parseFloat(response);
        const now = new Date();
        const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
        const serverDate = new Date(utcMs + serverUtcOffset * 3600000);

        const month = String(serverDate.getMonth() + 1).padStart(2, '0');
        const day = String(serverDate.getDate()).padStart(2, '0');
        const year = serverDate.getFullYear();
        this.serverDate.set(`${month}/${day}/${year}`);

        let hours = serverDate.getHours();
        const minutes = String(serverDate.getMinutes()).padStart(2, '0');
        const ampm = hours >= 12 ? 'p.m.' : 'a.m.';
        hours = hours % 12 || 12;
        this.serverTime.set(`${hours}:${minutes} ${ampm}`);
      });
  }

  public closeSidebar(): void {
    this.closeSidebarEvent.emit();
  }

  public onCancel(): void {
    this.closeSidebar();
  }

  public onScheduleSettings(): void {
    if (!this.scheduleForm.valid) return;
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
    this.settingsForm.get('setupRecurrence')?.setValue(event.detail);
  }

  public onRecipientsChanged(recipients: Recipient[]): void {
    this.settingsForm.get('recipients')?.setValue(recipients);
    this.settingsForm.get('recipients')?.markAsDirty();
  }

  public onScheduleGraph(): void {
    // TODO: Save and close
  }

  // ────────────────────────────────────────────────────────────────────
  // User Report Schedule Methods
  // ────────────────────────────────────────────────────────────────────

  public isCriteriaFormValid(): boolean {
    const form = this.criteriaForm;
    const dateSelection = form.get('dateSelection')?.value;
    const selectAll = form.get('selectAllFacilities')?.value;
    const facility = form.get('facility')?.value;

    // Check if a date selection is made
    if (!dateSelection) {
      return false;
    }

    // Check facility requirement
    const hasFacility = selectAll || !!facility;

    // Check date criteria requirement
    if (dateSelection === 'fixed') {
      const fromDate = form.get('fromDate')?.value;
      const toDate = form.get('toDate')?.value;
      return !!fromDate && !!toDate && hasFacility;
    }

    if (dateSelection === 'last') {
      const lastDays = form.get('lastDays')?.value;
      return !!lastDays && hasFacility;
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
