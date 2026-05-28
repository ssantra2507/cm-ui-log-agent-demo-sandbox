import { Component, ChangeDetectionStrategy, CUSTOM_ELEMENTS_SCHEMA, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DxSchedulerModule, DxTemplateModule } from 'devextreme-angular';
import { AppointmentClickEvent, CellClickEvent, ContentReadyEvent } from 'devextreme/ui/scheduler';

export interface ScheduledReport {
  text: string;
  startDate: Date;
  endDate: Date;
  scheduledTime?: string;
  reportType?: string;
  recipients?: number;
  recipientName?: string;
}

@Component({
  selector: 'app-report-scheduler',
  imports: [CommonModule, DxSchedulerModule, DxTemplateModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './report-scheduler.component.html',
  styleUrls: ['./report-scheduler.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportSchedulerComponent {
  currentDate = signal(new Date());
  today = new Date();
  private schedulerElement: HTMLElement | null = null;
  private selectedDate: Date | null = null;
  maxAppointmentsPerCell = window.innerHeight >= 800 ? 2 : 1;

  currentMonthYear = computed(() => {
    const date = this.currentDate();
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  });

  appointments: ScheduledReport[] = [];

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

  onAppointmentClick(e: AppointmentClickEvent): void {
    e.cancel = true;
  }

  onCellClick(e: CellClickEvent): void {
    const cellDate = e.cellData?.startDate;
    if (!cellDate || cellDate > this.today) {
      e.cancel = true;
      return;
    }
    this.selectedDate = cellDate as Date;
    setTimeout(() => this.applyCellStyling());
  }

  onContentReady(e: ContentReadyEvent): void {
    this.schedulerElement = e.element;
    setTimeout(() => this.applyCellStyling());
  }

  private applyCellStyling(): void {
    if (!this.schedulerElement) return;
    const cells = this.schedulerElement.querySelectorAll('.dx-scheduler-date-table-cell');
    const todayStart = new Date(this.today.getFullYear(), this.today.getMonth(), this.today.getDate());
    const currentMonth = this.currentDate();
    const firstOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const startDay = firstOfMonth.getDay();

    cells.forEach((cell: HTMLElement, index: number) => {
      cell.classList.remove('future-date-disabled', 'selected-date');

      const row = Math.floor(index / 7);
      const col = index % 7;
      const dayOffset = (row * 7 + col) - startDay;
      const cellDate = new Date(firstOfMonth.getFullYear(), firstOfMonth.getMonth(), 1 + dayOffset);

      if (cellDate > todayStart) {
        cell.classList.add('future-date-disabled');
      }

      if (this.selectedDate && cellDate.getTime() === this.selectedDate.getTime()) {
        cell.classList.add('selected-date');
      }
    });
  }
}
