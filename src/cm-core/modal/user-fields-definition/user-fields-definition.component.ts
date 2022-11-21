import { Component, OnInit } from '@angular/core';
import { BsModalRef } from 'ngx-bootstrap/modal';
import { HelpService } from 'src/cm-help/service/help.service';
import { MidasFunctions, UserFieldItem } from 'projects/cm-midas-api';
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

  /** class constructor
   * @param UserFieldDefinitionService
   * @param modalRef
   * @param HelpService
   */

  constructor(
    private userFieldDefinitionService: UserFieldDefinitionService,
    public modalRef: BsModalRef,
    public helpService: HelpService
    ) {}

  ngOnInit(): void {
    this.userFieldDefinitionService
      .getUserFieldDefinitionList()
      .subscribe((response) => (this.userFieldItems = response.UserFieldItems));
  }

  /**  close - closes the modal  */
  close() {
    this.modalRef.hide();
  }

  /** Loads Help Documentation
  */
 public loadHelpDocument() {
   this.helpService.loadHelpDocument('', '', 'CareMgmt');
 }
}
