import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { CMValidators } from 'src/cm-core/classes/validators';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { BsDatepickerConfig } from 'ngx-bootstrap/datepicker';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/api/core.service';
import { DictTerm } from 'projects/cm-midas-api/model/dictTerm';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { ParameterType } from '../../../../services/record-selection-data';

/** One `cm-dictionarymultr` row, as report-data-transfer.component.html:122-138. */
interface FacilityRow {
  facility: DictTerm | string;
  facilityName: string;
}

/** `data-testid` constants. */
export const IndicatorCriterionModalTestIds = {
  dialog: 'rde-indicator-criterion-dialog',
  close: 'rde-indicator-criterion-close',
  indicator: 'rde-indicator-criterion-indicator',
  prompt: 'rde-indicator-criterion-prompt',
  start: 'rde-indicator-criterion-start',
  end: 'rde-indicator-criterion-end',
  allFacilities: 'rde-indicator-criterion-all-facilities',
  addFacilities: 'rde-indicator-criterion-add-facilities',
  facility: 'rde-indicator-criterion-facility',
  error: 'rde-indicator-criterion-error',
  cancel: 'rde-indicator-criterion-cancel',
  save: 'rde-indicator-criterion-save',
} as const;

/** `M/yyyy` — legacy's month format, no leading zero (`ControlFunctions/validate.vb:708-713`). */
const MONTH_PATTERN = /^(1[0-2]|0?[1-9])\/(\d{4})$/;

/** Month text → a comparable number, or `null` when it is not a month. */
const monthValue = (text: string): number | null => {
  const match = MONTH_PATTERN.exec((text ?? '').trim());
  return match ? Number(match[2]) * 12 + Number(match[1]) : null;
};

/** Normalise to legacy `M/yyyy` (drops a leading zero). */
const normaliseMonth = (text: string): string => {
  const match = MONTH_PATTERN.exec((text ?? '').trim());
  return match ? `${Number(match[1])}/${match[2]}` : (text ?? '').trim();
};

/** `M/yyyy` or `MM/YYYY` → the first of that month, or `undefined` (picker bounds). */
const monthDate = (text: string): Date | undefined => {
  const match = MONTH_PATTERN.exec((text ?? '').trim());
  return match ? new Date(Number(match[2]), Number(match[1]) - 1, 1) : undefined;
};

/** Legacy `M/yyyy` → the month picker's `MM/YYYY` (`cm-date` month mode, `date.component.ts:359-366`). */
const pickerMonth = (text: string): string => {
  const match = MONTH_PATTERN.exec((text ?? '').trim());
  return match ? `${match[1].padStart(2, '0')}/${match[2]}` : (text ?? '').trim();
};

/**
 * Indicator criterion — legacy `Reporting/ReporTrackIndCriterion.vb` over `ReportDataTsfrBaseForm`.
 *
 * Contract (all legacy):
 *  - Indicator: `SmarTrackRules_136` with filter `StdReportIndicator` (`ReportDataTsfrBaseForm.vb:145-161`), mandatory;
 *  - Start / End month `M/yyyy`; "Prompt user for date and facility criteria at run time?" clears and disables the
 *    dates and facilities (`ReporTrackIndCriterion.vb:134`, `:203-229`);
 *  - All Facilities enabled only when `UserHasSecurityForFacility(Reporting, 0)` (`ReportDataTsfrBaseForm.vb:384-385`),
 *    and checked automatically when site parameter `IND-SINGLE FACILITY?` = Y (`:387-389`);
 *  - Facility: `Facility_501` filtered `FacilitiesForUser`, parameter `R`;
 *  - messages verbatim (`:400-449`, `:459-470`);
 *  - saves `SmarTrackIndicator`, `DisplayName = "Ind. - " & Name`, `PromptForValues`, and when not prompted
 *    `PredicateValues = [{Name: start, OID: 0}, {Name: end, OID: 0}]`, `IndAllFacilities`, `IndicatorFacilities`
 *    (OID > 0 only), `ParameterType = Indicator` (`ReporTrackIndCriterion.vb:232-296`). Operator is never set by legacy,
 *    so a new criterion posts enum 0 = "Between".
 *
 * Month entry is `cm-date` in month mode and Facility is `cm-dictionarymultr`, both as Report Data Transfer
 * (`report-data-transfer.component.html:35-138`); the months still post legacy's `M/yyyy`.
 */
@Component({
  selector: 'cm-app-rde-indicator-criterion-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './indicator-criterion-modal.component.html',
  styleUrl: './indicator-criterion-modal.component.scss',
})
export class IndicatorCriterionModalComponent implements OnInit, OnDestroy {
  private apiCoreService = inject(ApiCoreService);
  private fb = inject(FormBuilder);
  private cv = inject(CMValidators);
  private destroyRef = inject(DestroyRef);

