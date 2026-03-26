import { Component, OnDestroy, OnInit } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DashboardService as DashboardServiceAPI } from 'projects/cm-midas-api';
import { RateTabData, RateTab } from 'src/cm-model/indicator';

@Component({
  standalone: false,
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

  /** Available numerator options from NumeratorOtherVars */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public numeratorOptions: any[] = [];

  /** Selected numerator OID */
  public selectedNumeratorOID: number | null = null;

  /** Available denominator options from DenominatorOtherVars */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public denominatorOptions: any[] = [];

  /** Selected denominator OID */
  public selectedDenominatorOID: number | null = null;

  /** Selected numerator option for p-table binding */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public selectedNumeratorOption: any = null;

  /** Selected denominator option for p-table binding */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public selectedDenominatorOption: any = null;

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
    // Build numerator options
    this.numeratorOptions = [];
    const addedNumeratorOIDs = new Set<number>();

    const defaultNumerator = this.indicatorDetails?.Numerator;
    if (defaultNumerator?.OID) {
      this.numeratorOptions.push({
        key: String(defaultNumerator.OID),
        name: defaultNumerator?.Name || `Numerator ${defaultNumerator.OID}`,
      });
      addedNumeratorOIDs.add(defaultNumerator.OID);
      this.selectedNumeratorOID = defaultNumerator.OID;
    }

    // Add additional numerators from NumeratorOtherVars
    const numeratorOtherVars = this.indicatorDetails?.NumeratorOtherVars || [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    numeratorOtherVars.forEach((item: any) => {
      const oid = item?.NumeratorOtherVars?.OID || item?.OID;
      const name = item?.NumeratorOtherVars?.Name || item?.Name;
      if (oid && !addedNumeratorOIDs.has(oid)) {
        this.numeratorOptions.push({
          key: String(oid),
          name: name || `Numerator ${oid}`,
        });
        addedNumeratorOIDs.add(oid);
      }
    });

    // Build denominator options
    this.denominatorOptions = [];
    const addedDenominatorOIDs = new Set<number>();

    const defaultDenominator = this.indicatorDetails?.Denominator;
    if (defaultDenominator?.OID) {
      this.denominatorOptions.push({
        key: String(defaultDenominator.OID),
        name: defaultDenominator?.Name || `Denominator ${defaultDenominator.OID}`,
      });
      addedDenominatorOIDs.add(defaultDenominator.OID);
      this.selectedDenominatorOID = defaultDenominator.OID;
    }

    // Add additional denominators from DenominatorOtherVars
    const denominatorOtherVars = this.indicatorDetails?.DenominatorOtherVars || [];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    denominatorOtherVars.forEach((item: any) => {
      const oid = item?.DenominatorOtherVars?.OID || item?.OID;
      const name = item?.DenominatorOtherVars?.Name || item?.Name;
      if (oid && !addedDenominatorOIDs.has(oid)) {
        this.denominatorOptions.push({
          key: String(oid),
          name: name || `Denominator ${oid}`,
        });
        addedDenominatorOIDs.add(oid);
      }
    });

    // Set selected options for table binding
    this.selectedNumeratorOption = this.numeratorOptions.find((opt) => opt.key === String(this.selectedNumeratorOID));
    this.selectedDenominatorOption = this.denominatorOptions.find(
      (opt) => opt.key === String(this.selectedDenominatorOID)
    );

    // Load initial numerator details
    if (this.selectedNumeratorOID) {
      this.loadNumeratorDetails(this.selectedNumeratorOID);
    }

    // Load initial denominator details
    if (this.selectedDenominatorOID) {
      this.loadDenominatorDetails(this.selectedDenominatorOID);
    }
  }

  /** Load numerator details by OID */
  private loadNumeratorDetails(oid: number): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.dashboardServiceApi.getIndicatorGraph(oid, 'body', true).subscribe((res: any) => {
      this.numeratorDetails = res;
      this.numeratorQualifyingDetails = res?.QualifyingConditions ?? [];
      this.numeratorRestrictionsArr = res?.IndicatorRestrictions ?? [];
    });
  }

  /** Load denominator details by OID */
  private loadDenominatorDetails(oid: number): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    this.dashboardServiceApi.getIndicatorGraph(oid, 'body', true).subscribe((res: any) => {
      this.denominatorDetails = res;
      this.denominatorQualifyingDetails = res?.QualifyingConditions ?? [];
      this.denominatorRestrictionsArr = res?.IndicatorRestrictions ?? [];
    });
  }

  /** Handle numerator table row selection */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public onNumeratorRowSelect(event: any): void {
    const option = event.data;
    const oid = parseInt(option.key, 10);
    if (!isNaN(oid) && oid !== this.selectedNumeratorOID) {
      this.selectedNumeratorOID = oid;
      this.loadNumeratorDetails(oid);
    }
  }

  /** Handle denominator table row selection */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public onDenominatorRowSelect(event: any): void {
    const option = event.data;
    const oid = parseInt(option.key, 10);
    if (!isNaN(oid) && oid !== this.selectedDenominatorOID) {
      this.selectedDenominatorOID = oid;
      this.loadDenominatorDetails(oid);
    }
  }

  /** Calculate scroll height for table - max 2 rows visible */
  public getTableScrollHeight(optionsLength: number): string {
    const rowHeight = 48; // Height of each row in pixels
    const maxRows = 2;
    const visibleRows = Math.min(optionsLength, maxRows);
    return `${visibleRows * rowHeight}px`;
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
    const typeOfRuleFields = this.calculateTypeOfRuleFields(details);

    return {
      title: details?.IndicatorIdentifier || '--',
      code: details?.Code || '--',
      ruleType: details?.TypeOfRule || '--',
      description: details?.Name || '--',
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
