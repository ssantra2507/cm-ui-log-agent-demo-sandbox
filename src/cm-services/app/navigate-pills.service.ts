import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Navigation } from 'src/cm-core/classes/navigation';
import { CoreService as ApiCoreService } from 'projects/cm-midas-api';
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

  public openReviewInNewPill(functionCode, patientOID, encounterOID, episodeOID, theData, messageRef) {
    if (!this.fromNewReview) {
      let openPill = this.openItemsService.isSameEncounter(functionCode, patientOID, encounterOID)?.route;
      console.log('open pill', openPill);
      if (openPill) {
        this.fromNewReview = true;
        // openPill = openPill.substring(0, openPill.length - 1) + this.episodeOID;
        this.router.navigate([openPill]);
      } else {
        console.log('the data', theData);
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
