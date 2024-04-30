import {
  Component,
  OnInit,
  CUSTOM_ELEMENTS_SCHEMA,
} from '@angular/core';
import { AuthenticationService } from 'src/cm-services/public-api';
import { CommonModule } from '@angular/common';
import { isIOSDevice } from 'src/cm-core/classes/utilities';
import { CoreService } from 'src/cm-services/public-api';
import { ActivatedRoute, Router } from '@angular/router';
import { MidasFunctions } from 'projects/cm-midas-api';

@Component({
  selector: 'cm-app-concurrent-review-history',
  standalone: true,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './concurrent-review-history.component.html',
  styleUrl: './concurrent-review-history.component.scss'
})
export class ConcurrentReviewHistoryComponent implements OnInit {
  public isIOSDevice = isIOSDevice;
  reviews = [];
  filterReviews = [];
  listReviews = [];
  showEpisodes: boolean = false;
  newReview=false;
  pendingReview=false;
  completedReview=false;
  constructor(
    private coreService: CoreService,
    private route: ActivatedRoute,
    private authservice: AuthenticationService
  ) {}

  ngOnInit() {
    const UserOID = this.authservice.getUser().OID;
    this.coreService
      .getEpisodes(
        this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions,
        +this.route?.snapshot?.paramMap?.get('EncounterOID'),
        +this.route?.snapshot?.paramMap?.get('PatientOID'),
        UserOID,
        0,
        null
      )
      .subscribe((data) => {
        if (data?.Episodes) {
          for (const form of data?.Episodes) {
            const fields = form['Fields'];
            this.reviews = [
              ...this.reviews,
              { date: fields[0], time: fields[1], reviewBy: fields[3], status: fields[4] },
            ];
            this.filterReviews = this.reviews;
            this.listReviews = this.reviews.map((element, index) => {
              return {
                key: index,
                text: element.date + '|' + ' ' + element.time,
                secondaryText: element.reviewBy,
                icon:
                  element.status === 'PND'
                    ? 'si-timer-reset'
                    : element.status === 'CMP'
                    ? 'si-check-circle'
                    : 'si-party-popper',
              };
            });
          }
        } else {
          this.listReviews = [
            {
              key:1,
              text: 'No Review  History  Found',
            },
          ];
        }
      });
  }

  filterNewReview() {
    this.newReview=true;
    this.completedReview=false;
    this.pendingReview=false;
    const newReviews = this.filterReviews.filter((element) => {
      return element.status === ' ';
    });
    this.listReviews = newReviews.map((element, index) => {
      return {
        key: index,
        text: element.date + '|' + ' ' + element.time,
        secondaryText: element.reviewBy,
        icon:
          element.status === 'PND'
            ? 'si-timer-reset'
            : element.status === 'CMP'
            ? 'si-check-circle'
            : 'si-party-popper',
      };
    });
  }

  filterCompletedReview() {
    this.completedReview=true;
    this.pendingReview=false;
    this.newReview=false;
    const newReviews = this.filterReviews.filter((element) => {
      return element.status === 'CMP';
    });
    this.listReviews = newReviews.map((element, index) => {
      return {
        key: index,
        text: element.date + '|' + ' ' + element.time,
        secondaryText: element.reviewBy,
        icon:
          element.status === 'PND'
            ? 'si-timer-reset'
            : element.status === 'CMP'
            ? 'si-check-circle'
            : 'si-party-popper',
      };
    });
  }

  filterPendingReview() {
    this.pendingReview=true;
    this.completedReview=false;
    this.newReview=false;
    const newReviews = this.filterReviews.filter((element) => {
      return element.status === 'PND';
    });
    this.listReviews = newReviews.map((element, index) => {
      return {
        key: index,
        text: element.date + '|' + ' ' + element.time,
        secondaryText: element.reviewBy,
        icon:
          element.status === 'PND'
            ? 'si-timer-reset'
            : element.status === 'CMP'
            ? 'si-check-circle'
            : 'si-party-popper',
      };
    });
  }
}
