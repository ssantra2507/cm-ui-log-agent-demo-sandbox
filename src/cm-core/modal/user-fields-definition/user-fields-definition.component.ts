import { AfterViewInit, Component, HostListener, OnInit } from '@angular/core';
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
import { constantNumber } from 'src/cm-core/classes/constant';

@Component({
  selector: 'cm-app-user-fields-definition',
  templateUrl: './user-fields-definition.component.html',
  styleUrls: ['./user-fields-definition.component.scss'],
})
export class UserFieldsDefinitionComponent extends CleanUpComponent implements OnInit, AfterViewInit {
  title = 'User Fields Definition';
  functioncode: MidasFunctions;
  public userFieldItems: UserFieldItem[] = [];
  accessLog: AccessLog = GetDefaultAccessLog();
  /** accessLogID returned by auditlog */
  accessLogID: number;
  selectedUFD: number;
  navParams = {};
  messageRef: BsModalRef;
  nv: Navigation;
  cmFunction: CMFunction;
  patientOID = 0;
  encounterOID = 0;
  episodeOID = 0;
  encounterTableHeight: number;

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
    private accessLogService: AccessLogService
  ) {
    super();
    this.nv = new Navigation(
      this.toastr,
      this.router,
      this.authservice,
      this.modalService,
      this.openitemsService,
      this.lockingService,
      this.encounterService
    );
  }

  @HostListener('window:orientationchange', ['$event'])
  onOrientationChange() {
    setTimeout(() => this.lookupTabScrollHeight(), 100);
}

  ngOnInit(): void {
    this.subSink.sink = this.userFieldDefinitionService.getUserFieldDefinitionList().subscribe((response) => {
      this.userFieldItems = response.UserFieldItems.sort((secondUserFieldItem, firstUserFieldItems) =>
        secondUserFieldItem.Name.localeCompare(firstUserFieldItems.Name)
      );
      this.selectedUFD = this.userFieldItems[0].OID;
    });
  }

  ngAfterViewInit(): void {
    this.lookupTabScrollHeight();
  }

  public lookupTabScrollHeight(): void {
    const deviceWidth = window.innerWidth;
    const deviceHeight = window.innerHeight;
    if (deviceWidth >= constantNumber.thousandTwoHundred && deviceWidth < constantNumber.thousandFiveHundred) {
      this.encounterTableHeight = constantNumber.fourSeventyFour;
    } else if (deviceWidth > constantNumber.thousandFiveHundred && deviceWidth < constantNumber.twoThousand && deviceHeight > constantNumber.thousand) {
      this.encounterTableHeight = constantNumber.twoThirty;
    } else if (deviceWidth <= constantNumber.eightForty && deviceHeight <= constantNumber.thousandFortyTwo) {
      this.encounterTableHeight = constantNumber.eightTen;
    } else {
      this.encounterTableHeight = constantNumber.fiveThirtyFive;
    }
  }

  public submitUFD() {
    this.accessLogAdd(AccessLogAction.Access, this.accessLog);
    if (!this.selectedUFD) {
      this.toastr.error('Please select a User Field Definition');
    } else {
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

  /** accessLogAdd - adds an entry to the audit trails
   * @param action - C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog - accesslog to work with
   */
  accessLogAdd(action: AccessLogAction, accessLog: AccessLog) {
    accessLog = this.accessLogService.setAccessLogAction(action, this.accessLogID, accessLog);
    accessLog.GenericID = '0';
    accessLog.FunctionCode = this.functioncode;
    this.subSink.sink = this.accessLogService.addAuditLog(accessLog).subscribe((response) => {
      this.accessLogID = response;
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
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }
}
