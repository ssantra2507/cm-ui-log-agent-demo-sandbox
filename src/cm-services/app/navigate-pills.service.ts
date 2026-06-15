/* eslint-disable @typescript-eslint/no-explicit-any */
import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { Navigation } from 'src/cm-core/classes/navigation';
import { CoreService as ApiCoreService, MidasFunctions } from 'projects/cm-midas-api';
import { LockingService, OpenitemsService, EncounterService, AuthenticationService } from 'src/cm-services/public-api';
import { ToastrService } from 'ngx-toastr';
import { BsModalService } from 'ngx-bootstrap/modal';
import { SessionStorageService } from '../core/session-storage.service';
import { ToastNotificationService } from '../core/toast-notification.service';

@Injectable({
  providedIn: 'root',
})
export class NavigatePillsService {
  public fromNewReview = false;
  public concurrentReviewEpisodeOID = null as number;
  public reviewHistoryEpisodeOID = null as number;
  public supportReviewEpisodeOID = null as number;
  constructor(
    private apiCoreService: ApiCoreService,
    private router: Router,
    private openItemsService: OpenitemsService,
    private toastr: ToastrService,
    private modalService: BsModalService,
    private lockingService: LockingService,
    private encounterService: EncounterService,
    private authService: AuthenticationService,
    private storageService: SessionStorageService,
    private toastService: ToastNotificationService
  ) {}

  public openReviewInNewPill(
    functionCode: MidasFunctions,
    patientOID: number,
    encounterOID: number,
    episodeOID: number,
    theData: any,
    messageRef: any,
    lockCheck: boolean,
    fromMegaMenu?: boolean,
    modalRef?: any
  ): void {
    if (this.fromNewReview) return;

    const pillKey = `${functionCode}|${patientOID}|${encounterOID}|${episodeOID}`;
    const existingItem = this.openItemsService.getItemByProp('componentKey', pillKey)?.route;

    if (existingItem) {
      this.router.navigate([existingItem]);
      if (modalRef) {
        modalRef.hide();
      }
      return;
    }

    const openPillResult = this.openItemsService.isSameEncounter(functionCode, patientOID, encounterOID);
    if (openPillResult?.route) {
      if (fromMegaMenu) {
        this.apiCoreService.unlockFunction({ LockID: openPillResult.lockID }).subscribe(() => {
          this.navigateRoute(functionCode, patientOID, encounterOID, episodeOID, messageRef, modalRef);
        });
      } else {
        this.fromNewReview = true;
        this.router.navigate([openPillResult.route]);
        if (modalRef) {
          modalRef.hide();
        }
      }
      return;
    }

    if (lockCheck) {
      this.apiCoreService.unlockFunction({ LockID: theData.LockID }).subscribe(() => {
        this.navigateRoute(functionCode, patientOID, encounterOID, episodeOID, messageRef, modalRef);
      });
    } else {
      this.navigateRoute(functionCode, patientOID, encounterOID, episodeOID, messageRef, modalRef);
    }
  }

  public openReviewInNewPill1(
    functionCode: MidasFunctions,
    patientOID,
    encounterOID,
    episodeOID,
    theData,
    messageRef,
    lockCheck: boolean,
    fromMegaMenu?: boolean
  ) {
    if (!this.fromNewReview) {
      let pillkey = functionCode + '|' + patientOID + '|' + encounterOID + '|' + episodeOID;

      const isSameEpisode = this.openItemsService.getItemByProp('componentKey', pillkey)?.route;

      if (isSameEpisode) {
        this.router.navigate([isSameEpisode]);
      } else {
        let openPillResult = this.openItemsService.isSameEncounter(functionCode, patientOID, encounterOID);
        let openPill = openPillResult?.route;
        if (openPill) {
          if (fromMegaMenu) {
            const lockId = openPillResult.lockID;
            this.apiCoreService.unlockFunction({ LockID: lockId }).subscribe(() => {
              this.navigateRoute(functionCode, patientOID, encounterOID, episodeOID, messageRef);
            });
          } else {
            this.fromNewReview = true;
            this.router.navigate([openPill]);
          }
        } else {
          if (lockCheck) {
            this.apiCoreService.unlockFunction({ LockID: theData.LockID }).subscribe(() => {
              this.navigateRoute(functionCode, patientOID, encounterOID, episodeOID, messageRef);
            });
          } else {
            this.navigateRoute(functionCode, patientOID, encounterOID, episodeOID, messageRef);
          }
        }
      }
    }
  }

  public navigateRoute(functionCode, patientOID, encounterOID, episodeOID, messageRef, modalRef?) {
    const nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authService,
      this.modalService,
      this.openItemsService,
      this.lockingService,
      this.encounterService
    );
    nv.navigate(functionCode, patientOID, encounterOID, episodeOID, '', messageRef, modalRef);
  }
}
