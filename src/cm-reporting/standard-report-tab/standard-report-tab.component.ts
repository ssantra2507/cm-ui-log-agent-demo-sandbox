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
import { FormlyFieldConfig, FormlyModule } from '@ngx-formly/core';
import { ExtendedFormlyFieldConfig } from 'src/cm-services/core/rules.service';
import { ReporTrackReport } from 'projects/cm-midas-api/model/reporTrackReport';
import { ReportService, SubReportField } from 'src/cm-services/reporting/report.service';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { AuthenticationService } from 'src/cm-services/core/authentication.service';
import { SidebarCommentsService } from 'src/cm-services/app/sidebar-comments.service';
import { ScheduleReportComponent } from 'src/cm-reporting/indicator-landing/schedule-report/schedule-report.component';

@Component({
  selector: 'cm-standard-report-tab',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule, FormlyModule, ScheduleReportComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './standard-report-tab.component.html',
  styleUrl: './standard-report-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StandardReportTabComponent implements OnInit {
  private reportService = inject(ReportService);
  private authService = inject(AuthenticationService);
  private sidebarService = inject(SidebarCommentsService);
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
  selectionCriteriaFields = signal<ExtendedFormlyFieldConfig[]>([]);
  criteriaModel: Record<string, unknown> = {};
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
        this.sidebarService.setScheduleSidebarStatus(false);
      } else if (isActive && this.sidebarWasOpen) {
        this.sidebarWasOpen = false;
        this.showScheduleSidebar.set(true);
        document.body.classList.add('timeline-sidebar-open');
        this.sidebarService.setScheduleSidebarStatus(true);
      }
    });

    this.sidebarService.scheduleCloseRequest$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.showScheduleSidebar()) {
          this.closeScheduleSidebar();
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
    this.selectionCriteriaFields.set([]);
    this.criteriaModel = {};
    this.definitionLoaded.set(false);
    this.compileAttempted.set(false);
    this.formKey.update(k => k + 1);
    this.criteriaForm = this.fb.group({ output: [null] });
    this.loadSubStandardReports(key);
  }

  onSubReportSelect(key: string): void {
    this.selectedSubReport.set(key);
    this.selectionCriteriaFields.set([]);
    this.criteriaModel = {};
    this.definitionLoaded.set(false);
    this.compileAttempted.set(false);
    this.criteriaForm = this.fb.group({ output: [null] });
    const reportOid = this.selectedReport();
    if (reportOid) {
      this.loadSelectionCriteria(reportOid, key);
    }
  }

  onOutputChange(value: string): void {
    this.criteriaForm.get('output')?.setValue(value);
  }

  onClear(): void {
    this.selectedReport.set(null);
    this.reportType.set(null);
    this.subReportList.set([]);
    this.selectedSubReport.set(null);
    this.selectionCriteriaFields.set([]);
    this.criteriaModel = {};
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
    this.compileAttempted.set(true);
    if (!this.selectedReport() || !this.definitionLoaded()) return;
    if (this.subReportList().length > 0 && !this.selectedSubReport()) return;
    if (!this.criteriaForm.get('output')?.value) return;
    this.showScheduleSidebar.set(true);
    document.body.classList.add('timeline-sidebar-open');
    this.sidebarService.setScheduleSidebarStatus(true);
    this.schedule.emit();
  }

  closeScheduleSidebar(): void {
    this.showScheduleSidebar.set(false);
    document.body.classList.remove('timeline-sidebar-open');
    this.sidebarService.setScheduleSidebarStatus(false);
  }

  /** Prefix fieldId so it's always a valid CSS selector (cm-dictionarymultr uses querySelector) */
  fkey(fieldId: string): string {
    return 'f_' + fieldId;
  }

  private buildFormlyFields(rows: SubReportField[][]): ExtendedFormlyFieldConfig[] {
    return rows.map(row => ({
      fieldGroupClassName: 'row g-3 mb-2 align-items-end',
      fieldGroup: row.map(field => this.toFormlyField(field)),
    }));
  }

  private labelTemplate(field: SubReportField): ExtendedFormlyFieldConfig {
    const star = field.mandatory ? ' <span class="text-danger">*</span>' : '';
    return { template: `<label class="form-label mb-1">${field.label}${star}</label>` } as ExtendedFormlyFieldConfig;
  }

  private inputField(config: ExtendedFormlyFieldConfig): FormlyFieldConfig {
    return config as FormlyFieldConfig;
  }

  private toFormlyField(field: SubReportField): ExtendedFormlyFieldConfig {
    const key = this.fkey(field.fieldId);
    switch (field.fieldType) {
      case 'Literal':
        return {
          template: `<span class="fw-semibold">${field.label}</span>`,
          className: 'col-12',
        };

      case 'DateField':
        return {
          className: 'col-lg-3 col-md-4',
          fieldGroup: [
            this.labelTemplate(field),
            this.inputField({ key, type: 'cm-formly-date', props: { label: field.label, required: field.mandatory },
              data: { fieldID: key, fieldType: 'DateField', inGrid: false, fieldWidth: '100%', field: null, model: null } }),
          ],
        };

      case 'MonthField':
        return {
          className: 'col-lg-3 col-md-4',
          fieldGroup: [
            this.labelTemplate(field),
            this.inputField({ key, type: 'cm-formly-date', props: { label: field.label, required: field.mandatory, dpConfig: { minMode: 'month' } },
              data: { fieldID: key, fieldType: 'DateField', inGrid: false, fieldWidth: '100%', field: null, model: null } }),
          ],
        };

      case 'TimeField':
        return {
          className: 'col-lg-3 col-md-4',
          fieldGroup: [
            this.labelTemplate(field),
            this.inputField({ key, type: 'cm-formly-time', props: { label: field.label, required: field.mandatory },
              data: { fieldID: key, fieldType: 'TimeField', inGrid: false, fieldWidth: 'auto', field: null, model: null } }),
          ],
        };

      case 'TextSingle':
        return {
          className: 'col-lg-4 col-md-4',
          fieldGroup: [
            this.labelTemplate(field),
            this.inputField({ key, type: 'cm-formly-text', props: { label: field.label, required: field.mandatory, type: 'text' },
              data: { fieldID: key, fieldType: 'TextSingle', inGrid: false, fieldWidth: 'auto', field: null, model: null } }),
          ],
        };

      case 'CheckBox':
        return {
          className: 'col-auto',
          fieldGroupClassName: 'd-flex align-items-end pb-2 gap-2',
          fieldGroup: [
            this.inputField({ key, type: 'cm-formly-checkbox', props: { label: field.label, required: field.mandatory, indeterminate: false },
              data: { fieldID: key, fieldType: 'CheckBox', inGrid: false, fieldWidth: 'auto', field: null, model: null } }),
            { template: `<label class="form-check-label">${field.label}</label>` },
          ],
        };

      case 'Encounter':
        return {
          className: 'col-lg-4 col-md-6',
          fieldGroup: [
            this.labelTemplate(field),
            this.inputField({ key, type: 'cm-formly-encounter-lookup',
              props: { label: field.label, required: field.mandatory, lookupType: 'Encounter' },
              data: { fieldID: key, fieldType: 'Encounter', inGrid: false, fieldWidth: 'auto', field: null, model: null } }),
          ],
        };

      case 'SelectSingleFromList':
        return {
          className: 'col-lg-6 col-md-6',
          fieldGroup: [
            this.labelTemplate(field),
            this.inputField({ key, type: 'cm-formly-select-from-list',
              props: { label: field.label, required: field.mandatory, multiple: false,
                options: field.selectItems.map(i => ({ label: i.text, value: i.key })) },
              data: { fieldID: key, fieldType: 'SelectSingleFromList', inGrid: false, fieldWidth: 'auto', field: null, model: null } }),
          ],
        };

      case 'SelectSingleFromLookup':
        return {
          className: 'col-lg-6 col-md-6',
          fieldGroup: [
            this.labelTemplate(field),
            this.inputField({ key, type: 'cm-formly-dictionary',
              props: { label: field.label, required: field.mandatory, dictionary: field.dictionary, multiple: false },
              data: { fieldID: key, fieldType: 'SelectSingleFromLookup', inGrid: false, fieldWidth: 'auto', field: null, model: null } }),
          ],
        };

      case 'SelectMultipleFromLookup':
        return {
          className: 'col-lg-6 col-md-6',
          fieldGroup: [
            this.labelTemplate(field),
            this.inputField({ key, type: 'cm-formly-dictionarymultr',
              props: {
                label: field.label,
                required: field.mandatory,
                dictionary: field.dictionary,
                filter: this.getDictFilter(field.dictionary) ?? undefined,
                filterParameter: this.getDictFilterParameter(field.dictionary) ?? undefined,
                dictUserOID: this.getDictNeedsUserOid(field.dictionary) ? this.userOid : undefined,
              },
              data: { fieldID: key, fieldType: 'SelectMultipleFromLookup', inGrid: false, fieldWidth: 'auto', field: null, model: null } }),
          ],
        };

      default:
        return {};
    }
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
    this.criteriaForm = this.fb.group({ output: [null] });
    this.criteriaModel = {};

    // Row grouping rules:
    // - Skip Literal with no label AND it's the first renderable field (leading spacer)
    // - Literal with no label elsewhere: skip render but propagate its newLine to the next field
    // - Literal with label: always on its own row; next field always starts a new row
    // - DateField pairs (consecutive From/To): always stay on the same row (override newLine)
    // - All others: newLine=true → new row, newLine=false → append to current row
    const rows: SubReportField[][] = [];
    let firstRendered = false;
    let forceNewRow = false;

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

      const isLabeledLiteral = field.fieldType === 'Literal' && !!field.label;
      const prevField = rows.length ? rows[rows.length - 1][rows[rows.length - 1].length - 1] : null;
      const isDatePair = field.fieldType === 'DateField' && prevField?.fieldType === 'DateField';

      if (!firstRendered) {
        rows.push([field]);
        firstRendered = true;
      } else if (isDatePair) {
        // Always keep From/To dates on the same row regardless of newLine flag
        rows[rows.length - 1].push(field);
      } else if (isLabeledLiteral || forceNewRow || field.newLine) {
        rows.push([field]);
      } else {
        rows[rows.length - 1].push(field);
      }

      forceNewRow = isLabeledLiteral;
    }

    this.selectionCriteriaFields.set(this.buildFormlyFields(rows));
    this.definitionLoaded.set(true);
    this.cdr.markForCheck();
  }
}
