import { OpenitemsService, LockingService, AuthenticationService, EncounterService } from 'src/cm-services/public-api';
import { ToastrService } from 'ngx-toastr';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CareManagementFunctions, CMFunctionsTree, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import { MidasFunctions, UIUXLockStatus } from 'projects/cm-midas-api';
import { Utilities, ModalResponseButton } from 'src/cm-core/classes/utilities';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';
import { MessageAction, MessageButtonType, MessageComponent, MessageIcon } from '../modal/message/message.component';

/** Navigation class used for centralizing navigation functionality. */
export class Navigation {
  /** function code */
  functioncode: MidasFunctions;
  /** message reference */
  messageRef: BsModalRef;
  /** modal reference */
  modalRef: BsModalRef;
  /** patient OID */
  patientOID = null as number;
  /** encounter OID */
  encounterOID = null as number;
  /** episode OID */
  episodeOID = null as number;
  /** nonpatient Name */
  nonpatientName = '';
  /** Parameters to pass though navigation */
  navParams = {};
  /** form OID */
  formOID: number;
  /** Care Management class for database references */
  cmFunctions: CareManagementFunctions;
  /** User selected Definition value */

  /** navigation class constructor.
   * @param toastr the toast service
   * @param router the routing service
   * @param authservice the authentication service
   * @param modalService the modal service
   * @param openitemsService the open items service
   * @param lockingService the locking service
   * @param encounterService the encounter service
   */
  constructor(
    private toastr: ToastrService,
    private toastService: ToastNotificationService,
    private router: Router,
    public authservice: AuthenticationService,
    private modalService: BsModalService,
    private openitemsService: OpenitemsService,
    private lockingService: LockingService,
    private encounterService: EncounterService
  ) {
    // Populate the cmFunctions property with the Care Management function list
    this.cmFunctions = new CareManagementFunctions();
  }

  /** navigate - Navigate to a form.
   * @param functioncode the functioncode to nav to
   * @param patientOID the patient oid
   * @param encounterOID the encounter oid
   * @param episodeOID the episode OID
   * @param nonpatientName the non-patient name
   * @param messageRef the message reference from BSModalRef for the locking message dialog
   * @param modalRef if the navigation happens from a modal dialog this is the reference to that modal dialog so that we can close it on navigation.
   * @param navParams if there are additional navigation params they are captured here.
   * @param formOID the form OID
   */
  navigate(
    functioncode: MidasFunctions,
    patientOID: number,
    encounterOID: number,
    episodeOID: number,
    nonpatientName: string,
    messageRef: BsModalRef,
    modalRef?: BsModalRef,
    navParams?: {},
    formOID = 0
  ) {
    this.messageRef = messageRef;
    this.functioncode = functioncode;
    this.patientOID = patientOID;
    this.encounterOID = encounterOID ? encounterOID : 0;
    this.episodeOID = episodeOID;
    this.nonpatientName = nonpatientName ? nonpatientName : '0';
    this.navParams = navParams ? navParams : {};
    this.formOID = formOID ? formOID : 0;
    if (modalRef) {
      this.modalRef = modalRef;
    }

    this.renavigate();
  }