  readonly testIds = IndicatorCriterionModalTestIds;

  // ---- initialState
  /** The criterion being edited, or null for a new one. */
  parameter: ReporTrackReportParameter = null;
  tempOid = 0;
  logicalJoin = 'AND';
  containerOid = 0;
  readOnly = false;

  readonly saved = new EventEmitter<ReporTrackReportParameter>();

  readonly indicator = new FormControl<DictTerm>({ OID: 0, Code: '', Name: '' });
  /** Month syntax (1-12, 1800-2699) and end-not-before-start — report-data-transfer.component.ts:246-253. */
  readonly monthForm: FormGroup = this.fb.group(
    {
      startMonth: ['', [this.cv.monthYearSyntaxValidator('Start month')]],
      endMonth: ['', [this.cv.monthYearSyntaxValidator('End month')]],
    },
    { validators: [this.cv.monthRangeValidator] }
  );
  readonly startMonth = this.monthForm.get('startMonth') as FormControl<string>;
  readonly endMonth = this.monthForm.get('endMonth') as FormControl<string>;
  private readonly monthValues = toSignal(this.monthForm.valueChanges, { initialValue: { startMonth: '', endMonth: '' } });
  private readonly monthYearConfig: Partial<BsDatepickerConfig> = { dateInputFormat: 'MM/YYYY', minMode: 'month' };
  /** Calendar bounds: Start cannot pass End, End cannot precede Start. */
  readonly startConfig = computed<Partial<BsDatepickerConfig>>(() => ({
    ...this.monthYearConfig,
    maxDate: monthDate(this.monthValues()?.endMonth ?? ''),
  }));
  readonly endConfig = computed<Partial<BsDatepickerConfig>>(() => ({
    ...this.monthYearConfig,
    minDate: monthDate(this.monthValues()?.startMonth ?? ''),
  }));
  /** Parent group `cm-dictionarymultr` reads its rows from (`fgName="facilities"`). Duplicate
   *  facility rows flagged the same way as indicator-graph.component.ts:165 / profile-tab. */
  readonly facilityForm: FormGroup = this.fb.group({
    facilities: this.fb.array([], [this.cv.noDuplicateValidator('facility')]),
  });
  readonly facilityTemplate = { facility: [''], facilityName: '' };
  /** Rows handed to `cm-dictionarymultr`; a NEW array rebuilds it (`dictionarymultr.component.ts:198-204`). */
  readonly facilityRows = signal<FacilityRow[]>([]);
  readonly prompt = signal(false);
  readonly allFacilities = signal(false);
  readonly allFacilitiesAvailable = signal(false);
  readonly errorMessage = signal('');
  readonly submitted = signal(false);

