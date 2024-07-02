import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Navigation } from 'src/cm-core/classes/navigation';
import { CoreService as ApiCoreService, MidasFunctions } from 'projects/cm-midas-api';
import { LockingService, OpenitemsService, EncounterService, AuthenticationService } from 'src/cm-services/public-api';
import { ToastrService } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';

@Injectable({
  providedIn: 'root',
})
export class NavigatePillsService {
  public fromNewReview = false;
  public concurrentReviewEpisodeOID = null as number;
  constructor(
    private apiCoreService: ApiCoreService,
    private router: Router,
    private openItemsService: OpenitemsService,
    private toastr: ToastrService,
    private modalService: BsModalService,
    private lockingService: LockingService,
    private encounterService: EncounterService,
    private authService: AuthenticationService
  ) {}

  public openReviewInNewPill(functionCode: MidasFunctions, patientOID, encounterOID, episodeOID, theData, messageRef) {
    if (!this.fromNewReview) {
      let pillkey = functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;

      const isSameEpisode = this.openItemsService.getItemByProp('componentKey', pillkey)?.route;

      if (isSameEpisode) {
        this.router.navigate([isSameEpisode]);
      } else {
        let openPill = this.openItemsService.isSameEncounter(functionCode, patientOID, encounterOID)?.route;
        if (openPill) {
          this.fromNewReview = true;
          this.router.navigate([openPill]);
        } else {
          this.apiCoreService.unlockFunction({ LockID: theData.LockID }).subscribe(() => {
            const nv = new Navigation(
              this.toastr,
              this.router,
              this.authService,
              this.modalService,
              this.openItemsService,
              this.lockingService,
              this.encounterService
            );
            nv.navigate(functionCode, patientOID, encounterOID, episodeOID, '', messageRef);
          });
        }
      }
    }
  }

  public openReviewInNewPillWithOutUnlock(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef) {
    if (!this.fromNewReview) {
      let pillkey = functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;

      const isSameEpisode = this.openItemsService.getItemByProp('componentKey', pillkey)?.route;

      if (isSameEpisode) {
        this.router.navigate([isSameEpisode]);
      } else {
        let openPill = this.openItemsService.isSameEncounter(functionCode, patientOID, encounterOID)?.route;
        if (openPill) {
          this.fromNewReview = true;
          this.router.navigate([openPill]);
        } else {
          const nv = new Navigation(
            this.toastr,
            this.router,
            this.authService,
            this.modalService,
            this.openItemsService,
            this.lockingService,
            this.encounterService
          );
          nv.navigate(functionCode, patientOID, encounterOID, episodeOID, '', messageRef);
        }
      }
    }
  }
}
