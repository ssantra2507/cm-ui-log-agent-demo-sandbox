import { Component, OnInit } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { AccessLog, AccessLogAction, MidasFunctions, UserFieldItem } from 'projects/cm-midas-api';
import { HelpService } from 'src/cm-help/service/help.service';
import { GetDefaultAccessLog } from 'src/cm-model/public-api';
import { AccessLogService } from 'src/cm-services/public-api';
import { UserFieldDefinitionService } from 'src/cm-services/user-field-definition/user-field-definition.service';

@Component({
  selector: 'cm-app-user-fields-definition',
  templateUrl: './user-fields-definition.component.html',
  styleUrls: ['./user-fields-definition.component.scss'],
})
export class UserFieldsDefinitionComponent implements OnInit {
  title = 'User Fields Definition';
  functioncode: MidasFunctions;
  public userFieldItems: UserFieldItem[] = [];
  accessLog: AccessLog = GetDefaultAccessLog();
  /** accessLogID returned by auditlog */
  accessLogID: number;

  /** class constructor
   * @param UserFieldDefinitionService
   */

  constructor(
    private userFieldDefinitionService: UserFieldDefinitionService,
    public modalRef: BsModalRef,
    public helpService: HelpService,
    private accessLogService: AccessLogService
  ) {}

  ngOnInit(): void {
    this.userFieldDefinitionService
      .getUserFieldDefinitionList()
      .subscribe((response) => (this.userFieldItems = response.UserFieldItems));
  }

  /** accessLogAdd - adds an entry to the audit trails
   * @param action - C:CREATE;M:MODIFY;A:ACCESS;D:DELETE
   * @param accessLog - accesslog to work with
   */
  accessLogAdd(action: AccessLogAction, accessLog: AccessLog) {
    accessLog = this.accessLogService.setAccessLogAction(action, this.accessLogID, accessLog);
    accessLog.GenericID = '0';
    accessLog.FunctionCode = 'ESD';
    this.accessLogService.addAuditLog(accessLog).subscribe((response) => {
      this.accessLogID = response;
    });
  }

  /**  close - closes the modal  */
  close() {
    this.modalRef.hide();
    this.accessLog.Action = AccessLogAction.None;
    this.accessLogAdd(AccessLogAction.Cancel, this.accessLog);
  }

  /** Loads Help Documentation */
  public loadHelpDocument() {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }

  submitUFD() {
    this.accessLogAdd(AccessLogAction.Access, this.accessLog);
  }
}
