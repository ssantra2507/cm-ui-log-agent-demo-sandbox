import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnDestroy, OnInit, output, signal } from '@angular/core';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { SubSink } from 'subsink';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ScheduleReportingService } from 'projects/cm-midas-api/api/scheduleReporting.service';
import { RecipientMultiselectComponent, Recipient } from 'src/cm-core/controls/recipient-multiselect/recipient-multiselect.component';

@Component({
  selector: 'schedule-report',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [ReactiveFormsModule, FormsModule, CmCoreModule, RecipientMultiselectComponent],
  providers: [ScheduleReportingService],
  templateUrl: './schedule-report.component.html',
  styleUrls: ['./schedule-report.component.scss'],
})
export class ScheduleReportComponent implements OnInit, OnDestroy {
  private fb = inject(UntypedFormBuilder);
  private scheduleReportingService = inject(ScheduleReportingService);
  private subSink = new SubSink();

  public closeSidebarEvent = output<void>();

  public currentView = signal<'general' | 'settings'>('general');
  public scheduleForm!: UntypedFormGroup;
  public settingsForm!: UntypedFormGroup;
  public serverDate = '';
  public serverTime = '';

  public recipients: Recipient[] = [];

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
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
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
  }

  private fetchServerDateTime(): void {
    this.subSink.sink = this.scheduleReportingService.serverTimeGet().subscribe((response: string) => {
      const serverUtcOffset = parseFloat(response);
      const now = new Date();
      const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
      const serverDate = new Date(utcMs + serverUtcOffset * 3600000);

      const month = String(serverDate.getMonth() + 1).padStart(2, '0');
      const day = String(serverDate.getDate()).padStart(2, '0');
      const year = serverDate.getFullYear();
      this.serverDate = `${month}/${day}/${year}`;

      let hours = serverDate.getHours();
      const minutes = String(serverDate.getMinutes()).padStart(2, '0');
      const ampm = hours >= 12 ? 'p.m.' : 'a.m.';
      hours = hours % 12 || 12;
      this.serverTime = `${hours}:${minutes} ${ampm}`;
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

  public isScheduleFormValid(): boolean {
    return this.scheduleForm.valid;
  }

  public onBack(): void {
    this.currentView.set('general');
  }

  public onRecurrenceToggle(event): void {
    this.settingsForm.get('setupRecurrence')?.setValue(event.detail);
  }

  public onRecipientsChanged(recipients: Recipient[]): void {
    this.recipients = recipients;
    this.settingsForm.get('recipients')?.setValue(recipients);
    this.settingsForm.get('recipients')?.markAsDirty();
  }

  public onScheduleGraph(): void {
    // TODO: Save and close
  }
}
