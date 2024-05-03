import { Component, OnInit, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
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
  styleUrl: './concurrent-review-history.component.scss',
})
export class ConcurrentReviewHistoryComponent implements OnInit {
  public isIOSDevice = isIOSDevice;
  reviews = [];
  listReviews = [];
  showEpisodes: boolean = false;
  newReview = false;
  pendingReview = false;
  completedReview = false;
  constructor(
    private coreService: CoreService,
    private route: ActivatedRoute,
    private authservice: AuthenticationService
  ) {}

  ngOnInit() {
    this.coreService
      .getEpisodes(
        this.route?.snapshot?.paramMap?.get('FunctionCode') as MidasFunctions,
        +this.route?.snapshot?.paramMap?.get('EncounterOID'),
        +this.route?.snapshot?.paramMap?.get('PatientOID'),
        this.authservice.getUser()?.OID,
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
              key: 1,
              text: 'There are no other concurrent reviews for this encounter',
            },
          ];
        }
      });
  }

  protected filterReview(status: string) {
    this.newReview = false;
    this.completedReview = false;
    this.pendingReview = false;

    status === 'new'
      ? (this.newReview = true)
      : status === 'completed'
      ? (this.completedReview = true)
      : (this.pendingReview = true);

    const newReviews =
      status === 'new'
        ? this.reviews.filter((element) => {
            return element.status === ' ';
          })
        : status === 'completed'
        ? this.reviews.filter((element) => {
            return element.status === 'CMP';
          })
        : this.reviews.filter((element) => {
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
