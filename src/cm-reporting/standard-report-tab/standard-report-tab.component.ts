import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { ReportService } from 'src/cm-services/reporting/report.service';

@Component({
  selector: 'cm-standard-report-tab',
  standalone: true,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './standard-report-tab.component.html',
  styleUrl: './standard-report-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StandardReportTabComponent implements OnInit {
  private reportService = inject(ReportService);
  private destroyRef = inject(DestroyRef);

  standardReportList = signal<ISymplDropdownOption[]>([]);
  selectedReport = signal<string | null>(null);
  isLoading = signal<boolean>(false);

  ngOnInit(): void {
    this.loadStandardReportList();
  }

  onReportSelect(key: string): void {
    this.selectedReport.set(key);
  }

  private loadStandardReportList(): void {
    this.isLoading.set(true);
    this.reportService
      .getStandardReportList()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (reports) => {
          this.standardReportList.set(reports);
          this.isLoading.set(false);
        },
        error: () => {
          this.isLoading.set(false);
        },
      });
  }
}
