import { Component, Input, OnInit } from '@angular/core';
import { FormArray } from '@angular/forms';
import { BsModalService } from 'ngx-bootstrap/modal';
import { MidasTabComponent } from 'src/cm-core/classes/tab-component';
import { QREvent } from 'src/cm-model/public-api';

@Component({
  selector: 'cm-quality-review-summary-actions',
  templateUrl: './summary-actions.component.html',
  styleUrls: ['./summary-actions.component.scss'],
})
export class SummaryActionsComponent extends MidasTabComponent<QREvent> implements OnInit {
  /** Dictionary Enum for peer reviewer */
  @Input() peerReviewer;
  /** qmDisposition data object to be used in the dictionary controls */
  @Input() qmDisposition;
  /** qmStdOfCare data object to be used in the dictionary controls */
  @Input() qmStdOfCare;
  /** qmMajorIssue data object to be used in the dictionary controls */
  @Input() qmMajorIssue;

  /** Checking Invalid date error message */
  public errorMessage: string;

  constructor(protected modalService: BsModalService) {
    super(modalService);
  }

  /** Intialization of component */
  ngOnInit(): void {
    this.setCurrentRow(0);
  }
  /** sets the current row for the Events grid */
  public setCurrentRow(eventIndex: number): void {
    this.currentRow = eventIndex;
  }
  /** Date validation for Action Date */
  public dateValidation(): void {
    const events: FormArray = this.theForm.get('Events') as FormArray;
    const actions: FormArray = events?.controls[this.currentRow]?.get('Actions') as FormArray;
    let refmsg = '';
    if (actions?.controls) {
      for (let control of actions.controls) {
        if (this.hasError(control.get('ActionDate'))) {
          refmsg = this.validationError(control.get('ActionDate')) as string;
          break;
        }
      }
    }

    this.errorMessage = refmsg;
  }
}
