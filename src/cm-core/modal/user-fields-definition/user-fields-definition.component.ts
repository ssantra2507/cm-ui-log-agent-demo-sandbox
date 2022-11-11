import { Component, OnInit } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { HelpService } from '../../../cm-help/service/help.service';
import { UserFieldDefinitionService } from '../../../cm-services/user-field-definition/user-field-definition.service';

@Component({
  selector: 'cm-app-user-fields-definition',
  templateUrl: './user-fields-definition.component.html',
  styleUrls: ['./user-fields-definition.component.scss'],
})
export class UserFieldsDefinitionComponent implements OnInit {
  title = 'User Fields Definition';
  functioncode: MidasFunctions;
  public userFieldItems = [];

  /** class constructor
   * @param helpService
   * @param userFieldDefinitionService
   * @param modelRef
   */

  constructor(
    private helpService: HelpService,
    private userFieldDefinitionService: UserFieldDefinitionService,
    public modalRef: BsModalRef
  ) {}

  ngOnInit(): void {
    this.userFieldDefinitionService.getUserFieldDefinitionList()
      .subscribe((response) => (this.userFieldItems = response));
  }

  /** Loads Help Documentation */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }

  close() {
    this.modalRef.hide();
  }
}
