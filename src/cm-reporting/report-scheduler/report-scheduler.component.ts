import { Component, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DxSchedulerModule, DxTemplateModule } from 'devextreme-angular';

export interface ScheduledReport {
  text: string;
  startDate: Date;
  endDate: Date;
  scheduledTime?: string;
  reportType?: string;
  recurrence?: string;
  description?: string;
  recipients?: number;
  recipientName?: string;
}

@Component({
  selector: 'app-report-scheduler',
  standalone: true,
  imports: [CommonModule, DxSchedulerModule, DxTemplateModule],
  templateUrl: './report-scheduler.component.html',
  styleUrls: ['./report-scheduler.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportSchedulerComponent {
  currentDate = signal(new Date(2026, 4, 1));
  today = new Date();
  panelOpen = signal(false);
  private schedulerElement: HTMLElement | null = null;
  selectedReport = signal<ScheduledReport | null>(null);
  maxAppointmentsPerCell = (() => {
    console.log('window.innerHeight:', window.innerHeight);
    return window.innerHeight >= 800 ? 2 : 1;
  })();

  currentMonthYear = computed(() => {
    const date = this.currentDate();
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  });

  get pastAppointments(): ScheduledReport[] {
    return this.appointments.filter(a => a.startDate <= this.today);
  }

  appointments: ScheduledReport[] = [
    {
      text: 'HCM_DENIED_DAYS',
      startDate: new Date(2026, 4, 1),
      endDate: new Date(2026, 4, 1),
      scheduledTime: '2:03 PM',
      reportType: 'Utilization',
      recurrence: 'Monthly',
      recipients: 22,
      description: 'Denied days report for hospital case management.',
    },
    {
      text: 'HOSPITAL ACQUIRED INF...',
      startDate: new Date(2026, 4, 1),
      endDate: new Date(2026, 4, 1),
      scheduledTime: '2:03 PM',
      reportType: 'Infection Control',
      recurrence: 'Monthly',
      recipients: 22,
      description: 'Hospital acquired infections tracking report.',
    },
    {
      text: 'SURGICAL SITE INFECTIO...',
      startDate: new Date(2026, 4, 1),
      endDate: new Date(2026, 4, 1),
      scheduledTime: '10:00 AM',
      reportType: 'Infection Control',
      recurrence: 'Monthly',
      recipients: 8,
      description: 'Surgical site infection monitoring.',
    },
    {
      text: 'READMISSION RATE - RR',
      startDate: new Date(2026, 4, 3),
      endDate: new Date(2026, 4, 3),
      scheduledTime: '2:03 PM',
      reportType: 'Quality',
      recurrence: 'Weekly',
      recipients: 22,
      description: 'Readmission rate quality indicator report.',
    },
    {
      text: 'PATIENT SATISFACTION -...',
      startDate: new Date(2026, 4, 3),
      endDate: new Date(2026, 4, 3),
      scheduledTime: '2:03 PM',
      reportType: 'Quality',
      recurrence: 'Monthly',
      recipients: 1,
      recipientName: 'Dr. Sarah Johnson',
      description: 'Patient satisfaction survey results.',
    },
    {
      text: 'SEPSIS RATE - SR',
      startDate: new Date(2026, 4, 10),
      endDate: new Date(2026, 4, 10),
      scheduledTime: '2:03 PM',
      reportType: 'Clinical',
      recurrence: 'Weekly',
      recipients: 22,
      description: 'Sepsis rate monitoring report.',
    },
    {
      text: 'READMISSION WITHIN 30...',
      startDate: new Date(2026, 4, 10),
      endDate: new Date(2026, 4, 10),
      scheduledTime: '2:03 PM',
      reportType: 'Quality',
      recurrence: 'Monthly',
      recipients: 1,
      recipientName: 'James Mitchell',
      description: 'Readmission within 30 days tracking report.',
    },
    {
      text: 'OVERALL PATIENT EXPERI...',
      startDate: new Date(2026, 4, 15),
      endDate: new Date(2026, 4, 15),
      scheduledTime: '2:03 PM',
      reportType: 'Quality',
      recurrence: 'Monthly',
      recipients: 22,
      description: 'Overall patient experience survey report.',
    },
    {
      text: 'HCM_DENIED_DAYS',
      startDate: new Date(2026, 4, 15),
      endDate: new Date(2026, 4, 15),
      scheduledTime: '2:03 PM',
      reportType: 'Utilization',
      recurrence: 'Monthly',
      recipients: 22,
      description: 'Denied days report for hospital case management.',
    },
    {
      text: 'COST PER CASE - CPC',
      startDate: new Date(2026, 4, 15),
      endDate: new Date(2026, 4, 15),
      scheduledTime: '10:00 AM',
      reportType: 'Financial',
      recurrence: 'Monthly',
      recipients: 1,
      recipientName: 'Nancy Williams',
      description: 'Cost per case financial analysis.',
    },
    {
      text: 'AVOIDABLE DAYS - HD',
      startDate: new Date(2026, 4, 19),
      endDate: new Date(2026, 4, 19),
      scheduledTime: '2:03 PM',
      reportType: 'Utilization',
      recurrence: 'Weekly',
      recipients: 22,
      description: 'Avoidable hospital days report.',
    },
    {
      text: 'MEDICATION ERRORS - ME',
      startDate: new Date(2026, 4, 23),
      endDate: new Date(2026, 4, 23),
      scheduledTime: '2:03 PM',
      reportType: 'Safety',
      recurrence: 'Weekly',
      recipients: 22,
      description: 'Medication errors incident report.',
    },
    {
      text: 'PATIENT FALLS - PF',
      startDate: new Date(2026, 4, 23),
      endDate: new Date(2026, 4, 23),
      scheduledTime: '2:03 PM',
      reportType: 'Safety',
      recurrence: 'Weekly',
      recipients: 1,
      recipientName: 'Karen Thompson',
      description: 'Patient falls incident tracking.',
    },
    {
      text: 'INFECTION RATE - IR',
      startDate: new Date(2026, 4, 24),
      endDate: new Date(2026, 4, 24),
      scheduledTime: '2:03 PM',
      reportType: 'Infection Control',
      recurrence: 'Monthly',
      recipients: 22,
      description: 'Infection rate monitoring report.',
    },
    {
      text: 'MORTALITY RATE - MR',
      startDate: new Date(2026, 4, 24),
      endDate: new Date(2026, 4, 24),
      scheduledTime: '2:03 PM',
      reportType: 'Clinical',
      recurrence: 'Monthly',
      recipients: 22,
      description: 'Mortality rate tracking and analysis.',
    },
    {
      text: 'PRESSURE ULCERS - PU',
      startDate: new Date(2026, 4, 25),
      endDate: new Date(2026, 4, 25),
      scheduledTime: '2:03 PM',
      reportType: 'Clinical',
      recurrence: 'Weekly',
      recipients: 1,
      recipientName: 'Robert Davis',
      description: 'Pressure ulcers prevention and tracking report.',
    },
    {
      text: 'VENTILATOR ASSOCIATE...',
      startDate: new Date(2026, 4, 25),
      endDate: new Date(2026, 4, 25),
      scheduledTime: '2:03 PM',
      reportType: 'Clinical',
      recurrence: 'Monthly',
      recipients: 22,
      description: 'Ventilator associated events report.',
    },
    {
      text: 'AVERAGE LENGTH OF STA...',
      startDate: new Date(2026, 4, 26),
      endDate: new Date(2026, 4, 26),
      scheduledTime: '2:03 PM',
      reportType: 'Utilization',
      recurrence: 'Monthly',
      recipients: 22,
      description: 'Average length of stay analysis report.',
    },
    {
      text: 'COST PER CASE - CPC',
      startDate: new Date(2026, 4, 27),
      endDate: new Date(2026, 4, 27),
      scheduledTime: '2:03 PM',
      reportType: 'Financial',
      recurrence: 'Monthly',
      recipients: 22,
      description: 'Cost per case financial analysis.',
    },
    {
      text: 'EMERGENCY ROOM VISIT...',
      startDate: new Date(2026, 4, 27),
      endDate: new Date(2026, 4, 27),
      scheduledTime: '2:03 PM',
      reportType: 'Utilization',
      recurrence: 'Weekly',
      recipients: 1,
      recipientName: 'Lisa Anderson',
      description: 'Emergency room visits tracking report.',
    },
    {
      text: 'CENTRAL LINE INFECTION...',
      startDate: new Date(2026, 4, 29),
      endDate: new Date(2026, 4, 29),
      scheduledTime: '2:03 PM',
      reportType: 'Infection Control',
      recurrence: 'Monthly',
      recipients: 22,
      description: 'Central line associated bloodstream infections.',
    },
    {
      text: 'CATHETER ASSOCIATED I...',
      startDate: new Date(2026, 4, 29),
      endDate: new Date(2026, 4, 29),
      scheduledTime: '2:03 PM',
      reportType: 'Infection Control',
      recurrence: 'Monthly',
      recipients: 1,
      recipientName: 'Michael Brown',
      description: 'Catheter associated infections report.',
    },
  ];

  goToToday(): void {
    this.currentDate.set(new Date());
  }

  navigatePrevious(): void {
    const current = this.currentDate();
    this.currentDate.set(new Date(current.getFullYear(), current.getMonth() - 1, 1));
  }

  navigateNext(): void {
    const current = this.currentDate();
    this.currentDate.set(new Date(current.getFullYear(), current.getMonth() + 1, 1));
  }

  onAppointmentClick(e: any): void {
    e.cancel = true;
    const startDate = new Date(e.appointmentData.startDate);
    if (startDate > this.today) {
      return;
    }
    this.selectedReport.set(e.appointmentData);
    this.panelOpen.set(true);
  }

  onCellClick(e: any): void {
    if (e.cellData.startDate > this.today) {
      e.cancel = true;
    }
  }

  onContentReady(e: any): void {
    this.schedulerElement = e.element;
    setTimeout(() => this.applyFutureDateStyling(e.element));
  }

  private applyFutureDateStyling(element: HTMLElement): void {
    const cells = element.querySelectorAll('.dx-scheduler-date-table-cell');
    const todayStart = new Date(this.today.getFullYear(), this.today.getMonth(), this.today.getDate());
    const currentMonth = this.currentDate();
    const firstOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const startDay = firstOfMonth.getDay();

    cells.forEach((cell: HTMLElement, index: number) => {
      cell.classList.remove('future-date-disabled');

      const row = Math.floor(index / 7);
      const col = index % 7;
      const dayOffset = (row * 7 + col) - startDay;
      const cellDate = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), 1 + dayOffset);

      if (cellDate > todayStart) {
        cell.classList.add('future-date-disabled');
      }
    });
  }

  closePanel(): void {
    this.panelOpen.set(false);
    this.selectedReport.set(null);
  }
}