  /** renavigate - Perform the actual navigation, it is called renavigate so that redirection from the locking can call this function */
  private renavigate(): void {
    let lockCheckID: number = null;

    let moduleFunction = this.cmFunctions.getFunctionFromFunctionCode(this.functioncode);

    const FMDictNo = moduleFunction?.MidFMNumber;

    const globref = moduleFunction?.GlobalReference?.length > 0 ? moduleFunction?.GlobalReference[0] : null;
    const checkLock = this.functioncode !== moduleFunction?.IDView;

    if (checkLock) {
      switch (moduleFunction?.FeatureLevel) {
        case FeatureLevel.System: {
          lockCheckID = 1;
          break;
        }
        case FeatureLevel.Encounter: {
          lockCheckID = this.encounterOID;
          break;
        }
        case FeatureLevel.Episode: {
          if (globref === 'MIDMR') {
            lockCheckID = this.episodeOID;
          } else if (globref === 'MIDPFC') {
            lockCheckID = this.formOID;
          } else if (globref === 'MIDUR') {
            lockCheckID = this.encounterOID;
          } else if (globref === 'MURSE') {
            lockCheckID = this.encounterOID;
          } else if (globref === 'MIDFOC') {
            // Get^mmFocus (mmFocus.MAC) locks on ELFN (EncounterOID) first, then PLFN (PatientOID),
            // then EpOID last: `S LOCKLFN=$S(ELFN:ELFN,PLFN:PLFN,1:EpOID)`. Medical Records is
            // Encounter-level, so EncounterOID is normally what's actually locked.
            lockCheckID = this.encounterOID || this.patientOID || this.episodeOID;
          } else {
            lockCheckID = this.episodeOID || this.encounterOID;
          }
          break;
        }
        case FeatureLevel.Patient: {
          if (
            globref === 'MIDMR' &&
            (this.functioncode === MidasFunctions.MRELE || this.functioncode === MidasFunctions.MRELI)
          ) {
            lockCheckID = this.episodeOID || this.patientOID;
          } else {
            lockCheckID = this.patientOID;
          }
          break;
        }
        case FeatureLevel.Employee: {
          // EmployeeOID rides the patientOID slot; Workers Comp's case OID (episodeOID slot) takes
          // priority when present so distinct WC cases for the same employee lock independently.
          lockCheckID = this.episodeOID || this.patientOID;
        }
      }
    }

    let pillkey = moduleFunction?.GetPillKey(
      this.functioncode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID,
      this.formOID
    );

    let routeparams = moduleFunction?.GetRouteParams(
      moduleFunction.DefaultRoute,
      this.functioncode,
      this.patientOID,
      this.encounterOID,
      this.episodeOID,
      this.formOID,
      this.nonpatientName
    );

    let openPill = this.openitemsService.getItemByProp('componentKey', pillkey)?.route;

    // Medical Records Entry (MRE) and Inquiry (MRI) are the same underlying record, but GetPillKey bakes
    // the functioncode in, so navigating to the record in the other mode never matches the pill already
    // open for it. Try the exact key first, then the sibling mode's key.
    if (!openPill && (this.functioncode === MidasFunctions.MRE || this.functioncode === MidasFunctions.MRI)) {
      const alternateCode =
        this.functioncode === MidasFunctions.MRE
          ? this.cmFunctions.getViewFromEdit(this.functioncode)
          : (this.cmFunctions.getEditFromView(this.functioncode) as MidasFunctions);
      if (alternateCode) {
        const alternatePillKey = moduleFunction?.GetPillKey(
          alternateCode,
          this.patientOID,
          this.encounterOID,
          this.episodeOID,
          this.formOID
        );
        openPill = this.openitemsService.getItemByProp('componentKey', alternatePillKey)?.route;
      }
    }

    if (
      !openPill &&
      (this.functioncode === (MidasFunctions.RSPRE as MidasFunctions) ||
        this.functioncode === (MidasFunctions.GRPT as MidasFunctions)) &&
      this.router.url.includes('reporting/userreportprocessing')
    ) {
      this.openitemsService.pillTabSwitch?.next(this.functioncode);
      this.close();
      return;
    }

    if (openPill) {
      this.router.navigate([openPill]);
      this.close();
    } else {
      if (
        this.functioncode === CMFunctionsTree.Discharge.IDEdit ||
        this.functioncode === CMFunctionsTree.Discharge.IDView
      ) {
        this.encounterService.isDischargeTypeOutpatient(this.encounterOID).subscribe((outOfPatient) => {
          if (outOfPatient) {
            this.showDischargeIsOutpatient();
          } else {
            this.navParams = { outpatientCheck: true, ...this.navParams };
            this.routeToPage(checkLock, lockCheckID, routeparams, globref, FMDictNo);
          }
        });
      } else {
        this.routeToPage(checkLock, lockCheckID, routeparams, globref, FMDictNo);
      }
    }
  }

