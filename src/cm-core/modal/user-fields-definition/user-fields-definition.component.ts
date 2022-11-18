import { Component, OnInit } from '@angular/core';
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
   */

  constructor(private userFieldDefinitionService: UserFieldDefinitionService) {}

  ngOnInit(): void {
    this.userFieldDefinitionService
      .getUserFieldDefinitionList()
      .subscribe((response) => (this.userFieldItems = response.UserFieldItems));
  }
}
