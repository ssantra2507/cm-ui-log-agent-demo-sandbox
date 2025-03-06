import { CommonModule } from '@angular/common';
import { CUSTOM_ELEMENTS_SCHEMA, Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { HCMService, HCMSupportHCMExtendedScreen } from 'projects/cm-midas-api';
import { NavigatePillsService } from 'src/cm-services/app/navigate-pills.service';
import { OpenitemsService } from 'src/cm-services/app/openitems.service';
import { LockingService } from 'src/cm-services/core/locking.service';
import { SubSink } from 'subsink';
export interface ISymplListOption {
  key: number;
  text: string;
  secondaryText: string;
  icon: string;
}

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
 listReviews=[];
  @Input() theData;
  @Input() theForm;
  @Input() isDirty: boolean = false;
  @Input() formIdentifier;
  @Input() messageRef;
  @Input() manualUnlock: boolean = false;
  @Input() disabled: boolean;
  @Input() dropdownHeader: string = '';
  @Output() selectedEpisode = new EventEmitter<routeAction>();
  private subSink = new SubSink();
  disableStatus: boolean;


  constructor(
    private navigationPillsService: NavigatePillsService,
    private route: ActivatedRoute,
    private openItemsService: OpenitemsService,
    private router: Router,
    private spinner: NgxSpinnerService,
    private hcmApiService: HCMService,
    private lockingService: LockingService,
  ) {}

  ngOnInit(): void {
    this.getEpisodeList();
  }

  /**Load particular review on click of any list in review dropdown */
  protected loadReview(event) {
    this.checkForRoute(event?.detail);
  }

  public checkForRoute(epID: number): void {
    if (epID === this.formIdentifier.episodeOID) {
      this.spinner.hide();
      return;
    }

    this.navigationPillsService.reviewHistoryEpisodeOID = epID;
    const epid = Number(this.route?.snapshot?.paramMap?.get('EpisodeOID'));
    const isFormDirty = this.theForm?.dirty || this.isDirty;
    const hasValidEpisode = this.formIdentifier.episodeOID !== 0;

    if (isFormDirty && hasValidEpisode) {
      this.selectedEpisode.emit({
        action: 'Close',
        currentEpisodeOID: this.formIdentifier.episodeOID,
        selectedEpisodeOID: epID,
      });
      return;
    }

    this.spinner.show(undefined, { color: 'var(--alloy-alias-color-graphic-brand)' });

    if (epid === 0) {
      this.navigationPillsService.openReviewInNewPill(
        this.formIdentifier.functionCode,
        this.formIdentifier.patientOID,
        this.formIdentifier.encounterOID,
        epID,
        this.theData,
        this.messageRef,
        this.manualUnlock
      );
      this.spinner.hide();
      return;
    }

    const pillKey = `${this.formIdentifier.functionCode}|${this.formIdentifier.patientOID}|${this.formIdentifier.encounterOID}|${epID}`;
    const isSameEpisode = this.openItemsService.getItemByProp('componentKey', pillKey)?.route;

    if (isSameEpisode) {
      this.router.navigate([isSameEpisode]);
      this.spinner.hide();
      return;
    }

    const openPill = this.openItemsService.isSameEncounter(
      this.formIdentifier.functionCode,
      this.formIdentifier.patientOID,
      this.formIdentifier.encounterOID
    )?.route;

    if (openPill && epid === 0) {
      this.selectedEpisode.emit({
        action: 'EpisodeExist',
        currentEpisodeOID: this.formIdentifier.episodeOID,
        selectedEpisodeOID: epID,
        pill: openPill,
      });
    } else {
      this.selectedEpisode.emit({
        action: 'EpisodeChanged',
        currentEpisodeOID: this.formIdentifier.episodeOID,
        selectedEpisodeOID: epID,
      });
    }
  } 
  
  protected getEpisodeList() {
    this.subSink.sink = this.hcmApiService
      ?.getHCMSupport(this.formIdentifier.encounterOID, 0, false)
      .subscribe((response: HCMSupportHCMExtendedScreen) => {
        // this.encounterLockID = response.Data.LockID;
        if (response.Data.PatientSupportServices) {
          this.listReviews = this.getReviews(response.Data.PatientSupportServices);
          this.lockingService.removeLock(response.Data.LockID);
        } else {
          this.disableStatus = true;
          this.listReviews = [
            {
              key: 1,
              text: 'There are no support service reviews for this encounter',
              secondaryText: '', // Provide a default empty string
              icon: '', // Provide a default empty string
            },
          ];
        }
      });
  }
  

  getReviews(reviews) {
    return reviews?.map((element) => {
      return {
        key: element?.OID,
        text: element?.ServiceType?.Name,
        secondaryText: element?.DateEntered,
        icon: element?.Completed === false ? 'si-circle-dashed' : 'si-check-circle',
      };
    }) as ISymplListOption[];
  }

}

export interface routeAction {
  action: string;
  currentEpisodeOID: number;
  selectedEpisodeOID: number;
  pill?: string;
}
