import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit, signal, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { ReportTimelineComponent } from 'src/cm-reporting/report-timeline/report-timeline.component';
import { ReportCalendarComponent } from 'src/cm-reporting/report-calendar/report-calendar.component';
import { ScheduledReportService } from 'src/cm-services/reporting/scheduled-report.service';
import { ReportItem } from 'src/cm-model/report-timeline';

@Component({
  selector: 'cm-scheduled-report-tab',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ReportTimelineComponent, ReportCalendarComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './scheduled-report-tab.component.html',
  styleUrl: './scheduled-report-tab.component.scss',
})
export class ScheduledReportTabComponent implements OnInit {
  @ViewChild('reportTimeline') reportTimeline!: ReportTimelineComponent;

  private fb = inject(FormBuilder);
  private scheduledReportService = inject(ScheduledReportService);

  reports: ReportItem[] = [];

  scheduledForm: FormGroup = this.fb.group({
    dateRange: [''],
    includeAllReports: [false],
  });

  scheduledDateRange = signal<string>('');
  includeAllReports = signal<boolean>(false);

  dateRangeOptions: ISymplDropdownOption[] = [
    { key: 'Last 7 days', text: 'Last 7 days' },
    { key: 'Last 15 days', text: 'Last 15 days' },
    { key: 'Last 30 days', text: 'Last 30 days' },
    { key: 'Last 90 days', text: 'Last 90 days' },
    { key: 'Last 6 months', text: 'Last 6 months' },
    { key: 'Last year', text: 'Last year' },
    { key: 'Custom range', text: 'Custom range' },
  ];

  viewMode: 'table' | 'calendar' | 'timeline' | '' = '';

  ngOnInit(): void {
    this.loadScheduledReports();
  }

  onViewModeChange(mode: 'table' | 'calendar' | 'timeline'): void {
    this.reportTimeline?.closeSidebar();
    this.viewMode = mode;
  }

  onScheduledDateRangeChange(value: string): void {
    this.reportTimeline?.closeSidebar();
    this.scheduledDateRange.set(value);
    this.scheduledForm.patchValue({ dateRange: value });
  }

  onIncludeAllReportsChange(checked: boolean): void {
    this.reportTimeline?.closeSidebar();
    this.includeAllReports.set(checked);
    this.scheduledForm.patchValue({ includeAllReports: checked });
  }

  getTotalReportCount(): number {
    return this.reportTimeline?.getTotalReportCount() ?? 0;
  }

  private loadScheduledReports(): void {
    this.scheduledReportService.getScheduledReports().subscribe({
      next: (reports) => {
        const recipientIdMap = new Map<string, number>();
        let nextId = 1;

        const sorted = [...reports].sort((a, b) => a.recipientName.localeCompare(b.recipientName));
        this.reports = sorted.map((r) => {
          const recipientKey = r.recipientOID;
          if (!recipientIdMap.has(recipientKey)) {
            recipientIdMap.set(recipientKey, nextId++);
          }
          return {
            oid: r.oid,
            recipientId: recipientIdMap.get(recipientKey) || 0,
            recipientName: r.recipientName,
            reportName: r.reportName,
            userReportName: r.userReportName,
            date: r.scheduledStart,
            scheduledStart: r.scheduledStart,
            processingStarted: r.processingStarted,
            reportType: r.reportType,
            recurrencePatternOID: r.recurrencePatternOID,
          };
        });
      },
      error: (err) => {
        console.error('Failed to load scheduled reports:', err);
      },
    });
  }
}
