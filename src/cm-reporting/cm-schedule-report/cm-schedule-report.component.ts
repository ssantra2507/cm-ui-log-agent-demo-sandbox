import { ChangeDetectionStrategy, ChangeDetectorRef, Component, CUSTOM_ELEMENTS_SCHEMA, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { SubSink } from 'subsink';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

interface Recipient {
  id: number;
  name: string;
  sendEmail: boolean;
  hasEmail: boolean;
}

@Component({
  selector: 'cm-schedule-report',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, CmCoreModule],
  templateUrl: './cm-schedule-report.component.html',
  styleUrls: ['./cm-schedule-report.component.scss'],
})
export class CmScheduleReportComponent implements OnInit, OnDestroy {
  private subSink = new SubSink();
  public showSidebar = false;
  public currentView: 'general' | 'settings' = 'general';
  public scheduleForm!: UntypedFormGroup;
  public settingsForm!: UntypedFormGroup;
  public recipientSearchText = '';
  public selectedRecipients: Recipient[] = [];

  readonly baseDpConfig: Partial<BsDatepickerConfig> = {
    containerClass: 'theme-default',
    showWeekNumbers: false,
    returnFocusToInput: true,
    customTodayClass: 'bspicker-today-date',
    dateInputFormat: 'MM/DD/YYYY',
  };

  constructor(
    private fb: UntypedFormBuilder,
    private cdRef: ChangeDetectorRef
  ) {
    this.initializeForm();
  }

  ngOnInit(): void {
    this.showSidebar = true;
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
      startDate: ['07/04/2026', Validators.required],
      startTime: ['10:30 a.m.', Validators.required],
      setupRecurrence: [false],
    });

    // Initialize with sample recipients
    this.selectedRecipients = [
      { id: 1, name: 'Sarah Connor', sendEmail: true, hasEmail: true },
      { id: 2, name: 'Bob Wilson', sendEmail: true, hasEmail: true },
      { id: 3, name: 'Emily Davis', sendEmail: false, hasEmail: false },
    ];
  }

  public closeSidebar(): void {
    this.showSidebar = false;
  }

  public onCancel(): void {
    this.closeSidebar();
  }

  public onScheduleSettings(): void {
    if (!this.scheduleForm.valid) return;

    this.currentView = 'settings';
    this.cdRef.markForCheck();
  }

  public isScheduleFormValid(): boolean {
    return this.scheduleForm.valid;
  }

  public onBack(): void {
    this.currentView = 'general';
    this.cdRef.markForCheck();
  }

  public onBrowseRecipients(): void {
    // TODO: Open dictionary modal to select recipients
  }

  public onRemoveRecipient(id: number): void {
    this.selectedRecipients = this.selectedRecipients.filter(r => r.id !== id);
    this.cdRef.markForCheck();
  }

  public onScheduleGraph(): void {
    // TODO: Save and close
  }
}