  get facilitiesArray(): FormArray {
    return this.facilityForm.get('facilities') as FormArray;
  }

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const p = this.parameter;
    if (p) {
      this.indicator.setValue({ OID: p.SmarTrackIndicator?.OID ?? 0, Code: p.SmarTrackIndicator?.Code ?? '', Name: p.SmarTrackIndicator?.Name ?? '' });
      this.prompt.set(!!p.PromptForValues);
      this.startMonth.setValue(pickerMonth(p.PredicateValues?.[0]?.Name ?? ''));
      this.endMonth.setValue(pickerMonth(p.PredicateValues?.[1]?.Name ?? ''));
      this.allFacilities.set(!!p.IndAllFacilities);
      this.facilityRows.set(
        (p.IndicatorFacilities ?? []).map((f) => ({ facility: { OID: f.OID, Name: f.Name, Code: f.Code ?? '' }, facilityName: f.Name ?? '' }))
      );
    }
    if (this.readOnly) {
      this.indicator.disable();
    }
    this.syncDisabled();
    this.apiCoreService
      .userHasSecurityForFacility('Reporting', 0)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (ok) => this.allFacilitiesAvailable.set(!!ok), error: () => this.allFacilitiesAvailable.set(false) });
    if (!p) {
      this.apiCoreService
        .getSiteParameter('IND-SINGLE FACILITY?')
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (value) => {
            if ((value ?? '').trim().toUpperCase() === 'Y') {
              this.allFacilities.set(true);
              this.syncDisabled();
            }
          },
        });
    }
  }

  /** Dates are off while prompted or read-only; the facility list is gated by its own `[disabled]` input. */
  private syncDisabled(): void {
    const off = this.readOnly || this.prompt();
    [this.startMonth, this.endMonth].forEach((c) => (off ? c.disable({ emitEvent: false }) : c.enable({ emitEvent: false })));
    this.monthForm.updateValueAndValidity({ emitEvent: false });
  }

  /** Picked facilities from the multi-row control; OIDs may arrive as strings (report-data-transfer.component.ts:578-580). */
  private selectedFacilities(): DictTerm[] {
    return (this.facilitiesArray.getRawValue() as FacilityRow[])
      .map((row) => (typeof row?.facility === 'object' ? row.facility : null))
      .filter((t): t is DictTerm => !!t && Number(t.OID ?? 0) > 0)
      .map((t) => ({ OID: Number(t.OID), Name: t.Name }));
  }

  ngOnDestroy(): void {
    this.saved.complete();
  }

  onPromptChanged(event: Event): void {
    const on = !!(event as CustomEvent<boolean>).detail;
    this.prompt.set(on);
    if (on) {
      // Legacy clears the dates and facilities (`ReporTrackIndCriterion.vb:203-229`).
      this.startMonth.setValue('');
      this.endMonth.setValue('');
      this.facilityRows.set([]);
      this.allFacilities.set(false);
    }
    this.syncDisabled();
  }

  onAllFacilitiesChanged(event: Event): void {
    const on = !!(event as CustomEvent<boolean>).detail;
    this.allFacilities.set(on);
    if (on) {
      this.facilityRows.set([]);
    }
  }

  /** Blanket "no facility chosen" highlighting for every row. Duplicates must NOT go through
   *  this — cm-dictionarymultr already flags only the actual duplicate rows via its own
   *  per-row duplicateValue[i] tracking (dictionarymultr.component.html:53); forcing
   *  applyInvalidClass true here as well would redden every row, not just the repeated one. */
  facilityRequiredError(): boolean {
    return !this.prompt() && this.submitted() && !this.allFacilities() && !this.selectedFacilities().length;
  }

  /** Per-field required errors (CF-001), shown after a save attempt. */
  fieldError(field: 'indicator' | 'start' | 'end' | 'facility'): string {
    if (field === 'indicator') {
      return this.submitted() && !((this.indicator.value?.OID ?? 0) > 0) ? 'Indicator is required' : '';
    }
    if (this.prompt()) {
      return '';
    }
    if (field === 'facility') {
      // Shown live, not gated on submitted() — indicator-graph.component.html:179-184.
      if (this.facilitiesArray.hasError('duplicates')) {
        return 'Duplicate entries found';
      }
      return this.submitted() && !this.allFacilities() && !this.selectedFacilities().length
        ? 'You must select at least one Facility or All Facilities to continue.'
        : '';
    }
    // Syntax and range show live, required after a save attempt — profile-tab.component.html:26-69.
    const control = field === 'start' ? this.startMonth : this.endMonth;
    if (control.hasError('yearTooLow')) {
      return 'Date cannot be before 1/1/1800.';
    }
    if (control.hasError('yearTooHigh')) {
      return 'Must be before 2700';
    }
    if (control.hasError('invalidDate')) {
      return 'Invalid date';
    }
    if (field === 'end' && this.monthForm.hasError('invalidMonthRange')) {
      return 'The End month must be after the Start month.';
    }
    if (this.submitted() && !(control.value ?? '').trim()) {
      return field === 'start' ? 'Start month is required' : 'End month is required';
    }
    const text = (control.value ?? '').trim();
    return text && monthValue(text) === null ? 'Invalid date' : '';
  }

  save(): void {
    if (this.readOnly) {
      return;
    }
    this.submitted.set(true);
    this.errorMessage.set('');
    // Every field is checked before stopping, so all errors show at once (CF-001).
    const fields = ['indicator', 'start', 'end', 'facility'] as const;
    if (fields.map((f) => this.fieldError(f)).some((e) => !!e)) {
      return;
    }
    const start = this.startMonth.value ?? '';
    const end = this.endMonth.value ?? '';
    const facilities = this.selectedFacilities();
    const term = this.indicator.value;
    const base = this.parameter ?? {
      OID: this.tempOid,
      Operator: 'Between',
      LogicalJoin: this.logicalJoin,
      ContainerParameterOID: this.containerOid,
      DisplayInSelCritSpFld: true,
      DataSourceFields: [],
    };
    const prompted = this.prompt();
    this.saved.emit({
      ...base,
      ParameterType: ParameterType.Indicator,
      SmarTrackIndicator: { OID: term.OID, Name: term.Name, Code: term.Code },
      DisplayName: `Ind. - ${term.Name ?? ''}`,
      PromptForValues: prompted,
      PredicateValues: prompted
        ? []
        : [
            { OID: 0, Name: normaliseMonth(start) },
            { OID: 0, Name: normaliseMonth(end) },
          ],
      IndAllFacilities: prompted ? false : this.allFacilities(),
      IndicatorFacilities: prompted || this.allFacilities() ? [] : facilities,
    });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
