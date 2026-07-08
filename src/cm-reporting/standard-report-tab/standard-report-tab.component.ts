import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { ReportService, SubReportField } from 'src/cm-services/reporting/report.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

@Component({
  selector: 'cm-standard-report-tab',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './standard-report-tab.component.html',
  styleUrl: './standard-report-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StandardReportTabComponent implements OnInit {
  private reportService = inject(ReportService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);

  readonly compile = output<void>();
  readonly schedule = output<void>();

  standardReportList = signal<ISymplDropdownOption[]>([]);
  selectedReport = signal<string | null>(null);
  reportType = signal<string | null>(null);
  subReportList = signal<ISymplDropdownOption[]>([]);
  selectedSubReport = signal<string | null>(null);
  /** Rows of fields — each row is an array of fields rendered side-by-side */
  selectionCriteriaRows = signal<SubReportField[][]>([]);
  isLoading = signal<boolean>(false);
  isLoadingDefinition = signal<boolean>(false);
  compileAttempted = signal<boolean>(false);
  definitionLoaded = signal<boolean>(false);

  readonly outputOptions: ISymplDropdownOption[] = [
    { key: 'gen', text: 'Generate report' },
    { key: 'pdf', text: 'Save as PDF' },
    { key: 'excel', text: 'Save as Excel' },
    { key: 'text', text: 'Save as text file' },
  ];

  criteriaForm: FormGroup = this.fb.group({ output: [null] });

  /** Template item required by cm-dictionarymultr */
  readonly multiDictTemplate = { Name: '' };

  ngOnInit(): void {
    this.loadStandardReportList();
  }

  onReportSelect(key: string): void {
    this.selectedReport.set(key);
    this.reportType.set(null);
    this.subReportList.set([]);
    this.selectedSubReport.set(null);
    this.selectionCriteriaRows.set([]);
    this.definitionLoaded.set(false);
    this.compileAttempted.set(false);
    this.criteriaForm = this.fb.group({ output: [null] });
    this.loadSubStandardReports(key);
  }

  onSubReportSelect(key: string): void {
    this.selectedSubReport.set(key);
    this.selectionCriteriaRows.set([]);
    this.definitionLoaded.set(false);
    this.compileAttempted.set(false);
    this.criteriaForm = this.fb.group({ output: [null] });
    const reportOid = this.selectedReport();
    if (reportOid) {
      this.loadSelectionCriteria(reportOid, key);
    }
  }

  getDropdownValue(fieldId: string): string {
    const val: unknown = this.criteriaForm.get(this.fkey(fieldId))?.value;
    return typeof val === 'string' ? val : '';
  }

  onDropdownChange(fieldId: string, value: string): void {
    this.criteriaForm.get(this.fkey(fieldId))?.setValue(value);
  }

  onOutputChange(value: string): void {
    this.criteriaForm.get('output')?.setValue(value);
  }

  onClear(): void {
    this.selectedReport.set(null);
    this.reportType.set(null);
    this.subReportList.set([]);
    this.selectedSubReport.set(null);
    this.selectionCriteriaRows.set([]);
    this.definitionLoaded.set(false);
    this.compileAttempted.set(false);
    this.criteriaForm = this.fb.group({ output: [null] });
  }

  onCompile(): void {
    this.compileAttempted.set(true);
    if (!this.selectedReport() || !this.definitionLoaded()) return;
    this.compile.emit();
  }

  onSchedule(): void {
    this.schedule.emit();
  }

  /** Prefix fieldId so it's always a valid CSS selector (cm-dictionarymultr uses querySelector) */
  fkey(fieldId: string): string {
    return 'f_' + fieldId;
  }

  isDictField(field: SubReportField): boolean {
    return field.dictionary !== 'None' && !!field.dictionary;
  }

  isMultiDict(field: SubReportField): boolean {
    return this.isDictField(field) && field.fieldType === 'SelectMultipleFromLookup';
  }

  isSingleDict(field: SubReportField): boolean {
    return this.isDictField(field) && field.fieldType === 'SelectSingleFromLookup';
  }

  isDateField(field: SubReportField): boolean {
    return field.fieldType === 'DateField';
  }

  isSelectFromList(field: SubReportField): boolean {
    return field.fieldType === 'SelectSingleFromList' && !this.isDictField(field);
  }

  isLiteralWithLabel(field: SubReportField): boolean {
    return field.fieldType === 'Literal' && !!field.label;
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
        error: () => { this.isLoading.set(false); },
      });
  }

  private loadSubStandardReports(reportOid: string): void {
    this.isLoadingDefinition.set(true);
    this.reportService
      .getStandardReportDefinition(reportOid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (def) => {
          this.reportType.set(def.reportType);
          this.subReportList.set(def.subReports);
          this.isLoadingDefinition.set(false);
          if (!def.subReports.length) {
            this.selectedSubReport.set(reportOid);
          }
        },
        error: () => { this.isLoadingDefinition.set(false); },
      });
  }

  private loadSelectionCriteria(reportOid: string, subOid: string): void {
    this.reportService
      .getSubReportDefinition(reportOid, subOid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fields) => {
          // Build form controls — skip Literals, prefix keys for valid CSS selectors
          const group: Record<string, unknown> = { output: [null] };
          fields.forEach((f) => {
            if (f.fieldType !== 'Literal') {
              group[this.fkey(f.fieldId)] = [null];
            }
          });
          this.criteriaForm = this.fb.group(group);

          // Row grouping rules:
          // - Skip Literal with no label AND it's the first renderable field (first newLine=true spacer)
          // - Literal with no label elsewhere: skip rendering but honour its newLine to break the row
          // - DateField pairs (consecutive From/To): always stay on the same row (override newLine)
          // - All others: newLine=true → new row, newLine=false → append to current row
          const rows: SubReportField[][] = [];
          let firstRendered = false;

          for (let i = 0; i < fields.length; i++) {
            const field = fields[i];
            const isEmptyLiteral = field.fieldType === 'Literal' && !field.label;

            // First empty-label Literal (the leading spacer) — skip completely
            if (isEmptyLiteral && !firstRendered) continue;

            // Empty Literal not first — skip render but use its newLine to force a row break
            // by setting the next non-literal field to start a new row.
            // We handle this by marking a pending row break on the next iteration.
            if (isEmptyLiteral) {
              // Mark next field as needing a new row by peeking ahead
              if (field.newLine && fields[i + 1]) {
                fields[i + 1] = { ...fields[i + 1], newLine: true };
              }
              continue;
            }

            // DateField pair: keep From/To together regardless of newLine
            const prevField = rows.length ? rows[rows.length - 1][rows[rows.length - 1].length - 1] : null;
            const isDatePair = field.fieldType === 'DateField' && prevField?.fieldType === 'DateField';

            if (!firstRendered) {
              rows.push([field]);
              firstRendered = true;
            } else if (isDatePair) {
              rows[rows.length - 1].push(field);
            } else if (field.newLine) {
              rows.push([field]);
            } else {
              rows[rows.length - 1].push(field);
            }
          }

          this.selectionCriteriaRows.set(rows);
          this.definitionLoaded.set(true);
          this.cdr.markForCheck();
        },
      });
  }
}
