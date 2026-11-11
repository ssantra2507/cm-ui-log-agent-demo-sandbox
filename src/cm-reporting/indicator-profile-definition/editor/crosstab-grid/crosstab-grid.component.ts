import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, EventEmitter, Input, OnChanges, Output, SimpleChanges, ChangeDetectionStrategy } from '@angular/core';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { TooltipModule } from 'ngx-bootstrap/tooltip';
import { DictTerm } from 'projects/cm-midas-api';
import { CMValidators } from 'src/cm-core/classes/validators';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

/** Legacy `grdTextValues.MaxLength = 40` (`IndicatorProfileDefn.vb:555`), same cap used elsewhere in this form. */
const TEXT_VALUE_MAX_LENGTH = 40;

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
 * The expanded selected-values list (DICT and FTX alike) and the FTX inline "Free text" entry block are ported
 * directly from `crosstab-sidebar.component.html`'s own run-time list (Indicators > Profile) — same markup,
 * same `si-x` remove icon, same `cm-text` + `sympl-secondary-button` "Add" pair — rather than changing that
 * shared component, which Indicators > Profile and this editor's own "Values for <x>" sub-panel both still
 * depend on today's exact behavior of.
 */
@Component({
  selector: 'cm-crosstab-grid',
  standalone: true,
  templateUrl: './crosstab-grid.component.html',
  styleUrls: ['./crosstab-grid.component.scss'],
  imports: [CommonModule, ReactiveFormsModule, TooltipModule, CmCoreModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class CrosstabGridComponent implements OnChanges {
  /** Included variables — one row per checked item. */
  @Input() rows: UntypedFormArray;
  /** Every variable currently valid for the profile's selected indicators (checked or not). */
  @Input() availableVariables: DictTerm[] = [];
  /** Variable OID → DictionaryNumber (0 = free text), known even for unchecked variables. */
  @Input() variableTypes: ReadonlyMap<number, number> = new Map();
  @Input() isInquiry = false;
  @Input() submittedInvalid = false;
  /** Seeds {@link expandedOIDs} once, from the pill's stored `crosstabExpandedOIDs` — the panel is torn down
   *  and recreated on every pill round-trip (`@case ('crosstab-list')`), so without this the chevrons silently
   *  re-collapse even though the underlying selected values are still there. */
  @Input() initialExpandedOIDs: number[] = [];

  /** A variable's checkbox changed. */
  @Output() readonly variableToggled = new EventEmitter<{ term: DictTerm; checked: boolean }>();
  /** "Select values" clicked for an already-included DICT-type variable (opens the dictionary picker modal). */
  @Output() readonly selectValues = new EventEmitter<DictTerm>();
  /** Fires whenever {@link expandedOIDs} changes, so the parent can persist it for the next pill round-trip. */
  @Output() readonly expandedOIDsChange = new EventEmitter<number[]>();

  /** Which items' selected-values list is expanded, keyed by variable OID. */
  private readonly expandedOIDs = new Set<number>();
  private seededExpandedOIDs = false;
  /** One `cm-text` FormControl per FTX variable's inline "Free text" input, keyed by variable OID. */
  private readonly freeTextControls = new Map<number, UntypedFormControl>();
  private readonly freeTextErrors = new Map<number, string>();
  private readonly cv = new CMValidators();

  ngOnChanges(changes: SimpleChanges): void {
    if (this.seededExpandedOIDs || !changes.initialExpandedOIDs) {
      return;
    }
    this.seededExpandedOIDs = true;
    for (const oid of this.initialExpandedOIDs ?? []) {
      this.expandedOIDs.add(Number(oid) || 0);
    }
  }

  protected rowIndexFor(term: DictTerm): number {
    return (this.rows?.controls ?? []).findIndex(
      (row) => Number(row.get('CrosstabVariable')?.value?.OID ?? 0) === (Number(term?.OID ?? 0) || 0)
    );
  }

  protected isIncluded(term: DictTerm): boolean {
    return this.rowIndexFor(term) >= 0;
  }

  /** `DictionaryNumber` ≠ 0 ⇒ dictionary values (the modal), 0 ⇒ free text (inline, below). */
  protected isDictionaryFor(term: DictTerm): boolean {
    const index = this.rowIndexFor(term);
    if (index >= 0 && Number(this.rows.at(index).get('DictionaryNumber')?.value ?? 0) !== 0) {
      return true;
    }
    // No row yet (unchecked), or its DictionaryNumber fetch hasn't landed — fall back to the variable's known type,
    // so the button reads the same ("Select values" / "Add value") before and after checking.
    return Number(this.variableTypes?.get(Number(term?.OID ?? 0) || 0) ?? 0) !== 0;
  }

  /**
   * "Not included in the report" / "No Crosstab variable selected" / "N Crosstab variable(s) selected" —
   * the exact wording `CrosstabSidebarComponent.computeDescription` uses for the Indicators > Profile
   * sidepanel, ported here rather than changing that shared component (which run-time Indicators > Profile
   * still depends on).
   */
  protected summaryFor(term: DictTerm): string {
    const index = this.rowIndexFor(term);
    if (index < 0) {
      return 'Not included in the report';
    }
    const count = this.valuesArrayFor(term)?.length ?? 0;
    return count ? `${count} Crosstab variable${count > 1 ? 's' : ''} selected` : 'No Crosstab variable selected';
  }

  /** The selected values' display names, for the expanded list under the summary line. */
  protected selectedValuesFor(term: DictTerm): string[] {
    const array = this.valuesArrayFor(term);
    if (!array) {
      return [];
    }
    if (this.isDictionaryFor(term)) {
      return (array.getRawValue() as Array<{ DictionaryValue: DictTerm }>)
        .map((v) => v?.DictionaryValue?.Name ?? '')
        .filter((name) => !!name);
    }
    return (array.getRawValue() as Array<{ TextValue: string }>).map((v) => v?.TextValue ?? '').filter((name) => !!name);
  }

  private valuesArrayFor(term: DictTerm): UntypedFormArray | null {
    const index = this.rowIndexFor(term);
    if (index < 0) {
      return null;
    }
    const row = this.rows.at(index) as UntypedFormGroup;
    return (this.isDictionaryFor(term) ? row.get('DictionaryValues') : row.get('TextValues')) as UntypedFormArray;
  }

  /** Only a summary with at least one selected value expands — "Summary of all the data" has nothing to show. */
  protected hasSelectedValues(term: DictTerm): boolean {
    return this.selectedValuesFor(term).length > 0;
  }

  /**
   * A term that isn't currently included (no row) is never "expanded" — a stale OID can otherwise linger in
   * {@link expandedOIDs} between the checkbox being unchecked (which removes the row) and that OID being
   * cleaned up, and `isDictionaryFor` defaults to `false` for a missing row, which would wrongly render the
   * FTX inline "Free text" block for an unchecked variable.
   */
  protected isExpanded(term: DictTerm): boolean {
    return this.isIncluded(term) && this.expandedOIDs.has(Number(term?.OID ?? 0) || 0);
  }

  protected toggleExpand(term: DictTerm): void {
    // Nothing to show yet and nothing already open — the chevron isn't rendered in this state either.
    if (!this.hasSelectedValues(term) && !this.isExpanded(term)) {
      return;
    }
    const oid = Number(term?.OID ?? 0) || 0;
    if (this.expandedOIDs.has(oid)) {
      this.expandedOIDs.delete(oid);
    } else {
      this.expandedOIDs.add(oid);
    }
    this.expandedOIDsChange.emit([...this.expandedOIDs]);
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
    if (!checked) {
      // Unchecking removes the row (parent's job) — drop any stale expanded/free-text state for this OID so
      // a later re-check starts clean instead of silently reopening into whatever was left over.
      const oid = Number(term?.OID ?? 0) || 0;
      if (this.expandedOIDs.delete(oid)) {
        this.expandedOIDsChange.emit([...this.expandedOIDs]);
      }
      this.freeTextControls.delete(oid);
      this.freeTextErrors.delete(oid);
    }
    this.variableToggled.emit({ term, checked });
  }

  /** DICT opens the dictionary picker modal (parent's job); FTX just opens this row's inline "Free text" entry. */
  protected onSelectValues(term: DictTerm): void {
    if (this.isInquiry || !this.isIncluded(term)) {
      return;
    }
    if (this.isDictionaryFor(term)) {
      this.selectValues.emit(term);
    } else {
      this.expandedOIDs.add(Number(term?.OID ?? 0) || 0);
      this.expandedOIDsChange.emit([...this.expandedOIDs]);
    }
  }

  /** Removes one selected value (DICT or FTX alike) — the `si-x` icon on each row of the expanded list. */
  protected onRemoveValue(term: DictTerm, index: number): void {
    if (this.isInquiry) {
      return;
    }
    const array = this.valuesArrayFor(term);
    if (!array) {
      return;
    }
    array.removeAt(index);
    array.markAsDirty();
  }

  protected getFreeTextControl(term: DictTerm): UntypedFormControl {
    const oid = Number(term?.OID ?? 0) || 0;
    let control = this.freeTextControls.get(oid);
    if (!control) {
      control = new UntypedFormControl('', this.cv.noInvalidCacheCharacters());
      this.freeTextControls.set(oid, control);

      // Clear error when input value changes and is no longer a duplicate
      control.valueChanges.subscribe((value) => {
        const trimmedValue = `${value ?? ''}`.trim();
        if (!trimmedValue) {
          // Clear error when input is empty
          this.freeTextErrors.delete(oid);
          return;
        }

        // Check if the new value is still a duplicate
        const array = this.valuesArrayFor(term);
        if (!array) {
          return;
        }

        const isDuplicate = (array.getRawValue() as Array<{ TextValue: string }>).some(
          (entry) => `${entry?.TextValue ?? ''}`.toLowerCase() === trimmedValue.toLowerCase()
        );

        // Clear error if value is no longer a duplicate
        if (!isDuplicate) {
          this.freeTextErrors.delete(oid);
        }
      });
    }
    return control;
  }

  protected freeTextError(term: DictTerm): string {
    return this.freeTextErrors.get(Number(term?.OID ?? 0) || 0) ?? '';
  }

  /** Mirrors `crosstab-sidebar.component.ts:515-519` (`hasValidationErrors`) — this grid's own local FTX error state. */
  public hasPendingErrors(): boolean {
    return [...this.freeTextErrors.values()].some((message) => !!message);
  }

  /** "Add" on the inline Free text block — mirrors `crosstab-sidebar.component.ts`'s own `addFTXEntry`. */
  protected addFreeTextValue(term: DictTerm): void {
    if (this.isInquiry) {
      return;
    }
    const oid = Number(term?.OID ?? 0) || 0;
    const control = this.getFreeTextControl(term);
    const value = `${control.value ?? ''}`.trim();
    if (!value || control.hasError('invalidCacheCharacters')) {
      return;
    }
    if (value.length > TEXT_VALUE_MAX_LENGTH) {
      this.freeTextErrors.set(oid, `Cannot exceed ${TEXT_VALUE_MAX_LENGTH} characters.`);
      return;
    }
    const array = this.valuesArrayFor(term);
    if (!array) {
      return;
    }
    const isDuplicate = (array.getRawValue() as Array<{ TextValue: string }>).some(
      (entry) => `${entry?.TextValue ?? ''}`.toLowerCase() === value.toLowerCase()
    );
    if (isDuplicate) {
      this.freeTextErrors.set(oid, 'Duplicate entries found');
      return;
    }
    array.push(new UntypedFormGroup({ TextValue: new UntypedFormControl(value) }));
    array.markAsDirty();
    this.freeTextErrors.delete(oid);
    control.setValue('');
    this.expandedOIDs.add(oid);
    this.expandedOIDsChange.emit([...this.expandedOIDs]);
  }
}
