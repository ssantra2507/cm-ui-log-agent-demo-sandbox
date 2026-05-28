import { Component, Input, Output, EventEmitter, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SidebarReportDetail } from 'src/cm-model/report-timeline';

@Component({
  selector: 'cm-scheduled-reports-sidebar',
  standalone: true,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './scheduled-reports-sidebar.component.html',
  styleUrl: './scheduled-reports-sidebar.component.scss',
})
export class ScheduledReportsSidebarComponent {
  @Input() showSidebar = false;
  @Input() sidebarDate: Date | null = null;
  @Input() sidebarReports: SidebarReportDetail[] = [];
  @Input() viewMode: 'week' | 'month' | 'quarter' = 'month';
  @Output() closed = new EventEmitter<void>();

  closeSidebar(): void {
    this.closed.emit();
  }

  getSidebarDateLabel(): string {
    if (!this.sidebarDate) return '';
    if (this.viewMode === 'quarter') {
      const weekEnd = new Date(this.sidebarDate);
      weekEnd.setDate(weekEnd.getDate() + 6);
      return `${this.sidebarDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return this.sidebarDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }
}
