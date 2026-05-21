import { Component, OnInit, OnDestroy, ChangeDetectorRef, ChangeDetectionStrategy, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { SubSink } from 'subsink';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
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
  public showSidebar: boolean = false;
  public currentView: 'general' | 'settings' = 'general';
  public scheduleForm!: UntypedFormGroup;
  public settingsForm!: UntypedFormGroup;
  public recipientSearchText: string = '';
  public selectedRecipients: Recipient[] = [];

  baseDpConfig: Partial<BsDatepickerConfig> = {
    containerClass: 'theme-default',
    showWeekNumbers: false,
    returnFocusToInput: true,
    customTodayClass: 'bspicker-today-date',
    dateInputFormat: 'MM/DD/YYYY',
  };

  constructor(private fb: UntypedFormBuilder, private cdRef: ChangeDetectorRef) {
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

  onClose(): void {
    this.showSidebar = false;
  }

  onCancel(): void {
    this.showSidebar = false;
  }

  onScheduleSettings(): void {
    if (this.scheduleForm.valid) {
      this.currentView = 'settings';
      this.cdRef.markForCheck();
    }
  }

  isScheduleFormValid(): boolean {
    return this.scheduleForm.valid;
  }

  onBack(): void {
    this.currentView = 'general';
    this.cdRef.markForCheck();
  }

  onBrowseRecipients(): void {
    console.log('Browse recipients clicked');
    // TODO: Open dictionary modal to select recipients
  }

  onRemoveRecipient(id: number): void {
    this.selectedRecipients = this.selectedRecipients.filter(r => r.id !== id);
    this.cdRef.markForCheck();
  }

  onScheduleGraph(): void {
    console.log('Schedule graph clicked');
    console.log('Recipients:', this.selectedRecipients);
    // TODO: Save and close
  }
}
