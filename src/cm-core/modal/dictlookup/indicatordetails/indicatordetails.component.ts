import { Component, OnDestroy, OnInit } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DashboardService as DashboardServiceAPI } from 'projects/cm-midas-api';

interface RateTab {
  key: string;
  name: string;
}

interface RateTabData {
  title: string;
  code: string;
  ruleType: string;
  description: string;
  referenceDate: string;
  provider: string;
  crosstab: string;
  Active: boolean;
  showTypeOfRuleField: boolean;
  typeOfRuleLabel: string;
  typeOfRuleValue: string;
  restrictions: unknown[];
  qualifyingDetails: unknown[];
}

@Component({
  selector: 'cm-app-indicatordetails',
  templateUrl: './indicatordetails.component.html',
  styleUrls: ['./indicatordetails.component.scss'],
})
export class IndicatordetailsComponent implements OnInit, OnDestroy {
  /** dialog indicatorName */
  public indicatorName: string = '';

  /** dialog code */
  public code: string = '';

  /** indicator oid */
  public oid: number;

  /** indicator details response */
  public indicatorDetails;

  /** qualifying conditions */
  public indicatorQualifyingDetails: [] = [];

  //**indicator restriction */
  public IndicatorRestrictionsArr: [] = [];

  /** Active tab for Rate indicators */
  public activeRateTab: 'numerator' | 'denominator' = 'numerator';

  /** Tabs configuration for Rate indicators */
  public rateTabs: RateTab[] = [
    { key: 'numerator', name: 'Numerator' },
    { key: 'denominator', name: 'Denominator' },
  ];

  /** Numerator details */
  public numeratorDetails;

  /** Numerator qualifying conditions */
  public numeratorQualifyingDetails: [] = [];

  /** Numerator restrictions */
  public numeratorRestrictionsArr: [] = [];

  /** Denominator details */
  public denominatorDetails;

  /** Denominator qualifying conditions */
  public denominatorQualifyingDetails: [] = [];

  /** Denominator restrictions */
  public denominatorRestrictionsArr: [] = [];

  /** Computed properties for TypeOfRule field - calculated once instead of on every change detection */
  public showTypeOfRuleField: boolean = false;
  public typeOfRuleLabel: string = '';
  public typeOfRuleValue: string = '--';

  constructor(public modalRef: BsModalRef, private dashboardServiceApi: DashboardServiceAPI) {}

  ngOnInit() {
    this.dashboardServiceApi.getIndicatorGraph(this.oid, 'body', true).subscribe((res) => {
      this.indicatorDetails = res;
      this.indicatorQualifyingDetails = this.indicatorDetails?.QualifyingConditions ?? [];
      this.IndicatorRestrictionsArr = this.indicatorDetails?.IndicatorRestrictions ?? [];

      // Calculate TypeOfRule field values once
      this.setMainIndicatorTypeOfRuleFields();

      // If Rule Type is Rate, fetch numerator and denominator details
      if (this.isRateIndicator()) {
        this.loadNumeratorDenominatorDetails();
      }
    });
  }

  /**
   * Calculate TypeOfRule field values for any indicator details object
   * Returns object with show flag, label, and value
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private calculateTypeOfRuleFields(details: any): { show: boolean; label: string; value: string } {
    if (!details?.TypeOfRule) {
      return { show: false, label: '', value: '--' };
    }

    const typeOfRule = details.TypeOfRule.toLowerCase();

    // Determine if field should be shown (hide for Rate and ManualIndicator)
    const show = typeOfRule !== 'rate' && typeOfRule !== 'manualindicator';

    // Calculate label (show "Days" for DaysAtRisk, otherwise show TypeOfRule)
    const label = typeOfRule === 'daysatrisk' ? 'Days' : details.TypeOfRule;

    // Calculate value based on type
    let value: string;
    switch (typeOfRule) {
      case 'daysatrisk':
        value = String(details?.DaysAtRiskVariable?.Name || '--');
        break;
      case 'sum':
        value = String(details?.SumVariable?.Name || '--');
        break;
      default:
        // count, manualindicator, rate, and others use TargetTable
        value = String(details?.TargetTable?.Name || '--');
        break;
    }

    return { show, label, value };
  }

  /** Set main indicator TypeOfRule properties */
  private setMainIndicatorTypeOfRuleFields(): void {
    const result = this.calculateTypeOfRuleFields(this.indicatorDetails);
    this.showTypeOfRuleField = result.show;
    this.typeOfRuleLabel = result.label;
    this.typeOfRuleValue = result.value;
  }

  /** Check if indicator is Rate type */
  public isRateIndicator(): boolean {
    return this.indicatorDetails?.TypeOfRule?.toLowerCase() === 'rate';
  }

  /** Load numerator and denominator details for Rate indicators */
  private loadNumeratorDenominatorDetails(): void {
    // Load numerator details
    const numeratorOID = this.indicatorDetails?.Numerator?.OID;
    if (numeratorOID) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this.dashboardServiceApi.getIndicatorGraph(numeratorOID, 'body', true).subscribe((res: any) => {
        this.numeratorDetails = res;
        this.numeratorQualifyingDetails = res?.QualifyingConditions ?? [];
        this.numeratorRestrictionsArr = res?.IndicatorRestrictions ?? [];
      });
    }

    // Load denominator details
    const denominatorOID = this.indicatorDetails?.Denominator?.OID;
    if (denominatorOID) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      this.dashboardServiceApi.getIndicatorGraph(denominatorOID, 'body', true).subscribe((res: any) => {
        this.denominatorDetails = res;
        this.denominatorQualifyingDetails = res?.QualifyingConditions ?? [];
        this.denominatorRestrictionsArr = res?.IndicatorRestrictions ?? [];
      });
    }
  }

  /** Handle tab selection event from sympl-tabs */
  public selectedTabWithInfo(event: { detail?: { key?: string }; key?: string }): void {
    const tabKey = event?.detail?.key || event?.key;
    if (tabKey === 'numerator' || tabKey === 'denominator') {
      this.activeRateTab = tabKey;
    }
  }

  /** Get tab data dynamically based on tab key parameter */
  public getRateTabData(tabKey: string): RateTabData {
    const isNumerator = tabKey === 'numerator';
    const details = isNumerator ? this.numeratorDetails : this.denominatorDetails;
    const sourceData = isNumerator ? this.indicatorDetails?.Numerator : this.indicatorDetails?.Denominator;
    const typeOfRuleFields = this.calculateTypeOfRuleFields(details);

    return {
      title: details?.IndicatorIdentifier || '--',
      code: sourceData?.Code || '--',
      ruleType: details?.TypeOfRule || '--',
      description: sourceData?.Name || '--',
      referenceDate: details?.ReferenceDateVar?.Name || '--',
      provider: details?.ReferenceProviderVar?.Name || '--',
      crosstab: details?.CrosstabulateVariable?.Name || '--',
      Active: details?.Active || '--',
      showTypeOfRuleField: typeOfRuleFields.show,
      typeOfRuleLabel: typeOfRuleFields.label,
      typeOfRuleValue: typeOfRuleFields.value,
      restrictions: isNumerator ? this.numeratorRestrictionsArr : this.denominatorRestrictionsArr,
      qualifyingDetails: isNumerator ? this.numeratorQualifyingDetails : this.denominatorQualifyingDetails,
    };
  }

  ngOnDestroy(): void {
    this.close();
  }

  /** close modal */
  public close(): void {
    this.modalRef.hide();
  }
}
