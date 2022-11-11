import { Component, OnInit } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { MidasFunctions } from 'projects/cm-midas-api';
import { HelpService } from '../../../cm-help/service/help.service';
import { UserFieldItemsService } from '../../../cm-services/user-field-definition/user-field-items.service';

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
   * @param userFieldItemsService
   * @param modelRef
   */

  constructor(
    private helpService: HelpService,
    private userFieldItemsService: UserFieldItemsService,
    public modalRef: BsModalRef
  ) {}

  ngOnInit(): void {
    this.userFieldItemsService.getUserFieldItems().subscribe((response) => (this.userFieldItems = response));
    console.log(this.userFieldItems);
  }

  /** Loads Help Documentation */
  loadHelpDocument() {
    this.helpService.loadHelpDocument('', '', 'CareMgmt');
  }

  close() {
    this.modalRef.hide();
  }
}
