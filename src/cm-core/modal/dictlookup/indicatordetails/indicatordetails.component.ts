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
}
