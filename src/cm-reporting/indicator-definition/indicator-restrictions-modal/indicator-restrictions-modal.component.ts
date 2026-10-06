import { CommonModule } from '@angular/common';
import { Component, CUSTOM_ELEMENTS_SCHEMA, inject, OnInit } from '@angular/core';
import { FormArray, FormControl, ReactiveFormsModule } from '@angular/forms';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DictTerm, MidasFunctions, SmarTrackRulesIndicatorRestrictions } from 'projects/cm-midas-api';
import { CmCoreModule } from 'src/cm-core/cm-core.module';

/**
 * Indicator Restrictions (legacy `IndicatorRestrictions` popup of `IndicatorRuleDefn.vb`).
 *
 * A single-column list of `IndicatorRestriction` terms. No server call: OK hands the array back to the
 * editor through `value`, which carries it into `SmarTrackRules.IndicatorRestrictions`; Close discards
 * (`value` stays `null`). For a Rate only the Rate's own restrictions are edited — the component
 * indicators' restrictions are never merged in (BL-12).
 */
@Component({
  selector: 'cm-indicator-restrictions-modal',
  standalone: true,
  templateUrl: './indicator-restrictions-modal.component.html',
  imports: [CommonModule, ReactiveFormsModule, CmCoreModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorRestrictionsModalComponent implements OnInit {
  /** Passed through `initialState`. */
  indicatorName = '';
  restrictions: SmarTrackRulesIndicatorRestrictions[] = [];
  functionCode: MidasFunctions = MidasFunctions.STDF;
  readOnly = false;

  /** The result: the edited array on OK, `null` on Close. */
  value: SmarTrackRulesIndicatorRestrictions[] | null = null;

  readonly rows = new FormArray<FormControl<DictTerm | null>>([]);
  private readonly bsModalRef = inject(BsModalRef);

  get title(): string {
    return `Indicator Restrictions - ${this.indicatorName ?? ''}`;
  }

  ngOnInit(): void {
    (this.restrictions ?? [])
      .map((r) => r?.IndicatorRestrictions)
      .filter((term) => (term?.OID ?? 0) > 0)
      .forEach((term) => this.rows.push(new FormControl<DictTerm | null>({ ...term })));
    if (!this.rows.length) {
      this.addRow();
    }
    if (this.readOnly) {
      this.rows.disable();
    }
  }

  /** A new row only once every existing row holds a term (no stacked blank rows). */
  get canAdd(): boolean {
    return !this.readOnly && this.rows.controls.every((c) => (c.value?.OID ?? 0) > 0);
  }

  addRow(): void {
    this.rows.push(new FormControl<DictTerm | null>(null));
  }

  removeRow(index: number): void {
    this.rows.removeAt(index);
    if (!this.rows.length) {
      this.addRow();
    }
  }

  ok(): void {
    const seen = new Set<number>();
    this.value = this.rows.controls
      .map((c) => c.value)
      .filter((term): term is DictTerm => (term?.OID ?? 0) > 0)
      .filter((term) => !seen.has(term.OID) && !!seen.add(term.OID))
      .map((term) => ({ IndicatorRestrictions: { OID: term.OID, Name: term.Name ?? '' } }));
    this.bsModalRef.hide();
  }

  close(): void {
    this.value = null;
    this.bsModalRef.hide();
  }
}
