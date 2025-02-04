import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { NavigatePillsService } from 'src/cm-services/app/navigate-pills.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';

@Component({
  selector: 'cm-app-list-dropdown',
  standalone: true,
  imports: [CommonModule],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  templateUrl: './list-dropdown.component.html',
  styleUrl: './list-dropdown.component.scss',
})
export class ListDropdownComponent implements OnInit {
  episodeOID: number;
  @Input() listReviews: [];
  @Input() theData;
  @Input() theForm;
  @Input() isDirty: boolean = false;
  @Input() formIdentifier;
  @Input() messageRef;

  @Output() selectedEpisode = new EventEmitter<routeAction>();

  constructor(
    private navigationPillsService: NavigatePillsService,
    private route: ActivatedRoute,
    private openItemsService: OpenitemsService,
    private router: Router,
    private spinner: NgxSpinnerService
  ) {}

  ngOnInit(): void {}

  /**Load particular review on click of any list in review dropdown */
  protected loadReview(event) {
    /**selected review list details */
    const selectedReviewDropdown = this.listReviews?.find((f: reviewList) => {
      return f?.key === event?.detail;
    });

    this.checkForRoute(selectedReviewDropdown);
  }

  public checkForRoute(epID) {
    // check if user is navigating to same episodeID frm review history dropdown which is already open, if yes, then do not load the page otherwise load the page
    if (epID.key !== this.formIdentifier.episodeOID) {
      this.navigationPillsService.reviewHistoryEpisodeOID = epID.key;
      const epid = +this.route?.snapshot?.paramMap?.get('EpisodeOID');

      //if the form is dirty then we need to show the warning message popup
      if ((this.theForm?.dirty || this.isDirty) && this.formIdentifier.episodeOID !== 0) {
        this.selectedEpisode.emit({
          action: 'Close',
          currentEpisodeOID: this.formIdentifier.episodeOID,
          selectedEpisodeOID: Number(epID.key),
        });
      } else {
        this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

        //after navigating from review history dropdown, check if isinquiry mode is true, then show read only popup or else navigate to general tab
        if (epid === 0) {
          this.navigationPillsService.openReviewInNewPill(
            this.formIdentifier.functionCode,
            this.formIdentifier.patientOID,
            this.formIdentifier.encounterOID,
            this.navigationPillsService.reviewHistoryEpisodeOID,
            this.theData,
            this.messageRef,
            false
          );
          this.spinner.hide();
        } else {
          let pillkey =
            this.formIdentifier.functionCode +
            '|' +
            this.formIdentifier.patientOID +
            '|' +
            this.formIdentifier.encounterOID +
            '|' +
            this.navigationPillsService.reviewHistoryEpisodeOID;

          const isSameEpisode = this.openItemsService.getItemByProp('componentKey', pillkey)?.route;

          if (isSameEpisode) {
            this.router.navigate([isSameEpisode]);
            this.spinner.hide();
          } else {
            let openPill = this.openItemsService.isSameEncounter(
              this.formIdentifier.functionCode,
              this.formIdentifier.patientOID,
              this.formIdentifier.encounterOID
            )?.route;
            if (openPill && epid === 0) {
              /** Redirect to the already opened pill  */
              this.selectedEpisode.emit({
                action: 'EpisodeExist',
                currentEpisodeOID: this.formIdentifier.episodeOID,
                selectedEpisodeOID: Number(epID.key),
                pill: openPill,
              });
            } else {
              this.selectedEpisode.emit({
                action: 'EpisodeChanged',
                currentEpisodeOID: this.formIdentifier.episodeOID,
                selectedEpisodeOID: Number(epID.key),
              });
            }
          }
        }
      }
    } else {
      this.spinner.hide();
    }
  }
}

interface reviewList {
  key: number;
  secondaryText: string;
  text: string;
}

export interface routeAction {
  action: string;
  currentEpisodeOID: number;
  selectedEpisodeOID: number;
  pill?: string;
}
