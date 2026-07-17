import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  effect,
  inject,
  input,
  OnInit,
  output,
  signal,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ISymplDropdownOption } from '@symplr-ux/alloy-components';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReportService, SubReportField } from 'src/cm-services/reporting/report.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { ScheduleReportComponent } from 'src/cm-reporting/indicator-landing/schedule-report/schedule-report.component';

@Component({
  selector: 'cm-standard-report-tab',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, ScheduleReportComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './standard-report-tab.component.html',
  styleUrl: './standard-report-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StandardReportTabComponent implements OnInit {
  private reportService = inject(ReportService);
  private authService = inject(AuthenticationService);
  private destroyRef = inject(DestroyRef);
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);

  readonly userOid = this.authService.getUser()?.OID ?? 0;

  private readonly dictFilterMap: Record<string, { filter: string; filterParameter: string }> = {
    Facilities: { filter: 'FacilitiesForUser', filterParameter: 'R' },
  };

  readonly active = input<boolean>(false);

  readonly compile = output<void>();
  readonly schedule = output<void>();

  readonly emptyReportDefinition: ReporTrackReport = { Parameters: [] };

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
  formKey = signal<number>(0);
  showScheduleSidebar = signal<boolean>(false);
  selectedReportName = computed(() => {
    const key = this.selectedReport();
    if (!key) return '';
    return this.standardReportList().find(r => r.key === key)?.text ?? '';
  });
  private sidebarWasOpen = false;

  constructor() {
    effect(() => {
      const isActive = this.active();
      const sidebarOpen = untracked(() => this.showScheduleSidebar());
      if (!isActive && sidebarOpen) {
        this.sidebarWasOpen = true;
        this.showScheduleSidebar.set(false);
        document.body.classList.remove('timeline-sidebar-open');
      } else if (isActive && this.sidebarWasOpen) {
        this.sidebarWasOpen = false;
        this.showScheduleSidebar.set(true);
        document.body.classList.add('timeline-sidebar-open');
      }
    });

    this.destroyRef.onDestroy(() => {
      document.body.classList.remove('timeline-sidebar-open');
    });
  }

  readonly outputOptions: ISymplDropdownOption[] = [
    { key: 'gen', text: 'Generate report' },
    { key: 'pdf', text: 'Save as PDF' },
    { key: 'excel', text: 'Save as Excel' },
    { key: 'text', text: 'Save as text file' },
  ];

  criteriaForm: FormGroup = this.fb.group({ output: [null] });

  getDictFilter(dictionary: string): string | null {
    return this.dictFilterMap[dictionary]?.filter ?? null;
  }

  getDictFilterParameter(dictionary: string): string | null {
    return this.dictFilterMap[dictionary]?.filterParameter ?? null;
  }

  getDictNeedsUserOid(dictionary: string): boolean {
    return dictionary in this.dictFilterMap;
  }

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
    this.formKey.update(k => k + 1);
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
    this.formKey.update(k => k + 1);
    this.criteriaForm = this.fb.group({ output: [null] });
  }

  onCompile(): void {
    this.compileAttempted.set(true);
    if (!this.selectedReport() || !this.definitionLoaded()) return;
    this.compile.emit();
  }

  onSchedule(): void {
    this.showScheduleSidebar.set(true);
    document.body.classList.add('timeline-sidebar-open');
    this.schedule.emit();
  }

  closeScheduleSidebar(): void {
    this.showScheduleSidebar.set(false);
    document.body.classList.remove('timeline-sidebar-open');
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
          this.isLoadingDefinition.set(false);
          if (!def.subReports.length) {
            // No sub-types: use the Fields already returned by this call
            this.selectedSubReport.set(reportOid);
            this.applyFields(def.fields);
          } else {
            // Has sub-types: show the sub-report dropdown; fields load on sub-report select
            this.subReportList.set(def.subReports);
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
        next: (fields) => { this.applyFields(fields); },
      });
  }

  private applyFields(fields: SubReportField[]): void {
    // Build form controls — skip Literals, prefix keys for valid CSS selectors
    const group: Record<string, unknown> = { output: [null] };
    fields.forEach((f) => {
      if (f.fieldType !== 'Literal') {
        group[this.fkey(f.fieldId)] = f.fieldType === 'SelectMultipleFromLookup'
          ? this.fb.array([])
          : [null];
      }
    });
    // Increment formKey BEFORE replacing criteriaForm so Angular tears down
    // cm-dictionarymultr instances (which hold FormGroupDirective refs) before
    // the new form is set — prevents _rawValidators null crash on old controls.
    this.formKey.update(k => k + 1);
    this.criteriaForm = this.fb.group(group);

    // Row grouping rules:
    // - Skip Literal with no label AND it's the first renderable field (leading spacer)
    // - Literal with no label elsewhere: skip render but propagate its newLine to the next field
    // - DateField pairs (consecutive From/To): always stay on the same row (override newLine)
    // - All others: newLine=true → new row, newLine=false → append to current row
    const rows: SubReportField[][] = [];
    let firstRendered = false;

    for (let i = 0; i < fields.length; i++) {
      const field = fields[i];
      const isEmptyLiteral = field.fieldType === 'Literal' && !field.label;

      if (isEmptyLiteral && !firstRendered) continue;

      if (isEmptyLiteral) {
        if (field.newLine && fields[i + 1]) {
          fields[i + 1] = { ...fields[i + 1], newLine: true };
        }
        continue;
      }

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
  }
}
