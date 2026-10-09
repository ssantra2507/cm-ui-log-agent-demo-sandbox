import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  CUSTOM_ELEMENTS_SCHEMA,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { TableModule } from 'primeng/table';
import { RuleIndicatorProcessingService } from 'src/cm-services/system-management/rule-indicator-processing.service';
import { SmarTrackRulesDetail } from 'src/cm-services/system-management/worklist-rule-definition-api.service';
import {
  conditionRows,
  emailLabel,
  EMPTY_VALUE,
  followupAttributeLabel,
  monitorLabel,
  monitorTargetLabel,
  ruleTypeLabel,
} from './rule-details.helpers';

/**
 * Read-only **Rule details** modal (`cm-rule-details-modal`) — the target of legacy's right-click "Rule
 * Definition Inquiry" (`IndicatorProc.vb:5096-5113`, opening `IndicatorWorklistInquiry`), now a visible
 * `View details` on rule rows (D-19).
 *
 * Data comes from `api/SmarTrackProcessing/ruledetail/{oid}` (STP/STPW-gated, `SmarTrackDefnGetReadOnly`):
 * **no lock is taken** (legacy's inquiry used the lock-taking `SmarTrackDefnGet` — D-20), and an STP/STPW
 * user without STW gets no 401. Cached per OID by the service for the page visit, so a second click on the
 * same rule makes no new request.
 *
 * Fields per T0.18: the prototype's layout (meta row, General / Assignment) with legacy values, including
 * Provider Assign to, its Send E-mail and Auto-Complete (D-51, served since the T2 DTO extension).
 *
 * Shown through `BsModalService` with the existing `dictionary-lookup-modal` class (the class
 * `cm-app-indicatordetails` uses), so no cm-core stylesheet change is needed. Local to the feature — a
 * cm-core promotion candidate.
 */
@Component({
  selector: 'cm-rule-details-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, TableModule],
  templateUrl: './rule-details-modal.component.html',
  styleUrls: ['./rule-details-modal.component.scss'],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class RuleDetailsModalComponent implements OnInit {
  /** Set through the modal's `initialState`. */
  ruleOid = 0;
  /** Set through the modal's `initialState` — the header shows it while the rule loads. */
  ruleName = '';

  readonly modalRef = inject(BsModalRef);
  private readonly service = inject(RuleIndicatorProcessingService);
  private readonly destroyRef = inject(DestroyRef);

  readonly empty = EMPTY_VALUE;
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly rule = signal<SmarTrackRulesDetail | null>(null);
  readonly activeTab = signal<'General' | 'Assignment'>('General');

  readonly title = computed(() => this.rule()?.Name || this.ruleName || 'Rule details');
  readonly meta = computed(() => {
    const r = this.rule();
    return {
      code: r?.Code || EMPTY_VALUE,
      ruleType: ruleTypeLabel(r?.TypeOfRule),
      status: r ? (r.Active ? 'Active' : 'Inactive') : EMPTY_VALUE,
    };
  });

  readonly general = computed(() => {
    const r = this.rule();
    const targetLabel = monitorTargetLabel(r?.MonitorType);
    const target =
      r?.MonitorType === 'MonitorIndicator' ? r?.IndicatorToMonitor?.Name : (r?.TargetTable?.Name ?? undefined);
    return {
      monitor: monitorLabel(r?.MonitorType),
      targetLabel,
      target: target || EMPTY_VALUE,
      sampleRate: r?.SampleRate ? `${r.SampleRate}%` : EMPTY_VALUE,
      referenceDate: r?.ReferenceDateVar?.Name || EMPTY_VALUE,
      followupDays: r?.FollowupDays || EMPTY_VALUE,
      followupAttribute: r?.FollowupDays ? followupAttributeLabel(r?.FollowupAttribute) : EMPTY_VALUE,
      title: r?.WorklistText || EMPTY_VALUE,
      instructions: r?.Instructions || '',
      focus: r?.FocusFile?.Name || '',
    };
  });

  readonly conditions = computed(() => conditionRows(this.rule()?.QualifyingConditions));

  readonly isWorklistRule = computed(() => this.rule()?.TypeOfRule === 'Worklist');

  readonly assignment = computed(() => {
    const r = this.rule();
    return {
      assignTo: r?.Reviewer?.Name || EMPTY_VALUE,
      sendEmail: emailLabel(r?.EMail),
      providerAssignTo: r?.AssignedToProvider?.Name || EMPTY_VALUE,
      providerSendEmail: r?.AssignedToProvider?.OID ? emailLabel(r?.SendProviderEmail) : EMPTY_VALUE,
      accessFunction: r?.DefaultFunction?.Name || EMPTY_VALUE,
      virtualWorklist: r?.VirtualWorklistTarget?.Name || EMPTY_VALUE,
      appearMoreThanOnce: !!r?.WorklistDupsOK,
      removeNotQualified: !!r?.RemoveNonQualifiedRules,
      autoComplete: !!r?.AutocompleteWL,
      recipients: (r?.AdditionalEMailRecipients ?? []).map((rec) => ({
        recipient: rec?.Recipient?.Name || EMPTY_VALUE,
        option: emailLabel(rec?.EmailOption),
      })),
    };
  });

  ngOnInit(): void {
    if (!(this.ruleOid > 0)) {
      this.loading.set(false);
      this.failed.set(true);
      return;
    }
    this.service
      .ruleDetail(this.ruleOid)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (rule) => {
          this.rule.set(rule ?? null);
          this.loading.set(false);
        },
        error: () => {
          this.failed.set(true);
          this.loading.set(false);
        },
      });
  }

  onTabSelect(event: CustomEvent<{ name?: string }> | { detail?: { name?: string } }): void {
    const name = event?.detail?.name;
    this.activeTab.set(name === 'Assignment' ? 'Assignment' : 'General');
  }

  close(): void {
    this.modalRef.hide();
  }
}
