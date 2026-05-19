import { Component, OnInit, OnDestroy, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, UntypedFormBuilder, UntypedFormGroup, Validators } from '@angular/forms';
import { SubSink } from 'subsink';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-schedule-report',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, CmCoreModule],
  templateUrl: './cm-schedule-report.component.html',
  styleUrls: ['./cm-schedule-report.component.scss'],
})
export class CmScheduleReportComponent implements OnInit, OnDestroy {
  private subSink = new SubSink();
  public showSidebar: boolean = false;
  public scheduleForm!: UntypedFormGroup;
  public selectedCriteria: 'fixed' | 'last' | 'monthly' = 'fixed';
  public lastDaysValue: number = 30;
  public selectAllFacilities: boolean = false;
  public facilitySearchText: string = '';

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
    console.log('CmScheduleReportComponent initialized');
    this.showSidebar = true;
  }

  ngOnDestroy(): void {
    this.subSink.unsubscribe();
  }

  private initializeForm(): void {
    this.scheduleForm = this.fb.group({
      criteria: ['fixed', Validators.required],
      fromDate: [null],
      toDate: [null],
      lastDays: [30, [Validators.required, Validators.min(1)]],
      facility: [null, Validators.required],
    });
  }

  onCriteriaChange(value: 'fixed' | 'last' | 'monthly'): void {
    this.selectedCriteria = value;
    this.scheduleForm.patchValue({ criteria: value });
  }

  onLastDaysChange(event: Event): void {
    const value = parseInt((event.target as HTMLInputElement).value, 10);
    if (!isNaN(value) && value > 0) {
      this.lastDaysValue = value;
      this.scheduleForm.patchValue({ lastDays: value });
    }
  }

  onSelectAllChange(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectAllFacilities = checked;
    this.scheduleForm.patchValue({ selectAll: checked });
  }

  onFacilitySearchChange(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.facilitySearchText = value;
    this.scheduleForm.patchValue({ facilitySearch: value });
  }

  onClose(): void {
    console.log('Close clicked');
    this.showSidebar = false;
  }

  onCancel(): void {
    console.log('Cancel clicked');
    this.showSidebar = false;
  }

  onScheduleSettings(): void {
    console.log('Schedule Settings clicked');
    // TODO: Navigate to schedule settings
  }
}
