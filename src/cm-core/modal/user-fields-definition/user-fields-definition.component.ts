import { Component, OnInit, ViewEncapsulation, ChangeDetectionStrategy } from '@angular/core';
import { AccessLog, AccessLogAction, MidasFunctions, UserFieldItem } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { CleanUpComponent } from 'src/cm-core/classes/clean-up-component';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/public-api';
import { UserFieldDefinitionService } from 'src/cm-services/user-field-definition/user-field-definition.service';
import { Router } from '@angular/router';
import { BsModalRef, BsModalService } from 'ngx-bootstrap/modal';
import { ToastrService } from 'ngx-toastr';
import { Navigation } from 'src/cm-core/classes/navigation';
import { AuthenticationService, EncounterService, LockingService, OpenitemsService } from 'src/cm-services/public-api';
import { FormBuilder } from '@angular/forms';
import { CMFunction } from 'src/cm-model/classes/care-management-functions';
import { ToastNotificationService } from 'src/cm-services/core/toast-notification.service';

/**
 * @deprecated Replaced by the User Fields Definition **listing pill**
 * (`src/cm-form-definition/user-fields-definition-list/`, engg-task 11.4). Its two launchers
 * (`MenuService.openUserFieldDefinitionLookup` and the sidebar's copy) were removed with it; nothing
 * opens this modal any more. Kept only until the delete-vs-deprecate call (task Q7) is made.
 */
@Component({
  standalone: false,
  selector: 'cm-app-user-fields-definition',
  templateUrl: './user-fields-definition.component.html',
  styleUrls: ['./user-fields-definition.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  encapsulation: ViewEncapsulation.None,
})
export class UserFieldsDefinitionComponent extends CleanUpComponent implements OnInit {
  title = 'User Fields Definition';
  functioncode: MidasFunctions;
  public userFieldItems: UserFieldItem[] = [];
  accessLog: AccessLog = GetDefaultAccessLog();
  /** accessLogID returned by auditlog */
  accessLogID: number;
  selectedUFD: number;
  selectedUFDName: string = '';
  navParams = {};
  messageRef: BsModalRef;
  nv: Navigation;
  cmFunction: CMFunction;
  patientOID = 0;
  encounterOID = 0;
  episodeOID = 0;
  isDataLoaded: boolean = false;
  /** class constructor
   * @param UserFieldDefinitionService
   */

  constructor(
    private userFieldDefinitionService: UserFieldDefinitionService,
    protected toastr: ToastrService,
    protected router: Router,
    public modalRef: BsModalRef,
    public helpService: HelpService,
    public authservice: AuthenticationService,
    protected modalService: BsModalService,
    protected fb: FormBuilder,
    private openitemsService: OpenitemsService,
    private lockingService: LockingService,
    private encounterService: EncounterService,
    private accessLogService: AccessLogService,
    protected toastService: ToastNotificationService
  ) {
    super();
    this.nv = new Navigation(
      this.toastr,
      this.toastService,
      this.router,
      this.authservice,
      this.modalService,
      this.openitemsService,
      this.lockingService,
      this.encounterService
    );
  }

  ngOnInit(): void {
    this.subSink.sink = this.userFieldDefinitionService.getUserFieldDefinitionList().subscribe((response) => {
      this.userFieldItems = response.UserFieldItems.sort((secondUserFieldItem, firstUserFieldItems) =>
        secondUserFieldItem.Name.localeCompare(firstUserFieldItems.Name)
      );
      this.selectedUFD = this.userFieldItems[0].OID;
      this.selectedUFDName = this.userFieldItems[0].Name;
      this.isDataLoaded = true;
    });
  }

  public submitUFD() {
    this.accessLogAdd(AccessLogAction.Access, this.accessLog);
    if (!this.selectedUFD && this.selectedUFD !== 0) {
      this.toastService.genericToast('Please select a User Field Definition', '', 'error');
    } else {
      this.selectedUFD = this.getUserSelectedValueFromList(this.userFieldItems).OID;
      const ESFN = this.getUserSelectedValueFromList(this.userFieldItems).StandardFileNumber.toString();
      this.openitemsService.standardFileNumber = ESFN.slice(ESFN.length - 2, ESFN.length);
      this.openitemsService.userSelectedValue = this.selectedUFDName;
      this.nv.navigate(
        this.functioncode,
        this.patientOID,
        this.encounterOID,
        this.episodeOID,
        '',
        this.messageRef,
        this.modalRef,
        this.navParams,
        this.selectedUFD
      );
      this.close();
    }
  }

  private getUserSelectedValueFromList(arrList: UserFieldItem[]) {
    return arrList.find((userfieldlist) => userfieldlist.Name === this.selectedUFDName);
  }

  /** accessLogAdd - adds an entry to the audit trails
   * @param action - C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog - accesslog to work with
   */
  accessLogAdd(action: AccessLogAction, accessLog: AccessLog) {
    accessLog = this.accessLogService.setAccessLogAction(action, this.accessLogID, accessLog);
    accessLog.GenericID = '0';
    accessLog.FunctionCode = this.functioncode;
    // AB#1778958: the Submit row has nothing else to close it (the modal closes at once), so it is closed as soon
    // as it is written; not on subSink, which the modal's teardown cancelled
    const exitTemplate = { ...accessLog };
    this.accessLogService.addAuditLog(accessLog).subscribe((response) => {
      this.accessLogID = response;
      if (action === AccessLogAction.Access && response > 0) {
        this.accessLogService
          .addAuditLog(this.accessLogService.setAccessLogAction(AccessLogAction.Cancel, response, exitTemplate))
          .subscribe();
      }
    });
  }

  /**  close - closes the modal  */
  close() {
    this.modalRef.hide();
    this.closeAllToasts();
  }

  /** Close All Toast messages */
  private closeAllToasts(): void {
    this.toastr.toasts.forEach((message) => {
      this.toastr.clear(message.toastId);
    });
  }

  /** Loads Help Documentation */
  public loadHelpDocument() {
    this.helpService.loadHelpDocument('');
  }
}
