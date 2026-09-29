import {
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  EventEmitter,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take } from 'rxjs';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api/api/core.service';
import { DictTerm } from 'projects/cm-midas-api/model/dictTerm';
import { Dictionary } from 'projects/cm-midas-api/model/dictionary';
import { ReporTrackReportParameter } from 'projects/cm-midas-api/model/reporTrackReportParameter';
import { CmCoreModule } from 'src/cm-core/cm-core.module';
import { DictionaryEnum } from 'src/cm-core/classes/dictionaries';
import { Utilities } from 'src/cm-core/classes/utilities';
import { DictLookupComponent } from 'src/cm-core/modal/dictlookup/dictlookup.component';
import { ParameterType } from '../../../../services/record-selection-data';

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
 * Month entry is a `cm-text` with legacy's `M/yyyy` rule rather than a month picker (a `component` divergence: legacy's
 * control is a masked month box).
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
  private modalService = inject(BsModalService);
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
  readonly startMonth = signal('');
  readonly endMonth = signal('');
  readonly prompt = signal(false);
  readonly allFacilities = signal(false);
  readonly allFacilitiesAvailable = signal(false);
  readonly facilities = signal<DictTerm[]>([]);
  readonly errorMessage = signal('');
  readonly submitted = signal(false);

  constructor(public bsModalRef: BsModalRef) {}

  ngOnInit(): void {
    const p = this.parameter;
    if (p) {
      this.indicator.setValue({ OID: p.SmarTrackIndicator?.OID ?? 0, Code: p.SmarTrackIndicator?.Code ?? '', Name: p.SmarTrackIndicator?.Name ?? '' });
      this.prompt.set(!!p.PromptForValues);
      this.startMonth.set(p.PredicateValues?.[0]?.Name ?? '');
      this.endMonth.set(p.PredicateValues?.[1]?.Name ?? '');
      this.allFacilities.set(!!p.IndAllFacilities);
      this.facilities.set([...(p.IndicatorFacilities ?? [])]);
    }
    if (this.readOnly) {
      this.indicator.disable();
    }
    this.apiCoreService
      .userHasSecurityForFacility('Reporting', 0)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (ok) => this.allFacilitiesAvailable.set(!!ok), error: () => this.allFacilitiesAvailable.set(false) });
    if (!p) {
      this.apiCoreService
        .getSiteParameter('IND-SINGLE FACILITY?')
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ next: (value) => (value ?? '').trim().toUpperCase() === 'Y' && this.allFacilities.set(true) });
    }
  }

  ngOnDestroy(): void {
    this.saved.complete();
  }

  onPromptChanged(event: Event): void {
    const on = !!(event as CustomEvent<boolean>).detail;
    this.prompt.set(on);
    if (on) {
      // Legacy clears the dates and facilities (`ReporTrackIndCriterion.vb:203-229`).
      this.startMonth.set('');
      this.endMonth.set('');
      this.facilities.set([]);
      this.allFacilities.set(false);
    }
  }

  onAllFacilitiesChanged(event: Event): void {
    this.allFacilities.set(!!(event as CustomEvent<boolean>).detail);
  }

  onMonth(which: 'start' | 'end', event: Event): void {
    const detail = (event as CustomEvent<string>).detail;
    const value = typeof detail === 'string' ? detail : ((event.target as HTMLInputElement)?.value ?? '');
    (which === 'start' ? this.startMonth : this.endMonth).set(value);
    this.errorMessage.set('');
  }

  /** The facility lookup — the shared `DictLookupComponent`, multi-select, filtered as legacy. */
  addFacilities(): void {
    const ref = this.modalService.show(
      DictLookupComponent,
      Utilities.getModalOptions<DictLookupComponent>(
        {
          dictionary: DictionaryEnum.Facility as unknown as Dictionary,
          lookuptitle: 'Facility',
          fieldLabelText: 'Facility',
          selectionMode: 'multiple',
          searchSelectors: ['Code', 'Description'],
          filter: 'FacilitiesForUser',
          filterParameter: 'R',
          ignoreList: this.facilities().map((f) => f.OID),
        },
        'dictionary-lookup-modal',
        false
      )
    );
    ref.onHide?.pipe(take(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const picked = (ref.content?.selectedData ?? []).filter((t) => (t?.OID ?? 0) > 0);
      if (picked.length) {
        const have = new Set(this.facilities().map((f) => f.OID));
        this.facilities.update((list) => [...list, ...picked.filter((t) => !have.has(t.OID)).map((t) => ({ OID: t.OID, Name: t.Name }))]);
      }
    });
  }

  removeFacility(index: number): void {
    this.facilities.update((list) => list.filter((_, i) => i !== index));
  }

  /** Per-field required errors (CF-001), shown after a save attempt. */
  fieldError(field: 'indicator' | 'start' | 'end'): string {
    if (!this.submitted()) {
      return '';
    }
    if (field === 'indicator') {
      return (this.indicator.value?.OID ?? 0) > 0 ? '' : 'Indicator is required';
    }
    if (this.prompt()) {
      return '';
    }
    const text = field === 'start' ? this.startMonth() : this.endMonth();
    if (!text.trim()) {
      return field === 'start' ? 'Start month is required' : 'End month is required';
    }
    return monthValue(text) === null ? 'Enter a month as M/YYYY' : '';
  }

  save(): void {
    if (this.readOnly) {
      return;
    }
    this.submitted.set(true);
    this.errorMessage.set('');
    if (this.fieldError('indicator') || this.fieldError('start') || this.fieldError('end')) {
      return;
    }
    if (!this.prompt()) {
      if (this.endMonth().trim() && !this.startMonth().trim()) {
        this.errorMessage.set('Must enter the Start Month prior to entering the End Month field.');
        return;
      }
      if ((monthValue(this.endMonth()) ?? 0) < (monthValue(this.startMonth()) ?? 0)) {
        this.errorMessage.set('The End month must be after the Start month.');
        return;
      }
      if (!this.allFacilities() && !this.facilities().some((f) => (f.OID ?? 0) > 0)) {
        this.errorMessage.set('You must select at least one Facility or All Facilities to continue.');
        return;
      }
    }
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
            { OID: 0, Name: normaliseMonth(this.startMonth()) },
            { OID: 0, Name: normaliseMonth(this.endMonth()) },
          ],
      IndAllFacilities: prompted ? false : this.allFacilities(),
      IndicatorFacilities: prompted || this.allFacilities() ? [] : this.facilities().filter((f) => (f.OID ?? 0) > 0),
    });
    this.bsModalRef.hide();
  }

  close(): void {
    this.bsModalRef.hide();
  }
}
