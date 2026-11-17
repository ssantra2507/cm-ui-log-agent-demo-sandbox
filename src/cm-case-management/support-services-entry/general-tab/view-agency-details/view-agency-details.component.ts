import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
@Component({
  selector: 'cm-app-view-agency-details',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [],
  templateUrl: './view-agency-details.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './view-agency-details.component.scss',
})
export class ViewAgencyDetailsComponent {
  /** Name */
  @Input() Name: string;
  /** Phone */
  @Input() Phone: string;
  /** Fax */
  @Input() Fax: string;
  /** Field Label text of the dictionary */
  @Input() Addr1: string;
  @Input() Addr2: string;
  @Input() Addr3: string;
  @Input() TotalBeds: string;
  @Input() IndigentBeds: string;
  @Input() LastVisitBy: string;
  @Input() MedicareBeds: string;
  @Input() PrivateBeds: string;
  @Input() Code: string;
  @Input() DateLastVisit: string;
  @Input() ExternalCode: string;
  @Input() Contacts = [{}];
  @Input() Contracts = [{}];
  @Input() ServiceRegions = [{}];
  @Input() SupportServices = [{}];
  @Input() ServiceTypes = [{}];
  @Input() OtherName = [{}];
  @Input() Accreditation = [{}];

  /** Constructor for current instance
   * @param viewAgencyRef //is the modal panel for the settings*/

  public symplrAccordionState: number | number[];

  constructor(public viewAgencyRef: BsModalRef) {}
  // Method to handle alloy accordion expansion
  public expandAccordion(event: CustomEvent): void {
    if (Array.isArray(this.symplrAccordionState)) {
      if (!this.symplrAccordionState.includes(event?.detail)) {
        this.symplrAccordionState.push(event?.detail);
      }
    } else {
      this.symplrAccordionState = event?.detail;
    }
  }

  // Method to handle accordion collapse
  public collapseAccordion(event: CustomEvent): void {
    this.symplrAccordionState = Array.isArray(this.symplrAccordionState)
      ? this.symplrAccordionState.filter((num) => num !== event?.detail)
      : null;
  }

  close() {
    this.viewAgencyRef.hide();
  }
}
