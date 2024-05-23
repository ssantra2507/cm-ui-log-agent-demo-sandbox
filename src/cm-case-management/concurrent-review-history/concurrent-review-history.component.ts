import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA, Output, EventEmitter } from '@angular/core';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { CoreService } from 'src/cm-services/public-api';
import { ActivatedRoute, Router } from '@angular/router';
import { MidasFunctions } from 'projects/cm-midas-api';

export interface ISymplListOption {
  key: number;
  text: string;
  secondaryText: string;
  icon: string;
}

@Component({
  selector: 'cm-app-concurrent-review-history',
  standalone: true,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './concurrent-review-history.component.html',
  styleUrl: './concurrent-review-history.component.scss',
})
export class ConcurrentReviewHistoryComponent implements OnInit {
  reviews = [];
  listReviews = [];
  selectedFilterReview;
  functionCode;
  encounterOID;
  pateintOID;
  @Output() getEpisode = new EventEmitter<String>();
  disableStatus:boolean = false;
  constructor(
    private coreService: CoreService,
    private route: ActivatedRoute,
    private authservice: AuthenticationService,
    private router: Router
  ) {}

  ngOnInit() {
    this.functionCode = this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions;
    this.encounterOID = +this.route?.snapshot?.paramMap?.get('EncounterOID');
    this.pateintOID = +this.route?.snapshot?.paramMap?.get('PatientOID');
    this.coreService
      .getEpisodes(this.functionCode, +this.encounterOID, +this.pateintOID, this.authservice.getUser()?.OID, 0, null)
      .subscribe((data) => {
        if (data?.Episodes) {
          for (const form of data?.Episodes || []) {
            this.reviews = [
              ...this.reviews,
              {
                date: form?.Fields[0],
                time: form?.Fields[1],
                reviewBy: form?.Fields[3],
                status: form?.Fields[4],
                OID: form.OID,
              },
            ];
            this.listReviews = this.getReviews(this.reviews);
          }
        } else {
          this.disableStatus=true;
          this.listReviews = [
            {
              key: 1,
              text: 'There are no other concurrent reviews for this encounter',
            },
          ];
        }
      });
  }

  protected filterReview(status: string) {
    this.selectedFilterReview = status;
    const newReviews = this.reviews?.filter((element) => {
      return element?.status === status;
    });
    this.disableStatus = newReviews?.length === 0 ? true : false;
    this.listReviews = this.disableStatus === true || newReviews?.length === 0  ?  this.listReviews = [
      {
        key: 1,
        text: 'There are no other concurrent reviews for this encounter',
      },
    ] : this.getReviews(newReviews);
  }

  getReviews(reviews) {
    return reviews?.map((element) => {
      return {
        key: element?.OID,
        text: element?.date +  ' ' + '|' + ' ' + element?.time,
        secondaryText: element?.reviewBy,
        icon:
          element?.status === 'PND'
            ? 'si-timer-reset'
            : element?.status === 'CMP'
            ? 'si-check-circle'
            : 'si-party-popper',
      };
    }) as ISymplListOption[];
  }

  /**Load particular review on click of any list in review dropdown */
  protected loadReview(event) {
    /**selected review list details */
    const selectedReviewDropdown = this.listReviews?.find((f) => {
      return f?.key === event?.detail;
    });
    this.getEpisode?.emit(selectedReviewDropdown);
  }
}
