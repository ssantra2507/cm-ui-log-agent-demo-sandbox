import { OpenitemsService, LockingService, AuthenticationService, EncounterService } from 'src/cm-services/public-api';
import { ToastrService } from 'ngx-toastr';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { CareManagementFunctions, CMFunctionsTree, FeatureLevel } from 'src/cm-model/classes/care-management-functions';
import { FormDefinitionCodes } from 'src/cm-model/form-definition';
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
  /**
   * Set once the user answers a lock modal with `Open as Read-Only` on a form that has no inquiry
   * function code (the definition screens). It survives only until the navigation completes: it makes
   * the second `renavigate()` pass skip the lock check that just failed — otherwise the same modal
   * re-opens forever — and is handed to the page as `navParams.readOnly`.
   */
  private openReadOnly = false;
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
    // Reset per navigation: callers hold one long-lived `Navigation` instance (the listing builds it
    // once in its constructor), so a read-only open would otherwise leave the flag set and make the
    // *next* open skip its lock check.
    this.openReadOnly = false;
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
          } else {
            lockCheckID = this.episodeOID || this.encounterOID;
          }
          break;
        }
        case FeatureLevel.Patient: {
          lockCheckID = this.patientOID;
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

    const openPill = this.openitemsService.getItemByProp('componentKey', pillkey)?.route;

    if (!openPill && (this.functioncode === (MidasFunctions.RSPRE as MidasFunctions) || this.functioncode === (MidasFunctions.GRPT as MidasFunctions))
      && this.router.url.includes('reporting/userreportprocessing')) {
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
    // Form Definition (globref MIDPFC) uses formOID *as* the lock id. A non-positive value is either
    // the listing (0) or an unsaved definition's negative pill slot (-1, -2, …) — neither is a record,
    // so there is nothing to lock. Checking anyway would send 0/-1 to lockCheck (CF-024).
    const skipLockForUnsavedForm = globref === 'MIDPFC' && !(lockCheckID > 0);
    // `openReadOnly` is the flag equivalent of the trailing-`I` test on the same line: the user has
    // already been told the record is locked and chose to view it anyway, so re-checking the lock would
    // only re-raise the modal. Forms with a real inquiry code still take the `'I'` branch.
    if (
      this.functioncode?.substring(this.functioncode?.length - 1) === 'I' ||
      this.openReadOnly ||
      !checkLock ||
      skipLockForUnsavedForm
    ) {
      this.router.navigate(routeparams, {
        state: { navParams: this.navParams },
      });
      this.close();
    } else if (globref === 'MIDFOC') {
      // This is a Focus Form

      /*
      Not Locked:
        "LockID": 20116,
      Locked:
        "LockID": 0,
        "LockMessage": "Record currently being processed by Andrew Smith.",
      */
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
      const lockGlobref = globref === 'MIDEH' ? 'MIDEMP' : globref;
      this.lockingService.lockCheck(lockGlobref, lockCheckID, null, FMDictNo).subscribe((lockStatus) => {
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
          if (inquiryCode) {
            // The form has a real inquiry function code — swap to it, as before.
            this.functioncode = inquiryCode;
          } else if (FormDefinitionCodes.includes(this.functioncode)) {
            // Definition screens have **no** inquiry code to swap to (`FD`/`ESD`/`RDE*` own only an
            // entry code; `FDI` is Focus Definition *Import*). Read-only is carried as a flag instead,
            // so the function code in the route — which `FeatureAccessGuard` gates on and which every
            // pill/session/IndexedDB key is built from — keeps meaning the screen, not the mode.
            this.openReadOnly = true;
            this.navParams = { ...this.navParams, readOnly: true };
          } else {
            // TODO: Implement other Forms.
            this.toastService.genericToast('Available in desktop application only', '', 'warning');
            return false;
          }
          this.renavigate();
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
