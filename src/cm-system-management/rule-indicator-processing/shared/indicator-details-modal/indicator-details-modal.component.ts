import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, CUSTOM_ELEMENTS_SCHEMA, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { SmarTrackRulesDetail } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import { conditionRows, EMPTY_VALUE, monitorLabel, ruleTypeLabel } from '../rule-details-modal/rule-details.helpers';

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
 * Deliberately simpler than `cm-app-indicatordetails`: no Rate numerator/denominator sub-tabs, no
 * restrictions grid, no tab strip at all — one flat view (meta row, Description, Monitor / Sample Rate /
 * Reference Date, Conditions), matching the design reference. `Description` reads `Instructions`, the same
 * free-text field Rule-details' "Worklist Instructions" box reads — relabelled for this context, since an
 * indicator has no worklist to instruct.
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

  readonly description = computed(() => this.indicator()?.Instructions || '');

  readonly general = computed(() => {
    const r = this.indicator();
    return {
      monitor: monitorLabel(r?.MonitorType),
      sampleRate: r?.SampleRate ? `${r.SampleRate}%` : EMPTY_VALUE,
      referenceDate: r?.ReferenceDateVar?.Name || EMPTY_VALUE,
    };
  });

  readonly conditions = computed(() => conditionRows(this.indicator()?.QualifyingConditions));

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
