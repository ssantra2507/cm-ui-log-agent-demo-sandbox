import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, Output } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormGroup } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { DictTerm } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

/**
 * The profile's **Crosstab Variables** checklist — legacy `grdCrosstabVariables` (`IndicatorProfileDefn.vb:356-404`),
 * the form's only master grid, redesigned per the `MCM-AWS-Proto-2026-06` prototype's Crosstab variables panel:
 * every variable valid for the profile's current indicators is listed up front (checkbox + name + "Select values"),
 * rather than an "Add row" + per-row dictionary-lookup picker. The lookup step is unnecessary — the full set of
 * valid choices is already known server-side (`IndicatorProfileDefnCTVModify`, rebuilt whenever the Indicators
 * grid changes) and fetched in one shot (`IndicatorProfileDefnService.listAvailableCrosstabVariables`).
 *
 * Checked state is derived from {@link rows} (one row per *included* variable) against {@link availableVariables}
 * (every variable currently *selectable*) — there is no separate boolean flag, matching legacy §4 (inclusion is
 * implicit in row existence).
 *
 * `DictionaryNumber` — the master/detail discriminator, carried explicitly on the row (`D-28`, CF-019: it is
 * never user-editable, but it is always written) — and `DictionaryValues[]` / `TextValues[]` — the two mutually
 * exclusive detail lists, nested `FormArray`s inside the row (CF-016), edited in the docked Crosstab values panel
 * opened by "Select values" (`D-2`) — are unchanged; only the add/remove interaction moved off the grid.
 */
@Component({
  selector: 'cm-crosstab-grid',
  standalone: true,
  templateUrl: './crosstab-grid.component.html',
  styleUrls: ['./crosstab-grid.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, TooltipModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CrosstabGridComponent {
  /** Included variables — one row per checked item. */
  @Input() rows: UntypedFormArray;
  /** Every variable currently valid for the profile's selected indicators (checked or not). */
  @Input() availableVariables: DictTerm[] = [];
  @Input() isInquiry = false;
  @Input() submittedInvalid = false;

  /** A variable's checkbox changed. */
  @Output() readonly variableToggled = new EventEmitter<{ term: DictTerm; checked: boolean }>();
  /** "Select values" clicked for an already-included variable. */
  @Output() readonly selectValues = new EventEmitter<DictTerm>();

  /** Which items' selected-values list is expanded, keyed by variable OID. */
  private readonly expandedOIDs = new Set<number>();

  protected rowIndexFor(term: DictTerm): number {
    return (this.rows?.controls ?? []).findIndex(
      (row) => Number(row.get('CrosstabVariable')?.value?.OID ?? 0) === (Number(term?.OID ?? 0) || 0)
    );
  }

  protected isIncluded(term: DictTerm): boolean {
    return this.rowIndexFor(term) >= 0;
  }

  /** "Not included in the report" / "Summary of all the data" / "Summary and N selected values". */
  protected summaryFor(term: DictTerm): string {
    const index = this.rowIndexFor(term);
    if (index < 0) {
      return 'Not included in the report';
    }
    const row = this.rows.at(index) as UntypedFormGroup;
    const isDictionary = Number(row.get('DictionaryNumber')?.value ?? 0) !== 0;
    const count = isDictionary
      ? (row.get('DictionaryValues') as UntypedFormArray)?.length ?? 0
      : (row.get('TextValues') as UntypedFormArray)?.length ?? 0;
    return count ? `Summary and ${count} selected value${count === 1 ? '' : 's'}` : 'Summary of all the data';
  }

  /** The selected values' display names, for the expanded list under the summary line. */
  protected selectedValuesFor(term: DictTerm): string[] {
    const index = this.rowIndexFor(term);
    if (index < 0) {
      return [];
    }
    const row = this.rows.at(index) as UntypedFormGroup;
    const isDictionary = Number(row.get('DictionaryNumber')?.value ?? 0) !== 0;
    if (isDictionary) {
      return ((row.get('DictionaryValues') as UntypedFormArray)?.getRawValue() as Array<{ DictionaryValue: DictTerm }>)
        .map((v) => v?.DictionaryValue?.Name ?? '')
        .filter((name) => !!name);
    }
    return ((row.get('TextValues') as UntypedFormArray)?.getRawValue() as Array<{ TextValue: string }>)
      .map((v) => v?.TextValue ?? '')
      .filter((name) => !!name);
  }

  /** Only a summary with at least one selected value expands — "Summary of all the data" has nothing to show. */
  protected hasSelectedValues(term: DictTerm): boolean {
    return this.selectedValuesFor(term).length > 0;
  }

  protected isExpanded(term: DictTerm): boolean {
    return this.expandedOIDs.has(Number(term?.OID ?? 0) || 0);
  }

  protected toggleExpand(term: DictTerm): void {
    if (!this.hasSelectedValues(term)) {
      return;
    }
    const oid = Number(term?.OID ?? 0) || 0;
    if (this.expandedOIDs.has(oid)) {
      this.expandedOIDs.delete(oid);
    } else {
      this.expandedOIDs.add(oid);
    }
  }

  /** Legacy's shared duplicate handler (:1519-1527): "You may only enter one <x> in the <caption> column." */
  protected duplicateMessage(): string {
    return this.rows?.hasError('duplicates')
      ? 'You may only enter one of each value in the Crosstab Variable column.'
      : '';
  }

  protected onToggle(term: DictTerm, event: CustomEvent | Event): void {
    if (this.isInquiry) {
      return;
    }
    const checked = (event as CustomEvent)?.detail ?? false;
    this.variableToggled.emit({ term, checked });
  }

  protected onSelectValues(term: DictTerm): void {
    if (this.isInquiry || !this.isIncluded(term)) {
      return;
    }
    this.selectValues.emit(term);
  }
}
