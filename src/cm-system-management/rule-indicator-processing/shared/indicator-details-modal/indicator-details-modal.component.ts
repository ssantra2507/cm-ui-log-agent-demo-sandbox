import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { SmarTrackRulesDetail } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { conditionRows, EMPTY_VALUE, monitorLabel, numeratorDenominatorRows, ruleTypeLabel } from '../rule-details-modal/rule-details.helpers';

/**
 * Read-only **Indicator details** modal (`cm-indicator-details-modal`) — the target of Indicator
 * Summaries' `View details` (D-19, same as Rule-details). Replaces the legacy `cm-app-indicatordetails`,
 * which read through the ungated, lock-taking `Dashboard/getIndicatorGraph` — a known, recorded gap
 * (CF-002) — now fixed per user feedback.
 *
 * Indicators are `SmarTrackRules` rows too: `TypeOfRule` is `Count` / `Rate` / `Sum` / `DaysAtRisk` /
 * `ManualIndicator` rather than `Worklist` / `Focus` / `PatientTrackingList`, but the row shape and the
 * read endpoint are identical to a rule's. So this reads through the exact same gated, lock-free call
 * `cm-rule-details-modal` does — `RuleIndicatorProcessingService.ruleDetail(oid)`, `api/
 * SmarTrackProcessing/ruledetail/{oid}` (`SmarTrackDefnGetReadOnly` — no lock, STP/STPW-gated), cached per
 * OID by the service for the page visit.
 *
 * Deliberately simpler than `cm-app-indicatordetails`: no restrictions grid, no tab strip at all — one
 * flat view (meta row, Description, Monitor / Sample Rate / Reference Date, Numerator/Denominator for
 * Rate indicators only, Conditions), matching the design reference. `Description` reads `Instructions`,
 * the same free-text field Rule-details' "Worklist Instructions" box reads — relabelled for this context,
 * since an indicator has no worklist to instruct. Numerator/Denominator (user feedback, AB — legacy
 * `IndicatorRuleDefn.vb`'s "Indicator Definition - Rate" screen) render only when `TypeOfRule === 'Rate'`
 * — see `isRate`/`numeratorRows`/`denominatorRows` below.
 *
 * Shown through `BsModalService` with the existing `dictionary-lookup-modal` class, matching Rule-details
 * (and legacy's `cm-app-indicatordetails`), so no cm-core stylesheet change is needed. Local to the
 * feature — a cm-core promotion candidate, same as its sibling.
 */
@Component({
  selector: 'cm-indicator-details-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './indicator-details-modal.component.html',
  styleUrls: ['./indicator-details-modal.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class IndicatorDetailsModalComponent implements OnInit {
  /** Set through the modal's `initialState`. */
  indicatorOid = 0;
  /** Set through the modal's `initialState` — the header shows it while the indicator loads. */
  indicatorName = '';

  readonly modalRef = inject(BsModalRef);
  private readonly service = inject(RuleIndicatorProcessingService);
  private readonly destroyRef = inject(DestroyRef);

  readonly empty = EMPTY_VALUE;
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly indicator = signal<SmarTrackRulesDetail | null>(null);

  readonly title = computed(() => this.indicator()?.Name || this.indicatorName || 'Indicator details');

  readonly meta = computed(() => {
    const r = this.indicator();
    return {
      code: r?.Code || EMPTY_VALUE,
      type: ruleTypeLabel(r?.TypeOfRule),
      status: r ? (r.Active ? 'Active' : 'Inactive') : EMPTY_VALUE,
    };
  });

  readonly description = computed(() => this.indicator()?.Instructions || this.indicator()?.Name || '');

  /**
   * `sampleRate`'s label/value swap to "Per" / `Factor` for Rate indicators (user feedback, EMR RATE
   * example: editing legacy's `Per:` field to 80 left this modal stuck at "100%"). `SampleRate` /
   * `txtSampleRate` is a genuine field on `WorklistRuleDefn.vb:1414-1429` (Worklist/Focus rules), but the
   * Rate-type branch of `IndicatorRuleDefn.vb` has no such control at all — it binds a *different* field,
   * `txtPer`/`lblPer` ("Per:"), to `.Factor` (`:3572` on save, `:4691` on load, defaulting to `"100"` for
   * a new indicator at `:4708` — the exact stale value this bug reported). Every other indicator type
   * (`Count`/`Sum`/`DaysAtRisk`/`ManualIndicator`) has no `lblPer`/`txtPer` either, so they keep reading
   * `SampleRate` unchanged.
   */
  readonly general = computed(() => {
    const r = this.indicator();
    const isRate = r?.TypeOfRule === 'Rate';
    return {
      monitor: monitorLabel(r?.MonitorType),
      sampleRateLabel: isRate ? 'Per' : 'Sample Rate',
      sampleRate: isRate ? (r?.Factor ? `${r.Factor}%` : EMPTY_VALUE) : r?.SampleRate ? `${r.SampleRate}%` : EMPTY_VALUE,
      referenceDate: r?.ReferenceDateVar?.Name || EMPTY_VALUE,
    };
  });

  readonly conditions = computed(() => conditionRows(this.indicator()?.QualifyingConditions));

  /** Numerator/Denominator (legacy `grdNumerator`/`grdDenominator`) are shown only for Rate indicators —
   * `IndicatorRuleDefn.vb:4558-4578` makes them visible only in that branch of the type switch. */
  readonly isRate = computed(() => this.indicator()?.TypeOfRule === 'Rate');

  readonly numeratorRows = computed(() => {
    const r = this.indicator();
    return numeratorDenominatorRows(
      r?.Numerator,
      r?.NumeratorOtherVars?.map((v) => ({ term: v.NumeratorOtherVars, operator: v.OperatorForNumOth }))
    );
  });

  readonly denominatorRows = computed(() => {
    const r = this.indicator();
    return numeratorDenominatorRows(
      r?.Denominator,
      r?.DenominatorOtherVars?.map((v) => ({ term: v.DenominatorOtherVars, operator: v.OperatorForDenOth }))
    );
  });

  ngOnInit(): void {
    if (!(this.indicatorOid > 0)) {
      this.loading.set(false);
      this.failed.set(true);
      return;
    }
    this.service
      .ruleDetail(this.indicatorOid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (indicator) => {
          this.indicator.set(indicator ?? null);
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
  }

  close(): void {
    this.modalRef.hide();
  }
}
