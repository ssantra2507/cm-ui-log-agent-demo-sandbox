import { Component, OnDestroy, OnInit } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { DashboardService as DashboardServiceAPI } from 'projects/cm-midas-api';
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

  constructor(public modalRef: BsModalRef, private dashboardServiceApi: DashboardServiceAPI) {}

  ngOnInit() {
    this.dashboardServiceApi.getIndicatorGraph(this.oid, 'body', true).subscribe((res) => {
      this.indicatorDetails = res;
      this.indicatorQualifyingDetails = this.indicatorDetails?.QualifyingConditions ?? [];
      this.IndicatorRestrictionsArr = this.indicatorDetails?.IndicatorRestrictions ?? [];
    });
  }

  ngOnDestroy(): void {
    this.close();
  }

  /** close modal */
  public close(): void {
    this.modalRef.hide();
  }

  /** Get dynamic value based on TypeOfRule */
  public getTypeOfRuleValue(): string {
    if (!this.indicatorDetails) {
      return '--';
    }

    const typeOfRule = this.indicatorDetails.TypeOfRule?.toLowerCase();

    switch (typeOfRule) {
      case 'count':
        return String(this.indicatorDetails?.TargetTable?.Name || '--');
      case 'manualindicator':
        return String(this.indicatorDetails?.TargetTable?.Name || '--');
      case 'daysatrisk':
        return String(this.indicatorDetails?.DaysAtRiskVariable?.Name || '--');
      case 'sum':
        return String(this.indicatorDetails?.SumVariable?.Name || '--');
      case 'rate':
        return String(this.indicatorDetails?.TargetTable?.Name || '--');
      default:
        return String(this.indicatorDetails?.TargetTable?.Name || '--');
    }
  }

  /** Get dynamic label based on TypeOfRule */
  public getTypeOfRuleLabel(): string {
    if (!this.indicatorDetails?.TypeOfRule) {
      return '';
    }

    const typeOfRule = this.indicatorDetails.TypeOfRule?.toLowerCase();

    // Show "Days" for DaysAtRisk
    if (typeOfRule === 'daysatrisk') {
      return 'Days';
    }

    return String(this.indicatorDetails.TypeOfRule);
  }

  /** Check if TypeOfRule field should be visible */
  public shouldShowTypeOfRuleField(): boolean {
    if (!this.indicatorDetails?.TypeOfRule) {
      return false;
    }

    const typeOfRule = this.indicatorDetails.TypeOfRule?.toLowerCase();

    // Hide for Rate and ManualIndicator
    if (typeOfRule === 'rate' || typeOfRule === 'manualindicator') {
      return false;
    }

    return true;
  }
}