  /** routeToPage
   * Performs the router navigation to the appropriate page
   * @param checkLock - boolean - Whether or not to check for locks
   * @param lockCheckID - number - What unique value to check for a lock with
   * @param routeparams - any[] - routing parameters for navigation
   * @param globref - string - Global Reference in database
   * @param FMDictNo - string - fileMan dictionary ID (used to look at extended fields)
   */
  private routeToPage(
    checkLock: boolean,
    lockCheckID: number,
    routeparams: (string | number)[],
    globref: string,
    FMDictNo: number
  ): void {
    if (
      (globref === null || !this.authservice.isFunctionSupported(this.functioncode)) &&
      this.functioncode !== MidasFunctions.NAV
    ) {
      this.toastService.genericToast('Available in desktop application only', '', 'warning');
      return;
    }
    if (globref === 'MIDMR') {
      routeparams[3] = this.episodeOID;
    }
    if (this.functioncode?.substring(this.functioncode?.length - 1) === 'I' || !checkLock) {
      this.router.navigate(routeparams, {
        state: { navParams: this.navParams },
      });
      this.close();
    } else if (globref === 'MIDFOC' && this.functioncode !== MidasFunctions.MRE) {
      // Standard Focus Form launched via requestUserFormInit (focus-search / home / worklist paths).
      // initResponse carries the pre-navigation lock check result from UserForm_GetParams.
      //
      // Medical Records Entry (MRE) does NOT use requestUserFormInit, so it falls through to the
      // generic lockingService.lockCheck() branch below instead. Get^mmFocus (mmFocus.MAC) locks on
      // "MIDFOC("_FocOID — a global subscripted by the Focus DEFINITION OID (this.formOID), not plain
      // "MIDFOC" — which is why an earlier attempt at this (checking plain "MIDFOC" with the episode
      // OID) always came back "Not Locked" against a record FocusGet correctly reported as locked.

      const key = 'initResponse';
      const initResponse = this.navParams[key];
      if (initResponse) {
        if (initResponse?.LockID !== 0) {
          // Not Locked!
          this.close();
          this.router.navigate(routeparams, {
            state: { navParams: this.navParams },
          });
        } else {
          const lockTitle = this.lockingService.getFocusLockedTitle(initResponse?.LockMessage);
          if (initResponse?.EpisodeOID === 0) {
            // This is a new episode. Read only access is not allowed. Should only happen for process at this point.
            const lockMessage = this.lockingService.getFocusLockedMessage(initResponse?.LockMessage);
            this.openMessage(lockTitle, lockMessage, MessageIcon.warning, [
              { text: 'Close', value: 'Close', buttonType: MessageButtonType.primary, action: MessageAction.close },
            ]);
          } else {
            const lockMessage = initResponse?.LockMessage;
            this.openMessage(lockTitle, lockMessage, MessageIcon.warning, [
              { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
              {
                text: 'Open as Read-Only',
                value: 'oaro',
                buttonType: MessageButtonType.primary,
                action: MessageAction.save,
              },
            ]);
          }
        }
      }
    } else {
      // Employee Health's routing/menu global is 'MIDEH', but the server takes/reports its lock under
      // 'MIDEMP' (mmEmplHealth.MAC Lock^mmLock("MIDEMP", ...)) — checking 'MIDEH' always misses the real
      // lock. Remap only the global sent to the lock check; routing/menu wiring is unaffected.
      //
      // Medical Records' ^MIDFOC lock is subscripted by the Focus DEFINITION OID (Get^mmFocus:
      // `Lock^mmLock("MIDFOC("_FocOID, ...)` — see mmFocus.MAC), so the plain globref has to be
      // rewritten to "MIDFOC(<formOID>" here. Screen (FMDictNo) is meaningless for it too — Medical
      // Records carries no extended screen, and its MidFMNumber is an admitted 9999 placeholder — so 0
      // is sent instead of relying on that placeholder happening to match no real screen.
      const lockGlobref = globref === 'MIDEH' ? 'MIDEMP' : globref === 'MIDFOC' ? `MIDFOC(${this.formOID || 0}` : globref;
      const lockFMDictNo = globref === 'MIDFOC' ? 0 : FMDictNo;
      this.lockingService.lockCheck(lockGlobref, lockCheckID, null, lockFMDictNo).subscribe((lockStatus) => {
        if (lockStatus.Result === 'Not Locked') {
          this.router.navigate(routeparams, { state: { navParams: this.navParams } });
          this.close();
        } else if (lockStatus.Result === 'Locked') {
          this.showRecordIsLockedMessage(lockStatus);
        } else {
          this.showFormIsLockedMessage(lockStatus);
        }
      });
    }
  }

  /** showDischargeIsOutpatient - opens up a modal informing user that encounter is oupatient type and can't be opened. */
  showDischargeIsOutpatient() {
    this.openMessage(
      'Outpatient Record',
      'You cannot use the Discharge function with an outpatient encounter type.',
      MessageIcon.warning,
      [{ text: 'OK', value: 'OK', buttonType: MessageButtonType.primary, action: MessageAction.close }]
    );
  }

  /** showRecordIsLockedMessage - opens up a modal with a 'Open read-only' or 'Cancel' option
   * @param lockStatus is the lock status of the resource
   * @param episodeStatus this will indicate whether its a new episode entry
   */
  private showRecordIsLockedMessage(lockStatus: UIUXLockStatus, episodeStatus: boolean = false): void {
    let message = ' and cannot be edited.';
    let buttonsObject = [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
    ];
    if (episodeStatus) {
      message = ' and data cannot be entered at this time.';
    } else {
      buttonsObject.push({
        text: 'Open as Read-Only',
        value: 'oaro',
        buttonType: MessageButtonType.primary,
        action: MessageAction.save,
      });
    }
    this.openMessage(
      'Record is Locked',
      'The record is open in entry mode by ' + lockStatus.UserName + message,
      MessageIcon.warning,
      buttonsObject
    ); // The cancel button is white for this one
  }

  /** showFormIsLockedMessage - opens up a modal with a 'Open read-only' or 'Cancel' option
   * @param lockStatus is the lock status of the resource
   */
  showFormIsLockedMessage(lockStatus: UIUXLockStatus) {
    this.openMessage('Form is Locked', lockStatus.Result, MessageIcon.warning, [
      { text: 'Cancel', value: 'Cancel', buttonType: MessageButtonType.secondary, action: MessageAction.close },
      { text: 'Open as Read-Only', value: 'oaro', buttonType: MessageButtonType.primary, action: MessageAction.save },
    ]); // The cancel button is white for this one
  }

  /** openMessage
   * Generic logic to open a message box with info about login status
   * @param titleText is the text for the title of the box
   * @param messageText is the message text for the box
   * @param iconType is the type of icon (success, info, warning or error)
   * @param buttons is the array of texts and values for the other buttons, if any
   */
  openMessage(titleText: string, messageText: string, iconType: MessageIcon, buttons: ModalResponseButton[]) {
    const modalOptions = Utilities.getModalOptions<MessageComponent>(
      {
        title: titleText,
        message: messageText,
        icon: iconType,
        responseButtons: buttons,
      },
      'message-dialog'
    );
    this.messageRef = this.modalService.show(MessageComponent, modalOptions);

    const finishedSubscriber = this.modalService.onHidden.subscribe(() => {
      if (this.messageRef.content.formclosed) {
        finishedSubscriber.unsubscribe();
        if (this.messageRef.content.value === 'oaro') {
          const inquiryCode = this.cmFunctions.getViewFromEdit(this.functioncode);
          if (!inquiryCode) {
            // TODO: Implement other Forms.
            this.toastService.genericToast('Available in desktop application only', '', 'warning');
            return false;
          } else {
            this.functioncode = inquiryCode;
            this.renavigate();
          }
        }
      }
    });
  }

  /** close method in case this navigation happens from a modal dialog box. */
  close() {
    if (this.modalRef) {
      this.modalRef.hide();
    }
    this.toastr.clear();
  }
}
